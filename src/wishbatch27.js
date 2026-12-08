// WISHES, BATCH 27 (from the Petition Bee board, 2026-12-08):
//   aeydanbartlett30  THE GRAY DOOR: a stark monochrome gray door has a 10% chance of appearing on a
//                     hive floor wall. Open it with E to step inside a silent monochrome pocket chamber
//                     housing THE UNWRITTEN DRONE, a cracked-mask phantom that speaks in cryptic runes,
//                     bestows a Hollow Blessing (+15% speed/damage, full heal, +100 honey, HOLLOW MASK
//                     cosmetic), and vanishes into static. When you leave, the door is gone forever.
import * as THREE from 'three';
import { part } from './models.js';
import { rng, T, W, H as MH, WALL, FLOOR, isPit, propUnder } from './mapgen.js';
import { MV } from './movement.js';
import { drawText, drawSmall } from './font.js';
import { WISH_FEATURES } from './wishbatch1.js';
import { pickFakeDoor } from './wishbatch16.js';

export const W27 = {
  door: {
    chance: 0.10,   // exact 10% chance per hive floor
    w: 1.5,
    h: 2.75,
    near: 2.6,      // E-interact range
    moteDist: 8.5,  // ambient static motes range
    moteEvery: 0.22,
    humEvery: 2.4,
  },
  room: {
    origin: { x: -160, y: 120, z: -160 }, // isolated monochrome pocket coordinates
    halfW: 3.7,     // playable half-width (room interior ~8.4m wide)
    halfD: 5.0,     // playable half-depth (room interior ~11.2m long)
    wallH: 4.2,
    spawnZ: 3.4,    // relative Z where player enters
    figureZ: -2.2,  // relative Z where the phantom figure stands
    figureR: 0.9,   // figure personal space radius while present
    exitZ: 4.85,    // relative Z of the glowing return door
    walkSpeed: 5.2,
    talkDist: 3.4,
    exitDist: 1.9,
  },
  encounter: {
    beatSec: 1.65,
    flashDur: 0.65,
    vanishDur: 0.35,
  },
  reward: {
    honey: 100,
    style: 150,
    blessSec: 35,
    speedMul: 1.15,
    dmgMul: 1.15,
  },
};

export const WISH27_FEATURES = [
  { id: 'graydoor', name: 'THE GRAY DOOR (10% SECRET)', by: 'AEYDANBARTLETT30' },
];
for (const f of WISH27_FEATURES) if (!WISH_FEATURES.some((x) => x.id === f.id)) WISH_FEATURES.push(f);

export const HOLLOW_LINES = [
  '[ * # / * ]  THE HIVE FORGOT THIS FLOOR.',
  '[ < > | * ]  SOME BEES FELL BETWEEN THE CELLS.',
  '[ # ~ * # ]  TAKE THIS FRAGMENT. DO NOT LOOK BACK.',
];

export const HOLLOW_BUZZBY_LINES = [
  'WAIT... WHERE DID YOU JUST GO? THAT WALL WAS SOLID.',
  'A GRAY DOOR? MY SENSORS READ NOTHING THERE.',
  'YOU SMELL LIKE STATIC AND OLD HONEY. ARE YOU OKAY?',
  'WHO WERE YOU TALKING TO? NOBODY ELSE IS ON THIS FLOOR.',
];

const on = (x, id) => (x && x.wishOn ? x.wishOn(id) : true);

// ================= pure helpers (unit tested) =================
export function grayDoorChanceRoll(seed, floor = 1) {
  const s = ((((seed >>> 0) ^ 0x47524159) + (Math.floor(floor) || 1) * 4099) >>> 0);
  return rng(s)();
}

export function hasGrayDoor(seed, floor = 1) {
  return grayDoorChanceRoll(seed, floor) < W27.door.chance;
}

// Finds a clean flat wall segment in a non-lounge hive room (10% floor chance unless force=true).
// Checks all four cardinal wall faces and never overlaps THE LARGE FAKE DOOR (wishbatch16.js).
export function pickGrayDoor(map, force = false) {
  if (!map || map.city || !map.rooms || !map.roomOf) return null;
  if (!force && !hasGrayDoor(map.seed, map.floor || 1)) return null;
  const fake = pickFakeDoor(map);
  const fakeX = fake ? fake.k % W : -999;
  const fakeY = fake ? Math.floor(fake.k / W) : -999;

  // [dx, dz, rotY, nx, nz, dir]
  const DIRS = [
    [0, -1, 0, 0, 1, 'N'],
    [0, 1, Math.PI, 0, -1, 'S'],
    [-1, 0, Math.PI / 2, 1, 0, 'W'],
    [1, 0, -Math.PI / 2, -1, 0, 'E'],
  ];

  const nice = [];
  const fallback = [];
  for (let j = 2; j < MH - 2; j++) {
    for (let i = 2; i < W - 2; i++) {
      const k = j * W + i;
      if (map.type[k] !== FLOOR || map.roomOf[k] < 1 || isPit(map.fh[k])) continue;
      if (map.realOf && map.realOf[k] >= 0) continue;
      if (Math.abs(i - fakeX) <= 1 && Math.abs(j - fakeY) <= 1) continue;
      const ceil = map.ch ? map.ch[k] : map.fh[k] + 4;
      if (ceil - map.fh[k] < W27.door.h + 0.35) continue;
      const cx = (i + 0.5) * T, cz = (j + 0.5) * T;
      if (propUnder(map, cx, cz, 1.0) >= 0) continue;

      for (const [dx, dz, rotY, nx, nz, dir] of DIRS) {
        const wk = (j + dz) * W + (i + dx);
        if (map.type[wk] !== WALL) continue;
        const x = dx === 0 ? cx : (dx < 0 ? i * T + 0.06 : (i + 1) * T - 0.06);
        const z = dz === 0 ? cz : (dz < 0 ? j * T + 0.06 : (j + 1) * T - 0.06);
        const cand = { k, room: map.roomOf[k], x, y: map.fh[k], z, rotY, nx, nz, dir };

        // Prefer wide 3-tile flat wall segments so the doorframe looks anchored cleanly
        const px = -dz, pz = dx;
        const wl = (j + dz + pz) * W + (i + dx + px);
        const wr = (j + dz - pz) * W + (i + dx - px);
        const fl = (j + pz) * W + (i + px);
        const fr = (j - pz) * W + (i - px);
        const flat = map.type[wl] === WALL && map.type[wr] === WALL && map.type[fl] === FLOOR && map.type[fr] === FLOOR
          && map.fh[fl] === map.fh[k] && map.fh[fr] === map.fh[k];
        if (flat) nice.push(cand);
        else fallback.push(cand);
      }
    }
  }
  const pool = nice.length ? nice : fallback;
  if (!pool.length) return null;
  const pickRng = rng((((map.seed >>> 0) ^ 0x4752415a) + (map.floor || 1) * 131) >>> 0);
  return pool[Math.floor(pickRng() * pool.length)];
}

export function clampHollowPos(x, z, figureAlive = true) {
  const O = W27.room.origin;
  const hw = W27.room.halfW, hd = W27.room.halfD;
  let rx = Math.max(-hw, Math.min(hw, x - O.x));
  let rz = Math.max(-hd, Math.min(hd, z - O.z));
  if (figureAlive) {
    const fz = W27.room.figureZ, fr = W27.room.figureR;
    const dx = rx, dz = rz - fz, d = Math.hypot(dx, dz);
    if (d < fr) {
      if (d < 0.001) rz = fz + fr;
      else { rx = (dx / d) * fr; rz = fz + (dz / d) * fr; }
    }
  }
  return { x: O.x + rx, z: O.z + rz };
}

export function isInGrayRoom(sim, p) {
  if (!sim || !p || p.dead) return false;
  if (sim.wishOn && !sim.wishOn('graydoor')) return false;
  return !!p.inGrayRoom;
}

export function canOpenGrayDoor(g) {
  if (!g || g.mode !== 'play' || g.dead || g.paused || g.w27InRoom) return false;
  if (!on(g, 'graydoor')) return false;
  if (g.casino && g.casino.open) return false;
  const D = g.w27Door;
  if (!D || !D.at || D.consumed || !g.mover || !g.mover.pos) return false;
  const p = g.mover.pos;
  if (Math.abs(p.y - D.at.y) > 1.8) return false;
  return Math.hypot(p.x - D.at.x, p.z - D.at.z) <= W27.door.near;
}

export function awardHollowMask(meta) {
  if (!meta) return false;
  if (!Array.isArray(meta.hats)) meta.hats = [];
  const had = meta.hats.includes('hollow');
  if (!had) meta.hats.push('hollow');
  meta.hat = 'hollow';
  return !had;
}

// ================= 3D models =================
function box(g, w, h, d, color, pos, mats, rot, emissive, opacity) {
  return part(g, new THREE.BoxGeometry(w, h, d), color, {
    pos, mats, rot: rot || [0, 0, 0], emissive: emissive || [0, 0, 0], opacity: opacity == null ? 1 : opacity,
  });
}

// THE GRAY DOOR: a stark monochrome gray doorway standing anomalously on a colorful dungeon wall
export function makeGrayDoor() {
  const g = new THREE.Group(), mats = [], D = W27.door;
  const FRAME = [0.50, 0.50, 0.53], EDGE = [0.10, 0.10, 0.12], DOOR = [0.74, 0.74, 0.77], PANEL = [0.60, 0.60, 0.63];
  // Black outer hairline silhouette
  box(g, D.w + 0.34, D.h + 0.22, 0.04, EDGE, [0, (D.h + 0.22) / 2, 0.01], mats);
  // Ash-gray doorframe
  box(g, D.w + 0.24, D.h + 0.14, 0.07, FRAME, [0, (D.h + 0.14) / 2, 0.03], mats, null, [0.10, 0.10, 0.12]);
  // Pure glowing monochrome void behind the door leaf
  const voidPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(D.w - 0.04, D.h - 0.04),
    new THREE.MeshBasicMaterial({ color: 0xf4f4f8, side: THREE.DoubleSide }),
  );
  voidPlane.position.set(0, D.h / 2, 0.065);
  g.add(voidPlane);
  // Hinged matte gray door leaf
  const leaf = new THREE.Group();
  leaf.position.set(-D.w / 2, 0, 0.08);
  g.add(leaf);
  box(leaf, D.w, D.h, 0.05, DOOR, [D.w / 2, D.h / 2, 0], mats, null, [0.16, 0.16, 0.18]);
  // Two vertical monochrome recessed panels
  box(leaf, D.w * 0.68, D.h * 0.35, 0.02, PANEL, [D.w / 2, D.h * 0.72, 0.03], mats, null, [0.06, 0.06, 0.07]);
  box(leaf, D.w * 0.68, D.h * 0.34, 0.02, PANEL, [D.w / 2, D.h * 0.27, 0.03], mats, null, [0.06, 0.06, 0.07]);
  // Pale silver knob
  part(leaf, new THREE.SphereGeometry(0.085, 8, 6), [0.92, 0.92, 0.96], {
    pos: [D.w * 0.84, D.h * 0.48, 0.09], emissive: [0.35, 0.35, 0.38], mats,
  });
  // Thin vertical seam line on hinge edge
  box(leaf, 0.03, D.h, 0.02, EDGE, [0.015, D.h / 2, 0.03], mats);
  g.userData = { mats, leaf, voidPlane, w27: 'grayDoor' };
  return g;
}

// THE HOLLOW ROOM: stark flat-shaded monochrome pocket room (immune to dungeon fog/colors)
export function makeHollowChamber() {
  const g = new THREE.Group();
  const O = W27.room.origin;
  const Wroom = W27.room.halfW * 2 + 1.0; // 8.4m
  const Droom = W27.room.halfD * 2 + 1.2; // 11.2m
  const Hroom = W27.room.wallH;

  const mFloor = new THREE.MeshBasicMaterial({ color: 0x16161a });
  const mGrid = new THREE.MeshBasicMaterial({ color: 0x3a3a42 });
  const mWall = new THREE.MeshBasicMaterial({ color: 0x0b0b0e });
  const mTrim = new THREE.MeshBasicMaterial({ color: 0xd8d8e0 });
  const mCeil = new THREE.MeshBasicMaterial({ color: 0x050507 });
  const mVoid = new THREE.MeshBasicMaterial({ color: 0xf4f4fa, side: THREE.DoubleSide });
  const mFrame = new THREE.MeshBasicMaterial({ color: 0x808088 });

  const addBox = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };

  // Floor & ceiling
  addBox(Wroom, 0.12, Droom, mFloor, 0, -0.06, 0);
  addBox(Wroom, 0.12, Droom, mCeil, 0, Hroom + 0.06, 0);

  // Subtle monochrome grid lines across the floor
  for (let x = -4; x <= 4; x += 1.4) addBox(0.035, 0.012, Droom - 0.3, mGrid, x, 0.008, 0);
  for (let z = -5; z <= 5; z += 1.4) addBox(Wroom - 0.3, 0.012, 0.035, mGrid, 0, 0.008, z);

  // Four stark black-charcoal walls
  addBox(Wroom, Hroom, 0.14, mWall, 0, Hroom / 2, -Droom / 2); // North (behind figure)
  addBox(Wroom, Hroom, 0.14, mWall, 0, Hroom / 2, Droom / 2);  // South (return door wall)
  addBox(0.14, Hroom, Droom, mWall, -Wroom / 2, Hroom / 2, 0); // West
  addBox(0.14, Hroom, Droom, mWall, Wroom / 2, Hroom / 2, 0);  // East

  // Crisp pale white baseboard & corner ribs
  addBox(Wroom - 0.15, 0.06, 0.04, mTrim, 0, 0.04, -Droom / 2 + 0.09);
  addBox(Wroom - 0.15, 0.06, 0.04, mTrim, 0, 0.04, Droom / 2 - 0.09);
  addBox(0.04, 0.06, Droom - 0.15, mTrim, -Wroom / 2 + 0.09, 0.04, 0);
  addBox(0.04, 0.06, Droom - 0.15, mTrim, Wroom / 2 - 0.09, 0.04, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBox(0.06, Hroom, 0.06, mGrid, sx * (Wroom / 2 - 0.1), Hroom / 2, sz * (Droom / 2 - 0.1));
  }

  // Pale floor ring under the phantom figure
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.72, 0.84, 16),
    new THREE.MeshBasicMaterial({ color: 0xb8b8c4, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.016, W27.room.figureZ);
  g.add(ring);

  // Glowing white Return Door on the south wall
  const exitZ = Droom / 2 - 0.12;
  addBox(1.75, 2.9, 0.08, mFrame, 0, 1.45, exitZ);
  const exitGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 2.7), mVoid);
  exitGlow.position.set(0, 1.38, exitZ - 0.06);
  g.add(exitGlow);

  g.position.set(O.x, O.y, O.z);
  g.userData = { w27: 'chamber', ring, exitGlow };
  return g;
}

// THE UNWRITTEN DRONE: original tall monochrome cloaked bee-mask phantom
export function makeHollowFigure() {
  const g = new THREE.Group();
  const mCloak = new THREE.MeshBasicMaterial({ color: 0x101014 });
  const mTrim = new THREE.MeshBasicMaterial({ color: 0x36363e });
  const mMask = new THREE.MeshBasicMaterial({ color: 0xf0f0f6 });
  const mInk = new THREE.MeshBasicMaterial({ color: 0x050507 });
  const mRune = new THREE.MeshBasicMaterial({ color: 0xdcdcde, transparent: true, opacity: 0.78 });

  const body = new THREE.Group();
  g.add(body);

  // Tall draped dark cloak silhouette
  const robe = new THREE.Mesh(new THREE.ConeGeometry(0.56, 2.05, 8), mCloak);
  robe.position.set(0, 1.08, 0);
  body.add(robe);
  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.42), mCloak);
  shoulders.position.set(0, 1.88, 0);
  body.add(shoulders);
  // Subtle monochrome scarf / collar stripe
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.44), mTrim);
  collar.position.set(0, 2.02, 0.01);
  body.add(collar);

  // Floating cracked porcelain bee-mask head
  const head = new THREE.Group();
  head.position.set(0, 2.38, 0);
  body.add(head);
  const mask = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mMask);
  mask.scale.set(0.92, 1.18, 0.78);
  head.add(mask);
  // Hollow eyes & quiet mouth
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.06), mInk);
  eyeL.position.set(-0.11, 0.04, 0.23);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.06), mInk);
  eyeR.position.set(0.11, 0.04, 0.23);
  head.add(eyeL, eyeR);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.032, 0.05), mInk);
  mouth.position.set(0, -0.14, 0.23);
  head.add(mouth);
  // Asymmetric porcelain cracks
  const crack1 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.22, 0.04), mInk);
  crack1.position.set(-0.11, 0.21, 0.22);
  crack1.rotation.z = 0.16;
  const crack2 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.20, 0.04), mInk);
  crack2.position.set(0.11, -0.11, 0.22);
  crack2.rotation.z = -0.20;
  head.add(crack1, crack2);
  // Crooked wire antennae
  for (const s of [-1, 1]) {
    const ant = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.34, 0.022), mMask);
    ant.position.set(s * 0.13, 0.44, 0);
    ant.rotation.z = -s * 0.26;
    head.add(ant);
  }

  // Two pale hovering hands
  const hands = [];
  for (const s of [-1, 1]) {
    const h = new THREE.Group();
    h.position.set(s * 0.68, 1.48, 0.26);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.07), mMask);
    const hole = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.08), mInk);
    h.add(palm, hole);
    body.add(h);
    hands.push(h);
  }

  // Three orbiting pale geometric hex-runes
  const runes = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mRune);
    body.add(r);
    runes.push(r);
  }

  g.userData = { w27: 'figure', body, head, eyeL, eyeR, hands, runes };
  return g;
}

// ================= host (Sim) =================
export function installWishBatch27(Sim) {
  const S = Sim.prototype;
  const o = {
    startRun: S.startRun,
    loadFloor: S.loadFloor,
    loadTransit: S.loadTransit,
    loadBossRoom: S.loadBossRoom,
    nearestTarget: S.nearestTarget,
    hurtPlayer: S.hurtPlayer,
    handle: S.handle,
    step: S.step,
  };

  function clearGrayRoomState(sim, resetGift = false) {
    if (!sim || !sim.players) return;
    for (const p of sim.players.values()) {
      p.inGrayRoom = false;
      if (resetGift) p.grayGiftFloor = null;
    }
  }

  Object.defineProperties(S, Object.getOwnPropertyDescriptors({
    startRun() {
      clearGrayRoomState(this, true);
      return o.startRun.call(this);
    },

    loadFloor() {
      clearGrayRoomState(this, true);
      return o.loadFloor.call(this);
    },

    loadTransit() {
      clearGrayRoomState(this, false);
      return o.loadTransit.call(this);
    },

    loadBossRoom() {
      clearGrayRoomState(this, false);
      return o.loadBossRoom.call(this);
    },

    nearestTarget(e, alive) {
      const filtered = Array.isArray(alive) ? alive.filter((p) => !isInGrayRoom(this, p)) : alive;
      return o.nearestTarget.call(this, e, filtered);
    },

    hurtPlayer(p, dmg, fx, fz) {
      if (isInGrayRoom(this, p)) return;
      return o.hurtPlayer.call(this, p, dmg, fx, fz);
    },

    handle(from, msg) {
      if (msg && msg.t === 'w27') {
        const p = this.ensurePlayer(from);
        if (!p) return;
        if (msg.s === 'room') {
          p.inGrayRoom = !!(msg.on && !p.dead && on(this, 'graydoor'));
          return;
        }
        if (msg.s === 'gift') {
          if (!p.dead && on(this, 'graydoor') && p.grayGiftFloor !== this.floor) {
            p.grayGiftFloor = this.floor;
            p.hp = Math.max(p.hp, p.maxHp || 100);
            p.drainAcc = 0;
            this.ev({ k: 'w27', s: 'healed', id: p.id });
          }
          return;
        }
        return;
      }
      if (msg && (msg.t === 'sunburn' || msg.t === 'fall')) {
        const p = this.players.get(from);
        if (isInGrayRoom(this, p)) return;
      }
      return o.handle.call(this, from, msg);
    },

    step(dt) {
      const preHp = new Map();
      if (this.players) {
        for (const p of this.players.values()) {
          if (p.dead) { p.inGrayRoom = false; continue; }
          if (isInGrayRoom(this, p)) {
            preHp.set(p.id, p.hp);
            p.drainAcc = 0;
          }
        }
      }
      o.step.call(this, dt);
      if (preHp.size && this.players) {
        for (const [id, hp0] of preHp) {
          const p = this.players.get(id);
          if (p && !p.dead && isInGrayRoom(this, p)) {
            if (p.hp < hp0) p.hp = hp0;
            p.drainAcc = 0;
          }
        }
      }
    },
  }));
}

// ================= client =================
export function installWishBatch27Client(Game, UI) {
  const P = Game.prototype;
  const o = {
    resetFeatureRun: P.resetFeatureRun,
    onFloor: P.onFloor,
    onNetMsg: P.onNetMsg,
    onFeatureEvent: P.onFeatureEvent,
    inSafeZone: P.inSafeZone,
    interact: P.interact,
    updateLocal: P.updateLocal,
    safeCamera: P.safeCamera,
    updateCamera: P.updateCamera,
    fire: P.fire,
    dmgMul: P.dmgMul,
    moveOpts: P.moveOpts,
    update: P.update,
  };

  const unparent = (m) => { if (m && m.parent) m.parent.remove(m); };
  const tone = (g, a) => { if (g.sound && g.sound.tone) g.sound.tone(a); };
  const noise = (g, a) => { if (g.sound && g.sound.noise) g.sound.noise(a); };

  function playRuneVoice(g, stepIdx) {
    // Eerie procedural low-pitched rune syllables
    const base = [148, 176, 132][stepIdx % 3];
    const seq = [base, base * 1.18, base * 0.84, base * 1.06];
    seq.forEach((f, i) => {
      tone(g, { type: i % 2 ? 'triangle' : 'square', f0: f, f1: f * 0.94, dur: 0.08, vol: 0.075, delay: i * 0.085 });
    });
  }

  function playVanishSweep(g) {
    // Haunting descending shimmer-sweep as the figure dissolves into static
    tone(g, { type: 'sine', f0: 980, f1: 110, dur: 0.55, vol: 0.14 });
    tone(g, { type: 'triangle', f0: 660, f1: 72, dur: 0.62, vol: 0.12, delay: 0.05 });
    tone(g, { type: 'square', f0: 420, f1: 58, dur: 0.35, vol: 0.06, delay: 0.12 });
    noise(g, { dur: 0.45, vol: 0.18, f0: 2600, f1: 240, type: 'bandpass', q: 2.2 });
  }

  function clearRoomMeshes(g) {
    if (g.w27Chamber) { unparent(g.w27Chamber); g.w27Chamber = null; }
    if (g.w27Figure) { unparent(g.w27Figure); g.w27Figure = null; }
  }

  function resetGrayState(g, clearBless = false) {
    clearRoomMeshes(g);
    if (g.w27Door && g.w27Door.mesh) unparent(g.w27Door.mesh);
    g.w27Door = null;
    if (g.w27InRoom && g.viewmodel) g.viewmodel.visible = true;
    g.w27InRoom = false;
    g.w27Return = null;
    g.w27TalkStep = -1;
    g.w27TalkT = 0;
    g.w27FigVanished = false;
    g.w27GiftGiven = false;
    g.w27Flash = 0;
    g.w27MoteT = 0;
    g.w27HumT = 0;
    g.w27StepT = 0;
    g.w27BobT = 0;
    if (g.w27RoomSent) {
      g.w27RoomSent = false;
      if (g.toHost && g.world) g.toHost({ t: 'w27', s: 'room', on: 0 }, true);
    }
    if (clearBless) g.w27BlessT = 0;
  }

  Object.defineProperties(P, Object.getOwnPropertyDescriptors({
    resetFeatureRun() {
      o.resetFeatureRun.call(this);
      resetGrayState(this, true);
    },

    onFloor(msg) {
      resetGrayState(this, false);
      o.onFloor.call(this, msg);
    },

    onNetMsg(from, msg) {
      if (msg && msg.t === 'w27') {
        if (this.sim) this.sim.handle(from, msg);
        return;
      }
      return o.onNetMsg.call(this, from, msg);
    },

    onFeatureEvent(m) {
      if (m && m.k === 'w27') {
        if (m.s === 'healed' && m.id === this.myId) {
          this.hp = Math.max(this.hp || 0, this.maxHp || 100);
        }
        return true;
      }
      return o.onFeatureEvent.call(this, m);
    },

    inSafeZone() {
      if (this.w27InRoom) return true;
      return o.inSafeZone.call(this);
    },

    fire(ws) {
      if (this.w27InRoom) return;
      return o.fire.call(this, ws);
    },

    dmgMul() {
      return o.dmgMul.call(this) * ((this.w27BlessT || 0) > 0 && on(this, 'graydoor') ? W27.reward.dmgMul : 1);
    },

    moveOpts() {
      const opts = o.moveOpts.call(this);
      if ((this.w27BlessT || 0) > 0 && on(this, 'graydoor')) {
        opts.speedMul = (opts.speedMul || 1) * W27.reward.speedMul;
      }
      return opts;
    },

    safeCamera(ax, ay, az, tx, ty, tz, pad = 0.3) {
      if (this.w27InRoom && this.camera) {
        this.camera.position.set(tx, ty, tz);
        return this.camera.position;
      }
      return o.safeCamera.call(this, ax, ay, az, tx, ty, tz, pad);
    },

    enterGrayRoom() {
      const D = this.w27Door;
      if (!D || !D.at || D.consumed || this.w27InRoom || !this.mover) return false;
      if (this.riding && this.dismount) this.dismount();
      if (this.inTank) this.inTank = false;

      const at = D.at;
      this.w27Return = {
        x: at.x + at.nx * 1.35,
        y: at.y + 0.05,
        z: at.z + at.nz * 1.35,
        yaw: Math.atan2(at.nx, at.nz),
        pitch: 0,
      };

      clearRoomMeshes(this);
      if (this.entityRoot) {
        this.w27Chamber = makeHollowChamber();
        this.entityRoot.add(this.w27Chamber);
        this.w27Figure = makeHollowFigure();
        const O = W27.room.origin;
        this.w27Figure.position.set(O.x, O.y, O.z + W27.room.figureZ);
        this.entityRoot.add(this.w27Figure);
      }

      const O = W27.room.origin;
      this.w27InRoom = true;
      this.w27TalkStep = -1;
      this.w27TalkT = 0;
      this.w27FigVanished = false;
      this.w27GiftGiven = false;
      this.w27Flash = W27.encounter.flashDur;
      this.w27StepT = 0;
      this.w27BobT = 0;

      this.mover.teleport(O.x, O.y, O.z + W27.room.spawnZ);
      this.mover.onGround = true;
      this.yaw = 0;
      this.pitch = 0;

      this.w27RoomSent = true;
      if (this.toHost) this.toHost({ t: 'w27', s: 'room', on: 1 }, true);

      tone(this, { type: 'sine', f0: 210, f1: 315, dur: 0.32, vol: 0.13 });
      tone(this, { type: 'triangle', f0: 420, f1: 280, dur: 0.45, vol: 0.09, delay: 0.12 });
      if (this.stats) this.stats.add('grayDoors');
      return true;
    },

    vanishHollowFigure() {
      if (this.w27FigVanished) return;
      this.w27FigVanished = true;
      this.w27TalkStep = -1;
      this.w27TalkT = 0;
      this.w27Flash = W27.encounter.vanishDur;
      playVanishSweep(this);

      if (this.w27Figure) {
        const p = this.w27Figure.position;
        if (this.particles) {
          this.particles.burst(p.x, p.y + 1.4, p.z, 36, [0.92, 0.92, 0.96], 3.2, 0.09, 0.85, -0.2);
          this.particles.burst(p.x, p.y + 1.8, p.z, 18, [0.25, 0.25, 0.28], 2.2, 0.07, 0.7, -0.1);
        }
        unparent(this.w27Figure);
        this.w27Figure = null;
      }

      if (!this.w27GiftGiven) {
        this.w27GiftGiven = true;
        this.w27BlessT = W27.reward.blessSec;
        if (this.addHoney) this.addHoney(W27.reward.honey, 'graydoor');
        if (this.addStyle) this.addStyle(W27.reward.style, 'HOLLOW ENCOUNTER');
        if (this.toHost) this.toHost({ t: 'w27', s: 'gift' }, true);
        if (this.hp != null && this.maxHp != null) this.hp = Math.max(this.hp, this.maxHp);

        let hatMsg = '';
        if (this.meta) {
          const fresh = awardHollowMask(this.meta);
          this.hat = 'hollow';
          if (this.saveMeta) this.saveMeta();
          if (fresh) hatMsg = ' + HOLLOW MASK UNLOCKED!';
        }
        if (this.ui) {
          this.ui.toast(`HOLLOW BLESSING: FULL HP, +${W27.reward.honey} HONEY, +15% SPD/DMG${hatMsg}`);
        }
      }
    },

    exitGrayRoom() {
      if (!this.w27InRoom) return false;
      this.w27InRoom = false;
      clearRoomMeshes(this);
      if (this.viewmodel) this.viewmodel.visible = true;

      const ret = this.w27Return;
      this.w27Return = null;
      if (ret && this.mover) {
        this.mover.teleport(ret.x, ret.y, ret.z);
        this.yaw = ret.yaw;
        this.pitch = 0;
      }

      // The Gray Door vanishes without a trace once you step back out
      const D = this.w27Door;
      if (D && !D.consumed) {
        D.consumed = true;
        if (D.at && this.particles) {
          this.particles.burst(D.at.x, D.at.y + 1.4, D.at.z, 26, [0.85, 0.85, 0.9], 2.5, 0.08, 0.75, -0.15);
        }
        if (D.mesh) { unparent(D.mesh); D.mesh = null; }
      }

      this.w27Flash = W27.encounter.flashDur * 0.75;
      if (this.w27RoomSent) {
        this.w27RoomSent = false;
        if (this.toHost) this.toHost({ t: 'w27', s: 'room', on: 0 }, true);
      }

      tone(this, { type: 'sine', f0: 280, f1: 140, dur: 0.28, vol: 0.10 });
      if (this.ui) this.ui.toast('THE GRAY DOOR VANISHED BEHIND YOU.');

      const bd = this.buddy;
      if (bd && bd.enabled) {
        bd.say = HOLLOW_BUZZBY_LINES[Math.floor(Math.random() * HOLLOW_BUZZBY_LINES.length)];
        bd.sayT = 4.2; bd.sayPri = 3; bd.lastSay = this.time || 0; bd.mood = 1;
      }
      return true;
    },

    nearHollowFigure() {
      if (!this.w27InRoom || this.w27FigVanished || !this.mover || !this.mover.pos) return false;
      const O = W27.room.origin, p = this.mover.pos;
      return Math.hypot(p.x - O.x, p.z - (O.z + W27.room.figureZ)) <= W27.room.talkDist;
    },

    nearHollowExit() {
      if (!this.w27InRoom || !this.mover || !this.mover.pos) return false;
      const O = W27.room.origin, p = this.mover.pos;
      return Math.hypot(p.x - O.x, p.z - (O.z + W27.room.exitZ)) <= W27.room.exitDist;
    },

    interact() {
      if (this.w27InRoom) {
        if (this.nearHollowExit()) { this.exitGrayRoom(); return; }
        if (!this.w27FigVanished) {
          if (this.w27TalkStep >= 0) {
            // Advance cryptic transmission line
            this.w27TalkStep++;
            this.w27TalkT = W27.encounter.beatSec;
            if (this.w27TalkStep >= HOLLOW_LINES.length) this.vanishHollowFigure();
            else playRuneVoice(this, this.w27TalkStep);
            return;
          }
          if (this.nearHollowFigure()) {
            this.w27TalkStep = 0;
            this.w27TalkT = W27.encounter.beatSec;
            playRuneVoice(this, 0);
            return;
          }
        } else {
          // After the figure vanishes, pressing E anywhere also lets you step back out
          this.exitGrayRoom();
          return;
        }
        return;
      }
      if (canOpenGrayDoor(this)) {
        this.enterGrayRoom();
        return;
      }
      return o.interact.call(this);
    },

    updateLocal(dt) {
      if (!this.w27InRoom) return o.updateLocal.call(this, dt);
      const m = this.mover;
      if (!m || !m.pos) return;
      const input = this.locked && this.inputState
        ? this.inputState()
        : { fwd: 0, side: 0, yaw: this.yaw || 0, pitch: this.pitch || 0 };
      const sin = Math.sin(this.yaw || 0), cos = Math.cos(this.yaw || 0);
      const fx = -sin, fz = -cos, rx = cos, rz = -sin;
      let mx = fx * (input.fwd || 0) + rx * (input.side || 0);
      let mz = fz * (input.fwd || 0) + rz * (input.side || 0);
      const len = Math.hypot(mx, mz);
      if (len > 1) { mx /= len; mz /= len; }

      const sp = W27.room.walkSpeed;
      m.prev.x = m.pos.x; m.prev.y = m.pos.y; m.prev.z = m.pos.z;
      m.vel.x = mx * sp; m.vel.y = 0; m.vel.z = mz * sp;
      const clamped = clampHollowPos(m.pos.x + m.vel.x * dt, m.pos.z + m.vel.z * dt, !this.w27FigVanished);
      m.pos.x = clamped.x;
      m.pos.y = W27.room.origin.y;
      m.pos.z = clamped.z;
      m.onGround = true;
      m.eye = MV.standEye;
      m.prevEye = MV.standEye;
      if (m.events) m.events.length = 0;

      if (len > 0.15) {
        this.w27BobT = (this.w27BobT || 0) + dt * 8.5;
        this.w27StepT = (this.w27StepT || 0) - dt;
        if (this.w27StepT <= 0) {
          this.w27StepT = 0.42;
          if (this.sound && this.sound.play) this.sound.play('step');
        }
      }

      // Stepping right up against the glowing Return Door exits smoothly
      if (m.pos.z >= W27.room.origin.z + W27.room.halfD - 0.15 && Math.abs(m.pos.x - W27.room.origin.x) < 0.95) {
        this.exitGrayRoom();
      }
    },

    updateCamera(dt) {
      if (!this.w27InRoom) return o.updateCamera.call(this, dt);
      const m = this.mover;
      if (!m || !this.camera) return;
      this.camLive = true;
      const moving = Math.hypot(m.vel.x || 0, m.vel.z || 0) > 0.3;
      const bob = moving ? Math.sin(this.w27BobT || 0) * 0.045 : 0;
      const ex = m.pos.x, ey = m.pos.y + MV.standEye + bob, ez = m.pos.z;
      this.camera.position.set(ex, ey, ez);
      this.camera.rotation.set(this.pitch || 0, this.yaw || 0, 0);
      const fov = (this.settings && this.settings.fov) || 90;
      const vfov = 2 * Math.atan(Math.tan((fov * Math.PI) / 360) * 0.75) * (180 / Math.PI);
      this.camera.fov = vfov;
      this.camera.updateProjectionMatrix();
      if (this.sound) this.sound.listener = { x: ex, y: ey, z: ez, yaw: this.yaw || 0 };
      if (this.viewmodel) this.viewmodel.visible = false;
      if (this.viewHorse) this.viewHorse.visible = false;
    },

    stepGrayDoor(dt) {
      const map = this.world && this.world.map;
      const want = !!(map && this.entityRoot && this.world.stage === 'hive' && !map.city && on(this, 'graydoor'));
      if (!want) {
        if (this.w27InRoom) this.exitGrayRoom();
        if (this.w27Door && this.w27Door.mesh) { unparent(this.w27Door.mesh); }
        this.w27Door = null;
        return;
      }

      if (!this.w27Door || this.w27Door.map !== map) {
        if (this.w27Door && this.w27Door.mesh) unparent(this.w27Door.mesh);
        const at = pickGrayDoor(map);
        let mesh = null;
        if (at) {
          mesh = makeGrayDoor();
          mesh.position.set(at.x, at.y, at.z);
          mesh.rotation.y = at.rotY;
          this.entityRoot.add(mesh);
        }
        this.w27Door = { map, at, mesh, consumed: false };
      }

      if ((this.w27Flash || 0) > 0) this.w27Flash = Math.max(0, this.w27Flash - dt);
      if ((this.w27BlessT || 0) > 0) this.w27BlessT = Math.max(0, this.w27BlessT - dt);

      const D = this.w27Door, me = this.mover && this.mover.pos, t = this.time || 0;

      // Ambient static motes & eerie hum around the Gray Door on the dungeon floor
      if (!this.w27InRoom && D && D.at && !D.consumed && me && !this.dead) {
        const d = Math.hypot(me.x - D.at.x, me.z - D.at.z);
        if (d < W27.door.moteDist) {
          this.w27MoteT = (this.w27MoteT || 0) - dt;
          if (this.w27MoteT <= 0 && this.particles) {
            this.w27MoteT = W27.door.moteEvery;
            const ox = (Math.random() - 0.5) * 1.1;
            const oy = 0.2 + Math.random() * (W27.door.h - 0.3);
            this.particles.emit(D.at.x + ox * 0.5 + D.at.nx * 0.25, D.at.y + oy, D.at.z + ox * 0.5 + D.at.nz * 0.25, 0, 0.38, 0, 0.88, 0.88, 0.92, 0.05, 0.9, -0.05);
          }
          if (d < 4.5) {
            this.w27HumT = (this.w27HumT || 0) - dt;
            if (this.w27HumT <= 0) {
              this.w27HumT = W27.door.humEvery;
              tone(this, { type: 'sine', f0: 92, f1: 88, dur: 0.55, vol: 0.035 });
            }
          }
        }
      }

      // Inside the Hollow Chamber: animate figure & advance cryptic transmission
      if (this.w27InRoom) {
        if (this.dead) { this.exitGrayRoom(); return; }
        if (this.w27Figure && !this.w27FigVanished) {
          const u = this.w27Figure.userData;
          const O = W27.room.origin;
          const fp = this.w27Figure.position;
          fp.y = O.y + Math.sin(t * 1.8) * 0.08;
          if (me) {
            this.w27Figure.rotation.y = Math.atan2(me.x - fp.x, me.z - fp.z);
          }
          if (u.hands) {
            u.hands.forEach((h, idx) => {
              h.position.y = 1.48 + Math.sin(t * 2.4 + idx * Math.PI) * 0.08;
            });
          }
          if (u.runes) {
            u.runes.forEach((r, idx) => {
              const a = t * 1.35 + (idx / 3) * Math.PI * 2;
              r.position.set(Math.cos(a) * 0.88, 2.15 + Math.sin(t * 2.1 + idx) * 0.14, Math.sin(a) * 0.88);
              r.rotation.y = a * 2;
              r.rotation.x = t * 1.5;
            });
          }
          // Subtle pale static particles around figure
          this.w27MoteT = (this.w27MoteT || 0) - dt;
          if (this.w27MoteT <= 0 && this.particles) {
            this.w27MoteT = 0.28;
            this.particles.emit(fp.x + (Math.random() - 0.5) * 0.9, fp.y + 0.6 + Math.random() * 1.8, fp.z + (Math.random() - 0.5) * 0.9, 0, 0.35, 0, 0.92, 0.92, 0.96, 0.045, 0.9, -0.05);
          }
        }

        if (this.w27TalkStep >= 0 && !this.w27FigVanished) {
          this.w27TalkT -= dt;
          if (this.w27TalkT <= 0) {
            this.w27TalkStep++;
            this.w27TalkT = W27.encounter.beatSec;
            if (this.w27TalkStep >= HOLLOW_LINES.length) this.vanishHollowFigure();
            else playRuneVoice(this, this.w27TalkStep);
          }
        }
      }
    },

    update(dt) {
      o.update.call(this, dt);
      if (this.mode === 'play' && this.world) this.stepGrayDoor(dt);
    },
  }));

  // HUD prompts, monochrome room frame, cryptic dialogue box, and Hollow Blessing badge
  if (UI) {
    const draw = UI.prototype.draw;
    UI.prototype.draw = function (dt) {
      draw.call(this, dt);
      const g = this.g;
      if (!g || g.mode !== 'play' || !g.world || this.screen || !this.ctx) return;
      if (g.dead || (g.casino && g.casino.open) || !on(g, 'graydoor')) return;
      const ctx = this.ctx, Wd = this.W, Hd = this.H, cx = Math.floor(Wd / 2), cy = Math.floor(Hd / 2);

      // Brief monochrome flash on enter/vanish/exit
      if ((g.w27Flash || 0) > 0) {
        const a = Math.min(0.82, (g.w27Flash / W27.encounter.flashDur) * 0.82);
        ctx.fillStyle = `rgba(244,244,250,${a.toFixed(2)})`;
        ctx.fillRect(0, 0, Wd, Hd);
      }

      if (g.w27InRoom) {
        // Stark monochrome room frame & header
        ctx.strokeStyle = 'rgba(232,232,240,0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(2, 2, Wd - 4, Hd - 4);
        drawSmall(ctx, 'THE HOLLOW ROOM', cx, 10, '#d8d8e4', 'center');

        if (g.w27TalkStep >= 0 && g.w27TalkStep < HOLLOW_LINES.length) {
          const line = HOLLOW_LINES[g.w27TalkStep];
          const bw = Math.min(310, Wd - 20), bx = Math.round(cx - bw / 2), by = Hd - 54;
          ctx.fillStyle = 'rgba(6,6,9,0.92)';
          ctx.fillRect(bx, by, bw, 32);
          ctx.strokeStyle = '#e8e8f0';
          ctx.lineWidth = 1;
          ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, 31);
          drawSmall(ctx, 'THE UNWRITTEN DRONE', bx + 8, by + 5, '#9a9aa8', 'left');
          drawText(ctx, line, cx, by + 16, '#f6f6fc', 1, 'center');
          drawSmall(ctx, '[E] CONTINUE', bx + bw - 8, by + 5, '#b8b8c8', 'right');
        } else if (g.nearHollowExit && g.nearHollowExit()) {
          drawText(ctx, '[E] RETURN TO THE HIVE', cx, cy + 40, '#f0f0f8', 1, 'center');
        } else if (!g.w27FigVanished && g.nearHollowFigure && g.nearHollowFigure()) {
          drawText(ctx, '[E] LISTEN TO THE FIGURE', cx, cy + 40, '#f0f0f8', 1, 'center');
        } else if (g.w27FigVanished) {
          drawSmall(ctx, 'THE FIGURE IS GONE. [E] OR WALK TO THE LIGHT TO LEAVE', cx, Hd - 28, '#c8c8d4', 'center');
        }
        return;
      }

      if (canOpenGrayDoor(g)) {
        drawText(ctx, '[E] OPEN THE GRAY DOOR', cx, cy + 42, '#e6e6f0', 1, 'center');
      }

      if ((g.w27BlessT || 0) > 0) {
        drawSmall(ctx, `HOLLOW BLESSING ${Math.ceil(g.w27BlessT)}S (+15% SPD/DMG)`, cx, Hd - 74, '#e4e4f2', 'center');
      }
    };
  }
}
