// The twenty-second batch of wishes (src/wishbatch22.js). Run with `node tests/wishbatch22.test.mjs`
import './_seed.mjs';
const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ data: new Uint8ClampedArray(4) })), set: (t, k, v) => { t[k] = v; return true; } });
if (!globalThis.document) globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }), addEventListener() {} };
const THREE = await import('three');
const { readFileSync } = await import('node:fs');
const { Sim } = await import('../src/sim.js');
const { inLounge, propUnder, spawnSlot, FLOOR, T, W } = await import('../src/mapgen.js');
const { WISH_FEATURES } = await import('../src/wishbatch1.js');
const { BINDABLE } = await import('../src/wishbatch5.js');
const { goonCorner } = await import('../src/wishbatch16.js');
const { elementSpots } = await import('../src/wishbatch17.js');
const { statueSpot } = await import('../src/wishbatch19.js');
const { houseSpot } = await import('../src/wishbatch21.js');
const {
  W22, WISH22_FEATURES, DRINK_AID_LINES, PEARL_LINES, BARTY_LINES, POOP_LINES, TUTORIAL_STEPS,
  applyGreenUniform, knifeHandDamage, canRetrieveKnifeHand, stepKnifeSpear, stepHockeyMove, advanceTutorial,
  batch22LoungeSpots, makeKnifeHandSpear, makeDrinkAidMan, makePearlCaptain, makeBarty, makeDungPile, makeHockeySkates,
  installWishBatch22Client,
} = await import('../src/wishbatch22.js');

let fails = 0, passes = 0;
function ok(c, msg) { if (c) passes++; else { fails++; console.log(`FAIL: ${msg}`); } }
const quiet = () => ({ broadcast: () => {}, sendTo: () => {}, nameOf: () => 'P' });
function sim() { const s = new Sim(quiet()); s.wishOff = {}; s.ensurePlayer('a'); s.startRun(); return s; }

// ---- features & keybinds ----
ok(WISH22_FEATURES.length === 8 && WISH22_FEATURES.every((f) => WISH_FEATURES.includes(f) && f.by), 'all eight Batch 22 switches are on the WISH FEATURES screen with wishers');
ok(new Set(BINDABLE.map((b) => b[1])).size === BINDABLE.length, 'every default keybind in BINDABLE is unique');
for (const code of ['BracketLeft', 'BracketRight', 'Semicolon', 'Quote', 'F2']) {
  ok(BINDABLE.some((b) => b[1] === code), `key ${code} is registered in BINDABLE`);
}

// ---- GREEN MODE ----
{
  const postMat = { uniforms: { uGreen: { value: 0 } } };
  ok(applyGreenUniform(postMat, true) === W22.green.strength && postMat.uniforms.uGreen.value === W22.green.strength, 'green mode enables uGreen');
  ok(applyGreenUniform(postMat, false) === 0 && postMat.uniforms.uGreen.value === 0, 'switching green mode off resets uGreen to 0');
  const retro = readFileSync(new URL('../src/retro.js', import.meta.url), 'utf8');
  ok(/uniform float uGreen;/.test(retro) && /uGreen:\s*\{\s*value:\s*0\s*\}/.test(retro), 'retro.js declares and initializes uGreen');
}

// ---- KNIFE HANDS ----
{
  ok(knifeHandDamage(1, 1, false) === W22.knife.stabDmg && knifeHandDamage(1, 1, true) === W22.knife.spearDmg, 'base stab and spear damage');
  ok(knifeHandDamage(5, 1.5, true) > knifeHandDamage(1, 1, true), 'knife hand damage scales with floor and multiplier');
  const sp = { x: 0, y: 1.5, z: 0, vx: 0, vy: -5, vz: -20, stuck: false, life: 30 };
  for (let i = 0; i < 40 && !sp.stuck; i++) stepKnifeSpear(sp, null, 0.05);
  ok(sp.stuck && sp.y === 0.25 && sp.vx === 0 && sp.vz === 0, 'thrown knife hand flies and sticks into the ground');
  ok(!canRetrieveKnifeHand(sp, { x: 10, y: 0, z: 10 }), 'cannot retrieve knife hand from far away');
  ok(canRetrieveKnifeHand(sp, { x: sp.x + 0.5, y: 0, z: sp.z + 0.5 }), 'walking over the stuck knife hand retrieves it');
  const m = makeKnifeHandSpear();
  ok(m.userData.beacon && m.userData.mats.length >= 4, 'knife hand spear model has blade and retrieval beacon');
}

// ---- HOCKEY SKATES physics ----
{
  const vel = { x: 0, z: 0 };
  let res;
  for (let i = 0; i < 30; i++) res = stepHockeyMove(vel, { fwd: 1, side: 0, shift: false, yaw: 0 }, 0.02);
  ok(res.speed > 10 && vel.z < -10 && !res.backwards, 'hockey skates accelerate fast and smoothly forward');
  const beforeGlide = res.speed;
  stepHockeyMove(vel, { fwd: 0, side: 0, shift: false, yaw: 0 }, 0.2);
  ok(Math.hypot(vel.x, vel.z) > beforeGlide * 0.85, 'low ice drag preserves smooth glide momentum');
  // carving crossover boost
  const vCarve = { x: 0, z: -8 };
  const cRes = stepHockeyMove(vCarve, { fwd: 1, side: 1, shift: false, yaw: 0 }, 0.05);
  ok(cRes.carving && cRes.speed > 8 && Math.abs(cRes.bank) > 0, 'carving turns build crossover speed and lean');
  // Shift skates backwards smoothly
  const vBack = { x: 0, z: 0 };
  let bRes;
  for (let i = 0; i < 35; i++) bRes = stepHockeyMove(vBack, { fwd: 1, side: 0, shift: true, yaw: 0 }, 0.02);
  ok(bRes.backwards && vBack.z > 8 && Math.abs(bRes.facingYaw - Math.PI) < 1e-6, 'holding Shift skates smoothly backwards and turns player around');
}

// ---- TUTORIAL ----
{
  ok(TUTORIAL_STEPS.length === 6 && TUTORIAL_STEPS.some((s) => s.ev === 'eat' && /EAT/i.test(s.title + ' ' + s.body)), 'tutorial includes an explicit eating step');
  const tut = { open: true, step: 0, completed: false };
  ok(advanceTutorial(tut, 'move') && tut.step === 1, 'movement advances step 1 -> 2');
  ok(!advanceTutorial(tut, 'eat') && tut.step === 1, 'wrong event does not skip step 2');
  ok(advanceTutorial(tut, 'dash') && tut.step === 2, 'dash advances step 2 -> 3');
  ok(advanceTutorial(tut, 'fight') && tut.step === 3, 'fight advances step 3 -> 4 (eating)');
  ok(advanceTutorial(tut, 'eat') && tut.step === 4, 'eating advances step 4 -> 5');
  ok(advanceTutorial(tut, 'lounge') && tut.step === 5 && tut.completed, 'lounge advances to final step');
  ok(advanceTutorial(tut, 'next') && !tut.open, 'next on final step closes tutorial');
}

// ---- Lounge spots for Drink Aid Man, Captain Pearl Shell, Barty ----
let testMap = null;
{
  const s = sim();
  let allThree = 0, tried = 0;
  for (let k = 0; k < 40; k++) {
    s.floor = 1 + (k % 8); s.loadFloor(); tried++;
    const m = s.map, spots = batch22LoungeSpots(m);
    const list = [spots.drinkaid, spots.pearl, spots.barty].filter(Boolean);
    if (list.length === 3) allThree++;
    for (const sp of list) {
      const i = Math.floor(sp.x / T), j = Math.floor(sp.z / T), kk = j * W + i;
      ok(inLounge(m, sp.x, sp.z) && m.type[kk] === FLOOR && sp.y === (m.spawn.y || 0), 'NPC stands on lounge floor');
      ok(propUnder(m, sp.x, sp.z, 1.3) < 0, 'NPC clear of lounge machines');
      ok(Math.hypot(sp.x - m.spawn.x, sp.z - m.spawn.z) >= W22.npc.minD, 'NPC clear of spawn');
      ok([0, 1, 2, 3, 4, 5, 6, 7].every((n) => { const p = spawnSlot(m, n); return Math.hypot(p.x - sp.x, p.z - sp.z) >= 1.9; }), 'NPC clear of player spawn slots');
      const st = statueSpot(m); ok(!st || Math.hypot(st.x - sp.x, st.z - sp.z) >= 2.4, 'NPC clear of statue');
      const hs = houseSpot(m); ok(!hs || Math.hypot(hs.x - sp.x, hs.z - sp.z) >= 2.4, 'NPC clear of house');
      const gc = goonCorner(m); ok(!gc || Math.hypot(gc.x - sp.x, gc.z - sp.z) >= 2.8, 'NPC clear of goon corner');
      ok(elementSpots(m).every((e) => Math.hypot(e.x - sp.x, e.z - sp.z) >= 2.0), 'NPC clear of element orbs');
    }
    for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
      ok(Math.hypot(list[a].x - list[b].x, list[a].z - list[b].z) >= W22.npc.spacing, 'Batch 22 NPCs do not overlap each other');
    }
    ok(JSON.stringify(batch22LoungeSpots(m)) === JSON.stringify(spots), 'lounge spots are deterministic');
    if (!testMap && list.length === 3) testMap = m;
  }
  ok(allThree >= tried * 0.7, `most lounges fit all three NPCs (${allThree} of ${tried})`);
  ok(!batch22LoungeSpots(null).drinkaid && !batch22LoungeSpots({ city: true }).pearl, 'no lounge NPCs on rooftops');
}

// ---- 3D models & lines ----
{
  ok(makeDrinkAidMan(true).userData.mats.length >= 10 && makeDrinkAidMan(true).userData.kind === 'drinkaid', 'Drink Aid Man model builds');
  ok(makePearlCaptain().userData.mats.length >= 8 && makePearlCaptain().userData.kind === 'pearl', 'Captain Pearl Shell model builds');
  ok(makeBarty().userData.mats.length >= 8 && makeBarty().userData.kind === 'barty', 'Barty the Bartender model builds');
  ok(makeDungPile().userData.mats.length >= 3 && makeHockeySkates().userData.skates, 'dung pile and hockey skates models build');
  for (const list of [DRINK_AID_LINES, PEARL_LINES, BARTY_LINES, POOP_LINES]) {
    ok(list.length >= 5 && list.every((l) => l === l.toUpperCase() && l.length <= 95), 'dialogue lines are uppercase and toast-sized');
  }
}

// ---- client integration ----
{
  class G {
    update() { this.updated = true; }
    updateLocal() { this.localUpdated = true; }
    updateCamera() { this.camUpdated = true; }
    resetFeatureRun() { this.wasReset = true; }
    onFloor() { this.floorLoaded = true; }
  }
  class U {
    constructor(g) { this.g = g; this.W = 420; this.H = 240; this.ctx = ctx2d; this.buttons = []; }
    button(label, x, y, w, h, fn) { this.buttons.push({ label, x, y, w, h, fn }); }
    drawTitle() {}
    drawPause() {}
    drawHUD() {}
  }
  installWishBatch22Client(G, U);
  const toasts = [], banners = [], healed = [], sentHits = [], broken = [], sounds = [];
  const g = Object.assign(new G(), {
    time: 10, mode: 'play', paused: false, dead: false, cls: 'hornet', yaw: 0, pitch: 0,
    world: { map: testMap, stage: 'hive', floor: 2, seed: 7 },
    mover: { pos: { x: testMap.spawn.x, y: testMap.spawn.y || 0, z: testMap.spawn.z }, vel: { x: 0, y: 0, z: 0 }, onGround: true, horizontalSpeed: () => 0 },
    keys: new Set(),
    camera: new THREE.PerspectiveCamera(74, 1, 0.05, 120),
    viewmodel: { visible: true },
    retro: { postMat: { uniforms: { uGreen: { value: 0 } } } },
    wishOff: {}, wishOn(id) { return !this.wishOff[id]; },
    entityRoot: new THREE.Group(),
    enemies: new Map(),
    particles: { burst() {}, emit() {} },
    sound: { play: (n) => sounds.push(n), tone: () => sounds.push('tone') },
    toHost: (m) => { if (m.t === 'heal') healed.push(m.a); },
    sendHits: (h, src) => sentHits.push([h.size, src]),
    applyBreak: (v) => broken.push(v),
    safeCamera(ax, ay, az, tx, ty, tz) { this.camera.position.set(tx, ty, tz); return this.camera.position; },
    inSafeZone: () => false,
    aim: () => ({ fwd: { x: 0, y: 0, z: -1 } }),
    eyePos: () => ({ x: g.mover.pos.x, y: g.mover.pos.y + 1.5, z: g.mover.pos.z }),
  });
  const ui = new U(g);
  ui.toast = (t) => toasts.push(t);
  ui.banner = (b) => banners.push(b);
  g.ui = ui;

  g.resetFeatureRun();
  ok(g.wasReset && g.knifeHands === 2 && !g.hockeyOn && g.poopsEaten === 0, 'resetFeatureRun initializes Batch 22 state');

  // green mode updates on frame
  g.update(0.02);
  ok(g.retro.postMat.uniforms.uGreen.value === W22.green.strength, 'green mode active by default');
  g.wishOff.green = true; g.update(0.02);
  ok(g.retro.postMat.uniforms.uGreen.value === 0, 'green mode turns off cleanly');
  delete g.wishOff.green;

  // NPCs spawn in lounge and talk when approached
  const spots = batch22LoungeSpots(testMap);
  ok(g.w22Npcs && g.w22Npcs.drinkaid && g.w22Npcs.pearl && g.w22Npcs.barty, 'Drink Aid Man, Captain Pearl Shell, and Barty spawn in lounge');
  g.mover.pos = { x: spots.drinkaid.x, y: spots.drinkaid.y, z: spots.drinkaid.z };
  g.stepW22Npcs(0.02);
  ok(toasts.some((t) => DRINK_AID_LINES.includes(t)), 'Drink Aid Man greets you');

  // knife hands: shoot both, get denied on 3rd, walk over to retrieve
  g.mover.pos = { x: 10, y: 0, z: 10 };
  ok(g.shootKnifeHand() && g.knifeHands === 1, 'first knife hand shot (1 left)');
  g.time += 1;
  ok(g.shootKnifeHand() && g.knifeHands === 0, 'second knife hand shot (0 left)');
  g.time += 1;
  ok(!g.shootKnifeHand() && !g.knifeStab(), 'cannot shoot or stab with 0 knife hands');
  g.knifeSpears[0].stuck = true; g.knifeSpears[0].x = 10.4; g.knifeSpears[0].y = 0.5; g.knifeSpears[0].z = 10.4;
  g.stepKnifeHands(0.02);
  ok(g.knifeHands === 1 && g.knifeSpears.length === 1, 'walking over stuck knife hand retrieves it');
  g.time += 1;
  // stab enemy right in front
  g.enemies.set(99, { id: 99, type: 0, model: { position: { x: 10, y: 0, z: 8.5 } } });
  ok(g.knifeStab() && sentHits.some(([n, src]) => n === 1 && src === 'knife_stab'), 'knife stab hits enemy in front');

  // hockey skates: toggle on, move in 3rd person, shift backwards
  ok(g.toggleHockey(true) && g.hockeyOn, 'hockey skates toggle on');
  g.keys.add('KeyW'); g.keys.add('ShiftLeft');
  g.updateLocal(0.02);
  ok(g.hockeyBack && g.hockeyModel && g.hockeyModel.parent === g.entityRoot, 'hockey skates 3rd person model spawns and Shift skates backwards');
  g.updateCamera(0.02);
  ok(!g.viewmodel.visible && g.camera.position.z > g.mover.pos.z + 2, 'hockey skates switches to 3rd person camera behind player');
  g.toggleHockey(false);
  g.updateCamera(0.02);
  ok(g.viewmodel.visible && !g.hockeyModel, 'turning hockey skates off restores 1st person view');

  // eat poop + tutorial progression
  g.toggleTutorial(true);
  g.w22Tut.step = 3; // eating step
  g.time += 2;
  ok(g.eatPoop() && g.poopsEaten === 1 && healed.includes(W22.poop.heal), 'eating poop heals +5 HP and increments count');
  ok(g.w22Tut.step === 4, 'eating poop advances the tutorial eating lesson');
  ui.drawTitle(); ui.drawPause(); ui.drawHUD(0.02);
  ok(ui.buttons.some((b) => b.label === 'TUTORIAL'), 'title screen has optional TUTORIAL button');
  ok(ui.buttons.some((b) => b.label === 'HIDE TUTORIAL'), 'pause menu has TUTORIAL toggle');

  // floor transition restores knife hands
  g.onFloor({});
  ok(g.floorLoaded && g.knifeHands === 2 && g.knifeSpears.length === 0, 'new floor restores knife hands');
}

const src = readFileSync(new URL('../src/wishbatch22.js', import.meta.url), 'utf8');
ok(!/fetch\(|XMLHttpRequest|WebSocket|eval\(|innerHTML/.test(src), 'no network, no eval, no innerHTML');
const game = readFileSync(new URL('../src/game.js', import.meta.url), 'utf8');
ok(/import \{ installWishBatch22Client \} from '\.\/wishbatch22\.js'/.test(game) && /installWishBatch22Client\(Game, UI\)/.test(game), 'the game installs Batch 22');

console.log(fails ? `${fails} FAILURE(S), ${passes} passed` : `ALL WISH BATCH 22 TESTS PASSED (${passes} checks)`);
process.exit(fails ? 1 : 0);
