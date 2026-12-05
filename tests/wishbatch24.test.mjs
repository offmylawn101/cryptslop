// The twenty-fourth batch of wishes (src/wishbatch24.js). Run with `node tests/wishbatch24.test.mjs`
import './_seed.mjs';
import * as THREE from 'three';
import { Sim } from '../src/sim.js';
import { inLounge } from '../src/mapgen.js';
import { WISH_FEATURES } from '../src/wishbatch1.js';
import { BINDABLE } from '../src/wishbatch5.js';
import { installWishBatch15Client } from '../src/wishbatch15.js';
import {
  W24, WISH24_FEATURES, CAT_PET_LINES, CAT_CUDDLE_LINES, CAT_MILESTONES,
  catAffectionTitle, cuddlePosition, lookingDownAtCat, hasOtherLoungeInteractable, canPetCat,
  makePetHand, installWishBatch24Client,
} from '../src/wishbatch24.js';

const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ data: new Uint8ClampedArray(4) })), set: (t, k, v) => { t[k] = v; return true; } });
if (!globalThis.document) globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }), addEventListener() {} };

let fails = 0, passes = 0;
function ok(c, msg) { if (c) passes++; else { fails++; console.log(`FAIL: ${msg}`); } }
const quiet = () => ({ broadcast: () => {}, sendTo: () => {}, nameOf: () => 'P' });
function makeSim() { const s = new Sim(quiet()); s.wishOff = {}; s.ensurePlayer('a'); s.startRun(); return s; }

// ---- Feature registration & unique keybinds ----
ok(WISH24_FEATURES.length === 1 && WISH24_FEATURES.every((f) => WISH_FEATURES.includes(f) && f.by === 'DIHLICKER'), 'Batch 24 feature is registered in WISH_FEATURES with wisher credit');
ok(new Set(BINDABLE.map((b) => b[1])).size === BINDABLE.length, 'every default keybind in BINDABLE remains 100% unique');
ok(CAT_PET_LINES.length >= 5 && CAT_CUDDLE_LINES.length >= 5, 'pet and cuddle lines exist');
ok(CAT_MILESTONES[5] && CAT_MILESTONES[10] && CAT_MILESTONES[20], 'affection milestones exist');

// ---- Pure helpers & model ----
ok(catAffectionTitle(0) === 'LOUNGE CAT', '0 pets -> LOUNGE CAT');
ok(catAffectionTitle(1) === 'LIKES YOU', '1 pet -> LIKES YOU');
ok(catAffectionTitle(5) === 'FAVORITE BEE', '5 pets -> FAVORITE BEE');
ok(catAffectionTitle(10) === 'BEST FRIEND', '10 pets -> BEST FRIEND');
ok(catAffectionTitle(20) === 'SOULMATE', '20 pets -> SOULMATE');

const hand = makePetHand();
ok(hand && hand.userData.w24 === 'petHand' && hand.children.length >= 7, 'first-person petting hand model builds palm, wrist, thumb, and four fingers');

// ---- Client integration with Batch 15 Milk the Cat ----
{
  const s = makeSim();
  s.floor = 1;
  s.loadFloor();
  const map = s.map;

  class G {
    update() {}
    onFeatureEvent() { return false; }
    onFloor() {}
    resetFeatureRun() {}
    isClass2() { return false; }
    updateClass() {}
    class2Hud() {}
    updateCamera() {}
    interact() { this.fallbackInteract = (this.fallbackInteract || 0) + 1; }
    inputState() { return { speedMul: 1 }; }
    nearProp() { return this._prop || null; }
  }
  class U { draw() {} }

  installWishBatch15Client(G, U);
  installWishBatch24Client(G, U);

  const toasts = [], tones = [], bursts = [], sent = [], styles = [], statsAdded = [];
  const g = Object.assign(new G(), {
    mode: 'play', time: 0, paused: false, dead: false, yaw: 0, pitch: 0,
    hp: 60, maxHp: 100, keys: new Set(),
    world: { map, stage: 'hive', floor: 1 },
    mover: { pos: { x: map.spawn.x, y: map.spawn.y || 0, z: map.spawn.z } },
    wishOff: {}, wishOn(id) { return !this.wishOff[id]; },
    ui: { toast: (t) => toasts.push(t), banner() {} },
    sound: { ctx: {}, play() {}, tone: (t) => tones.push(t) },
    particles: { burst: (...a) => bursts.push(a) },
    toHost: (m) => sent.push(m),
    addStyle: (n, lbl) => styles.push([n, lbl]),
    stats: { add: (k) => statsAdded.push(k) },
    entityRoot: new THREE.Group(),
    viewmodel: new THREE.Group(),
    buddy: { enabled: true },
    enemies: new Map(),
  });

  // Spawn Milk via stepCat
  g.stepCat(1 / 60);
  ok(g.cat && g.cat.model && g.cat.model.parent === g.entityRoot, 'Milk spawns in the Honey Lounge');

  // Move player right next to Milk inside lounge
  const cp = g.cat.model.position;
  g.mover.pos = { x: cp.x + 0.8, y: cp.y, z: cp.z };
  if (!inLounge(map, g.mover.pos.x, g.mover.pos.z)) {
    g.mover.pos = { x: map.spawn.x, y: map.spawn.y || 0, z: map.spawn.z };
    cp.set(map.spawn.x + 0.5, map.spawn.y || 0, map.spawn.z);
  }
  ok(canPetCat(g), 'canPetCat is true when standing next to Milk in the lounge');

  // Standing next to a casino machine does not let Milk hijack E unless looking down at Milk
  g._prop = { kind: 'slot', x: g.mover.pos.x, z: g.mover.pos.z };
  ok(hasOtherLoungeInteractable(g) === true, 'detects nearby lounge prop');
  ok(canPetCat(g) === false, 'standing at a lounge machine keeps E for the machine when looking ahead');
  // Looking straight down toward Milk overrides and allows petting
  g.pitch = -0.8;
  g.yaw = Math.atan2(-(cp.x - g.mover.pos.x), -(cp.z - g.mover.pos.z));
  ok(lookingDownAtCat(g) === true && canPetCat(g) === true, 'looking down directly at Milk lets you pet her even near a prop');
  g._prop = null;
  g.pitch = 0;

  // Press E (interact) to pet Milk
  const fb0 = g.fallbackInteract || 0;
  g.interact();
  ok((g.fallbackInteract || 0) === fb0, 'interact() pets Milk instead of falling through');
  ok(g.catPets === 1 && g.cat.pets === 1, 'petting increments pet counters');
  ok(g.catPetAnim > 0 && g.catPetCd > 0, 'petting starts petting hand animation and cooldown');
  ok(g.cat.cuddling === true, 'petting Milk immediately starts a cuddle');
  ok(g.catCozyT === W24.cat.cozySec, 'petting & cuddling grants COZY CUDDLE buff');
  ok(sent.some((m) => m.t === 'heal' && m.a === W24.cat.petHeal), 'petting heals player when hurt');
  ok(styles.some((x) => x[1] === 'GOOD CAT'), 'first pet awards GOOD CAT style bonus');
  ok(statsAdded.includes('catPets') && statsAdded.includes('catCuddles'), 'stats track cat pets and cuddles');
  ok(g.buddy.say && g.buddy.say.includes('PURR'), 'Buzzby reacts with a jealous purr line on first floor cuddle');
  ok(tones.length >= 2 && bursts.length >= 2 && toasts.length >= 1, 'petting plays purr tones, bursts hearts, and shows toast');

  // Viewmodel shows petting hand while animating
  g.updateCamera(1 / 60);
  ok(g.viewmodel.userData.w24PetHand && g.viewmodel.userData.w24PetHand.visible === true, 'petting hand is visible on viewmodel during pet animation');

  // Speed boost applies from COZY CUDDLE
  ok(Math.abs(g.inputState().speedMul - W24.cat.cozySpeed) < 1e-6, 'COZY CUDDLE buff boosts movement speed');

  // Active cuddle steps: Milk orbits player inside lounge, emits hearts/purrs, and heals within floor budget
  const healsBefore = sent.filter((m) => m.t === 'heal').length;
  const heartsBefore = g.cat.hearts || 0;
  for (let i = 0; i < 150; i++) {
    g.time += 1 / 60;
    g.stepCat(1 / 60);
  }
  ok(g.cat.cuddling === true && g.cat.state === 'cuddle', 'Milk stays in active cuddle state while player stays nearby');
  ok(inLounge(map, g.cat.model.position.x, g.cat.model.position.z), 'Milk stays inside the Honey Lounge while cuddling');
  ok((g.cat.hearts || 0) > heartsBefore, 'Milk continuously produces hearts while cuddling');
  ok(sent.filter((m) => m.t === 'heal').length > healsBefore, 'cuddling gently heals the player');

  // Pet hand hides once animation finishes
  g.updateCamera(1 / 60);
  ok(g.viewmodel.userData.w24PetHand.visible === false, 'petting hand hides after animation completes');

  // Floor heal budget cap is respected
  for (let i = 0; i < 1200; i++) g.stepCat(1 / 60);
  const totalHealed = sent.filter((m) => m.t === 'heal').reduce((a, m) => a + m.a, 0);
  ok(totalHealed <= W24.cat.healBudget, `total lounge healing from Milk is capped at ${W24.cat.healBudget} HP (got ${totalHealed})`);

  // Walking far away ends cuddle cleanly without losing COZY CUDDLE buff
  const far = { x: g.cat.model.position.x + 10, y: 0, z: g.cat.model.position.z + 10 };
  g.mover.pos = far;
  g.stepCat(1 / 60);
  ok(g.cat.cuddling === false && g.catCozyT > 0, 'walking away ends cuddle cleanly and keeps COZY CUDDLE buff');

  // Auto-cuddle triggers when standing near purring Milk without pressing E
  g.mover.pos = { x: map.spawn.x, y: map.spawn.y || 0, z: map.spawn.z };
  g.cat.model.position.set(map.spawn.x + 0.8, map.spawn.y || 0, map.spawn.z);
  g.cat.state = 'purr';
  g.cat.closeT = 0;
  for (let i = 0; i < 120; i++) g.stepCat(1 / 60);
  ok(g.cat.cuddling === true, 'hanging out close to Milk automatically starts cuddles');

  // HUD draw works cleanly without throwing
  const ui = Object.assign(new U(), { g, W: 320, H: 200, screen: null, ctx: ctx2d });
  let drew = true;
  try { ui.draw(1 / 60); } catch (e) { drew = false; }
  ok(drew, 'HUD overlay draws cuddle glow, badge, and [E] PET MILK prompt cleanly');

  // Turning off wish feature disables petting and cuddles
  g.wishOff = { catcuddle: true };
  g.stepCat(1 / 60);
  ok(g.cat.cuddling === false && canPetCat(g) === false, 'switching off catcuddle disables petting and cuddles');
  ok(g.inputState().speedMul === 1, 'switching off catcuddle removes cozy speed bonus');

  // cuddlePosition stays inside lounge
  const edge = cuddlePosition(g.mover.pos, 0.5, map);
  ok(inLounge(map, edge.x, edge.z), 'cuddlePosition clamps safely inside lounge');
}

console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
