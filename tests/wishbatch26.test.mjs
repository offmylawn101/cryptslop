// The twenty-sixth batch of wishes (src/wishbatch26.js). Run with `node tests/wishbatch26.test.mjs`
import './_seed.mjs';
import { Sim } from '../src/sim.js';
import { WISH_FEATURES } from '../src/wishbatch1.js';
import { BINDABLE } from '../src/wishbatch5.js';
import '../src/wishbatch8.js';
import '../src/wishbatch10.js';
import '../src/wishbatch15.js';
import '../src/wishbatch16.js';
import '../src/wishbatch22.js';
import '../src/wishbatch23.js';
import '../src/wishbatch24.js';
import '../src/wishbatch25.js';
import {
  W26, WISH26_FEATURES,
  detectQteOrMinigame, isQteMinigameImmune, shieldBannerText,
  installWishBatch26Client,
} from '../src/wishbatch26.js';

const ctx2d = new Proxy({}, {
  get: (t, k) => (k in t ? t[k] : () => ({ data: new Uint8ClampedArray(4) })),
  set: (t, k, v) => { t[k] = v; return true; },
});
if (!globalThis.document) {
  globalThis.document = {
    createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }),
    addEventListener() {},
  };
}

let fails = 0, passes = 0;
function ok(c, msg) { if (c) passes++; else { fails++; console.log(`FAIL: ${msg}`); } }
function makeSim(events = []) {
  const s = new Sim({ broadcast: (m) => events.push(m), sendTo: () => {}, nameOf: () => 'P' });
  s.wishOff = {};
  s.ensurePlayer('a');
  s.startRun();
  return s;
}

// ---- 1. Feature registration & unique keybinds ----
ok(
  WISH26_FEATURES.length === 1 && WISH26_FEATURES.every((f) => WISH_FEATURES.includes(f) && f.by === 'DIHLICKER'),
  'Batch 26 feature is registered in WISH_FEATURES with wisher credit'
);
ok(new Set(BINDABLE.map((b) => b[1])).size === BINDABLE.length, 'every default keybind in BINDABLE remains 100% unique');

// ---- 2. Pure detection & banner helpers ----
{
  ok(detectQteOrMinigame(null) === null, 'detectQteOrMinigame handles null');
  ok(detectQteOrMinigame({ dead: false }) === null, 'idle player is not in QTE/minigame');
  ok(detectQteOrMinigame({ dead: true, qte: { active: { code: 'KeyJ' } }, micro: { open: true } }) === null, 'dead player is not in QTE/minigame');
  ok(detectQteOrMinigame({ qte: { active: { code: 'KeyJ' } } }) === 'qte', 'detects active QTE prompt');
  ok(detectQteOrMinigame({ micro: { open: true } }) === 'microgame', 'detects open microgame');
  ok(detectQteOrMinigame({ ui: { screen: 'wires' } }) === 'wires', 'detects wire puzzle via ui.screen');
  ok(detectQteOrMinigame({ wirePuzzle: { solved: false } }) === 'wires', 'detects wire puzzle via wirePuzzle object');
  ok(detectQteOrMinigame({ clash: { id: 'b', t: 2 } }) === 'clash', 'detects John Fister air-kick clash QTE');
  ok(detectQteOrMinigame({ casino: { open: true, o: { kind: 'typing' } } }) === 'typing', 'detects typing test minigame');
  ok(detectQteOrMinigame({ casino: { open: true, o: { kind: 'inv' } } }) === null, 'inventory screen is not treated as a QTE/minigame');
  ok(detectQteOrMinigame({ casino: { open: true, o: { kind: 'shop' } } }) === null, 'shop screen is not treated as a QTE/minigame');

  ok(shieldBannerText('qte', false) === 'QTE SHIELD: IMMUNE', 'QTE banner text matches');
  ok(shieldBannerText('microgame', false) === 'MINIGAME SHIELD: IMMUNE', 'microgame banner text matches');
  ok(shieldBannerText('wires', false) === 'PUZZLE SHIELD: IMMUNE', 'wire puzzle banner text matches');
  ok(shieldBannerText('clash', false) === 'CLASH SHIELD: IMMUNE', 'clash banner text matches');
  ok(shieldBannerText('typing', false) === 'TYPING SHIELD: IMMUNE', 'typing banner text matches');
  ok(shieldBannerText('qte', true) === 'QTE SHIELD: FADING', 'fading grace banner text matches');
}

// ---- 3. Host (Sim) immunity across all stages & damage sources ----
{
  const events = [];
  const s = makeSim(events);
  const p = s.players.get('a');
  p.x = 50; p.y = 0; p.z = 50; // outside Honey Lounge
  p.hp = 100; p.maxHp = 100; p.dead = false;
  s.stage = 'hive';
  s.enemies.clear();

  // Regular floor (no boss): QTE/minigame makes player immune to hurtPlayer
  s.handle('a', { t: 'w26', s: 'imm', on: 1, kind: 'qte' });
  ok(p.inQteMinigame === true && p.qteKind === 'qte', 'host tracks inQteMinigame and qteKind');
  ok(isQteMinigameImmune(s, p) === true, 'isQteMinigameImmune returns true on regular hive floor');

  const evs = [];
  const origEv = s.ev.bind(s);
  s.ev = (m) => { evs.push(m); origEv(m); };

  s.hurtPlayer(p, 45, 52, 50);
  ok(p.hp === 100 && evs.some((m) => m.k === 'w26' && m.s === 'block' && m.id === 'a'), 'enemy damage on regular floor is blocked while in QTE');

  // Honey goo fall damage is blocked while in QTE/minigame
  evs.length = 0;
  s.handle('a', { t: 'fall' });
  ok(p.hp === 100 && evs.some((m) => m.k === 'w26' && m.s === 'block'), 'fall damage is blocked while in QTE/minigame');

  // Rooftop sunburn is blocked while solving a wire puzzle or QTE/minigame
  s.stage = 'city';
  s.handle('a', { t: 'w26', s: 'imm', on: 1, kind: 'wires' });
  evs.length = 0;
  s.handle('a', { t: 'sunburn', d: 15 });
  ok(p.hp === 100 && evs.some((m) => m.k === 'w26' && m.s === 'block' && m.kind === 'wires'), 'rooftop sunburn is blocked while in wire puzzle');

  // Boss stage damage is also blocked
  s.stage = 'boss';
  s.handle('a', { t: 'w26', s: 'imm', on: 1, kind: 'microgame' });
  evs.length = 0;
  s.hurtPlayer(p, 80, 52, 50);
  ok(p.hp === 100 && evs.some((m) => m.k === 'w26' && m.s === 'block' && m.kind === 'microgame'), 'boss damage is blocked while in microgame');

  // Passive hive modifier drain bleed during step(dt) is blocked while immune
  s.stage = 'hive';
  s.grace = 0;
  s.mods = ['bleeding'];
  p.drainAcc = 2.5;
  const hpBeforeStep = p.hp;
  s.step(1.5);
  ok(p.hp === hpBeforeStep && p.drainAcc === 0, 'passive hive drain bleed does not reduce HP while immune');

  // Microgame own failure penalty (doom) still applies as intended
  s.handle('a', { t: 'doom' });
  ok(p.hp === 50, 'failing a microgame (doom) still applies its own half-HP penalty');

  // Disabling wish feature turns off QTE/minigame immunity
  s.wishOff = { qteimmune: true };
  ok(isQteMinigameImmune(s, p) === false, 'turning off qteimmune disables immunity');
  s.hurtPlayer(p, 10, 52, 50);
  ok(p.hp < 50, 'player takes normal damage when qteimmune is switched off');
  s.wishOff = {};

  // Leaving QTE/minigame restores normal vulnerability
  p.hp = 100;
  s.handle('a', { t: 'w26', s: 'imm', on: 0, kind: '' });
  ok(p.inQteMinigame === false && !isQteMinigameImmune(s, p), 'clearing w26/imm restores vulnerability');
  s.hurtPlayer(p, 20, 52, 50);
  ok(p.hp < 100, 'player takes damage again once QTE/minigame ends');

  // Floor / transit / boss transitions reset immunity so nobody stays stuck immune
  s.handle('a', { t: 'w26', s: 'imm', on: 1, kind: 'qte' });
  s.loadFloor();
  ok(p.inQteMinigame === false, 'loadFloor clears inQteMinigame');
  s.handle('a', { t: 'w26', s: 'imm', on: 1, kind: 'wires' });
  s.loadTransit();
  ok(p.inQteMinigame === false, 'loadTransit clears inQteMinigame');
  s.handle('a', { t: 'w26', s: 'imm', on: 1, kind: 'microgame' });
  s.loadBossRoom();
  ok(p.inQteMinigame === false, 'loadBossRoom clears inQteMinigame');

  // Dead player cannot activate immunity
  p.dead = true;
  s.handle('a', { t: 'w26', s: 'imm', on: 1, kind: 'qte' });
  ok(p.inQteMinigame === false && isQteMinigameImmune(s, p) === false, 'dead players cannot activate immunity');
}

// ---- 4. Client sync, grace period, co-op forwarding, and HUD draw ----
{
  class FakeGame {
    resetFeatureRun() {}
    onFloor() {}
    update() {}
    onNetMsg() {}
    onFeatureEvent() { return false; }
    wishOn(id) { return !(this.settings && this.settings.wishOff && this.settings.wishOff[id]); }
  }
  class FakeUI {
    constructor(g) { this.g = g; this.W = 320; this.H = 240; this.ctx = ctx2d; }
    draw() {}
  }
  installWishBatch26Client(FakeGame, FakeUI);

  const sent = [];
  const tones = [];
  const g = new FakeGame();
  g.myId = 'a';
  g.mode = 'play';
  g.world = { floor: 1 };
  g.dead = false;
  g.time = 1.0;
  g.settings = { wishOff: {} };
  g.sound = { tone: (a) => tones.push(a) };
  g.toHost = (m) => sent.push(m);
  g.qte = { active: null };
  g.micro = { open: false };
  g.ui = { screen: null };
  g.resetFeatureRun();

  // Idle: nothing sent, not immune
  g.update(0.05);
  ok(!g.isQteMinigameImmuneClient() && sent.length === 0, 'idle client does not send immunity');

  // QTE pops up -> immediately becomes immune and syncs to host
  g.qte.active = { code: 'KeyJ', label: 'J' };
  g.update(0.05);
  ok(g.isQteMinigameImmuneClient() === true, 'client becomes immune when QTE activates');
  ok(sent.length === 1 && sent[0].t === 'w26' && sent[0].s === 'imm' && sent[0].on === 1 && sent[0].kind === 'qte', 'client syncs QTE immunity to host');

  // Switching to microgame updates kind without dropping immunity
  g.micro.open = true;
  g.update(0.05);
  ok(sent.length === 2 && sent[1].on === 1 && sent[1].kind === 'microgame', 'client updates active kind when microgame opens');

  // Closing both enters brief grace linger, then disables immunity cleanly
  g.qte.active = null;
  g.micro.open = false;
  g.update(0.2);
  ok(g.isQteMinigameImmuneClient() === true && g.w26GraceT > 0, 'brief exit grace keeps shield active right after minigame closes');
  g.update(W26.grace + 0.1);
  ok(g.isQteMinigameImmuneClient() === false, 'shield turns off once exit grace expires');
  ok(sent[sent.length - 1].on === 0, 'client notifies host when immunity ends');

  // Co-op host forwards remote w26 messages to sim.handle
  const s = makeSim();
  s.ensurePlayer('b');
  g.sim = s;
  g.onNetMsg('b', { t: 'w26', s: 'imm', on: 1, kind: 'wires' });
  ok(s.players.get('b').inQteMinigame === true && s.players.get('b').qteKind === 'wires', 'co-op host forwards remote player w26 immunity messages to Sim');

  // Block event triggers HUD flash & throttled shield chime
  ok(g.onFeatureEvent({ k: 'w26', s: 'block', id: 'a', kind: 'qte' }) === true, 'client consumes w26/block feature event');
  ok(g.w26BlockFlash === W26.blockFlash && tones.length === 1, 'block event flashes HUD and plays shield tone');
  g.onFeatureEvent({ k: 'w26', s: 'block', id: 'a', kind: 'qte' });
  ok(tones.length === 1, 'rapid shield blocks throttle sound chime');

  // UI.draw renders shield frame and pill cleanly across active, fading, and blocked states
  const ui = new FakeUI(g);
  g.qte.active = { code: 'KeyU', label: 'U' };
  g.update(0.05);
  let drawOk = true;
  try {
    ui.draw(0.016);
    g.qte.active = null;
    g.update(0.1);
    ui.draw(0.016);
  } catch (e) {
    drawOk = false;
  }
  ok(drawOk, 'UI.draw renders QTE/minigame immunity HUD without errors');

  // Turning off wish switch immediately clears immunity and notifies host
  g.settings.wishOff.qteimmune = true;
  g.update(0.05);
  ok(!g.isQteMinigameImmuneClient() && sent[sent.length - 1].on === 0, 'toggling qteimmune off immediately clears client and host shield');
}

console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
