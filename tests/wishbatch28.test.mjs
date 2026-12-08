// The twenty-eighth batch of wishes (src/wishbatch28.js). Run with `node tests/wishbatch28.test.mjs`
import './_seed.mjs';
import * as THREE from 'three';
import { Sim } from '../src/sim.js';
import {
  ENEMIES, ENEMY_TYPES, ENEMY_NAMES, BOSS_TYPES, BOSS_ORDER,
  HONEY_FOR_KILL, SCORE, HATS, HAT_IDS, ATTACK_CD,
} from '../src/data.js';
import { ENEMY_BUILDERS, addHat } from '../src/models.js';
import { generateFloor } from '../src/mapgen.js';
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
import '../src/wishbatch26.js';
import '../src/wishbatch27.js';
import {
  W28, WISH28_FEATURES, MARROW_PHASES, MARROW_BLINK_QUIPS, MARROW_BUZZBY_LINES,
  marrowPhaseForRatio, marrowPhaseMeta, marrowAttackDamage, isPointInBeam,
  awardMarrowCrown, canToggleOmegaAltar,
  makeMarrowLord, makeMarrowTurret, makeOmegaAltar,
  installWishBatch28Client,
} from '../src/wishbatch28.js';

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

// ---- 1. Registry, data alignment, keybinds & OMEGA SKULL CROWN cosmetic ----
ok(
  WISH28_FEATURES.length === 1 && WISH28_FEATURES.every((f) => WISH_FEATURES.includes(f) && f.by === 'ANDERSONEDWARDS2'),
  'Batch 28 feature is registered in WISH_FEATURES with wisher credit',
);
ok(new Set(BINDABLE.map((b) => b[1])).size === BINDABLE.length, 'every default keybind in BINDABLE remains 100% unique');

const mIdx = ENEMY_TYPES.indexOf('marrowlord');
ok(mIdx >= 0, 'marrowlord is registered in ENEMY_TYPES');
ok(ENEMY_NAMES[mIdx] === 'SUPER MEGA OMEGA MARROW-LORD', 'marrowlord display name matches');
ok(ENEMIES.marrowlord && ENEMIES.marrowlord.boss === true && ENEMIES.marrowlord.hp >= 2000, 'marrowlord boss stats exist');
ok(BOSS_TYPES.includes(mIdx) && BOSS_ORDER.includes('marrowlord'), 'marrowlord is in BOSS_TYPES and BOSS_ORDER');
ok(ENEMY_TYPES.length === ENEMY_NAMES.length && ENEMY_TYPES.length === HONEY_FOR_KILL.length, 'enemy tables stay aligned');
ok(SCORE.marrowlord > 0 && HONEY_FOR_KILL[mIdx] > 0, 'marrowlord awards score and honey');
ok(typeof ENEMY_BUILDERS[mIdx] === 'function', 'marrowlord model builder is registered in ENEMY_BUILDERS');
ok(
  ['bonewall', 'marrowbeam', 'gravslam', 'marrowblink', 'omeganova'].every((k) => ATTACK_CD[k] > 0),
  'all 5 custom Marrow-Lord attacks are registered in ATTACK_CD',
);
ok(HATS.marrow && HAT_IDS.includes('marrow') && HATS.marrow.name === 'OMEGA SKULL CROWN', 'OMEGA SKULL CROWN is registered in HATS and HAT_IDS');
{
  const h = addHat(new THREE.Group(), 'marrow', []);
  ok(h && h.children && h.children.length >= 7, 'addHat(..., "marrow") constructs the Omega Skull Crown mesh');
}

// ---- 2. Pure helpers (4-phase progression, damage scaling, beam collision, crown unlock) ----
{
  ok(MARROW_PHASES.length === 4, 'exactly 4 Marrow-Lord phases exist');
  ok(marrowPhaseForRatio(1.0) === 1 && marrowPhaseForRatio(0.76) === 1, 'HP > 75% is Phase 1');
  ok(marrowPhaseForRatio(0.75) === 2 && marrowPhaseForRatio(0.51) === 2, 'HP 51%-75% is Phase 2');
  ok(marrowPhaseForRatio(0.50) === 3 && marrowPhaseForRatio(0.26) === 3, 'HP 26%-50% is Phase 3');
  ok(marrowPhaseForRatio(0.25) === 4 && marrowPhaseForRatio(0.01) === 4, 'HP <= 25% is Phase 4');
  ok(marrowPhaseMeta(1).roman === 'I' && marrowPhaseMeta(4).roman === 'IV', 'marrowPhaseMeta maps phase metadata');
  ok(marrowPhaseMeta(99).phase === 4 && marrowPhaseMeta(-2).phase === 1, 'marrowPhaseMeta clamps out-of-range inputs');

  const d1 = marrowAttackDamage(20, 1, 1, 1);
  const d4 = marrowAttackDamage(20, 4, 1, 1);
  const d4f5 = marrowAttackDamage(20, 4, 5, 1);
  ok(d4 > d1 && d4f5 > d4, `damage scales cleanly across phases and floors (${d1} < ${d4} < ${d4f5})`);

  // Beam segment collision checks
  ok(isPointInBeam(0, 0, 10, 0, 5, 0.5, 1.35) === true, 'point inside beam corridor is hit');
  ok(isPointInBeam(0, 0, 10, 0, 5, 3.0, 1.35) === false, 'point outside beam width is safe');
  ok(isPointInBeam(0, 0, 10, 0, -4, 0, 1.35) === false, 'point behind beam turret is safe');

  // Crown unlock helper
  const meta = { hats: ['party'], hat: 'party' };
  ok(awardMarrowCrown(meta) === true && meta.hats.includes('marrow') && meta.hat === 'marrow', 'first defeat unlocks and equips OMEGA SKULL CROWN');
  ok(awardMarrowCrown(meta) === false && meta.hats.filter((x) => x === 'marrow').length === 1, 'repeat defeat does not duplicate hat');
  ok(MARROW_BLINK_QUIPS.length >= 4 && MARROW_BUZZBY_LINES.phase4.length > 0, 'quips and Buzzby dialogue exist');
}

// ---- 3. 3D model builders ----
{
  const boss = makeMarrowLord();
  ok(boss && boss.userData && boss.userData.w28 === 'marrowlord', 'makeMarrowLord returns tagged THREE.Group');
  ok(Array.isArray(boss.userData.turrets) && boss.userData.turrets.length === 4, 'Marrow-Lord has 4 orbiting Marrow Turrets');
  ok(boss.userData.haloA && boss.userData.haloB && boss.userData.eyeMain && boss.userData.eyeAlt, 'Marrow-Lord has eye and halo parts');

  const turret = makeMarrowTurret();
  ok(turret && turret.children.length >= 5 && turret.userData.core, 'makeMarrowTurret builds horned turret skull');

  const altar = makeOmegaAltar();
  ok(altar && altar.userData && altar.userData.w28 === 'altar' && altar.userData.skull && altar.userData.ring, 'makeOmegaAltar builds lounge challenge plinth');
}

// ---- 4. Host Sim: Omega Challenge Altar arming, wish toggle off, and boss room queue ----
{
  const events = [];
  const s = makeSim(events);
  const p = s.players.get('a');
  ok(s.w28Armed === false, 'Omega Challenge starts disarmed');

  // Arm via handle
  s.handle('a', { t: 'w28', a: 'arm' });
  ok(s.w28Armed === true, 'handle w28 arm arms the Omega Challenge');
  ok(events.some((m) => m.k === 'w28' && m.s === 'arm' && m.on === 1), 'arming broadcasts w28 arm=1 event');
  ok(s.welcomeMsg().w28a === 1 && s.floorMsg().w28a === 1, 'welcomeMsg and floorMsg sync armed state');

  // Entering boss room on Floor 1 guarantees marrowlord when armed
  s.loadBossRoom();
  ok(s.w28Armed === false, 'entering boss room consumes armed flag');
  ok(s.bossQueue[0] === 'marrowlord', 'armed Omega Challenge queues SUPER MEGA OMEGA MARROW-LORD on Floor 1 boss room');
  s.spawnNextBoss();
  const spawned = [...s.enemies.values()].find((e) => e.type === 'marrowlord');
  ok(!!spawned, 'spawnNextBoss spawns SUPER MEGA OMEGA MARROW-LORD in boss arena');

  // Toggle disarm works
  s.stage = 'hive';
  s.handle('a', { t: 'w28', a: 'arm' });
  s.handle('a', { t: 'w28', a: 'arm' });
  ok(s.w28Armed === false, 'toggling altar twice disarms Omega Challenge');

  // Wish feature OFF replaces marrowlord with warden and blocks arming
  s.wishOff.marrowlord = true;
  s.handle('a', { t: 'w28', a: 'arm' });
  ok(s.w28Armed === false, 'disabled wish feature blocks arming the Omega Altar');
  s.floor = BOSS_ORDER.indexOf('marrowlord') + 1;
  s.loadBossRoom();
  const hasMarrow = [...s.enemies.values()].some((e) => e.type === 'marrowlord');
  ok(!hasMarrow && !s.bossQueue.includes('marrowlord'), 'disabled wish feature substitutes warden instead of marrowlord');
  p.dead = false;
}

// ---- 5. Host Sim: All 4 phases, burst phase-gate, attacks, parryable beams, exhaust & defeat ----
{
  const events = [];
  const s = makeSim(events);
  const p = s.players.get('a');
  s.handle('a', { t: 'w28', a: 'arm' });
  s.loadBossRoom();
  s.spawnNextBoss();
  const boss = [...s.enemies.values()].find((e) => e.type === 'marrowlord');
  ok(!!boss, 'Marrow-Lord spawned in boss arena');
  boss.awake = true;
  p.x = boss.x + 6; p.z = boss.z; p.y = boss.y;
  p.hp = p.maxHp = 200;

  const stepSim = (sec) => {
    for (let i = 0; i < Math.round(sec * 20); i++) {
      p.seen = s.time + 1;
      s.step(1 / 20);
    }
  };

  // Phase 1 init
  stepSim(0.1);
  ok(boss.w28Phase === 1, 'starts in Phase 1');
  ok(events.some((m) => m.k === 'w28' && m.s === 'phase' && m.phase === 1), 'emits Phase 1 event');

  // Huge single hit in Phase 1 stops at Phase 2 boundary instead of one-shotting past Phase 4
  s.damageEnemy(boss, 99999, 'a', 'gold');
  ok(boss.hp > 0 && boss.hp <= boss.maxHp * W28.thresholds[0], 'massive burst stops cleanly at Phase 2 threshold');
  stepSim(0.1);
  ok(boss.w28Phase === 2, 'transitions to Phase 2');
  ok(events.some((m) => m.k === 'w28' && m.s === 'phase' && m.phase === 2), 'emits Phase 2 event');
  ok((boss.w28Invuln || 0) > s.time, 'Phase 2 transition grants brief phase-shift invulnerability');

  // Invulnerability ignores damage during transition
  const hpDuringShift = boss.hp;
  s.damageEnemy(boss, 500, 'a', 'gun');
  ok(boss.hp === hpDuringShift, 'damage is ignored during phase transition invulnerability');

  // Advance past Phase 2 invuln -> drop to Phase 3
  boss.w28Invuln = 0;
  s.damageEnemy(boss, 99999, 'a', 'gun');
  stepSim(0.1);
  ok(boss.w28Phase === 3, 'transitions to Phase 3');
  ok(events.some((m) => m.k === 'w28' && m.s === 'phase' && m.phase === 3), 'emits Phase 3 event');

  // Advance past Phase 3 invuln -> drop to Phase 4
  boss.w28Invuln = 0;
  s.damageEnemy(boss, 99999, 'a', 'gun');
  stepSim(0.1);
  ok(boss.w28Phase === 4, 'transitions to Phase 4 (SUPER MEGA OMEGA LAST BREATH)');
  ok(events.some((m) => m.k === 'w28' && m.s === 'phase' && m.phase === 4), 'emits Phase 4 event');
  ok(boss.def.pattern.includes('omeganova'), 'Phase 4 unlocks omeganova pattern');

  // Test all 5 custom attacks directly
  boss.w28Invuln = 0;
  boss.busy = 0;
  events.length = 0;
  const proj0 = s.projs.size;
  s.bossAttack(boss, p, 6, 'bonewall');
  ok(s.projs.size > proj0 && events.some((m) => m.k === 'w28' && m.s === 'bonewall'), 'bonewall launches wave of projectiles');

  // marrowbeam: creates telegraph, then fires and respects parry!
  events.length = 0;
  s.bossAttack(boss, p, 6, 'marrowbeam');
  ok(s.w28Beams.length === W28.beam.counts[3], `Phase 4 marrowbeam spawns ${W28.beam.counts[3]} turret telegraphs`);
  ok(events.some((m) => m.k === 'w28' && m.s === 'beamwarn'), 'marrowbeam emits beamwarn event');
  p.parryUntil = s.time + 2;
  const hpBeforeParry = p.hp;
  stepSim(W28.beam.telegraph + 0.15);
  ok(events.some((m) => m.k === 'w28' && m.s === 'beamfire'), 'marrowbeam fires after telegraph');
  ok(p.hp === hpBeforeParry, 'parrying a Marrow Turret beam prevents damage');

  // gravslam: warns, then slams with shockwave and lift event
  events.length = 0;
  boss.busy = 0;
  s.bossAttack(boss, p, 6, 'gravslam');
  ok(events.some((m) => m.k === 'w28' && m.s === 'gravwarn'), 'gravslam emits gravwarn');
  stepSim(W28.gravslam.windup + 0.15);
  ok(events.some((m) => m.k === 'w28' && m.s === 'gravslam'), 'gravslam triggers lift + shockwave');

  // marrowblink: teleports and fires counter shards
  events.length = 0;
  boss.busy = 0;
  s.bossAttack(boss, p, 6, 'marrowblink');
  ok(events.some((m) => m.k === 'w28' && m.s === 'blink'), 'marrowblink teleports and broadcasts blink quip');

  // omeganova: runs spiral + fires mid-carousel beams + enters exhausted vulnerability window
  events.length = 0;
  boss.busy = 0;
  boss.w28Invuln = 0;
  s.bossAttack(boss, p, 6, 'omeganova');
  ok(events.some((m) => m.k === 'w28' && m.s === 'nova'), 'omeganova begins Phase 4 finale carousel');
  stepSim(W28.omeganova.dur + 0.15);
  ok(events.some((m) => m.k === 'w28' && m.s === 'exhaust'), 'omeganova ends in an exhausted vulnerability window');
  ok((boss.w28Exhaust || 0) > s.time, 'exhausted timer is active');

  // Exhausted window boosts incoming damage by 1.35x
  const hpPre = boss.hp;
  s.damageEnemy(boss, 100, 'a', 'gun');
  ok(Math.round(hpPre - boss.hp) === Math.round(100 * W28.omeganova.vulnMul), 'exhausted boss takes 1.35x damage');

  // Defeating Phase 4 emits defeat event and clears pending beams
  events.length = 0;
  s.damageEnemy(boss, 99999, 'a', 'gun');
  ok(!s.enemies.has(boss.id), 'Phase 4 boss can be defeated cleanly');
  ok(events.some((m) => m.k === 'w28' && m.s === 'defeat'), 'defeat emits w28 defeat event');
  ok(s.w28Beams.length === 0, 'pending beams are cleared on defeat');
}

// ---- 6. Client hooks: lounge altar placement, interact, phase visuals, defeat crown & HUD ----
{
  class FakeGame {
    resetFeatureRun() {}
    onFloor() {}
    updateEntities() {}
    interact() { this.fallbackInteract = true; }
    onFeatureEvent() {}
  }
  class FakeUI {
    draw() {}
  }
  installWishBatch28Client(FakeGame, FakeUI);

  const g = new FakeGame();
  const sent = [], banners = [], toasts = [], buddyLines = [], styles = [];
  g.mode = 'play';
  g.dead = false;
  g.paused = false;
  g.time = 10;
  g.entityRoot = new THREE.Group();
  g.enemies = new Map();
  g.meta = { hats: [], hat: 'none' };
  g.saveMeta = () => { g.saved = true; };
  g.wishOn = () => true;
  g.toHost = (m) => sent.push(m);
  g.sound = { play() {} };
  g.particles = { burst() {} };
  g.fxBoom = () => {};
  g.ui = { banner: (t) => banners.push(t), toast: (t) => toasts.push(t) };
  g.buddy = { say: (t) => buddyLines.push(t) };
  g.addStyle = (n, label) => styles.push([n, label]);

  const map = generateFloor(2028, 1);
  g.world = { map, stage: 'hive', portalOpen: false, boss: null };
  g.onFloor({ run: 1, floor: 1 });
  ok(!!g.w28Altar && !!g.w28Altar.mesh, 'onFloor places the Omega Challenge Altar in the Honey Lounge');

  // Move player to altar and interact
  g.mover = { pos: { x: g.w28Altar.x, y: g.w28Altar.y, z: g.w28Altar.z }, vel: { x: 0, y: 0, z: 0 } };
  ok(canToggleOmegaAltar(g) === true, 'canToggleOmegaAltar returns true beside the lounge altar');
  g.interact();
  ok(sent.some((m) => m.t === 'w28' && m.a === 'arm'), 'pressing E beside altar sends w28 arm message');

  // Handle client events: arm, phase 4, beamwarn -> beamfire, gravslam, defeat
  g.onFeatureEvent({ k: 'w28', s: 'arm', on: 1 });
  ok(g.w28Armed === true && banners.some((b) => b.includes('ARMED')), 'client arm event sets w28Armed and shows banner');

  g.onFeatureEvent({ k: 'w28', s: 'phase', phase: 4, x: 5, y: 0, z: 5 });
  ok(g.w28Phase === 4 && banners.some((b) => b.includes('PHASE IV')) && buddyLines.some((l) => l.includes('PHASE FOUR')), 'Phase 4 event updates phase, shows banner, and triggers Buzzby');

  g.onFeatureEvent({ k: 'w28', s: 'beamwarn', id: 77, phase: 4, x0: 0, y: 1, z0: 0, x1: 10, z1: 0, tt: 0.6 });
  ok(g.w28BeamFx.length === 1 && g.w28BeamFx[0].firing === false, 'beamwarn spawns telegraph mesh');
  g.onFeatureEvent({ k: 'w28', s: 'beamfire', id: 77, phase: 4, x0: 0, y: 1, z0: 0, x1: 10, z1: 0 });
  ok(g.w28BeamFx.length === 1 && g.w28BeamFx[0].firing === true, 'beamfire replaces telegraph with firing plasma laser');

  g.onFeatureEvent({ k: 'w28', s: 'gravslam', vy: 11.5, x: 5, y: 0, z: 5 });
  ok(g.mover.vel.y >= 11.5, 'gravslam launches local player upward');

  // Animate Marrow-Lord and draw Phase 4 HUD without throwing
  const bossModel = makeMarrowLord();
  g.enemies.set(99, { id: 99, type: mIdx, hp: 0.2, st: 2, model: bossModel });
  g.world.boss = { id: 99, type: mIdx, hp: 0.2 };
  g.updateEntities(0.05);
  ok(bossModel.userData.haloA.visible && bossModel.userData.haloB.visible, 'Phase 4 activates twin Omega Halo rings');
  ok(bossModel.userData.turrets.every((t) => t.visible), 'Phase 4 shows all 4 orbiting Marrow Turrets');

  const ui = new FakeUI();
  ui.g = g; ui.ctx = ctx2d; ui.W = 480; ui.H = 270; ui.safe = { top: 0 };
  let hudThrew = false;
  try { ui.draw(0.05); } catch (err) { hudThrew = true; console.error(err); }
  ok(!hudThrew, 'enhanced 4-phase boss HUD draws cleanly without throwing');

  g.onFeatureEvent({ k: 'w28', s: 'defeat', x: 5, y: 0, z: 5 });
  ok(g.meta.hats.includes('marrow') && g.meta.hat === 'marrow' && g.hat === 'marrow' && g.saved, 'defeat unlocks, equips, and saves OMEGA SKULL CROWN');
  ok(styles.some((s2) => s2[0] === W28.reward.style && s2[1] === 'OMEGA SLAYER'), 'defeat awards OMEGA SLAYER style bonus');
  ok(g.w28BeamFx.length === 0, 'defeat cleans up active beam meshes');
}

console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
