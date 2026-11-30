// Networking: one interface, two transports.
//  - RelayNet: our own lobbies + message relay over a WebSocket (wss://cryptslop.com/net, tools/site/relay.cjs).
//    Used everywhere: on Wavedash and on cryptslop.com, so both share one lobby list.
//  - SoloNet: offline, you are the host
// Topology: the lobby host runs the authoritative simulation; everyone broadcasts their own movement.
// The relay elects a new host when the host leaves (the longest-standing member), like Wavedash did.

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

export class RelayNet extends NetBase {
  // opts: { url, id, name, WebSocket? (tests) }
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
        return;
      case 'left':
        if (!this.inLobby) return;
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
      default:
    }
  }

  applyJoined(m) {
    const users = Array.isArray(m.users) ? m.users : [];
    for (const u of users) this.names.set(u.id, String(u.name || 'PLAYER').slice(0, 16));
    if (m.resumed && this.inLobby && m.lobbyId === this.lobbyId) {
      // back after a dropped socket: catch up on who came and went, and who hosts now
      const now = new Set(users.map((u) => u.id).filter((id) => id !== this.myId));
      for (const id of [...this.connected]) if (!now.has(id)) { this.connected.delete(id); this.emit('peerLeft', id); }
      for (const id of now) if (!this.connected.has(id)) { this.connected.add(id); this.emit('peerReady', id); }
      if (m.hostId !== this.hostId) { const old = this.hostId; this.hostId = m.hostId; this.emit('hostChanged', m.hostId, old); }
      return;
    }
    this.lobbyId = m.lobbyId;
    this.hostId = m.hostId;
    this.inLobby = true;
    this.connected.clear();
    this.queue = [];
    this.emit('joined', { lobbyId: m.lobbyId, hostId: m.hostId });
    for (const u of users) if (u.id !== this.myId) { this.connected.add(u.id); this.emit('peerReady', u.id); }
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

  // reliable=false: droppable (snapshots, movement). It is skipped when the socket is backed up,
  // the way the old unreliable P2P channel dropped packets instead of queueing them.
  send(to, msg, reliable) {
    const ws = this.ws;
    if (!this.inLobby || !ws || ws.readyState !== 1) return;
    if (!reliable && ws.bufferedAmount > 65536) return;
    const d = JSON.stringify(msg);
    if (d.length > this.maxPayload) { console.warn('[crypthop] dropping oversized message', msg && msg.t, d.length); return; }
    try { ws.send(`{"k":"m",${to != null ? `"to":${JSON.stringify(to)},` : ''}"f":${reliable ? 0 : 1},"d":${d}}`); } catch (e) { /* closing */ }
  }

  broadcast(msg, reliable) { this.send(null, msg, reliable); }
  sendTo(id, msg, reliable) { if (id !== this.myId) this.send(id, msg, reliable); }

  poll() {
    if (!this.queue.length) return;
    const q = this.queue; this.queue = [];
    for (const [from, data] of q) this.emit('message', from, data);
  }
}
