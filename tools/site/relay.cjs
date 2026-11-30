// CRYPTSLOP co-op server: lobbies, WebRTC signaling and a fallback message relay over WebSockets,
// served at wss://cryptslop.com/net. It replaces Wavedash's lobby service, so players on Wavedash and on
// cryptslop.com share one lobby list. Like Wavedash, players then talk peer to peer (WebRTC data channels);
// game messages only come through here for pairs that cannot link directly (strict NATs).
// The game protocol is unchanged: the lobby host runs the simulation.
//
// Client -> server (JSON text frames):
//   {k:'hello', v, id, key, name, resume?}   first message. id: Wavedash user id or a saved guest id.
//                                            key: random per page; lets a reconnect take its own id back.
//   {k:'list', r}                            -> {k:'lobbies', r, list:[{id,count,max,label,floor,members}]}
//   {k:'host', r, max, name}                 -> {k:'joined', r, lobbyId, hostId, users:[{id,name}]}
//   {k:'join', r, lobbyId, name}             -> joined | {k:'err', r, msg}
//   {k:'leave'}  {k:'meta', key, value}  (host only: label, floor)
//   {k:'m', to?, f?, d}                      relay d to one member or everyone else. f=1: droppable (snapshots)
//   {k:'sig', to, d}                         -> {k:'sig', from, d} to that member (WebRTC signaling)
// Server -> client: {k:'welcome', id}, {k:'peer', id, name}, {k:'left', id}, {k:'host', hostId},
//   {k:'m', from, d}, {k:'kicked'} (a resume found no lobby)
'use strict';
const crypto = require('crypto');

const LIMITS = {
  maxClients: 3000, maxLobbies: 600, maxPlayers: 16, maxFrame: 65536,
  rate: 400, burst: 800,          // messages per second per connection
  grace: 10000,                   // ms a dropped member keeps their seat (reconnects resume)
  fastBuffer: 256 * 1024,         // skip droppable messages to a client this far behind
};
const ID_RE = /^[A-Za-z0-9_\-:.]{1,64}$/;
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const META_KEYS = new Set(['label', 'floor']);

const cleanName = (s, dflt = 'PLAYER') => (String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, '').trim().slice(0, 16) || dflt);
const rand = (n, abc = CODE_ABC) => { const b = crypto.randomBytes(n); let s = ''; for (let i = 0; i < n; i++) s += abc[b[i] % abc.length]; return s; };

class Relay {
  constructor(opts = {}) {
    this.now = opts.now || Date.now;
    this.setTimer = opts.setTimer || ((fn, ms) => { const t = setTimeout(fn, ms); if (t.unref) t.unref(); return t; });
    this.clearTimer = opts.clearTimer || clearTimeout;
    this.lobbies = new Map(); // code -> { id, hostId, max, meta, members: Map(id -> {name, key, joinedAt, client, away}) }
    this.clients = new Map(); // id -> client
    this.conns = new Set();
  }

  // conn: { send(text), close(code, reason), buffered() } -> handlers { message(text), close() }
  open(conn) {
    if (this.conns.size >= LIMITS.maxClients) return null;
    const c = { conn, id: null, key: '', name: 'PLAYER', lobby: null, tokens: LIMITS.burst, last: this.now(), replaced: false, gone: false };
    this.conns.add(c);
    return { message: (text) => this.onText(c, text), close: () => this.onClose(c) };
  }

  stats() { let players = 0; for (const l of this.lobbies.values()) players += l.members.size; return { conns: this.conns.size, lobbies: this.lobbies.size, players }; }

  send(c, obj) { if (c && !c.gone) { try { c.conn.send(JSON.stringify(obj)); } catch (e) { /* socket gone */ } } }

  onText(c, text) {
    if (c.gone) return;
    const now = this.now();
    c.tokens = Math.min(LIMITS.burst, c.tokens + ((now - c.last) / 1000) * LIMITS.rate); c.last = now;
    if (c.tokens < 1) return; // flooding: drop
    c.tokens -= 1;
    let m;
    try { m = JSON.parse(text); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    if (!c.id) { if (m.k === 'hello') this.hello(c, m); return; }
    switch (m.k) {
      case 'm': return this.relay(c, m);
      case 'sig': { // WebRTC signaling (offer/answer/ICE/fence) to one lobby member, so players can link directly
        const l = c.lobby, t = l && m.to != null && l.members.get(String(m.to));
        if (!t || !t.client || t.client === c || m.d === undefined) return;
        const out = JSON.stringify({ k: 'sig', from: c.id, d: m.d });
        if (out.length <= 16384) this.send(t.client, { k: 'sig', from: c.id, d: m.d });
        return;
      }
      case 'list': return this.send(c, { k: 'lobbies', r: m.r, list: this.list() });
      case 'host': return this.host(c, m);
      case 'join': return this.join(c, m);
      case 'leave': return this.leave(c);
      case 'meta': {
        const l = c.lobby;
        if (l && l.hostId === c.id && META_KEYS.has(m.key)) l.meta[m.key] = String(m.value == null ? '' : m.value).slice(0, 64);
        return;
      }
      default:
    }
  }

  hello(c, m) {
    let id = typeof m.id === 'string' && ID_RE.test(m.id) ? m.id : 'G' + rand(10);
    const key = String(m.key || '').slice(0, 64);
    c.key = key; c.name = cleanName(m.name);
    const live = this.clients.get(id);
    if (live && live !== c) {
      if (key && live.key === key) { // our own earlier socket that has not timed out yet: take over
        live.replaced = true;
        if (live.lobby && live.lobby.id !== m.resume) this.leave(live);
        else if (live.lobby) { const mem = live.lobby.members.get(id); if (mem && mem.client === live) mem.client = null; live.lobby = null; }
        this.clients.delete(id);
        live.gone = true;
        try { live.conn.close(4000, 'replaced'); } catch (e) { /* ignore */ }
      } else { // someone else is using this id right now (two tabs): give this one a variant
        const base = id.slice(0, 58);
        do { id = `${base}~${rand(4)}`; } while (this.clients.has(id));
      }
    }
    c.id = id;
    this.clients.set(id, c);
    this.send(c, { k: 'welcome', id });
    if (m.resume) {
      const l = this.lobbies.get(String(m.resume));
      const mem = l && l.members.get(id);
      if (mem && mem.key === key && key) {
        if (mem.away) { this.clearTimer(mem.away); mem.away = null; }
        mem.client = c; mem.name = c.name; c.lobby = l;
        this.send(c, { k: 'joined', lobbyId: l.id, hostId: l.hostId, users: this.users(l), resumed: true });
      } else this.send(c, { k: 'kicked' });
    }
  }

  users(l) { return [...l.members].map(([id, mem]) => ({ id, name: mem.name })); }

  list() {
    const out = [];
    for (const l of this.lobbies.values()) {
      if (l.members.size >= l.max) continue;
      out.push({ id: l.id, count: l.members.size, max: l.max, label: l.meta.label || 'CRYPT RUN', floor: Number(l.meta.floor) || 1, members: [...l.members.keys()] });
    }
    return out.sort((a, b) => b.count - a.count).slice(0, 100);
  }

  host(c, m) {
    if (m.name) c.name = cleanName(m.name, c.name);
    if (c.lobby) this.leave(c);
    if (this.lobbies.size >= LIMITS.maxLobbies) return this.send(c, { k: 'err', r: m.r, msg: 'TOO MANY LOBBIES RIGHT NOW. TRY AGAIN SOON' });
    let code; do { code = rand(5); } while (this.lobbies.has(code));
    const max = Math.max(1, Math.min(LIMITS.maxPlayers, Math.floor(Number(m.max) || 4)));
    const l = { id: code, hostId: c.id, max, meta: {}, members: new Map(), created: this.now() };
    this.lobbies.set(code, l);
    this.addMember(l, c);
    this.send(c, { k: 'joined', r: m.r, lobbyId: code, hostId: l.hostId, users: this.users(l) });
  }

  join(c, m) {
    if (m.name) c.name = cleanName(m.name, c.name);
    const l = this.lobbies.get(String(m.lobbyId || '').toUpperCase().trim());
    if (!l) return this.send(c, { k: 'err', r: m.r, msg: 'LOBBY NOT FOUND' });
    if (c.lobby === l) return this.send(c, { k: 'joined', r: m.r, lobbyId: l.id, hostId: l.hostId, users: this.users(l) });
    if (l.members.size >= l.max) return this.send(c, { k: 'err', r: m.r, msg: 'LOBBY FULL' });
    if (c.lobby) this.leave(c);
    for (const [, mem] of l.members) this.send(mem.client, { k: 'peer', id: c.id, name: c.name });
    this.addMember(l, c);
    this.send(c, { k: 'joined', r: m.r, lobbyId: l.id, hostId: l.hostId, users: this.users(l) });
  }

  addMember(l, c) {
    l.members.set(c.id, { name: c.name, key: c.key, joinedAt: this.now() + l.members.size * 1e-3, client: c, away: null });
    c.lobby = l;
  }

  leave(c) { const l = c.lobby; if (!l) return; c.lobby = null; this.removeMember(l, c.id); }

  removeMember(l, id) {
    const mem = l.members.get(id);
    if (!mem) return;
    if (mem.away) this.clearTimer(mem.away);
    l.members.delete(id);
    if (!l.members.size) { this.lobbies.delete(l.id); return; }
    for (const [, o] of l.members) this.send(o.client, { k: 'left', id });
    if (l.hostId === id) { // host migration: the longest-standing member still connected (else still seated)
      let best = null;
      for (const [mid, o] of l.members) {
        const rank = (o.client ? 0 : 1e15) + o.joinedAt;
        if (!best || rank < best.rank) best = { id: mid, rank };
      }
      l.hostId = best.id;
      for (const [, o] of l.members) this.send(o.client, { k: 'host', hostId: l.hostId });
    }
  }

  relay(c, m) {
    const l = c.lobby;
    if (!l || m.d === undefined) return;
    const out = JSON.stringify({ k: 'm', from: c.id, d: m.d });
    if (out.length > LIMITS.maxFrame) return;
    const fast = !!m.f;
    const deliver = (o) => {
      const t = o && o.client;
      if (!t || t === c || t.gone) return;
      if (fast && t.conn.buffered() > LIMITS.fastBuffer) return;
      try { t.conn.send(out); } catch (e) { /* gone */ }
    };
    if (m.to != null) deliver(l.members.get(String(m.to)));
    else for (const [, o] of l.members) deliver(o);
  }

  onClose(c) {
    if (c.gone && !c.replaced) return;
    this.conns.delete(c);
    if (c.replaced) return; // its id and seat already moved to the new socket
    c.gone = true;
    if (c.id && this.clients.get(c.id) === c) this.clients.delete(c.id);
    const l = c.lobby;
    if (!l) return;
    c.lobby = null;
    const mem = l.members.get(c.id);
    if (!mem || mem.client !== c) return;
    mem.client = null; // keep the seat for a moment: a reconnect resumes it
    mem.away = this.setTimer(() => { mem.away = null; if (!mem.client && l.members.get(c.id) === mem) this.removeMember(l, c.id); }, LIMITS.grace);
  }
}

// ---------------------------------------------------------------- WebSocket transport (RFC 6455, no deps)
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function frame(opcode, payload) {
  const n = payload.length;
  let h;
  if (n < 126) { h = Buffer.alloc(2); h[1] = n; } else if (n < 65536) { h = Buffer.alloc(4); h[1] = 126; h.writeUInt16BE(n, 2); } else { h = Buffer.alloc(10); h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2); }
  h[0] = 0x80 | opcode;
  return Buffer.concat([h, payload]);
}

function originOk(o) {
  if (!o || o === 'null') return true; // sandboxed frames send "null"
  try {
    const h = new URL(o).hostname;
    return h === 'cryptslop.com' || h.endsWith('.cryptslop.com') || h === 'wavedash.com' || h.endsWith('.wavedash.com') || h.endsWith('.wavedashcdn.com') || h === 'localhost' || h === '127.0.0.1';
  } catch (e) { return false; }
}

function session(socket, head, relay) {
  const MAX = LIMITS.maxFrame;
  let buf = head && head.length ? Buffer.from(head) : Buffer.alloc(0);
  let frag = null, fragLen = 0, done = false, lastSeen = Date.now(), h = null;
  const conn = {
    send(text) { if (!done && socket.writable) socket.write(frame(1, Buffer.from(text, 'utf8'))); },
    close(code = 1000, reason = '') {
      if (done) return;
      const p = Buffer.alloc(2 + Buffer.byteLength(reason)); p.writeUInt16BE(code, 0); p.write(reason, 2);
      try { socket.write(frame(8, p)); socket.end(); } catch (e) { /* ignore */ }
      finish();
    },
    buffered() { return socket.writableLength; },
  };
  const ping = setInterval(() => {
    if (Date.now() - lastSeen > 60000) { socket.destroy(); return; }
    if (socket.writable) socket.write(frame(9, Buffer.alloc(0)));
  }, 20000);
  function finish() {
    if (done) return;
    done = true; clearInterval(ping);
    if (h) h.close();
    const t = setTimeout(() => socket.destroy(), 2000); if (t.unref) t.unref();
  }
  h = relay.open(conn);
  if (!h) { conn.close(1013, 'busy'); return; }
  function parse() {
    while (!done) {
      if (buf.length < 2) return;
      const b0 = buf[0], b1 = buf[1], fin = b0 & 0x80, op = b0 & 0x0f;
      let len = b1 & 0x7f, off = 2;
      if (b0 & 0x70) return conn.close(1002, 'rsv');
      if (!(b1 & 0x80)) return conn.close(1002, 'unmasked');
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; } else if (len === 127) {
        if (buf.length < 10) return;
        const big = buf.readBigUInt64BE(2);
        if (big > BigInt(MAX)) return conn.close(1009, 'too big');
        len = Number(big); off = 10;
      }
      if (len > MAX) return conn.close(1009, 'too big');
      if (buf.length < off + 4 + len) return;
      const mask = buf.subarray(off, off + 4);
      const data = Buffer.from(buf.subarray(off + 4, off + 4 + len));
      for (let i = 0; i < len; i++) data[i] ^= mask[i & 3];
      buf = buf.subarray(off + 4 + len);
      if (op >= 8) {
        if (!fin || len > 125) return conn.close(1002, 'control');
        if (op === 8) return conn.close(1000);
        if (op === 9 && socket.writable) socket.write(frame(10, data));
        continue;
      }
      if (op === 0) {
        if (!frag) return conn.close(1002, 'continuation');
        frag.push(data); fragLen += len;
        if (fragLen > MAX) return conn.close(1009, 'too big');
        if (fin) { const all = Buffer.concat(frag); frag = null; h.message(all.toString('utf8')); }
        continue;
      }
      if (op === 1 || op === 2) {
        if (frag) return conn.close(1002, 'interleaved');
        if (!fin) { frag = [data]; fragLen = len; continue; }
        h.message(data.toString('utf8'));
        continue;
      }
      return conn.close(1003, 'opcode');
    }
  }
  socket.on('data', (d) => { lastSeen = Date.now(); buf = buf.length ? Buffer.concat([buf, d]) : d; parse(); });
  socket.on('close', finish);
  socket.on('error', finish);
  socket.setNoDelay(true);
  if (buf.length) parse();
}

// Attach the relay to an http.Server at /net. Returns the Relay (for stats and tests).
function attach(server, relay = new Relay()) {
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => {});
    if ((req.url || '').split('?')[0] !== '/net') { socket.destroy(); return; }
    if (!originOk(req.headers.origin)) { socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'); return; }
    const key = req.headers['sec-websocket-key'];
    if (!key || req.headers['sec-websocket-version'] !== '13' || !/websocket/i.test(req.headers.upgrade || '')) { socket.end('HTTP/1.1 400 Bad Request\r\n\r\n'); return; }
    const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    session(socket, head, relay);
  });
  return relay;
}

module.exports = { Relay, attach, originOk, LIMITS };
