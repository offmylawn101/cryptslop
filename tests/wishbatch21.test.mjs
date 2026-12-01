// The twenty-first batch of wishes (src/wishbatch21.js). Run with `node tests/wishbatch21.test.mjs`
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
const { statueSpot } = await import('../src/wishbatch19.js');
const { W21, WISH21_FEATURES, HOUSE_LINES, houseNumber, houseLine, houseSpot, makeHouse, installWishBatch21Client } = await import('../src/wishbatch21.js');

let fails = 0, passes = 0;
function ok(c, msg) { if (c) passes++; else { fails++; console.log(`FAIL: ${msg}`); } }
const quiet = () => ({ broadcast: () => {}, sendTo: () => {}, nameOf: () => 'P' });
function sim() { const s = new Sim(quiet()); s.wishOff = {}; s.ensurePlayer('a'); s.startRun(); return s; }
ok(WISH21_FEATURES.length === 1 && WISH21_FEATURES.every((f) => WISH_FEATURES.includes(f)) && WISH21_FEATURES[0].by === 'PADILLANEGRETEM5', 'one switch on the WISH FEATURES screen, with the wisher on it');

// ---- the number ----
ok(W21.house.number === 100000000000 && houseNumber(W21.house.number) === '100,000,000,000', 'house 100000000000');
ok(houseNumber(0) === '0' && houseNumber(999) === '999' && houseNumber(1000) === '1,000' && houseNumber('x') === '0' && houseNumber(-5) === '0', 'numbers get their commas');
ok(HOUSE_LINES.length >= 6 && HOUSE_LINES.every((_, i) => { const l = houseLine(i); return l === l.toUpperCase() && l.length <= 80 && !l.includes('%'); }), 'there is plenty to read, and it fits a toast');
ok(houseLine(0).includes('100,000,000,000') && houseLine(2).includes('99,999,999,999') && houseLine(HOUSE_LINES.length) === houseLine(0), 'it knows its number, and the lines go round');

// ---- where it stands ----
let houseMap = null;
{
  const s = sim();
  let found = 0, tried = 0;
  for (let k = 0; k < 60; k++) {
    s.floor = 1 + (k % 8); s.loadFloor(); tried++;
    const m = s.map, at = houseSpot(m);
    if (!at) continue;
    found++;
    const i = Math.floor(at.x / T), j = Math.floor(at.z / T), kk = j * W + i;
    ok(inLounge(m, at.x, at.z) && m.type[kk] === FLOOR && at.k === kk && at.y === (m.spawn.y || 0), 'it stands on the lounge floor');
    ok(m.type[kk - Math.round(at.fx) - Math.round(at.fz) * W] === WALL && Math.abs(Math.hypot(at.fx, at.fz) - 1) < 1e-9, 'its back to a wall, its door facing the room');
    ok(propUnder(m, at.x, at.z, 1.4) < 0 && (!m.horse || Math.hypot(m.horse.x - at.x, m.horse.z - at.z) >= 3), 'clear of the machines and the horse');
    ok(Math.hypot(at.x - m.spawn.x, at.z - m.spawn.z) >= W21.house.minD, 'not where you appear');
    ok([0, 1, 2, 3, 4, 5, 6, 7].every((n) => { const p = spawnSlot(m, n); return Math.hypot(p.x - at.x, p.z - at.z) >= W21.house.bees; }), 'nor where your friends appear');
    const st = statueSpot(m);
    ok(!st || Math.hypot(st.x - at.x, st.z - at.z) >= W21.house.statue, 'not on top of the statue');
    const gc = goonCorner(m);
    ok(!gc || Math.hypot(gc.x - at.x, gc.z - at.z) >= W21.house.goons, 'not in the goon corner');
    ok(elementSpots(m).every((e) => Math.hypot(e.x - at.x, e.z - at.z) >= W21.house.orbs), 'not inside an element orb');
    ok(JSON.stringify(houseSpot(m)) === JSON.stringify(at), 'the same spot every time');
    if (!houseMap) houseMap = m;
  }
  ok(found >= tried * 0.75, `nearly every lounge has room for it (${found} of ${tried})`);
  ok(houseSpot(null) === null && houseSpot({ city: true }) === null, 'not on the rooftops');
}

// ---- the model ----
{
  const h = makeHouse(), u = h.userData;
  ok(u.roof && u.chimney && u.door && u.windows.length === 2 && u.plate && u.plate.parent === h && u.mats.length >= 10, 'walls, a roof, a chimney, a door, two windows, a number');
  ok(u.number === '100,000,000,000' && u.top > 1.5 && u.smokeAt.length === 3, 'house No. 100,000,000,000, and it is bee sized');
  ok(makeHouse(7).userData.number === '7', 'any number will do');
}

// ---- the client ----
{
  const map = houseMap, at = houseSpot(map);
  ok(!!map && !!at, 'a lounge with a house to test in');
  class G { update() { this.updated = true; } resetFeatureRun() { this.wasReset = true; } }
  installWishBatch21Client(G);
  const toasts = [], bursts = [], tones = [];
  const g = Object.assign(new G(), {
    sound: { play() {}, tone: (a) => tones.push(a) }, mode: 'play', paused: false, dead: false,
    world: { map, stage: 'hive', floor: 2 }, mover: { pos: { x: map.spawn.x, y: map.spawn.y || 0, z: map.spawn.z } },
    wishOff: {}, wishOn(id) { return !this.wishOff[id]; }, ui: { toast: (t) => toasts.push(t), banner() {} },
    entityRoot: new THREE.Group(), stats: { n: 0, add() { this.n++; } }, particles: { burst: (...a) => bursts.push(a) },
  });
  g.resetFeatureRun();
  const run = (secs) => { for (let k = 0; k < secs * 50; k++) g.stepHouse(0.02); };
  ok(g.wasReset && g.houseLine === 0, 'a new run starts from the first line');
  run(1);
  const U = g.house;
  ok(U && U.model && U.model.parent === g.entityRoot && g.entityRoot.children.length === 1, 'the house stands in the lounge');
  ok(U.model.position.x === at.x && U.model.position.z === at.z, 'in its spot');
  ok(toasts.length === 1 && toasts[0].includes('100,000,000,000') && !U.near, 'you are told once, from across the room');
  ok(bursts.length >= 2, 'the chimney puffs smoke');
  g.mover.pos = { x: at.x + at.fx * 1.2, y: at.y, z: at.z + at.fz * 1.2 };
  const n0 = tones.length; run(1);
  ok(g.house.near && toasts.length === 2 && toasts[1] === houseLine(0) && tones.length === n0 + 2 && g.stats.n === 1, 'walk up: ding dong, one line');
  g.mover.pos = { x: map.spawn.x, y: map.spawn.y || 0, z: map.spawn.z }; run(0.2);
  ok(!g.house.near, 'walk away');
  g.mover.pos = { x: at.x + at.fx * 1.2, y: at.y, z: at.z + at.fz * 1.2 }; run(0.2);
  ok(toasts[toasts.length - 1] === houseLine(1), 'come back: a new line');
  g.paused = true; const b1 = bursts.length; run(2); ok(bursts.length === b1, 'paused: no smoke'); g.paused = false;
  const map2 = { ...map }; g.world = { map: map2, stage: 'hive', floor: 3 }; const t0 = toasts.length;
  g.mover.pos = { x: map.spawn.x, y: map.spawn.y || 0, z: map.spawn.z }; run(0.1);
  ok(g.house.map === map2 && g.entityRoot.children.length === 1 && toasts.length === t0, 'a new floor: one house, and you are not told twice');
  g.wishOff = { house: true }; g.stepHouse(0.02); ok(!g.house && g.entityRoot.children.length === 0, 'switched off: no house'); g.wishOff = {};
  g.stepHouse(0.02); ok(!!g.house, 'switched on: it is back');
  g.world = { map, stage: 'boss', floor: 2 }; g.stepHouse(0.02); ok(!g.house && g.entityRoot.children.length === 0, 'only in the hive');
  g.world = { map: { city: true, spawn: map.spawn }, stage: 'hive', floor: 3 }; g.stepHouse(0.02); ok(!g.house, 'not on the rooftops');
  g.world = { map, stage: 'hive', floor: 2 }; g.mode = 'menu'; g.update(0.016);
  ok(g.updated && !g.house, 'the game still updates, and the menu has no house');
  g.mode = 'play'; g.update(0.016); ok(!!g.house, 'in play, update puts it there');
}

const src = readFileSync(new URL('../src/wishbatch21.js', import.meta.url), 'utf8');
ok(!/fetch\(|XMLHttpRequest|WebSocket|eval\(|innerHTML/.test(src), 'no network, no eval');
const game = readFileSync(new URL('../src/game.js', import.meta.url), 'utf8');
ok(/import \{ installWishBatch21Client \} from '\.\/wishbatch21\.js'/.test(game) && /installWishBatch21Client\(Game\)/.test(game), 'the game installs it');

console.log(fails ? `${fails} FAILURE(S), ${passes} passed` : `ALL WISH BATCH 21 TESTS PASSED (${passes} checks)`);
process.exit(fails ? 1 : 0);
