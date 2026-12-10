// The twenty-ninth batch of wishes (src/wishbatch29.js). Run with `node tests/wishbatch29.test.mjs`
import './_seed.mjs';
import * as THREE from 'three';
import { Sim } from '../src/sim.js';
import { ENEMY_TYPES } from '../src/data.js';
import { generateFloor } from '../src/mapgen.js';
import { WISH_FEATURES, SIDEARMS, WORB, installWishBatch1Client } from '../src/wishbatch1.js';
import { BINDABLE } from '../src/wishbatch5.js';
import '../src/wishbatch8.js';
import '../src/wishbatch10.js';
import '../src/wishbatch15.js';
import '../src/wishbatch16.js';
import '../src/wishbatch22.js';
import { WORB23 } from '../src/wishbatch23.js';
import '../src/wishbatch24.js';
import { WORB25, installWishBatch25Client } from '../src/wishbatch25.js';
import '../src/wishbatch26.js';
import '../src/wishbatch27.js';
import '../src/wishbatch28.js';
import {
  WORB29, W29, WISH29_FEATURES,
  isBowSweetSpot, bowChargeStats, stepBowArrow,
  makeBow, makeArrow, makeArcheryRack,
  installWishBatch29Client,
} from '../src/wishbatch29.js';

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

// ---- 1. Registry, SIDEARMS, WORB uniqueness & BINDABLE uniqueness ----
ok(
  WISH29_FEATURES.length === 1 && WISH29_FEATURES.every((f) => WISH_FEATURES.includes(f) && f.by === 'LUCASGUYOT'),
  'Batch 29 feature is registered in WISH_FEATURES with wisher credit LUCASGUYOT',
);
ok(SIDEARMS.bow === 'A BOW', 'SIDEARMS.bow is registered as A BOW');
{
  const orbIds = [
    ...Object.values(WORB),
    ...Object.values(WORB23),
    ...Object.values(WORB25),
    ...Object.values(WORB29),
  ];
  ok(new Set(orbIds).size === orbIds.length, 'WORB29.bow does not collide with any previous wish orb IDs');
}
ok(new Set(BINDABLE.map((b) => b[1])).size === BINDABLE.length, 'every default keybind in BINDABLE remains 100% unique');

// ---- 2. Pure helpers (draw curve, sweet spot, gravity kinematics) ----
{
  ok(isBowSweetSpot(0.5, 0.1) === false, 'partial draw is never a sweet spot');
  ok(isBowSweetSpot(1.0, 0.1) === true, 'full draw released quickly hits sweet spot');
  ok(isBowSweetSpot(1.0, 0.9) === false, 'over-held draw exits sweet-spot window');
  ok(isBowSweetSpot(0.96, -0.1) === false, 'negative hold time rejected');

  const quick = bowChargeStats(0.05, 1, 1, false);
  const half = bowChargeStats(0.5, 1, 1, false);
  const full = bowChargeStats(1.0, 1, 1, false);
  const sweet = bowChargeStats(1.0, 1, 1, true);
  const deep = bowChargeStats(1.0, 5, 1.5, false);

  ok(quick.full === false && quick.pierce === 1, 'quick-tap shot is not full draw and pierces 1');
  ok(half.speed > quick.speed && half.dmg > quick.dmg && half.gravity < quick.gravity, 'half draw scales speed/dmg up and gravity down');
  ok(full.full === true && full.pierce === W29.bow.fullPierce && full.speed > half.speed && full.dmg > half.dmg, 'full draw enables pierce x3 and max velocity');
  ok(sweet.sweet === true && sweet.dmg > full.dmg, `sweet spot adds bonus damage (${sweet.dmg} > ${full.dmg})`);
  ok(deep.dmg > full.dmg * 2, `floor and dmgMul scale arrow damage (${deep.dmg})`);

  const st = stepBowArrow({ x: 0, y: 2, z: 0, vx: 0, vy: 0, vz: -40, gravity: 10 }, 0.1);
  ok(st.vy === -1 && Math.abs(st.nz + 4) < 1e-6 && st.ny < 2 && st.len > 3.9, 'stepBowArrow applies gravity arc and forward motion');
}

// ---- 3. 3D low-poly model builders ----
{
  const bow = makeBow();
  ok(bow && bow.userData && bow.userData.w29Bow === true, 'makeBow returns tagged THREE.Group');
  ok(bow.userData.stringTop && bow.userData.stringBot && bow.userData.nocked && bow.userData.aGlow, 'makeBow exposes animated string, nocked arrow, and tip glow');

  const aNorm = makeArrow(false);
  const aFull = makeArrow(true);
  ok(aNorm && aNorm.userData.w29Arrow && !aNorm.userData.fullDraw, 'makeArrow(false) constructs normal arrow');
  ok(aFull && aFull.userData.w29Arrow && aFull.userData.fullDraw, 'makeArrow(true) constructs golden full-draw arrow');

  const rack = makeArcheryRack();
  ok(rack && rack.userData.w29Rack && rack.userData.item && rack.userData.target, 'makeArcheryRack constructs Honey Lounge stand with target and bow');
}

// ---- 4. Host Sim: enemy drops & co-op arrow relay ----
{
  const events = [];
  const sim = makeSim(events);
  // Test drop roll across many synthetic boss kills
  let bowDrops = 0;
  for (let i = 0; i < 40; i++) {
    const id = 9000 + i;
    const e = { id, type: 'grunt', x: 10, y: 0, z: 10, hp: 1, maxHp: 10, def: { boss: true, hp: 10 } };
    sim.enemies.set(id, e);
    sim.killEnemy(e, 'a', 'gun');
  }
  for (const orb of sim.orbs.values()) if (orb.kind === WORB29.bow) bowDrops++;
  ok(bowDrops > 0, `Sim.killEnemy drops WORB29.bow orbs when bow feature is on (${bowDrops} drops)`);

  // Wish toggled off: zero drops
  sim.orbs.clear();
  sim.wishOff = { bow: true };
  for (let i = 0; i < 40; i++) {
    const id = 9500 + i;
    const e = { id, type: 'grunt', x: 10, y: 0, z: 10, hp: 1, maxHp: 10, def: { boss: true, hp: 10 } };
    sim.enemies.set(id, e);
    sim.killEnemy(e, 'a', 'gun');
  }
  let offDrops = 0;
  for (const orb of sim.orbs.values()) if (orb.kind === WORB29.bow) offDrops++;
  ok(offDrops === 0, 'Sim.killEnemy drops 0 bow orbs when bow feature is toggled off');

  // Arrow relay event
  events.length = 0;
  sim.wishOff = {};
  sim.handle('a', { t: 'w29', s: 'arrow', o: [1, 2, 3], v: [0, 1, -50], g: 6, full: 1 });
  const ev = events.find((m) => m.t === 'ev' && m.k === 'w29' && m.s === 'arrow');
  ok(!!ev && ev.by === 'a' && ev.full === 1 && ev.v[2] === -50, 'Sim.handle relays w29 arrow events to lobby');

  // Arrow relay blocked when feature is off
  events.length = 0;
  sim.wishOff = { bow: true };
  sim.handle('a', { t: 'w29', s: 'arrow', o: [1, 2, 3], v: [0, 1, -50], g: 6, full: 1 });
  ok(!events.some((m) => m.t === 'ev' && m.k === 'w29'), 'Sim.handle ignores w29 arrow events when bow feature is off');
}

// ---- 5. Client: lounge rack, cycling, hold-to-draw, release-to-fire, pierce/headshot, wall stick, viewmodel & HUD ----
{
  class FakeGame {
    constructor() {
      this.mode = 'play';
      this.cls = 'hornet';
      this.dead = false;
      this.locked = true;
      this.time = 1;
      this.myId = 'a';
      this.settings = { wishOff: {} };
      this.entityRoot = new THREE.Group();
      this.viewmodel = new THREE.Group();
      const baseGun = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.3), new THREE.MeshBasicMaterial());
      this.viewmodel.add(baseGun);
      this.baseGun = baseGun;
      this.mover = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 } };
      this.world = { map: generateFloor(4242, 1), floor: 2 };
      this.enemies = new Map();
      this.sent = [];
      this.hitsSent = [];
      this.toasts = [];
      this.banners = [];
      this.sounds = [];
      this.tones = [];
      this.styles = [];
      this.honey = 0;
      this.hasSaber = false;
      this.saberOut = false;
      this.ui = {
        toast: (t) => this.toasts.push(t),
        banner: (b) => this.banners.push(b),
      };
      this.sound = {
        play: (s) => this.sounds.push(s),
        tone: (t) => this.tones.push(t),
      };
      this.particles = {
        burst: () => {},
        tracer: () => {},
      };
      this.stats = { add: () => {} };
      this.safe = false;
    }
    resetFeatureRun() {}
    onFloor() {}
    update() {}
    updateWeapon() {}
    updateCamera() {}
    updateEntities() {}
    interact() { this.fallbackInteract = true; }
    toggleSaber() { this.fallbackToggle = true; }
    onFeatureEvent() { return false; }
    inSafeZone() { return this.safe; }
    dmgMul() { return 1; }
    modMul() { return 1; }
    inputState() { return { speedMul: 1 }; }
    addHoney(n) { this.honey += n; }
    addStyle(n, lbl) { this.styles.push([n, lbl]); }
    eyePos() { return { x: this.mover.pos.x, y: this.mover.pos.y + 1.5, z: this.mover.pos.z }; }
    aim() { return { fwd: { x: 0, y: 0, z: -1 }, right: { x: 1, y: 0, z: 0 }, up: { x: 0, y: 1, z: 0 } }; }
    toHost(m) { this.sent.push(m); }
    sendHits(hits, weapon) { this.hitsSent.push({ hits: [...hits.entries()], weapon }); }
    enemyHitAt() { return { e: null, t: 999, mul: 1 }; }
    checkWishNews() {}
  }

  const drawCalls = [];
  class FakeUI {
    constructor(g) {
      this.g = g;
      this.W = 320;
      this.H = 200;
      this.screen = null;
      this.ctx = new Proxy({}, {
        get: (t, k) => (k in t ? t[k] : (...args) => { drawCalls.push([k, ...args]); }),
        set: (t, k, v) => { t[k] = v; return true; },
      });
    }
    draw() {}
  }

  installWishBatch1Client(FakeGame, FakeUI);
  installWishBatch25Client(FakeGame, FakeUI);
  installWishBatch29Client(FakeGame, FakeUI);

  const g = new FakeGame();
  const ui = new FakeUI(g);
  g.resetFeatureRun();
  g.onFloor({});

  ok(!!g.w29BowStand && !!g.w29BowStand.mesh, 'Honey Lounge Archery Rack spawns on floor load');

  // Stand near rack and press [E]
  g.mover.pos.x = g.w29BowStand.x;
  g.mover.pos.z = g.w29BowStand.z;
  g.interact();
  ok(g.sidearms.has('bow') && g.sidearm === 'bow', '[E] at Archery Rack gives and equips A BOW');
  const honeyAfterClaim = g.honey;
  g.interact();
  ok(g.honey === honeyAfterClaim && g.sidearm === 'bow', 're-interacting with Archery Rack equips without farming infinite honey');

  // L cycling includes A BOW and returns to class weapon
  g.toggleSaber();
  ok(g.sidearm === null, 'L cycles from A BOW back to class weapon');
  g.toggleSaber();
  ok(g.sidearm === 'bow', 'L cycles from class weapon back to A BOW');

  // Orb mesh & pickup
  const om = g.orbMesh(WORB29.bow);
  ok(!!om && om.userData.w29Bow === true, 'orbMesh(WORB29.bow) builds 3D bow pickup');
  ok(g.onWishOrb(WORB29.bow) === true, 'onWishOrb(WORB29.bow) handles bow orb pickup');

  // Viewmodel pre-population: never creates fallback club
  g.updateCamera(0.016);
  const vmBow = g.viewmodel.userData.side && g.viewmodel.userData.side.bow;
  ok(!!vmBow && vmBow.userData.w29Bow === true && vmBow.visible === true, 'updateCamera equips custom 3D bow viewmodel (not fallback club)');
  ok(g.baseGun.visible === false, 'base class weapon is hidden while holding A BOW');

  // Hold-to-draw tension & bowstring animation
  g.updateSidearm(0.1, true);
  ok(g.bowCharging === true && g.bowDraw > 0.1, 'holding fire starts drawing the bow');
  for (let i = 0; i < 8; i++) g.updateSidearm(0.1, true);
  ok(g.bowDraw >= W29.bow.fullCharge && g.bowFullPinged === true, 'holding through chargeTime reaches full draw and chimes');
  g.updateCamera(0.016);
  ok(vmBow.userData.stringTop.rotation.x < -0.4 && vmBow.userData.aGlow.visible === true, 'full draw flexes bowstring and lights arrowhead glow');

  // HUD draws bow tension bar + prompt without crashing
  drawCalls.length = 0;
  ui.draw(0.016);
  ok(drawCalls.length > 0, 'UI.draw renders bow HUD elements cleanly');

  // Release fires full-draw golden arrow & relays to host
  g.sent.length = 0;
  g.updateSidearm(0.016, false);
  ok(g.bowCharging === false && g.w29Arrows.length === 1, 'releasing trigger looses a 3D arrow');
  ok(g.w29Arrows[0].full === true && g.w29Arrows[0].pierce === W29.bow.fullPierce, 'full-draw arrow has full flag and pierce x3');
  ok(g.sent.some((m) => m.t === 'w29' && m.s === 'arrow' && m.full === 1), 'firing sends w29 arrow relay message to host');

  // Test piercing 3 enemies + headshot multiplier + knockback
  g.hitsSent.length = 0;
  g.sent.length = 0;
  g.world.map = null; // open void so no wall interrupts pierce test
  const fakeFoes = [
    { id: 101, type: ENEMY_TYPES.indexOf('grunt'), flash: 0 },
    { id: 102, type: ENEMY_TYPES.indexOf('grunt'), flash: 0 },
    { id: 103, type: ENEMY_TYPES.indexOf('grunt'), flash: 0 },
  ];
  let foeCursor = 0;
  g.enemyHitAt = () => {
    if (foeCursor >= fakeFoes.length) return { e: null, t: 999, mul: 1 };
    const e = fakeFoes[foeCursor++];
    return { e, t: 0.2, mul: e.id === 101 ? 2 : 1 };
  };
  g.updateW29Arrows(0.05);
  ok(g.hitsSent.length === 3, `full-draw arrow pierced all 3 targets (${g.hitsSent.length} hits)`);
  ok(g.hitsSent[0].weapon === 'bow' && g.hitsSent[0].hits[0][1] === g.hitsSent[1].hits[0][1] * 2, 'headshot target takes 2x arrow damage');
  ok(g.sent.filter((m) => m.t === 'kick').length === 3, 'full-draw arrow applies knockback to non-boss hits');
  ok(g.w29Arrows.length === 0, 'arrow expires cleanly after reaching its pierce cap');

  // Test wall sticking
  g.world.map = generateFloor(4242, 1);
  g.enemyHitAt = () => ({ e: null, t: 999, mul: 1 });
  const sp = g.world.map.spawn;
  const wallArr = g.spawnW29Arrow([sp.x, (sp.y || 0) + 1.2, sp.z], [0, -25, 0], 10, true, bowChargeStats(0.2, 1, 1, false));
  g.updateW29Arrows(0.2);
  ok(wallArr.stuck > 0, 'arrow sticks into solid floor/wall on impact');
  g.updateW29Arrows(W29.bow.stickLife + 0.5);
  ok(g.w29Arrows.length === 0, 'stuck arrow despawns cleanly after stickLife');

  // Test menu/lock interruption cancels draw without firing
  g.sideCd = 0;
  g.updateSidearm(0.2, true);
  ok(g.bowCharging === true, 'draw started before menu open');
  g.locked = false;
  g.updateSidearm(0.05, false);
  ok(g.bowCharging === false && g.w29Arrows.length === 0, 'losing pointer lock cancels draw without firing accidental arrow');

  // Test co-op remote arrow spawn (and self-echo suppression)
  g.onFeatureEvent({ k: 'w29', s: 'arrow', by: 'a', o: [0, 2, 0], v: [0, 0, -30], g: 8, full: 1 });
  ok(g.w29Arrows.length === 0, 'own arrow echo from host does not double-spawn');
  g.onFeatureEvent({ k: 'w29', s: 'arrow', by: 'teammate', o: [0, 2, 0], v: [0, 0, -30], g: 8, full: 1 });
  ok(g.w29Arrows.length === 1 && g.w29Arrows[0].mine === false, 'remote teammate arrow spawns visual projectile');

  // Test wish feature toggle off hides Honey Lounge rack
  g.settings.wishOff = { bow: true };
  g.onFloor({});
  ok(g.w29BowStand === null, 'Archery Rack does not spawn when bow feature is toggled off');
}

console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
