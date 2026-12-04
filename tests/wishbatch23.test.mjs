// The twenty-third batch of wishes (src/wishbatch23.js). Run with `node tests/wishbatch23.test.mjs`
import './_seed.mjs';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { Sim } from '../src/sim.js';
import { ENEMIES, ENEMY_TYPES, ENEMY_NAMES, HATS, HAT_IDS } from '../src/data.js';
import { ENEMY_BUILDERS, addHat } from '../src/models.js';
import { computeRetroDims } from '../src/retro.js';
import { WISH_FEATURES, WISH_OFF, SIDEARMS } from '../src/wishbatch1.js';
import { BINDABLE } from '../src/wishbatch5.js';
import '../src/wishbatch8.js';
import '../src/wishbatch10.js';
import '../src/wishbatch15.js';
import '../src/wishbatch16.js';
import '../src/wishbatch22.js';
import {
  W23, WORB23, WISH23_FEATURES, CHEESE_LINES, SNACK_THEME,
  isSnackland, snacklandMaps, hasActiveBoss, isBossMinigameProtected,
  aGunDamage, tankShellDamage, tankDamageTaken, awardChocoHat, computeResponsiveFov,
  makeSnackster, makeFlushFiend, makeCheeseWedge, makeCheeseWheel, makeAGun, makeAbramsTank,
  installWishBatch23Client,
} from '../src/wishbatch23.js';

const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ data: new Uint8ClampedArray(4) })), set: (t, k, v) => { t[k] = v; return true; } });
if (!globalThis.document) globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }), addEventListener() {} };

let fails = 0, passes = 0;
function ok(c, msg) { if (c) passes++; else { fails++; console.log(`FAIL: ${msg}`); } }
const quiet = () => ({ broadcast: () => {}, sendTo: () => {}, nameOf: () => 'P' });
function makeSim() { const s = new Sim(quiet()); s.wishOff = {}; s.ensurePlayer('a'); s.startRun(); return s; }

// ---- features & unique keybinds ----
ok(WISH23_FEATURES.length === 7 && WISH23_FEATURES.every((f) => WISH_FEATURES.includes(f) && f.by), 'all seven Batch 23 features are registered in WISH_FEATURES with wishers');
ok(new Set(BINDABLE.map((b) => b[1])).size === BINDABLE.length, 'every default keybind in BINDABLE is 100% unique');
for (const code of ['Minus', 'Backslash']) {
  ok(BINDABLE.some((b) => b[1] === code), `key ${code} is registered in BINDABLE`);
}

// ---- SNACKLAND FLOOR & CHOCO HAT (Seiru) ----
{
  ok(HATS.choco && HAT_IDS.includes('choco'), 'CHOCO HAT is registered in HATS and HAT_IDS');
  const head = new THREE.Group(), mats = [];
  const chocoMesh = addHat(head, 'choco', mats);
  ok(chocoMesh && chocoMesh.children.length >= 6 && mats.length >= 6, 'CHOCO HAT 3D model builds chocolate crown, wafers, and sprinkles');
  const meta = { hats: [] };
  ok(awardChocoHat(meta) === true && meta.hats.includes('choco') && meta.hat === 'choco', 'clearing Snackland unlocks and equips CHOCO HAT');
  ok(awardChocoHat(meta) === false && meta.hats.filter((h) => h === 'choco').length === 1, 'choco hat is not duplicated on repeat Snackland wins');
  // Seeded Snackland floor detection
  let hits = 0;
  for (let s = 1; s <= 120; s++) if (isSnackland(s, 1)) hits++;
  ok(hits > 5 && hits < 60, `Snackland floor rolls deterministically across seeds (${hits}/120)`);
  WISH_OFF.add('snackland');
  ok(!isSnackland(1, 1) && !isSnackland(7, 2), 'turning off snackland switch prevents Snackland floors');
  WISH_OFF.delete('snackland');
  const fakeMap = { seed: 1, floor: 1, rooms: [{}], theme: { name: 'DEFAULT' } };
  let snackSeed = 1;
  while (!isSnackland(snackSeed, 1) && snackSeed < 500) snackSeed++;
  fakeMap.seed = snackSeed;
  snacklandMaps(fakeMap);
  ok(fakeMap.snackland === true && fakeMap.theme === SNACK_THEME, 'snacklandMaps applies SNACK_THEME on Snackland floors');
  // GUMMY GOLEM enemy
  const si = ENEMY_TYPES.indexOf('snackster');
  ok(si >= 0 && ENEMIES.snackster && ENEMY_NAMES[si] === 'GUMMY GOLEM' && ENEMY_BUILDERS[si] === makeSnackster, 'GUMMY GOLEM enemy is registered with builder');
  const gm = makeSnackster();
  ok(gm.userData.w23 === 'snackster' && gm.userData.arms.length === 2, 'GUMMY GOLEM model builds cleanly');
}

// ---- CHEESE (soujaboy1977) ----
{
  ok(CHEESE_LINES.length >= 5, 'cheese quips exist');
  const wedge = makeCheeseWedge(1.2);
  ok(wedge.children.length >= 5, 'cheese wedge 3D model has rind and Swiss holes');
  const wheel = makeCheeseWheel();
  ok(wheel.userData.wheel && wheel.children.length >= 2, 'lounge cheese wheel 3D model builds cleanly');
  const s = makeSim();
  const p = s.players.get('a');
  p.hp = 50; p.maxHp = 100;
  s.ev({ k: 'orb', kind: WORB23.cheese, pid: 'a' });
  ok(p.hp === 50 + W23.cheese.heal, 'picking up a cheese wedge orb heals the player on host');
}

// ---- M1A2 ABRAMS TANK (soujaboy1977) ----
{
  ok(tankDamageTaken(100, true, true) === Math.round(100 * W23.abrams.armorMul), 'tank armor reduces incoming damage by 60%');
  ok(tankDamageTaken(100, false, true) === 100, 'no armor reduction outside tank');
  ok(tankShellDamage(1, 1, 0) === W23.abrams.shellDmg, 'direct 120mm tank shell deals base HE damage');
  ok(tankShellDamage(4, 1.5, 0) > tankShellDamage(1, 1, 0), 'tank shell scales with floor and dmgMul');
  ok(tankShellDamage(1, 1, 4) < tankShellDamage(1, 1, 0), 'tank shell splash falls off with distance');
  const worldTank = makeAbramsTank(false);
  const viewTank = makeAbramsTank(true);
  ok(worldTank.userData.turret && worldTank.children.length >= 10, 'M1A2 Abrams world model builds hull, treads, road wheels, and turret');
  ok(viewTank.userData.barrel && viewTank.children.length >= 3, 'M1A2 Abrams first-person cannon viewmodel builds cleanly');
  // Host armor & HE shell splash test
  const s = makeSim();
  const p = s.players.get('a');
  p.x = 50; p.y = 0; p.z = 50; // outside lounge
  p.hp = 100; p.maxHp = 100;
  s.handle('a', { t: 'w23', s: 'tank', on: 1 });
  ok(p.inTank === true, 'host tracks player inTank flag');
  s.hurtPlayer(p, 50, 52, 50);
  ok(p.hp > 70 && p.hp < 100, `tank armor reduced 50 dmg hit (hp=${p.hp})`);
  // Tank HE shell damages nearby enemy
  const e = s.addEnemy('grunt', 55, 0, 50, 1);
  const hp0 = e.hp;
  s.handle('a', { t: 'w23', s: 'shell', x: 55.2, y: 0.5, z: 50, m: 1 });
  ok(!s.enemies.has(e.id) || e.hp < hp0, '120mm HE shell damages/kills enemies in splash radius');
}

// ---- BOSS MINIGAME INVULNERABILITY (Twin) ----
{
  const s = makeSim();
  const p = s.players.get('a');
  p.x = 50; p.y = 0; p.z = 50;
  p.hp = 100; p.maxHp = 100;
  // Not in boss fight: minigame does not grant boss shield
  s.stage = 'hive';
  s.enemies.clear();
  s.handle('a', { t: 'w23', s: 'mg', on: 1 });
  ok(p.inMinigame === true, 'host tracks player inMinigame flag');
  ok(!hasActiveBoss(s) && !isBossMinigameProtected(s, p), 'no boss shield when no boss is active');
  // In boss fight: player is completely invulnerable while playing a minigame
  s.stage = 'boss';
  ok(hasActiveBoss(s) && isBossMinigameProtected(s, p), 'boss shield activates in boss stage while in minigame');
  const evs = [];
  const origEv = s.ev.bind(s);
  s.ev = (m) => { evs.push(m); origEv(m); };
  s.hurtPlayer(p, 40, 52, 50);
  ok(p.hp === 100 && evs.some((m) => m.k === 'w23' && m.s === 'mgblock'), 'boss damage is completely blocked during minigame');
  // Roaming boss on hive floor also triggers protection
  s.stage = 'hive';
  s.addEnemy('warden', 60, 0, 60, 1);
  ok(hasActiveBoss(s) && isBossMinigameProtected(s, p), 'roaming boss also grants minigame invulnerability');
  // Leaving minigame restores normal vulnerability
  s.handle('a', { t: 'w23', s: 'mg', on: 0 });
  s.hurtPlayer(p, 20, 52, 50);
  ok(p.hp < 100, 'player takes damage again once minigame closes');
  // Disabling wish feature turns off protection
  s.handle('a', { t: 'w23', s: 'mg', on: 1 });
  s.wishOff = { bossminigame: true };
  ok(!isBossMinigameProtected(s, p), 'turning off bossminigame disables shield');
}

// ---- A GUN (henribaur) ----
{
  ok(SIDEARMS.agun === 'A GUN', 'A GUN is registered in SIDEARMS');
  ok(aGunDamage(1, 1) === W23.agun.dmg, 'A GUN deals base damage on floor 1');
  ok(aGunDamage(6, 1.4) > aGunDamage(1, 1), 'A GUN damage scales with floor and multiplier');
  const gunM = makeAGun();
  ok(gunM.children.length >= 6, 'A GUN 3D model builds slide, barrel, grip, and sights');
}

// ---- THE FLUSH FIEND (aeydanbartlett30) ----
{
  const fi = ENEMY_TYPES.indexOf('flushfiend');
  ok(fi >= 0 && ENEMIES.flushfiend && ENEMY_NAMES[fi] === 'THE FLUSH FIEND' && ENEMY_BUILDERS[fi] === makeFlushFiend, 'THE FLUSH FIEND enemy is registered with builder');
  const fm = makeFlushFiend();
  ok(fm.userData.w23 === 'flushfiend' && fm.userData.head && fm.userData.water && fm.userData.mouth, 'THE FLUSH FIEND model has bowl, swirling water, and singing bee head');
  const s = makeSim();
  const evs = [];
  const origEv = s.ev.bind(s);
  s.ev = (m) => { evs.push(m); origEv(m); };
  const f = s.addEnemy('flushfiend', 40, 0, 40, 1);
  s.killEnemy(f, 'a', 'gun');
  ok(evs.some((m) => m.k === 'w23' && m.s === 'flushed'), 'killing THE FLUSH FIEND emits flushed bubble event');
}

// ---- MOBILE CONTROLS & RESPONSIVE UI (offmylawn) ----
{
  // Desktop 16:9 stays identical
  const d16 = computeRetroDims(1920, 1080, 240);
  ok(d16.lw === 427 && d16.lh === 240, `desktop 16:9 keeps 427x240 (got ${d16.lw}x${d16.lh})`);
  // Ultrawide 21:9
  const d21 = computeRetroDims(2560, 1080, 240);
  ok(d21.lw === 569 && d21.lh === 240, `ultrawide 21:9 scales cleanly (${d21.lw}x${d21.lh})`);
  // Portrait iPhone (390x844): never collapses below 260px wide!
  const pMob = computeRetroDims(390, 844, 240);
  ok(pMob.lw >= 260 && pMob.lh >= 500 && Math.abs((pMob.lw / pMob.lh) - (390 / 844)) < 0.02, `portrait phone maintains >=260px width and true aspect (${pMob.lw}x${pMob.lh})`);
  // Small portrait phone (320x568)
  const pSmall = computeRetroDims(320, 568, 240);
  ok(pSmall.lw >= 260 && pSmall.lh >= 400, `small portrait phone fits UI cleanly (${pSmall.lw}x${pSmall.lh})`);
  // Landscape phone (844x390)
  const lMob = computeRetroDims(844, 390, 240);
  ok(lMob.lw >= 480 && lMob.lh === 240, `landscape phone uses full widescreen (${lMob.lw}x${lMob.lh})`);
  // Portrait FOV adapts smoothly
  const landFov = computeResponsiveFov(90, 16 / 9);
  const portFov = computeResponsiveFov(90, 390 / 844);
  ok(portFov > landFov && portFov >= 62 && portFov <= 112, `portrait FOV widens sensibly (${portFov.toFixed(1)} vs ${landFov.toFixed(1)})`);
  // Touch CSS uses safe-area insets and non-overflowing flex topbar + MORE drawer
  const touchSrc = readFileSync(new URL('../src/touch.js', import.meta.url), 'utf8');
  ok(/safe-area-inset/.test(touchSrc) && /\.topbar/.test(touchSrc) && /\.drawer/.test(touchSrc) && /#touch\.portrait/.test(touchSrc), 'touch.js includes safe-area insets, flex topbar, MORE drawer, and portrait layout');
  // Wishes modal includes mobile responsive media query
  const wishSrc = readFileSync(new URL('../src/wishes.js', import.meta.url), 'utf8');
  ok(/@media\s*\(max-width:\s*640px\)/.test(wishSrc), 'wishes.js modal adapts cleanly to mobile viewports');
}

// ---- client installation sanity ----
{
  class FakeGame {
    onResize() {}
    resetFeatureRun() {}
    onFloor() {}
    update() {}
    updateWeapon() {}
    updateCamera() {}
    updateEntities() {}
    interact() {}
    toggleSaber() {}
    updateSidearm() {}
    orbMesh() { return null; }
    onWishOrb() { return false; }
    onFeatureEvent() { return false; }
    inputState() { return { speedMul: 1 }; }
    onOtherState() {}
    wishOn() { return true; }
    toHost(m) { this.sent.push(m); }
    dmgMul() { return 1; }
    modMul() { return 1; }
    addStyle() {}
    giveSidearm(k) { this.sidearms.add(k); this.sidearm = k; }
  }
  class FakeUI { draw() {} }
  installWishBatch23Client(FakeGame, FakeUI);
  const g = new FakeGame();
  g.sent = []; g.sidearms = new Set(); g.mode = 'play'; g.world = { floor: 1, stage: 'boss' };
  g.ui = { toast() {}, banner() {}, screen: null };
  g.sound = { play() {} };
  g.mover = { pos: { x: 0, y: 0, z: 0 }, horizontalSpeed: () => 0 };
  g.enemies = new Map();
  g.resetFeatureRun();
  g.giveSidearm('agun');
  g.toggleSaber();
  ok(g.sidearm === null, 'L cycles from A GUN back to class weapon');
  g.toggleSaber();
  ok(g.sidearm === 'agun', 'L cycles back to A GUN');
  g.tankOn();
  ok(g.inTank === true && g.sent.some((m) => m.t === 'w23' && m.s === 'tank' && m.on === 1), 'tankOn enables tank and notifies host');
  ok(g.inputState().speedMul > 1, 'driving M1A2 Abrams boosts speed multiplier');
  g.tankOff(true);
  ok(g.inTank === false && g.sent.some((m) => m.t === 'w23' && m.s === 'tank' && m.on === 0), 'tankOff exits tank and notifies host');
}

if (fails) { console.log(`${fails} FAILED (${passes} passed)`); process.exit(1); }
console.log(`ALL WISH BATCH 23 TESTS PASSED (${passes} checks)`);
