// The eighteenth batch of wishes (src/wishbatch18.js). Run with `node tests/wishbatch18.test.mjs`
import './_seed.mjs';
const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ data: new Uint8ClampedArray(4) })), set: (t, k, v) => { t[k] = v; return true; } });
if (!globalThis.document) globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }), addEventListener() {} };
const THREE = await import('three');
const { readFileSync } = await import('node:fs');
const { Sim } = await import('../src/sim.js');
const { ENEMIES, ENEMY_TYPES, ENEMY_NAMES, LORE, HONEY_FOR_KILL } = await import('../src/data.js');
const { ENEMY_BUILDERS } = await import('../src/models.js');
const { inLounge, FLOOR, T, W } = await import('../src/mapgen.js');
const { WISH_FEATURES } = await import('../src/wishbatch1.js');
const { BOB_LINES, wrapLines } = await import('../src/wishbatch14.js');
const { pickCourt } = await import('../src/wishbatch15.js');
const { W18, WISH18_FEATURES, CUDDLE_LINES, EVIL_BOB_LINES, EVIL_BOB_LAST, cuddleRoom, inCuddleRoom, cuddleSpots, makeEvilBob, makeBuzzby, installWishBatch18Client } = await import('../src/wishbatch18.js');

let fails = 0, passes = 0;
function ok(c, msg) { if (c) passes++; else { fails++; console.log(`FAIL: ${msg}`); } }
const quiet = (sent = []) => ({ broadcast: (m) => sent.push(m), sendTo: () => {}, nameOf: () => 'P' });
function sim(sent) { const s = new Sim(quiet(sent)); s.wishOff = {}; s.ensurePlayer('a'); s.startRun(); return s; }
ok(WISH18_FEATURES.length === 2 && WISH18_FEATURES.every((f) => WISH_FEATURES.includes(f)), 'two switches on the WISH FEATURES screen');

// ---- THE CUDDLE ROOM: which room ----
let cuddleMap = null;
{
  const s = sim();
  let found = 0, tried = 0, empty = true;
  for (let k = 0; k < 60; k++) {
    s.floor = 1 + (k % 8); s.loadFloor(); tried++;
    const m = s.map, room = cuddleRoom(m);
    if (!room) continue;
    found++;
    const r = m.rooms[room.n], kc = Math.floor(room.z / T) * W + Math.floor(room.x / T);
    ok(room.n !== 0 && !inLounge(m, room.x, room.z) && m.type[kc] === FLOOR && m.roomOf[kc] === room.n && m.fh[kc] === room.y, 'it is a real room of the hive, never the lounge, and its middle is floor');
    ok(room.n !== pickCourt(m) && !(m.vaults || []).some((v) => v.room === room.n) && !(m.realRooms || []).some((v) => v.room === room.n), 'not the court, a vault or a real room');
    ok(Math.min(r.w, r.h) >= W18.cuddle.minSide, 'big enough for five BUZZBYS and you');
    ok(JSON.stringify(cuddleRoom(m)) === JSON.stringify(room), 'the same room on every machine');
    const spots = cuddleSpots(room);
    ok(spots.length === 5 && spots.every((p) => inCuddleRoom(m, room, p.x, p.y, p.z)), 'five BUZZBYS wait inside it');
    ok(inCuddleRoom(m, room, room.x, room.y, room.z) && !inCuddleRoom(m, room, m.spawn.x, m.spawn.y || 0, m.spawn.z) && !inCuddleRoom(m, room, room.x, room.y + 9, room.z), 'you are in it when you stand in it');
    if ([...s.enemies.values()].some((e) => !e.def.boss && !e.def.npc && !e.def.unkillable && !e.def.hunter && inCuddleRoom(m, room, e.x, room.y, e.z))) empty = false;
    if (!cuddleMap) cuddleMap = m;
  }
  ok(found >= tried * 0.2 && found <= tried * 0.8, `about half the floors have one (${found} of ${tried})`);
  ok(empty, 'nothing spawns in THE CUDDLE ROOM');
  ok(cuddleRoom(null) === null && cuddleRoom({ city: true }) === null, 'not on the rooftops');
  s.wishOff = { cuddle: true }; s.floor = 3; s.loadFloor(); ok(s.enemies.size > 0, 'switched off: the floor still fills'); s.wishOff = {};
}

// ---- EVIL BOB ----
{
  const i = ENEMY_TYPES.indexOf('evilbob');
  ok(i >= 0 && ENEMY_NAMES[i] === 'EVIL BOB' && ENEMIES.evilbob.ranged && ENEMIES.evilbob.ranged.dmg > 0 && HONEY_FOR_KILL[i] > 0, 'a new foe, EVIL BOB: he throws his coffee');
  const m = makeEvilBob(), u = m.userData;
  ok(ENEMY_BUILDERS[i] === makeEvilBob && u.kind === 'walker' && u.legL && u.legR && u.armL && u.armR && u.wings.length === 2 && u.mug && u.steam, 'with his own model: he walks, he has a mug, it steams');
  ok(typeof LORE.evilbob === 'string' && LORE.evilbob.length > 80, 'and an archive page');
  ok(BOB_LINES.some((l) => /BROTHER/.test(l)) && BOB_LINES.every((l) => wrapLines(l).length <= 3) && BOB_LINES[0] === 'HEY. I AM BOB.', 'BOB has heard about it (and his first lines are the same)');
  ok(EVIL_BOB_LINES.length >= 6 && EVIL_BOB_LAST.length >= 2, 'EVIL BOB has things to say');
  const s = sim();
  const count = (floor, n) => {
    let c = 0, most = 0; s.floor = floor;
    for (let k = 0; k < n; k++) {
      s.loadFloor();
      const here = [...s.enemies.values()].filter((e) => e.type === 'evilbob');
      c += here.length; most = Math.max(most, here.length);
      for (const e of here) ok(!inLounge(s.map, e.x, e.z), 'never in the lounge (that is where BOB stands)');
    }
    return [c, most];
  };
  ok(count(1, 25)[0] === 0, 'not on floor 1');
  const [c, most] = count(4, 80);
  ok(most === 1 && c > 80 * W18.evil.chance * 0.5 && c < 80 * W18.evil.chance * 1.6, `from floor 2, now and then: one EVIL BOB, never two (${c} on 80 floors)`);
  s.wishOff = { evilbob: true }; ok(count(4, 15)[0] === 0, 'switched off: none'); s.wishOff = {};
  const keep = W18.evil.chance; W18.evil.chance = 1;
  s.floor = 3; s.loadFloor();
  const e = [...s.enemies.values()].find((x) => x.type === 'evilbob');
  ok(e && e.hp > ENEMIES.evilbob.hp, 'he gets tougher with the floors like everyone else');
  s.damageEnemy(e, 99999, 'a');
  ok(!s.enemies.has(e.id), 'and he can be beaten');
  W18.evil.chance = keep;
}

// ---- the client ----
{
  const map = cuddleMap, room = cuddleRoom(map);
  ok(!!map && !!room, 'a floor with a CUDDLE ROOM to test in');
  const sentMsgs = [];
  class G {
    update() { this.updated = true; } resetFeatureRun() {} onMyKill() { this.oldKills = (this.oldKills || 0) + 1; }
    toHost(m) { sentMsgs.push(m); }
  }
  installWishBatch18Client(G);
  const toasts = [], banners = [], bursts = [];
  const mk = () => {
    const g = Object.assign(new G(), {
      sound: { play() {}, tone() {} }, mode: 'play', time: 10, paused: false, dead: false, hp: 50, maxHp: 100,
      world: { map, stage: 'hive', floor: 2 }, mover: { pos: { x: map.spawn.x, y: map.spawn.y || 0, z: map.spawn.z } },
      wishOff: {}, wishOn(id) { return !this.wishOff[id]; }, ui: { toast: (t) => toasts.push(t), banner: (t) => banners.push(t) },
      entityRoot: new THREE.Group(), enemies: new Map(), stats: { add() {} }, addStyle(n, t) { this.style = t; }, particles: { burst: (...a) => bursts.push(a) },
      buddy: { enabled: true },
    });
    g.resetFeatureRun();
    return g;
  };
  const run = (g, secs) => { for (let k = 0; k < secs * 50; k++) { g.time += 0.02; g.stepCuddle(0.02); } };
  const heals = (from = 0) => sentMsgs.slice(from).filter((m) => m.t === 'heal');
  const atHome = (g) => g.cuddle.list.every((b) => Math.hypot(b.mesh.position.x - b.home.x, b.mesh.position.z - b.home.z) < 0.05);

  let g = mk();
  g.stepCuddle(0.02);
  ok(g.cuddle && g.cuddle.list.length === 5 && g.cuddle.group.parent === g.entityRoot, 'five BUZZBYS are in THE CUDDLE ROOM');
  run(g, 3);
  ok(!g.cuddle.inside && !g.cuddle.hugging && heals().length === 0 && atHome(g), 'you are in the lounge: they wait at home');
  // walk in
  g.mover.pos = { x: room.x + 0.4, y: room.y, z: room.z + 0.3 };
  const b0 = banners.length;
  run(g, 2);
  ok(g.cuddle.inside && banners.length === b0 + 1 && /CUDDLE ROOM/.test(banners[b0]) && /COUSINS/.test(g.buddy.say), 'walk in: you are told once, and your own BUZZBY knows them');
  ok(g.cuddle.hugging && g.cuddle.list.every((b) => Math.hypot(b.mesh.position.x - g.mover.pos.x, b.mesh.position.z - g.mover.pos.z) < W18.cuddle.close), 'all five fly over and cuddle you');
  ok(toasts.some((t) => t.startsWith('BUZZBY: ')) && bursts.length > 0, 'hearts and kind words');
  ok(heals().length >= 1 && heals().every((m) => m.a === W18.cuddle.heal), 'and a little health back');
  run(g, 30);
  const total = heals().reduce((a, m) => a + m.a, 0);
  ok(total === W18.cuddle.budget && g.cuddleLeft === 0 && g.cuddle.hugging, `the healing runs out (${total} HP a floor), the cuddles do not`);
  // full health: nothing is spent
  g = mk(); g.hp = 100; g.mover.pos = { x: room.x, y: room.y, z: room.z };
  let n0 = sentMsgs.length; run(g, 5);
  ok(g.cuddle.hugging && heals(n0).length === 0 && g.cuddleLeft === W18.cuddle.budget, 'at full health they just cuddle: nothing is spent');
  // leave: they go home
  g.mover.pos = { x: map.spawn.x, y: map.spawn.y || 0, z: map.spawn.z };
  run(g, 0.1); ok(!g.cuddle.hugging, 'walk out: they let go');
  run(g, 30);
  ok(atHome(g), 'and fly home');
  // a dead bee is not cuddled, a paused game does not heal
  g = mk(); g.mover.pos = { x: room.x, y: room.y, z: room.z }; g.dead = true; run(g, 2);
  ok(!g.cuddle.inside && !g.cuddle.hugging, 'the dead are left in peace');
  g.dead = false; g.paused = true; n0 = sentMsgs.length; run(g, 4); ok(heals(n0).length === 0, 'paused: no healing'); g.paused = false;
  // the switch, the stage, a new floor
  g.wishOff = { cuddle: true }; g.stepCuddle(0.02); ok(!g.cuddle && g.entityRoot.children.length === 0, 'switched off: no BUZZBYS'); g.wishOff = {};
  g.world = { map, stage: 'boss', floor: 2 }; g.stepCuddle(0.02); ok(!g.cuddle, 'only in the hive'); g.world = { map, stage: 'hive', floor: 2 };
  g.stepCuddle(0.02); g.cuddleLeft = 3; g.stepCuddle(0.02);
  ok(g.cuddleLeft === 3, 'the same floor: the same hugs');
  const map2 = { ...map };
  g.world = { map: map2, stage: 'hive', floor: 3 }; g.stepCuddle(0.02);
  ok(g.cuddle.map === map2 && g.cuddleLeft === W18.cuddle.budget && g.entityRoot.children.length === 1, 'a new floor: a new room, fresh hugs, the old BUZZBYS are gone');
  g.world = { map: { city: true, spawn: map.spawn }, stage: 'hive', floor: 3 }; g.stepCuddle(0.02); ok(!g.cuddle, 'not on the rooftops');
  ok(makeBuzzby().userData.wings.length === 2 && CUDDLE_LINES.length >= 8, 'a BUZZBY has wings and plenty to say');

  // EVIL BOB, seen and heard
  g = mk();
  const EVIL = ENEMY_TYPES.indexOf('evilbob');
  const far = makeEvilBob(); far.position.set(map.spawn.x + 60, 0, map.spawn.z);
  g.enemies.set(7, { id: 7, type: EVIL, model: far });
  const b1 = banners.length, t1 = toasts.length;
  g.stepEvilBob(0.02); g.stepEvilBob(0.02);
  ok(banners.length === b1 + 1 && /EVIL BOB/.test(banners[b1]) && toasts.length === t1, 'you are told once when EVIL BOB is on your floor. Far away he says nothing');
  far.position.set(map.spawn.x + 5, map.spawn.y || 0, map.spawn.z);
  g.stepEvilBob(0.02); g.stepEvilBob(0.02);
  ok(toasts.length === t1 + 1 && toasts[t1] === `EVIL BOB: ${EVIL_BOB_LINES[0]}`, 'close by, he introduces himself');
  g.time += W18.evil.talk + 0.1; g.stepEvilBob(0.02);
  ok(toasts.length === t1 + 2 && toasts[t1 + 1] === `EVIL BOB: ${EVIL_BOB_LINES[1]}`, 'and keeps talking, not too often');
  const t2 = toasts.length;
  g.onMyKill({ type: 0 }); ok(g.oldKills === 1 && toasts.length === t2, 'an ordinary kill is an ordinary kill');
  g.onMyKill({ type: EVIL });
  ok(g.oldKills === 2 && toasts.length === t2 + 1 && EVIL_BOB_LAST.some((l) => toasts[t2] === `EVIL BOB: ${l}`) && g.style === 'SIBLING RIVALRY', 'beat him: he has last words');
  g.update(0.016);
  ok(g.updated, 'the game still updates');
}

const src = readFileSync(new URL('../src/wishbatch18.js', import.meta.url), 'utf8');
ok(!/fetch\(|XMLHttpRequest|WebSocket|eval\(|innerHTML/.test(src), 'no network, no eval');

console.log(fails ? `${fails} FAILURE(S), ${passes} passed` : `ALL WISH BATCH 18 TESTS PASSED (${passes} checks)`);
process.exit(fails ? 1 : 0);
