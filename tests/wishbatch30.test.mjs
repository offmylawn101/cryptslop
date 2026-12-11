// The thirtieth batch of wishes (src/wishbatch30.js). Run with `node tests/wishbatch30.test.mjs`
import './_seed.mjs';
import * as THREE from 'three';
import { Sim } from '../src/sim.js';
import { HATS, HAT_IDS, ENEMY_TYPES } from '../src/data.js';
import { addHat } from '../src/models.js';
import { generateFloor, inLounge } from '../src/mapgen.js';
import { WISH_FEATURES } from '../src/wishbatch1.js';
import { BINDABLE } from '../src/wishbatch5.js';
import '../src/wishbatch8.js';
import '../src/wishbatch10.js';
import '../src/wishbatch15.js';
import '../src/wishbatch16.js';
import '../src/wishbatch22.js';
import '../src/wishbatch23.js';
import { hasOtherLoungeInteractable } from '../src/wishbatch24.js';
import '../src/wishbatch25.js';
import '../src/wishbatch26.js';
import '../src/wishbatch27.js';
import '../src/wishbatch28.js';
import '../src/wishbatch29.js';
import {
  W30, WISH30_FEATURES, POTATO_LINES,
  unlockFedoraPotatoHat, taterShotDamage, fedoraTipAngle,
  partnerTargetPos, stepTaterShot, pickPotatoTarget,
  makeFedoraPotato, makePotatoCrate, makeHotTater,
  installWishBatch30Client,
} from '../src/wishbatch30.js';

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

// ---- 1. Registry, HATS & BINDABLE uniqueness ----
ok(
  WISH30_FEATURES.length === 1 && WISH30_FEATURES.every((f) => WISH_FEATURES.includes(f) && f.by === 'LINCOLNHATFIELD1'),
  'Batch 30 feature is registered in WISH_FEATURES with wisher credit LINCOLNHATFIELD1',
);
ok(
  HATS.fedorapotato && HATS.fedorapotato.name === 'FEDORA POTATO' && HAT_IDS.includes('fedorapotato'),
  'HATS.fedorapotato is registered in HATS and HAT_IDS',
);
ok(POTATO_LINES.length >= 6, 'POTATO_LINES provides multiple noir potato one-liners');
ok(new Set(BINDABLE.map((b) => b[1])).size === BINDABLE.length, 'every default keybind in BINDABLE remains 100% unique');

// ---- 2. Pure helpers ----
{
  const meta = { hats: ['none'] };
  const first = unlockFedoraPotatoHat(meta);
  const second = unlockFedoraPotatoHat(meta);
  ok(first === true && meta.hats.includes('fedorapotato') && meta.hat === 'fedorapotato', 'unlockFedoraPotatoHat unlocks & equips on first call');
  ok(second === false && meta.hats.filter((x) => x === 'fedorapotato').length === 1, 'unlockFedoraPotatoHat is idempotent on repeat call');

  const d1 = taterShotDamage(1, 1);
  const d5 = taterShotDamage(5, 1.5);
  ok(d1 === W30.partner.baseDmg && d5 > d1 * 2, `taterShotDamage scales with floor and dmgMul (${d1} -> ${d5})`);

  ok(fedoraTipAngle(0) === 0 && fedoraTipAngle(-1) === 0, 'fedoraTipAngle returns 0 at rest');
  ok(Math.abs(fedoraTipAngle(W30.tipDur / 2) - 1) < 1e-6, 'fedoraTipAngle peaks at 1 mid-animation');
  ok(fedoraTipAngle(W30.tipDur) < 1e-6, 'fedoraTipAngle returns smoothly to 0 at end');

  const tp = partnerTargetPos({ x: 10, y: 0, z: 10 }, 0, 0);
  ok(tp.x > 10.5 && tp.z > 10.5 && tp.y > 0.5, 'partnerTargetPos positions potato cleanly behind and beside player');

  const st = stepTaterShot({ x: 0, y: 2, z: 0, vx: 0, vy: 2, vz: -20, gravity: 5 }, 0.2);
  ok(Math.abs(st.vy - 1) < 1e-6 && Math.abs(st.nz + 4) < 1e-6 && st.len > 3.9, 'stepTaterShot applies gravity and forward travel');

  const gruntIdx = ENEMY_TYPES.indexOf('grunt');
  const finglerIdx = ENEMY_TYPES.indexOf('fingler');
  const enemies = new Map([
    [1, { id: 1, type: finglerIdx, model: { position: { x: 2, y: 0, z: 0 } } }],
    [2, { id: 2, type: gruntIdx, goneT: 1, model: { position: { x: 3, y: 0, z: 0 } } }],
    [3, { id: 3, type: gruntIdx, model: { position: { x: 8, y: 0, z: 0 } } }],
    [4, { id: 4, type: gruntIdx, model: { position: { x: 5, y: 0, z: 0 } } }],
  ]);
  const picked = pickPotatoTarget({ x: 0, y: 1, z: 0 }, enemies, 15, null);
  ok(picked && picked.e.id === 4, 'pickPotatoTarget skips fingler and goneT enemies and chooses closest hostile');
  const none = pickPotatoTarget({ x: 0, y: 1, z: 0 }, enemies, 3, null);
  ok(none === null, 'pickPotatoTarget returns null when no enemy is within range');
}

// ---- 3. 3D low-poly model builders & hat geometry ----
{
  const pot = makeFedoraPotato();
  ok(pot && pot.userData && pot.userData.w30Potato === true, 'makeFedoraPotato returns tagged THREE.Group');
  ok(pot.userData.fedora && pot.userData.body && pot.userData.shades, 'makeFedoraPotato includes separate animated fedora, body, and shades');

  const crate = makePotatoCrate();
  ok(crate && crate.userData && crate.userData.w30Crate && crate.userData.potato, 'makePotatoCrate constructs lounge crate with perched Fedora Potato');

  const tater = makeHotTater();
  ok(tater && tater.userData && tater.userData.w30Tater === true, 'makeHotTater builds hot tater projectile mesh');

  const head = new THREE.Group();
  const mats = [];
  const hatGroup = addHat(head, 'fedorapotato', mats);
  ok(hatGroup && hatGroup.children.length >= 6 && mats.length >= 6, `addHat renders fedorapotato cosmetic (${hatGroup.children.length} parts)`);
}

// ---- 4. Host Sim relay (co-op tater & tip broadcasts) ----
{
  const events = [];
  const sim = makeSim(events);
  sim.handle('a', { t: 'w30', s: 'tater', o: [1, 2, 3], v: [0, 1, -20] });
  const tEv = events.find((e) => e.k === 'w30' && e.s === 'tater');
  ok(!!tEv && tEv.by === 'a' && tEv.o[0] === 1 && tEv.v[2] === -20, 'Sim broadcasts w30/tater events to co-op clients');

  sim.handle('a', { t: 'w30', s: 'tip', x: 4, y: 1, z: 5 });
  const tipEv = events.find((e) => e.k === 'w30' && e.s === 'tip');
  ok(!!tipEv && tipEv.by === 'a' && tipEv.x === 4 && tipEv.z === 5, 'Sim broadcasts w30/tip events to co-op clients');

  events.length = 0;
  sim.wishOff = { fedorapotato: true };
  sim.handle('a', { t: 'w30', s: 'tater', o: [1, 2, 3], v: [0, 1, -20] });
  sim.handle('a', { t: 'w30', s: 'tip', x: 4, y: 1, z: 5 });
  ok(!events.some((e) => e.k === 'w30'), 'Sim ignores w30 messages when fedorapotato wish is toggled off');
}

// ---- 5. Client integration: lounge spawn, interact, buff, boss carry-over, partner combat, HUD ----
{
  const sent = [];
  const hitsSent = [];
  const toasts = [];
  const banners = [];
  const styles = [];
  const tones = [];
  let savedMeta = 0;

  class MockUI {
    constructor(g) {
      this.g = g;
      this.ctx = ctx2d;
      this.W = 320;
      this.H = 240;
      this.screen = null;
    }
    toast(m) { toasts.push(m); }
    banner(m) { banners.push(m); }
    draw() {}
  }

  class MockGame {
    constructor() {
      this.mode = 'play';
      this.dead = false;
      this.paused = false;
      this.myId = 'me';
      this.time = 1;
      this.yaw = 0;
      this.hp = 60;
      this.maxHp = 100;
      this.hat = 'none';
      this.meta = { hats: ['none'], hat: 'none' };
      this.entityRoot = new THREE.Group();
      this.mover = { pos: { x: 0, y: 0, z: 0 } };
      this.enemies = new Map();
      this.world = { map: generateFloor(1, 1337), stage: 'hive', floor: 2 };
      this.ui = new MockUI(this);
      this.buddy = { enabled: true };
      this.sound = { play() {}, tone: (a) => tones.push(a) };
      this.particles = { burst() {} };
      this.wishOff = {};
      this._safe = true;
    }
    wishOn(id) { return !this.wishOff[id]; }
    inSafeZone() { return this._safe; }
    dmgMul() { return 1; }
    moveOpts() { return { speedMul: 1 }; }
    resetFeatureRun() {}
    onFloor(msg) {
      if (msg && msg.br) {
        this.world.stage = 'boss';
      } else if (msg && msg.tr) {
        this.world.stage = 'city';
      } else {
        this.world.stage = 'hive';
        this.world.map = generateFloor(msg && msg.floor ? msg.floor : 1, (msg && msg.seed) || 1337);
      }
    }
    interact() { this._baseInteract = (this._baseInteract || 0) + 1; }
    update(dt) { this.time += dt; }
    onFeatureEvent() { return false; }
    addStyle(n, label) { styles.push([n, label]); }
    saveMeta() { savedMeta++; }
    toHost(m) { sent.push(m); }
    sendHits(map, src) { hitsSent.push({ hits: [...map.entries()], src }); }
    enemyHitAt(o, d, maxT) {
      for (const e of this.enemies.values()) {
        const p = e.model.position;
        const dist = Math.hypot(p.x - o.x, p.y + 0.8 - o.y, p.z - o.z);
        if (dist <= maxT + 0.8) return { e, t: Math.min(dist, maxT), mul: 1 };
      }
      return { e: null, t: maxT, mul: 1 };
    }
  }

  installWishBatch30Client(MockGame, MockUI);
  const g = new MockGame();
  g.resetFeatureRun();
  g.onFloor({ floor: 1, seed: 4242 });

  ok(!!g.w30Crate && !!g.w30Crate.potato, 'onFloor spawns Fedora Potato crate in the Honey Lounge');
  ok(inLounge(g.world.map, g.w30Crate.x, g.w30Crate.z), 'Fedora Potato crate spawns strictly inside the Honey Lounge');

  // Check Milk the Cat coexistence helper
  g.mover.pos = { x: g.w30Crate.x, y: g.w30Crate.y, z: g.w30Crate.z + 1.0 };
  ok(hasOtherLoungeInteractable(g) === true, 'hasOtherLoungeInteractable detects w30Crate so Milk does not steal E');

  // HUD prompt draw while standing near crate
  let drawErr = null;
  try { g.ui.draw(0.016); } catch (e) { drawErr = e; }
  ok(!drawErr, 'UI.draw renders lounge Fedora Potato prompt without errors');

  // Interact to tip hats & recruit partner
  g.interact();
  ok(g.w30GreetedFloor === true && g.w30Recruited === true && !!g.w30Partner, 'interacting tips hats and recruits the Fedora Potato as your partner');
  ok(g.w30Crate.potato === null, 'recruiting detaches the potato cleanly off the lounge crate');
  ok(g.w30DapperT === W30.buffSec, 'first greeting grants full 45s DAPPER SPUD buff');
  ok(Math.abs(g.dmgMul() - W30.dmgMul) < 1e-6, 'DAPPER SPUD boosts dmgMul by 12%');
  ok(Math.abs(g.moveOpts().speedMul - W30.speedMul) < 1e-6, 'DAPPER SPUD boosts moveOpts.speedMul by 10%');
  ok(g.meta.hats.includes('fedorapotato') && g.hat === 'fedorapotato' && savedMeta === 1, 'greeting unlocks, equips, and saves FEDORA POTATO hat');
  ok(sent.some((m) => m.t === 'heal' && m.a === W30.heal), 'greeting sends heal to host when player is injured');
  ok(sent.some((m) => m.t === 'w30' && m.s === 'tip'), 'greeting broadcasts w30/tip to host');
  ok(styles.some((s) => s[0] === W30.style && s[1] === "M'SPUD"), 'greeting awards M\'SPUD style bonus');
  ok(g.buddy.say && g.buddy.say.includes('POTATO'), 'Buzzby reacts to the Potato with a Fedora');
  ok(tones.length >= 3 && banners.length >= 1, 'greeting plays noir tip sound and shows banner');

  // Carry partner into boss room
  g.onFloor({ floor: 1, seed: 4242, br: 1 });
  ok(g.w30Recruited === true && !!g.w30Partner && g.w30Crate === null, 'recruited Fedora Potato Partner follows player into the boss room');

  // Partner fires Hot Tater at nearby enemy outside safe zone
  g._safe = false;
  g.w30ShotCd = 0;
  const gruntIdx = ENEMY_TYPES.indexOf('grunt');
  const enemy = { id: 77, type: gruntIdx, model: { position: { x: g.w30Partner.x, y: g.w30Partner.y, z: g.w30Partner.z - 5 } } };
  g.enemies.set(77, enemy);
  g.update(0.05);
  ok(g.w30Taters.length === 1 && sent.some((m) => m.t === 'w30' && m.s === 'tater'), 'Fedora Potato Partner automatically launches Hot Tater at nearby foe');

  // Step tater until impact
  for (let i = 0; i < 20 && g.w30Taters.length > 0; i++) g.update(0.05);
  ok(hitsSent.some((h) => h.src === 'fedorapotato' && h.hits.some(([id, d]) => id === 77 && d > 0)), 'Hot Tater hits enemy and calls sendHits with fedorapotato damage');
  ok(styles.some((s) => s[1] === 'HOT TATER'), 'Hot Tater impact awards HOT TATER style');

  // Remote co-op tater event spawns non-damaging visual tater
  const beforeTaters = g.w30Taters.length;
  ok(g.onFeatureEvent({ k: 'w30', s: 'tater', by: 'ally', o: [0, 1, 0], v: [0, 2, -10] }) === true, 'onFeatureEvent handles remote w30/tater');
  ok(g.w30Taters.length === beforeTaters + 1 && g.w30Taters[g.w30Taters.length - 1].mine === false, 'remote w30/tater spawns visual-only Hot Tater');

  // HUD draw while partner & buff are active
  drawErr = null;
  try { g.ui.draw(0.016); } catch (e) { drawErr = e; }
  ok(!drawErr, 'UI.draw renders DAPPER SPUD / partner HUD indicator cleanly');

  // Fresh hive floor resets crate & recruitment; wish toggle off disables buff & spawn
  g.onFloor({ floor: 2, seed: 5555 });
  ok(g.w30Recruited === false && g.w30GreetedFloor === false && !!g.w30Crate, 'next hive floor respawns Fedora Potato cleanly on his lounge crate');

  g.wishOff.fedorapotato = true;
  ok(g.dmgMul() === 1 && g.moveOpts().speedMul === 1, 'toggling fedorapotato off disables DAPPER SPUD multipliers immediately');
  g.onFloor({ floor: 3, seed: 6666 });
  ok(g.w30Crate === null && g.w30Partner === null, 'toggling fedorapotato off prevents spawning the crate');
}

console.log(`wishbatch30: ${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
