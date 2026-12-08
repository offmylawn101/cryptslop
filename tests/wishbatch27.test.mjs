// The twenty-seventh batch of wishes (src/wishbatch27.js). Run with `node tests/wishbatch27.test.mjs`
import './_seed.mjs';
import * as THREE from 'three';
import { Sim } from '../src/sim.js';
import { HATS, HAT_IDS } from '../src/data.js';
import { addHat } from '../src/models.js';
import { generateFloor, W, WALL, FLOOR } from '../src/mapgen.js';
import { WISH_FEATURES } from '../src/wishbatch1.js';
import { BINDABLE } from '../src/wishbatch5.js';
import '../src/wishbatch8.js';
import '../src/wishbatch10.js';
import '../src/wishbatch15.js';
import { pickFakeDoor } from '../src/wishbatch16.js';
import '../src/wishbatch22.js';
import '../src/wishbatch23.js';
import '../src/wishbatch24.js';
import '../src/wishbatch25.js';
import '../src/wishbatch26.js';
import {
  W27, WISH27_FEATURES, HOLLOW_LINES, HOLLOW_BUZZBY_LINES,
  grayDoorChanceRoll, hasGrayDoor, pickGrayDoor, clampHollowPos,
  isInGrayRoom, canOpenGrayDoor, awardHollowMask,
  makeGrayDoor, makeHollowChamber, makeHollowFigure,
  installWishBatch27Client,
} from '../src/wishbatch27.js';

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

// ---- 1. Feature registration, unique keybinds & HOLLOW MASK cosmetic ----
ok(
  WISH27_FEATURES.length === 1 && WISH27_FEATURES.every((f) => WISH_FEATURES.includes(f) && f.by === 'AEYDANBARTLETT30'),
  'Batch 27 feature is registered in WISH_FEATURES with wisher credit',
);
ok(new Set(BINDABLE.map((b) => b[1])).size === BINDABLE.length, 'every default keybind in BINDABLE remains 100% unique');
ok(HATS.hollow && HAT_IDS.includes('hollow') && HATS.hollow.name === 'HOLLOW MASK', 'HOLLOW MASK is registered in HATS and HAT_IDS');
{
  const h = addHat(new THREE.Group(), 'hollow', []);
  ok(h && h.children && h.children.length >= 6, 'addHat(..., "hollow") constructs the porcelain mask mesh');
}

// ---- 2. Exact 10% spawn probability & deterministic floor placement ----
{
  ok(W27.door.chance === 0.10, 'Gray Door spawn chance is exactly 10% (0.10)');
  let hits = 0;
  const N = 2000;
  for (let i = 1; i <= N; i++) {
    const r1 = grayDoorChanceRoll(i * 97, (i % 7) + 1);
    const r2 = grayDoorChanceRoll(i * 97, (i % 7) + 1);
    if (r1 !== r2) { ok(false, 'grayDoorChanceRoll must be deterministic'); break; }
    if (hasGrayDoor(i * 97, (i % 7) + 1)) hits++;
  }
  const rate = hits / N;
  ok(rate >= 0.075 && rate <= 0.125, `10% roll distribution is accurate across ${N} seeds (got ${(rate * 100).toFixed(2)}%)`);

  // Placement checks across real generated hive maps
  let placed = 0, validWalls = 0, nonOverlapFake = 0;
  for (let seed = 1001; seed <= 1040; seed++) {
    const map = generateFloor(seed, 1);
    const door = pickGrayDoor(map, true);
    if (!door) continue;
    placed++;
    const i = door.k % W, j = Math.floor(door.k / W);
    const dx = -door.nx, dz = -door.nz;
    const wk = (j + dz) * W + (i + dx);
    if (map.type[door.k] === FLOOR && map.roomOf[door.k] >= 1 && map.type[wk] === WALL) validWalls++;
    const fake = pickFakeDoor(map);
    if (!fake || Math.abs((fake.k % W) - i) > 1 || Math.abs(Math.floor(fake.k / W) - j) > 1) nonOverlapFake++;
  }
  ok(placed === 40, `pickGrayDoor places cleanly on all 40 test maps (placed ${placed})`);
  ok(validWalls === 40, 'every Gray Door sits on a valid non-lounge FLOOR tile anchored against a WALL');
  ok(nonOverlapFake === 40, 'Gray Door never overlaps THE LARGE FAKE DOOR');

  // City rooftop map never spawns Gray Door
  const cityMap = generateFloor(2026, 1);
  cityMap.city = true;
  ok(pickGrayDoor(cityMap, true) === null, 'Gray Door does not spawn on city maps');
}

// ---- 3. Pure helpers & 3D mesh builders ----
{
  const O = W27.room.origin;
  const wallClamp = clampHollowPos(O.x + 99, O.z - 99, true);
  ok(wallClamp.x === O.x + W27.room.halfW && wallClamp.z === O.z - W27.room.halfD, 'clampHollowPos keeps player inside chamber walls');

  const pushed = clampHollowPos(O.x, O.z + W27.room.figureZ, true);
  ok(Math.hypot(pushed.x - O.x, pushed.z - (O.z + W27.room.figureZ)) >= W27.room.figureR - 0.001, 'clampHollowPos prevents walking through figure while present');

  const freeCenter = clampHollowPos(O.x, O.z + W27.room.figureZ, false);
  ok(freeCenter.x === O.x && freeCenter.z === O.z + W27.room.figureZ, 'clampHollowPos allows walking through center after figure vanishes');

  const meta = { hats: ['none'], hat: 'none' };
  ok(awardHollowMask(meta) === true && meta.hats.includes('hollow') && meta.hat === 'hollow', 'awardHollowMask unlocks & equips HOLLOW MASK on first discovery');
  ok(awardHollowMask(meta) === false && meta.hats.filter((x) => x === 'hollow').length === 1, 'awardHollowMask does not duplicate hat on repeat discovery');

  const doorMesh = makeGrayDoor();
  ok(doorMesh && doorMesh.userData.leaf && doorMesh.userData.voidPlane && doorMesh.userData.w27 === 'grayDoor', 'makeGrayDoor builds hinged monochrome door mesh');
  const chamberMesh = makeHollowChamber();
  ok(chamberMesh && chamberMesh.userData.ring && chamberMesh.userData.exitGlow && chamberMesh.userData.w27 === 'chamber', 'makeHollowChamber builds stark monochrome chamber');
  const figMesh = makeHollowFigure();
  ok(figMesh && figMesh.userData.head && figMesh.userData.hands.length === 2 && figMesh.userData.runes.length === 3, 'makeHollowFigure builds the cracked-mask phantom with hands and orbiting runes');

  ok(HOLLOW_LINES.length === 3 && HOLLOW_BUZZBY_LINES.length >= 3, 'cryptic rune lines and Buzzby reactions are populated');
}

// ---- 4. Host (Sim) immunity, enemy ignoring, and parting gift ----
{
  const events = [];
  const s = makeSim(events);
  const p = s.players.get('a');
  p.x = 50; p.y = 0; p.z = 50;
  p.hp = 40; p.maxHp = 100; p.dead = false;
  s.stage = 'hive';
  s.enemies.clear();

  // Enter room: host sets inGrayRoom and ignores player for targeting & damage
  s.handle('a', { t: 'w27', s: 'room', on: 1 });
  ok(p.inGrayRoom === true && isInGrayRoom(s, p) === true, 'host marks player inGrayRoom on enter');

  const dummyEnemy = { x: 52, y: 0, z: 50 };
  const tgt = s.nearestTarget(dummyEnemy, [p]);
  ok(tgt.p === null, 'enemies ignore players inside the Hollow Chamber');

  s.hurtPlayer(p, 35, 52, 50);
  ok(p.hp === 40, 'hurtPlayer deals 0 damage while inside the Hollow Chamber');

  s.handle('a', { t: 'fall' });
  s.handle('a', { t: 'sunburn', d: 15 });
  ok(p.hp === 40, 'fall and sunburn damage are blocked while inside the Hollow Chamber');

  s.grace = 0;
  s.mods = ['bleeding'];
  p.drainAcc = 2.5;
  s.step(1.0);
  ok(p.hp === 40 && p.drainAcc === 0, 'hive bleed drain does not hurt player inside the Hollow Chamber');

  // Parting gift heals to full HP once per floor
  s.handle('a', { t: 'w27', s: 'gift' });
  ok(p.hp === 100 && p.grayGiftFloor === s.floor, 'host parting gift restores full HP');

  // Duplicate gift on the same floor does not re-heal
  p.hp = 60;
  s.handle('a', { t: 'w27', s: 'gift' });
  ok(p.hp === 60, 'host parting gift is capped to once per floor');

  // Exiting room restores normal damage & targeting
  s.handle('a', { t: 'w27', s: 'room', on: 0 });
  ok(p.inGrayRoom === false && isInGrayRoom(s, p) === false, 'host clears inGrayRoom on exit');
  const tgt2 = s.nearestTarget(dummyEnemy, [p]);
  ok(tgt2.p === p, 'enemies target player again after leaving the Hollow Chamber');
  s.hurtPlayer(p, 10, 52, 50);
  ok(p.hp < 60, 'player takes damage normally after leaving the Hollow Chamber');

  // Wish toggle off disables host protection
  s.wishOff = { graydoor: true };
  s.handle('a', { t: 'w27', s: 'room', on: 1 });
  ok(p.inGrayRoom === false && isInGrayRoom(s, p) === false, 'disabling graydoor in WISH FEATURES turns off host room protection');

  // Floor transition clears state
  s.wishOff = {};
  s.handle('a', { t: 'w27', s: 'room', on: 1 });
  s.loadFloor();
  ok(p.inGrayRoom === false && p.grayGiftFloor === null, 'loadFloor clears inGrayRoom and resets per-floor gift guard');
}

// ---- 5. Client full encounter lifecycle (open -> walk -> speak -> vanish -> reward -> exit -> door gone) ----
{
  class DummyGame {
    constructor() {
      this.mode = 'play';
      this.myId = 'a';
      this.dead = false;
      this.paused = false;
      this.locked = true;
      this.time = 10;
      this.hp = 55;
      this.maxHp = 100;
      this.yaw = 0;
      this.pitch = 0;
      this.riding = true;
      this.dismounted = false;
      this.settings = { wishOff: {}, fov: 90 };
      this.meta = { hats: ['none'], hat: 'none' };
      this.hat = 'none';
      this.entityRoot = new THREE.Group();
      this.camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.1, 200);
      this.viewmodel = new THREE.Group();
      this.viewHorse = new THREE.Group();
      this.mover = {
        pos: { x: 0, y: 0, z: 0 },
        prev: { x: 0, y: 0, z: 0 },
        vel: { x: 0, y: 0, z: 0 },
        onGround: true,
        eye: 1.6,
        prevEye: 1.6,
        events: [],
        teleport(x, y, z) { this.pos.x = this.prev.x = x; this.pos.y = this.prev.y = y; this.pos.z = this.prev.z = z; },
      };
      this.sent = [];
      this.toasts = [];
      this.honeyAdded = 0;
      this.styleAdded = 0;
      this.fired = 0;
      this.tones = 0;
      this.noises = 0;
      this.savedMeta = false;
      this.buddy = { enabled: true, say: '' };
      this.particles = { emit() {}, burst() {} };
      this.sound = {
        play() {},
        tone: () => { this.tones++; },
        noise: () => { this.noises++; },
      };
      this.ui = { toast: (m) => this.toasts.push(m) };
    }
    wishOn(id) { return !(this.settings.wishOff && this.settings.wishOff[id]); }
    resetFeatureRun() {}
    onFloor() {}
    onNetMsg() {}
    onFeatureEvent() { return false; }
    inSafeZone() { return false; }
    interact() { this.fallbackInteract = true; }
    updateLocal() { this.fallbackLocal = true; }
    safeCamera(ax, ay, az, tx, ty, tz) { this.camera.position.set(tx, ty, tz); return this.camera.position; }
    updateCamera() {}
    fire() { this.fired++; }
    dmgMul() { return 1; }
    moveOpts() { return { speedMul: 1 }; }
    update() {}
    inputState() { return { fwd: 1, side: 0, yaw: this.yaw, pitch: this.pitch }; }
    dismount() { this.riding = false; this.dismounted = true; }
    toHost(msg) { this.sent.push(msg); }
    addHoney(n) { this.honeyAdded += n; }
    addStyle(n) { this.styleAdded += n; }
    saveMeta() { this.savedMeta = true; }
  }
  class DummyUI {
    constructor(g) { this.g = g; this.W = 320; this.H = 240; this.ctx = ctx2d; this.screen = null; }
    draw() {}
  }

  installWishBatch27Client(DummyGame, DummyUI);

  // Find a seed that naturally rolls the 10% Gray Door on floor 1
  let hitSeed = 1;
  while (!hasGrayDoor(hitSeed, 1)) hitSeed++;
  const map = generateFloor(hitSeed, 1);

  const g = new DummyGame();
  const ui = new DummyUI(g);
  g.world = { stage: 'hive', floor: 1, seed: hitSeed, map };

  // First update spawns the Gray Door automatically
  g.update(0.016);
  ok(g.w27Door && g.w27Door.at && g.w27Door.mesh && g.w27Door.mesh.parent === g.entityRoot, 'client spawns Gray Door mesh on a 10% hit floor');

  // Stand far away: cannot open yet
  g.mover.teleport(g.w27Door.at.x + 20, g.w27Door.at.y, g.w27Door.at.z + 20);
  ok(canOpenGrayDoor(g) === false, 'canOpenGrayDoor is false when far from door');

  // Walk up to the Gray Door
  const at = g.w27Door.at;
  g.mover.teleport(at.x + at.nx * 1.1, at.y, at.z + at.nz * 1.1);
  ok(canOpenGrayDoor(g) === true, 'canOpenGrayDoor is true when standing in front of Gray Door');
  ui.draw(0.016); // renders prompt cleanly without throwing

  // Press E -> enters Hollow Chamber, dismounts horse, hides viewmodel, notifies host
  g.interact();
  ok(g.w27InRoom === true && g.dismounted === true, 'pressing E at Gray Door enters Hollow Chamber and dismounts horse');
  ok(g.w27Chamber && g.w27Chamber.parent === g.entityRoot && g.w27Figure && g.w27Figure.parent === g.entityRoot, 'Hollow Chamber and figure meshes mount cleanly');
  ok(g.inSafeZone() === true, 'player is in a safe zone while inside the Hollow Chamber');
  ok(g.sent.some((m) => m.t === 'w27' && m.s === 'room' && m.on === 1), 'client notifies host on entering Hollow Chamber');

  // Weapons do not fire inside the chamber & camera hides viewmodel
  g.fire();
  ok(g.fired === 0, 'weapons do not fire inside the Hollow Chamber');
  g.updateCamera(0.016);
  ok(g.viewmodel.visible === false, 'viewmodel hides cleanly inside the Hollow Chamber');

  // Walk forward toward the figure
  const startZ = g.mover.pos.z;
  for (let i = 0; i < 40; i++) g.updateLocal(0.02);
  ok(g.mover.pos.z < startZ, 'WASD walking moves player forward toward the figure inside the chamber');
  ok(g.nearHollowFigure() === true, 'walking forward brings player into talk range of THE UNWRITTEN DRONE');

  // Speak to figure and advance through all 3 lines -> vanish & rewards
  g.interact();
  ok(g.w27TalkStep === 0 && g.tones > 0, 'pressing E near figure starts cryptic dialogue with eerie tones');
  ui.draw(0.016); // renders dialogue box cleanly
  g.interact();
  ok(g.w27TalkStep === 1, 'pressing E advances to line 2');
  g.interact();
  ok(g.w27TalkStep === 2, 'pressing E advances to line 3');
  g.interact();
  ok(g.w27FigVanished === true && g.w27Figure === null, 'finishing dialogue vanishes the figure');
  ok(g.honeyAdded === W27.reward.honey && g.styleAdded === W27.reward.style, 'vanishing grants +100 honey and +150 style');
  ok(g.sent.some((m) => m.t === 'w27' && m.s === 'gift'), 'client requests full-HP parting gift from host');
  ok(g.hat === 'hollow' && g.meta.hats.includes('hollow') && g.savedMeta, 'client unlocks, equips, and saves HOLLOW MASK');
  ok(g.w27BlessT === W27.reward.blessSec && g.dmgMul() > 1.14 && g.moveOpts().speedMul > 1.14, 'HOLLOW BLESSING boosts speed and damage by +15%');
  ui.draw(0.016);

  // Leave chamber -> teleports back to floor, removes chamber & permanently vanishes Gray Door
  g.interact();
  ok(g.w27InRoom === false && g.w27Chamber === null, 'exiting Hollow Chamber cleans up chamber meshes');
  ok(g.viewmodel.visible === true, 'viewmodel visibility restores on exiting Hollow Chamber');
  ok(g.w27Door.consumed === true && g.w27Door.mesh === null, 'Gray Door permanently vanishes after exiting');
  ok(Math.hypot(g.mover.pos.x - (at.x + at.nx * 1.35), g.mover.pos.z - (at.z + at.nz * 1.35)) < 0.05, 'player returns to exact safe floor spot in front of where door stood');
  ok(g.sent.some((m) => m.t === 'w27' && m.s === 'room' && m.on === 0), 'client notifies host on leaving Hollow Chamber');
  ok(HOLLOW_BUZZBY_LINES.includes(g.buddy.say), 'Buzzby reacts with a spooked line after exiting');
  ok(canOpenGrayDoor(g) === false, 'consumed Gray Door cannot be reopened on the same floor');
  ui.draw(0.016); // renders HOLLOW BLESSING pill cleanly
}

console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
