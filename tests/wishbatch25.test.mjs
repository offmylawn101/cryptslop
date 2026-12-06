// The twenty-fifth batch of wishes (src/wishbatch25.js). Run with `node tests/wishbatch25.test.mjs`
import './_seed.mjs';
import * as THREE from 'three';
import { Sim } from '../src/sim.js';
import { ENEMIES, ENEMY_TYPES, ENEMY_NAMES } from '../src/data.js';
import { ENEMY_BUILDERS } from '../src/models.js';
import { WISH_FEATURES, WISH_OFF, SIDEARMS } from '../src/wishbatch1.js';
import { BINDABLE } from '../src/wishbatch5.js';
import '../src/wishbatch8.js';
import '../src/wishbatch10.js';
import '../src/wishbatch15.js';
import '../src/wishbatch16.js';
import '../src/wishbatch22.js';
import '../src/wishbatch23.js';
import '../src/wishbatch24.js';
import {
  W25, WORB25, WISH25_FEATURES, BACKFIRE_LINES, BARNYARD_ANIMALS, BARNYARD_THEME, W25S,
  isBarnyard, barnyardMaps, pickBarnyardAnimal, hexbladeDamage,
  domainTickDamage, domainShatterDamage, addDomainCharge, isInsideDomain,
  makeBackfireBazooka, makeInfernalHexblade, makeHexCell,
  makeZomCow, makeMutCluck, makeSludgeHog,
  installWishBatch25Client,
} from '../src/wishbatch25.js';

const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ data: new Uint8ClampedArray(4) })), set: (t, k, v) => { t[k] = v; return true; } });
if (!globalThis.document) globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }), addEventListener() {} };

let fails = 0, passes = 0;
function ok(c, msg) { if (c) passes++; else { fails++; console.log(`FAIL: ${msg}`); } }
function makeSim(events = []) {
  const s = new Sim({ broadcast: (m) => events.push(m), sendTo: () => {}, nameOf: () => 'P' });
  s.wishOff = {};
  s.ensurePlayer('a');
  s.startRun();
  return s;
}

// ---- features, sidearms & unique keybinds ----
ok(WISH25_FEATURES.length === 4 && WISH25_FEATURES.every((f) => WISH_FEATURES.includes(f) && f.by), 'all four Batch 25 features are registered in WISH_FEATURES with wishers');
ok(new Set(BINDABLE.map((b) => b[1])).size === BINDABLE.length, 'every default keybind in BINDABLE is 100% unique');
ok(BINDABLE.some((b) => b[1] === 'Equal'), 'key Equal is registered in BINDABLE for Domain Expansion');
ok(SIDEARMS.backfire === 'BACKFIRE BAZOOKA' && SIDEARMS.hexblade === 'INFERNAL HEXBLADE', 'both new weapons are registered in SIDEARMS');
ok(WORB25.backfire < 0 && WORB25.hexblade < 0 && WORB25.hexcell < 0 && new Set(Object.values(WORB25)).size === 3, 'Batch 25 orb IDs are unique negative IDs');

// ---- 1. BACKFIRE BAZOOKA (aidantrainer2016) ----
{
  ok(BACKFIRE_LINES.length >= 5, 'backfire self-destruct quips exist');
  const baz = makeBackfireBazooka();
  ok(baz && baz.children.length >= 10, 'Backfire Bazooka 3D model builds launcher, hazard stripes, and backwards rocket');

  // Firing backfire kills ONLY the shooter (even in the Honey Lounge) and harms zero enemies
  const events = [];
  const s = makeSim(events);
  const p = s.players.get('a');
  p.hp = 100; p.maxHp = 100; p.dead = false;
  const foe = s.addEnemy('grunt', p.x + 1.5, p.y, p.z, 1);
  const foeHp0 = foe.hp;
  events.length = 0;
  s.handle('a', { t: 'w25', s: 'backfire' });
  ok(p.dead === true && p.hp === 0, 'Backfire Bazooka immediately kills the player who fires it');
  ok(s.enemies.has(foe.id) && foe.hp === foeHp0, 'Backfire Bazooka deals zero damage to nearby enemies');
  ok(events.some((m) => m.k === 'w25' && m.s === 'backfire' && m.id === 'a'), 'host broadcasts backfire event');
  ok(events.some((m) => m.k === 'pdie' && m.id === 'a'), 'host broadcasts player death event');

  // Respects wish switch off
  const s2 = makeSim();
  s2.wishOff = { backfire: 1 };
  const p2 = s2.players.get('a');
  p2.hp = 100; p2.dead = false;
  s2.handle('a', { t: 'w25', s: 'backfire' });
  ok(!p2.dead && p2.hp === 100, 'turning off backfire switch disables Backfire Bazooka self-destruct');
}

// ---- 2. INFERNAL HEXBLADE (joshfrankieperez) ----
{
  const blade = makeInfernalHexblade();
  ok(blade && blade.userData.blade && blade.children.length >= 6, 'Infernal Hexblade 3D model builds obsidian hilt and crimson plasma blade');
  const cell = makeHexCell();
  ok(cell && cell.children.length >= 4, 'Crimson Hex-Cell pickup 3D model builds cleanly');

  ok(hexbladeDamage(1, 1, true, 120, false) >= 120, 'charged hexblade obliterates regular enemies');
  ok(hexbladeDamage(1, 1, true, 1000, true) === Math.round(1000 * W25.hexblade.bossPct), 'charged hexblade deals heavy percentage cleave to bosses');
  ok(hexbladeDamage(1, 1, false, 120, false) === W25.hexblade.unchargedDmg, 'uncharged hilt strike deals base melee damage');
  ok(hexbladeDamage(4, 1.5, false, 120, false) > hexbladeDamage(1, 1, false, 120, false), 'uncharged hilt strike scales with floor and dmgMul');

  // Host hexcleave: charged one-shots regular enemy and chunks boss
  const s = makeSim();
  const p = s.players.get('a');
  p.x = 40; p.y = 0; p.z = 40;
  const reg = s.addEnemy('grunt', 42, 0, 40, 1);
  const boss = s.addEnemy('warden', 43, 0, 40, 1);
  const bossHp0 = boss.hp;
  s.handle('a', { t: 'w25', s: 'hexcleave', ids: [reg.id, boss.id], charged: 1, m: 1 });
  ok(!s.enemies.has(reg.id), 'charged Infernal Hexblade one-shots regular enemy on host');
  ok(s.enemies.has(boss.id) && boss.hp < bossHp0, `charged Infernal Hexblade chunks boss HP (${boss.hp}/${bossHp0})`);

  // Uncharged hilt strike deals modest damage without one-shotting high-HP enemy
  const tanky = s.addEnemy('brute', 42, 0, 41, 1);
  tanky.hp = tanky.maxHp = 220;
  s.handle('a', { t: 'w25', s: 'hexcleave', ids: [tanky.id], charged: 0, m: 1 });
  ok(s.enemies.has(tanky.id) && tanky.hp === 220 - W25.hexblade.unchargedDmg, 'uncharged hilt strike deals modest melee damage');
}

// ---- 3. BLIGHTED BARNYARD FLOOR & MUTATED FARM ANIMALS (joshfrankieperez) ----
{
  const expectedNames = { zomcow: 'ZOM-COW', mutcluck: 'MUTANT CLUCKER', sludgehog: 'SLUDGE HOG' };
  const expectedBuilders = { zomcow: makeZomCow, mutcluck: makeMutCluck, sludgehog: makeSludgeHog };
  for (const t of BARNYARD_ANIMALS) {
    const idx = ENEMY_TYPES.indexOf(t);
    ok(idx >= 0 && ENEMIES[t] && ENEMY_NAMES[idx] === expectedNames[t], `${t} registered in ENEMY_TYPES, ENEMIES, ENEMY_NAMES`);
    ok(ENEMY_BUILDERS[idx] === expectedBuilders[t], `${t} registered in ENEMY_BUILDERS`);
    const m = expectedBuilders[t]();
    ok(m && m.userData.w25 === t && m.userData.mats.length > 0, `${t} 3D model builds cleanly`);
  }
  ok(pickBarnyardAnimal(0.1) === 'zomcow' && pickBarnyardAnimal(0.5) === 'mutcluck' && pickBarnyardAnimal(0.9) === 'sludgehog', 'pickBarnyardAnimal covers all three zombie farm animals');

  // Seeded deterministic barnyard roll + forced floor
  W25S.forceFloor = -1;
  let hits = 0;
  for (let seed = 1; seed <= 120; seed++) if (isBarnyard(seed, 1)) hits++;
  ok(hits > 8 && hits < 60, `Blighted Barnyard floor rolls deterministically across seeds (${hits}/120)`);

  WISH_OFF.add('barnyard');
  ok(!isBarnyard(1, 1) && !isBarnyard(10, 2), 'turning off barnyard switch prevents Blighted Barnyard floors');
  WISH_OFF.delete('barnyard');

  // Forced next floor via Barnyard Signpost
  const events = [];
  const s = makeSim(events);
  s.floor = 1;
  s.handle('a', { t: 'w25', s: 'farmnext' });
  ok(W25S.forceFloor === 2 && events.some((m) => m.k === 'w25' && m.s === 'farmnext' && m.f === 2), 'Barnyard Signpost queues next floor as Blighted Barnyard');
  const fakeMap = { seed: 999, floor: 2, rooms: [{}], theme: { name: 'DEFAULT' } };
  barnyardMaps(fakeMap);
  ok(fakeMap.barnyard === true && fakeMap.theme === BARNYARD_THEME, 'barnyardMaps applies BARNYARD_THEME on queued Barnyard floor');
  W25S.forceFloor = -1;

  // Barnyard floor populates zombie mutated farm animals
  const s2 = makeSim();
  s2.floor = 2;
  W25S.forceFloor = 2;
  s2.loadFloor();
  const farmCount = [...s2.enemies.values()].filter((e) => BARNYARD_ANIMALS.includes(e.type)).length;
  ok(s2.map.barnyard === true && farmCount >= 1, `Blighted Barnyard floor spawns zombie mutated farm animals (${farmCount})`);
  W25S.forceFloor = -1;

  // Sludge Hog explodes in toxic sludge splash on death
  const ev3 = [];
  const s3 = makeSim(ev3);
  const hog = s3.addEnemy('sludgehog', 40, 0, 40, 1);
  const buddy = s3.addEnemy('grunt', 42, 0, 40, 1);
  buddy.hp = buddy.maxHp = 200;
  ev3.length = 0;
  s3.killEnemy(hog, 'a', 'shot');
  ok(ev3.some((m) => m.k === 'w25' && m.s === 'sludgepop'), 'killing a Sludge Hog broadcasts toxic sludgepop event');
  ok(buddy.hp < 200, `Sludge Hog death splash damages nearby enemies (${buddy.hp}/200)`);
}

// ---- 4. INFINITE HIVE DOMAIN (joshfrankieperez) ----
{
  ok(domainTickDamage(1, 1) === W25.domain.tickDmg, 'domain sure-hit tick damage matches base value');
  ok(domainTickDamage(5, 1.5) > domainTickDamage(1, 1), 'domain sure-hit damage scales with floor and dmgMul');
  ok(domainShatterDamage(1, 1) === W25.domain.shatterDmg, 'domain shatter damage matches base value');
  ok(addDomainCharge(90, 25) === 100 && addDomainCharge(10, -30) === 0, 'addDomainCharge clamps cleanly between 0 and 100');
  ok(isInsideDomain({ x: 10, z: 10, r: 15, t: 5 }, 18, 10) === true, 'isInsideDomain returns true inside radius');
  ok(isInsideDomain({ x: 10, z: 10, r: 15, t: 5 }, 30, 10) === false, 'isInsideDomain returns false outside radius');
  ok(isInsideDomain({ x: 10, z: 10, r: 15, t: 0 }, 10, 10) === false, 'expired domain is inactive');

  // Host domain expansion sure-hit ticks, healing, and shatter
  const events = [];
  const s = makeSim(events);
  const p = s.players.get('a');
  p.x = 50; p.y = 0; p.z = 50; p.hp = 60; p.maxHp = 100; p.dead = false;
  s.enemies.clear();
  const inside = s.addEnemy('brute', 54, 0, 50, 1);
  inside.hp = inside.maxHp = 600;
  const outside = s.addEnemy('brute', 80, 0, 50, 1);
  outside.hp = outside.maxHp = 600;
  events.length = 0;
  s.handle('a', { t: 'w25', s: 'domain', x: 50, y: 0, z: 50, m: 1 });
  ok(events.some((m) => m.k === 'w25' && m.s === 'domstart'), 'activating domain broadcasts domstart');
  for (let i = 0; i < 40; i++) { p.seen = s.time + 1; s.step(1 / 20); } // 2 seconds
  ok(inside.hp < 600, `domain sure-hit ticks damage enemies inside (${inside.hp}/600)`);
  ok(outside.hp === 600, 'domain does not hit enemies outside its radius');
  ok(p.hp > 60, `standing inside domain regenerates player HP (${p.hp}/100)`);
  ok(events.some((m) => m.k === 'w25' && m.s === 'domhit'), 'domain broadcasts sure-hit domhit visuals');
  // Run until shatter
  for (let i = 0; i < 160; i++) { p.seen = s.time + 1; s.step(1 / 20); }
  ok(events.some((m) => m.k === 'w25' && m.s === 'domend'), 'domain shatters and broadcasts domend when timer expires');
  ok(s.w25Domains.length === 0, 'expired domains are cleaned up on host');
}

// ---- Client integration check (sidearms, charges, domain buffs) ----
{
  class FakeGame {
    resetFeatureRun() { this.sidearms = new Set(); this.sidearm = null; }
    onFloor() {}
    update() {}
    updateWeapon() {}
    updateCamera() {}
    updateEntities() {}
    interact() {}
    toggleSaber() {}
    giveSidearm(k) { this.sidearms.add(k); this.sidearm = k; }
    updateSidearm() {}
    orbMesh() { return null; }
    onWishOrb() { return false; }
    onFeatureEvent() { return false; }
    inputState() { return { speedMul: 1 }; }
    dmgMul() { return 1; }
    sendHits() {}
  }
  class FakeUI { draw() {} }
  installWishBatch25Client(FakeGame, FakeUI);
  const g = new FakeGame();
  const sent = [];
  g.mode = 'play'; g.dead = false; g.cls = 'hornet'; g.myId = 'a';
  g.world = { floor: 1, map: { rooms: [{ x: 0, y: 0, w: 6, h: 6 }], roomOf: new Int16Array(56 * 56).fill(1) } };
  g.mover = { pos: { x: 40, y: 0, z: 40 }, vel: { x: 0, y: 0, z: 0 } };
  g.enemies = new Map();
  g.wishOn = () => true;
  g.sound = { play() {}, tone() {} };
  g.ui = { toast() {}, banner() {} };
  g.addStyle = () => {};
  g.toHost = (m) => sent.push(m);
  g.resetFeatureRun();

  // Picking up Hexblade sets 3 charges, swinging consumes 1, Hex-Cell restores 1
  g.onWishOrb(WORB25.hexblade);
  ok(g.sidearm === 'hexblade' && g.hexCharges === 3, 'picking up Infernal Hexblade equips it with 3 charges');
  g.swingHexblade();
  ok(g.hexCharges === 2, 'charged Infernal Hexblade swing consumes 1 charge');
  g.onWishOrb(WORB25.hexcell);
  ok(g.hexCharges === 3, 'picking up Crimson Hex-Cell restores 1 charge');

  // Cycling sidearms includes backfire and hexblade
  g.onWishOrb(WORB25.backfire);
  ok(g.sidearms.has('backfire') && g.sidearms.has('hexblade'), 'player owns both new sidearms');
  const seen = new Set();
  for (let i = 0; i < 4; i++) { g.toggleSaber(); seen.add(g.sidearm || 'none'); }
  ok(seen.has('backfire') && seen.has('hexblade') && seen.has('none'), 'L cycles cleanly through Backfire Bazooka, Infernal Hexblade, and class weapon');

  // Domain activation + inside-domain speed & damage boost
  g.domainCharge = 100;
  ok(g.activateDomain() === true && g.domainCharge === 0, 'activating Domain Expansion consumes 100% charge outside lounge');
  ok(sent.some((m) => m.t === 'w25' && m.s === 'domain'), 'client sends domain activation to host');
  g.onFeatureEvent({ k: 'w25', s: 'domstart', id: 1, by: 'a', x: 40, y: 0, z: 40, r: 15, dur: 9 });
  ok(g.inOwnDomain() === true, 'client detects player inside active domain');
  ok(Math.abs(g.inputState().speedMul - W25.domain.speedMul) < 0.001, 'inside domain grants +30% speed boost');
  ok(Math.abs(g.dmgMul() - W25.domain.dmgMul) < 0.001, 'inside domain grants +30% damage boost');
}

console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
