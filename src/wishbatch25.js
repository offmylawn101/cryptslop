// WISHES, BATCH 25 (from the Petition Bee board, 2026-12-06):
//   aidantrainer2016   BACKFIRE BAZOOKA: a joke rocket launcher that literally only fires backwards and blows
//                      you up on the spot. Pick it up on the hazard rack in the Honey Lounge or from drops,
//                      cycle with L, and pull the trigger at your own peril!
//   joshfrankieperez   INFERNAL HEXBLADE: a blazing crimson-gold plasma greatsword with 3 energy charges.
//                      Claim it at the obsidian altar in the Honey Lounge or from drops (cycle with L).
//                      Charged cleaves lunge forward and obliterate regular foes (heavy boss cleave);
//                      refill charges with crimson Hex-Cells or by clearing floors!
//   joshfrankieperez   BLIGHTED BARNYARD FLOOR: a haunted mutated farm floor theme with hay bales and three
//                      zombie mutated farm animals (ZOM-COW, MUTANT CLUCKER, SLUDGE HOG). Appears in runs
//                      or can be queued for the next floor at the Barnyard Signpost in the Honey Lounge!
//   joshfrankieperez   INFINITE HIVE DOMAIN (= TO EXPAND): a chargeable domain expansion ability that traps
//                      the arena inside a glowing violet-gold sacred dome for 9s, raining guaranteed-hit
//                      spectral stingers on every foe inside while boosting your speed, damage, and regen!
import * as THREE from 'three';
import { ENEMIES, ENEMY_TYPES } from './data.js';
import { ENEMY_BUILDERS, part } from './models.js';
import { MAP_HOOKS, T, W, H as MH, FLOOR, inLounge, propUnder } from './mapgen.js';
import { retroMaterial } from './retro.js';
import { drawText, drawSmall } from './font.js';
import { WISH_FEATURES, WISH_OFF, SIDEARMS } from './wishbatch1.js';
import { BINDABLE } from './wishbatch5.js';
import { CLASSIC } from './wishbatch6.js';

const r2 = (v) => Math.round(v * 100) / 100;
function rng(seed) {
  let s = (seed ^ 0x7f4a7c15) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const WORB25 = { backfire: -25, hexblade: -26, hexcell: -27 };

export const W25 = {
  backfire: {
    cd: 0.6,
    drop: [0.14, 0.08, 0.04, 0.008],
    near: 2.5,
  },
  hexblade: {
    maxCharges: 3,
    cd: 0.62,
    reach: 5.0,
    cone: 0.25,
    bossPct: 0.18,
    unchargedDmg: 36,
    perFloor: 0.15,
    lunge: 9.5,
    drop: [0.22, 0.14, 0.07, 0.012],
    cellDrop: [0.85, 0.55, 0.32, 0.14],
    near: 2.6,
  },
  barnyard: {
    from: 1,
    chance: 0.24,
    farmSwap: 0.68,
    straySwap: 0.045,
    near: 2.6,
    sludgeSplashR: 4.0,
    sludgeDmg: 24,
  },
  domain: {
    radius: 15,
    dur: 9.0,
    loungeDur: 5.5,
    tickEvery: 0.55,
    tickDmg: 32,
    shatterDmg: 75,
    perFloor: 0.16,
    speedMul: 1.3,
    dmgMul: 1.3,
    healPerSec: 4,
    killCharge: 15,
    hitCharge: 2,
    passiveRate: 2.5,
    maxCharge: 100,
  },
};

export const WISH25_FEATURES = [
  { id: 'backfire', name: 'BACKFIRE BAZOOKA (JOKE LAUNCHER)', by: 'AIDANTRAINER2016' },
  { id: 'hexblade', name: 'INFERNAL HEXBLADE (PLASMA SWORD)', by: 'JOSHFRANKIEPEREZ' },
  { id: 'barnyard', name: 'BLIGHTED BARNYARD FLOOR', by: 'JOSHFRANKIEPEREZ' },
  { id: 'domain', name: 'INFINITE HIVE DOMAIN (= TO EXPAND)', by: 'JOSHFRANKIEPEREZ' },
];
for (const f of WISH25_FEATURES) if (!WISH_FEATURES.some((x) => x.id === f.id)) WISH_FEATURES.push(f);

const W25_BINDS = [
  ['DOMAIN EXPANSION', 'Equal'],
];
for (const b of W25_BINDS) if (!BINDABLE.some((x) => x[1] === b[1])) BINDABLE.push(b);

SIDEARMS.backfire = 'BACKFIRE BAZOOKA';
SIDEARMS.hexblade = 'INFERNAL HEXBLADE';

export const BACKFIRE_LINES = [
  'THE BACKFIRE BAZOOKA FIRED BACKWARDS! MISSION FAILED SUCCESSFULLY.',
  'YOU READ THE ARROW WRONG. THERE WAS NO RIGHT WAY.',
  'CERTIFIED BACKFIRE MOMENT. ZERO FOES HARMED.',
  'BOOM! 100% SELF-DESTRUCT ACCURACY.',
  'WARNING LABEL IGNORED. FACE REMOVED.',
];

export const BARNYARD_ANIMALS = ['zomcow', 'mutcluck', 'sludgehog'];

export const BARNYARD_THEME = {
  name: 'BLIGHTED BARNYARD',
  wall: [0.58, 0.17, 0.14],
  floor: [0.42, 0.34, 0.18],
  ceil: [0.22, 0.18, 0.25],
  plat: [0.64, 0.48, 0.22],
  fog: [0.26, 0.34, 0.18],
  ambient: [0.48, 0.46, 0.36],
  torch: [1.0, 0.76, 0.28],
};

// Shared floor override for queued Blighted Barnyard runs
export const W25S = { forceFloor: -1 };

// ================= pure helpers (unit tested) =================
export function isBarnyard(seed, floor) {
  if (floor < W25.barnyard.from || WISH_OFF.has('barnyard')) return false;
  if (W25S.forceFloor === floor) return true;
  return rng((((seed >>> 0) ^ 0x4241524e) + floor * 4219) >>> 0)() < W25.barnyard.chance;
}

export function barnyardMaps(map) {
  if (!map || !map.rooms || map.floor < 1 || map.city || map.grind || map.summit || (CLASSIC && CLASSIC.on)) return;
  if (map.snackland && W25S.forceFloor !== map.floor) {
    map.barnyard = false;
    return;
  }
  map.barnyard = isBarnyard(map.seed, map.floor);
  if (map.barnyard) {
    map.snackland = false;
    map.theme = BARNYARD_THEME;
  }
}
if (!MAP_HOOKS.includes(barnyardMaps)) MAP_HOOKS.push(barnyardMaps);

export function pickBarnyardAnimal(r) {
  const v = Math.max(0, Math.min(0.999999, Number(r) || 0));
  if (v < 0.38) return 'zomcow';
  if (v < 0.72) return 'mutcluck';
  return 'sludgehog';
}

export function hexbladeDamage(floor = 1, dmgMul = 1, charged = true, targetMaxHp = 100, isBoss = false) {
  const fl = Math.max(1, floor || 1);
  const mul = Math.max(0.1, dmgMul || 1);
  const scale = 1 + (fl - 1) * W25.hexblade.perFloor;
  if (!charged) return Math.round(W25.hexblade.unchargedDmg * scale * mul);
  if (isBoss) return Math.max(90, Math.round(Math.max(100, targetMaxHp || 100) * W25.hexblade.bossPct));
  return Math.max(9999, Math.round((targetMaxHp || 100) * 2));
}

export function domainTickDamage(floor = 1, dmgMul = 1) {
  const scale = 1 + Math.max(0, (floor || 1) - 1) * W25.domain.perFloor;
  return Math.round(W25.domain.tickDmg * scale * Math.max(0.1, dmgMul || 1));
}

export function domainShatterDamage(floor = 1, dmgMul = 1) {
  const scale = 1 + Math.max(0, (floor || 1) - 1) * W25.domain.perFloor;
  return Math.round(W25.domain.shatterDmg * scale * Math.max(0.1, dmgMul || 1));
}

export function addDomainCharge(cur = 0, delta = 0) {
  return Math.max(0, Math.min(W25.domain.maxCharge, (Number(cur) || 0) + (Number(delta) || 0)));
}

export function isInsideDomain(dom, x, z) {
  if (!dom || dom.t <= 0) return false;
  return Math.hypot((dom.x || 0) - x, (dom.z || 0) - z) <= (dom.r || W25.domain.radius);
}

// ================= host (Sim) =================
export function installWishBatch25(Sim) {
  const S = Sim.prototype;
  const o = {
    startRun: S.startRun,
    loadFloor: S.loadFloor,
    loadTransit: S.loadTransit,
    spawnEnemies: S.spawnEnemies,
    think: S.think,
    killEnemy: S.killEnemy,
    step: S.step,
    handle: S.handle,
  };
  const SWAPPABLE_SKIP = new Set([
    'fingler', 'chicken', 'sabrematon', 'stickman', 'deputy', 'withered', 'frostboom',
    'blasthead', 'longodds', 'evilbob', 'snackster', 'flushfiend', 'zomcow', 'mutcluck', 'sludgehog',
  ]);

  Object.defineProperties(S, Object.getOwnPropertyDescriptors({
    startRun() {
      this.w25Domains = [];
      W25S.forceFloor = -1;
      return o.startRun.call(this);
    },

    loadFloor() {
      this.w25Domains = [];
      const r = o.loadFloor.call(this);
      if (this.map && this.floor === W25S.forceFloor) W25S.forceFloor = -1;
      return r;
    },

    loadTransit() {
      this.w25Domains = [];
      return o.loadTransit.call(this);
    },

    spawnEnemies() {
      o.spawnEnemies.call(this);
      if (this.stage !== 'hive' || !this.map || this.map.grind) return;
      if (this.wishOn && !this.wishOn('barnyard')) return;
      const R = rng((((this.seed >>> 0) ^ 0x57323546) + (this.floor || 1) * 6151) >>> 0);
      const hpScale = 1 + 0.2 * Math.max(0, (this.floor || 1) - 1);
      const chance = this.map.barnyard ? W25.barnyard.farmSwap : W25.barnyard.straySwap;
      const pool = [...this.enemies.values()].filter(
        (e) => !e.def.boss && !e.def.npc && !e.def.unkillable && !e.def.randomling && !e.tier && !e.el && !SWAPPABLE_SKIP.has(e.type)
      );
      for (const e of pool) {
        if (R() >= chance) continue;
        const nextType = pickBarnyardAnimal(R());
        const def = ENEMIES[nextType];
        if (!def) continue;
        e.type = nextType;
        e.def = def;
        e.hp = e.maxHp = Math.round(def.hp * hpScale);
      }
    },

    think(e, alive, dt, hunt) {
      o.think.call(this, e, alive, dt, hunt);
      if (!this.enemies.has(e.id) || !e.awake || (e.stun || 0) > 0) return;
      if (e.type === 'zomcow' && alive && alive.length) {
        e.w25ChargeCd = Math.max(0, (e.w25ChargeCd || 2.2) - dt);
        if (e.w25ChargeCd <= 0) {
          let best = null, bd = 14;
          for (const q of alive) {
            const d = Math.hypot(q.x - e.x, q.z - e.z);
            if (d > 2.4 && d < bd) { bd = d; best = q; }
          }
          if (best) {
            const nx = (best.x - e.x) / (bd || 1), nz = (best.z - e.z) / (bd || 1);
            this.moveEnemy(e, nx * 8.5 * dt, nz * 8.5 * dt);
            e.w25ChargeT = (e.w25ChargeT || 0) + dt;
            if (e.w25ChargeT >= 0.45) { e.w25ChargeT = 0; e.w25ChargeCd = 3.2; }
          }
        }
      } else if (e.type === 'mutcluck') {
        const zig = Math.sin(this.time * 9 + e.id * 1.7);
        const ang = (e.yaw || 0) + Math.PI / 2;
        this.moveEnemy(e, Math.sin(ang) * zig * 2.2 * dt, Math.cos(ang) * zig * 2.2 * dt);
      }
    },

    killEnemy(e, byId, src) {
      const was = this.enemies.has(e.id)
        ? { id: e.id, x: e.x, y: e.y, z: e.z, boss: !!e.def.boss, tier: e.tier || 0, el: !!e.el, npc: !!e.def.npc, type: e.type }
        : null;
      o.killEnemy.call(this, e, byId, src);
      if (!was || this.enemies.has(e.id) || was.npc) return;
      const R = rng((((this.seed >>> 0) ^ 0x57323544) + was.id * 2654435761) >>> 0);
      const col = was.boss ? 0 : was.tier === 2 ? 1 : was.tier || was.el ? 2 : 3;
      const drop = (kind, y = 0.85) => {
        const id = this.nextId++;
        this.orbs.set(id, { id, kind, x: was.x + (R() - 0.5) * 0.9, y: was.y + y, z: was.z + (R() - 0.5) * 0.9, life: 90 });
      };
      if (!this.wishOn || this.wishOn('hexblade')) {
        if (R() < W25.hexblade.cellDrop[col]) drop(WORB25.hexcell, 0.7);
        if (R() < W25.hexblade.drop[col]) drop(WORB25.hexblade, 1.0);
      }
      if (!this.wishOn || this.wishOn('backfire')) {
        if (R() < W25.backfire.drop[col]) drop(WORB25.backfire, 0.95);
      }
      if (was.type === 'sludgehog') {
        this.ev({ k: 'w25', s: 'sludgepop', x: r2(was.x), y: r2(was.y), z: r2(was.z), by: byId });
        for (const f of [...this.enemies.values()]) {
          if (f.def.unkillable || f.type === 'fingler' || f.id === was.id) continue;
          if (Math.hypot(f.x - was.x, f.z - was.z) <= W25.barnyard.sludgeSplashR && Math.abs(f.y - was.y) < 3) {
            this.damageEnemy(f, W25.barnyard.sludgeDmg, byId, 'sludgepop');
          }
        }
      }
      if (byId && (!this.wishOn || this.wishOn('domain'))) {
        this.ev({ k: 'w25', s: 'domkill', pid: byId });
      }
    },

    step(dt) {
      o.step.call(this, dt);
      if (!this.w25Domains || !this.w25Domains.length) return;
      const keep = [];
      for (const dom of this.w25Domains) {
        dom.t -= dt;
        // Slow heal players standing inside the domain
        if (!dom.lounge) {
          dom.healAcc = (dom.healAcc || 0) + dt * W25.domain.healPerSec;
          if (dom.healAcc >= 1) {
            const amt = Math.floor(dom.healAcc);
            dom.healAcc -= amt;
            for (const p of this.players.values()) {
              if (!p.dead && isInsideDomain(dom, p.x, p.z)) p.hp = Math.min(p.maxHp, p.hp + amt);
            }
          }
          // Sure-hit spectral stinger ticks
          dom.tickT -= dt;
          if (dom.tickT <= 0 && dom.t > 0) {
            dom.tickT = W25.domain.tickEvery;
            const dmg = domainTickDamage(this.floor, dom.mul);
            const targets = [];
            for (const e of [...this.enemies.values()]) {
              if (e.def.unkillable || e.def.npc || e.type === 'fingler') continue;
              if (!isInsideDomain(dom, e.x, e.z)) continue;
              targets.push([e.id, r2(e.x), r2(e.y + ((e.def && e.def.height) || 1.6) * 0.55), r2(e.z)]);
              this.damageEnemy(e, dmg, dom.by, 'domain');
              // Domain pressure slows movement briefly
              if (this.enemies.has(e.id) && !e.def.boss) e.stun = Math.max(e.stun || 0, 0.2);
            }
            if (targets.length) {
              this.ev({ k: 'w25', s: 'domhit', id: dom.id, x: r2(dom.x), y: r2(dom.y), z: r2(dom.z), targets: targets.slice(0, 16) });
            }
          }
        }
        if (dom.t <= 0) {
          if (!dom.lounge) {
            const sdmg = domainShatterDamage(this.floor, dom.mul);
            for (const e of [...this.enemies.values()]) {
              if (e.def.unkillable || e.def.npc || e.type === 'fingler') continue;
              if (!isInsideDomain(dom, e.x, e.z)) continue;
              this.damageEnemy(e, sdmg, dom.by, 'domain');
            }
          }
          this.ev({ k: 'w25', s: 'domend', id: dom.id, x: r2(dom.x), y: r2(dom.y), z: r2(dom.z) });
        } else {
          keep.push(dom);
        }
      }
      this.w25Domains = keep;
    },

    handle(from, msg) {
      if (msg && msg.t === 'w25') {
        const p = this.ensurePlayer(from);
        if (msg.s === 'backfire') {
          if (this.wishOn && !this.wishOn('backfire')) return;
          if (!p || p.dead) return;
          // Joke launcher: ZERO enemy damage, instantly kills only the shooter (even in lounge!)
          p.hp = 0;
          p.dead = true;
          this.ev({ k: 'hurt', id: p.id, dmg: 9999, x: r2(p.x), z: r2(p.z) });
          this.ev({ k: 'w25', s: 'backfire', id: p.id, x: r2(p.x), y: r2(p.y), z: r2(p.z) });
          this.ev({ k: 'pdie', id: p.id });
          this.checkAllDead();
          return;
        }
        if (msg.s === 'hexcleave') {
          if (this.wishOn && !this.wishOn('hexblade')) return;
          if (!p || p.dead || !Array.isArray(msg.ids)) return;
          const charged = !!msg.charged;
          const mul = Math.max(0.2, Math.min(10, Number(msg.m) || 1));
          const maxReach = W25.hexblade.reach + 3.5;
          for (const rawId of msg.ids.slice(0, 12)) {
            const e = this.enemies.get(Number(rawId));
            if (!e || e.def.unkillable || e.ice || e.buried || (e.invulnUntil || 0) > this.time) continue;
            if (Math.hypot(e.x - p.x, e.z - p.z) > maxReach + (e.def.radius || 1)) continue;
            const isBoss = !!(e.def.boss || e.isBoss);
            if (charged && !isBoss) {
              e.hp = 0;
              this.killEnemy(e, from, 'hexblade');
            } else {
              const dmg = hexbladeDamage(this.floor, mul, charged, e.maxHp, isBoss);
              this.damageEnemy(e, dmg, from, 'hexblade');
            }
          }
          return;
        }
        if (msg.s === 'domain') {
          if (this.wishOn && !this.wishOn('domain')) return;
          if (!p || p.dead || !this.map) return;
          const x = Number.isFinite(Number(msg.x)) ? Number(msg.x) : p.x;
          const y = Number.isFinite(Number(msg.y)) ? Number(msg.y) : p.y;
          const z = Number.isFinite(Number(msg.z)) ? Number(msg.z) : p.z;
          const mul = Math.max(0.2, Math.min(10, Number(msg.m) || 1));
          const lounge = !!(this.map && this.map.roomOf && inLounge(this.map, x, z));
          const id = this.nextId++;
          const dur = lounge ? W25.domain.loungeDur : W25.domain.dur;
          const dom = {
            id, by: from, x, y, z, r: W25.domain.radius, t: dur, tickT: 0.35, mul, lounge, healAcc: 0,
          };
          (this.w25Domains = this.w25Domains || []).push(dom);
          this.ev({ k: 'w25', s: 'domstart', id, by: from, x: r2(x), y: r2(y), z: r2(z), r: dom.r, dur });
          return;
        }
        if (msg.s === 'farmnext') {
          if (this.wishOn && !this.wishOn('barnyard')) return;
          const nextFl = (this.floor || 1) + 1;
          W25S.forceFloor = nextFl;
          this.ev({ k: 'w25', s: 'farmnext', f: nextFl });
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

// 1. BACKFIRE BAZOOKA (joke launcher pointed at the user)
export function makeBackfireBazooka() {
  const g = new THREE.Group();
  const olive = mat([0.32, 0.42, 0.24], [0.06, 0.09, 0.05]);
  const dark = mat([0.16, 0.16, 0.19], [0.03, 0.03, 0.04]);
  const yellow = mat([0.98, 0.82, 0.12], [0.42, 0.34, 0.04]);
  const red = mat([0.96, 0.18, 0.14], [0.48, 0.06, 0.04]);
  const white = mat([0.96, 0.96, 0.96], [0.25, 0.25, 0.25]);
  // Main launcher tube
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.88, 10), olive);
  tube.rotation.x = Math.PI / 2;
  tube.position.set(0, 0.04, -0.1);
  g.add(tube);
  // Front bell (comically tiny corked exit)
  const front = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.1, 10), dark);
  front.rotation.x = Math.PI / 2;
  front.position.set(0, 0.04, -0.56);
  g.add(front);
  // Hazard yellow stripes around tube
  for (const z of [-0.36, -0.22, 0.16]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.06, 10), yellow);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.04, z);
    g.add(band);
  }
  // Rear flared cone pointing straight back at the player
  const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 0.16, 10), dark);
  flare.rotation.x = Math.PI / 2;
  flare.position.set(0, 0.04, 0.36);
  g.add(flare);
  // Backwards cartoon rocket nose poking OUT the rear end toward the player's face!
  const rBody = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.16, 8), white);
  rBody.rotation.x = Math.PI / 2;
  rBody.position.set(0, 0.04, 0.44);
  g.add(rBody);
  const rCone = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.14, 8), red);
  rCone.rotation.x = Math.PI / 2;
  rCone.position.set(0, 0.04, 0.56);
  g.add(rCone);
  // Pistol grip & oversized red comedy trigger button
  box(g, 0.07, 0.2, 0.09, dark, [0, -0.12, -0.02], [0.22, 0, 0]);
  box(g, 0.05, 0.07, 0.07, red, [0.1, 0.05, -0.05]);
  // Backward-pointing red arrow decals on top of tube
  box(g, 0.03, 0.02, 0.18, red, [0, 0.16, -0.04]);
  box(g, 0.08, 0.02, 0.04, red, [0, 0.16, 0.06], [0, 0.6, 0]);
  box(g, 0.08, 0.02, 0.04, red, [0, 0.16, 0.06], [0, -0.6, 0]);
  return g;
}

// 2. INFERNAL HEXBLADE (crimson plasma greatsword with obsidian hex hilt)
export function makeInfernalHexblade() {
  const g = new THREE.Group();
  const obsidian = mat([0.14, 0.11, 0.16], [0.05, 0.02, 0.06]);
  const gold = mat([0.95, 0.72, 0.22], [0.45, 0.3, 0.06]);
  const crimson = mat([1.0, 0.14, 0.16], [0.95, 0.18, 0.12], { transparent: true, opacity: 0.92 });
  const core = mat([1.0, 0.76, 0.32], [1.0, 0.62, 0.18]);
  // Pommel + grip
  box(g, 0.09, 0.08, 0.09, gold, [0, -0.14, 0]);
  box(g, 0.055, 0.28, 0.055, obsidian, [0, 0.02, 0]);
  // Hexagonal obsidian + gold crossguard with swept prongs
  box(g, 0.34, 0.07, 0.11, obsidian, [0, 0.18, 0]);
  box(g, 0.26, 0.09, 0.08, gold, [0, 0.2, 0]);
  for (const s of [-1, 1]) {
    box(g, 0.08, 0.16, 0.06, obsidian, [s * 0.18, 0.25, 0], [0, 0, -s * 0.35]);
    box(g, 0.04, 0.12, 0.04, crimson, [s * 0.14, 0.24, 0], [0, 0, -s * 0.22]);
  }
  // Glowing crimson energy blade + molten rune core
  const blade = new THREE.Group();
  box(blade, 0.16, 1.05, 0.026, crimson, [0, 0.76, 0]);
  // Jagged energy teeth along both edges
  for (let i = 0; i < 4; i++) {
    const y = 0.38 + i * 0.22;
    box(blade, 0.23 - i * 0.015, 0.07, 0.022, crimson, [0, y, 0], [0, 0, 0.12 * (i % 2 ? 1 : -1)]);
  }
  // Pointed plasma tip
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 4), crimson);
  tip.rotation.y = Math.PI / 4;
  tip.position.set(0, 1.4, 0);
  blade.add(tip);
  // Glowing golden hex-rune spine down the center
  box(blade, 0.04, 0.96, 0.036, core, [0, 0.74, 0]);
  for (let i = 0; i < 5; i++) {
    box(blade, 0.085, 0.045, 0.04, core, [0, 0.36 + i * 0.18, 0], [0, 0, Math.PI / 4]);
  }
  g.add(blade);
  g.userData = { blade };
  return g;
}

export function makeHexCell() {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.42, 6),
    mat([1.0, 0.16, 0.18], [0.95, 0.18, 0.14], { transparent: true, opacity: 0.9 })
  );
  g.add(shell);
  for (const y of [-0.22, 0.22]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.07, 6), mat([0.2, 0.16, 0.22], [0.06, 0.04, 0.08]));
    cap.position.y = y;
    g.add(cap);
  }
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), mat([1, 0.85, 0.35], [1, 0.7, 0.2]));
  g.add(core);
  return g;
}

// 3. ZOMBIE MUTATED FARM ANIMALS (ZOM-COW, MUTANT CLUCKER, SLUDGE HOG)
export function makeZomCow() {
  const g = new THREE.Group(), mats = [];
  const body = new THREE.Group();
  g.add(body);
  // Decayed olive-green spotted torso + exposed rib stripes
  part(body, new THREE.BoxGeometry(0.95, 0.72, 1.38), [0.42, 0.56, 0.34], { pos: [0, 0.98, 0], mats });
  part(body, new THREE.BoxGeometry(0.99, 0.32, 0.45), [0.16, 0.22, 0.14], { pos: [0, 1.06, -0.22], mats });
  part(body, new THREE.BoxGeometry(0.99, 0.26, 0.35), [0.18, 0.24, 0.15], { pos: [0, 0.94, 0.32], mats });
  // Exposed bone ribs on sides
  for (let i = 0; i < 3; i++) {
    part(body, new THREE.BoxGeometry(1.03, 0.08, 0.09), [0.9, 0.88, 0.78], { pos: [0, 0.98, -0.18 + i * 0.22], mats });
  }
  // Head, snout, glowing lime eyes, crooked horns, drooping tongue
  const head = new THREE.Group();
  head.position.set(0, 1.25, 0.82);
  body.add(head);
  part(head, new THREE.BoxGeometry(0.56, 0.52, 0.58), [0.38, 0.52, 0.3], { pos: [0, 0, 0], mats });
  part(head, new THREE.BoxGeometry(0.46, 0.28, 0.26), [0.68, 0.52, 0.54], { pos: [0, -0.12, 0.32], mats });
  part(head, new THREE.BoxGeometry(0.14, 0.24, 0.08), [0.88, 0.26, 0.44], { pos: [0.06, -0.32, 0.36], rot: [0.2, 0, -0.25], mats });
  for (const s of [-1, 1]) {
    part(head, new THREE.BoxGeometry(0.12, 0.12, 0.08), [0.55, 1.0, 0.15], { emissive: [0.45, 0.95, 0.1], pos: [s * 0.16, 0.1, 0.29], mats });
    part(head, new THREE.ConeGeometry(0.07, 0.34, 5), [0.88, 0.84, 0.66], { pos: [s * 0.3, 0.3, 0.04], rot: [0.25, 0, -s * 0.55], mats });
  }
  // Four sturdy zombie hooves
  const legs = [];
  for (const sx of [-0.32, 0.32]) {
    for (const sz of [-0.46, 0.46]) {
      const lg = new THREE.Group();
      lg.position.set(sx, 0.62, sz);
      part(lg, new THREE.BoxGeometry(0.22, 0.62, 0.22), [0.34, 0.46, 0.26], { pos: [0, -0.31, 0], mats });
      part(lg, new THREE.BoxGeometry(0.24, 0.14, 0.24), [0.14, 0.12, 0.1], { pos: [0, -0.55, 0], mats });
      body.add(lg);
      legs.push(lg);
    }
  }
  g.userData = { mats, body, head, legs, w25: 'zomcow' };
  return g;
}

export function makeMutCluck() {
  const g = new THREE.Group(), mats = [];
  const body = new THREE.Group();
  g.add(body);
  // Rotten green-white feathered body
  part(body, new THREE.BoxGeometry(0.52, 0.48, 0.64), [0.62, 0.74, 0.44], { pos: [0, 0.62, 0], mats });
  // Jagged mutant comb + triple glowing eyes + beak
  const head = new THREE.Group();
  head.position.set(0, 0.98, 0.26);
  body.add(head);
  part(head, new THREE.BoxGeometry(0.32, 0.32, 0.32), [0.54, 0.68, 0.38], { pos: [0, 0, 0], mats });
  part(head, new THREE.BoxGeometry(0.08, 0.2, 0.24), [0.85, 0.14, 0.22], { emissive: [0.35, 0.05, 0.08], pos: [0, 0.22, -0.02], mats });
  part(head, new THREE.ConeGeometry(0.08, 0.24, 4), [0.95, 0.72, 0.18], { pos: [0, -0.02, 0.24], rot: [Math.PI / 2, 0, 0], mats });
  // Three glowing eyes!
  for (const [ex, ey] of [[-0.09, 0.06], [0.09, 0.06], [0, 0.13]]) {
    part(head, new THREE.BoxGeometry(0.07, 0.07, 0.06), [0.7, 1.0, 0.15], { emissive: [0.6, 0.95, 0.1], pos: [ex, ey, 0.15], mats });
  }
  // Flapping tattered wings
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(s * 0.28, 0.66, 0);
    part(w, new THREE.BoxGeometry(0.36, 0.08, 0.38), [0.46, 0.62, 0.32], { pos: [s * 0.16, 0, 0], mats });
    body.add(w);
    wings.push(w);
  }
  // Clawed legs
  for (const s of [-0.14, 0.14]) {
    part(body, new THREE.BoxGeometry(0.08, 0.38, 0.08), [0.85, 0.64, 0.16], { pos: [s, 0.2, 0], mats });
    part(body, new THREE.BoxGeometry(0.16, 0.06, 0.24), [0.85, 0.64, 0.16], { pos: [s, 0.03, 0.06], mats });
  }
  g.userData = { mats, body, head, wings, w25: 'mutcluck' };
  return g;
}

export function makeSludgeHog() {
  const g = new THREE.Group(), mats = [];
  const body = new THREE.Group();
  g.add(body);
  // Hulking purple-green mutated pig body
  part(body, new THREE.BoxGeometry(0.88, 0.68, 1.18), [0.58, 0.42, 0.56], { pos: [0, 0.78, 0], mats });
  // Glowing toxic pustules across the back!
  const pustules = [];
  for (const [px, py, pz, r] of [[-0.22, 1.15, -0.2, 0.16], [0.24, 1.18, 0.12, 0.19], [0, 1.2, -0.36, 0.14], [-0.16, 1.14, 0.34, 0.15]]) {
    const p = part(body, new THREE.SphereGeometry(r, 7, 6), [0.48, 0.98, 0.2], { emissive: [0.38, 0.85, 0.12], pos: [px, py, pz], mats });
    pustules.push(p);
  }
  // Snout + curved tusks + glowing eyes
  part(body, new THREE.BoxGeometry(0.62, 0.48, 0.44), [0.52, 0.38, 0.5], { pos: [0, 0.82, 0.7], mats });
  part(body, new THREE.BoxGeometry(0.36, 0.24, 0.2), [0.76, 0.52, 0.62], { pos: [0, 0.72, 0.96], mats });
  for (const s of [-1, 1]) {
    part(body, new THREE.BoxGeometry(0.11, 0.11, 0.07), [0.65, 1.0, 0.18], { emissive: [0.55, 0.95, 0.12], pos: [s * 0.18, 0.94, 0.91], mats });
    part(body, new THREE.ConeGeometry(0.055, 0.26, 5), [0.95, 0.92, 0.78], { pos: [s * 0.24, 0.72, 0.98], rot: [-0.4, 0, -s * 0.35], mats });
  }
  // Stubby legs
  for (const sx of [-0.3, 0.3]) {
    for (const sz of [-0.38, 0.38]) {
      part(body, new THREE.BoxGeometry(0.2, 0.44, 0.2), [0.44, 0.32, 0.42], { pos: [sx, 0.22, sz], mats });
    }
  }
  g.userData = { mats, body, pustules, w25: 'sludgehog' };
  return g;
}

for (const [t, fn] of [['zomcow', makeZomCow], ['mutcluck', makeMutCluck], ['sludgehog', makeSludgeHog]]) {
  const i = ENEMY_TYPES.indexOf(t);
  if (i >= 0) ENEMY_BUILDERS[i] = fn;
}

// 4. BARNYARD PROPS (Hay Bales + Lounge Barnyard Signpost)
function makeHayBale() {
  const g = new THREE.Group();
  const hay = mat([0.86, 0.72, 0.24], [0.22, 0.18, 0.05]);
  const rope = mat([0.38, 0.24, 0.12]);
  box(g, 1.3, 0.85, 0.95, hay, [0, 0.425, 0]);
  box(g, 1.34, 0.07, 0.98, rope, [0, 0.26, 0]);
  box(g, 1.34, 0.07, 0.98, rope, [0, 0.62, 0]);
  return g;
}

function makeBarnyardSign() {
  const g = new THREE.Group();
  const wood = mat([0.46, 0.28, 0.14], [0.1, 0.06, 0.03]);
  const barn = mat([0.74, 0.16, 0.14], [0.28, 0.05, 0.04]);
  const glow = mat([0.55, 1.0, 0.24], [0.42, 0.85, 0.14]);
  box(g, 0.14, 1.7, 0.14, wood, [0, 0.85, 0]);
  box(g, 1.15, 0.52, 0.1, barn, [0, 1.48, 0]);
  box(g, 1.2, 0.08, 0.12, wood, [0, 1.75, 0]);
  box(g, 0.24, 0.24, 0.14, glow, [0, 1.48, 0.03]);
  // Mini hay bale at base
  const hb = makeHayBale();
  hb.scale.setScalar(0.55);
  hb.position.set(0.42, 0, 0.1);
  g.add(hb);
  return g;
}

// 5. INFINITE HIVE DOMAIN DOME + FIRST-PERSON HAND SEAL
function makeDomainDome(radius = 15) {
  const g = new THREE.Group();
  // Translucent dark-violet geodesic barrier sphere
  const domeMat = new THREE.MeshBasicMaterial({
    color: 0x3b1270,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, 2), domeMat);
  g.add(dome);
  // Wireframe golden honeycomb lattice overlay
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0xffc83c,
    wireframe: true,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * 0.99, 1), wireMat);
  g.add(wire);
  // Two counter-rotating sacred halo rings overhead
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffd24c,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ringA = new THREE.Mesh(new THREE.RingGeometry(radius * 0.42, radius * 0.47, 18), ringMat);
  ringA.rotation.x = Math.PI / 2;
  ringA.position.y = 4.5;
  g.add(ringA);
  const ringB = new THREE.Mesh(new THREE.RingGeometry(radius * 0.68, radius * 0.72, 6), ringMat);
  ringB.rotation.x = Math.PI / 2;
  ringB.position.y = 5.4;
  g.add(ringB);
  // Floating glowing hex runes orbiting inside
  const runes = new THREE.Group();
  const rMat = new THREE.MeshBasicMaterial({ color: 0xd078ff, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), rMat);
    rune.position.set(Math.cos(a) * (radius * 0.55), 2.4 + (i % 2) * 1.1, Math.sin(a) * (radius * 0.55));
    runes.add(rune);
  }
  g.add(runes);
  g.userData = { dome, wire, ringA, ringB, runes };
  return g;
}

function makeDomainHands() {
  const g = new THREE.Group();
  const glove = mat([0.96, 0.78, 0.25], [0.35, 0.26, 0.06]);
  const aura = mat([0.78, 0.35, 1.0], [0.78, 0.32, 1.0], { transparent: true, opacity: 0.75 });
  // Two crossed mystic hand-seal gloves + glowing violet sigil orb between them
  box(g, 0.07, 0.14, 0.04, glove, [-0.06, -0.02, 0], [0.2, 0.3, -0.35]);
  box(g, 0.07, 0.14, 0.04, glove, [0.06, -0.02, 0], [0.2, -0.3, 0.35]);
  const sigil = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), aura);
  sigil.position.set(0, 0.02, -0.03);
  g.add(sigil);
  g.userData = { sigil };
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
  if (!cands.length) return { x: map.spawn.x - 3.6, y: map.spawn.y || 0, z: map.spawn.z - 2.6 };
  return cands[Math.floor(R() * cands.length)];
}

// ================= client =================
const CUR = { g: null };

export function installWishBatch25Client(Game, UI) {
  const P = Game.prototype;
  const o = {
    resetFeatureRun: P.resetFeatureRun,
    onFloor: P.onFloor,
    update: P.update,
    updateWeapon: P.updateWeapon,
    updateCamera: P.updateCamera,
    updateEntities: P.updateEntities,
    interact: P.interact,
    toggleSaber: P.toggleSaber,
    giveSidearm: P.giveSidearm,
    updateSidearm: P.updateSidearm,
    orbMesh: P.orbMesh,
    onWishOrb: P.onWishOrb,
    onFeatureEvent: P.onFeatureEvent,
    inputState: P.inputState,
    dmgMul: P.dmgMul,
    sendHits: P.sendHits,
  };
  const tone = (g, a) => { if (g.sound && g.sound.tone) g.sound.tone(a); };

  Object.defineProperties(P, Object.getOwnPropertyDescriptors({
    resetFeatureRun() {
      o.resetFeatureRun.call(this);
      this.hexCharges = W25.hexblade.maxCharges;
      this.domainCharge = W25.domain.maxCharge; // starts ready so players can experience it immediately
      this.domainSealT = 0;
      this.w25Domains = [];
      this.w25FarmNext = -1;
      W25S.forceFloor = -1;
    },

    clearW25Props() {
      if (this.entityRoot) {
        if (this.w25BackfireStand && this.w25BackfireStand.mesh) this.entityRoot.remove(this.w25BackfireStand.mesh);
        if (this.w25HexStand && this.w25HexStand.mesh) this.entityRoot.remove(this.w25HexStand.mesh);
        if (this.w25FarmSign && this.w25FarmSign.mesh) this.entityRoot.remove(this.w25FarmSign.mesh);
        for (const h of this.w25HayBales || []) if (h) this.entityRoot.remove(h);
        for (const d of this.w25Domains || []) if (d.mesh) this.entityRoot.remove(d.mesh);
      }
      this.w25BackfireStand = null;
      this.w25HexStand = null;
      this.w25FarmSign = null;
      this.w25HayBales = [];
      this.w25Domains = [];
    },

    onFloor(msg) {
      o.onFloor.call(this, msg);
      this.clearW25Props();
      // Refill Infernal Hexblade charges on every new floor
      this.hexCharges = W25.hexblade.maxCharges;
      const map = this.world && this.world.map;
      if (!map || !this.entityRoot) return;
      if (this.w25FarmNext === map.floor) {
        this.w25FarmNext = -1;
        W25S.forceFloor = -1;
      }
      // Blighted Barnyard announcement + decorative hay bales in rooms
      if (map.barnyard && this.wishOn('barnyard')) {
        this.ui.banner('BLIGHTED BARNYARD FLOOR! WATCH OUT FOR ZOMBIE MUTATED FARM ANIMALS!', 4.5);
        const R = rng(((map.seed >>> 0) ^ 0x48415942) + (map.floor || 1) * 313);
        const bales = [];
        for (let rn = 1; rn < (map.rooms ? map.rooms.length : 0); rn++) {
          const rm = map.rooms[rn];
          if (R() > 0.65) continue;
          const cx = (rm.x + 1 + Math.floor(R() * Math.max(1, rm.w - 2)) + 0.5) * T;
          const cz = (rm.y + 1 + Math.floor(R() * Math.max(1, rm.h - 2)) + 0.5) * T;
          const k = Math.floor(cz / T) * W + Math.floor(cx / T);
          if (map.type[k] !== FLOOR || propUnder(map, cx, cz, 1.8) >= 0) continue;
          const hb = makeHayBale();
          hb.position.set(cx, map.fh[k] || 0, cz);
          hb.rotation.y = R() * Math.PI * 2;
          this.entityRoot.add(hb);
          bales.push(hb);
        }
        this.w25HayBales = bales;
      }

      // Place Honey Lounge stands avoiding Batch 23 stands & existing props
      const avoid = [];
      if (this.w23CheeseWheel) avoid.push(this.w23CheeseWheel);
      if (this.w23GunStand) avoid.push(this.w23GunStand);
      if (this.w23Tank) avoid.push(this.w23Tank);

      // 1. Backfire Bazooka hazard rack
      if (this.wishOn('backfire')) {
        const sp = findLoungeSpot(map, 0x42415a30, avoid);
        if (sp) {
          avoid.push(sp);
          const stand = new THREE.Group();
          box(stand, 0.72, 0.7, 0.72, mat([0.2, 0.2, 0.22]), [0, 0.35, 0]);
          box(stand, 0.76, 0.1, 0.76, mat([0.98, 0.82, 0.1], [0.42, 0.34, 0.04]), [0, 0.68, 0]);
          const baz = makeBackfireBazooka();
          baz.scale.setScalar(1.35);
          baz.position.set(0, 1.15, 0);
          stand.add(baz);
          stand.position.set(sp.x, sp.y, sp.z);
          this.entityRoot.add(stand);
          this.w25BackfireStand = { x: sp.x, y: sp.y, z: sp.z, mesh: stand, item: baz };
        }
      }

      // 2. Infernal Hexblade obsidian altar
      if (this.wishOn('hexblade')) {
        const sp = findLoungeSpot(map, 0x48455842, avoid);
        if (sp) {
          avoid.push(sp);
          const stand = new THREE.Group();
          box(stand, 0.7, 0.68, 0.7, mat([0.14, 0.1, 0.16], [0.06, 0.02, 0.08]), [0, 0.34, 0]);
          box(stand, 0.56, 0.06, 0.56, mat([1.0, 0.18, 0.16], [0.8, 0.14, 0.12]), [0, 0.71, 0]);
          const sw = makeInfernalHexblade();
          sw.scale.setScalar(1.1);
          sw.position.set(0, 0.92, 0);
          sw.rotation.z = -0.22;
          stand.add(sw);
          stand.position.set(sp.x, sp.y, sp.z);
          this.entityRoot.add(stand);
          this.w25HexStand = { x: sp.x, y: sp.y, z: sp.z, mesh: stand, item: sw };
        }
      }

      // 3. Blighted Barnyard Signpost (queues next floor as Blighted Barnyard)
      if (this.wishOn('barnyard') && map.floor >= 1 && !map.city) {
        const sp = findLoungeSpot(map, 0x4641524d, avoid);
        if (sp) {
          avoid.push(sp);
          const sign = makeBarnyardSign();
          sign.position.set(sp.x, sp.y, sp.z);
          this.entityRoot.add(sign);
          this.w25FarmSign = { x: sp.x, y: sp.y, z: sp.z, mesh: sign };
        }
      }
    },

    giveSidearm(k) {
      if (k === 'hexblade') {
        this.hexCharges = W25.hexblade.maxCharges;
      }
      o.giveSidearm.call(this, k);
      if (k === 'backfire') {
        this.ui.banner('BACKFIRE BAZOOKA! WARNING: DO NOT PULL THE TRIGGER!', 3.5);
      } else if (k === 'hexblade') {
        this.ui.banner('INFERNAL HEXBLADE! 3 PLASMA CHARGES READY!', 3.5);
      }
    },

    // L cycles saber + every owned sidearm (including Backfire Bazooka & Infernal Hexblade)
    toggleSaber() {
      const hasNew = !!(this.sidearms && (this.sidearms.has('backfire') || this.sidearms.has('hexblade')));
      if (!hasNew) return o.toggleSaber.call(this);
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
      this.sound.play(next === 'none' ? 'ui' : next === 'hexblade' ? 'slash' : 'pump');
      this.ui.toast(next === 'none' ? 'CLASS WEAPON' : next === 'saber' ? 'LIGHT SABER' : SIDEARMS[next]);
    },

    // Allow firing Backfire Bazooka even if safe zone is active
    updateWeapon(dt) {
      if (this.sidearm === 'backfire' && !this.inTank && !this.riding && this.mode === 'play' && !this.dead && this.wishOn('backfire')) {
        this.sideCd = Math.max(0, (this.sideCd || 0) - dt);
        this.sideAnim = Math.max(0, (this.sideAnim || 0) - dt);
        const wantFire = this.mouseDown && this.locked && !this.chatOpen && !(this.casino && this.casino.open) && !(this.console && this.console.open) && !(this.micro && this.micro.open);
        if (wantFire && this.sideCd <= 0) this.fireBackfire();
        return;
      }
      return o.updateWeapon.call(this, dt);
    },

    updateSidearm(dt, wantFire) {
      if (this.sidearm === 'backfire') {
        this.sideCd = Math.max(0, (this.sideCd || 0) - dt);
        this.sideAnim = Math.max(0, (this.sideAnim || 0) - dt);
        if (wantFire && this.sideCd <= 0) this.fireBackfire();
        return;
      }
      if (this.sidearm === 'hexblade') {
        this.sideCd = Math.max(0, (this.sideCd || 0) - dt);
        this.sideAnim = Math.max(0, (this.sideAnim || 0) - dt);
        if (wantFire && this.sideCd <= 0) this.swingHexblade();
        return;
      }
      return o.updateSidearm.call(this, dt, wantFire);
    },

    fireBackfire() {
      if (!this.wishOn('backfire') || this.dead) return;
      this.sideCd = W25.backfire.cd;
      this.sideAnim = 0.35;
      this.landDip = Math.max(this.landDip || 0, 0.28);
      const o2 = this.eyePos ? this.eyePos() : this.mover.pos;
      const { fwd } = this.aim ? this.aim() : { fwd: { x: 0, y: 0, z: -1 } };
      // Tiny harmless white puff out the front, HUGE explosion straight in your face!
      if (this.particles) {
        this.particles.burst(o2.x + fwd.x * 0.9, o2.y + fwd.y * 0.9, o2.z + fwd.z * 0.9, 6, [0.95, 0.95, 0.95], 1.5, 0.08, 0.35);
        this.particles.burst(o2.x, o2.y, o2.z, 40, [1.0, 0.45, 0.12], 8.5, 0.18, 0.85);
      }
      if (this.fxBoom) this.fxBoom(o2.x, o2.y, o2.z, 2.6, [1.0, 0.38, 0.12], 0.45);
      if (this.mover && this.mover.vel) {
        this.mover.vel.x -= fwd.x * 14;
        this.mover.vel.y = Math.max(this.mover.vel.y || 0, 7);
        this.mover.vel.z -= fwd.z * 14;
      }
      this.sound.play('boom');
      // Comical whistle + sad trombone descending tones
      tone(this, { type: 'sine', f0: 780, f1: 220, dur: 0.16, vol: 0.08 });
      tone(this, { type: 'sawtooth', f0: 293, f1: 277, dur: 0.22, vol: 0.06, delay: 0.16 });
      tone(this, { type: 'sawtooth', f0: 261, f1: 205, dur: 0.38, vol: 0.07, delay: 0.4 });
      const line = BACKFIRE_LINES[Math.floor(Math.random() * BACKFIRE_LINES.length)];
      this.ui.banner(line, 4);
      this.toHost({ t: 'w25', s: 'backfire' }, true);
    },

    swingHexblade() {
      if (!this.wishOn('hexblade') || this.dead) return;
      const charged = (this.hexCharges || 0) > 0;
      this.sideCd = W25.hexblade.cd;
      this.sideAnim = 0.32;
      const o2 = this.eyePos ? this.eyePos() : this.mover.pos;
      const { fwd } = this.aim ? this.aim() : { fwd: { x: 0, y: 0, z: -1 } };
      if (charged) {
        this.hexCharges = Math.max(0, (this.hexCharges || 0) - 1);
        // Energetic forward lunge on charged plasma cleave
        if (this.mover && this.mover.vel) {
          this.mover.vel.x += fwd.x * W25.hexblade.lunge;
          this.mover.vel.z += fwd.z * W25.hexblade.lunge;
        }
        this.sound.play('slash');
        this.sound.play('boom');
        tone(this, { type: 'sawtooth', f0: 210, f1: 72, dur: 0.24, vol: 0.09 });
        tone(this, { type: 'triangle', f0: 640, f1: 180, dur: 0.18, vol: 0.06, delay: 0.03 });
        if (this.particles) {
          this.particles.burst(o2.x + fwd.x * 2.2, o2.y - 0.1, o2.z + fwd.z * 2.2, 34, [1.0, 0.2, 0.16], 7.5, 0.14, 0.65);
          this.particles.burst(o2.x + fwd.x * 2.5, o2.y, o2.z + fwd.z * 2.5, 16, [1.0, 0.78, 0.25], 5.5, 0.1, 0.5);
        }
        if (this.fxBoom) this.fxBoom(o2.x + fwd.x * 2.4, o2.y - 0.1, o2.z + fwd.z * 2.4, 2.2, [1.0, 0.18, 0.14], 0.28);
      } else {
        this.sound.play('thunk');
        this.ui.toast('HEXBLADE EMPTY! PICK UP A CRIMSON HEX-CELL OR CLEAR THE FLOOR');
      }

      // Collect enemies in front cleave arc
      const ids = [];
      const reach = charged ? W25.hexblade.reach : 3.0;
      const cone = charged ? W25.hexblade.cone : 0.45;
      for (const e of this.enemies ? this.enemies.values() : []) {
        if (e.goneT || !e.model) continue;
        const p = e.model.position;
        const def = ENEMIES[ENEMY_TYPES[e.type]];
        const dx = p.x - o2.x, dz = p.z - o2.z, d = Math.hypot(dx, dz);
        if (d > reach + ((def && def.radius) || 0.7) || Math.abs(p.y + 0.9 - o2.y) > 3.2) continue;
        if (d > 0.2 && (dx * fwd.x + dz * fwd.z) / d < cone) continue;
        ids.push(e.id);
        e.flash = 0.18;
      }
      if (ids.length) {
        this.toHost({ t: 'w25', s: 'hexcleave', ids, charged: charged ? 1 : 0, m: r2(this.dmgMul()) }, true);
        this.hitMarker = 0.26;
        if (charged) {
          this.hitstop = Math.max(this.hitstop || 0, 0.065);
          this.addStyle(35 * Math.min(3, ids.length), 'INFERNAL CLEAVE');
        }
      }
    },

    activateDomain() {
      if (!this.wishOn('domain') || this.mode !== 'play' || this.dead || !this.world || !this.mover) return false;
      const p = this.mover.pos;
      const map = this.world.map;
      const lounge = !!(map && map.roomOf && inLounge(map, p.x, p.z));
      if (!lounge && (this.domainCharge || 0) < W25.domain.maxCharge) {
        this.ui.toast(`DOMAIN CHARGING: ${Math.floor(this.domainCharge || 0)}% (SCORE KILLS TO CHARGE)`);
        return false;
      }
      if (!lounge) this.domainCharge = 0;
      this.domainSealT = 0.85;
      this.toHost({ t: 'w25', s: 'domain', x: r2(p.x), y: r2(p.y), z: r2(p.z), m: r2(this.dmgMul()) }, true);
      return true;
    },

    inOwnDomain() {
      if (!this.w25Domains || !this.w25Domains.length || !this.mover) return false;
      const p = this.mover.pos;
      return this.w25Domains.some((d) => isInsideDomain(d, p.x, p.z));
    },

    sendHits(hits, src) {
      if (hits && hits.size && this.wishOn('domain')) {
        this.domainCharge = addDomainCharge(this.domainCharge, hits.size * W25.domain.hitCharge);
      }
      return o.sendHits.call(this, hits, src);
    },

    inputState() {
      const r = o.inputState.call(this);
      if (!r) return r;
      if (this.wishOn('domain') && this.inOwnDomain()) {
        r.speedMul = (r.speedMul || 1) * W25.domain.speedMul;
      }
      return r;
    },

    dmgMul() {
      let m = o.dmgMul.call(this);
      if (this.wishOn('domain') && this.inOwnDomain()) m *= W25.domain.dmgMul;
      return m;
    },

    orbMesh(kind, v) {
      if (kind === WORB25.backfire) { const m = makeBackfireBazooka(); m.scale.multiplyScalar(1.3); return m; }
      if (kind === WORB25.hexblade) { const m = makeInfernalHexblade(); m.scale.multiplyScalar(1.0); return m; }
      if (kind === WORB25.hexcell) return makeHexCell();
      return o.orbMesh ? o.orbMesh.call(this, kind, v) : null;
    },

    onWishOrb(kind) {
      if (kind === WORB25.backfire) { this.giveSidearm('backfire'); return true; }
      if (kind === WORB25.hexblade) { this.giveSidearm('hexblade'); return true; }
      if (kind === WORB25.hexcell) {
        const before = this.hexCharges || 0;
        this.hexCharges = Math.min(W25.hexblade.maxCharges, before + 1);
        this.sound.play('orb');
        this.ui.toast(`CRIMSON HEX-CELL! HEXBLADE CHARGES: ${this.hexCharges}/${W25.hexblade.maxCharges}`);
        return true;
      }
      return o.onWishOrb ? o.onWishOrb.call(this, kind) : false;
    },

    interact() {
      if (this.mode === 'play' && !this.dead && this.world && this.mover && !this.inTank && !this.riding) {
        const p = this.mover.pos;
        if (this.w25BackfireStand && this.wishOn('backfire') && Math.hypot(this.w25BackfireStand.x - p.x, this.w25BackfireStand.z - p.z) < W25.backfire.near) {
          this.giveSidearm('backfire');
          return;
        }
        if (this.w25HexStand && this.wishOn('hexblade') && Math.hypot(this.w25HexStand.x - p.x, this.w25HexStand.z - p.z) < W25.hexblade.near) {
          this.giveSidearm('hexblade');
          return;
        }
        if (this.w25FarmSign && this.wishOn('barnyard') && Math.hypot(this.w25FarmSign.x - p.x, this.w25FarmSign.z - p.z) < W25.barnyard.near) {
          this.toHost({ t: 'w25', s: 'farmnext' }, true);
          this.sound.play('rank');
          return;
        }
      }
      return o.interact.call(this);
    },

    updateCamera(dt) {
      o.updateCamera.call(this, dt);
      const v = this.viewmodel;
      if (v && (this.sidearm === 'backfire' || this.sidearm === 'hexblade') && this.mode === 'play' && !this.dead && !this.riding && !this.inTank && !this.building) {
        if (!v.userData.side) v.userData.side = {};
        if (this.sidearm === 'backfire' && !v.userData.side.backfire) {
          const m = makeBackfireBazooka();
          m.scale.multiplyScalar(0.45);
          v.add(m);
          v.userData.side.backfire = m;
        }
        if (this.sidearm === 'hexblade' && !v.userData.side.hexblade) {
          const m = makeInfernalHexblade();
          m.scale.multiplyScalar(0.36);
          v.add(m);
          v.userData.side.hexblade = m;
        }
        const cur = this.sidearm;
        const m = v.userData.side[cur];
        for (const [id, sm] of Object.entries(v.userData.side)) sm.visible = id === cur;
        const hid = v.userData.sideHid || (v.userData.sideHid = new Set());
        for (const ch of v.children) if (ch.visible && !Object.values(v.userData.side).includes(ch)) { ch.visible = false; hid.add(ch); }
        if (m) {
          m.visible = true;
          if (cur === 'backfire') {
            const kick = (this.sideAnim || 0) / 0.35;
            m.position.set(0.14, -0.08 + kick * 0.05, -0.14 + kick * 0.14);
            m.rotation.set(kick * 0.45, -0.08, Math.sin(this.time * 4) * 0.03);
          } else {
            const sw = (this.sideAnim || 0) / 0.32;
            const swing = Math.sin(sw * Math.PI);
            m.position.set(0.16 - swing * 0.34, -0.22 + swing * 0.08, -0.22 - swing * 0.14);
            m.rotation.set(-0.25 - swing * 0.75, 0.25 + swing * 1.45, 0.22 + swing * 1.1);
            if (m.userData.blade) {
              m.userData.blade.visible = (this.hexCharges || 0) > 0;
            }
          }
        }
      }
      // First-person hand-seal gesture during Domain Expansion cast
      if (this.viewScene) {
        if ((this.domainSealT || 0) > 0 && this.mode === 'play' && !this.dead) {
          if (!this.w25SealMesh) {
            this.w25SealMesh = makeDomainHands();
            this.viewScene.add(this.w25SealMesh);
          }
          this.w25SealMesh.visible = true;
          const p = Math.sin(Math.min(1, (this.domainSealT || 0) / 0.85) * Math.PI);
          this.w25SealMesh.position.set(0, -0.24 + p * 0.14, -0.34);
          this.w25SealMesh.rotation.set(0, 0, Math.sin(this.time * 18) * 0.04);
          if (this.w25SealMesh.userData.sigil) {
            this.w25SealMesh.userData.sigil.rotation.y += dt * 10;
            this.w25SealMesh.userData.sigil.scale.setScalar(0.8 + p * 0.8);
          }
        } else if (this.w25SealMesh) {
          this.w25SealMesh.visible = false;
        }
      }
    },

    update(dt) {
      CUR.g = this;
      o.update.call(this, dt);
      if (this.domainSealT > 0) this.domainSealT = Math.max(0, this.domainSealT - dt);
      // Passive domain charge trickle during active dungeon combat
      if (this.mode === 'play' && !this.dead && this.world && this.wishOn('domain') && (!this.w25Domains || !this.w25Domains.length)) {
        if (this.enemies && this.enemies.size > 0) {
          this.domainCharge = addDomainCharge(this.domainCharge, W25.domain.passiveRate * dt);
        }
      }
      // Rotate Honey Lounge stands
      if (this.w25BackfireStand && this.w25BackfireStand.item) {
        this.w25BackfireStand.item.rotation.y += dt * 1.4;
        this.w25BackfireStand.item.position.y = 1.15 + Math.sin(this.time * 3.2) * 0.06;
      }
      if (this.w25HexStand && this.w25HexStand.item) {
        this.w25HexStand.item.rotation.y += dt * 1.8;
        this.w25HexStand.item.position.y = 0.92 + Math.sin(this.time * 4.0) * 0.07;
      }
      // Animate active Domain Expansion domes
      if (this.w25Domains && this.w25Domains.length) {
        const next = [];
        for (const d of this.w25Domains) {
          d.t -= dt;
          d.age = (d.age || 0) + dt;
          if (d.mesh) {
            const expand = Math.min(1, d.age / 0.45);
            const ease = 1 - Math.pow(1 - expand, 3);
            d.mesh.scale.setScalar(Math.max(0.05, ease));
            const u = d.mesh.userData || {};
            if (u.wire) u.wire.rotation.y += dt * 0.35;
            if (u.ringA) u.ringA.rotation.z += dt * 1.2;
            if (u.ringB) u.ringB.rotation.z -= dt * 0.85;
            if (u.runes) u.runes.rotation.y += dt * 0.9;
          }
          if (d.t <= 0) {
            if (d.mesh && this.entityRoot) this.entityRoot.remove(d.mesh);
          } else {
            next.push(d);
          }
        }
        this.w25Domains = next;
      }
    },

    updateEntities(dt) {
      o.updateEntities.call(this, dt);
      for (const e of this.enemies ? this.enemies.values() : []) {
        if (!e.model) continue;
        const u = e.model.userData || {};
        if (u.w25 === 'zomcow') {
          const t = this.time * 5.2 + e.id;
          if (u.body) u.body.rotation.z = Math.sin(t) * 0.07;
          if (u.head) u.head.rotation.x = Math.sin(t * 0.7) * 0.14;
          if (u.legs) u.legs.forEach((l, i) => { l.rotation.x = Math.sin(t + (i % 2 ? Math.PI : 0)) * 0.38; });
        } else if (u.w25 === 'mutcluck') {
          const t = this.time * 13 + e.id;
          if (u.body) u.body.position.y = Math.abs(Math.sin(t)) * 0.24;
          if (u.head) u.head.position.z = 0.26 + Math.sin(t * 1.3) * 0.08;
          if (u.wings) u.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (0.25 + Math.sin(t * 1.5) * 0.65); });
        } else if (u.w25 === 'sludgehog') {
          const t = this.time * 6 + e.id;
          if (u.body) u.body.rotation.z = Math.sin(t) * 0.08;
          if (u.pustules) u.pustules.forEach((p, i) => { p.scale.setScalar(0.88 + Math.sin(t * 1.6 + i) * 0.22); });
        }
      }
    },

    onFeatureEvent(m) {
      if (m && m.k === 'w25') {
        if (m.s === 'backfire') {
          if (this.fxBoom) this.fxBoom(m.x, m.y + 1.0, m.z, 2.5, [1.0, 0.4, 0.12], 0.4);
          if (this.particles) this.particles.burst(m.x, m.y + 1.0, m.z, 30, [1.0, 0.48, 0.14], 7, 0.15, 0.75);
          this.sound.play('boom');
          return true;
        }
        if (m.s === 'sludgepop') {
          if (this.particles) this.particles.burst(m.x, m.y + 0.8, m.z, 26, [0.48, 0.98, 0.2], 6.5, 0.14, 0.75);
          if (this.fxBoom) this.fxBoom(m.x, m.y + 0.7, m.z, 2.2, [0.45, 0.95, 0.18], 0.3);
          this.sound.play('splat');
          if (m.by === this.myId) this.addStyle(16, 'SLUDGE POP');
          return true;
        }
        if (m.s === 'farmnext') {
          this.w25FarmNext = m.f;
          W25S.forceFloor = m.f;
          this.ui.banner(`NEXT FLOOR SET TO BLIGHTED BARNYARD (FLOOR ${m.f})!`, 3.5);
          return true;
        }
        if (m.s === 'domkill' && m.pid === this.myId && this.wishOn('domain')) {
          this.domainCharge = addDomainCharge(this.domainCharge, W25.domain.killCharge);
          return true;
        }
        if (m.s === 'domstart') {
          const mesh = this.entityRoot ? makeDomainDome(m.r || W25.domain.radius) : null;
          if (mesh && this.entityRoot) {
            mesh.position.set(m.x, m.y, m.z);
            this.entityRoot.add(mesh);
          }
          (this.w25Domains = this.w25Domains || []).push({
            id: m.id, x: m.x, y: m.y, z: m.z, r: m.r || W25.domain.radius, t: m.dur || W25.domain.dur, age: 0, mesh,
          });
          // Resonant mystic gong + crystalline harmonic chord
          tone(this, { type: 'sine', f0: 110, f1: 72, dur: 0.9, vol: 0.1 });
          tone(this, { type: 'triangle', f0: 330, f1: 495, dur: 0.45, vol: 0.06, delay: 0.06 });
          tone(this, { type: 'triangle', f0: 660, f1: 880, dur: 0.5, vol: 0.05, delay: 0.14 });
          this.ui.banner('DOMAIN EXPANSION: INFINITE HIVE SANCTUM!', 3.8);
          if (m.by === this.myId) this.addStyle(45, 'DOMAIN EXPANSION');
          return true;
        }
        if (m.s === 'domhit') {
          for (const [, tx, ty, tz] of m.targets || []) {
            if (this.particles && this.particles.tracer) {
              this.particles.tracer(tx + (Math.random() - 0.5) * 1.4, ty + 6.5, tz + (Math.random() - 0.5) * 1.4, tx, ty, tz);
            }
            if (this.particles) this.particles.burst(tx, ty, tz, 8, [1.0, 0.78, 0.25], 4, 0.09, 0.4);
          }
          tone(this, { type: 'triangle', f0: 760, f1: 420, dur: 0.09, vol: 0.04 });
          return true;
        }
        if (m.s === 'domend') {
          if (this.w25Domains) {
            const idx = this.w25Domains.findIndex((d) => d.id === m.id);
            if (idx >= 0) {
              const d = this.w25Domains[idx];
              if (d.mesh && this.entityRoot) this.entityRoot.remove(d.mesh);
              this.w25Domains.splice(idx, 1);
            }
          }
          if (this.particles) this.particles.burst(m.x, m.y + 2.0, m.z, 36, [0.82, 0.45, 1.0], 9, 0.16, 0.85);
          if (this.fxBoom) this.fxBoom(m.x, m.y + 1.2, m.z, 5.5, [0.78, 0.35, 1.0], 0.4);
          tone(this, { type: 'sawtooth', f0: 920, f1: 180, dur: 0.25, vol: 0.07 });
          return true;
        }
        return true;
      }
      return o.onFeatureEvent.call(this, m);
    },
  }));

  // Keyboard shortcut for Domain Expansion (=)
  if (typeof document !== 'undefined' && !P.__w25keys) {
    P.__w25keys = true;
    document.addEventListener('keydown', (e) => {
      const g = CUR.g;
      if (!g || e.repeat || g.mode !== 'play' || !g.locked || g.chatOpen || g.wishOpen || (g.casino && g.casino.open) || (g.console && g.console.open) || (g.micro && g.micro.open)) return;
      if (e.code === 'Equal' && g.wishOn('domain')) {
        e.preventDefault();
        g.activateDomain();
      }
    });
  }

  // HUD indicators for Batch 25
  if (UI) {
    const U = UI.prototype;
    const draw = U.draw;
    U.draw = function (dt) {
      draw.call(this, dt);
      const g = this.g;
      if (!g || g.mode !== 'play' || !g.world || this.screen) return;
      const ctx = this.ctx, Wd = this.W, Hd = this.H, cx = Math.floor(Wd / 2), cy = Math.floor(Hd / 2);

      // Subtle violet-gold border shimmer while inside an active Infinite Hive Domain
      if (g.wishOn('domain') && g.inOwnDomain && g.inOwnDomain()) {
        ctx.strokeStyle = 'rgba(216, 130, 255, 0.55)';
        ctx.lineWidth = 3;
        ctx.strokeRect(2, 2, Wd - 4, Hd - 4);
        const activeDom = (g.w25Domains || [])[0];
        if (activeDom) {
          drawText(ctx, `INFINITE HIVE DOMAIN  ${Math.max(0, activeDom.t).toFixed(1)}S`, cx, 22, '#e8a8ff', 1, 'center');
        }
      }

      if (g.dead || (g.casino && g.casino.open) || !g.mover) return;
      const p = g.mover.pos;

      // Context prompts for Honey Lounge stands
      if (!g.inTank && !g.riding) {
        if (g.w25BackfireStand && g.wishOn('backfire') && Math.hypot(g.w25BackfireStand.x - p.x, g.w25BackfireStand.z - p.z) < W25.backfire.near) {
          drawText(ctx, '[E] TAKE BACKFIRE BAZOOKA (DANGER!)', cx, cy + 44, '#ffd040', 1, 'center');
        } else if (g.w25HexStand && g.wishOn('hexblade') && Math.hypot(g.w25HexStand.x - p.x, g.w25HexStand.z - p.z) < W25.hexblade.near) {
          drawText(ctx, '[E] CLAIM INFERNAL HEXBLADE', cx, cy + 44, '#ff4848', 1, 'center');
        } else if (g.w25FarmSign && g.wishOn('barnyard') && Math.hypot(g.w25FarmSign.x - p.x, g.w25FarmSign.z - p.z) < W25.barnyard.near) {
          drawText(ctx, '[E] NEXT FLOOR: BLIGHTED BARNYARD', cx, cy + 44, '#8cff58', 1, 'center');
        }
      }

      // Equipped sidearm HUD indicators
      if (g.sidearm === 'backfire' && !g.inTank) {
        drawSmall(ctx, 'BACKFIRE BAZOOKA [DO NOT FIRE]', Wd - 6, Hd - 18, '#ffd040', 'right');
      } else if (g.sidearm === 'hexblade' && !g.inTank) {
        const ch = Math.max(0, Math.min(W25.hexblade.maxCharges, g.hexCharges || 0));
        const pips = '#'.repeat(ch) + '-'.repeat(W25.hexblade.maxCharges - ch);
        drawSmall(ctx, `INFERNAL HEXBLADE [${pips}]`, Wd - 6, Hd - 18, ch > 0 ? '#ff4848' : '#888090', 'right');
      }

      // Domain Expansion charge indicator
      if (g.wishOn('domain')) {
        const pct = Math.floor(Math.max(0, Math.min(100, g.domainCharge || 0)));
        const ready = pct >= 100;
        const txt = ready ? '[=] DOMAIN EXPANSION READY!' : `DOMAIN [=] ${pct}%`;
        drawSmall(ctx, txt, 6, Hd - 28, ready ? '#e8a8ff' : '#9c88c4', 'left');
      }
    };
  }
}
