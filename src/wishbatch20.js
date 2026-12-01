// WISHES, BATCH 20 (from the Petition Bee board, 2026-12-01):
//   dihlicker         THE DUNCE CAP: in a co-op lobby, each floor there is a chance that one bee spawns wearing a tall
//                     white dunce cap. Every bee in the lobby sees the same dunce (picked from the floor's seed and the
//                     party, no network needed). The dunce is told. Everyone else is told who it is. It means nothing.
import * as THREE from 'three';
import { part } from './models.js';
import { WISH_FEATURES } from './wishbatch1.js';

export const W20 = {
  dunce: { chance: 0.3, y: 0.17, gltfY: 1.95 },
};
export const WISH20_FEATURES = [
  { id: 'dunce', name: 'THE DUNCE CAP', by: 'DIHLICKER' },
];
for (const f of WISH20_FEATURES) if (!WISH_FEATURES.some((x) => x.id === f.id)) WISH_FEATURES.push(f);

export const DUNCE_SELF_LINES = [
  'YOU SPAWNED IN THE DUNCE CAP. NOBODY KNOWS WHY. LEAST OF ALL YOU',
  'THE DUNCE CAP CHOSE YOU THIS FLOOR. WEAR IT WITH... WEAR IT',
  'YOU ARE THE DUNCE. IT IS NOT PERSONAL. IT IS A LITTLE PERSONAL',
  'DUNCE CAP ON. IT DOES NOT COME OFF. WE CHECKED',
];
export const DUNCE_OTHER_LINES = [
  '%s SPAWNED IN THE DUNCE CAP',
  '%s IS THE DUNCE THIS FLOOR. BE NICE',
  'THE DUNCE CAP HAS CHOSEN %s',
  '%s IS WEARING THE CAP OF SHAME. POINT AND LAUGH (KINDLY)',
];

function hash32(str) { // FNV-1a, so every client gets the same number
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  h ^= h >>> 16; h = Math.imul(h, 0x45d9f3b) >>> 0; h ^= h >>> 16;
  return h >>> 0;
}

// who wears the dunce cap this floor (pure): null in solo play, or most floors. Same answer on every client
export function dunceOf(world, ids) {
  if (!world || !Array.isArray(ids)) return null;
  const party = [...new Set(ids.filter((x) => typeof x === 'string' && x))].sort();
  if (party.length < 2) return null; // only in a multiplayer lobby
  const key = `${world.run || 0}|${world.seed || 0}|${world.floor || 0}`;
  if (hash32(`dunce?${key}`) / 4294967296 >= W20.dunce.chance) return null;
  return party[hash32(`dunce!${key}`) % party.length];
}

// a tall white cone with a big D on a band. Sits on a head (or at the top of a model without one)
export function makeDunceCap() {
  const g = new THREE.Group(), mats = [];
  part(g, new THREE.ConeGeometry(0.17, 0.62, 8), [0.96, 0.95, 0.9], { pos: [0, 0.31, 0], mats });
  part(g, new THREE.CylinderGeometry(0.16, 0.17, 0.07, 8), [0.85, 0.15, 0.15], { pos: [0, 0.06, 0], mats });
  part(g, new THREE.BoxGeometry(0.03, 0.16, 0.02), [0.1, 0.1, 0.1], { pos: [-0.03, 0.26, 0.135], rot: [-0.27, 0, 0], mats }); // the D
  part(g, new THREE.BoxGeometry(0.05, 0.03, 0.02), [0.1, 0.1, 0.1], { pos: [0, 0.335, 0.115], rot: [-0.27, 0, 0], mats });
  part(g, new THREE.BoxGeometry(0.05, 0.03, 0.02), [0.1, 0.1, 0.1], { pos: [0, 0.185, 0.155], rot: [-0.27, 0, 0], mats });
  part(g, new THREE.BoxGeometry(0.03, 0.11, 0.02), [0.1, 0.1, 0.1], { pos: [0.035, 0.26, 0.135], rot: [-0.27, 0, 0], mats });
  g.userData = { mats, dunce: true };
  return g;
}

// put the cap on a player model (or take it off). Returns the cap or null
export function setDunceCap(model, on) {
  if (!model) return null;
  const u = model.userData || (model.userData = {});
  if (!on) { if (u.dunceCap && u.dunceCap.parent) u.dunceCap.parent.remove(u.dunceCap); u.dunceCap = null; return null; }
  if (u.dunceCap && u.dunceCap.parent) return u.dunceCap;
  const cap = makeDunceCap();
  if (u.head) { cap.position.y = W20.dunce.y + (u.hat && u.hat !== 'none' ? 0.3 : 0); u.head.add(cap); } // on top of any hat
  else { cap.position.y = W20.dunce.gltfY; model.add(cap); }
  u.dunceCap = cap;
  return cap;
}

// ================= client (only looks: the host has nothing to do) =================
export function installWishBatch20Client(Game) {
  const P = Game.prototype;
  const o = { update: P.update, resetFeatureRun: P.resetFeatureRun };
  Object.defineProperties(P, Object.getOwnPropertyDescriptors({
    resetFeatureRun() {
      if (o.resetFeatureRun) o.resetFeatureRun.call(this);
      this.dunceKey = null; this.dunceId = null; this.dunceLine = 0;
    },

    dunceParty() {
      return [this.myId, ...(this.net && this.net.connected ? this.net.connected : []), ...(this.others ? this.others.keys() : [])];
    },

    stepDunce() {
      const w = this.world;
      const on = !!(w && this.wishOn('dunce'));
      const id = on ? dunceOf(w, this.dunceParty()) : null;
      const key = on && w ? `${w.run}|${w.seed}|${w.floor}|${id}` : null;
      if (key !== this.dunceKey) {
        const fresh = !!(w && this.dunceKey && !this.dunceKey.startsWith(`${w.run}|${w.seed}|${w.floor}|`)) || this.dunceKey == null;
        this.dunceKey = key; this.dunceId = id;
        if (id && fresh && this.ui) {
          const n = this.dunceLine || 0; this.dunceLine = n + 1;
          if (id === this.myId) this.ui.toast(DUNCE_SELF_LINES[n % DUNCE_SELF_LINES.length]);
          else {
            const name = String((this.net && this.net.nameOf ? this.net.nameOf(id) : '') || 'SOMEONE').toUpperCase().slice(0, 20);
            this.ui.toast(DUNCE_OTHER_LINES[n % DUNCE_OTHER_LINES.length].replace('%s', name));
          }
          if (this.sound && this.sound.tone) { this.sound.tone({ type: 'square', f0: 392, f1: 370, dur: 0.25, vol: 0.04 }); this.sound.tone({ type: 'square', f0: 370, f1: 300, dur: 0.5, vol: 0.04, delay: 0.27 }); } // wah wah
        }
      }
      if (this.others) for (const [oid, ot] of this.others) if (ot && ot.model) setDunceCap(ot.model, oid === id);
      if (this.selfModel) setDunceCap(this.selfModel, !!id && id === this.myId);
    },

    update(dt) {
      o.update.call(this, dt);
      if (this.mode !== 'play' || !this.world) return;
      this.stepDunce();
    },
  }));
}
