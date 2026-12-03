// WISHES, BATCH 22 (from the Petition Bee board, 2026-12-03):
//   Ryan             GREEN MODE: makes the game vividly green (retro emerald color grade via post-shader uGreen).
//                    Switch it off any time in SETTINGS > WISH FEATURES
//   dworden30        KNIFE HANDS: twin knife hands. [ stabs up close, ] shoots a knife hand out like a high-speed
//                    spear that pierces foes and sticks in the world. You have 2 hands: once you shoot one out,
//                    you must physically go retrieve it to get it back!
//   dworden30        THE DRINK AID MAN: an original cheerful red berry-punch glass pitcher buddy who stands in every
//                    Honey Lounge (with a cracked brick frame behind him) and sometimes bursts onto hive floors with
//                    "OH BEE-YEAH!", smashing a nearby wax wall and leaving a healing punch splash
//   noainxhazel      HOCKEY SKATES: press ; to toggle smooth, fast 3rd-person hockey skating movement. Low ice drag,
//                    snappy crossover speed boosts when carving, ice shavings, and hold SHIFT to skate backwards
//   vAradasummit     EAT POOP (DUNG SNACK): press ' to eat a dung snack (or step on beetle dung piles) for a crunch,
//                    stink cloud, funny lines and +5 HP
//   vAradasummit     OPTIONAL TUTORIAL / GUIDE: press F2 or click TUTORIAL on the title/pause screen for an optional
//                    step-by-step interactive guide (movement, dash/slide, combat, EATING, lounge & wishes)
//   cswells0         CAPTAIN PEARL SHELL: an original pearlescent clam-hatted bee captain in the Honey Lounge who
//                    shares nautical pearls of wisdom
//   cswells0         BARTY THE BARTENDER: an original mustachioed bartender bee in the Honey Lounge pouring sparkling
//                    nectar banter
import * as THREE from 'three';
import { ENEMIES, ENEMY_TYPES } from './data.js';
import { part, limb, makePlayerModel, animatePlayer } from './models.js';
import { T, W, H as MH, WALL, FLOOR, inLounge, propUnder, spawnSlot, raycastLevel, gateAt } from './mapgen.js';
import { WISH_FEATURES } from './wishbatch1.js';
import { BINDABLE } from './wishbatch5.js';
import { goonCorner } from './wishbatch16.js';
import { elementSpots } from './wishbatch17.js';
import { statueSpot } from './wishbatch19.js';
import { houseSpot } from './wishbatch21.js';
import { drawText, drawSmall } from './font.js';

export const W22 = {
  green: { strength: 0.88 },
  knife: { maxHands: 2, stabCd: 0.28, stabDmg: 38, stabReach: 2.7, spearSpeed: 38, spearDmg: 85, spearGrav: 3.5, pickupR: 1.9, maxLife: 45, perFloor: 0.14 },
  drinkaid: { near: 3.0, burstChance: 0.45, burstDelay: 12, splashR: 3.2, heal: 25, smashR: 20 },
  hockey: { accel: 34, edgeAccel: 42, crossBoost: 14, drag: 0.48, maxSpeed: 21, backSpeed: 17, turnSnap: 10, camDist: 4.3, camUp: 2.2 },
  poop: { cd: 1.4, heal: 5, pileR: 1.5 },
  npc: { near: 2.8, minD: 2.6, spacing: 2.3 },
};

export const WISH22_FEATURES = [
  { id: 'green', name: 'GREEN MODE', by: 'RYAN' },
  { id: 'knifehands', name: 'KNIFE HANDS ([ STAB, ] SPEAR)', by: 'DWORDEN30' },
  { id: 'drinkaid', name: 'THE DRINK AID MAN', by: 'DWORDEN30' },
  { id: 'hockey', name: 'HOCKEY SKATES (; TOGGLE, SHIFT BACK)', by: 'NOAINXHAZEL' },
  { id: 'eatpoop', name: "EAT POOP (')", by: 'VARADASUMMIT' },
  { id: 'tutorial', name: 'OPTIONAL TUTORIAL (F2)', by: 'VARADASUMMIT' },
  { id: 'pearl', name: 'CAPTAIN PEARL SHELL', by: 'CSWELLS0' },
  { id: 'barty', name: 'BARTY THE BARTENDER', by: 'CSWELLS0' },
];
for (const f of WISH22_FEATURES) if (!WISH_FEATURES.some((x) => x.id === f.id)) WISH_FEATURES.push(f);

const W22_BINDS = [
  ['KNIFE STAB', 'BracketLeft'],
  ['KNIFE SPEAR', 'BracketRight'],
  ['HOCKEY SKATES', 'Semicolon'],
  ['EAT POOP', 'Quote'],
  ['TUTORIAL', 'F2'],
];
for (const b of W22_BINDS) if (!BINDABLE.some((x) => x[1] === b[1])) BINDABLE.push(b);

export const DRINK_AID_LINES = [
  'OH BEE-YEAH!! NEED A WALL REMOVED? I KNOW A GUY (IT IS ME)',
  'REFRESHING BERRY PUNCH! ZERO BEES HARMED! SEVERAL WALLS HARMED!',
  'OH BEE-YEAH!! DO NOT WORRY ABOUT THE BRICKS. I BROUGHT MY OWN!',
  'ICE COLD AND STRUCTURALLY HAZARDOUS! STAY HYDRATED, BEE!',
  'WHY USE A DOOR WHEN EVERY WALL IS JUST A DOOR THAT HAS NOT MET ME YET?',
];

export const PEARL_LINES = [
  'AHOY! CAPTAIN PEARL SHELL AT YOUR SERVICE. MIND THE TIDE!',
  'EVERY GRITTY SAND GRAIN IN THIS HIVE BECOMES A PEARL IF YOU BHOP HARD ENOUGH',
  'I SAILED SEVEN HONEY SEAS AND STILL CANNOT PARRY A HORNET',
  'KEEP YOUR SHELL SHINY AND YOUR SHOTGUN LOADED, MATEY!',
  'PEARL OF WISDOM: NEVER TRUST A WAX WALL THAT LOOKS TOO SMOOTH',
];

export const BARTY_LINES = [
  'WHAT CAN I POUR YA? SPARKLING NECTAR IS ON THE HOUSE!',
  'NAME IS BARTY. POLISHING GLASSES SINCE FLOOR ZERO',
  'TRY THE HOUSE SPECIAL: ONE PART HONEY, TWO PARTS PURE SPEED',
  'IF BOB STOPS BY, TELL HIM HIS DECAF IS STILL LUKEWARM',
  'NO FIGHTING AT THE BAR! TAKE IT OUT INTO THE CRYPT!',
];

export const POOP_LINES = [
  'CRUNCH. YOU ATE POOP. +5 HP. THE DUNG BEETLES RESPECT YOU',
  'TASTES TERRIBLE. +5 HP. WHY DID YOU WISH FOR THIS',
  'ORGANIC HIVE COMPOST CONSUMED (+5 HP). DO NOT TELL THE QUEEN',
  'A BOLD CULINARY CHOICE (+5 HP). BUZZBY IS LOOKING AWAY',
  'SNACK COMPLETE (+5 HP). NOBODY ASKED YOU TO DO THAT AGAIN',
];

export const TUTORIAL_STEPS = [
  { id: 'move', title: '1/6 MOVE & BHOP', body: 'WASD TO MOVE, SPACE TO JUMP. STRAFE + TURN IN AIR TO BUILD SPEED!', ev: 'move' },
  { id: 'dash', title: '2/6 DASH & SLIDE', body: 'PRESS Q TO DASH (SMASHES WAX WALLS). SHIFT/C WHILE MOVING TO SLIDE!', ev: 'dash' },
  { id: 'fight', title: '3/6 FIGHT & PARRY', body: 'LEFT CLICK TO SHOOT, RIGHT CLICK TO PARRY SPIT, [ / ] FOR KNIFE HANDS!', ev: 'fight' },
  { id: 'eat', title: '4/6 EATING LESSON', body: "HUNGRY? PRESS ' TO EAT A DUNG SNACK (+5 HP), GRAB BANANAS, OR VISIT BUZZ BURGER!", ev: 'eat' },
  { id: 'lounge', title: '5/6 LOUNGE & WISHES', body: 'PRESS E ON LOUNGE MACHINES TO GAMBLE HONEY. PRESS Y ANY TIME TO MAKE A WISH!', ev: 'lounge' },
  { id: 'done', title: '6/6 READY TO BUZZ!', body: 'CLEAR FOES TO OPEN THE EXIT, PICK BOONS (1-3), AND DESCEND! PRESS F2 TO CLOSE.', ev: null },
];

// ================= pure helpers =================
export function applyGreenUniform(postMat, on) {
  if (!postMat || !postMat.uniforms || !postMat.uniforms.uGreen) return 0;
  const v = on ? W22.green.strength : 0;
  postMat.uniforms.uGreen.value = v;
  return v;
}

export function knifeHandDamage(floor = 1, dmgMul = 1, isSpear = false) {
  const base = isSpear ? W22.knife.spearDmg : W22.knife.stabDmg;
  const scale = 1 + Math.max(0, (floor || 1) - 1) * W22.knife.perFloor;
  return Math.round(base * scale * Math.max(0.1, dmgMul || 1));
}

export function canRetrieveKnifeHand(spear, pos) {
  if (!spear || !spear.stuck || !pos) return false;
  return Math.hypot(spear.x - pos.x, spear.z - pos.z) <= W22.knife.pickupR && Math.abs(spear.y - (pos.y + 0.8)) <= 2.1;
}

// pure spear physics step: flies fast with slight arc, sticks on solid wall/floor hit
export function stepKnifeSpear(spear, map, dt) {
  if (!spear || spear.stuck || !dt) return spear;
  spear.life = (spear.life ?? W22.knife.maxLife) - dt;
  const ox = spear.x, oy = spear.y, oz = spear.z;
  spear.vy -= W22.knife.spearGrav * dt;
  const nx = ox + spear.vx * dt, ny = oy + spear.vy * dt, nz = oz + spear.vz * dt;
  const dist = Math.hypot(nx - ox, ny - oy, nz - oz);
  if (map && dist > 1e-5) {
    const hit = raycastLevel(map, ox, oy, oz, (nx - ox) / dist, (ny - oy) / dist, (nz - oz) / dist, dist + 0.08);
    if (hit && hit.dist <= dist + 0.08) {
      spear.x = hit.x - ((nx - ox) / dist) * 0.12;
      spear.y = Math.max(0.25, hit.y - ((ny - oy) / dist) * 0.12);
      spear.z = hit.z - ((nz - oz) / dist) * 0.12;
      spear.vx = spear.vy = spear.vz = 0;
      spear.stuck = true;
      return spear;
    }
  }
  spear.x = nx; spear.y = ny; spear.z = nz;
  if (spear.y <= 0.25) { spear.y = 0.25; spear.vx = spear.vy = spear.vz = 0; spear.stuck = true; }
  return spear;
}

// pure fast smooth ice-hockey skating physics:
// - low ice drag keeps glides silky fast
// - holding Shift skates backwards smoothly (reverses facing, crisp backwards C-cuts)
// - carving side-to-side while gliding triggers smooth crossover boosts
export function stepHockeyMove(vel, input, dt) {
  const H = W22.hockey;
  const yaw = input.yaw || 0;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const backwards = !!input.shift;
  const fwdIn = input.fwd || 0;
  const sideIn = input.side || 0;
  const hasInput = Math.abs(fwdIn) > 0.01 || Math.abs(sideIn) > 0.01;
  // when Shift is held, pressing W (or just Shift) smoothly propels you backwards along your sightline
  let wishX = 0, wishZ = 0;
  if (backwards) {
    const backDrive = fwdIn !== 0 ? -Math.abs(fwdIn) : -0.85;
    wishX = fx * backDrive + rx * sideIn * 0.9;
    wishZ = fz * backDrive + rz * sideIn * 0.9;
  } else {
    wishX = fx * fwdIn + rx * sideIn;
    wishZ = fz * fwdIn + rz * sideIn;
  }
  const wLen = Math.hypot(wishX, wishZ);
  if (wLen > 1e-4) { wishX /= wLen; wishZ /= wLen; }

  let vx = vel.x || 0, vz = vel.z || 0;
  const speed0 = Math.hypot(vx, vz);
  // silky low ice friction
  const drag = Math.exp(-H.drag * (hasInput ? 0.55 : 1.0) * dt);
  vx *= drag; vz *= drag;

  const cap = backwards ? H.backSpeed : H.maxSpeed;
  if (wLen > 1e-4) {
    // snappy edge redirection + crossover boost when carving diagonally
    const carving = Math.abs(sideIn) > 0.1 && (Math.abs(fwdIn) > 0.1 || backwards);
    const accel = (carving ? H.edgeAccel : H.accel) + (carving && speed0 > 4 ? H.crossBoost : 0);
    // blend velocity smoothly toward wish direction for buttery hockey edge carving
    const curDot = vx * wishX + vz * wishZ;
    const add = Math.max(0, Math.min(cap - curDot, accel * dt));
    vx += wishX * add;
    vz += wishZ * add;
    if (speed0 > 2) {
      const steer = Math.min(1, H.turnSnap * dt * 0.35);
      const ns = Math.min(cap, Math.hypot(vx, vz));
      const tx = wishX * ns, tz = wishZ * ns;
      vx += (tx - vx) * steer;
      vz += (tz - vz) * steer;
    }
  }

  const speed = Math.hypot(vx, vz);
  if (speed > cap) { vx = (vx / speed) * cap; vz = (vz / speed) * cap; }
  vel.x = vx; vel.z = vz;
  const bank = Math.max(-1, Math.min(1, (vx * rx + vz * rz) / 14)) * (backwards ? -0.22 : 0.26);
  const facingYaw = backwards ? yaw + Math.PI : yaw;
  return { vx, vz, speed: Math.hypot(vx, vz), backwards, carving: Math.abs(sideIn) > 0.1 && speed > 5, bank, facingYaw };
}

export function advanceTutorial(tut, ev) {
  if (!tut || !tut.open) return false;
  const cur = TUTORIAL_STEPS[tut.step];
  if (!cur) return false;
  if (ev === 'next') {
    if (tut.step >= TUTORIAL_STEPS.length - 1) { tut.open = false; tut.completed = true; return true; }
    tut.step++;
    return true;
  }
  if (cur.ev && cur.ev === ev) {
    tut.step = Math.min(TUTORIAL_STEPS.length - 1, tut.step + 1);
    if (tut.step === TUTORIAL_STEPS.length - 1) tut.completed = true;
    return true;
  }
  return false;
}

// deterministic, non-overlapping lounge spots for Drink Aid Man, Captain Pearl Shell, and Barty
export function batch22LoungeSpots(map) {
  const out = { drinkaid: null, pearl: null, barty: null };
  if (!map || map.city || !map.spawn || !map.roomOf || !map.type) return out;
  const base = map.spawn.y || 0;
  const avoid = [];
  for (let i = 0; i < 8; i++) avoid.push({ ...spawnSlot(map, i), r: 1.9 });
  avoid.push({ x: map.spawn.x, z: map.spawn.z, r: W22.npc.minD });
  const st = statueSpot(map); if (st) avoid.push({ x: st.x, z: st.z, r: 2.4 });
  const hs = houseSpot(map); if (hs) avoid.push({ x: hs.x, z: hs.z, r: 2.4 });
  const gc = goonCorner(map); if (gc) avoid.push({ x: gc.x, z: gc.z, r: 2.8 });
  for (const o of elementSpots(map)) avoid.push({ x: o.x, z: o.z, r: 2.0 });
  if (map.horse) avoid.push({ x: map.horse.x, z: map.horse.z, r: 2.6 });

  const cands = [];
  for (let k = W; k < W * (MH - 1); k++) {
    if (map.type[k] !== FLOOR || map.roomOf[k] !== 0 || map.fh[k] !== base) continue;
    const i = k % W;
    if (i < 1 || i >= W - 1) continue;
    const x = (i + 0.5) * T, z = (Math.floor(k / W) + 0.5) * T;
    if (!inLounge(map, x, z) || propUnder(map, x, z, 1.3) >= 0) continue;
    if (avoid.some((a) => Math.hypot(a.x - x, a.z - z) < a.r)) continue;
    let wall = null;
    for (const [n, dx, dz] of [[k - 1, -1, 0], [k + 1, 1, 0], [k - W, 0, -1], [k + W, 0, 1]]) if (map.type[n] === WALL && !wall) wall = { dx, dz };
    const d = Math.hypot(x - map.spawn.x, z - map.spawn.z);
    cands.push({ k, x, y: base, z, d, wall, fx: wall ? -wall.dx : (map.spawn.x - x) / (d || 1), fz: wall ? -wall.dz : (map.spawn.z - z) / (d || 1) });
  }
  cands.sort((a, b) => (!!b.wall - !!a.wall) || (a.d - b.d));
  const picked = [];
  for (const key of ['drinkaid', 'pearl', 'barty']) {
    const spot = cands.find((c) => picked.every((p) => Math.hypot(p.x - c.x, p.z - c.z) >= W22.npc.spacing));
    if (spot) { out[key] = spot; picked.push(spot); }
  }
  return out;
}

// ================= 3D models =================
function box(g, w, h, d, color, pos, mats, rot, emissive) {
  return part(g, new THREE.BoxGeometry(w, h, d), color, { pos, mats, rot: rot || [0, 0, 0], emissive: emissive || [0, 0, 0] });
}

export function makeKnifeHandSpear() {
  const g = new THREE.Group(), mats = [];
  // handle/wrist cuff
  part(g, new THREE.CylinderGeometry(0.08, 0.1, 0.26, 6), [0.22, 0.2, 0.18], { pos: [0, 0, -0.35], rot: [Math.PI / 2, 0, 0], mats });
  // wide guard
  box(g, 0.26, 0.08, 0.06, [0.95, 0.78, 0.2], [0, 0, -0.2], mats, null, [0.35, 0.25, 0.05]);
  // long gleaming spear blade
  part(g, new THREE.ConeGeometry(0.11, 0.92, 4), [0.88, 0.93, 0.98], { pos: [0, 0, 0.28], rot: [Math.PI / 2, 0, 0], mats, emissive: [0.18, 0.22, 0.28] });
  // beacon ring so you can spot your stuck knife hand across the room
  const beacon = part(g, new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), [1, 0.85, 0.2], { pos: [0, 1.1, 0], mats, emissive: [0.9, 0.75, 0.15], opacity: 0.55 });
  beacon.visible = false;
  g.userData = { mats, beacon };
  return g;
}

// THE DRINK AID MAN: giant smiling red berry-punch glass pitcher with ice cubes, handle, spout, arms & legs
export function makeDrinkAidMan(withBricks = true) {
  const g = new THREE.Group(), mats = [];
  const RED = [0.92, 0.1, 0.16], GLASS = [0.96, 0.86, 0.88], ICE = [0.86, 0.97, 1.0], BLK = [0.06, 0.06, 0.08];
  const body = new THREE.Group(); g.add(body);
  const legL = limb(body, 0.2, 0.65, 0.2, RED, [-0.28, 0.65, 0], mats);
  const legR = limb(body, 0.2, 0.65, 0.2, RED, [0.28, 0.65, 0], mats);
  // pitcher torso
  part(body, new THREE.CylinderGeometry(0.62, 0.56, 1.15, 10), RED, { pos: [0, 1.22, 0], mats, emissive: [0.35, 0.04, 0.06] });
  part(body, new THREE.CylinderGeometry(0.66, 0.66, 0.1, 10), GLASS, { pos: [0, 1.82, 0], mats, emissive: [0.18, 0.18, 0.2] }); // rim
  // spout in front + handle in back
  box(body, 0.18, 0.18, 0.22, GLASS, [0, 1.76, 0.64], mats, [0.35, 0, 0]);
  box(body, 0.12, 0.65, 0.12, GLASS, [0, 1.25, -0.78], mats);
  box(body, 0.12, 0.12, 0.26, GLASS, [0, 1.54, -0.66], mats);
  box(body, 0.12, 0.12, 0.26, GLASS, [0, 0.96, -0.66], mats);
  // floating ice cubes on top
  for (const [ix, iz, rot] of [[-0.22, 0.12, 0.3], [0.2, -0.1, -0.4], [0.02, 0.22, 0.8]]) {
    box(body, 0.22, 0.18, 0.22, ICE, [ix, 1.9, iz], mats, [0.2, rot, 0.15], [0.2, 0.3, 0.35]);
  }
  // big smiling face
  for (const s of [-1, 1]) {
    box(body, 0.12, 0.16, 0.05, [1, 1, 1], [s * 0.2, 1.44, 0.6], mats, null, [0.5, 0.5, 0.5]);
    box(body, 0.06, 0.08, 0.06, BLK, [s * 0.2, 1.44, 0.62], mats);
  }
  box(body, 0.44, 0.09, 0.06, [1, 1, 1], [0, 1.12, 0.6], mats, null, [0.4, 0.4, 0.4]); // huge grin
  box(body, 0.1, 0.1, 0.06, [1, 1, 1], [-0.22, 1.18, 0.6], mats, null, [0.4, 0.4, 0.4]);
  box(body, 0.1, 0.1, 0.06, [1, 1, 1], [0.22, 1.18, 0.6], mats, null, [0.4, 0.4, 0.4]);
  // arms raised to bust walls
  const armL = limb(body, 0.16, 0.65, 0.16, RED, [-0.72, 1.45, 0.05], mats);
  const armR = limb(body, 0.16, 0.65, 0.16, RED, [0.72, 1.45, 0.05], mats);
  armL.rotation.z = -0.5; armR.rotation.z = 0.5;
  if (withBricks) { // cracked brick wall cutout behind him
    const BRICK = [0.68, 0.32, 0.2];
    for (const [bx, by] of [[-0.85, 0.25], [-0.82, 0.75], [-0.78, 1.35], [0.85, 0.25], [0.82, 0.75], [0.78, 1.35]]) {
      box(g, 0.26, 0.22, 0.16, BRICK, [bx, by, -0.55], mats, [0, 0, bx * 0.12]);
    }
  }
  g.userData = { mats, body, legL, legR, armL, armR, kind: 'drinkaid' };
  return g;
}

// CAPTAIN PEARL SHELL: original pearlescent clam-hatted bee fisherman
export function makePearlCaptain() {
  const g = new THREE.Group(), mats = [];
  const PEARL = [0.94, 0.92, 0.98], TEAL = [0.16, 0.58, 0.64], GOLD = [0.95, 0.8, 0.25], YEL = [0.98, 0.82, 0.22], BLK = [0.09, 0.09, 0.11];
  const body = new THREE.Group(); g.add(body);
  limb(body, 0.13, 0.78, 0.13, BLK, [-0.15, 0.78, 0], mats);
  limb(body, 0.13, 0.78, 0.13, BLK, [0.15, 0.78, 0], mats);
  box(body, 0.56, 0.64, 0.36, TEAL, [0, 1.12, 0], mats); // sailor coat
  box(body, 0.58, 0.08, 0.38, GOLD, [0, 1.25, 0], mats);
  const head = new THREE.Group(); head.position.set(0, 1.66, 0); body.add(head);
  box(head, 0.36, 0.36, 0.36, YEL, [0, 0, 0], mats);
  for (const s of [-1, 1]) box(head, 0.06, 0.06, 0.04, BLK, [s * 0.09, 0.04, 0.19], mats);
  // giant glowing mother-of-pearl clam hat with a pearl inside
  part(head, new THREE.SphereGeometry(0.28, 8, 6), PEARL, { pos: [0, 0.26, -0.02], mats, emissive: [0.35, 0.36, 0.45] });
  part(head, new THREE.SphereGeometry(0.11, 8, 6), [1, 0.98, 0.95], { pos: [0, 0.24, 0.22], mats, emissive: [0.55, 0.55, 0.65] });
  const armR = limb(body, 0.11, 0.55, 0.11, TEAL, [0.36, 1.38, 0.08], mats);
  armR.rotation.x = -1.2;
  part(armR, new THREE.CylinderGeometry(0.05, 0.07, 0.42, 6), GOLD, { pos: [0, -0.58, 0.12], rot: [Math.PI / 2, 0, 0], mats }); // spyglass
  g.userData = { mats, body, head, armR, kind: 'pearl' };
  return g;
}

// BARTY THE BARTENDER: original mustachioed bartender bee with bowtie and sparkling nectar mug
export function makeBarty() {
  const g = new THREE.Group(), mats = [];
  const WHT = [0.95, 0.94, 0.9], VEST = [0.22, 0.16, 0.26], RED = [0.85, 0.14, 0.2], YEL = [0.98, 0.82, 0.22], BLK = [0.09, 0.09, 0.11];
  const body = new THREE.Group(); g.add(body);
  limb(body, 0.13, 0.78, 0.13, BLK, [-0.15, 0.78, 0], mats);
  limb(body, 0.13, 0.78, 0.13, BLK, [0.15, 0.78, 0], mats);
  box(body, 0.54, 0.64, 0.34, VEST, [0, 1.12, 0], mats);
  box(body, 0.24, 0.46, 0.36, WHT, [0, 1.16, 0.01], mats); // shirt front
  box(body, 0.18, 0.08, 0.06, RED, [0, 1.38, 0.19], mats); // bowtie
  const head = new THREE.Group(); head.position.set(0, 1.66, 0); body.add(head);
  box(head, 0.36, 0.36, 0.36, YEL, [0, 0, 0], mats);
  for (const s of [-1, 1]) box(head, 0.06, 0.06, 0.04, BLK, [s * 0.09, 0.04, 0.19], mats);
  box(head, 0.28, 0.07, 0.06, [0.22, 0.14, 0.08], [0, -0.06, 0.2], mats); // handlebar mustache
  const armR = limb(body, 0.11, 0.54, 0.11, WHT, [0.35, 1.38, 0.06], mats);
  armR.rotation.x = -1.1;
  part(armR, new THREE.CylinderGeometry(0.1, 0.1, 0.22, 8), [1, 0.82, 0.2], { pos: [0, -0.52, 0.08], mats, emissive: [0.45, 0.3, 0.05] }); // glowing nectar mug
  g.userData = { mats, body, head, armR, kind: 'barty' };
  return g;
}

export function makeDungPile() {
  const g = new THREE.Group(), mats = [];
  const BRN = [0.36, 0.22, 0.1];
  part(g, new THREE.ConeGeometry(0.26, 0.18, 7), BRN, { pos: [0, 0.09, 0], mats });
  part(g, new THREE.ConeGeometry(0.18, 0.16, 7), [0.42, 0.26, 0.12], { pos: [0, 0.2, 0], mats });
  part(g, new THREE.ConeGeometry(0.09, 0.12, 6), [0.48, 0.3, 0.14], { pos: [0, 0.3, 0], mats });
  g.userData = { mats, kind: 'dung' };
  return g;
}

export function makeHockeySkates(model) {
  const g = new THREE.Group(), mats = [];
  for (const s of [-1, 1]) {
    box(g, 0.14, 0.12, 0.3, [0.1, 0.1, 0.14], [s * 0.16, 0.09, 0.04], mats); // boot
    box(g, 0.03, 0.06, 0.38, [0.88, 0.94, 1.0], [s * 0.16, 0.03, 0.05], mats, null, [0.25, 0.35, 0.45]); // steel blade
  }
  g.userData = { mats, skates: true };
  if (model) model.add(g);
  return g;
}

// ================= client =================
let CUR22 = null;

export function installWishBatch22Client(Game, UI) {
  const P = Game.prototype;
  const o = {
    update: P.update,
    updateLocal: P.updateLocal,
    updateCamera: P.updateCamera,
    resetFeatureRun: P.resetFeatureRun,
    onFloor: P.onFloor,
  };
  const on = (g, id) => (g.wishOn ? g.wishOn(id) : true);
  const unparent = (m) => { if (m && m.parent) m.parent.remove(m); };

  Object.defineProperties(P, Object.getOwnPropertyDescriptors({
    resetFeatureRun() {
      if (o.resetFeatureRun) o.resetFeatureRun.call(this);
      this.knifeHands = W22.knife.maxHands;
      this.knifeCd = 0;
      this.clearKnifeSpears();
      this.hockeyOn = false;
      this.hockeyBack = false;
      this.hockeyBank = 0;
      this.clearHockeyModel();
      this.poopCd = 0;
      this.poopsEaten = 0;
      this.w22DrinkBurst = null;
      this.w22Splash = null;
      this.w22NpcLines = { drinkaid: 0, pearl: 0, barty: 0 };
      this.w22PoopLine = 0;
    },

    onFloor(msg) {
      if (o.onFloor) o.onFloor.call(this, msg);
      // retrieve any knife hands left on the previous floor
      this.knifeHands = W22.knife.maxHands;
      this.clearKnifeSpears();
      this.w22DrinkBurst = null;
      if (this.w22Splash) { unparent(this.w22Splash.mesh); this.w22Splash = null; }
      this.clearW22Npcs();
    },

    clearKnifeSpears() {
      if (this.knifeSpears) for (const s of this.knifeSpears) unparent(s.mesh);
      this.knifeSpears = [];
    },

    clearHockeyModel() {
      if (this.hockeyModel) { unparent(this.hockeyModel); this.hockeyModel = null; }
    },

    clearW22Npcs() {
      if (this.w22Npcs) {
        for (const n of Object.values(this.w22Npcs)) if (n && n.model) unparent(n.model);
      }
      this.w22Npcs = null;
      this.w22NpcMap = null;
    },

    // ---------- tutorial helpers ----------
    ensureTutorial() {
      if (!this.w22Tut) this.w22Tut = { open: false, step: 0, completed: false };
      return this.w22Tut;
    },

    toggleTutorial(force) {
      if (!on(this, 'tutorial')) { if (this.w22Tut) this.w22Tut.open = false; return false; }
      const tut = this.ensureTutorial();
      const next = force !== undefined ? !!force : !tut.open;
      tut.open = next;
      if (next && tut.step >= TUTORIAL_STEPS.length - 1) tut.step = 0;
      if (this.ui && next) this.ui.toast('OPTIONAL TUTORIAL OPEN (F2 TO CLOSE, N/CLICK NEXT)');
      return tut.open;
    },

    tutEvent(ev) {
      if (!this.w22Tut || !this.w22Tut.open) return false;
      const before = this.w22Tut.step;
      const changed = advanceTutorial(this.w22Tut, ev);
      if (changed && this.w22Tut.step !== before && this.sound && this.sound.play) this.sound.play('orb');
      return changed;
    },

    // ---------- KNIFE HANDS ([ stab, ] shoot spear, walk over to retrieve) ----------
    knifeStab() {
      if (!on(this, 'knifehands') || this.mode !== 'play' || this.dead) return false;
      if (this.inSafeZone && this.inSafeZone()) { if (this.safeZoneNag) this.safeZoneNag(); return false; }
      if ((this.knifeHands ?? W22.knife.maxHands) <= 0) {
        if (this.ui) this.ui.toast('NO KNIFE HANDS LEFT! GO RETRIEVE YOUR KNIFE HAND!');
        if (this.sound) this.sound.play('deny');
        return false;
      }
      if ((this.knifeCd || 0) > this.time) return false;
      this.knifeCd = this.time + W22.knife.stabCd;
      this.tutEvent('fight');
      if (this.sound && this.sound.play) this.sound.play('sting');
      const eye = this.eyePos ? this.eyePos() : { x: this.mover.pos.x, y: this.mover.pos.y + 1.5, z: this.mover.pos.z };
      const { fwd } = this.aim ? this.aim() : { fwd: { x: -Math.sin(this.yaw || 0), y: 0, z: -Math.cos(this.yaw || 0) } };
      const dmg = knifeHandDamage(this.world ? this.world.floor : 1, this.dmgMul ? this.dmgMul() : 1, false);
      const hits = new Map();
      if (this.enemies) {
        for (const e of this.enemies.values()) {
          if (!e.model) continue;
          const p = e.model.position;
          const dx = p.x - eye.x, dy = p.y + 1 - eye.y, dz = p.z - eye.z, d = Math.hypot(dx, dy, dz) || 1;
          const rad = (ENEMIES[ENEMY_TYPES[e.type]] && ENEMIES[ENEMY_TYPES[e.type]].radius) || 0.7;
          if (d < W22.knife.stabReach + rad && (dx * fwd.x + dy * fwd.y + dz * fwd.z) / d > 0.45) {
            hits.set(e.id, dmg);
            e.flash = 0.12;
            if (this.particles) this.particles.burst(p.x, p.y + 1, p.z, 10, [0.95, 0.95, 1], 4, 0.06, 0.35);
          }
        }
      }
      if (hits.size && this.sendHits) { this.sendHits(hits, 'knife_stab'); this.hitMarker = 0.16; if (this.sound) this.sound.play('hit'); }
      return true;
    },

    shootKnifeHand() {
      if (!on(this, 'knifehands') || this.mode !== 'play' || this.dead) return false;
      if (this.inSafeZone && this.inSafeZone()) { if (this.safeZoneNag) this.safeZoneNag(); return false; }
      if (this.knifeHands === undefined) this.knifeHands = W22.knife.maxHands;
      if (this.knifeHands <= 0) {
        if (this.ui) this.ui.toast('BOTH KNIFE HANDS ARE OUT! GO RETRIEVE THEM!');
        if (this.sound) this.sound.play('deny');
        return false;
      }
      if ((this.knifeCd || 0) > this.time) return false;
      this.knifeCd = this.time + W22.knife.stabCd;
      this.knifeHands--;
      this.tutEvent('fight');
      const eye = this.eyePos ? this.eyePos() : { x: this.mover.pos.x, y: this.mover.pos.y + 1.5, z: this.mover.pos.z };
      const { fwd } = this.aim ? this.aim() : { fwd: { x: -Math.sin(this.yaw || 0), y: 0, z: -Math.cos(this.yaw || 0) } };
      const sp = W22.knife.spearSpeed;
      const mesh = makeKnifeHandSpear();
      mesh.position.set(eye.x + fwd.x * 0.5, eye.y - 0.1, eye.z + fwd.z * 0.5);
      mesh.lookAt(eye.x + fwd.x * 5, eye.y + fwd.y * 5, eye.z + fwd.z * 5);
      if (this.entityRoot) this.entityRoot.add(mesh);
      if (!this.knifeSpears) this.knifeSpears = [];
      this.knifeSpears.push({
        x: mesh.position.x, y: mesh.position.y, z: mesh.position.z,
        vx: fwd.x * sp, vy: fwd.y * sp + 1.2, vz: fwd.z * sp,
        mesh, stuck: false, life: W22.knife.maxLife, hit: new Set(),
      });
      if (this.sound && this.sound.play) this.sound.play('javelin');
      if (this.ui) this.ui.toast(this.knifeHands === 0 ? 'KNIFE HAND LAUNCHED! (0/2 LEFT — GO RETRIEVE IT!)' : 'KNIFE HAND LAUNCHED! (1/2 LEFT)');
      return true;
    },

    stepKnifeHands(dt) {
      if (!on(this, 'knifehands')) { this.clearKnifeSpears(); this.knifeHands = W22.knife.maxHands; return; }
      if (!this.knifeSpears || !this.knifeSpears.length) return;
      const map = this.world && this.world.map;
      const dmg = knifeHandDamage(this.world ? this.world.floor : 1, this.dmgMul ? this.dmgMul() : 1, true);
      const keep = [];
      for (const s of this.knifeSpears) {
        if (!s.stuck) {
          stepKnifeSpear(s, map, dt);
          if (this.enemies) {
            const hits = new Map();
            for (const e of this.enemies.values()) {
              if (!e.model || s.hit.has(e.id)) continue;
              const p = e.model.position;
              const rad = ((ENEMIES[ENEMY_TYPES[e.type]] && ENEMIES[ENEMY_TYPES[e.type]].radius) || 0.7) + 0.45;
              if (Math.hypot(p.x - s.x, p.z - s.z) < rad && Math.abs(p.y + 1.0 - s.y) < 1.35) {
                s.hit.add(e.id);
                hits.set(e.id, dmg);
                e.flash = 0.14;
                if (this.particles) this.particles.burst(s.x, s.y, s.z, 12, [1, 0.9, 0.3], 4, 0.07, 0.4);
              }
            }
            if (hits.size && this.sendHits) { this.sendHits(hits, 'knife_spear'); this.hitMarker = 0.2; if (this.sound) this.sound.play('hit'); }
          }
          if (s.mesh) {
            s.mesh.position.set(s.x, s.y, s.z);
            if (!s.stuck) s.mesh.lookAt(s.x + s.vx, s.y + s.vy, s.z + s.vz);
          }
        }
        if (s.stuck && s.mesh && s.mesh.userData && s.mesh.userData.beacon) {
          s.mesh.userData.beacon.visible = true;
          s.mesh.userData.beacon.rotation.y += dt * 3;
        }
        // check physical retrieval
        if (this.mover && canRetrieveKnifeHand(s, this.mover.pos)) {
          unparent(s.mesh);
          this.knifeHands = Math.min(W22.knife.maxHands, (this.knifeHands || 0) + 1);
          if (this.sound && this.sound.play) this.sound.play('shell');
          if (this.ui) this.ui.toast(`RETRIEVED KNIFE HAND! (${this.knifeHands}/${W22.knife.maxHands})`);
          continue;
        }
        if (s.life <= 0) {
          unparent(s.mesh);
          this.knifeHands = Math.min(W22.knife.maxHands, (this.knifeHands || 0) + 1);
          continue;
        }
        keep.push(s);
      }
      this.knifeSpears = keep;
    },

    // ---------- HOCKEY SKATES (; to toggle, 3rd person, Shift skates backwards) ----------
    toggleHockey(force) {
      if (!on(this, 'hockey')) { this.hockeyOn = false; this.clearHockeyModel(); return false; }
      this.hockeyOn = force !== undefined ? !!force : !this.hockeyOn;
      if (!this.hockeyOn) this.clearHockeyModel();
      if (this.ui) this.ui.toast(this.hockeyOn ? 'HOCKEY SKATES ON! 3RD PERSON — HOLD SHIFT TO SKATE BACKWARDS!' : 'HOCKEY SKATES OFF');
      if (this.sound && this.sound.play) this.sound.play(this.hockeyOn ? 'slide' : 'step');
      return this.hockeyOn;
    },

    // ---------- EAT POOP (' key) ----------
    eatPoop() {
      if (!on(this, 'eatpoop') || this.mode !== 'play' || this.dead) return false;
      if ((this.poopCd || 0) > this.time) return false;
      this.poopCd = this.time + W22.poop.cd;
      this.poopsEaten = (this.poopsEaten || 0) + 1;
      const line = POOP_LINES[(this.w22PoopLine || 0) % POOP_LINES.length];
      this.w22PoopLine = (this.w22PoopLine || 0) + 1;
      if (this.toHost) this.toHost({ t: 'heal', a: W22.poop.heal }, true);
      if (this.ui) this.ui.toast(line);
      if (this.mover && this.particles) {
        const p = this.mover.pos;
        this.particles.burst(p.x, p.y + 1.1, p.z, 14, [0.45, 0.34, 0.14], 2.2, 0.09, 0.7);
      }
      if (this.sound && this.sound.tone) {
        this.sound.tone({ type: 'sawtooth', f0: 210, f1: 110, dur: 0.09, vol: 0.08 });
        this.sound.tone({ type: 'square', f0: 160, f1: 90, dur: 0.12, vol: 0.07, delay: 0.1 });
      }
      this.tutEvent('eat');
      return true;
    },

    // ---------- Lounge NPCs: Drink Aid Man, Captain Pearl Shell, Barty ----------
    stepW22Npcs(dt) {
      const map = this.world && this.world.map;
      const inHive = !!(map && this.entityRoot && this.world.stage === 'hive' && !map.city && map.spawn);
      if (!inHive) { this.clearW22Npcs(); return; }
      if (this.w22NpcMap !== map) {
        this.clearW22Npcs();
        this.w22NpcMap = map;
        const spots = batch22LoungeSpots(map);
        this.w22Npcs = {};
        const defs = [
          ['drinkaid', spots.drinkaid, () => makeDrinkAidMan(true), DRINK_AID_LINES],
          ['pearl', spots.pearl, () => makePearlCaptain(), PEARL_LINES],
          ['barty', spots.barty, () => makeBarty(), BARTY_LINES],
        ];
        for (const [id, spot, build, lines] of defs) {
          if (!spot || !on(this, id)) continue;
          const model = build();
          model.position.set(spot.x, spot.y, spot.z);
          model.rotation.y = Math.atan2(spot.fx, spot.fz);
          this.entityRoot.add(model);
          this.w22Npcs[id] = { id, spot, model, lines, near: false };
        }
      }
      if (!this.w22Npcs) return;
      const me = this.mover && this.mover.pos;
      for (const [id, npc] of Object.entries(this.w22Npcs)) {
        if (!on(this, id)) { unparent(npc.model); delete this.w22Npcs[id]; continue; }
        if (!npc.model.parent) this.entityRoot.add(npc.model);
        const u = npc.model.userData;
        if (u.body) u.body.position.y = Math.sin(this.time * 2.2 + id.length) * 0.03;
        if (!me || this.dead) continue;
        const d = Math.hypot(me.x - npc.spot.x, me.z - npc.spot.z);
        const near = d < W22.npc.near && inLounge(map, me.x, me.z);
        if (near && !npc.near) {
          const idx = (this.w22NpcLines && this.w22NpcLines[id]) || 0;
          if (!this.w22NpcLines) this.w22NpcLines = {};
          this.w22NpcLines[id] = idx + 1;
          if (this.ui) this.ui.toast(npc.lines[idx % npc.lines.length]);
          if (this.sound && this.sound.tone) this.sound.tone({ type: 'triangle', f0: id === 'drinkaid' ? 280 : 440, f1: id === 'drinkaid' ? 520 : 560, dur: 0.16, vol: 0.06 });
          this.tutEvent('lounge');
        }
        npc.near = near;
      }
    },

    // ---------- Drink Aid Man hive floor wall-bust event ----------
    stepDrinkAidBurst(dt) {
      const map = this.world && this.world.map;
      if (!map || map.city || this.world.stage !== 'hive' || !on(this, 'drinkaid')) return;
      if (!this.w22DrinkBurst) {
        const roll = (((this.world.seed || 1) * 2654435761 + (this.world.floor || 1) * 40503) >>> 0) / 4294967296;
        this.w22DrinkBurst = { armed: roll < W22.drinkaid.burstChance, t: 0, done: false };
      }
      const B = this.w22DrinkBurst;
      if (B.armed && !B.done && this.mover && !inLounge(map, this.mover.pos.x, this.mover.pos.z)) {
        B.t += dt;
        if (B.t >= W22.drinkaid.burstDelay) {
          B.done = true;
          const p = this.mover.pos;
          if (this.ui && this.ui.banner) this.ui.banner('OH BEE-YEAH!! THE DRINK AID MAN BUSTED IN! (+25 HP PUNCH)', 3.5);
          if (this.sound && this.sound.play) this.sound.play('boom');
          if (this.particles) this.particles.burst(p.x, p.y + 1.2, p.z, 24, [0.95, 0.15, 0.2], 6, 0.1, 0.7);
          // smash a nearby wax gate if one exists
          if (map.gates && this.applyBreak) {
            for (const g of map.gates) {
              if (!g || g.broken || g.kind !== 'wax') continue;
              const gx = ((g.k % W) + 0.5) * T, gz = (Math.floor(g.k / W) + 0.5) * T;
              if (Math.hypot(gx - p.x, gz - p.z) < W22.drinkaid.smashR) {
                this.applyBreak(g.vault, true);
                if (this.toHost) this.toHost({ t: 'brk', v: g.vault }, true);
                break;
              }
            }
          }
          // drop a healing berry punch splash puddle
          const mesh = new THREE.Mesh(
            new THREE.CylinderGeometry(W22.drinkaid.splashR * 0.7, W22.drinkaid.splashR * 0.75, 0.06, 12),
            new THREE.MeshBasicMaterial({ color: 0xe8182a, transparent: true, opacity: 0.72 }),
          );
          mesh.position.set(p.x, p.y + 0.05, p.z);
          if (this.entityRoot) this.entityRoot.add(mesh);
          this.w22Splash = { x: p.x, y: p.y, z: p.z, mesh, healed: false, t: 16 };
        }
      }
      if (this.w22Splash) {
        this.w22Splash.t -= dt;
        const p = this.mover && this.mover.pos;
        if (p && !this.w22Splash.healed && Math.hypot(p.x - this.w22Splash.x, p.z - this.w22Splash.z) < W22.drinkaid.splashR) {
          this.w22Splash.healed = true;
          if (this.toHost) this.toHost({ t: 'heal', a: W22.drinkaid.heal }, true);
          if (this.ui) this.ui.toast(`BERRY PUNCH SPLASH! +${W22.drinkaid.heal} HP! OH BEE-YEAH!`);
          if (this.sound && this.sound.play) this.sound.play('orb');
        }
        if (this.w22Splash.t <= 0) { unparent(this.w22Splash.mesh); this.w22Splash = null; }
      }
    },

    // ---------- wrap updateLocal for Hockey Skates movement & tutorial tracking ----------
    updateLocal(dt) {
      if (this.hockeyOn && on(this, 'hockey') && this.mover && this.world && this.world.map && !this.dead && this.cls !== 'fister') {
        const m = this.mover, map = this.world.map;
        const fwd = (this.keys && this.keys.has('KeyW') ? 1 : 0) - (this.keys && this.keys.has('KeyS') ? 1 : 0);
        const side = (this.keys && this.keys.has('KeyD') ? 1 : 0) - (this.keys && this.keys.has('KeyA') ? 1 : 0);
        const shift = !!(this.keys && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')));
        const hk = stepHockeyMove(m.vel, { fwd, side, shift, yaw: this.yaw || 0 }, Math.min(dt, 0.05));
        this.hockeyBack = hk.backwards;
        this.hockeyBank = hk.bank;
        this.hockeyFacing = hk.facingYaw;
        // step collision cleanly through mover with zero extra friction override
        const prevVel = { x: m.vel.x, z: m.vel.z };
        o.updateLocal.call(this, dt);
        if (m.onGround) { m.vel.x = prevVel.x * 0.85 + m.vel.x * 0.15; m.vel.z = prevVel.z * 0.85 + m.vel.z * 0.15; }
        // spray ice shavings when carving fast
        if (hk.carving && m.onGround && this.particles && Math.random() < 0.65) {
          this.particles.emit(m.pos.x, m.pos.y + 0.06, m.pos.z, (Math.random() - 0.5) * 2.5, 0.9, (Math.random() - 0.5) * 2.5, 0.85, 0.96, 1.0, 0.06, 0.35, 2);
        }
        // show 3rd-person skating bee with silver blades
        if (this.entityRoot) {
          if (!this.hockeyModel) {
            this.hockeyModel = makePlayerModel('#ffd040', '', this.hat || 'none');
            makeHockeySkates(this.hockeyModel);
            this.entityRoot.add(this.hockeyModel);
          }
          if (!this.hockeyModel.parent) this.entityRoot.add(this.hockeyModel);
          this.hockeyModel.position.set(m.pos.x, m.pos.y, m.pos.z);
          this.hockeyModel.rotation.y = this.hockeyFacing + Math.PI;
          this.hockeyModel.rotation.z = this.hockeyBank;
          animatePlayer(this.hockeyModel, this.time || 0, hk.speed, 0, false, false);
        }
        if (hk.speed > 4) this.tutEvent('move');
        return;
      }
      this.clearHockeyModel();
      o.updateLocal.call(this, dt);
      if (this.w22Tut && this.w22Tut.open && this.mover) {
        if (this.mover.horizontalSpeed && this.mover.horizontalSpeed() > 3.5) this.tutEvent('move');
        if (this.mover.dashT > 0 || this.mover.sliding) this.tutEvent('dash');
      }
    },

    // ---------- wrap updateCamera for smooth 3rd-person Hockey camera ----------
    updateCamera(dt) {
      if (this.hockeyOn && on(this, 'hockey') && this.mode === 'play' && this.world && !this.dead && this.mover && this.camera && this.safeCamera) {
        const m = this.mover, H = W22.hockey;
        const { fwd } = this.aim ? this.aim() : { fwd: { x: -Math.sin(this.yaw || 0), y: 0, z: -Math.cos(this.yaw || 0) } };
        const ax = m.pos.x, ay = m.pos.y + H.camUp, az = m.pos.z;
        const tx = ax - fwd.x * H.camDist, ty = ay - fwd.y * H.camDist * 0.55 + 0.5, tz = az - fwd.z * H.camDist;
        this.safeCamera(ax, m.pos.y + 1.1, az, tx, ty, tz, 0.28);
        this.camera.rotation.set(this.pitch || 0, this.yaw || 0, (this.hockeyBank || 0) * 0.25);
        if (this.viewmodel) this.viewmodel.visible = false;
        this.camLive = false;
        if (this.sound) this.sound.listener = { x: ax, y: ay, z: az, yaw: this.yaw || 0 };
        return;
      }
      if (this.viewmodel) this.viewmodel.visible = true;
      return o.updateCamera.call(this, dt);
    },

    // ---------- main frame hook ----------
    update(dt) {
      CUR22 = this;
      o.update.call(this, dt);
      if (this.retro && this.retro.postMat) applyGreenUniform(this.retro.postMat, on(this, 'green'));
      if (this.mode !== 'play' || !this.world) {
        this.clearHockeyModel();
        return;
      }
      if (!this.paused) {
        this.stepKnifeHands(dt);
        this.stepW22Npcs(dt);
        this.stepDrinkAidBurst(dt);
      }
    },
  }));

  // ---------- UI hooks: TUTORIAL button + HUD badges + tutorial overlay ----------
  if (UI && UI.prototype && !UI.prototype.__w22) {
    UI.prototype.__w22 = true;
    const uo = { drawTitle: UI.prototype.drawTitle, drawPause: UI.prototype.drawPause, drawHUD: UI.prototype.drawHUD };
    UI.prototype.drawTitle = function () {
      uo.drawTitle.call(this);
      const g = this.g;
      if (!g || !on(g, 'tutorial')) return;
      const bw = 130, bx = Math.round(this.W / 2 - bw / 2), sx = Math.min(this.W - 70, bx + bw + 8), sw = 62;
      const y = sx > bx + bw ? (18 + 8 * (this.W > 360 ? 5 : 4) + 14 + 3 * 16) : 8;
      this.button('TUTORIAL', sx > bx + bw ? sx : this.W - 68, y, sw, 13, () => {
        g.toggleTutorial(true);
        if (g.startSolo) g.startSolo();
      }, { color: '#6aff9a' });
    };
    UI.prototype.drawPause = function () {
      uo.drawPause.call(this);
      const g = this.g;
      if (!g || !on(g, 'tutorial')) return;
      const tut = g.ensureTutorial();
      this.button(tut.open ? 'HIDE TUTORIAL' : 'TUTORIAL', this.W - 92, 10, 82, 14, () => { g.toggleTutorial(); }, { color: '#6aff9a' });
    };
    UI.prototype.drawHUD = function (dt) {
      uo.drawHUD.call(this, dt);
      const g = this.g, ctx = this.ctx, Wd = this.W;
      if (!g || !ctx) return;
      let hy = 22;
      // Hockey skates badge
      if (g.hockeyOn && on(g, 'hockey')) {
        const lbl = g.hockeyBack ? 'HOCKEY SKATES: BACKWARDS (SHIFT)' : 'HOCKEY SKATES: 3RD PERSON (; OFF)';
        drawSmall(ctx, lbl, Wd / 2, hy, '#70f8ff', 'center');
        hy += 8;
      }
      // Knife hands status badge when a hand is thrown out
      if (on(g, 'knifehands') && (g.knifeHands ?? W22.knife.maxHands) < W22.knife.maxHands) {
        const left = g.knifeHands || 0;
        drawSmall(ctx, `KNIFE HANDS: ${left}/${W22.knife.maxHands} — WALK OVER SPEAR TO RETRIEVE!`, Wd / 2, hy, '#ffd040', 'center');
        hy += 8;
      }
      // Optional Tutorial overlay box (top-right, non-blocking)
      if (on(g, 'tutorial') && g.w22Tut && g.w22Tut.open) {
        const st = TUTORIAL_STEPS[g.w22Tut.step] || TUTORIAL_STEPS[0];
        const tw = Math.min(200, Wd - 16), tx = Wd - tw - 6, ty = 34, th = 42;
        ctx.fillStyle = 'rgba(6,18,12,0.82)';
        ctx.fillRect(tx, ty, tw, th);
        ctx.strokeStyle = '#6aff9a';
        ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, th - 1);
        drawText(ctx, `GUIDE ${st.title}`, tx + 5, ty + 4, '#6aff9a');
        const words = st.body.split(' ');
        const lines = []; let line = '';
        const maxC = Math.max(18, Math.floor((tw - 10) / 4));
        for (const w of words) {
          if ((line ? line.length + 1 : 0) + w.length > maxC) { if (line) lines.push(line); line = w; }
          else line = line ? `${line} ${w}` : w;
        }
        if (line) lines.push(line);
        lines.slice(0, 3).forEach((l, i) => drawSmall(ctx, l, tx + 5, ty + 14 + i * 7, '#e8ffe8'));
        drawSmall(ctx, 'F2: CLOSE  |  BACKSPACE: NEXT STEP', tx + 5, ty + th - 7, '#88d8a0');
      }
    };
  }

  // ---------- keyboard bindings ----------
  if (typeof window !== 'undefined' && typeof document !== 'undefined' && !P.__w22keys) {
    P.__w22keys = true;
    const playing = (g) => g && g.mode === 'play' && !g.chatOpen && !g.wishOpen && !(g.casino && g.casino.open) && !(g.console && g.console.open);
    document.addEventListener('keydown', (e) => {
      const g = CUR22;
      if (!g || e.repeat) return;
      if (e.code === 'F2') { e.preventDefault(); g.toggleTutorial(); return; }
      if (!playing(g)) return;
      if (e.code === 'BracketLeft') g.knifeStab();
      else if (e.code === 'BracketRight') g.shootKnifeHand();
      else if (e.code === 'Semicolon') g.toggleHockey();
      else if (e.code === 'Quote') g.eatPoop();
      else if (e.code === 'Backspace' && g.w22Tut && g.w22Tut.open) g.tutEvent('next');
    });
  }
}
