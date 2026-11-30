// The co-op relay (tools/site/relay.cjs) and its client (RelayNet in src/net.js), wired together in-process
// through a fake WebSocket. Run with `node tests/relay.test.mjs`
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { Relay, originOk, LIMITS } = require('../tools/site/relay.cjs');
const { RelayNet, SoloNet } = await import('../src/net.js');

let fails = 0, passes = 0;
function ok(c, msg) { if (c) passes++; else { fails++; console.log(`FAIL: ${msg}`); } }
const tick = () => new Promise((r) => setTimeout(r, 0));
const flush = async (n = 4) => { for (let i = 0; i < n; i++) await tick(); };

// manual timers so the 10 s grace can be skipped
let timers = [];
const relay = new Relay({ setTimer: (fn, ms) => { const t = { fn, ms }; timers.push(t); return t; }, clearTimer: (t) => { timers = timers.filter((x) => x !== t); } });
const fireTimers = () => { const ts = timers; timers = []; for (const t of ts) t.fn(); };

// a browser-like WebSocket whose other end is the relay
let relayDelay = 0;
const sockets = [];
class FakeWS {
  constructor(url) {
    this.url = url; this.readyState = 0; this.bufferedAmount = 0; this.sent = [];
    sockets.push(this);
    setTimeout(() => {
      this.h = relay.open({ send: (t) => { if (this.readyState === 1) setTimeout(() => this.onmessage && this.onmessage({ data: t }), relayDelay); }, close: () => this.drop(), buffered: () => 0 });
      this.readyState = 1; if (this.onopen) this.onopen();
    }, 0);
  }
  send(t) { if (this.readyState !== 1) throw new Error('not open'); this.sent.push(t); this.h.message(t); }
  close() { this.drop(); }
  drop() { if (this.readyState === 3) return; this.readyState = 3; if (this.h) this.h.close(); setTimeout(() => this.onclose && this.onclose({}), 0); }
}

function client(id, name) {
  const n = new RelayNet({ url: 'ws://test/net', id, name, WebSocket: FakeWS });
  const log = [];
  for (const ev of ['joined', 'peerReady', 'peerLeft', 'hostChanged', 'kicked']) n.on(ev, (...a) => log.push([ev, ...a]));
  n.got = []; n.on('message', (from, msg) => n.got.push([from, msg]));
  n.log = log;
  return n;
}
const has = (n, ev, arg) => n.log.some((e) => e[0] === ev && (arg === undefined || e[1] === arg));

// ---- origin rules
ok(originOk('https://cryptslop.com') && originOk('https://www.cryptslop.com') && originOk('https://abc.builds.wavedashcdn.com') && originOk('null') && originOk(undefined), 'origins: the site, Wavedash builds, sandboxed frames');
ok(!originOk('https://evil.example') && !originOk('https://cryptslop.com.evil.example'), 'origins: strangers are refused');

// ---- host, list, join
const a = client('wd_alice', 'ALICE'), b = client('Gbbbbbbbbbbbb', 'BOB'), c = client('Gcccccccccccc', 'CAROL');
const code = await a.host();
ok(/^[A-Z2-9]{5}$/.test(code), `host gets a 5-letter lobby code (${code})`);
ok(a.online && a.isHost() && a.lobbyId === code && has(a, 'joined'), 'host is in the lobby and hosts it');
a.setMeta('label', "ALICE'S RUN"); a.setMeta('floor', 7);
await flush();
const list = await b.list();
ok(list.length === 1 && list[0].id === code && list[0].count === 1 && list[0].label === "ALICE'S RUN" && list[0].floor === 7 && list[0].members[0] === 'wd_alice', 'the lobby list shows label, floor, count and member ids');
await b.join(code.toLowerCase());
await flush();
ok(b.online && b.hostId === 'wd_alice' && !b.isHost(), 'join (any case) puts you in with the right host');
ok(has(b, 'joined') && has(b, 'peerReady', 'wd_alice'), 'joiner: joined, then the host is ready');
ok(has(a, 'peerReady', 'Gbbbbbbbbbbbb') && a.nameOf('Gbbbbbbbbbbbb') === 'BOB', 'host: the joiner is ready, with their name');
const bJoinedFirst = b.log.findIndex((e) => e[0] === 'joined') < b.log.findIndex((e) => e[0] === 'peerReady');
ok(bJoinedFirst, 'joined arrives before peerReady (the game expects this order)');
await c.join(code); await flush();
ok(a.peerCount() === 2 && b.peerCount() === 2 && c.peerCount() === 2, 'three players all see each other');

// ---- messages
a.broadcast({ t: 'snap', n: 1 }, false);
b.sendTo('wd_alice', { t: 'hello' }, true);
c.sendTo('Gbbbbbbbbbbbb', { t: 'dm' }, true);
await flush();
b.poll(); c.poll(); a.poll();
ok(b.got.some(([f, m]) => f === 'wd_alice' && m.t === 'snap') && c.got.some(([f, m]) => f === 'wd_alice' && m.t === 'snap'), 'broadcast reaches everyone else');
ok(!a.got.some(([, m]) => m.t === 'snap'), 'broadcast does not echo to the sender');
ok(a.got.some(([f, m]) => f === 'Gbbbbbbbbbbbb' && m.t === 'hello') && !c.got.some(([, m]) => m.t === 'hello'), 'sendTo reaches only its target');
ok(b.got.some(([f, m]) => f === 'Gcccccccccccc' && m.t === 'dm'), 'peers can message each other directly');
const big = { t: 'x', s: 'y'.repeat(20000) };
const before = b.got.length; a.broadcast(big, true); await flush(); b.poll();
ok(b.got.length === before, 'oversized messages are dropped by the sender');

// ---- host leaves: migration
await a.leave(); await flush();
ok(!a.online && a.isHost(), 'the old host is out and back to hosting nothing');
ok(has(b, 'peerLeft', 'wd_alice') && has(c, 'peerLeft', 'wd_alice'), 'everyone hears the host left');
ok(b.hostId === 'Gbbbbbbbbbbbb' && c.hostId === 'Gbbbbbbbbbbbb' && b.isHost(), 'the longest-standing member becomes host');
ok(has(b, 'hostChanged', 'Gbbbbbbbbbbbb') && has(c, 'hostChanged', 'Gbbbbbbbbbbbb'), 'hostChanged fires for everyone');
const list2 = await a.list();
ok(list2.length === 1 && list2[0].count === 2, 'the lobby lives on with two players');
b.setMeta('label', "BOB'S RUN"); c.setMeta('label', 'HIJACK'); await flush();
ok((await a.list())[0].label === "BOB'S RUN", 'only the host can set lobby info');

// ---- a dropped socket resumes the seat
const cSock = c.ws;
c.log.length = 0; b.log.length = 0;
cSock.drop(); await flush(10);
await new Promise((r) => setTimeout(r, 400)); await flush(10);
ok(c.online && c.ws && c.ws !== cSock, 'a dropped socket reconnects by itself');
ok(!has(b, 'peerLeft', 'Gcccccccccccc') && !has(c, 'kicked'), 'a quick reconnect keeps the seat: nobody sees a leave');
b.broadcast({ t: 'after' }, true); await flush(); c.poll();
ok(c.got.some(([, m]) => m.t === 'after'), 'messages flow again after the resume');

// ---- a socket that stays gone loses the seat after the grace period
const d = client('Gdddddddddddd', 'DAN');
await d.join(code); await flush();
d.retry = 99; // no reconnects for this one
d.ws.drop(); await flush(10);
ok(!has(b, 'peerLeft', 'Gdddddddddddd'), 'during the grace period the seat is held');
fireTimers(); await flush();
ok(has(b, 'peerLeft', 'Gdddddddddddd'), 'after the grace period everyone hears they left');
ok(has(d, 'kicked'), 'the player who could not reconnect is told they are out');

// ---- the host drops for good: migration waits, then happens
c.log.length = 0;
b.retry = 99; b.ws.drop(); await flush(10);
ok(c.hostId === 'Gbbbbbbbbbbbb', 'the host keeps hosting through a blip');
fireTimers(); await flush();
ok(c.hostId === 'Gcccccccccccc' && c.isHost() && has(c, 'hostChanged', 'Gcccccccccccc'), 'a host gone for good is replaced');

// ---- ids: two tabs with the same id get distinct ids
const t1 = client('Gsameidsameid', 'ONE'), t2 = client('Gsameidsameid', 'TWO');
await t1.connect(); await t2.connect();
ok(t1.myId === 'Gsameidsameid' && t2.myId.startsWith('Gsameidsameid~') && t2.myId !== t1.myId, 'a second tab with the same id gets a variant id');

// ---- errors
let err = '';
try { await t1.join('ZZZZZ'); } catch (e) { err = e.message; }
ok(err === 'LOBBY NOT FOUND', 'joining a missing lobby says so');
const solo = client('Gfullfullfull', 'F');
const fullCode = await solo.host();
relay.lobbies.get(fullCode).max = 1;
err = ''; try { await t1.join(fullCode); } catch (e) { err = e.message; }
ok(err === 'LOBBY FULL', 'a full lobby refuses joiners');
ok(!(await t1.list()).some((l) => l.id === fullCode), 'full lobbies are not listed');

// ---- an empty lobby disappears
await solo.leave(); await flush();
ok(!relay.lobbies.has(fullCode), 'the last one out closes the lobby');

// ---- server hardening (raw relay)
const sent = [];
const h = relay.open({ send: (t) => sent.push(JSON.parse(t)), close() {}, buffered: () => 0 });
h.message('not json'); h.message('{"k":"list"}');
ok(sent.length === 0, 'nothing works before hello, and junk is ignored');
h.message(JSON.stringify({ k: 'hello', id: 'bad id with spaces!', name: '\u0001'.repeat(3) + 'X'.repeat(40) }));
ok(sent[0] && sent[0].k === 'welcome' && /^G[A-Z2-9]{10}$/.test(sent[0].id), 'an invalid id is replaced with a fresh guest id');
let sk = 0; for (let i = 0; i < LIMITS.burst + 200; i++) h.message('{"k":"list"}');
sk = sent.filter((m) => m.k === 'lobbies').length;
ok(sk <= LIMITS.burst && sk > 100, `floods are rate limited (${sk} of ${LIMITS.burst + 200} answered)`);
h.close();

ok(new SoloNet('X').mode === 'solo', 'solo still works offline');

// ================================================================ direct links (fake WebRTC)
const pcs = new Map(); let pcN = 0;
const NAT = { blocked: false, hold: false, waiting: [] };
const releaseHold = () => { NAT.hold = false; const w = NAT.waiting; NAT.waiting = []; for (const pc of w) pc.tryLink(); };
class FakeChannel {
  constructor(pc, opts) { this.pc = pc; this.opts = opts; this.readyState = 'connecting'; this.bufferedAmount = 0; this.peer = null; }
  send(d) { if (this.readyState !== 'open') throw new Error('closed'); const p = this.peer; setTimeout(() => { if (p.readyState === 'open' && p.onmessage) p.onmessage({ data: d }); }, 0); }
  shut() { if (this.readyState === 'closed') return; this.readyState = 'closed'; if (this.onclose) this.onclose(); }
}
class FakePC {
  constructor(cfg) { this.cfg = cfg; this.n = ++pcN; this.ch = {}; this.localDescription = null; this.remoteDescription = null; this.connectionState = 'new'; this.cands = []; }
  createDataChannel(label, o) { const c = new FakeChannel(this, o); this.ch[o.id] = c; return c; }
  async createOffer() { return { type: 'offer', sdp: 'pc' + this.n }; }
  async createAnswer() { return { type: 'answer', sdp: 'pc' + this.n }; }
  async setLocalDescription(d) { this.localDescription = d; pcs.set(d.sdp, this); setTimeout(() => this.onicecandidate && this.onicecandidate({ candidate: { candidate: 'c' + this.n } }), 0); this.tryLink(); }
  async setRemoteDescription(d) { this.remoteDescription = d; this.remote = pcs.get(d.sdp); this.tryLink(); }
  async addIceCandidate(c) { this.cands.push(c); }
  tryLink() {
    const o = this.remote;
    if (!o || o.remote !== this || !this.localDescription || !o.localDescription || NAT.blocked || this.linked) return;
    if (NAT.hold) { NAT.waiting.push(this); return; }
    this.linked = o.linked = true;
    setTimeout(() => {
      for (const id of Object.keys(this.ch)) {
        const a = this.ch[id], b = o.ch[id]; a.peer = b; b.peer = a; a.readyState = b.readyState = 'open';
      }
      this.connectionState = o.connectionState = 'connected';
      for (const c of [...Object.values(this.ch), ...Object.values(o.ch)]) if (c.onopen) c.onopen();
    }, 5);
  }
  close() {
    if (this.connectionState === 'closed') return;
    this.connectionState = 'closed';
    for (const c of Object.values(this.ch)) c.shut();
    const o = this.remote && this.remote.remote === this ? this.remote : null;
    if (o) o.close();
  }
}
const p2p = (id, name, extra = {}) => { const n = new RelayNet({ url: 'ws://test/net', id, name, WebSocket: FakeWS, RTC: FakePC, linkTimeout: 300, ...extra }); n.got = []; n.on('message', (f, m) => n.got.push([f, m])); n.log = []; for (const ev of ['joined', 'peerReady', 'peerLeft', 'hostChanged', 'kicked']) n.on(ev, (...x) => n.log.push([ev, ...x])); return n; };
const serverFrames = (n) => n.ws ? n.ws.sent.filter((t) => t.startsWith('{"k":"m"')).length : 0;
const settle = async (ms = 60) => { await new Promise((r) => setTimeout(r, ms)); await flush(10); };

const ha = p2p('Phost00000000', 'HOST'), hb = p2p('Pjoin00000000', 'JOIN'), hc = p2p('Pthird0000000', 'THIRD');
const pcode = await ha.host();
await hb.join(pcode); await settle();
ok(ha.linkState('Pjoin00000000') === 'direct' && hb.linkState('Phost00000000') === 'direct', 'two players link directly (WebRTC)');
ok(Object.keys(relay.lobbies.get(pcode)).length && ha.links.get('Pjoin00000000').initiator !== hb.links.get('Phost00000000').initiator, 'exactly one side makes the offer');
const sA = serverFrames(ha);
ha.broadcast({ t: 'snap', n: 1 }, false); ha.broadcast({ t: 'ev', n: 2 }, true); hb.sendTo('Phost00000000', { t: 'hit' }, true);
await settle(); ha.poll(); hb.poll();
ok(hb.got.some(([f, m]) => f === 'Phost00000000' && m.t === 'snap') && hb.got.some(([, m]) => m.t === 'ev') && ha.got.some(([, m]) => m.t === 'hit'), 'game messages arrive over the direct link');
ok(serverFrames(ha) === sA, 'with a direct link, no game messages go through the server');
ok(ha.links.get('Pjoin00000000').sent >= 2, 'the direct link carried them');

await hc.join(pcode); await settle();
ok(hc.directCount() === 2 && ha.directCount() === 2 && hb.directCount() === 2, 'three players: a full mesh of direct links');

// ordering across the switch: a reliable message sent through the server just before the link opens,
// then one sent directly, must arrive in that order even when the server path is slower
const o1 = p2p('Oa00000000000', 'OA'), o2 = p2p('Ob00000000000', 'OB');
const ocode = await o1.host();
NAT.hold = true; // signaling finishes, but the link may not open yet
await o2.join(ocode); await settle();
ok(o1.linkState('Ob00000000000') === 'relay', 'held: the link is not open yet');
relayDelay = 300; // the server path is now much slower than the direct path
o1.sendTo('Ob00000000000', { t: 'seq', n: 1 }, true); // no link yet: goes through the server
releaseHold(); await new Promise((r) => setTimeout(r, 15)); await flush(3);
ok(o1.linkState('Ob00000000000') === 'direct', 'the link opened while a server message was still in flight');
o1.sendTo('Ob00000000000', { t: 'seq', n: 2 }, true); // goes direct, and would overtake n=1
o1.sendTo('Ob00000000000', { t: 'seq', n: 3 }, true);
await settle(700); o2.poll();
const seq = o2.got.filter(([, m]) => m.t === 'seq').map(([, m]) => m.n);
ok(seq.join(',') === '1,2,3', `reliable messages stay in order across the switch to direct (${seq})`);
relayDelay = 0;

// strict NAT: no direct link, everything falls back to the server
NAT.blocked = true;
const n1 = p2p('Na00000000000', 'NA'), n2 = p2p('Nb00000000000', 'NB');
const ncode = await n1.host(); await n2.join(ncode);
await settle(400);
ok(n1.linkState('Nb00000000000') === 'relay' && n2.linkState('Na00000000000') === 'relay', 'when players cannot link directly, they stay on the server path');
n1.broadcast({ t: 'snap' }, false); n2.sendTo('Na00000000000', { t: 'hit' }, true);
await settle(); n1.poll(); n2.poll();
ok(n2.got.some(([, m]) => m.t === 'snap') && n1.got.some(([, m]) => m.t === 'hit'), 'and the game still works through the server');
NAT.blocked = false;
await settle(3400); // the offering side retries once
ok(n1.linkState('Nb00000000000') === 'direct', 'one retry later (network allows it now) they link directly');

// a direct link dies mid-game: fall back to the server without losing the game
const lk = ha.links.get('Pjoin00000000');
lk.pc.close(); await settle();
ok(ha.linkState('Pjoin00000000') === 'relay', 'a dropped direct link falls back to the server');
hb.got.length = 0;
ha.broadcast({ t: 'after-drop' }, true); await settle(); hb.poll();
ok(hb.got.some(([, m]) => m.t === 'after-drop'), 'messages keep flowing after a direct link drops');
await settle(3400);
ok(ha.linkState('Pjoin00000000') === 'direct' || hb.linkState('Phost00000000') === 'direct', 'and the pair re-links directly');

// leaving closes links
await hc.leave(); await settle();
ok(!ha.links.has('Pthird0000000') && !hb.links.has('Pthird0000000') && hc.links.size === 0, 'leaving closes every direct link');

// no WebRTC in this browser: pure server path
const nr = p2p('Rnortc0000000', 'R', { RTC: null });
await nr.join(pcode); await settle();
ok(nr.directCount() === 0 && nr.links.size === 0, 'without WebRTC a player uses the server path only');
ha.broadcast({ t: 'mixed' }, true); await settle(); nr.poll(); hb.poll();
ok(nr.got.some(([, m]) => m.t === 'mixed'), 'a mixed lobby (some direct, some not) reaches everyone');
for (const n of [ha, hb, nr, o1, o2, n1, n2]) await n.leave();

console.log(`relay: ${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
