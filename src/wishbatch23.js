// WISHES, BATCH 23 (from the Petition Bee board, 2026-12-04):
//   Seiru             SNACKLAND FLOOR & CHOCO HAT: pastel frosted candy floor theme with Gummy Golems and
//                     snack-frosted monsters. Clearing a Snackland floor unlocks and equips the CHOCO HAT!
//   soujaboy1977      CHEESE: giant spinning Swiss cheese wheel in the Honey Lounge, cheese wedge drops from
//                     foes (+12 HP and CHEESED UP speed/fire boost), and press - to toss a bouncing cheese wedge
//   soujaboy1977      M1A2 ABRAMS TANK: drivable main battle tank in the lounge/floors (or press \ to summon).
//                     Press E to hop in/out, crush foes with treads, take 60% less damage, and fire 120mm HE shells
//   Twin              BOSS MINIGAME INVULNERABILITY: while fighting a boss, playing a minigame (microgame or
//                     wire puzzle) makes you completely invulnerable with a MINIGAME SHIELD indicator
//   henribaur         A GUN: a plain, honest, reliable pistol sidearm ("A GUN" on the slide) that drops from foes
//                     and sits on a stand in the Honey Lounge; cycle it with L
//   aeydanbartlett30  THE FLUSH FIEND: an original porcelain singing-bowl enemy with a bobbing shaded bee head
//                     popping out of the bowl, lobbing water-flush blobs and exploding in bubbles when defeated
//   offmylawn         MOBILE CONTROLS & RESPONSIVE UI: end-to-end mobile touch controls (portrait + landscape,
//                     collapsible toolbar, tap-to-click menus) and responsive UI scaling across all screen sizes
import * as THREE from 'three';
import { ENEMIES, ENEMY_TYPES, HATS } from './data.js';
import { ENEMY_BUILDERS, part } from './models.js';
import { MAP_HOOKS, T, W, H as MH, WALL, FLOOR, inLounge, propUnder, spawnSlot, raycastLevel } from './mapgen.js';
import { retroMaterial, pixelTexture } from './retro.js';
import { drawText, drawSmall } from './font.js';
import { WISH_FEATURES, WISH_OFF, SIDEARMS } from './wishbatch1.js';
import { BINDABLE } from './wishbatch5.js';
import { CLASSIC } from './wishbatch6.js';

const r2 = (v) => Math.round(v * 100) / 100;
function rng(seed) { let s = (seed ^ 0x9e3779b9) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const WORB23 = { cheese: -23, agun: -24 };

export const W23 = {
  snackland: { from: 1, chance: 0.22, gummyChance: 0.35, baseGummy: 0.03 },
  cheese: { drop: 0.09, bossDrop: 0.6, heal: 12, boostSec: 12, speedMul: 1.15, rofMul: 1.15, throwCd: 0.9, throwDmg: 28, throwSpeed: 24, near: 2.7 },
  abrams: { speedMul: 1.25, armorMul: 0.4, shellCd: 1.1, shellDmg: 140, splashR: 5.5, range: 95, ramDmg: 48, ramSpeed: 5.5, floorChance: 0.45, near: 3.4, perFloor: 0.14 },
  agun: { cd: 0.24, dmg: 42, range: 85, perFloor: 0.14, drop: [0.25, 0.15, 0.1, 0.015], near: 2.4 },
  flushfiend: { from: 1, chance: 0.05, push: 8.5 },
  mobile: { minPortraitFov: 62, maxPortraitFov: 112 },
};

export const WISH23_FEATURES = [
  { id: 'snackland', name: 'SNACKLAND FLOOR + CHOCO HAT', by: 'SEIRU' },
  { id: 'cheese', name: 'CHEESE (- TO THROW)', by: 'SOUJABOY1977' },
  { id: 'abrams', name: 'M1A2 ABRAMS TANK (\\ SUMMON)', by: 'SOUJABOY1977' },
  { id: 'bossminigame', name: 'BOSS MINIGAME INVULNERABILITY', by: 'TWIN' },
  { id: 'agun', name: 'A GUN (L SIDEARM)', by: 'HENRIBAUR' },
  { id: 'flushfiend', name: 'THE FLUSH FIEND', by: 'AEYDANBARTLETT30' },
  { id: 'mobileui', name: 'MOBILE CONTROLS + RESPONSIVE UI', by: 'OFFMYLAWN' },
];
for (const f of WISH23_FEATURES) if (!WISH_FEATURES.some((x) => x.id === f.id)) WISH_FEATURES.push(f);

const W23_BINDS = [
  ['CHEESE', 'Minus'],
  ['M1A2 TANK', 'Backslash'],
];
for (const b of W23_BINDS) if (!BINDABLE.some((x) => x[1] === b[1])) BINDABLE.push(b);

SIDEARMS.agun = 'A GUN';

export const CHEESE_LINES = [
  'GOUDA CALL! +12 HP AND CHEESED UP!',
  'BRIE-LLIANT! +12 HP AND +15% SPEED!',
  'UN-BRIE-LIEVABLE! 100% GRADE-A HIVE SWISS (+12 HP)',
  'CHEDDAR THAN EVER! CHEESED UP FOR 12S!',
  'MAXIMUM CHEESE ACHIEVED! (+12 HP)',
];

export const SNACK_THEME = {
  name: 'SNACKLAND',
  wall: [0.95, 0.62, 0.78],
  floor: [0.98, 0.88, 0.72],
  ceil: [0.68, 0.92, 0.86],
  plat: [0.85, 0.55, 0.35],
  fog: [0.96, 0.72, 0.84],
  ambient: [0.76, 0.66, 0.72],
  torch: [1.0, 0.88, 0.55],
};

// ================= pure helpers (unit tested) =================
export function isSnackland(seed, floor) {
  if (floor < W23.snackland.from || WISH_OFF.has('snackland')) return false;
  return rng((((seed >>> 0) ^ 0x534e4143) + floor * 3571) >>> 0)() < W23.snackland.chance;
}

export function snacklandMaps(map) {
  if (!map || !map.rooms || map.floor < 1 || map.city || map.grind || map.summit || (CLASSIC && CLASSIC.on)) return;
  map.snackland = isSnackland(map.seed, map.floor);
  if (map.snackland) map.theme = SNACK_THEME;
}
if (!MAP_HOOKS.includes(snacklandMaps)) MAP_HOOKS.push(snacklandMaps);

export function hasActiveBoss(sim) {
  if (!sim) return false;
  if (sim.stage === 'boss') return true;
  if (sim.enemies) {
    for (const e of sim.enemies.values()) {
      if (e && (e.isBoss || (e.def && e.def.boss))) return true;
    }
  }
  return false;
}

export function isBossMinigameProtected(sim, p) {
  if (!sim || !p || !p.inMinigame) return false;
  if (sim.wishOn && !sim.wishOn('bossminigame')) return false;
  return hasActiveBoss(sim);
}

export function aGunDamage(floor = 1, dmgMul = 1) {
  const scale = 1 + Math.max(0, (floor || 1) - 1) * W23.agun.perFloor;
  return Math.round(W23.agun.dmg * scale * Math.max(0.1, dmgMul || 1));
}

export function tankShellDamage(floor = 1, dmgMul = 1, dist = 0) {
  const scale = 1 + Math.max(0, (floor || 1) - 1) * W23.abrams.perFloor;
  const falloff = Math.max(0.35, 1 - Math.max(0, dist) / Math.max(1, W23.abrams.splashR) * 0.6);
  return Math.round(W23.abrams.shellDmg * scale * Math.max(0.1, dmgMul || 1) * falloff);
}

export function tankDamageTaken(dmg, inTank, abramsOn = true) {
  if (!inTank || !abramsOn) return dmg;
  return Math.max(1, Math.round(dmg * W23.abrams.armorMul));
}

export function awardChocoHat(meta) {
  if (!meta) return false;
  if (!Array.isArray(meta.hats)) meta.hats = [];
  const had = meta.hats.includes('choco');
  if (!had) meta.hats.push('choco');
  meta.hat = 'choco';
  return !had;
}

export function computeResponsiveFov(baseFov = 90, aspect = 16 / 9) {
  const f = Math.max(70, Math.min(130, Number(baseFov) || 90));
  const a = Math.max(0.25, Number(aspect) || 1);
  let vfov = 2 * Math.atan(Math.tan((f * Math.PI) / 360) * 0.75) * (180 / Math.PI);
  if (a < 1) {
    // Portrait screens: keep horizontal visibility wide enough to play comfortably
    const hfov = Math.min(110, f * 0.88);
    vfov = 2 * Math.atan(Math.tan((hfov * Math.PI) / 360) / a) * (180 / Math.PI);
    vfov = Math.max(W23.mobile.minPortraitFov, Math.min(W23.mobile.maxPortraitFov, vfov));
  }
  return vfov;
}

// ================= host (Sim) =================
export function installWishBatch23(Sim) {
  const S = Sim.prototype;
  const o = {
    hurtPlayer: S.hurtPlayer,
    spawnEnemies: S.spawnEnemies,
    killEnemy: S.killEnemy,
    ev: S.ev,
    handle: S.handle,
    step: S.step,
    startRun: S.startRun,
    loadFloor: S.loadFloor,
    loadTransit: S.loadTransit,
  };
  const SWAPPABLE_SKIP = new Set(['fingler', 'chicken', 'sabrematon', 'stickman', 'deputy', 'withered', 'frostboom', 'blasthead', 'longodds', 'evilbob', 'snackster', 'flushfiend']);
  Object.defineProperties(S, Object.getOwnPropertyDescriptors({
    startRun() {
      for (const p of this.players.values()) { p.inMinigame = false; p.inTank = false; }
      return o.startRun.call(this);
    },
    loadFloor() {
      for (const p of this.players.values()) { p.inMinigame = false; }
      return o.loadFloor.call(this);
    },
    loadTransit() {
      for (const p of this.players.values()) { p.inMinigame = false; }
      return o.loadTransit.call(this);
    },
    spawnEnemies() {
      o.spawnEnemies.call(this);
      if (this.stage !== 'hive' || !this.map || this.map.grind) return;
      const R = rng((((this.seed >>> 0) ^ 0x57323345) + (this.floor || 1) * 7919) >>> 0);
      const hpScale = 1 + 0.2 * (this.floor - 1);
      const snackOn = !this.wishOn || this.wishOn('snackland');
      const flushOn = !this.wishOn || this.wishOn('flushfiend');
      if (!snackOn && !flushOn) return;
      const snackCh = this.map.snackland ? W23.snackland.gummyChance : W23.snackland.baseGummy;
      const pool = [...this.enemies.values()].filter((e) => !e.def.boss && !e.def.npc && !e.def.unkillable && !e.def.randomling && !e.tier && !e.el && !SWAPPABLE_SKIP.has(e.type));
      for (const e of pool) {
        let nextType = null;
        if (snackOn && R() < snackCh) nextType = 'snackster';
        else if (flushOn && this.floor >= W23.flushfiend.from && R() < W23.flushfiend.chance) nextType = 'flushfiend';
        if (!nextType) continue;
        const def = ENEMIES[nextType];
        if (!def) continue;
        e.type = nextType;
        e.def = def;
        e.hp = e.maxHp = Math.round(def.hp * hpScale);
      }
    },
    hurtPlayer(p, dmg, fx, fz) {
      if (isBossMinigameProtected(this, p)) {
        this.ev({ k: 'w23', s: 'mgblock', id: p.id });
        return;
      }
      const adj = tankDamageTaken(dmg, !!p.inTank, !this.wishOn || this.wishOn('abrams'));
      return o.hurtPlayer.call(this, p, adj, fx, fz);
    },
    killEnemy(e, byId, src) {
      const was = this.enemies.has(e.id) ? { id: e.id, x: e.x, y: e.y, z: e.z, boss: !!e.def.boss, tier: e.tier || 0, el: !!e.el, npc: !!e.def.npc, type: e.type } : null;
      o.killEnemy.call(this, e, byId, src);
      if (!was || this.enemies.has(e.id) || was.npc) return;
      const R = rng((((this.seed >>> 0) ^ 0x43484553) + was.id * 2654435761) >>> 0);
      const drop = (kind, y = 0.7) => {
        const id = this.nextId++;
        this.orbs.set(id, { id, kind, x: was.x + (R() - 0.5) * 0.9, y: was.y + y, z: was.z + (R() - 0.5) * 0.9, life: 90 });
      };
      if (this.wishOn && this.wishOn('cheese')) {
        const ch = was.boss ? W23.cheese.bossDrop : W23.cheese.drop;
        if (R() < ch) drop(WORB23.cheese, 0.55);
      }
      if (this.wishOn && this.wishOn('agun')) {
        const col = was.boss ? 0 : was.tier === 2 ? 1 : was.tier || was.el ? 2 : 3;
        if (R() < W23.agun.drop[col]) drop(WORB23.agun, 0.95);
      }
      if (was.type === 'flushfiend') {
        this.ev({ k: 'w23', s: 'flushed', x: r2(was.x), y: r2(was.y), z: r2(was.z), by: byId });
      }
    },
    ev(m) {
      if (m && m.k === 'orb' && m.kind === WORB23.cheese) {
        const p = this.players.get(m.pid);
        if (p && !p.dead) {
          p.hp = Math.min(p.maxHp, p.hp + W23.cheese.heal);
        }
      }
      return o.ev.call(this, m);
    },
    handle(from, msg) {
      if (msg && msg.t === 'w23') {
        const p = this.ensurePlayer(from);
        if (msg.s === 'mg') { p.inMinigame = !!msg.on; return; }
        if (msg.s === 'tank') { p.inTank = !!msg.on; return; }
        if (msg.s === 'shell') {
          if (p.dead || !this.map) return;
          const x = Number(msg.x), y = Number(msg.y), z = Number(msg.z);
          if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
          const mul = Math.max(0.2, Math.min(10, Number(msg.m) || 1));
          const hits = [];
          for (const e of [...this.enemies.values()]) {
            if (e.def.unkillable || e.type === 'fingler') continue;
            const d = Math.hypot(e.x - x, e.z - z);
            if (d > W23.abrams.splashR + (e.def.radius || 0.6) || Math.abs(e.y - y) > 4.2) continue;
            const dmg = tankShellDamage(this.floor, mul, d);
            hits.push([e, dmg, d]);
          }
          for (const [e, dmg] of hits) {
            if (!this.enemies.has(e.id)) continue;
            this.damageEnemy(e, dmg, from, 'abrams');
            const dx = e.x - x, dz = e.z - z, l = Math.hypot(dx, dz) || 1;
            if (!e.isBoss && this.enemies.has(e.id)) { e.kb = { x: (dx / l) * 14, z: (dz / l) * 14, t: 0.35 }; e.stun = Math.max(e.stun || 0, 0.5); }
          }
          this.ev({ k: 'w23', s: 'shell', x: r2(x), y: r2(y), z: r2(z), by: from });
          return;
        }
        return;
      }
      return o.handle.call(this, from, msg);
    },
  }));
}

// ================= models =================
const mat = (color, emissive, extra) => retroMaterial({ color, emissive: emissive || color.map((v) => v * 0.2), ...(extra || {}) });
function box(g, w, h, d, m, pos, rot) {
  const x = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  x.position.set(...pos);
  if (rot) x.rotation.set(...rot);
  g.add(x);
  return x;
}

// GUMMY GOLEM: colorful layered candy/gummy snack monster with frosting crown & sprinkles
export function makeSnackster() {
  const g = new THREE.Group(), mats = [];
  const palette = [[1, 0.28, 0.55], [0.28, 0.92, 0.55], [1, 0.72, 0.2], [0.45, 0.75, 1]];
  const c = palette[Math.floor(Math.random() * palette.length)];
  const em = c.map((v) => v * 0.32);
  const body = new THREE.Group(); g.add(body);
  // wafer feet
  part(body, new THREE.BoxGeometry(0.32, 0.24, 0.38), [0.82, 0.62, 0.36], { pos: [-0.26, 0.12, 0], mats });
  part(body, new THREE.BoxGeometry(0.32, 0.24, 0.38), [0.82, 0.62, 0.36], { pos: [0.26, 0.12, 0], mats });
  // plump gummy torso
  part(body, new THREE.BoxGeometry(0.86, 0.95, 0.66), c, { emissive: em, pos: [0, 0.74, 0], mats });
  // frosting collar
  part(body, new THREE.CylinderGeometry(0.48, 0.52, 0.14, 8), [1, 0.95, 0.96], { emissive: [0.3, 0.25, 0.28], pos: [0, 1.24, 0], mats });
  // gummy head + bear ears
  const head = new THREE.Group(); head.position.set(0, 1.56, 0); body.add(head);
  part(head, new THREE.BoxGeometry(0.62, 0.56, 0.56), c, { emissive: em, pos: [0, 0, 0], mats });
  for (const s of [-1, 1]) {
    part(head, new THREE.SphereGeometry(0.16, 6, 5), c, { emissive: em, pos: [s * 0.26, 0.28, 0], mats });
    part(head, new THREE.SphereGeometry(0.06, 6, 4), [0.05, 0.03, 0.03], { pos: [s * 0.14, 0.05, 0.28], mats });
    part(head, new THREE.SphereGeometry(0.025, 4, 4), [1, 1, 1], { emissive: [0.9, 0.9, 0.9], pos: [s * 0.12, 0.08, 0.33], mats });
  }
  // sprinkles across torso
  for (let k = 0; k < 6; k++) {
    const sc = palette[k % palette.length];
    part(body, new THREE.BoxGeometry(0.09, 0.04, 0.04), sc, { emissive: sc.map((v) => v * 0.45), pos: [-0.26 + (k % 3) * 0.26, 0.55 + Math.floor(k / 3) * 0.32, 0.35], rot: [0, 0, k * 0.7], mats });
  }
  // licorice arms
  const arms = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s * 0.54, 1.05, 0);
    part(a, new THREE.CylinderGeometry(0.11, 0.11, 0.65, 6), [0.16, 0.08, 0.14], { pos: [0, -0.26, 0.08], rot: [0.3, 0, s * 0.15], mats });
    body.add(a); arms.push(a);
  }
  g.userData = { mats, body, head, arms, kind: 'w23', w23: 'snackster' };
  return g;
}

// THE FLUSH FIEND: original porcelain singing-bowl creature with a bobbing sunglasses bee head
export function makeFlushFiend() {
  const g = new THREE.Group(), mats = [];
  const porcelain = [0.94, 0.96, 1.0], shade = [0.8, 0.85, 0.92], chrome = [0.78, 0.82, 0.88];
  const base = new THREE.Group(); g.add(base);
  // porcelain pedestal & bowl
  part(base, new THREE.CylinderGeometry(0.32, 0.42, 0.42, 8), porcelain, { emissive: [0.12, 0.14, 0.18], pos: [0, 0.21, 0.08], mats });
  part(base, new THREE.CylinderGeometry(0.48, 0.34, 0.44, 8), porcelain, { emissive: [0.14, 0.16, 0.2], pos: [0, 0.62, 0.08], mats });
  // glowing swirling water inside bowl
  const water = part(base, new THREE.CylinderGeometry(0.4, 0.4, 0.06, 8), [0.2, 0.75, 1], { emissive: [0.25, 0.65, 0.95], pos: [0, 0.83, 0.08], mats });
  // rear cistern tank + flush handle
  part(base, new THREE.BoxGeometry(0.68, 0.76, 0.32), shade, { emissive: [0.1, 0.12, 0.16], pos: [0, 1.12, -0.32], mats });
  part(base, new THREE.BoxGeometry(0.74, 0.09, 0.38), porcelain, { pos: [0, 1.52, -0.32], mats });
  const lever = part(base, new THREE.BoxGeometry(0.22, 0.06, 0.06), chrome, { emissive: [0.3, 0.35, 0.4], pos: [0.42, 1.38, -0.26], mats });
  // stretchy neck + goofy singing bee head with cool shades
  const head = new THREE.Group(); head.position.set(0, 1.25, 0.08); base.add(head);
  part(head, new THREE.CylinderGeometry(0.14, 0.16, 0.55, 6), [0.95, 0.78, 0.22], { pos: [0, -0.1, 0], mats });
  part(head, new THREE.BoxGeometry(0.46, 0.44, 0.44), [1, 0.82, 0.22], { emissive: [0.25, 0.18, 0.04], pos: [0, 0.3, 0], mats });
  // bee stripes on cheeks & cool shades
  part(head, new THREE.BoxGeometry(0.48, 0.08, 0.46), [0.1, 0.08, 0.06], { pos: [0, 0.16, 0], mats });
  part(head, new THREE.BoxGeometry(0.42, 0.13, 0.1), [0.04, 0.04, 0.08], { emissive: [0.1, 0.35, 0.5], pos: [0, 0.36, 0.22], mats });
  // singing mouth
  const mouth = part(head, new THREE.BoxGeometry(0.2, 0.12, 0.08), [0.7, 0.12, 0.2], { emissive: [0.35, 0.05, 0.08], pos: [0, 0.2, 0.22], mats });
  // tiny antennae
  for (const s of [-1, 1]) part(head, new THREE.CylinderGeometry(0.025, 0.025, 0.24, 4), [0.1, 0.08, 0.06], { pos: [s * 0.12, 0.62, 0.06], rot: [0.25, 0, s * 0.2], mats });
  g.userData = { mats, base, head, water, lever, mouth, kind: 'w23', w23: 'flushfiend' };
  return g;
}

for (const [t, fn] of [['snackster', makeSnackster], ['flushfiend', makeFlushFiend]]) { const i = ENEMY_TYPES.indexOf(t); if (i >= 0) ENEMY_BUILDERS[i] = fn; }

// CHEESE WEDGE (pickup & thrown projectile)
export function makeCheeseWedge(scale = 1) {
  const g = new THREE.Group();
  const c1 = mat([1, 0.84, 0.18], [0.42, 0.32, 0.05]);
  const c2 = mat([0.92, 0.68, 0.1], [0.25, 0.16, 0.02]);
  const hole = mat([0.65, 0.45, 0.06], [0.12, 0.08, 0.01]);
  // triangular wedge from stacked tapered boxes
  box(g, 0.42, 0.22, 0.46, c1, [0, 0.11, 0]);
  box(g, 0.32, 0.18, 0.28, c1, [0, 0.1, 0.26]);
  box(g, 0.18, 0.14, 0.18, c1, [0, 0.08, 0.44]);
  box(g, 0.44, 0.23, 0.06, c2, [0, 0.115, -0.24]); // rind
  // Swiss cheese holes
  box(g, 0.11, 0.09, 0.11, hole, [0.12, 0.14, 0.05]);
  box(g, 0.09, 0.08, 0.09, hole, [-0.14, 0.09, 0.18]);
  box(g, 0.08, 0.07, 0.08, hole, [0.04, 0.22, -0.04]);
  g.scale.setScalar(scale);
  return g;
}

// GIANT LOUNGE CHEESE WHEEL PEDESTAL
export function makeCheeseWheel() {
  const g = new THREE.Group();
  // wooden board
  box(g, 1.35, 0.1, 1.35, mat([0.48, 0.3, 0.14]), [0, 0.05, 0]);
  const wheel = new THREE.Group(); wheel.position.y = 0.55; g.add(wheel);
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.42, 10), mat([1, 0.82, 0.16], [0.38, 0.28, 0.04]));
  wheel.add(cyl);
  const holeM = mat([0.68, 0.46, 0.06]);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    box(wheel, 0.13, 0.11, 0.13, holeM, [Math.cos(a) * 0.54, (k % 2 ? 0.07 : -0.07), Math.sin(a) * 0.54]);
  }
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (c) {
    c.width = 48; c.height = 12;
    drawSmall(c.getContext('2d'), 'CHEESE', 24, 3, '#ffd040', 'center');
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.24), retroMaterial({ map: pixelTexture(c), color: [1, 1, 1], emissive: [0.6, 0.5, 0.1], transparent: true, side: THREE.DoubleSide }));
    sign.position.set(0, 1.28, 0); g.add(sign);
  }
  g.userData = { wheel };
  return g;
}

// A GUN: plain, honest, blocky gray pistol with "A GUN" written on the slide
export function makeAGun() {
  const g = new THREE.Group();
  const steel = mat([0.45, 0.48, 0.52], [0.14, 0.16, 0.18]);
  const grip = mat([0.16, 0.16, 0.18], [0.04, 0.04, 0.05]);
  const tip = mat([0.75, 0.78, 0.82], [0.25, 0.26, 0.28]);
  box(g, 0.085, 0.11, 0.44, steel, [0, 0.06, -0.14]); // slide
  box(g, 0.06, 0.06, 0.09, tip, [0, 0.06, -0.38]); // barrel tip
  box(g, 0.075, 0.22, 0.11, grip, [0, -0.1, 0.02], [0.24, 0, 0]); // grip
  box(g, 0.03, 0.035, 0.04, grip, [0, 0.125, -0.33]); // front sight
  box(g, 0.05, 0.03, 0.03, grip, [0, 0.125, 0.04]); // rear sight
  box(g, 0.035, 0.06, 0.1, grip, [0, -0.02, -0.06]); // trigger guard
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas'); c.width = 32; c.height = 8;
    drawSmall(c.getContext('2d'), 'A GUN', 16, 1, '#ffffff', 'center');
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.065), retroMaterial({ map: pixelTexture(c), color: [1, 1, 1], emissive: [0.65, 0.65, 0.65], transparent: true, side: THREE.DoubleSide }));
    tag.position.set(0.045, 0.06, -0.14); tag.rotation.y = Math.PI / 2; g.add(tag);
  }
  return g;
}

// M1A2 ABRAMS MAIN BATTLE TANK
export function makeAbramsTank(forView = false) {
  const g = new THREE.Group();
  const tan = mat([0.74, 0.68, 0.48], [0.16, 0.14, 0.09]); // desert tan / olive Abrams armor
  const olive = mat([0.42, 0.46, 0.34], [0.1, 0.11, 0.08]);
  const dark = mat([0.14, 0.14, 0.15], [0.03, 0.03, 0.03]);
  const glow = mat([1, 0.85, 0.3], [0.8, 0.65, 0.2]);
  if (forView) {
    // First-person turret barrel & armored glacis viewmodel
    const barrel = new THREE.Group(); g.add(barrel);
    box(barrel, 0.16, 0.16, 2.2, tan, [0, -0.22, -1.35]); // 120mm main tube
    box(barrel, 0.23, 0.23, 0.45, olive, [0, -0.22, -1.2]); // bore evacuator
    box(barrel, 0.18, 0.18, 0.12, dark, [0, -0.22, -2.48]); // muzzle ring
    box(g, 1.35, 0.26, 0.7, tan, [0, -0.58, -0.75], [0.18, 0, 0]); // front hull deck
    box(g, 0.3, 0.09, 0.3, olive, [0.46, -0.44, -0.72]); // sight housing
    g.userData = { barrel };
    return g;
  }
  // Full 3D low-poly M1A2 Abrams
  // twin treads + road wheels
  for (const s of [-1, 1]) {
    box(g, 0.56, 0.54, 3.1, dark, [s * 0.92, 0.28, 0]);
    box(g, 0.62, 0.22, 3.2, olive, [s * 0.92, 0.52, 0]); // side skirt armor
    for (let k = -2; k <= 2; k++) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.6, 8), olive);
      wheel.rotation.z = Math.PI / 2; wheel.position.set(s * 0.92, 0.22, k * 0.56); g.add(wheel);
    }
  }
  // sloped hull body
  box(g, 1.66, 0.54, 3.05, tan, [0, 0.58, 0]);
  box(g, 1.56, 0.24, 0.72, tan, [0, 0.74, 1.38], [0.35, 0, 0]); // glacis nose
  box(g, 1.4, 0.12, 0.85, dark, [0, 0.88, -0.95]); // rear turbine grille
  // headlights
  for (const s of [-1, 1]) box(g, 0.16, 0.12, 0.08, glow, [s * 0.62, 0.72, 1.54]);
  // angular turret + 120mm cannon
  const turret = new THREE.Group(); turret.position.set(0, 1.08, 0.05); g.add(turret);
  box(turret, 1.48, 0.48, 1.72, tan, [0, 0.14, -0.1]);
  box(turret, 1.24, 0.42, 0.52, tan, [0, 0.12, 0.84], [0, 0, 0]); // cheek armor
  box(turret, 0.52, 0.14, 0.52, olive, [-0.28, 0.44, -0.18]); // commander hatch
  box(turret, 0.04, 0.85, 0.04, dark, [-0.56, 0.72, -0.78]); // radio whip antenna
  // main gun tube pointing +Z
  box(turret, 0.16, 0.16, 2.35, tan, [0, 0.14, 1.9]);
  box(turret, 0.24, 0.24, 0.46, olive, [0, 0.14, 1.65]); // bore evacuator
  box(turret, 0.18, 0.18, 0.12, dark, [0, 0.14, 3.1]); // muzzle
  g.userData = { turret };
  return g;
}

// Candy frosting & sprinkle hat makeover for Snackland enemies
function makeSnackCrown() {
  const g = new THREE.Group();
  const frost = mat([1, 0.86, 0.94], [0.35, 0.22, 0.3]);
  box(g, 0.56, 0.12, 0.56, frost, [0, 0.06, 0]);
  const cols = [[1, 0.3, 0.5], [0.3, 0.95, 0.6], [1, 0.88, 0.2], [0.4, 0.78, 1]];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    box(g, 0.12, 0.08, 0.06, mat(cols[k], cols[k].map((v) => v * 0.45)), [Math.cos(a) * 0.18, 0.15, Math.sin(a) * 0.18], [0, a, 0.2]);
  }
  const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), mat([1, 0.18, 0.26], [0.55, 0.08, 0.12]));
  cherry.position.set(0, 0.2, 0); g.add(cherry);
  return g;
}

// Lounge spot finder avoiding existing props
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
      if (avoid.some((p) => p && Math.hypot(p.x - x, p.z - z) < 3.0)) continue;
      cands.push({ x, y: map.fh[k] || 0, z });
    }
  }
  if (!cands.length) return { x: map.spawn.x + 3.5, y: map.spawn.y || 0, z: map.spawn.z - 2.5 };
  return cands[Math.floor(R() * cands.length)];
}

// ================= client =================
const CUR = { g: null };

export function installWishBatch23Client(Game, UI) {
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
    updateSidearm: P.updateSidearm,
    orbMesh: P.orbMesh,
    onWishOrb: P.onWishOrb,
    onFeatureEvent: P.onFeatureEvent,
    inputState: P.inputState,
    onResize: P.onResize,
    onOtherState: P.onOtherState,
  };

  Object.defineProperties(P, Object.getOwnPropertyDescriptors({
    onResize() {
      o.onResize.call(this);
      if (this.wishOn && this.wishOn('mobileui') && this.rr && this.camera && this.rr.aspect < 1) {
        const vfov = computeResponsiveFov(this.settings ? this.settings.fov : 90, this.rr.aspect);
        this.camera.fov = vfov;
        this.camera.updateProjectionMatrix();
        if (this.particles && this.particles.setScale) this.particles.setScale(this.rr.height, vfov);
      }
    },

    resetFeatureRun() {
      o.resetFeatureRun.call(this);
      this.cheeseBoostT = 0;
      this.cheeseCd = 0;
      this.cheeseThrows = [];
      this.inTank = false;
      this.tankCd = 0;
      this.tankAnim = 0;
      this.tankRamT = 0;
      this.tankSummonedFloor = -1;
      this.w23MgSent = false;
      this.w23SnackAwarded = -1;
      if (this.viewTank) this.viewTank.visible = false;
    },

    onFloor(msg) {
      o.onFloor.call(this, msg);
      this.clearW23Props();
      this.inTank = false;
      this.w23MgSent = false;
      if (this.viewTank) this.viewTank.visible = false;
      const map = this.world && this.world.map;
      if (!map || !this.entityRoot) return;
      const avoid = [];
      // Snackland announcement
      if (map.snackland && this.wishOn('snackland')) {
        this.ui.banner('SNACKLAND FLOOR! BEAT THE SNACK MONSTERS FOR THE CHOCO HAT!', 4);
      }
      // Lounge Cheese Wheel
      if (this.wishOn('cheese')) {
        const sp = findLoungeSpot(map, 0x43484545, avoid);
        if (sp) {
          avoid.push(sp);
          const m = makeCheeseWheel();
          m.position.set(sp.x, sp.y, sp.z);
          this.entityRoot.add(m);
          this.w23CheeseWheel = { x: sp.x, y: sp.y, z: sp.z, mesh: m, cd: 0 };
        }
      }
      // Lounge "A GUN" pedestal
      if (this.wishOn('agun')) {
        const sp = findLoungeSpot(map, 0x4147554e, avoid);
        if (sp) {
          avoid.push(sp);
          const stand = new THREE.Group();
          box(stand, 0.65, 0.72, 0.65, mat([0.28, 0.28, 0.34]), [0, 0.36, 0]);
          const gunM = makeAGun();
          gunM.scale.setScalar(1.9);
          gunM.position.set(0, 1.05, 0);
          stand.add(gunM);
          stand.position.set(sp.x, sp.y, sp.z);
          this.entityRoot.add(stand);
          this.w23GunStand = { x: sp.x, y: sp.y, z: sp.z, mesh: stand, gun: gunM };
        }
      }
      // M1A2 Abrams Tank spawn in lounge or floor
      if (this.wishOn('abrams')) {
        const R = rng(((map.seed >>> 0) ^ 0x4d314132) + (map.floor || 1) * 97);
        if (map.floor === 1 || R() < W23.abrams.floorChance) {
          const sp = findLoungeSpot(map, 0x54414e4b, avoid);
          if (sp) this.dropTank(sp.x, sp.y, sp.z, 0);
        }
      }
    },

    clearW23Props() {
      if (this.entityRoot) {
        if (this.w23CheeseWheel && this.w23CheeseWheel.mesh) this.entityRoot.remove(this.w23CheeseWheel.mesh);
        if (this.w23GunStand && this.w23GunStand.mesh) this.entityRoot.remove(this.w23GunStand.mesh);
        if (this.w23Tank && this.w23Tank.mesh) this.entityRoot.remove(this.w23Tank.mesh);
        for (const c of this.cheeseThrows || []) if (c.mesh) this.entityRoot.remove(c.mesh);
      }
      this.w23CheeseWheel = null;
      this.w23GunStand = null;
      this.w23Tank = null;
      this.cheeseThrows = [];
    },

    // ---------- M1A2 ABRAMS TANK ----------
    dropTank(x, y, z, yaw = 0) {
      if (!this.entityRoot) return;
      if (this.w23Tank && this.w23Tank.mesh) this.entityRoot.remove(this.w23Tank.mesh);
      const mesh = makeAbramsTank(false);
      mesh.position.set(x, y, z);
      mesh.rotation.y = yaw;
      this.entityRoot.add(mesh);
      this.w23Tank = { x, y, z, yaw, mesh };
    },

    summonAbrams() {
      if (!this.wishOn('abrams') || this.mode !== 'play' || this.dead || !this.world) return;
      if (this.inTank) { this.tankOff(); return; }
      const fl = this.world.floor || 1;
      if (this.tankSummonedFloor === fl && this.w23Tank) {
        this.ui.toast('YOUR M1A2 ABRAMS IS ALREADY PARKED ON THIS FLOOR (PRESS E NEAR IT)');
        return;
      }
      this.tankSummonedFloor = fl;
      const m = this.mover;
      const sx = m.pos.x - Math.sin(this.yaw) * 3.2;
      const sz = m.pos.z - Math.cos(this.yaw) * 3.2;
      this.dropTank(sx, m.pos.y, sz, this.yaw + Math.PI);
      this.ui.banner('M1A2 ABRAMS DEPLOYED! PRESS E TO DRIVE', 3);
      this.sound.play('boom');
    },

    tankOn() {
      if (!this.wishOn('abrams')) return;
      if (this.riding) { this.ui.toast('GET OFF THE HORSE FIRST'); return; }
      if (this.biking && this.bikeOff) this.bikeOff(false);
      this.inTank = true;
      if (this.w23Tank && this.w23Tank.mesh && this.entityRoot) {
        this.entityRoot.remove(this.w23Tank.mesh);
        this.w23Tank = null;
      }
      if (!this.viewTank && this.viewScene) {
        this.viewTank = makeAbramsTank(true);
        this.viewScene.add(this.viewTank);
      }
      if (this.viewTank) this.viewTank.visible = true;
      this.toHost({ t: 'w23', s: 'tank', on: 1 }, true);
      this.ui.banner('M1A2 ABRAMS ONLINE! LMB: 120MM CANNON   E: EXIT', 3);
      this.sound.play('boom');
      this.addStyle(35, 'M1A2 ABRAMS');
    },

    tankOff(silent = false) {
      if (!this.inTank) return;
      this.inTank = false;
      if (this.viewTank) this.viewTank.visible = false;
      this.toHost({ t: 'w23', s: 'tank', on: 0 }, true);
      if (!silent && this.world && this.mover) {
        const m = this.mover;
        this.dropTank(m.pos.x + Math.cos(this.yaw) * 2.2, m.pos.y, m.pos.z - Math.sin(this.yaw) * 2.2, this.yaw + Math.PI);
        this.sound.play('thunk');
      }
    },

    fireAbramsCannon() {
      if (!this.inTank || (this.tankCd || 0) > 0) return;
      const o2 = this.eyePos(), { fwd } = this.aim();
      const map = this.world && this.world.map;
      this.tankCd = W23.abrams.shellCd;
      this.tankAnim = 0.32;
      this.landDip = Math.max(this.landDip || 0, 0.14);
      this.sound.play('boom');
      const d = { x: fwd.x, y: fwd.y, z: fwd.z };
      let maxT = W23.abrams.range;
      if (map) { const wl = raycastLevel(map, o2.x, o2.y, o2.z, d.x, d.y, d.z, maxT); if (!wl.miss) maxT = wl.t; }
      const hit = this.enemyHitAt ? this.enemyHitAt(o2, d, maxT) : { e: null };
      const end = hit.e ? hit.e.model.position : { x: o2.x + d.x * maxT, y: o2.y + d.y * maxT, z: o2.z + d.z * maxT };
      const ey = (end.y ?? o2.y) + (hit.e ? 0.9 : 0);
      if (this.particles && this.particles.tracer) this.particles.tracer(o2.x, o2.y - 0.15, o2.z, end.x, ey, end.z);
      if (this.fxBoom) this.fxBoom(end.x, ey, end.z, W23.abrams.splashR * 0.45, [1, 0.62, 0.18], 0.35);
      if (this.particles) this.particles.burst(end.x, ey, end.z, 32, [1, 0.65, 0.18], 8, 0.15, 0.7);
      this.toHost({ t: 'w23', s: 'shell', x: r2(end.x), y: r2(ey), z: r2(end.z), m: r2(this.dmgMul()) }, true);
      if (hit.e) { this.hitMarker = 0.25; this.addStyle(24, '120MM HE SHELL'); }
    },

    // ---------- CHEESE THROW & BUFF ----------
    triggerCheeseBoost(line) {
      this.cheeseBoostT = W23.cheese.boostSec;
      this.toHost({ t: 'heal', a: W23.cheese.heal }, true);
      this.sound.play('orb');
      const msg = line || CHEESE_LINES[Math.floor(Math.random() * CHEESE_LINES.length)];
      this.ui.toast(msg);
      this.addStyle(14, 'CHEESE');
      if (this.particles && this.mover) {
        const p = this.mover.pos;
        this.particles.burst(p.x, p.y + 1.1, p.z, 18, [1, 0.86, 0.2], 5, 0.12, 0.55);
      }
    },

    throwCheese() {
      if (!this.wishOn('cheese') || this.mode !== 'play' || this.dead || !this.world || !this.entityRoot) return;
      if ((this.cheeseCd || 0) > 0) return;
      this.cheeseCd = W23.cheese.throwCd;
      const o2 = this.eyePos(), { fwd } = this.aim();
      const mesh = makeCheeseWedge(1.2);
      mesh.position.set(o2.x + fwd.x * 0.8, o2.y - 0.15 + fwd.y * 0.8, o2.z + fwd.z * 0.8);
      this.entityRoot.add(mesh);
      (this.cheeseThrows = this.cheeseThrows || []).push({
        mesh,
        x: mesh.position.x, y: mesh.position.y, z: mesh.position.z,
        vx: fwd.x * W23.cheese.throwSpeed, vy: fwd.y * W23.cheese.throwSpeed + 3.2, vz: fwd.z * W23.cheese.throwSpeed,
        t: 4.5,
      });
      this.sound.play('throw');
      this.ui.toast('CHEESE!');
    },

    // ---------- A GUN (L SIDEARM) ----------
    toggleSaber() {
      const hasAGun = !!(this.sidearms && this.sidearms.has('agun'));
      if (!hasAGun) return o.toggleSaber.call(this);
      if (this.mode !== 'play' || this.dead) return;
      if (this.cls === 'fister') { this.ui.toast('JOHN FISTER DOES NOT NEED A WEAPON'); return; }
      const owned = [
        ...(this.hasSaber ? ['saber'] : []),
        ...['golden', 'pebble', 'sword', 'club', 'agun'].filter((k) => this.sidearms && this.sidearms.has(k)),
      ];
      const cur = this.saberOut && this.hasSaber ? 'saber' : this.sidearm || 'none';
      const list = [...owned, 'none'];
      const next = list[(list.indexOf(cur) + 1) % list.length];
      this.saberOut = next === 'saber';
      this.sidearm = next !== 'saber' && next !== 'none' ? next : null;
      this.sound.play(next === 'none' ? 'ui' : 'pump');
      this.ui.toast(next === 'none' ? 'CLASS WEAPON' : next === 'saber' ? 'LIGHT SABER' : SIDEARMS[next]);
    },

    updateSidearm(dt, wantFire) {
      if (this.sidearm === 'agun') {
        this.sideCd = Math.max(0, (this.sideCd || 0) - dt);
        this.sideAnim = Math.max(0, (this.sideAnim || 0) - dt);
        if (wantFire && this.sideCd <= 0) this.fireAGun();
        return;
      }
      return o.updateSidearm.call(this, dt, wantFire);
    },

    fireAGun() {
      const o2 = this.eyePos(), { fwd } = this.aim();
      const map = this.world && this.world.map;
      const rofBoost = (this.cheeseBoostT || 0) > 0 ? W23.cheese.rofMul : 1;
      this.sideCd = W23.agun.cd / (this.modMul('rofPct', 0.3) * rofBoost);
      this.sideAnim = 0.14;
      this.sound.play('shoot');
      const d = { x: fwd.x, y: fwd.y, z: fwd.z };
      let maxT = W23.agun.range;
      if (map) { const wl = raycastLevel(map, o2.x, o2.y, o2.z, d.x, d.y, d.z, maxT); if (!wl.miss) maxT = wl.t; }
      const hit = this.enemyHitAt ? this.enemyHitAt(o2, d, maxT) : { e: null };
      const end = hit.e ? hit.e.model.position : { x: o2.x + d.x * maxT, y: o2.y + d.y * maxT, z: o2.z + d.z * maxT };
      if (this.particles && this.particles.tracer) this.particles.tracer(o2.x, o2.y - 0.1, o2.z, end.x, (end.y ?? o2.y) + (hit.e ? 1 : 0), end.z);
      if (hit.e) {
        const floor = (this.world && this.world.floor) || 1;
        const dmg = aGunDamage(floor, this.dmgMul());
        hit.e.flash = 0.12;
        const hits = new Map([[hit.e.id, dmg]]);
        this.sendHits(hits, 'agun');
        this.hitMarker = 0.16;
        this.addStyle(8, 'A GUN');
      }
    },

    orbMesh(kind, v) {
      if (kind === WORB23.cheese) return makeCheeseWedge(1.5);
      if (kind === WORB23.agun) { const m = makeAGun(); m.scale.multiplyScalar(2.4); return m; }
      return o.orbMesh ? o.orbMesh.call(this, kind, v) : null;
    },

    onWishOrb(kind) {
      if (kind === WORB23.cheese) { this.triggerCheeseBoost(); return true; }
      if (kind === WORB23.agun) { this.giveSidearm('agun'); return true; }
      return o.onWishOrb ? o.onWishOrb.call(this, kind) : false;
    },

    interact() {
      if (this.mode === 'play' && !this.dead && this.world && this.mover) {
        if (this.inTank) { this.tankOff(false); return; }
        const p = this.mover.pos;
        if (this.w23Tank && this.wishOn('abrams') && Math.hypot(this.w23Tank.x - p.x, this.w23Tank.z - p.z) < W23.abrams.near) {
          this.tankOn();
          return;
        }
        if (this.w23GunStand && this.wishOn('agun') && Math.hypot(this.w23GunStand.x - p.x, this.w23GunStand.z - p.z) < W23.agun.near) {
          this.giveSidearm('agun');
          return;
        }
        if (this.w23CheeseWheel && this.wishOn('cheese') && Math.hypot(this.w23CheeseWheel.x - p.x, this.w23CheeseWheel.z - p.z) < W23.cheese.near) {
          if (this.w23CheeseWheel.cd > 0) { this.ui.toast('CHEESE WHEEL RECHARGING...'); return; }
          this.w23CheeseWheel.cd = 4;
          this.triggerCheeseBoost();
          return;
        }
      }
      return o.interact.call(this);
    },

    inputState() {
      const r = o.inputState.call(this);
      if (!r) return r;
      if (this.inTank && this.wishOn('abrams')) r.speedMul = (r.speedMul || 1) * W23.abrams.speedMul;
      if ((this.cheeseBoostT || 0) > 0 && this.wishOn('cheese')) r.speedMul = (r.speedMul || 1) * W23.cheese.speedMul;
      return r;
    },

    updateWeapon(dt) {
      if (this.inTank && this.mode === 'play' && !this.dead) {
        this.tankCd = Math.max(0, (this.tankCd || 0) - dt);
        this.tankAnim = Math.max(0, (this.tankAnim || 0) - dt);
        const wantFire = this.mouseDown && this.locked && !this.chatOpen && !this.casino.open && !this.console.open && !this.micro.open;
        if (wantFire && !this.inSafeZone()) this.fireAbramsCannon();
        return;
      }
      return o.updateWeapon.call(this, dt);
    },

    updateCamera(dt) {
      o.updateCamera.call(this, dt);
      const v = this.viewmodel;
      if (v && this.sidearm === 'agun' && this.mode === 'play' && !this.dead && !this.riding && !this.inTank && !this.building) {
        if (!v.userData.side) v.userData.side = {};
        if (!v.userData.side.agun) {
          const m = makeAGun();
          m.scale.multiplyScalar(0.54);
          v.add(m);
          v.userData.side.agun = m;
        }
        const m = v.userData.side.agun;
        for (const [id, sm] of Object.entries(v.userData.side)) sm.visible = id === 'agun';
        const hid = v.userData.sideHid || (v.userData.sideHid = new Set());
        for (const ch of v.children) if (ch.visible && !Object.values(v.userData.side).includes(ch)) { ch.visible = false; hid.add(ch); }
        m.visible = true;
        const kick = (this.sideAnim || 0) / 0.14;
        m.position.set(0.06, -0.02 + kick * 0.03, -0.1 + kick * 0.05);
        m.rotation.set(kick * 0.35, 0, 0);
      }
      if (this.viewTank) {
        this.viewTank.visible = !!(this.inTank && this.mode === 'play' && !this.dead);
        if (this.viewTank.visible && this.viewTank.userData.barrel) {
          const kick = (this.tankAnim || 0) / 0.32;
          this.viewTank.userData.barrel.position.z = kick * 0.38;
        }
      }
    },

    isInMinigame() {
      return !!(this.micro && this.micro.open) || !!(this.ui && this.ui.screen === 'wires');
    },

    isBossActiveClient() {
      const w = this.world;
      if (!w) return false;
      if (w.stage === 'boss' || w.boss) return true;
      for (const e of this.enemies ? this.enemies.values() : []) {
        const def = ENEMIES[ENEMY_TYPES[e.type]];
        if (e.isBoss || (def && def.boss)) return true;
      }
      return false;
    },

    update(dt) {
      CUR.g = this;
      o.update.call(this, dt);
      if (this.cheeseBoostT > 0) this.cheeseBoostT = Math.max(0, this.cheeseBoostT - dt);
      if (this.cheeseCd > 0) this.cheeseCd = Math.max(0, this.cheeseCd - dt);
      if (this.w23CheeseWheel) {
        if (this.w23CheeseWheel.cd > 0) this.w23CheeseWheel.cd = Math.max(0, this.w23CheeseWheel.cd - dt);
        if (this.w23CheeseWheel.mesh && this.w23CheeseWheel.mesh.userData.wheel) {
          this.w23CheeseWheel.mesh.userData.wheel.rotation.y += dt * 1.3;
        }
      }
      if (this.w23GunStand && this.w23GunStand.gun) {
        this.w23GunStand.gun.rotation.y += dt * 1.4;
        this.w23GunStand.gun.position.y = 1.05 + Math.sin(this.time * 3) * 0.06;
      }
      // Sync boss minigame invulnerability flag to host
      if (this.mode === 'play' && this.world) {
        const mg = this.isInMinigame();
        if (mg !== !!this.w23MgSent) {
          this.w23MgSent = mg;
          this.toHost({ t: 'w23', s: 'mg', on: mg ? 1 : 0 }, true);
        }
      }
      // Check Snackland floor victory -> award CHOCO HAT!
      if (this.mode === 'play' && this.world && this.world.map && this.world.map.snackland && this.world.portalOpen && this.wishOn('snackland')) {
        const flKey = `${this.world.run || 0}:${this.world.floor || 1}`;
        if (this.w23SnackAwarded !== flKey) {
          this.w23SnackAwarded = flKey;
          const fresh = awardChocoHat(this.meta);
          this.hat = 'choco';
          this.saveMeta();
          this.sound.play('rank');
          this.ui.banner(fresh ? 'SNACKLAND CLEARED! UNLOCKED & EQUIPPED CHOCO HAT!' : 'SNACKLAND CLEARED! CHOCO HAT SHINES!', 4.5);
        }
      }
      // Tank driving ramming
      if (this.inTank) {
        if (this.dead || this.mode !== 'play' || !this.world) { this.tankOff(true); }
        else {
          this.tankRamT = Math.max(0, (this.tankRamT || 0) - dt);
          const m = this.mover, sp = m.horizontalSpeed();
          if (sp >= W23.abrams.ramSpeed && this.tankRamT <= 0) {
            const hits = [];
            for (const e of this.enemies.values()) {
              if (e.goneT) continue;
              const p = e.model.position, dx = p.x - m.pos.x, dz = p.z - m.pos.z, d = Math.hypot(dx, dz);
              if (d > 2.2 || Math.abs(p.y - m.pos.y) > 2.2) continue;
              hits.push([e.id, Math.round(W23.abrams.ramDmg * this.dmgMul())]);
              this.toHost({ t: 'kick', id: e.id, dx: r2(dx / (d || 1)), dz: r2(dz / (d || 1)), f: 1.8 }, true);
            }
            if (hits.length) {
              this.tankRamT = 0.28;
              this.toHost({ t: 'hit', h: hits, src: 'abrams' }, true);
              this.sound.play('thunk');
              this.addStyle(14 * hits.length, 'TREAD CRUSH');
            }
          }
        }
      }
      // Thrown cheese wedges
      if (this.cheeseThrows && this.cheeseThrows.length) {
        const map = this.world && this.world.map;
        const next = [];
        for (const c of this.cheeseThrows) {
          c.t -= dt;
          c.vy -= 12 * dt;
          c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
          if (c.y < 0.2) { c.y = 0.2; c.vy = Math.abs(c.vy) * 0.55; }
          c.mesh.position.set(c.x, c.y, c.z);
          c.mesh.rotation.y += dt * 9;
          c.mesh.rotation.x += dt * 5;
          let hit = false;
          for (const e of this.enemies.values()) {
            if (e.goneT) continue;
            const p = e.model.position;
            if (Math.hypot(p.x - c.x, p.z - c.z) < 1.25 && Math.abs(p.y + 0.9 - c.y) < 1.5) {
              hit = true;
              const dmg = Math.round(W23.cheese.throwDmg * this.dmgMul());
              this.toHost({ t: 'hit', h: [[e.id, dmg]], src: 'cheese' }, true);
              this.toHost({ t: 'stun', ids: [e.id], d: 1.1 }, true);
              this.sound.play('splat');
              if (this.particles) this.particles.burst(c.x, c.y, c.z, 16, [1, 0.85, 0.2], 5, 0.1, 0.5);
              this.hitMarker = 0.16;
              this.addStyle(10, 'CHEESED');
              break;
            }
          }
          if (!hit && map) {
            const tx = Math.floor(c.x / T), tz = Math.floor(c.z / T);
            if (tx < 0 || tz < 0 || tx >= W || tz >= MH || map.type[tz * W + tx] === WALL) hit = true;
          }
          if (hit || c.t <= 0) { if (this.entityRoot) this.entityRoot.remove(c.mesh); }
          else next.push(c);
        }
        this.cheeseThrows = next;
      }
    },

    updateEntities(dt) {
      o.updateEntities.call(this, dt);
      const snackFloor = !!(this.world && this.world.map && this.world.map.snackland && this.wishOn('snackland'));
      for (const e of this.enemies.values()) {
        if (!e.model) continue;
        const u = e.model.userData || {};
        // Animate Gummy Golem & Flush Fiend
        if (u.w23 === 'snackster') {
          const t = this.time * 5 + e.id;
          if (u.body) u.body.position.y = Math.abs(Math.sin(t)) * 0.22;
          if (u.arms) u.arms.forEach((a, i) => { a.rotation.x = Math.sin(t + i * Math.PI) * 0.5; });
        } else if (u.w23 === 'flushfiend') {
          const t = this.time * 7 + e.id;
          if (u.head) {
            u.head.position.y = 1.15 + Math.sin(t) * 0.22;
            u.head.rotation.z = Math.sin(t * 0.65) * 0.24;
          }
          if (u.water) u.water.rotation.y += dt * 6;
          if (u.mouth) u.mouth.scale.y = 0.6 + Math.abs(Math.sin(t * 1.4)) * 0.9;
        }
        // Snackland frosting makeover on every non-snackster enemy
        if (snackFloor && u.w23 !== 'snackster' && !u.w23SnackHat) {
          const def = ENEMIES[ENEMY_TYPES[e.type]];
          const h = makeSnackCrown();
          h.position.y = (def ? def.height : 2.0) * 0.95;
          e.model.add(h);
          u.w23SnackHat = h;
        }
      }
    },

    onFeatureEvent(m) {
      if (m && m.k === 'w23') {
        if (m.s === 'mgblock' && m.id === this.myId) {
          this.w23BlockFlash = 0.45;
          return true;
        }
        if (m.s === 'flushed') {
          if (this.particles) this.particles.burst(m.x, m.y + 0.9, m.z, 28, [0.3, 0.82, 1], 6, 0.14, 0.7);
          this.sound.play('splat');
          if (m.by === this.myId) this.addStyle(18, 'FLUSHED!');
          return true;
        }
        if (m.s === 'shell') {
          if (this.fxBoom) this.fxBoom(m.x, m.y, m.z, W23.abrams.splashR * 0.45, [1, 0.62, 0.18], 0.35);
          this.sound.play('boom');
          return true;
        }
        return true;
      }
      return o.onFeatureEvent.call(this, m);
    },
  }));

  // Keyboard shortcuts for Cheese (-) and M1A2 Tank (\)
  if (typeof document !== 'undefined' && !P.__w23keys) {
    P.__w23keys = true;
    document.addEventListener('keydown', (e) => {
      const g = CUR.g;
      if (!g || e.repeat || g.mode !== 'play' || !g.locked || g.chatOpen || g.wishOpen || (g.casino && g.casino.open) || (g.console && g.console.open) || (g.micro && g.micro.open)) return;
      if (e.code === 'Minus' && g.wishOn('cheese')) { e.preventDefault(); g.throwCheese(); }
      if (e.code === 'Backslash' && g.wishOn('abrams')) { e.preventDefault(); g.summonAbrams(); }
    });
  }

  // HUD indicators for Batch 23
  if (UI) {
    const U = UI.prototype;
    const draw = U.draw;
    U.draw = function (dt) {
      draw.call(this, dt);
      const g = this.g;
      if (!g || g.mode !== 'play' || !g.world) return;
      const ctx = this.ctx, Wd = this.W, Hd = this.H, cx = Math.floor(Wd / 2), cy = Math.floor(Hd / 2);
      // Boss Minigame Shield badge
      if (g.wishOn('bossminigame') && g.isInMinigame && g.isInMinigame() && g.isBossActiveClient && g.isBossActiveClient()) {
        const bw = Math.min(200, Wd - 16), bx = Math.round(cx - bw / 2);
        ctx.fillStyle = 'rgba(10,28,44,0.88)'; ctx.fillRect(bx, 6, bw, 13);
        ctx.fillStyle = '#4ff0ff'; ctx.fillRect(bx, 6, bw, 1); ctx.fillRect(bx, 18, bw, 1);
        drawText(ctx, 'MINIGAME SHIELD: INVULNERABLE', cx, 9, '#4ff0ff', 1, 'center');
      }
      if (this.screen) return;
      // Context prompts for Cheese Wheel, A Gun stand, and M1A2 Abrams
      if (!g.dead && !(g.casino && g.casino.open) && g.mover) {
        const p = g.mover.pos;
        if (g.inTank) {
          drawText(ctx, 'M1A2 ABRAMS  [LMB] 120MM CANNON   [E] EXIT', cx, Hd - 44, '#c8d890', 1, 'center');
          if ((g.tankCd || 0) > 0) drawSmall(ctx, `RELOADING ${g.tankCd.toFixed(1)}S`, cx, cy + 28, '#ffd040', 'center');
        } else if (g.w23Tank && g.wishOn('abrams') && Math.hypot(g.w23Tank.x - p.x, g.w23Tank.z - p.z) < W23.abrams.near) {
          drawText(ctx, '[E] DRIVE M1A2 ABRAMS TANK', cx, cy + 44, '#c8d890', 1, 'center');
        } else if (g.w23GunStand && g.wishOn('agun') && Math.hypot(g.w23GunStand.x - p.x, g.w23GunStand.z - p.z) < W23.agun.near) {
          drawText(ctx, '[E] TAKE A GUN', cx, cy + 44, '#e0e8ff', 1, 'center');
        } else if (g.w23CheeseWheel && g.wishOn('cheese') && Math.hypot(g.w23CheeseWheel.x - p.x, g.w23CheeseWheel.z - p.z) < W23.cheese.near) {
          drawText(ctx, '[E] EAT CHEESE WHEEL (+12 HP)', cx, cy + 44, '#ffd040', 1, 'center');
        }
        if ((g.cheeseBoostT || 0) > 0) {
          drawSmall(ctx, `CHEESED UP ${Math.ceil(g.cheeseBoostT)}S`, cx, Hd - 54, '#ffd040', 'center');
        }
        if (g.sidearm === 'agun' && !g.inTank) {
          drawSmall(ctx, 'A GUN', Wd - 6, Hd - 18, '#d0d8e0', 'right');
        }
      }
    };
  }
}
