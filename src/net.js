// Networking: one interface, two transports.
//  - RelayNet: the same design Wavedash used, on our own server. Lobbies + signaling over a WebSocket
//    (wss://cryptslop.com/net, tools/site/relay.cjs), then a WebRTC P2P mesh: every pair of players links
//    directly with two data channels (reliable ordered, and unreliable unordered for snapshots).
//    A pair that cannot link (strict NATs) falls back to sending through the server, so nobody is locked out.
//    Used on Wavedash and on cryptslop.com alike, so both share one lobby list.
//  - SoloNet: offline, you are the host
// Topology: the lobby host runs the authoritative simulation; everyone broadcasts their own movement.
// The server elects a new host when the host leaves (the longest-standing member), like Wavedash did.

import { MAX_PLAYERS } from './mapgen.js';

export const SITE_URL = 'https://cryptslop.com';
export const RELAY_URL = 'wss://cryptslop.com/net';

// where the relay lives: ?relay=wss://... overrides; the local build talks to its own dev server
export function relayUrl() {
  try {
    const q = new URLSearchParams(location.search).get('relay');
    if (q) return q;
    if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/net`;
  } catch (e) { /* not in a browser */ }
  return RELAY_URL;
}

// a guest id that stays the same on this device (friends lists key on it)
export function guestId() {
  const fresh = () => 'G' + Array.from({ length: 12 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 32)]).join('');
  try {
    let id = localStorage.getItem('cryptslop.netId');
    if (!id || !/^G[a-z0-9]{12}$/.test(id)) { id = fresh(); localStorage.setItem('cryptslop.netId', id); }
    return id;
  } catch (e) { return fresh(); }
}

class NetBase {
  constructor() {
    this.myId = 'me';
    this.myName = 'PLAYER';
    this.hostId = 'me';
    this.lobbyId = null;
    this.names = new Map();
    this.handlers = {};
    this.connected = new Set(); // peers with open channels
  }
  on(name, fn) { this.handlers[name] = fn; }
  emit(name, ...a) { const h = this.handlers[name]; if (h) h(...a); }
  isHost() { return this.hostId === this.myId; }
  nameOf(id) { return this.names.get(id) || 'PLAYER'; }
  get online() { return false; }
  poll() {}
  update() {}
  broadcast() {}
  sendTo() {}
  async leave() {}
  peerCount() { return this.connected.size; }
  setMeta() {}
  async list() { return []; }
  async inviteLink() { return null; }
  async host() { throw new Error('OFFLINE'); }
  async join() { throw new Error('OFFLINE'); }
}

export class SoloNet extends NetBase {
  constructor(name) {
    super();
    this.mode = 'solo';
    this.myId = 'solo';
    this.hostId = 'solo';
    this.myName = name;
    this.names.set(this.myId, name);
  }
}

const RETRY_MS = [300, 800, 1500, 2500, 4000]; // reconnect schedule while in a lobby (the relay holds the seat 10 s)
// public STUN servers find each player's public address; there is no TURN server: the relay is the fallback
export const ICE_SERVERS = [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }];

export class RelayNet extends NetBase {
  // opts: { url, id, name, WebSocket?, RTC? (tests; null = server path only), linkTimeout? }
  constructor(opts) {
    super();
    this.mode = 'relay';
    this.url = opts.url;
    this.WS = opts.WebSocket || (typeof WebSocket !== 'undefined' ? WebSocket : null);
    this.wantId = opts.id;
    this.myId = opts.id;
    this.hostId = opts.id;
    this.myName = String(opts.name || 'PLAYER').slice(0, 16);
    this.names.set(this.myId, this.myName);
    this.key = Array.from({ length: 24 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
    this.maxPayload = 16384;
    this.inLobby = false;
    this.ws = null;
    this.ready = null;
    this.reqs = new Map();
    this.rid = 0;
    this.queue = [];
    this.retry = 0;
    this.copied = false;
    this.RTC = opts.RTC !== undefined ? opts.RTC : (typeof RTCPeerConnection !== 'undefined' ? RTCPeerConnection : null);
    this.iceServers = opts.iceServers || ICE_SERVERS;
    this.linkTimeout = opts.linkTimeout || 12000;
    this.links = new Map(); // peer id -> direct link (see linkTo)
  }

  get online() { return this.inLobby; }
  setMaxPayload(n) { this.maxPayload = n; }
  setName(name) { this.myName = String(name || 'PLAYER').slice(0, 16); this.names.set(this.myId, this.myName); }

  connect() {
    if (this.ready) return this.ready;
    if (!this.WS) return Promise.reject(new Error('NO WEBSOCKETS IN THIS BROWSER'));
    this.ready = new Promise((resolve, reject) => {
      let ws, welcomed = false;
      try { ws = new this.WS(this.url); } catch (e) { this.ready = null; reject(new Error('CO-OP SERVER UNREACHABLE')); return; }
      this.ws = ws;
      const timer = setTimeout(() => { if (!welcomed) { try { ws.close(); } catch (e) { /* ignore */ } } }, 8000);
      ws.onopen = () => {
        ws.send(JSON.stringify({ k: 'hello', v: 1, id: this.wantId, key: this.key, name: this.myName, resume: this.inLobby ? this.lobbyId : undefined }));
      };
      ws.onmessage = (e) => {
        let m;
        try { m = JSON.parse(typeof e.data === 'string' ? e.data : String(e.data)); } catch (err) { return; }
        if (m.k === 'welcome') { welcomed = true; clearTimeout(timer); this.retry = 0; this.setId(m.id); resolve(); return; }
        this.onMsg(m);
      };
      ws.onerror = () => {};
      ws.onclose = () => {
        clearTimeout(timer);
        if (this.ws !== ws) return;
        this.ws = null; this.ready = null;
        if (!welcomed) reject(new Error('CO-OP SERVER UNREACHABLE'));
        for (const [, q] of this.reqs) q.reject(new Error('LOST THE CO-OP SERVER'));
        this.reqs.clear();
        this.onDrop();
      };
    });
    return this.ready;
  }

  setId(id) {
    if (!id || id === this.myId) return;
    const wasHost = this.hostId === this.myId;
    this.myId = id;
    this.names.set(id, this.myName);
    if (wasHost && !this.inLobby) this.hostId = id;
  }

  // the socket dropped: in a lobby, reconnect and resume the seat; give up after a few tries
  onDrop() {
    if (!this.inLobby) return;
    if (this.retry >= RETRY_MS.length) { this.dropLobby(); this.emit('kicked'); return; }
    const wait = RETRY_MS[this.retry++];
    setTimeout(() => { if (this.inLobby && !this.ws) this.connect().catch(() => {}); }, wait);
  }

  onMsg(m) {
    const q = m.r != null ? this.reqs.get(m.r) : null;
    if (q) this.reqs.delete(m.r);
    switch (m.k) {
      case 'm': this.queue.push([m.from, m.d]); return;
      case 'joined': this.applyJoined(m); if (q) q.resolve(m); return;
      case 'lobbies': if (q) q.resolve(Array.isArray(m.list) ? m.list : []); return;
      case 'err': if (q) q.reject(new Error(String(m.msg || 'CO-OP ERROR'))); return;
      case 'peer':
        if (!this.inLobby || m.id === this.myId) return;
        this.names.set(m.id, String(m.name || 'PLAYER').slice(0, 16));
        this.connected.add(m.id);
        this.emit('peerReady', m.id);
        this.linkTo(m.id);
        return;
      case 'left':
        if (!this.inLobby) return;
        this.closeLink(m.id);
        this.connected.delete(m.id);
        this.emit('peerLeft', m.id);
        return;
      case 'host': {
        if (!this.inLobby || m.hostId === this.hostId) return;
        const old = this.hostId;
        this.hostId = m.hostId;
        this.emit('hostChanged', m.hostId, old);
        return;
      }
      case 'kicked': if (this.inLobby) { this.dropLobby(); this.emit('kicked'); } return;
      case 'sig': this.onSig(m.from, m.d); return;
      default:
    }
  }

  applyJoined(m) {
    const users = Array.isArray(m.users) ? m.users : [];
    for (const u of users) this.names.set(u.id, String(u.name || 'PLAYER').slice(0, 16));
    if (m.resumed && this.inLobby && m.lobbyId === this.lobbyId) {
      // back after a dropped socket: catch up on who came and went, and who hosts now
      const now = new Set(users.map((u) => u.id).filter((id) => id !== this.myId));
      for (const id of [...this.connected]) if (!now.has(id)) { this.closeLink(id); this.connected.delete(id); this.emit('peerLeft', id); }
      for (const id of now) if (!this.connected.has(id)) { this.connected.add(id); this.emit('peerReady', id); this.linkTo(id); }
      if (m.hostId !== this.hostId) { const old = this.hostId; this.hostId = m.hostId; this.emit('hostChanged', m.hostId, old); }
      return;
    }
    this.lobbyId = m.lobbyId;
    this.hostId = m.hostId;
    this.inLobby = true;
    this.connected.clear();
    this.queue = [];
    this.emit('joined', { lobbyId: m.lobbyId, hostId: m.hostId });
    for (const u of users) if (u.id !== this.myId) { this.connected.add(u.id); this.emit('peerReady', u.id); this.linkTo(u.id); }
  }

  async request(obj) {
    await this.connect();
    const r = ++this.rid;
    return new Promise((resolve, reject) => {
      this.reqs.set(r, { resolve, reject });
      setTimeout(() => { if (this.reqs.delete(r)) reject(new Error('CO-OP SERVER TIMED OUT')); }, 8000);
      try { this.ws.send(JSON.stringify({ ...obj, r })); } catch (e) { this.reqs.delete(r); reject(new Error('LOST THE CO-OP SERVER')); }
    });
  }

  async host() {
    const m = await this.request({ k: 'host', max: MAX_PLAYERS, name: this.myName });
    return m.lobbyId;
  }

  async join(lobbyId) {
    await this.request({ k: 'join', lobbyId: String(lobbyId || '').toUpperCase().trim(), name: this.myName });
  }

  async list() { return this.request({ k: 'list' }); }

  setMeta(key, value) { if (this.inLobby && this.isHost()) this.raw({ k: 'meta', key, value }); }

  async inviteLink() {
    if (!this.lobbyId) return null;
    const link = `${SITE_URL}/?lobby=${this.lobbyId}`;
    this.copied = false;
    try { await navigator.clipboard.writeText(link); this.copied = true; } catch (e) { /* the page may not allow the clipboard */ }
    return link;
  }

  dropLobby() {
    for (const id of [...this.links.keys()]) this.closeLink(id);
    this.lobbyId = null; this.inLobby = false; this.connected.clear(); this.queue = [];
    this.hostId = this.myId; this.retry = 0;
  }

  async leave() {
    if (this.inLobby) this.raw({ k: 'leave' });
    this.dropLobby();
  }

  raw(obj) {
    if (this.ws && this.ws.readyState === 1) { try { this.ws.send(JSON.stringify(obj)); } catch (e) { /* closing */ } }
  }

  // ---- sending: straight to each peer over its direct link, through the server for pairs without one.
  // reliable=false: droppable (snapshots, movement), like the old unreliable P2P channel.
  send(to, msg, reliable) {
    if (!this.inLobby) return;
    const d = JSON.stringify(msg);
    if (d.length > this.maxPayload) { console.warn('[crypthop] dropping oversized message', msg && msg.t, d.length); return; }
    if (to != null) { if (!this.sendDirect(to, d, reliable)) this.relaySend(to, d, reliable); return; }
    const viaServer = [];
    for (const id of this.connected) if (!this.sendDirect(id, d, reliable)) viaServer.push(id);
    if (!viaServer.length) return;
    if (viaServer.length === this.connected.size) this.relaySend(null, d, reliable); // one upload, the server fans it out
    else for (const id of viaServer) this.relaySend(id, d, reliable);
  }

  sendDirect(id, d, reliable) {
    const link = this.links.get(id);
    if (!link || link.state !== 'open') return false;
    const ch = reliable ? link.r : link.u;
    if (!ch || ch.readyState !== 'open') return false;
    if (!reliable && ch.bufferedAmount > 65536) return true; // backed up: drop it, like a lost packet
    try { ch.send(d); link.sent++; return true; } catch (e) { return false; }
  }

  relaySend(to, d, reliable) {
    const ws = this.ws;
    if (!ws || ws.readyState !== 1) return;
    if (!reliable && ws.bufferedAmount > 65536) return;
    try { ws.send(`{"k":"m",${to != null ? `"to":${JSON.stringify(to)},` : ''}"f":${reliable ? 0 : 1},"d":${d}}`); } catch (e) { /* closing */ }
  }

  broadcast(msg, reliable) { this.send(null, msg, reliable); }
  sendTo(id, msg, reliable) { if (id !== this.myId) this.send(id, msg, reliable); }

  // ---- direct links (WebRTC), one per peer. The lower id makes the offer, so both never offer at once.
  // Ordering: reliable messages move from the server path to the direct path mid-stream. So the sender
  // sends a "fence" through the server right after its last server-path message, and the receiver holds
  // direct reliable messages until that fence arrives. Nothing is delivered out of order.
  linkState(id) { const l = this.links.get(id); return l && l.state === 'open' ? 'direct' : 'relay'; }
  directCount() { let n = 0; for (const l of this.links.values()) if (l.state === 'open') n++; return n; }

  sig(to, d) { this.raw({ k: 'sig', to, d }); }

  linkTo(id, tries = 0) {
    if (!this.RTC || !this.inLobby || id === this.myId || !this.connected.has(id)) return null;
    const old = this.links.get(id);
    if (old && old.state !== 'dead') return old;
    if (old) this.closeLink(id);
    let pc;
    try { pc = new this.RTC({ iceServers: this.iceServers }); } catch (e) { return null; }
    const link = { id, pc, state: 'connecting', initiator: this.myId < id, tries, fenceIn: false, held: [], ice: [], sent: 0, timer: null, holdTimer: null };
    this.links.set(id, link);
    try {
      link.r = pc.createDataChannel('r', { negotiated: true, id: 0, ordered: true });
      link.u = pc.createDataChannel('u', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
    } catch (e) { this.linkDown(link); return null; }
    for (const [ch, reliable] of [[link.r, true], [link.u, false]]) {
      ch.onopen = () => this.checkOpen(link);
      ch.onclose = () => this.linkDown(link);
      ch.onmessage = (e) => this.onDirect(link, e.data, reliable);
    }
    pc.onicecandidate = (e) => { if (e.candidate && link.state !== 'dead') this.sig(id, { t: 'ice', c: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') this.linkDown(link); };
    link.timer = setTimeout(() => { if (link.state === 'connecting') { this.sig(id, { t: 'bye' }); this.linkDown(link); } }, this.linkTimeout);
    if (link.initiator) {
      (async () => {
        try {
          await pc.setLocalDescription(await pc.createOffer());
          if (link.state !== 'dead') this.sig(id, { t: 'offer', sdp: pc.localDescription.sdp });
        } catch (e) { this.linkDown(link); }
      })();
    }
    return link;
  }

  async onSig(from, d) {
    if (!this.inLobby || !d || !this.connected.has(from) || !this.RTC) return;
    let link = this.links.get(from);
    try {
      if (d.t === 'offer') {
        // a fresh offer (the first, or the other side retrying): answer it on a fresh connection
        if (!link || link.state === 'dead' || (link.pc.remoteDescription && link.state !== 'open')) { if (link) this.closeLink(from); link = this.linkTo(from); }
        if (!link || link.state === 'open') return;
        await link.pc.setRemoteDescription({ type: 'offer', sdp: d.sdp });
        await link.pc.setLocalDescription(await link.pc.createAnswer());
        if (link.state !== 'dead') this.sig(from, { t: 'answer', sdp: link.pc.localDescription.sdp });
        this.flushIce(link);
      } else if (d.t === 'answer') {
        if (!link || link.state !== 'connecting' || link.pc.remoteDescription) return;
        await link.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp });
        this.flushIce(link);
      } else if (d.t === 'ice') {
        if (!link || link.state === 'dead' || !d.c) return;
        if (link.pc.remoteDescription) await link.pc.addIceCandidate(d.c); else link.ice.push(d.c);
      } else if (d.t === 'fence') {
        if (!link) return;
        link.fenceIn = true;
        this.releaseHeld(link);
      } else if (d.t === 'bye') {
        if (link && link.state === 'connecting') this.linkDown(link);
      }
    } catch (e) { if (link) this.linkDown(link); }
  }

  flushIce(link) {
    const ice = link.ice; link.ice = [];
    for (const c of ice) Promise.resolve(link.pc.addIceCandidate(c)).catch(() => {});
  }

  checkOpen(link) {
    if (link.state !== 'connecting' || link.r.readyState !== 'open' || link.u.readyState !== 'open') return;
    link.state = 'open';
    clearTimeout(link.timer);
    this.sig(link.id, { t: 'fence' }); // everything I sent this peer through the server comes before this
  }

  onDirect(link, data, reliable) {
    if (this.links.get(link.id) !== link) return;
    let msg;
    try { msg = JSON.parse(data); } catch (e) { return; }
    if (reliable && !link.fenceIn) { // hold until the fence (with a safety valve)
      link.held.push(msg);
      if (!link.holdTimer) link.holdTimer = setTimeout(() => { link.fenceIn = true; this.releaseHeld(link); }, 4000);
      return;
    }
    this.queue.push([link.id, msg]);
  }

  releaseHeld(link) {
    clearTimeout(link.holdTimer); link.holdTimer = null;
    const h = link.held; link.held = [];
    if (this.inLobby && this.connected.has(link.id)) for (const msg of h) this.queue.push([link.id, msg]);
  }

  // a link failed or closed: that peer's traffic goes through the server again. The offering side retries once.
  linkDown(link) {
    if (link.state === 'dead') return;
    link.state = 'dead';
    clearTimeout(link.timer);
    if (link.held.length) { link.fenceIn = true; this.releaseHeld(link); }
    try { link.pc.close(); } catch (e) { /* ignore */ }
    if (link.initiator && link.tries < 1 && this.links.get(link.id) === link) {
      setTimeout(() => { if (this.links.get(link.id) === link && this.inLobby) this.linkTo(link.id, link.tries + 1); }, 3000);
    }
  }

  closeLink(id) {
    const link = this.links.get(id);
    if (!link) return;
    this.links.delete(id);
    link.tries = 99;
    this.linkDown(link);
  }

  poll() {
    if (!this.queue.length) return;
    const q = this.queue; this.queue = [];
    for (const [from, data] of q) this.emit('message', from, data);
  }
}
