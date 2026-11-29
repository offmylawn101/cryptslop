// WISHES, BATCH 19 (from the Petition Bee board, 2026-11-29):
//   Ryan              THE STATUE OF YOU: a golden statue of a bee stands on a stone plinth in every Honey Lounge.
//                     The plaque has YOUR name on it: every bee sees their own. It strikes a new pose each floor.
//                     Walk up to admire yourself. (Only you see it. You can walk through it. It is a humble statue)
import * as THREE from 'three';
import { part, limb } from './models.js';
import { rng, T, W, H as MH, WALL, FLOOR, inLounge, propUnder, spawnSlot } from './mapgen.js';
import { WISH_FEATURES } from './wishbatch1.js';
import { goonCorner } from './wishbatch16.js';
import { elementSpots } from './wishbatch17.js';

export const W19 = {
  statue: { minD: 3, goons: 3.5, orbs: 2.2, bees: 1.6, near: 2.6, sparkle: 0.5, scale: 1.2, plinth: 0.7 },
};
export const WISH19_FEATURES = [
  { id: 'statue', name: 'THE STATUE OF YOU', by: 'RYAN' },
];
for (const f of WISH19_FEATURES) if (!WISH_FEATURES.some((x) => x.id === f.id)) WISH_FEATURES.push(f);

export const STATUE_POSES = ['hero', 'flex', 'point', 'think'];
export const STATUE_LINES = [
  'A STATUE OF YOU. SOLID GOLD. (GOLD PAINT. SOLID WAX)',
  'THE SCULPTOR SAYS THE ANTENNAE WERE THE HARD PART.',
  'IT IS LIFE SIZE. YOU ASKED FOR BIGGER. THE CEILING SAID NO.',
  'YOU LOOK GREAT. YOU HAVE NEVER LOOKED THIS STILL.',
  'EVERY BEE SEES THEIR OWN NAME ON IT. DO NOT TELL THE OTHERS.',
  'THE QUEEN WANTED ONE TOO. SHE IS ON THE WAITING LIST.',
  'A PIGEON LANDED ON IT ONCE. WE DO NOT HAVE PIGEONS. NOBODY KNOWS.',
  'ERECTED IN HONOR OF: YOU. FOR: SHOWING UP.',
];

const on = (x, id) => (x.wishOn ? x.wishOn(id) : true);
// what goes on the plaque: your name, in capitals, nothing fancy
export function plaqueName(name) {
  const s = String(name == null ? '' : name).toUpperCase().replace(/[^A-Z0-9 _\-.]/g, '').trim().slice(0, 16);
  return s || 'YOU';
}
// a new pose each floor (pure, from the map)
export function statuePose(map) {
  const r = rng((((map && map.seed) >>> 0) ^ 0x53544154) >>> 0);
  return STATUE_POSES[Math.floor(r() * STATUE_POSES.length) % STATUE_POSES.length];
}
// where BOB stands (the same pick as wishbatch14.js), so the statue is not put on top of him
function bobSpot(map) {
  const taken = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => spawnSlot(map, i));
  for (let i = 47; i >= 8; i--) { const c = spawnSlot(map, i); if (taken.every((p) => Math.hypot(p.x - c.x, p.z - c.z) > 1.2)) return c; }
  return spawnSlot(map, 47);
}

// ---------- where the statue stands (pure, from the map): against a lounge wall, as near to where you appear as is polite ----------
export function statueSpot(map) {
  if (!map || map.city || !map.spawn || !map.roomOf || !map.type) return null;
  const S = W19.statue, base = map.spawn.y || 0;
  const goons = goonCorner(map), orbs = elementSpots(map);
  const bees = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => spawnSlot(map, i)).concat([bobSpot(map)]);
  let best = null;
  for (let k = W; k < W * (MH - 1); k++) {
    if (map.type[k] !== FLOOR || map.roomOf[k] !== 0 || map.fh[k] !== base) continue;
    const i = k % W;
    if (i < 1 || i >= W - 1) continue;
    let walls = 0;
    for (const n of [k - 1, k + 1, k - W, k + W]) if (map.type[n] === WALL) walls++;
    if (walls < 1) continue;
    const x = (i + 0.5) * T, z = (Math.floor(k / W) + 0.5) * T;
    if (!inLounge(map, x, z) || propUnder(map, x, z, 1.3) >= 0) continue;
    if (map.horse && Math.hypot(map.horse.x - x, map.horse.z - z) < 3) continue;
    const d = Math.hypot(x - map.spawn.x, z - map.spawn.z);
    if (d < S.minD) continue;
    if (goons && Math.hypot(goons.x - x, goons.z - z) < S.goons) continue;
    if (orbs.some((o) => Math.hypot(o.x - x, o.z - z) < S.orbs)) continue;
    if (bees.some((p) => Math.hypot(p.x - x, p.z - z) < S.bees)) continue;
    if (!best || d < best.d) best = { k, x, y: base, z, d };
  }
  if (!best) return null;
  const dx = map.spawn.x - best.x, dz = map.spawn.z - best.z, l = Math.hypot(dx, dz) || 1;
  return { k: best.k, x: best.x, y: best.y, z: best.z, fx: dx / l, fz: dz / l };
}

// ================= the model =================
function box(g, w, h, d, color, pos, mats, rot, emissive) { return part(g, new THREE.BoxGeometry(w, h, d), color, { pos, mats, rot: rot || [0, 0, 0], emissive: emissive || [0, 0, 0] }); }

function makePlaque(text) {
  let tex = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas'); c.width = 160; c.height = 40;
    const x = c.getContext('2d');
    if (x && x.fillRect) {
      x.fillStyle = '#3a2a10'; x.fillRect(0, 0, 160, 40);
      x.fillStyle = '#c89a30'; x.fillRect(2, 2, 156, 36);
      x.fillStyle = '#3a2a10'; x.fillRect(4, 4, 152, 32);
      x.fillStyle = '#ffd860'; x.font = 'bold 15px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(text, 80, 15, 148);
      x.fillStyle = '#c89a30'; x.font = 'bold 9px monospace';
      x.fillText('A VERY GOOD BEE', 80, 30, 148);
      tex = new THREE.CanvasTexture(c); tex.magFilter = THREE.NearestFilter;
    }
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.23), new THREE.MeshBasicMaterial(tex ? { map: tex } : { color: 0xc89a30 }));
}

// THE STATUE OF YOU: a stone plinth, a plaque with your name, and a golden bee on top, striking a pose. Faces +z
export function makeStatue(name, pose = 'hero') {
  const g = new THREE.Group(), mats = [];
  const S = W19.statue, STONE = [0.5, 0.48, 0.46], DARK = [0.34, 0.32, 0.31], GOLD = [1, 0.78, 0.2], DEEP = [0.75, 0.52, 0.08], GLOW = [0.32, 0.22, 0.03];
  box(g, 1.2, 0.14, 1.2, DARK, [0, 0.07, 0], mats);
  box(g, 1.02, S.plinth - 0.24, 1.02, STONE, [0, 0.14 + (S.plinth - 0.24) / 2, 0], mats);
  box(g, 1.14, 0.1, 1.14, DARK, [0, S.plinth - 0.05, 0], mats);
  const label = plaqueName(name);
  const plaque = makePlaque(label); plaque.position.set(0, 0.14 + (S.plinth - 0.24) / 2, 0.515); g.add(plaque);

  const bee = new THREE.Group(); bee.position.y = S.plinth; bee.scale.setScalar(S.scale); g.add(bee);
  const gold = (grp, w, h, d, pos, rot, c) => box(grp, w, h, d, c || GOLD, pos, mats, rot, GLOW);
  const legL = limb(bee, 0.14, 0.85, 0.14, DEEP, [-0.15, 0.85, 0], mats);
  const legR = limb(bee, 0.14, 0.85, 0.14, DEEP, [0.15, 0.85, 0], mats);
  const torso = new THREE.Group(); torso.position.y = 0.85; bee.add(torso);
  gold(torso, 0.56, 0.62, 0.36, [0, 0.31, 0]);
  gold(torso, 0.58, 0.12, 0.38, [0, 0.2, 0], null, DEEP);
  gold(torso, 0.58, 0.12, 0.38, [0, 0.45, 0], null, DEEP);
  gold(torso, 0.3, 0.26, 0.4, [0, 0.12, -0.3], [0.5, 0, 0]); // the abdomen
  gold(torso, 0.08, 0.08, 0.16, [0, -0.02, -0.52], [0.5, 0, 0], DEEP); // the stinger, polished
  const head = new THREE.Group(); head.position.y = 0.82; torso.add(head);
  gold(head, 0.34, 0.34, 0.34, [0, 0, 0]);
  for (const s of [-1, 1]) {
    gold(head, 0.12, 0.14, 0.04, [s * 0.09, 0.03, 0.17], null, DEEP);
    gold(head, 0.02, 0.3, 0.02, [s * 0.08, 0.3, 0.05], [0.3, 0, s * 0.3], DEEP);
  }
  gold(head, 0.14, 0.03, 0.03, [0, -0.09, 0.17], null, DEEP); // a confident smile
  const armL = limb(torso, 0.12, 0.6, 0.12, DEEP, [-0.36, 0.58, 0], mats);
  const armR = limb(torso, 0.12, 0.6, 0.12, DEEP, [0.36, 0.58, 0], mats);
  for (const s of [-1, 1]) gold(torso, 0.5, 0.03, 0.28, [s * 0.32, 0.6, -0.26], [0.2, s * 0.3, s * 0.35]); // wings, spread
  // the pose. A limb hangs down from its pivot: rotation.x < 0 swings it forward and up
  if (pose === 'flex') { armL.rotation.z = -2.3; armR.rotation.z = 2.3; legL.rotation.z = -0.15; legR.rotation.z = 0.15; }
  else if (pose === 'point') { armR.rotation.x = -1.75; armL.rotation.z = -0.5; armL.rotation.x = 0.3; legL.rotation.x = -0.35; torso.rotation.x = 0.08; }
  else if (pose === 'think') { armR.rotation.x = -2.2; armR.rotation.z = -0.55; armL.rotation.x = -0.9; armL.rotation.z = 0.7; head.rotation.x = 0.2; head.rotation.z = 0.12; }
  else { armR.rotation.x = -2.9; armR.rotation.z = 0.2; armL.rotation.z = -0.9; legL.rotation.x = -0.3; head.rotation.x = -0.25; gold(armR, 0.08, 0.1, 0.7, [0, -0.62, 0.1], null, DEEP); } // hero: the shotgun, held high
  g.userData = { mats, bee, torso, head, legL, legR, armL, armR, plaque, name: label, pose: STATUE_POSES.includes(pose) ? pose : 'hero', top: S.plinth + 2.1 * S.scale };
  return g;
}

// ================= client (the statue is only for show: the host has nothing to do) =================
export function installWishBatch19Client(Game) {
  const P = Game.prototype;
  const o = { update: P.update, resetFeatureRun: P.resetFeatureRun };
  const unparent = (m) => { if (m && m.parent) m.parent.remove(m); };
  const lounge = (g) => { const map = g.world && g.world.map; return map && g.entityRoot && g.world.stage === 'hive' && !map.city && map.spawn ? map : null; };
  Object.defineProperties(P, Object.getOwnPropertyDescriptors({
    resetFeatureRun() {
      o.resetFeatureRun.call(this);
      this.statueLine = 0; this.statueTold = false;
    },

    stepStatue(dt) {
      const map = lounge(this), want = !!(map && this.wishOn('statue'));
      const name = plaqueName(this.playerName);
      if (this.statue && (this.statue.map !== map || !want || this.statue.name !== name)) { unparent(this.statue.model); this.statue = null; }
      if (!want) return;
      if (!this.statue) {
        const at = statueSpot(map);
        let model = null;
        if (at) {
          model = makeStatue(name, statuePose(map));
          model.position.set(at.x, at.y, at.z); model.rotation.y = Math.atan2(at.fx, at.fz);
          this.entityRoot.add(model);
        }
        this.statue = { map, at, model, name, near: false, sparkT: 0 };
        if (at && !this.statueTold) { this.statueTold = true; this.ui.toast('THERE IS A GOLDEN STATUE OF YOU IN THE LOUNGE. GO AND LOOK AT IT'); }
      }
      const U = this.statue;
      if (!U.at) return;
      const me = this.mover && this.mover.pos;
      const near = !!(me && !this.dead && inLounge(map, me.x, me.z) && Math.hypot(me.x - U.at.x, me.z - U.at.z) < W19.statue.near);
      if (near && !U.near) {
        this.ui.toast(`${name}: ${STATUE_LINES[(this.statueLine || 0) % STATUE_LINES.length]}`);
        this.statueLine = (this.statueLine || 0) + 1;
        if (this.sound && this.sound.tone) { this.sound.tone({ type: 'triangle', f0: 660, f1: 990, dur: 0.18, vol: 0.05 }); this.sound.tone({ type: 'triangle', f0: 990, f1: 1320, dur: 0.22, vol: 0.04, delay: 0.14 }); }
        if (this.stats) this.stats.add('statueLooks');
      }
      U.near = near;
      if (!near || this.paused) return;
      U.sparkT -= dt;
      if (U.sparkT <= 0) { // it gleams while you admire it
        U.sparkT = W19.statue.sparkle;
        if (this.particles) this.particles.burst(U.at.x + (Math.random() - 0.5) * 0.8, U.at.y + 1.2 + Math.random() * 1.8, U.at.z + (Math.random() - 0.5) * 0.8, 2, [1, 0.9, 0.4], 0.8, 0.07, 0.7, -0.5);
      }
    },

    update(dt) {
      o.update.call(this, dt);
      if (this.mode !== 'play' || !this.world) return;
      this.stepStatue(dt);
    },
  }));
}
