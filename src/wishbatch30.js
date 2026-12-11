// WISHES, BATCH 30 (from the Petition Bee board, 2026-12-11):
//   lincolnhatfield1  A POTATO WITH A FEDORA: a dapper, hard-boiled noir russet potato wearing a
//                     classic charcoal fedora with a crimson band and golden feather. Meet him on
//                     his crate in the Honey Lounge and press E to tip hats: he drops a noir spud
//                     one-liner, heals +15 HP, grants the DAPPER SPUD boost (+12% damage, +10%
//                     speed for 45s), unlocks & equips the FEDORA POTATO cosmetic hat, and hops
//                     off his crate to follow you through the floor (and boss room!) as your Noir
//                     Spud Partner, firing Hot Taters at nearby enemies.
import * as THREE from 'three';
import { ENEMIES, ENEMY_TYPES } from './data.js';
import { T, W, FLOOR, propUnder, raycastLevel } from './mapgen.js';
import { retroMaterial } from './retro.js';
import { drawText, drawSmall } from './font.js';
import { WISH_FEATURES } from './wishbatch1.js';

const r2 = (v) => Math.round(v * 100) / 100;
const on = (x, id) => (x && x.wishOn ? x.wishOn(id) : true);

function rng(seed) {
  let s = (seed ^ 0x50544154) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const W30 = {
  near: 2.7,
  buffSec: 45,
  dmgMul: 1.12,
  speedMul: 1.10,
  heal: 15,
  style: 40,
  tipDur: 0.9,
  partner: {
    followDist: 1.45,
    sideOffset: 1.05,
    hoverY: 0.72,
    bobAmp: 0.08,
    lerp: 6.5,
    range: 17,
    fireCd: 2.6,
    taterSpeed: 28,
    taterGravity: 4.5,
    taterLife: 1.4,
    baseDmg: 24,
    perFloor: 0.14,
    hitStyle: 8,
  },
};

export const WISH30_FEATURES = [
  { id: 'fedorapotato', name: 'A POTATO WITH A FEDORA', by: 'LINCOLNHATFIELD1' },
];
for (const f of WISH30_FEATURES) if (!WISH_FEATURES.some((x) => x.id === f.id)) WISH_FEATURES.push(f);

export const POTATO_LINES = [
  "M'BEE. THE HIVE WAS QUIET. TOO QUIET.",
  'JUST A HUMBLE SPUD IN A TOUGH TOWN.',
  'THEY CALLED ME HALF-BAKED. THEY WERE WRONG.',
  'KEEP YOUR EYES PEELED, KID. I HAVE TWELVE OF THEM.',
  'A POTATO? ...A POTATO WITH A FEDORA?!',
  "NO MASH. NO MERCY. LET'S ROLL, PARTNER.",
  "YOU BRING THE HONEY. I'LL BRING THE STARCH.",
  'CASE CLOSED. PASS THE SOUR CREAM.',
];

// ================= pure helpers (unit tested) =================
export function unlockFedoraPotatoHat(meta) {
  if (!meta || typeof meta !== 'object') return false;
  if (!Array.isArray(meta.hats)) meta.hats = [];
  const fresh = !meta.hats.includes('fedorapotato');
  if (fresh) meta.hats.push('fedorapotato');
  meta.hat = 'fedorapotato';
  return fresh;
}

export function taterShotDamage(floor = 1, dmgMul = 1) {
  const fl = Math.max(1, Number(floor) || 1);
  const mul = Math.max(0.1, Number(dmgMul) || 1);
  return Math.round(W30.partner.baseDmg * (1 + (fl - 1) * W30.partner.perFloor) * mul);
}

export function fedoraTipAngle(tipT = 0, dur = W30.tipDur) {
  const t = Number(tipT) || 0;
  const d = Math.max(0.05, Number(dur) || W30.tipDur);
  if (t <= 0) return 0;
  const p = Math.max(0, Math.min(1, t / d));
  return Math.sin(p * Math.PI);
}

export function partnerTargetPos(playerPos, yaw = 0, time = 0) {
  const px = (playerPos && Number(playerPos.x)) || 0;
  const py = (playerPos && Number(playerPos.y)) || 0;
  const pz = (playerPos && Number(playerPos.z)) || 0;
  const y = Number(yaw) || 0;
  const t = Number(time) || 0;
  // Forward in Cryptslop is (-sin(yaw), -cos(yaw)); right is (cos(yaw), -sin(yaw))
  const fx = -Math.sin(y), fz = -Math.cos(y);
  const rx = Math.cos(y), rz = -Math.sin(y);
  const P = W30.partner;
  return {
    x: px - fx * P.followDist + rx * P.sideOffset,
    y: py + P.hoverY + Math.sin(t * 3.8) * P.bobAmp,
    z: pz - fz * P.followDist + rz * P.sideOffset,
  };
}

export function stepTaterShot(tater, dt) {
  const h = Math.max(0, Number(dt) || 0);
  const grav = Number.isFinite(tater.gravity) ? tater.gravity : W30.partner.taterGravity;
  const vy = tater.vy - grav * h;
  const sp = Math.hypot(tater.vx, vy, tater.vz) || 1;
  return {
    vx: tater.vx,
    vy,
    vz: tater.vz,
    dx: tater.vx / sp,
    dy: vy / sp,
    dz: tater.vz / sp,
    len: sp * h,
    nx: tater.x + tater.vx * h,
    ny: tater.y + vy * h,
    nz: tater.z + tater.vz * h,
  };
}

export function pickPotatoTarget(origin, enemies, maxRange = W30.partner.range, map = null) {
  if (!origin || !enemies) return null;
  const list = typeof enemies.values === 'function' ? enemies.values() : enemies;
  let best = null;
  let bestDist = maxRange;
  for (const e of list) {
    if (!e || e.goneT || !e.model || !e.model.position) continue;
    const typeName = ENEMY_TYPES[e.type];
    const def = ENEMIES[typeName];
    if (!def || def.npc || def.unkillable || typeName === 'fingler') continue;
    const pos = e.model.position;
    const sc = e.scale || 1;
    const ty = pos.y + (def.hit && def.hit[0] ? def.hit[0][0] * sc : 0.85 * sc);
    const dx = pos.x - origin.x;
    const dy = ty - origin.y;
    const dz = pos.z - origin.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.25 || dist >= bestDist) continue;
    if (map) {
      const wall = raycastLevel(map, origin.x, origin.y, origin.z, dx / dist, dy / dist, dz / dist, dist);
      if (wall && !wall.miss && wall.t < dist - 0.35) continue;
    }
    bestDist = dist;
    best = { e, x: pos.x, y: ty, z: pos.z, dist };
  }
  return best;
}

// ================= host (Sim) =================
export function installWishBatch30(Sim) {
  const S = Sim.prototype;
  const o = { handle: S.handle };

  Object.defineProperties(S, Object.getOwnPropertyDescriptors({
    handle(from, msg) {
      if (msg && msg.t === 'w30') {
        if (this.wishOn && !this.wishOn('fedorapotato')) return;
        const p = this.ensurePlayer(from);
        if (!p || p.dead) return;
        if (msg.s === 'tater' && Array.isArray(msg.o) && Array.isArray(msg.v)) {
          this.ev({
            k: 'w30',
            s: 'tater',
            by: from,
            o: msg.o.slice(0, 3).map((n) => r2(Number(n) || 0)),
            v: msg.v.slice(0, 3).map((n) => r2(Number(n) || 0)),
          });
          return;
        }
        if (msg.s === 'tip') {
          this.ev({
            k: 'w30',
            s: 'tip',
            by: from,
            x: r2(Number(msg.x) || p.x || 0),
            y: r2(Number(msg.y) || p.y || 0),
            z: r2(Number(msg.z) || p.z || 0),
          });
          return;
        }
        return;
      }
      return o.handle.call(this, from, msg);
    },
  }));
}

// ================= low-poly models =================
const mat = (color, emissive, extra) => retroMaterial({
  color,
  emissive: emissive || color.map((v) => v * 0.22),
  ...(extra || {}),
});

function box(g, w, h, d, m, pos, rot) {
  const x = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  x.position.set(...pos);
  if (rot) x.rotation.set(...rot);
  g.add(x);
  return x;
}

// A dapper low-poly russet potato wearing a classic noir felt fedora
export function makeFedoraPotato() {
  const g = new THREE.Group();
  const skin = mat([0.74, 0.54, 0.3], [0.16, 0.1, 0.04]);
  const skinDark = mat([0.58, 0.4, 0.2], [0.1, 0.06, 0.02]);
  const spotMat = mat([0.42, 0.28, 0.14], [0.06, 0.03, 0.01]);
  const cheekMat = mat([0.92, 0.52, 0.48], [0.28, 0.1, 0.08]);
  const shadesMat = mat([0.05, 0.05, 0.08], [0.08, 0.12, 0.18]);
  const shoeMat = mat([0.14, 0.11, 0.1], [0.03, 0.02, 0.02]);
  const felt = mat([0.16, 0.15, 0.19], [0.04, 0.04, 0.06]);
  const feltTop = mat([0.2, 0.19, 0.24], [0.05, 0.05, 0.07]);
  const bandMat = mat([0.82, 0.14, 0.18], [0.32, 0.05, 0.06]);
  const featherMat = mat([1.0, 0.82, 0.24], [0.55, 0.4, 0.08]);

  // Lumpy russet potato body (+Z is face forward)
  const body = new THREE.Group();
  const mainTuber = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), skin);
  mainTuber.scale.set(0.95, 1.18, 0.88);
  mainTuber.position.set(0, 0.36, 0);
  body.add(mainTuber);

  // Subtle organic potato bump on lower right
  const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), skinDark);
  lump.position.set(0.14, 0.24, -0.05);
  body.add(lump);

  // Dimpled potato eyes/freckles
  for (const [sx, sy, sz] of [
    [-0.17, 0.46, 0.14], [0.16, 0.3, 0.16], [-0.14, 0.22, -0.16],
    [0.18, 0.48, -0.1], [0.04, 0.2, 0.21],
  ]) {
    box(body, 0.045, 0.035, 0.035, spotMat, [sx, sy, sz]);
  }

  // Noir shades + cool smirk + rosy cheeks on +Z front
  const shades = new THREE.Group();
  box(shades, 0.11, 0.058, 0.04, shadesMat, [-0.08, 0.43, 0.23]);
  box(shades, 0.11, 0.058, 0.04, shadesMat, [0.08, 0.43, 0.23]);
  box(shades, 0.07, 0.022, 0.035, shadesMat, [0, 0.44, 0.23]);
  // Lens glint
  box(shades, 0.03, 0.015, 0.01, mat([0.9, 0.96, 1.0], [0.7, 0.8, 0.9]), [-0.1, 0.445, 0.252]);
  box(shades, 0.03, 0.015, 0.01, mat([0.9, 0.96, 1.0], [0.7, 0.8, 0.9]), [0.06, 0.445, 0.252]);
  body.add(shades);

  // Little stoic noir smirk & cheeks
  box(body, 0.09, 0.018, 0.02, spotMat, [0.01, 0.32, 0.24], [0, 0, 0.08]);
  box(body, 0.048, 0.028, 0.02, cheekMat, [-0.15, 0.36, 0.21]);
  box(body, 0.048, 0.028, 0.02, cheekMat, [0.15, 0.36, 0.21]);

  // Tiny classy noir shoes underneath
  box(body, 0.09, 0.06, 0.15, shoeMat, [-0.1, 0.03, 0.03]);
  box(body, 0.09, 0.06, 0.15, shoeMat, [0.1, 0.03, 0.03]);
  g.add(body);

  // Classic charcoal-felt Fedora perched on top (pivots smoothly when tipping)
  const fedora = new THREE.Group();
  fedora.position.set(0, 0.66, 0);
  fedora.rotation.set(0.1, 0, -0.08);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.41, 0.035, 10), felt);
  brim.scale.set(1.0, 1.0, 1.12);
  fedora.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.22, 10), feltTop);
  crown.position.set(0, 0.11, -0.01);
  fedora.add(crown);
  // Pinched fedora center crease
  box(fedora, 0.07, 0.04, 0.28, felt, [0, 0.22, -0.01]);
  // Crimson ribbon band
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.244, 0.055, 10), bandMat);
  band.position.set(0, 0.045, -0.01);
  fedora.add(band);
  // Gold feather tucked into the hatband
  box(fedora, 0.038, 0.15, 0.02, featherMat, [0.21, 0.13, 0.04], [0.15, 0.1, -0.45]);
  g.add(fedora);

  g.userData = {
    w30Potato: true,
    body,
    fedora,
    shades,
    baseFedoraY: 0.66,
    baseFedoraRotX: 0.1,
    baseFedoraRotZ: -0.08,
  };
  return g;
}

// Honey Lounge wooden produce crate with the Fedora Potato perched on top
export function makePotatoCrate() {
  const g = new THREE.Group();
  const wood = mat([0.52, 0.34, 0.16], [0.11, 0.07, 0.03]);
  const darkWood = mat([0.32, 0.2, 0.1], [0.06, 0.04, 0.02]);
  const brass = mat([0.96, 0.78, 0.26], [0.42, 0.3, 0.06]);

  // Crate core + slatted rails + corner posts
  box(g, 0.74, 0.62, 0.74, darkWood, [0, 0.31, 0]);
  for (const sy of [0.12, 0.32, 0.52]) {
    box(g, 0.8, 0.11, 0.05, wood, [0, sy, 0.37]);
    box(g, 0.8, 0.11, 0.05, wood, [0, sy, -0.37]);
    box(g, 0.05, 0.11, 0.8, wood, [0.37, sy, 0]);
    box(g, 0.05, 0.11, 0.8, wood, [-0.37, sy, 0]);
  }
  box(g, 0.82, 0.06, 0.82, wood, [0, 0.64, 0]);
  // Brass nameplate on the front
  box(g, 0.38, 0.12, 0.03, brass, [0, 0.32, 0.405]);

  // Fedora Potato sitting proudly on the crate
  const potato = makeFedoraPotato();
  potato.scale.setScalar(1.35);
  potato.position.set(0, 0.67, 0);
  g.add(potato);

  g.userData = { w30Crate: true, potato };
  return g;
}

// Spinning miniature golden-baked Hot Tater projectile
export function makeHotTater() {
  const g = new THREE.Group();
  const skin = mat([0.86, 0.62, 0.26], [0.46, 0.28, 0.06]);
  const butter = mat([1.0, 0.92, 0.45], [0.85, 0.72, 0.2]);
  const spud = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), skin);
  spud.scale.set(1.25, 0.92, 0.95);
  g.add(spud);
  box(g, 0.09, 0.06, 0.09, butter, [0, 0.11, 0], [0.2, 0.4, 0.1]);
  g.userData = { w30Tater: true };
  return g;
}

function applyFedoraTip(potato, tipT) {
  if (!potato || !potato.userData || !potato.userData.fedora) return;
  const u = potato.userData;
  const a = fedoraTipAngle(tipT);
  u.fedora.position.y = u.baseFedoraY + a * 0.16;
  u.fedora.position.z = a * 0.08;
  u.fedora.rotation.x = u.baseFedoraRotX + a * 0.58;
  u.fedora.rotation.z = u.baseFedoraRotZ - a * 0.28;
}

// Lounge placement avoiding spawn, existing props, and other wish stands
function findLoungeSpot(map, salt, avoid = []) {
  if (!map || !map.rooms || !map.rooms[0]) return null;
  const r = map.rooms[0], R = rng((map.seed >>> 0) ^ salt);
  const cands = [];
  for (let j = r.y + 1; j < r.y + r.h - 1; j++) {
    for (let i = r.x + 1; i < r.x + r.w - 1; i++) {
      const k = j * W + i;
      if (map.type[k] !== FLOOR || map.roomOf[k] !== 0) continue;
      const x = (i + 0.5) * T, z = (j + 0.5) * T;
      if (Math.hypot(x - map.spawn.x, z - map.spawn.z) < 3.4) continue;
      if (propUnder(map, x, z, 2.2) >= 0) continue;
      if (avoid.some((p) => p && Math.hypot(p.x - x, p.z - z) < 2.8)) continue;
      cands.push({ x, y: map.fh[k] || 0, z });
    }
  }
  if (!cands.length) return { x: map.spawn.x - 3.2, y: map.spawn.y || 0, z: map.spawn.z + 2.6 };
  return cands[Math.floor(R() * cands.length)];
}

// ================= client =================
export function installWishBatch30Client(Game, UI) {
  const P = Game.prototype;
  const o = {
    resetFeatureRun: P.resetFeatureRun,
    onFloor: P.onFloor,
    dmgMul: P.dmgMul,
    moveOpts: P.moveOpts,
    interact: P.interact,
    update: P.update,
    onFeatureEvent: P.onFeatureEvent,
  };
  const tone = (g, a) => { if (g.sound && g.sound.tone) g.sound.tone(a); };

  function playNoirTipSound(g) {
    // Smooth retro noir bass walk + snappy fedora tip chime
    tone(g, { type: 'triangle', f0: 146, f1: 110, dur: 0.16, vol: 0.065 });
    tone(g, { type: 'sine', f0: 440, f1: 660, dur: 0.12, vol: 0.055, delay: 0.06 });
    tone(g, { type: 'triangle', f0: 660, f1: 880, dur: 0.14, vol: 0.05, delay: 0.14 });
  }

  Object.defineProperties(P, Object.getOwnPropertyDescriptors({
    resetFeatureRun() {
      o.resetFeatureRun.call(this);
      this.w30DapperT = 0;
      this.w30TipT = 0;
      this.w30ShotCd = 0;
      this.w30LineIdx = 0;
      this.w30GreetedFloor = false;
      this.w30Recruited = false;
      this.w30BuzzbyMap = null;
      this.clearW30Props(true);
    },

    clearW30Props(clearPartner = true) {
      if (this.entityRoot) {
        if (this.w30Crate && this.w30Crate.mesh) this.entityRoot.remove(this.w30Crate.mesh);
        if (clearPartner && this.w30Partner && this.w30Partner.mesh) this.entityRoot.remove(this.w30Partner.mesh);
        for (const t of this.w30Taters || []) if (t.mesh) this.entityRoot.remove(t.mesh);
      }
      this.w30Crate = null;
      if (clearPartner) this.w30Partner = null;
      this.w30Taters = [];
    },

    onFloor(msg) {
      const keepPartner = !!(msg && (msg.br || msg.tr) && this.w30Recruited && on(this, 'fedorapotato'));
      o.onFloor.call(this, msg);
      this.clearW30Props(!keepPartner);
      this.w30TipT = 0;
      this.w30ShotCd = 0.8;

      if (keepPartner) {
        // Carry the recruited Noir Spud Partner smoothly into the boss room or transit city
        const mp = (this.mover && this.mover.pos) || (this.world && this.world.map && this.world.map.spawn) || { x: 0, y: 0, z: 0 };
        const tp = partnerTargetPos(mp, this.yaw || 0, this.time || 0);
        if (!this.w30Partner || !this.w30Partner.mesh) {
          const pm = makeFedoraPotato();
          pm.scale.setScalar(1.1);
          if (this.entityRoot) this.entityRoot.add(pm);
          this.w30Partner = { mesh: pm, x: tp.x, y: tp.y, z: tp.z };
        } else {
          this.w30Partner.x = tp.x;
          this.w30Partner.y = tp.y;
          this.w30Partner.z = tp.z;
          this.w30Partner.mesh.position.set(tp.x, tp.y, tp.z);
          if (this.entityRoot && this.w30Partner.mesh.parent !== this.entityRoot) this.entityRoot.add(this.w30Partner.mesh);
        }
        return;
      }

      // Fresh hive floor: reset lounge crate & recruitment
      this.w30GreetedFloor = false;
      this.w30Recruited = false;
      const map = this.world && this.world.map;
      if (!map || !this.entityRoot || !on(this, 'fedorapotato')) return;
      if (this.world.stage !== 'hive' || map.city) return;

      const avoid = [];
      for (const ref of [
        this.w23CheeseWheel, this.w23GunStand, this.w23Tank,
        this.w25BackfireStand, this.w25HexStand, this.w25FarmSign,
        this.w28Altar, this.w29BowStand,
      ]) if (ref) avoid.push(ref);
      const sp = findLoungeSpot(map, 0x53505544, avoid);
      if (!sp) return;
      const crate = makePotatoCrate();
      crate.position.set(sp.x, sp.y, sp.z);
      this.entityRoot.add(crate);
      this.w30Crate = { x: sp.x, y: sp.y, z: sp.z, mesh: crate, potato: crate.userData.potato };
    },

    dmgMul() {
      const base = o.dmgMul ? o.dmgMul.call(this) : 1;
      return base * ((this.w30DapperT || 0) > 0 && on(this, 'fedorapotato') ? W30.dmgMul : 1);
    },

    moveOpts() {
      const opts = o.moveOpts ? o.moveOpts.call(this) : {};
      if ((this.w30DapperT || 0) > 0 && on(this, 'fedorapotato')) {
        opts.speedMul = (opts.speedMul || 1) * W30.speedMul;
      }
      return opts;
    },

    tipFedoraPotato() {
      if (!on(this, 'fedorapotato') || this.dead) return false;
      const anchor = this.w30Partner || this.w30Crate;
      if (!anchor) return false;

      this.w30TipT = W30.tipDur;
      playNoirTipSound(this);
      const bx = anchor.x, by = anchor.y + 1.05, bz = anchor.z;
      if (this.particles) {
        this.particles.burst(bx, by, bz, 12, [1.0, 0.84, 0.28], 2.4, 0.075, 0.7);
        this.particles.burst(bx, by, bz, 6, [0.85, 0.22, 0.24], 1.8, 0.06, 0.55);
      }
      if (this.toHost) this.toHost({ t: 'w30', s: 'tip', x: r2(bx), y: r2(by), z: r2(bz) }, true);

      const line = POTATO_LINES[(this.w30LineIdx || 0) % POTATO_LINES.length];
      this.w30LineIdx = (this.w30LineIdx || 0) + 1;

      if (!this.w30GreetedFloor) {
        this.w30GreetedFloor = true;
        this.w30Recruited = true;
        this.w30DapperT = Math.max(this.w30DapperT || 0, W30.buffSec);

        // Detach potato from crate and turn him into your following Noir Spud Partner
        if (this.w30Crate && this.w30Crate.potato && this.w30Crate.mesh) {
          this.w30Crate.mesh.remove(this.w30Crate.potato);
          this.w30Crate.potato = null;
        }
        const pm = makeFedoraPotato();
        pm.scale.setScalar(1.1);
        pm.position.set(bx, anchor.y + 0.7, bz);
        if (this.entityRoot) this.entityRoot.add(pm);
        this.w30Partner = { mesh: pm, x: bx, y: anchor.y + 0.7, z: bz };

        // Heal + style + unlock & equip FEDORA POTATO cosmetic hat
        let healed = 0;
        if ((this.hp ?? 100) < (this.maxHp ?? 100)) {
          healed = Math.min(W30.heal, (this.maxHp ?? 100) - (this.hp ?? 100));
          if (this.toHost && healed > 0) this.toHost({ t: 'heal', a: healed }, true);
        }
        if (this.addStyle) this.addStyle(W30.style, "M'SPUD");

        let hatMsg = '';
        if (this.meta) {
          const fresh = unlockFedoraPotatoHat(this.meta);
          this.hat = 'fedorapotato';
          if (this.saveMeta) this.saveMeta();
          if (fresh) hatMsg = ' + FEDORA POTATO HAT UNLOCKED!';
        }

        if (this.ui) {
          this.ui.banner(`${line}${hatMsg}`, 3.8);
          this.ui.toast(`DAPPER SPUD (+12% DMG, +10% SPD${healed > 0 ? `, +${healed} HP` : ''}) - PARTNER RECRUITED!`);
        }

        const map = this.world && this.world.map;
        if (this.buddy && this.buddy.enabled && map && this.w30BuzzbyMap !== map) {
          this.w30BuzzbyMap = map;
          this.buddy.say = 'WAIT... IS THAT POTATO WEARING A BETTER HAT THAN ME?';
          this.buddy.sayT = 3.8;
          this.buddy.sayPri = 3;
          this.buddy.lastSay = this.time || 0;
          this.buddy.mood = 2;
        }
      } else if (this.ui) {
        this.ui.toast(`FEDORA POTATO: "${line}"`);
      }
      return true;
    },

    interact() {
      if (this.mode === 'play' && !this.dead && this.world && this.mover && !this.inTank && !this.riding && on(this, 'fedorapotato')) {
        const p = this.mover.pos;
        if (this.w30Crate && this.w30Crate.potato && Math.hypot(this.w30Crate.x - p.x, this.w30Crate.z - p.z) < W30.near) {
          this.tipFedoraPotato();
          return;
        }
      }
      return o.interact.call(this);
    },

    spawnW30Tater(origin, vel, mine = false, dmg = W30.partner.baseDmg) {
      const mesh = this.entityRoot ? makeHotTater() : null;
      if (mesh && this.entityRoot) {
        mesh.position.set(origin[0], origin[1], origin[2]);
        this.entityRoot.add(mesh);
      }
      const tater = {
        mesh,
        x: origin[0],
        y: origin[1],
        z: origin[2],
        vx: vel[0],
        vy: vel[1],
        vz: vel[2],
        gravity: W30.partner.taterGravity,
        mine: !!mine,
        dmg,
        life: W30.partner.taterLife,
      };
      (this.w30Taters = this.w30Taters || []).push(tater);
      return tater;
    },

    firePartnerTater(target) {
      if (!this.w30Partner || !target || !on(this, 'fedorapotato')) return null;
      const P = W30.partner;
      const ox = this.w30Partner.x;
      const oy = this.w30Partner.y + 0.42;
      const oz = this.w30Partner.z;
      const dx = target.x - ox;
      const dy = target.y - oy;
      const dz = target.z - oz;
      const dist = Math.hypot(dx, dy, dz) || 1;
      const flightT = dist / P.taterSpeed;
      const vx = (dx / dist) * P.taterSpeed;
      const vz = (dz / dist) * P.taterSpeed;
      const vy = (dy / flightT) + 0.5 * P.taterGravity * flightT;

      const floor = (this.world && this.world.floor) || 1;
      const dmg = taterShotDamage(floor, this.dmgMul ? this.dmgMul() : 1);
      const start = [ox, oy, oz];
      const vel = [vx, vy, vz];
      const shot = this.spawnW30Tater(start, vel, true, dmg);

      this.w30ShotCd = P.fireCd;
      this.w30TipT = Math.max(this.w30TipT || 0, 0.48);
      if (this.w30Partner.mesh) {
        this.w30Partner.mesh.rotation.y = Math.atan2(dx, dz);
      }
      tone(this, { type: 'triangle', f0: 260, f1: 120, dur: 0.11, vol: 0.045 });
      if (this.particles) {
        this.particles.burst(ox, oy, oz, 6, [1.0, 0.86, 0.38], 2.2, 0.05, 0.25);
      }
      if (this.toHost) this.toHost({ t: 'w30', s: 'tater', o: start.map(r2), v: vel.map(r2) }, true);
      return shot;
    },

    updateW30Taters(dt) {
      const list = this.w30Taters;
      if (!list || !list.length) return;
      const map = this.world && this.world.map;
      const keep = [];
      for (const t of list) {
        t.life -= dt;
        const steps = 3;
        for (let s = 0; s < steps && t.life > 0; s++) {
          const h = dt / steps;
          const st = stepTaterShot(t, h);
          t.vy = st.vy;
          const wall = map ? raycastLevel(map, t.x, t.y, t.z, st.dx, st.dy, st.dz, st.len) : { miss: true, t: st.len };
          if (t.mine && this.enemyHitAt) {
            const hit = this.enemyHitAt({ x: t.x, y: t.y, z: t.z }, { x: st.dx, y: st.dy, z: st.dz }, Math.min(st.len, wall.t) + 0.32);
            if (hit && hit.e) {
              hit.e.flash = 0.14;
              this.sendHits(new Map([[hit.e.id, t.dmg]]), 'fedorapotato');
              this.hitMarker = Math.max(this.hitMarker || 0, 0.14);
              if (this.sound && this.sound.play) this.sound.play('thunk', { x: t.x, y: t.y, z: t.z });
              if (this.addStyle) this.addStyle(W30.partner.hitStyle, 'HOT TATER');
              if (this.particles) {
                const hx = t.x + st.dx * hit.t, hy = t.y + st.dy * hit.t, hz = t.z + st.dz * hit.t;
                this.particles.burst(hx, hy, hz, 11, [0.96, 0.84, 0.48], 3.4, 0.075, 0.42);
              }
              t.life = 0;
              break;
            }
          }
          if (!wall.miss && wall.t <= st.len) {
            t.x += st.dx * wall.t;
            t.y += st.dy * wall.t;
            t.z += st.dz * wall.t;
            if (this.particles) {
              this.particles.burst(t.x, t.y, t.z, 7, [0.88, 0.72, 0.4], 2.4, 0.06, 0.3);
            }
            t.life = 0;
            break;
          }
          t.x = st.nx;
          t.y = st.ny;
          t.z = st.nz;
        }
        if (t.mesh) {
          t.mesh.position.set(t.x, t.y, t.z);
          t.mesh.rotation.x += dt * 11;
          t.mesh.rotation.y += dt * 9;
        }
        if (t.life > 0) {
          keep.push(t);
        } else if (t.mesh && this.entityRoot) {
          this.entityRoot.remove(t.mesh);
        }
      }
      this.w30Taters = keep;
    },

    update(dt) {
      o.update.call(this, dt);
      if (this.mode !== 'play' || this.paused) return;
      if ((this.w30DapperT || 0) > 0) this.w30DapperT = Math.max(0, this.w30DapperT - dt);
      if ((this.w30TipT || 0) > 0) this.w30TipT = Math.max(0, this.w30TipT - dt);
      if ((this.w30ShotCd || 0) > 0) this.w30ShotCd = Math.max(0, this.w30ShotCd - dt);

      const enabled = on(this, 'fedorapotato');
      if (this.w30Crate && this.w30Crate.mesh) {
        this.w30Crate.mesh.visible = enabled;
        if (enabled && this.w30Crate.potato) {
          const pot = this.w30Crate.potato;
          pot.position.y = 0.67 + Math.sin((this.time || 0) * 3.1) * 0.035;
          if (this.mover && this.mover.pos) {
            const p = this.mover.pos;
            const desired = Math.atan2(p.x - this.w30Crate.x, p.z - this.w30Crate.z);
            pot.rotation.y = desired;
          }
          applyFedoraTip(pot, this.w30TipT || 0);
        }
      }

      if (this.w30Partner && this.w30Partner.mesh) {
        this.w30Partner.mesh.visible = enabled && !this.dead;
        if (enabled && !this.dead && this.mover && this.mover.pos) {
          const tp = partnerTargetPos(this.mover.pos, this.yaw || 0, this.time || 0);
          const k = Math.min(1, dt * W30.partner.lerp);
          const distToTarget = Math.hypot(tp.x - this.w30Partner.x, tp.z - this.w30Partner.z);
          if (distToTarget > 14) {
            this.w30Partner.x = tp.x;
            this.w30Partner.y = tp.y;
            this.w30Partner.z = tp.z;
          } else {
            this.w30Partner.x += (tp.x - this.w30Partner.x) * k;
            this.w30Partner.y += (tp.y - this.w30Partner.y) * k;
            this.w30Partner.z += (tp.z - this.w30Partner.z) * k;
          }
          this.w30Partner.mesh.position.set(this.w30Partner.x, this.w30Partner.y, this.w30Partner.z);
          // Default face same direction as player unless firing
          const lookYaw = (this.yaw || 0) + Math.PI;
          this.w30Partner.mesh.rotation.y = lookYaw;
          applyFedoraTip(this.w30Partner.mesh, this.w30TipT || 0);

          const safe = this.inSafeZone ? this.inSafeZone() : false;
          if (!safe && (this.w30ShotCd || 0) <= 0 && this.enemies && this.enemies.size) {
            const map = this.world && this.world.map;
            const tgt = pickPotatoTarget(
              { x: this.w30Partner.x, y: this.w30Partner.y + 0.42, z: this.w30Partner.z },
              this.enemies,
              W30.partner.range,
              map,
            );
            if (tgt) this.firePartnerTater(tgt);
          }
        }
      }

      this.updateW30Taters(dt);
    },

    onFeatureEvent(m) {
      if (m && m.k === 'w30') {
        if (m.by !== this.myId) {
          if (m.s === 'tater' && Array.isArray(m.o) && Array.isArray(m.v)) {
            this.spawnW30Tater(m.o, m.v, false, W30.partner.baseDmg);
            tone(this, { type: 'triangle', f0: 240, f1: 120, dur: 0.1, vol: 0.03 });
          } else if (m.s === 'tip') {
            if (this.particles) {
              this.particles.burst(m.x || 0, m.y || 1, m.z || 0, 10, [1.0, 0.84, 0.28], 2.2, 0.07, 0.65);
            }
          }
        }
        return true;
      }
      return o.onFeatureEvent.call(this, m);
    },
  }));

  // HUD: Honey Lounge Fedora Potato prompt + active DAPPER SPUD / Partner indicator
  if (UI) {
    const U = UI.prototype;
    const draw = U.draw;
    U.draw = function (dt) {
      draw.call(this, dt);
      const g = this.g;
      if (!g || g.mode !== 'play' || !g.world || this.screen || g.dead) return;
      if ((g.casino && g.casino.open) || !g.mover || !on(g, 'fedorapotato')) return;
      const ctx = this.ctx, Wd = this.W, Hd = this.H, cx = Math.floor(Wd / 2), cy = Math.floor(Hd / 2);
      const p = g.mover.pos;

      if (!g.inTank && !g.riding && g.w30Crate && g.w30Crate.potato && Math.hypot(g.w30Crate.x - p.x, g.w30Crate.z - p.z) < W30.near) {
        drawText(ctx, '[E] TIP FEDORA TO THE POTATO', cx, cy + 44, '#f2c868', 1, 'center');
      }

      if ((g.w30DapperT || 0) > 0) {
        drawSmall(ctx, `DAPPER SPUD ${Math.ceil(g.w30DapperT)}S`, cx, Hd - 74, '#f2c868', 'center');
      } else if (g.w30Partner) {
        drawSmall(ctx, 'FEDORA POTATO ON THE CASE', cx, Hd - 74, '#d8b470', 'center');
      }
    };
  }
}
