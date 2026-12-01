// WISHES, BATCH 21 (from the Petition Bee board, 2026-12-01):
//   padillanegretem5  THE HOUSE ("house", and "house 100000000000"): a little bee-sized house stands in every Honey Lounge,
//                     with a red roof, a door, two glowing windows and a chimney that puffs smoke. Its house number is
//                     100,000,000,000 (it is the hundred-billionth house. The others are elsewhere). Walk up to visit it.
//                     (You can walk through it. It is a very welcoming house)
import * as THREE from 'three';
import { part } from './models.js';
import { T, W, H as MH, WALL, FLOOR, inLounge, propUnder, spawnSlot } from './mapgen.js';
import { WISH_FEATURES } from './wishbatch1.js';
import { goonCorner } from './wishbatch16.js';
import { elementSpots } from './wishbatch17.js';
import { statueSpot } from './wishbatch19.js';

export const W21 = {
  house: { number: 100000000000, minD: 3, statue: 3, goons: 3.5, orbs: 2.4, bees: 1.8, near: 2.4, smoke: 0.35, w: 1.4, d: 1.2, h: 1.1 },
};
export const WISH21_FEATURES = [
  { id: 'house', name: 'THE HOUSE', by: 'PADILLANEGRETEM5' },
];
for (const f of WISH21_FEATURES) if (!WISH_FEATURES.some((x) => x.id === f.id)) WISH_FEATURES.push(f);

// 100000000000 -> "100,000,000,000"
export function houseNumber(n) {
  const s = String(Math.max(0, Math.floor(Number(n) || 0)));
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export const HOUSE_LINES = [
  'HOUSE NO. %n. IT IS A HOUSE. YOU ASKED FOR A HOUSE',
  'NOBODY IS HOME. THE KETTLE IS ON THOUGH',
  'HOUSE NO. %n. THE OTHER %m HOUSES ARE ELSEWHERE',
  'THE DOOR IS PAINTED ON. THE HOSPITALITY IS REAL',
  'ESTIMATED VALUE: %n HONEY. NOT FOR SALE. NOT EVEN TO YOU',
  'THE CHIMNEY WORKS. NOBODY KNOWS WHAT IS BURNING',
  'WIPE YOUR FEET. YOU HAVE SIX OF THEM',
];
export function houseLine(i) {
  const N = W21.house.number;
  return HOUSE_LINES[((i % HOUSE_LINES.length) + HOUSE_LINES.length) % HOUSE_LINES.length].replace('%n', houseNumber(N)).replace('%m', houseNumber(N - 1));
}

// ---------- where the house stands (pure, from the map): against a lounge wall, clear of everything else in there ----------
export function houseSpot(map) {
  if (!map || map.city || !map.spawn || !map.roomOf || !map.type) return null;
  const S = W21.house, base = map.spawn.y || 0;
  const goons = goonCorner(map), orbs = elementSpots(map), statue = statueSpot(map);
  const bees = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => spawnSlot(map, i));
  let best = null;
  for (let k = W; k < W * (MH - 1); k++) {
    if (map.type[k] !== FLOOR || map.roomOf[k] !== 0 || map.fh[k] !== base) continue;
    const i = k % W;
    if (i < 1 || i >= W - 1) continue;
    let wall = null;
    for (const [n, dx, dz] of [[k - 1, -1, 0], [k + 1, 1, 0], [k - W, 0, -1], [k + W, 0, 1]]) if (map.type[n] === WALL && !wall) wall = { dx, dz };
    if (!wall) continue;
    const x = (i + 0.5) * T, z = (Math.floor(k / W) + 0.5) * T;
    if (!inLounge(map, x, z) || propUnder(map, x, z, 1.4) >= 0) continue;
    if (map.horse && Math.hypot(map.horse.x - x, map.horse.z - z) < 3) continue;
    const d = Math.hypot(x - map.spawn.x, z - map.spawn.z);
    if (d < S.minD) continue;
    if (statue && Math.hypot(statue.x - x, statue.z - z) < S.statue) continue;
    if (goons && Math.hypot(goons.x - x, goons.z - z) < S.goons) continue;
    if (orbs.some((o) => Math.hypot(o.x - x, o.z - z) < S.orbs)) continue;
    if (bees.some((p) => Math.hypot(p.x - x, p.z - z) < S.bees)) continue;
    if (!best || d < best.d) best = { k, x, y: base, z, d, wall };
  }
  if (!best) return null;
  // the front door faces away from the wall it stands against
  return { k: best.k, x: best.x, y: best.y, z: best.z, fx: -best.wall.dx, fz: -best.wall.dz };
}

// ================= the model: faces +z =================
function makeNumberPlate(text) {
  let tex = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas'); c.width = 192; c.height = 32;
    const x = c.getContext('2d');
    if (x && x.fillRect) {
      x.fillStyle = '#1d2a4a'; x.fillRect(0, 0, 192, 32);
      x.fillStyle = '#f4f0e0'; x.font = 'bold 18px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(`No. ${text}`, 96, 17, 184);
      tex = new THREE.CanvasTexture(c); tex.magFilter = THREE.NearestFilter;
    }
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.15), new THREE.MeshBasicMaterial(tex ? { map: tex } : { color: 0x1d2a4a }));
}

export function makeHouse(number = W21.house.number) {
  const S = W21.house, g = new THREE.Group(), mats = [];
  const box = (w, h, d, color, pos, emissive) => part(g, new THREE.BoxGeometry(w, h, d), color, { pos, mats, emissive: emissive || [0, 0, 0] });
  box(S.w, S.h, S.d, [0.95, 0.85, 0.62], [0, S.h / 2, 0]); // walls
  box(S.w + 0.1, 0.06, S.d + 0.1, [0.45, 0.42, 0.4], [0, 0.03, 0]); // the step all round
  const roof = part(g, new THREE.ConeGeometry(Math.hypot(S.w, S.d) * 0.62, 0.75, 4), [0.75, 0.18, 0.15], { pos: [0, S.h + 0.37, 0], rot: [0, Math.PI / 4, 0], mats });
  const chimney = box(0.18, 0.5, 0.18, [0.55, 0.3, 0.25], [S.w * 0.28, S.h + 0.5, -S.d * 0.15]);
  const door = box(0.32, 0.6, 0.04, [0.45, 0.25, 0.12], [0, 0.32, S.d / 2 + 0.02]);
  box(0.05, 0.05, 0.03, [1, 0.85, 0.3], [0.1, 0.32, S.d / 2 + 0.05], [0.4, 0.3, 0.05]); // the knob
  const windows = [-1, 1].map((s) => box(0.26, 0.24, 0.04, [1, 0.85, 0.45], [s * 0.45, 0.62, S.d / 2 + 0.02], [0.9, 0.65, 0.2])); // somebody left the lights on
  for (const s of [-1, 1]) { box(0.28, 0.03, 0.05, [0.3, 0.2, 0.1], [s * 0.45, 0.62, S.d / 2 + 0.04]); box(0.03, 0.26, 0.05, [0.3, 0.2, 0.1], [s * 0.45, 0.62, S.d / 2 + 0.04]); }
  const plate = makeNumberPlate(houseNumber(number)); plate.position.set(0, 1.0, S.d / 2 + 0.011); g.add(plate);
  box(0.45, 0.03, 0.3, [0.6, 0.15, 0.2], [0, 0.07, S.d / 2 + 0.22]); // the welcome mat
  g.userData = { mats, roof, chimney, door, windows, plate, number: houseNumber(number), smokeAt: [S.w * 0.28, S.h + 0.8, -S.d * 0.15], top: S.h + 0.75 };
  return g;
}

// ================= client (only for show: the host has nothing to do) =================
export function installWishBatch21Client(Game) {
  const P = Game.prototype;
  const o = { update: P.update, resetFeatureRun: P.resetFeatureRun };
  const unparent = (m) => { if (m && m.parent) m.parent.remove(m); };
  const lounge = (g) => { const map = g.world && g.world.map; return map && g.entityRoot && g.world.stage === 'hive' && !map.city && map.spawn ? map : null; };
  Object.defineProperties(P, Object.getOwnPropertyDescriptors({
    resetFeatureRun() {
      if (o.resetFeatureRun) o.resetFeatureRun.call(this);
      this.houseLine = 0; this.houseTold = false;
    },

    stepHouse(dt) {
      const map = lounge(this), want = !!(map && (this.wishOn ? this.wishOn('house') : true));
      if (this.house && (this.house.map !== map || !want)) { unparent(this.house.model); this.house = null; }
      if (!want) return;
      if (!this.house) {
        const at = houseSpot(map);
        let model = null;
        if (at) {
          model = makeHouse();
          model.position.set(at.x, at.y, at.z); model.rotation.y = Math.atan2(at.fx, at.fz);
          this.entityRoot.add(model);
        }
        this.house = { map, at, model, near: false, smokeT: 0 };
        if (at && !this.houseTold && this.ui) { this.houseTold = true; this.ui.toast(`SOMEONE BUILT A HOUSE IN THE LOUNGE. HOUSE NO. ${houseNumber(W21.house.number)}`); }
      }
      const U = this.house;
      if (!U.at || this.paused) return;
      U.smokeT -= dt;
      if (U.smokeT <= 0 && U.model && this.particles) { // the chimney puffs
        U.smokeT = W21.house.smoke;
        const v = new THREE.Vector3(...U.model.userData.smokeAt); U.model.localToWorld(v);
        this.particles.burst(v.x, v.y, v.z, 1, [0.75, 0.75, 0.75], 0.5, 0.09, 1.4, -0.6);
      }
      const me = this.mover && this.mover.pos;
      const near = !!(me && !this.dead && inLounge(map, me.x, me.z) && Math.hypot(me.x - U.at.x, me.z - U.at.z) < W21.house.near);
      if (near && !U.near) {
        if (this.ui) this.ui.toast(houseLine(this.houseLine || 0));
        this.houseLine = (this.houseLine || 0) + 1;
        if (this.sound && this.sound.tone) { this.sound.tone({ type: 'sine', f0: 784, f1: 784, dur: 0.25, vol: 0.05 }); this.sound.tone({ type: 'sine', f0: 622, f1: 622, dur: 0.4, vol: 0.05, delay: 0.25 }); } // ding dong
        if (this.stats && this.stats.add) this.stats.add('houseVisits');
      }
      U.near = near;
    },

    update(dt) {
      o.update.call(this, dt);
      if (this.mode !== 'play' || !this.world) return;
      this.stepHouse(dt);
    },
  }));
}
