// WISHES, BATCH 29 (from the Petition Bee board, 2026-12-10):
//   lucasguyot         A BOW: a classic recurve longbow with hold-to-draw tension and release-to-fire
//                      physical arrows. Claim it at the Archery Rack in the Honey Lounge or from enemy
//                      drops, cycle with L, hold Left Click to draw (watch the bowstring flex and the
//                      tension arc fill), and release! Full-draw arrows fly flat, pierce up to 3 foes,
//                      deal massive headshot damage, and stick into walls. Releasing right at full draw
//                      triggers a GOLDEN BULLSEYE bonus shot.
import * as THREE from 'three';
import { ENEMIES, ENEMY_TYPES } from './data.js';
import { T, W, FLOOR, propUnder, raycastLevel } from './mapgen.js';
import { retroMaterial } from './retro.js';
import { drawText, drawSmall } from './font.js';
import { WISH_FEATURES, SIDEARMS } from './wishbatch1.js';

const r2 = (v) => Math.round(v * 100) / 100;
function rng(seed) {
  let s = (seed ^ 0x51a7b043) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const WORB29 = { bow: -29 };

export const W29 = {
  bow: {
    chargeTime: 0.68,
    cd: 0.26,
    sweetWindow: 0.45,
    fullCharge: 0.95,
    minSpeed: 26,
    maxSpeed: 64,
    minDmg: 36,
    maxDmg: 155,
    sweetMul: 1.25,
    perFloor: 0.15,
    fullPierce: 3,
    minGravity: 5.5,
    maxGravity: 13.5,
    stickLife: 6.0,
    flightLife: 3.5,
    knockback: 11,
    drop: [0.24, 0.14, 0.08, 0.015], // [boss, champion, elite, regular]
    near: 2.6,
  },
};

export const WISH29_FEATURES = [
  { id: 'bow', name: 'A BOW (CHARGEABLE LONGBOW)', by: 'LUCASGUYOT' },
];
for (const f of WISH29_FEATURES) if (!WISH_FEATURES.some((x) => x.id === f.id)) WISH_FEATURES.push(f);

SIDEARMS.bow = 'A BOW';

// ================= pure helpers (unit tested) =================
export function isBowSweetSpot(charge = 0, fullHoldSec = 0) {
  const c = Math.max(0, Math.min(1, Number(charge) || 0));
  const h = Number(fullHoldSec);
  if (!Number.isFinite(h) || h < 0) return false;
  return c >= W29.bow.fullCharge && h <= W29.bow.sweetWindow;
}

export function bowChargeStats(charge = 0, floor = 1, dmgMul = 1, sweetSpot = false) {
  const B = W29.bow;
  const c = Math.max(0, Math.min(1, Number(charge) || 0));
  const fl = Math.max(1, Number(floor) || 1);
  const mul = Math.max(0.1, Number(dmgMul) || 1);
  const eased = c * c * (3 - 2 * c); // smoothstep draw curve
  const full = c >= B.fullCharge;
  const sweet = !!(full && sweetSpot);
  const speed = B.minSpeed + (B.maxSpeed - B.minSpeed) * eased;
  const gravity = B.maxGravity - (B.maxGravity - B.minGravity) * eased;
  const baseDmg = B.minDmg + (B.maxDmg - B.minDmg) * eased;
  const scale = 1 + (fl - 1) * B.perFloor;
  const dmg = Math.round(baseDmg * scale * mul * (sweet ? B.sweetMul : 1));
  const pierce = full ? B.fullPierce : 1;
  return { charge: c, full, sweet, speed, dmg, gravity, pierce };
}

export function stepBowArrow(arrow, dt) {
  const h = Math.max(0, Number(dt) || 0);
  const grav = Number.isFinite(arrow.gravity) ? arrow.gravity : W29.bow.maxGravity;
  const vy = arrow.vy - grav * h;
  const sp = Math.hypot(arrow.vx, vy, arrow.vz) || 1;
  return {
    vx: arrow.vx,
    vy,
    vz: arrow.vz,
    dx: arrow.vx / sp,
    dy: vy / sp,
    dz: arrow.vz / sp,
    len: sp * h,
    nx: arrow.x + arrow.vx * h,
    ny: arrow.y + vy * h,
    nz: arrow.z + arrow.vz * h,
  };
}

// ================= host (Sim) =================
export function installWishBatch29(Sim) {
  const S = Sim.prototype;
  const o = {
    killEnemy: S.killEnemy,
    handle: S.handle,
  };

  Object.defineProperties(S, Object.getOwnPropertyDescriptors({
    killEnemy(e, byId, src) {
      const was = this.enemies.has(e.id)
        ? { id: e.id, x: e.x, y: e.y, z: e.z, boss: !!e.def.boss, tier: e.tier || 0, el: !!e.el, npc: !!e.def.npc }
        : null;
      o.killEnemy.call(this, e, byId, src);
      if (!was || this.enemies.has(e.id) || was.npc) return;
      if (this.wishOn && !this.wishOn('bow')) return;
      const R = rng((((this.seed >>> 0) ^ 0x57323942) + was.id * 2654435761) >>> 0);
      const col = was.boss ? 0 : was.tier === 2 ? 1 : was.tier || was.el ? 2 : 3;
      if (R() < W29.bow.drop[col]) {
        const id = this.nextId++;
        this.orbs.set(id, {
          id,
          kind: WORB29.bow,
          x: was.x + (R() - 0.5) * 0.9,
          y: was.y + 0.95,
          z: was.z + (R() - 0.5) * 0.9,
          life: 90,
        });
      }
    },

    handle(from, msg) {
      if (msg && msg.t === 'w29' && msg.s === 'arrow') {
        if (this.wishOn && !this.wishOn('bow')) return;
        const p = this.ensurePlayer(from);
        if (!p || p.dead || !Array.isArray(msg.o) || !Array.isArray(msg.v)) return;
        const o3 = msg.o.slice(0, 3).map((n) => r2(Number(n) || 0));
        const v3 = msg.v.slice(0, 3).map((n) => r2(Number(n) || 0));
        this.ev({
          k: 'w29',
          s: 'arrow',
          by: from,
          o: o3,
          v: v3,
          g: r2(Math.max(2, Math.min(24, Number(msg.g) || W29.bow.maxGravity))),
          full: msg.full ? 1 : 0,
        });
        return;
      }
      return o.handle.call(this, from, msg);
    },
  }));
}

// ================= low-poly models =================
const mat = (color, emissive, extra) => retroMaterial({
  color,
  emissive: emissive || color.map((v) => v * 0.25),
  ...(extra || {}),
});
function box(g, w, h, d, m, pos, rot) {
  const x = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  x.position.set(...pos);
  if (rot) x.rotation.set(...rot);
  g.add(x);
  return x;
}

// Physical flying / sticking arrow (+Z is forward for lookAt alignment)
export function makeArrow(fullDraw = false) {
  const g = new THREE.Group();
  const wood = mat([0.52, 0.34, 0.16], [0.12, 0.08, 0.03]);
  const steel = fullDraw
    ? mat([1.0, 0.84, 0.24], [0.85, 0.62, 0.12])
    : mat([0.82, 0.85, 0.9], [0.22, 0.24, 0.28]);
  const fletch = fullDraw
    ? mat([1.0, 0.72, 0.18], [0.7, 0.42, 0.08])
    : mat([0.92, 0.2, 0.18], [0.35, 0.06, 0.05]);
  // Wooden shaft along Z
  box(g, 0.035, 0.035, 0.96, wood, [0, 0, 0]);
  // Broadhead arrowhead pointing toward +Z
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.2, 4), steel);
  tip.rotation.x = Math.PI / 2;
  tip.position.set(0, 0, 0.56);
  g.add(tip);
  // Crossed tail fletching feathers
  box(g, 0.15, 0.015, 0.2, fletch, [0, 0, -0.4]);
  box(g, 0.015, 0.15, 0.2, fletch, [0, 0, -0.4]);
  g.userData = { w29Arrow: true, fullDraw: !!fullDraw, tip };
  return g;
}

// Curved oak-and-gold recurve bow with animated bowstring and nocked arrow
export function makeBow() {
  const g = new THREE.Group();
  const oak = mat([0.54, 0.33, 0.15], [0.14, 0.08, 0.03]);
  const grip = mat([0.24, 0.15, 0.09], [0.05, 0.03, 0.02]);
  const gold = mat([0.98, 0.78, 0.22], [0.46, 0.34, 0.06]);
  const stringMat = mat([0.94, 0.92, 0.84], [0.32, 0.3, 0.25]);
  const tipGlowMat = mat([1.0, 0.86, 0.25], [0.95, 0.7, 0.14]);

  // Central riser + leather grip + arrow rest shelf
  box(g, 0.055, 0.24, 0.065, grip, [0, 0, -0.1]);
  box(g, 0.062, 0.04, 0.075, gold, [0, 0.13, -0.1]);
  box(g, 0.062, 0.04, 0.075, gold, [0, -0.13, -0.1]);
  box(g, 0.085, 0.02, 0.06, gold, [-0.035, 0.04, -0.1]);

  // Curved upper & lower recurve limbs
  box(g, 0.045, 0.26, 0.045, oak, [0, 0.25, -0.055], [-0.36, 0, 0]);
  box(g, 0.038, 0.24, 0.038, oak, [0, 0.44, 0.045], [-0.52, 0, 0]);
  box(g, 0.042, 0.07, 0.042, gold, [0, 0.55, 0.11], [-0.25, 0, 0]);

  box(g, 0.045, 0.26, 0.045, oak, [0, -0.25, -0.055], [0.36, 0, 0]);
  box(g, 0.038, 0.24, 0.038, oak, [0, -0.44, 0.045], [0.52, 0, 0]);
  box(g, 0.042, 0.07, 0.042, gold, [0, -0.55, 0.11], [0.25, 0, 0]);

  // Two-piece bowstring pivoting from top & bottom tips (y = +/-0.54, z = 0.12)
  const stringTop = new THREE.Group();
  stringTop.position.set(0, 0.54, 0.12);
  box(stringTop, 0.014, 0.54, 0.014, stringMat, [0, -0.27, 0]);
  g.add(stringTop);

  const stringBot = new THREE.Group();
  stringBot.position.set(0, -0.54, 0.12);
  box(stringBot, 0.014, 0.54, 0.014, stringMat, [0, 0.27, 0]);
  g.add(stringBot);

  // Nocked arrow pointing forward (-Z in viewmodel space)
  const nocked = new THREE.Group();
  nocked.position.set(-0.04, 0.04, -0.14);
  box(nocked, 0.022, 0.022, 0.68, oak, [0, 0, -0.08]);
  const aTip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.14, 4), mat([0.84, 0.88, 0.92], [0.26, 0.28, 0.32]));
  aTip.rotation.x = -Math.PI / 2;
  aTip.position.set(0, 0, -0.46);
  nocked.add(aTip);
  const aGlow = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), tipGlowMat);
  aGlow.position.set(0, 0, -0.44);
  aGlow.visible = false;
  nocked.add(aGlow);
  box(nocked, 0.09, 0.012, 0.12, mat([0.92, 0.2, 0.18], [0.35, 0.06, 0.05]), [0, 0, 0.21]);
  box(nocked, 0.012, 0.09, 0.12, mat([0.92, 0.2, 0.18], [0.35, 0.06, 0.05]), [0, 0, 0.21]);
  g.add(nocked);

  g.userData = { w29Bow: true, stringTop, stringBot, nocked, aGlow };
  return g;
}

// Honey Lounge Archery Rack + bullseye target
export function makeArcheryRack() {
  const g = new THREE.Group();
  const wood = mat([0.46, 0.28, 0.14], [0.1, 0.06, 0.03]);
  const dark = mat([0.26, 0.16, 0.09], [0.06, 0.03, 0.02]);
  const white = mat([0.94, 0.92, 0.86], [0.22, 0.2, 0.18]);
  const red = mat([0.92, 0.18, 0.16], [0.38, 0.06, 0.05]);
  const gold = mat([1.0, 0.82, 0.2], [0.55, 0.42, 0.08]);

  // Wooden pedestal base
  box(g, 0.82, 0.12, 0.68, dark, [0, 0.06, 0]);
  box(g, 0.66, 0.56, 0.52, wood, [0, 0.36, 0]);
  // Leaning archery bullseye target at back of rack
  const target = new THREE.Group();
  target.position.set(0, 1.02, -0.26);
  target.rotation.x = -0.14;
  const r1 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 12), white);
  r1.rotation.x = Math.PI / 2;
  target.add(r1);
  const r2 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.09, 12), red);
  r2.rotation.x = Math.PI / 2;
  target.add(r2);
  const r3 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 10), gold);
  r3.rotation.x = Math.PI / 2;
  target.add(r3);
  g.add(target);

  // Floating spinning bow in front
  const item = makeBow();
  item.scale.setScalar(1.25);
  item.position.set(0, 1.18, 0.14);
  g.add(item);

  g.userData = { w29Rack: true, item, target };
  return g;
}

// Lounge placement avoiding existing props and other wish stands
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
  if (!cands.length) return { x: map.spawn.x + 3.4, y: map.spawn.y || 0, z: map.spawn.z + 2.4 };
  return cands[Math.floor(R() * cands.length)];
}

// ================= client =================
export function installWishBatch29Client(Game, UI) {
  const P = Game.prototype;
  const o = {
    resetFeatureRun: P.resetFeatureRun,
    onFloor: P.onFloor,
    update: P.update,
    updateCamera: P.updateCamera,
    interact: P.interact,
    toggleSaber: P.toggleSaber,
    giveSidearm: P.giveSidearm,
    updateSidearm: P.updateSidearm,
    orbMesh: P.orbMesh,
    onWishOrb: P.onWishOrb,
    onFeatureEvent: P.onFeatureEvent,
  };
  const tone = (g, a) => { if (g.sound && g.sound.tone) g.sound.tone(a); };

  Object.defineProperties(P, Object.getOwnPropertyDescriptors({
    resetFeatureRun() {
      o.resetFeatureRun.call(this);
      this.bowDraw = 0;
      this.bowCharging = false;
      this.bowFullHold = 0;
      this.bowFullPinged = false;
      this.bowRecoil = 0;
      this.clearW29Props();
    },

    clearW29Props() {
      if (this.entityRoot) {
        if (this.w29BowStand && this.w29BowStand.mesh) this.entityRoot.remove(this.w29BowStand.mesh);
        for (const a of this.w29Arrows || []) if (a.mesh) this.entityRoot.remove(a.mesh);
      }
      this.w29BowStand = null;
      this.w29Arrows = [];
    },

    cancelBowDraw() {
      this.bowDraw = 0;
      this.bowCharging = false;
      this.bowFullHold = 0;
      this.bowFullPinged = false;
    },

    onFloor(msg) {
      o.onFloor.call(this, msg);
      this.clearW29Props();
      this.cancelBowDraw();
      const map = this.world && this.world.map;
      if (!map || !this.entityRoot || !this.wishOn('bow')) return;
      const avoid = [];
      for (const ref of [
        this.w23CheeseWheel, this.w23GunStand, this.w23Tank,
        this.w25BackfireStand, this.w25HexStand, this.w25FarmSign,
        this.w28Altar,
      ]) if (ref) avoid.push(ref);
      const sp = findLoungeSpot(map, 0x424f5739, avoid);
      if (!sp) return;
      const rack = makeArcheryRack();
      rack.position.set(sp.x, sp.y, sp.z);
      this.entityRoot.add(rack);
      this.w29BowStand = { x: sp.x, y: sp.y, z: sp.z, mesh: rack, item: rack.userData.item };
    },

    giveSidearm(k) {
      o.giveSidearm.call(this, k);
      if (k === 'bow') {
        this.cancelBowDraw();
        this.ui.banner('A BOW! HOLD LEFT CLICK TO DRAW, RELEASE TO LOOSE ARROWS!', 3.8);
      }
    },

    // L cycles saber + every owned sidearm (including A BOW)
    toggleSaber() {
      const hasBow = !!(this.sidearms && this.sidearms.has('bow'));
      if (!hasBow) return o.toggleSaber.call(this);
      if (this.mode !== 'play' || this.dead) return;
      if (this.cls === 'fister') { this.ui.toast('JOHN FISTER DOES NOT NEED A WEAPON'); return; }
      const owned = [
        ...(this.hasSaber ? ['saber'] : []),
        ...Object.keys(SIDEARMS).filter((k) => this.sidearms && this.sidearms.has(k)),
      ];
      const cur = this.saberOut && this.hasSaber ? 'saber' : this.sidearm || 'none';
      const list = [...owned, 'none'];
      const next = list[(list.indexOf(cur) + 1) % list.length];
      this.saberOut = next === 'saber';
      this.sidearm = next !== 'saber' && next !== 'none' ? next : null;
      if (this.sidearm !== 'bow') this.cancelBowDraw();
      this.sound.play(next === 'none' ? 'ui' : next === 'bow' ? 'javelin' : 'slash');
      this.ui.toast(next === 'none' ? 'CLASS WEAPON' : next === 'saber' ? 'LIGHT SABER' : SIDEARMS[next]);
    },

    updateSidearm(dt, wantFire) {
      if (this.sidearm === 'bow') {
        this.sideCd = Math.max(0, (this.sideCd || 0) - dt);
        this.sideAnim = Math.max(0, (this.sideAnim || 0) - dt);
        this.bowRecoil = Math.max(0, (this.bowRecoil || 0) - dt * 4.5);
        if (!this.wishOn('bow')) { this.cancelBowDraw(); return; }
        const canHold = this.locked && !this.chatOpen && !(this.casino && this.casino.open) && !(this.console && this.console.open) && !(this.micro && this.micro.open);
        if (!canHold) { this.cancelBowDraw(); return; }

        if (wantFire) {
          if (!this.bowCharging && this.sideCd <= 0) {
            this.bowCharging = true;
            this.bowDraw = 0.08;
            this.bowFullHold = 0;
            this.bowFullPinged = false;
            tone(this, { type: 'triangle', f0: 155, f1: 240, dur: 0.12, vol: 0.04 });
          }
          if (this.bowCharging) {
            const rofBoost = (this.modMul ? this.modMul('rofPct', 0.3) : 1) * ((this.cheeseBoostT || 0) > 0 ? 1.25 : 1);
            const rate = rofBoost / W29.bow.chargeTime;
            this.bowDraw = Math.min(1, (this.bowDraw || 0) + dt * rate);
            if (this.bowDraw >= W29.bow.fullCharge) {
              this.bowFullHold = (this.bowFullHold || 0) + dt;
              if (!this.bowFullPinged) {
                this.bowFullPinged = true;
                tone(this, { type: 'sine', f0: 720, f1: 980, dur: 0.11, vol: 0.05 });
              }
            }
          }
        } else if (this.bowCharging) {
          const charge = this.bowDraw || 0;
          const sweet = isBowSweetSpot(charge, this.bowFullHold || 0);
          this.cancelBowDraw();
          if (!this.inSafeZone || !this.inSafeZone()) {
            this.fireBowArrow(charge, sweet);
          }
        }
        return;
      }
      return o.updateSidearm.call(this, dt, wantFire);
    },

    spawnW29Arrow(origin, vel, gravity, mine, stats) {
      const full = !!(stats && stats.full);
      const mesh = this.entityRoot ? makeArrow(full) : null;
      if (mesh && this.entityRoot) {
        mesh.position.set(origin[0], origin[1], origin[2]);
        mesh.lookAt(origin[0] + vel[0], origin[1] + vel[1], origin[2] + vel[2]);
        this.entityRoot.add(mesh);
      }
      const arr = {
        mesh,
        x: origin[0],
        y: origin[1],
        z: origin[2],
        vx: vel[0],
        vy: vel[1],
        vz: vel[2],
        gravity,
        mine: !!mine,
        full,
        sweet: !!(stats && stats.sweet),
        dmg: (stats && stats.dmg) || W29.bow.minDmg,
        pierce: (stats && stats.pierce) || 1,
        life: W29.bow.flightLife,
        stuck: 0,
        hit: new Set(),
      };
      (this.w29Arrows = this.w29Arrows || []).push(arr);
      return arr;
    },

    fireBowArrow(charge = 0, sweet = false) {
      if (!this.wishOn('bow') || this.dead) return null;
      const floor = (this.world && this.world.floor) || 1;
      const stats = bowChargeStats(charge, floor, this.dmgMul ? this.dmgMul() : 1, sweet);
      const rofBoost = this.modMul ? this.modMul('rofPct', 0.3) : 1;
      this.sideCd = W29.bow.cd / rofBoost;
      this.sideAnim = 0.22;
      this.bowRecoil = 1;

      const o2 = this.eyePos ? this.eyePos() : this.mover.pos;
      const { fwd } = this.aim ? this.aim() : { fwd: { x: 0, y: 0, z: -1 } };
      const start = [o2.x + fwd.x * 0.45, o2.y - 0.08 + fwd.y * 0.45, o2.z + fwd.z * 0.45];
      const vel = [fwd.x * stats.speed, fwd.y * stats.speed + (stats.full ? 1.1 : 1.8), fwd.z * stats.speed];
      const arr = this.spawnW29Arrow(start, vel, stats.gravity, true, stats);

      // Crisp bowstring twang + arrow whoosh
      if (this.sound && this.sound.play) this.sound.play('javelin');
      tone(this, { type: 'triangle', f0: stats.full ? 280 : 195, f1: 88, dur: 0.14, vol: stats.full ? 0.075 : 0.05 });
      if (stats.sweet) {
        tone(this, { type: 'sine', f0: 880, f1: 1320, dur: 0.12, vol: 0.05, delay: 0.02 });
      }
      if (this.particles && stats.full) {
        this.particles.burst(start[0], start[1], start[2], 8, [1.0, 0.84, 0.25], 3.5, 0.06, 0.3);
      }
      this.toHost({ t: 'w29', s: 'arrow', o: start.map(r2), v: vel.map(r2), g: r2(stats.gravity), full: stats.full ? 1 : 0 }, true);
      return arr;
    },

    updateW29Arrows(dt) {
      const list = this.w29Arrows;
      if (!list || !list.length) return;
      const map = this.world && this.world.map;
      const keep = [];
      for (const a of list) {
        if (a.stuck > 0) {
          a.stuck -= dt;
          if (a.stuck <= 0) {
            if (a.mesh && this.entityRoot) this.entityRoot.remove(a.mesh);
          } else {
            keep.push(a);
          }
          continue;
        }
        a.life -= dt;
        const steps = 4;
        for (let s = 0; s < steps && a.life > 0 && a.stuck <= 0; s++) {
          const h = dt / steps;
          const st = stepBowArrow(a, h);
          a.vy = st.vy;
          const wall = map ? raycastLevel(map, a.x, a.y, a.z, st.dx, st.dy, st.dz, st.len) : { miss: true, t: st.len };
          if (a.mine && this.enemyHitAt) {
            const hit = this.enemyHitAt({ x: a.x, y: a.y, z: a.z }, { x: st.dx, y: st.dy, z: st.dz }, Math.min(st.len, wall.t) + 0.32);
            if (hit && hit.e && !a.hit.has(hit.e.id)) {
              a.hit.add(hit.e.id);
              const headshot = (hit.mul || 1) > 1;
              const dmg = Math.round(a.dmg * (hit.mul || 1));
              hit.e.flash = 0.15;
              this.sendHits(new Map([[hit.e.id, dmg]]), 'bow');
              this.hitMarker = headshot || a.full ? 0.24 : 0.16;
              if (a.full) this.hitstop = Math.max(this.hitstop || 0, 0.035);
              if (this.sound && this.sound.play) this.sound.play(headshot ? 'headshot' : 'thunk');
              if (headshot) {
                this.addStyle(28, 'BOW HEADSHOT');
                this.ui.toast(a.sweet ? 'GOLDEN BULLSEYE HEADSHOT!' : 'BOW HEADSHOT!');
              } else if (a.sweet) {
                this.addStyle(22, 'GOLDEN BULLSEYE');
              } else if (a.full) {
                this.addStyle(16, 'FULL DRAW');
              } else {
                this.addStyle(9, 'A BOW');
              }
              if (a.full) {
                const def = ENEMIES[ENEMY_TYPES[hit.e.type]];
                if (!(def && def.boss) && !hit.e.isBoss) {
                  const hl = Math.hypot(st.dx, st.dz) || 1;
                  this.toHost({ t: 'kick', id: hit.e.id, dx: r2(st.dx / hl), dz: r2(st.dz / hl), f: W29.bow.knockback }, true);
                }
              }
              if (this.particles) {
                const hx = a.x + st.dx * hit.t, hy = a.y + st.dy * hit.t, hz = a.z + st.dz * hit.t;
                this.particles.burst(hx, hy, hz, a.full ? 16 : 9, headshot || a.full ? [1.0, 0.84, 0.22] : [0.95, 0.32, 0.24], 4.5, 0.08, 0.45);
              }
              if (a.hit.size >= a.pierce) {
                a.life = 0;
                break;
              }
            }
          }
          if (!wall.miss && wall.t <= st.len) {
            a.x += st.dx * wall.t;
            a.y += st.dy * wall.t;
            a.z += st.dz * wall.t;
            a.stuck = W29.bow.stickLife;
            if (this.sound && this.sound.play) this.sound.play('thunk', { x: a.x, y: a.y, z: a.z });
            if (this.particles) {
              this.particles.burst(a.x, a.y, a.z, 6, a.full ? [1.0, 0.86, 0.3] : [0.9, 0.82, 0.65], 2.5, 0.05, 0.25);
            }
            break;
          }
          a.x = st.nx;
          a.y = st.ny;
          a.z = st.nz;
        }
        if (a.mesh) {
          a.mesh.position.set(a.x, a.y, a.z);
          if (a.stuck <= 0) a.mesh.lookAt(a.x + a.vx, a.y + a.vy, a.z + a.vz);
        }
        if (a.life > 0 || a.stuck > 0) {
          keep.push(a);
        } else if (a.mesh && this.entityRoot) {
          this.entityRoot.remove(a.mesh);
        }
      }
      this.w29Arrows = keep;
    },

    orbMesh(kind, v) {
      if (kind === WORB29.bow) {
        const m = makeBow();
        m.scale.multiplyScalar(1.55);
        return m;
      }
      return o.orbMesh ? o.orbMesh.call(this, kind, v) : null;
    },

    onWishOrb(kind) {
      if (kind === WORB29.bow) {
        this.giveSidearm('bow');
        return true;
      }
      return o.onWishOrb ? o.onWishOrb.call(this, kind) : false;
    },

    interact() {
      if (this.mode === 'play' && !this.dead && this.world && this.mover && !this.inTank && !this.riding) {
        const p = this.mover.pos;
        if (this.w29BowStand && this.wishOn('bow') && Math.hypot(this.w29BowStand.x - p.x, this.w29BowStand.z - p.z) < W29.bow.near) {
          if (this.sidearms && this.sidearms.has('bow')) {
            if (this.cls !== 'fister') {
              this.sidearm = 'bow';
              this.saberOut = false;
              this.cancelBowDraw();
              this.sound.play('javelin');
              this.ui.toast('EQUIPPED A BOW!');
            } else {
              this.ui.toast('JOHN FISTER DOES NOT NEED A BOW');
            }
          } else {
            this.giveSidearm('bow');
          }
          return;
        }
      }
      return o.interact.call(this);
    },

    updateCamera(dt) {
      // Pre-populate bow mesh before Batch 1's updateCamera so it never creates a fallback club
      const v = this.viewmodel;
      const showBow = !!(v && this.sidearm === 'bow' && this.cls !== 'fister' && this.mode === 'play' && !this.dead && !this.riding && !this.inTank && !this.building);
      if (showBow) {
        if (!v.userData.side) v.userData.side = {};
        if (!v.userData.side.bow || !v.userData.side.bow.userData.w29Bow) {
          if (v.userData.side.bow) v.remove(v.userData.side.bow);
          const bm = makeBow();
          bm.scale.multiplyScalar(0.46);
          v.add(bm);
          v.userData.side.bow = bm;
        }
      }
      o.updateCamera.call(this, dt);
      if (showBow && v.userData.side && v.userData.side.bow) {
        const m = v.userData.side.bow;
        for (const [id, sm] of Object.entries(v.userData.side)) sm.visible = id === 'bow';
        const hid = v.userData.sideHid || (v.userData.sideHid = new Set());
        for (const ch of v.children) if (ch.visible && !Object.values(v.userData.side).includes(ch)) { ch.visible = false; hid.add(ch); }
        m.visible = true;
        const draw = this.bowCharging ? Math.max(0, Math.min(1, this.bowDraw || 0)) : 0;
        const kick = Math.max(0, Math.min(1, this.bowRecoil || 0));
        const sway = Math.sin((this.time || 0) * 3.1) * 0.008 * (1 - draw * 0.6);
        // Pull bow gently inward and steady as tension builds
        m.position.set(0.16 - draw * 0.07, -0.05 + sway - kick * 0.03, -0.22 + draw * 0.04 + kick * 0.06);
        m.rotation.set(kick * 0.22, -0.08 + draw * 0.06, 0.14 - draw * 0.12);

        const u = m.userData || {};
        // Flex bowstring into a crisp V-shape as the arrow is drawn back
        if (u.stringTop) {
          u.stringTop.rotation.x = -draw * 0.56;
          u.stringTop.scale.y = 1 + draw * 0.18;
        }
        if (u.stringBot) {
          u.stringBot.rotation.x = draw * 0.56;
          u.stringBot.scale.y = 1 + draw * 0.18;
        }
        if (u.nocked) {
          u.nocked.visible = (this.sideCd || 0) < 0.14;
          u.nocked.position.z = -0.14 + draw * 0.28;
        }
        if (u.aGlow) {
          u.aGlow.visible = draw >= W29.bow.fullCharge;
          if (u.aGlow.visible) u.aGlow.rotation.y += dt * 10;
        }
      }
    },

    update(dt) {
      o.update.call(this, dt);
      if (this.sidearm !== 'bow' && this.bowCharging) this.cancelBowDraw();
      if (this.w29BowStand && this.w29BowStand.item) {
        this.w29BowStand.item.rotation.y += dt * 1.5;
        this.w29BowStand.item.position.y = 1.18 + Math.sin((this.time || 0) * 3.2) * 0.06;
      }
      this.updateW29Arrows(dt);
    },

    onFeatureEvent(m) {
      if (m && m.k === 'w29' && m.s === 'arrow') {
        if (m.by !== this.myId) {
          this.spawnW29Arrow(m.o || [0, 0, 0], m.v || [0, 0, -20], m.g || W29.bow.maxGravity, false, { full: !!m.full });
          if (this.sound && this.sound.play && m.o) this.sound.play('javelin', { x: m.o[0], y: m.o[1], z: m.o[2] });
        }
        return true;
      }
      return o.onFeatureEvent.call(this, m);
    },
  }));

  // HUD: Honey Lounge prompt, bow tension arc around reticle, and bottom-right weapon badge
  if (UI) {
    const U = UI.prototype;
    const draw = U.draw;
    U.draw = function (dt) {
      draw.call(this, dt);
      const g = this.g;
      if (!g || g.mode !== 'play' || !g.world || this.screen || g.dead) return;
      if ((g.casino && g.casino.open) || !g.mover) return;
      const ctx = this.ctx, Wd = this.W, Hd = this.H, cx = Math.floor(Wd / 2), cy = Math.floor(Hd / 2);
      const p = g.mover.pos;

      // Honey Lounge Archery Rack prompt
      if (!g.inTank && !g.riding && g.w29BowStand && g.wishOn('bow') && Math.hypot(g.w29BowStand.x - p.x, g.w29BowStand.z - p.z) < W29.bow.near) {
        drawText(ctx, '[E] TAKE A BOW', cx, cy + 44, '#ffd040', 1, 'center');
      }

      // Bow crosshair draw gauge & equipped indicator
      if (g.sidearm === 'bow' && !g.inTank && !g.riding && g.cls !== 'fister') {
        const drawPct = g.bowCharging ? Math.max(0, Math.min(1, g.bowDraw || 0)) : 0;
        const full = drawPct >= W29.bow.fullCharge;
        const sweet = g.bowCharging && isBowSweetSpot(drawPct, g.bowFullHold || 0);
        if (g.bowCharging && drawPct > 0) {
          const bw = 52, bh = 4, bx = cx - Math.floor(bw / 2), by = cy + 16;
          ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
          ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
          ctx.fillStyle = sweet ? '#fff06a' : full ? '#ffd040' : '#7ae8ff';
          ctx.fillRect(bx, by, Math.round(bw * drawPct), bh);
          if (sweet) {
            drawSmall(ctx, 'BULLSEYE DRAW! (PIERCE x3)', cx, by + 7, '#fff06a', 'center');
          } else if (full) {
            drawSmall(ctx, 'FULL DRAW (PIERCE x3)', cx, by + 7, '#ffd040', 'center');
          }
        }
        drawSmall(ctx, full ? 'A BOW [FULL DRAW]' : 'A BOW [HOLD TO DRAW]', Wd - 6, Hd - 18, full ? '#ffd040' : '#d8c49a', 'right');
      }
    };
  }
}
