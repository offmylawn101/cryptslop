// The nineteenth batch of wishes (src/wishbatch19.js). Run with `node tests/wishbatch19.test.mjs`
import './_seed.mjs';
const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ data: new Uint8ClampedArray(4) })), set: (t, k, v) => { t[k] = v; return true; } });
if (!globalThis.document) globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }), addEventListener() {} };
const THREE = await import('three');
const { readFileSync } = await import('node:fs');
const { Sim } = await import('../src/sim.js');
const { inLounge, propUnder, spawnSlot, FLOOR, WALL, T, W } = await import('../src/mapgen.js');
const { WISH_FEATURES } = await import('../src/wishbatch1.js');
const { goonCorner } = await import('../src/wishbatch16.js');
const { elementSpots } = await import('../src/wishbatch17.js');
const { W19, WISH19_FEATURES, STATUE_POSES, STATUE_LINES, plaqueName, statuePose, statueSpot, makeStatue, installWishBatch19Client } = await import('../src/wishbatch19.js');

let fails = 0, passes = 0;
function ok(c, msg) { if (c) passes++; else { fails++; console.log(`FAIL: ${msg}`); } }
const quiet = () => ({ broadcast: () => {}, sendTo: () => {}, nameOf: () => 'P' });
function sim() { const s = new Sim(quiet()); s.wishOff = {}; s.ensurePlayer('a'); s.startRun(); return s; }
ok(WISH19_FEATURES.length === 1 && WISH19_FEATURES.every((f) => WISH_FEATURES.includes(f)) && WISH19_FEATURES[0].by === 'RYAN', 'one switch on the WISH FEATURES screen, with the wisher on it');

// ---- the plaque ----
ok(plaqueName('Ryan') === 'RYAN' && plaqueName('hopper42') === 'HOPPER42', 'the plaque has your name, in capitals');
ok(plaqueName('') === 'YOU' && plaqueName(null) === 'YOU' && plaqueName('<b>!!</b>') === 'BB', 'no name: it says YOU. Odd letters are left off');
ok(plaqueName('A'.repeat(40)).length === 16, 'a long name is cut to fit');

// ---- where it stands ----
let statueMap = null;
{
  const s = sim();
  let found = 0, tried = 0;
  const poses = new Set();
  for (let k = 0; k < 60; k++) {
    s.floor = 1 + (k % 8); s.loadFloor(); tried++;
    const m = s.map, at = statueSpot(m);
    ok(STATUE_POSES.includes(statuePose(m)) && statuePose(m) === statuePose(m), 'each floor has a pose, the same every time you ask');
    poses.add(statuePose(m));
    if (!at) continue;
    found++;
    const i = Math.floor(at.x / T), j = Math.floor(at.z / T), kk = j * W + i;
    ok(inLounge(m, at.x, at.z) && m.type[kk] === FLOOR && at.k === kk && at.y === (m.spawn.y || 0), 'it stands on the lounge floor');
    ok([kk - 1, kk + 1, kk - W, kk + W].some((n) => m.type[n] === WALL), 'against a wall');
    ok(propUnder(m, at.x, at.z, 1.3) < 0 && (!m.horse || Math.hypot(m.horse.x - at.x, m.horse.z - at.z) >= 3), 'clear of the machines and the horse');
    ok(Math.hypot(at.x - m.spawn.x, at.z - m.spawn.z) >= W19.statue.minD, 'not where you appear');
    ok([0, 1, 2, 3, 4, 5, 6, 7].every((n) => { const p = spawnSlot(m, n); return Math.hypot(p.x - at.x, p.z - at.z) >= W19.statue.bees; }), 'nor where your friends appear');
    const gc = goonCorner(m);
    ok(!gc || Math.hypot(gc.x - at.x, gc.z - at.z) >= W19.statue.goons, 'not in the goon corner');
    ok(elementSpots(m).every((e) => Math.hypot(e.x - at.x, e.z - at.z) >= W19.statue.orbs), 'not inside an element orb');
    ok(Math.abs(Math.hypot(at.fx, at.fz) - 1) < 1e-6 && (m.spawn.x - at.x) * at.fx + (m.spawn.z - at.z) * at.fz > 0, 'it faces where you appear');
    ok(JSON.stringify(statueSpot(m)) === JSON.stringify(at), 'the same spot every time');
    if (!statueMap) statueMap = m;
  }
  ok(found >= tried * 0.8, `nearly every lounge has room for it (${found} of ${tried})`);
  ok(poses.size >= 3, 'the pose changes from floor to floor');
  ok(statueSpot(null) === null && statueSpot({ city: true }) === null, 'not on the rooftops');
}

// ---- the model ----
{
  for (const pose of STATUE_POSES) {
    const m = makeStatue('Ryan', pose), u = m.userData;
    ok(u.pose === pose && u.name === 'RYAN' && u.plaque && u.plaque.parent === m && u.head && u.armL && u.armR && u.legL && u.legR && u.mats.length > 10, `a golden bee on a plinth with a plaque (${pose})`);
    ok(u.bee.position.y === W19.statue.plinth && u.top > 2.5, 'it stands on top, and it is tall');
  }
  const arms = STATUE_POSES.map((p) => { const u = makeStatue('A', p).userData; return [u.armL.rotation.x, u.armL.rotation.z, u.armR.rotation.x, u.armR.rotation.z].map((v) => v.toFixed(2)).join(); });
  ok(new Set(arms).size === STATUE_POSES.length, 'every pose is its own pose');
  ok(makeStatue('A', 'nonsense').userData.pose === 'hero' && makeStatue().userData.name === 'YOU', 'an unknown pose is the hero pose, no name is YOU');
  ok(STATUE_LINES.length >= 6 && STATUE_LINES.every((l) => l === l.toUpperCase() && l.length <= 80), 'there is plenty to read, and it fits a toast');
}

// ---- the client ----
{
  const map = statueMap, at = statueSpot(map);
  ok(!!map && !!at, 'a lounge with a statue to test in');
  class G { update() { this.updated = true; } resetFeatureRun() { this.wasReset = true; } }
  installWishBatch19Client(G);
  const toasts = [], bursts = [], tones = [];
  const mk = (name = 'Ryan') => {
    const g = Object.assign(new G(), {
      sound: { play() {}, tone: (a) => tones.push(a) }, mode: 'play', time: 10, paused: false, dead: false, playerName: name,
      world: { map, stage: 'hive', floor: 2 }, mover: { pos: { x: map.spawn.x, y: map.spawn.y || 0, z: map.spawn.z } },
      wishOff: {}, wishOn(id) { return !this.wishOff[id]; }, ui: { toast: (t) => toasts.push(t), banner() {} },
      entityRoot: new THREE.Group(), stats: { n: 0, add() { this.n++; } }, particles: { burst: (...a) => bursts.push(a) },
    });
    g.resetFeatureRun();
    return g;
  };
  const run = (g, secs) => { for (let k = 0; k < secs * 50; k++) { g.time += 0.02; g.stepStatue(0.02); } };

  let g = mk();
  ok(g.wasReset && g.statueLine === 0, 'a new run starts from the first line');
  let t0 = toasts.length;
  run(g, 1);
  const S = g.statue;
  ok(S && S.model && S.model.parent === g.entityRoot && g.entityRoot.children.length === 1, 'the statue stands in the lounge');
  ok(S.model.position.x === at.x && S.model.position.z === at.z && S.model.userData.name === 'RYAN' && S.model.userData.pose === statuePose(map), 'in its spot, with YOUR name on it, in the pose of the floor');
  ok(toasts.length === t0 + 1 && /STATUE OF YOU/.test(toasts[t0]) && !S.near && bursts.length === 0, 'you are told once. From across the room it just stands there');
  // walk up
  g.mover.pos = { x: at.x + at.fx * 1.2, y: at.y, z: at.z + at.fz * 1.2 };
  t0 = toasts.length; const n0 = tones.length;
  run(g, 3);
  ok(g.statue.near && toasts.length === t0 + 1 && toasts[t0] === `RYAN: ${STATUE_LINES[0]}` && tones.length > n0 && g.stats.n === 1, 'walk up: one line, a little fanfare');
  ok(bursts.length >= 3, 'and it gleams while you admire it');
  // walk away and back: the next line
  g.mover.pos = { x: map.spawn.x, y: map.spawn.y || 0, z: map.spawn.z }; run(g, 0.2);
  const b0 = bursts.length; run(g, 2);
  ok(!g.statue.near && bursts.length === b0, 'walk away: it stops');
  g.mover.pos = { x: at.x + at.fx * 1.2, y: at.y, z: at.z + at.fz * 1.2 }; run(g, 0.2);
  ok(toasts[toasts.length - 1] === `RYAN: ${STATUE_LINES[1]}`, 'come back: a new line');
  // paused, dead
  g.paused = true; const b1 = bursts.length; run(g, 2); ok(bursts.length === b1, 'paused: no sparkles'); g.paused = false;
  g.dead = true; run(g, 0.1); ok(!g.statue.near, 'the dead do not admire themselves'); g.dead = false;
  // a new floor: a new statue, but you are not told again
  const map2 = { ...map };
  g.world = { map: map2, stage: 'hive', floor: 3 }; t0 = toasts.length;
  g.mover.pos = { x: map.spawn.x, y: map.spawn.y || 0, z: map.spawn.z };
  run(g, 0.1);
  ok(g.statue.map === map2 && g.entityRoot.children.length === 1 && toasts.length === t0, 'a new floor: one statue, the old one is gone, and you are not told twice');
  // a new name: a new plaque
  g.playerName = 'Queen Bee'; run(g, 0.1);
  ok(g.statue.model.userData.name === 'QUEEN BEE' && g.entityRoot.children.length === 1, 'change your name: the plaque changes');
  // every bee sees their own
  const h = mk('hopper42'); run(h, 0.1);
  ok(h.statue.model.userData.name === 'HOPPER42' && h.statue.model.position.x === g.statue.model.position.x, 'another bee sees their own name on it, in the same spot');
  // the switch, the stage, the rooftops
  g.wishOff = { statue: true }; g.stepStatue(0.02); ok(!g.statue && g.entityRoot.children.length === 0, 'switched off: no statue'); g.wishOff = {};
  g.stepStatue(0.02); ok(!!g.statue, 'switched on: it is back');
  g.world = { map, stage: 'boss', floor: 2 }; g.stepStatue(0.02); ok(!g.statue && g.entityRoot.children.length === 0, 'only in the hive');
  g.world = { map: { city: true, spawn: map.spawn }, stage: 'hive', floor: 3 }; g.stepStatue(0.02); ok(!g.statue, 'not on the rooftops');
  g.world = { map, stage: 'hive', floor: 2 }; g.mode = 'menu'; g.update(0.016);
  ok(g.updated && !g.statue, 'the game still updates, and the menu has no statue');
  g.mode = 'play'; g.update(0.016); ok(!!g.statue, 'in play, update puts it there');
}

const src = readFileSync(new URL('../src/wishbatch19.js', import.meta.url), 'utf8');
ok(!/fetch\(|XMLHttpRequest|WebSocket|eval\(|innerHTML/.test(src), 'no network, no eval');

console.log(fails ? `${fails} FAILURE(S), ${passes} passed` : `ALL WISH BATCH 19 TESTS PASSED (${passes} checks)`);
process.exit(fails ? 1 : 0);
