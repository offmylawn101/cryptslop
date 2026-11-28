// WISHES, BATCH 18 (from the Petition Bee board, 2026-11-28):
//   dihlicker         THE CUDDLE ROOM: on some floors one small room of the hive is THE CUDDLE ROOM. Five BUZZBYS live
//                     in it. Walk in and all five fly over and cuddle you: hearts, kind words, and a little health back.
//                     Nothing spawns in there
//   caspergrenryd     EVIL BOB: Bob has a brother. Same shirt in black, a red tie, a small evil beard and a mug of
//                     scalding black coffee, which he throws at you. From floor 2, now and then, he is somewhere in the hive
import * as THREE from 'three';
import { ENEMY_BUILDERS, part, limb } from './models.js';
import { ENEMY_TYPES } from './data.js';
import { rng, T, W, FLOOR, isPit, tileIndexAt } from './mapgen.js';
import { WISH_FEATURES } from './wishbatch1.js';
import { BOB_LINES } from './wishbatch14.js';
import { pickCourt } from './wishbatch15.js';

export const W18 = {
  cuddle: { chance: 0.5, n: 5, minSide: 3, ring: 0.6, home: 1.7, speed: 7, close: 1.1, need: 3, heal: 3, every: 1, budget: 30, talk: 4, heart: 0.3 },
  evil: { from: 2, chance: 0.4, near: 16, talk: 7 },
};
export const WISH18_FEATURES = [
  { id: 'cuddle', name: 'THE CUDDLE ROOM (FIVE BUZZBYS)', by: 'DIHLICKER' },
  { id: 'evilbob', name: "EVIL BOB (BOB'S BROTHER)", by: 'CASPERGRENRYD' },
];
for (const f of WISH18_FEATURES) if (!WISH_FEATURES.some((x) => x.id === f.id)) WISH_FEATURES.push(f);

export const CUDDLE_LINES = [
  'YOU ARE DOING GREAT.', 'WE SAVED YOU A SPOT. IT IS THE MIDDLE.', 'GROUP HUG. NO, CLOSER.', 'YOU SMELL LIKE GUNPOWDER. WE LIKE IT.',
  'STAY AS LONG AS YOU WANT. THE HIVE CAN WAIT.', 'THERE ARE FIVE OF US. WE COUNTED. TWICE.', 'BZZ <3', 'WHO HURT YOU? WAS IT THE BRUTE? IT WAS THE BRUTE.',
  'ONE MORE MINUTE. ONE MORE.', 'WE TELL THE OTHER BUZZBY ABOUT YOU.',
];
export const EVIL_BOB_LINES = [
  'I AM EVIL BOB. BOB IS MY BROTHER. I AM THE EVIL ONE.', 'THIS COFFEE IS NOT DECAF.', 'BOB GOT WISHED FOR FIRST. I NEVER FORGAVE HIM.',
  'I DO NOT STAND IN LOUNGES. I LOITER. IT IS DIFFERENT.', 'MOTHER ALWAYS LIKED BOB. EVERYBODY LIKES BOB.', 'I PARK ACROSS TWO SPACES. ON PURPOSE.',
  'HOLD STILL. IT IS A DARK ROAST.', 'I REPLY ALL. TO EVERYTHING.',
];
export const EVIL_BOB_LAST = ['TELL BOB... HE STILL OWES ME FIVE HONEY.', 'TELL BOB... I KEPT HIS STAPLER.', 'THIS IS NOT OVER. I HAVE A COUSIN. EVIL GARY.'];
const BOB_ABOUT = 'YOU MET MY BROTHER? SORRY ABOUT HIM. HE DRINKS REGULAR.';
if (!BOB_LINES.includes(BOB_ABOUT)) BOB_LINES.push(BOB_ABOUT); // Bob has heard

const on = (x, id) => (x.wishOn ? x.wishOn(id) : true);
const ORDINARY_NOT = ['fingler', 'chicken', 'sabrematon', 'stickman', 'deputy', 'withered', 'frostboom', 'blasthead', 'longodds', 'evilbob'];

// ---------- which room is THE CUDDLE ROOM (pure, from the map, so every machine agrees): the smallest plain, flat room ----------
export function cuddleRoom(map) {
  if (!map || map.city || !map.rooms || !map.roomOf || !map.spawn) return null;
  const C = W18.cuddle;
  if (rng(((map.seed >>> 0) ^ 0x43554444) >>> 0)() >= C.chance) return null;
  const court = pickCourt(map);
  let best = null;
  map.rooms.forEach((r, n) => {
    if (n === 0 || n === court || Math.min(r.w, r.h) < C.minSide) return;
    if ((map.vaults || []).some((v) => v.room === n) || (map.realRooms || []).some((v) => v.room === n)) return;
    const kc = r.cy * W + r.cx, h0 = map.fh[kc];
    if (map.type[kc] !== FLOOR || map.roomOf[kc] !== n || isPit(h0)) return;
    let tiles = 0;
    for (let j = r.y; j < r.y + r.h; j++) for (let i = r.x; i < r.x + r.w; i++) {
      const k = j * W + i;
      if (map.roomOf[k] !== n || map.type[k] !== FLOOR) continue;
      if (map.fh[k] !== h0 || (map.realOf && map.realOf[k] >= 0)) { tiles = -1e9; }
      tiles++;
    }
    if (tiles < C.minSide * C.minSide) return;
    const x0 = r.x * T, x1 = (r.x + r.w) * T, z0 = r.y * T, z1 = (r.y + r.h) * T;
    const inside = (p) => p && p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1;
    if (inside(map.exit) || inside(map.spawn) || inside(map.horse) || (map.props || []).some(inside)) return;
    if ((map.challenges || []).some((c) => (c.tiles || []).some((k) => map.roomOf[k] === n))) return;
    const a = r.w * r.h;
    if (!best || a < best.a) best = { n, a, x: (r.cx + 0.5) * T, y: h0, z: (r.cy + 0.5) * T };
  });
  return best ? { n: best.n, x: best.x, y: best.y, z: best.z } : null;
}
export function inCuddleRoom(map, room, x, y, z) {
  if (!map || !room) return false;
  const k = tileIndexAt(map, x, z);
  return k >= 0 && map.roomOf[k] === room.n && Math.abs(y - room.y) < 2.5;
}
// where the five wait when nobody is in: a ring around the middle
export function cuddleSpots(room) {
  const C = W18.cuddle, out = [];
  for (let i = 0; i < C.n; i++) { const a = (i / C.n) * Math.PI * 2; out.push({ x: room.x + Math.sin(a) * C.home, y: room.y, z: room.z + Math.cos(a) * C.home }); }
  return out;
}

// ================= host: nothing spawns in THE CUDDLE ROOM, and EVIL BOB is somewhere on the floor =================
export function installWishBatch18(Sim) {
  const S = Sim.prototype;
  const o = { spawnEnemies: S.spawnEnemies };
  Object.defineProperties(S, Object.getOwnPropertyDescriptors({
    spawnEnemies() {
      o.spawnEnemies.call(this);
      if (this.stage !== 'hive' || !this.map) return;
      const plain = (e) => !e.def.boss && !e.def.npc && !e.def.hunter && !e.def.unkillable;
      const room = on(this, 'cuddle') ? cuddleRoom(this.map) : null;
      if (room) {
        const here = [...this.enemies.values()].filter((e) => plain(e) && inCuddleRoom(this.map, room, e.x, room.y, e.z));
        if (here.length < this.enemies.size) for (const e of here) this.enemies.delete(e.id); // never the whole floor
      }
      if (this.floor < W18.evil.from || !on(this, 'evilbob')) return;
      // his own dice, from the floor's seed: the rest of the floor's rolls stay where they were
      const R = rng((((this.map.seed >>> 0) ^ 0x4556494c) + this.floor * 7919) >>> 0);
      if (R() >= W18.evil.chance) return;
      const real = (this.map.realRooms || []).map((rr) => this.map.rooms[rr.room]);
      const inReal = (e) => { const i = Math.floor(e.x / T), j = Math.floor(e.z / T); return real.some((r) => i >= r.x && i < r.x + r.w && j >= r.y && j < r.y + r.h); }; // a REAL ROOM holds only randomlings
      const pool = [...this.enemies.values()].filter((e) => plain(e) && !e.def.randomling && !e.tier && !e.el && !(e.affixes && e.affixes.length) && !ORDINARY_NOT.includes(e.type) && !inReal(e));
      if (!pool.length) return;
      const e = pool[Math.floor(R() * pool.length)];
      this.enemies.delete(e.id);
      const bob = this.addEnemy('evilbob', e.x, e.y, e.z, 1 + 0.2 * (this.floor - 1));
      if (bob && e.paced) { bob.paced = true; bob.speedMul = (bob.speedMul || 1) * (e.speedMul || 1); } // as fast as the foe he replaced (wishbatch7.js)
    },
  }));
}

// ================= models =================
function box(g, w, h, d, color, pos, mats, rot, emissive, opacity) { return part(g, new THREE.BoxGeometry(w, h, d), color, { pos, mats, rot: rot || [0, 0, 0], emissive: emissive || [0, 0, 0], opacity: opacity == null ? 1 : opacity }); }

// EVIL BOB: Bob, but evil. Black shirt, red tie, charcoal slacks, angry eyebrows, a small pointed beard, a black mug that steams
export function makeEvilBob() {
  const g = new THREE.Group(), mats = [];
  const SKIN = [0.95, 0.72, 0.15], BLK = [0.08, 0.06, 0.07], SHIRT = [0.12, 0.11, 0.14], SLACKS = [0.22, 0.21, 0.25], TIE = [0.85, 0.08, 0.1], RED = [1, 0.1, 0.05];
  const body = new THREE.Group(); g.add(body);
  const legL = limb(body, 0.17, 0.8, 0.2, SLACKS, [-0.14, 0.85, 0], mats);
  const legR = limb(body, 0.17, 0.8, 0.2, SLACKS, [0.14, 0.85, 0], mats);
  for (const l of [legL, legR]) box(l, 0.19, 0.1, 0.3, BLK, [0, -0.8, 0.04], mats);
  box(body, 0.52, 0.62, 0.34, SHIRT, [0, 1.15, 0], mats);
  box(body, 0.08, 0.42, 0.02, TIE, [0, 1.17, 0.18], mats, null, [0.3, 0.02, 0.02]);
  box(body, 0.14, 0.07, 0.02, [0.9, 0.1, 0.1], [-0.14, 1.32, 0.18], mats, null, [0.4, 0.03, 0.03]); // HELLO MY NAME IS EVIL BOB
  box(body, 0.56, 0.08, 0.36, BLK, [0, 0.86, 0], mats);
  const head = new THREE.Group(); head.position.set(0, 1.7, 0); body.add(head);
  box(head, 0.42, 0.4, 0.4, SKIN, [0, 0, 0], mats);
  for (let k = 0; k < 2; k++) box(head, 0.43, 0.06, 0.41, BLK, [0, 0.04 - k * 0.14, 0], mats);
  for (const s of [-1, 1]) {
    box(head, 0.08, 0.07, 0.02, RED, [s * 0.1, 0.02, 0.21], mats, null, [0.9, 0.08, 0.03]); // the eyes. They are red. That is how you know
    box(head, 0.13, 0.035, 0.03, BLK, [s * 0.1, 0.1, 0.215], mats, [0, 0, s * -0.5]); // angry eyebrows
    box(head, 0.02, 0.28, 0.02, BLK, [s * 0.1, 0.32, 0], mats, [0, 0, s * 0.3]);
    box(head, 0.05, 0.05, 0.05, RED, [s * 0.14, 0.46, 0], mats, null, [0.5, 0.04, 0.02]); // antenna tips, like little horns
  }
  box(head, 0.14, 0.03, 0.02, BLK, [0, -0.1, 0.21], mats, [0, 0, 0.18]); // a smirk
  box(head, 0.1, 0.12, 0.05, BLK, [0, -0.24, 0.19], mats); box(head, 0.05, 0.08, 0.04, BLK, [0, -0.33, 0.19], mats); // the beard
  const armL = limb(body, 0.12, 0.55, 0.12, SKIN, [-0.33, 1.42, 0], mats);
  const armR = limb(body, 0.12, 0.55, 0.12, SKIN, [0.33, 1.42, 0], mats);
  for (const a of [armL, armR]) box(a, 0.15, 0.18, 0.15, SHIRT, [0, -0.05, 0], mats);
  const mug = box(armR, 0.16, 0.18, 0.16, BLK, [0, -0.6, 0.06], mats);
  const steam = box(armR, 0.08, 0.14, 0.08, [1, 0.5, 0.2], [0, -0.42, 0.06], mats, null, [0.8, 0.3, 0.05], 0.6);
  const wings = [];
  for (const s of [-1, 1]) { const pv = new THREE.Group(); pv.position.set(s * 0.12, 1.35, -0.19); body.add(pv); box(pv, 0.34, 0.02, 0.2, [0.5, 0.2, 0.25], [s * 0.17, 0, 0], mats, null, null, 0.5); wings.push(pv); }
  g.userData = { mats, body, head, legL, legR, armL, armR, wings, mug, steam, kind: 'walker', stride: 6, w18: 'evilbob' };
  return g;
}
for (const [t, fn] of [['evilbob', makeEvilBob]]) { const i = ENEMY_TYPES.indexOf(t); if (i >= 0) ENEMY_BUILDERS[i] = fn; }

// A BUZZBY, in the round at last: a small fat bee with two stripes, a big head, little wings and a happy face. Faces +z
export function makeBuzzby() {
  const g = new THREE.Group(), mats = [];
  const YEL = [1, 0.75, 0.13], DARK = [0.13, 0.06, 0.03];
  const body = new THREE.Group(); g.add(body);
  box(body, 0.34, 0.3, 0.4, YEL, [0, 0, -0.1], mats, null, [0.15, 0.1, 0.01]);
  for (const z of [-0.2, -0.04]) box(body, 0.35, 0.31, 0.07, DARK, [0, 0, z], mats);
  box(body, 0.06, 0.06, 0.1, DARK, [0, -0.02, -0.34], mats); // the stinger. It is for show
  box(body, 0.3, 0.28, 0.26, YEL, [0, 0.06, 0.22], mats, null, [0.15, 0.1, 0.01]); // the head
  for (const s of [-1, 1]) {
    box(body, 0.07, 0.09, 0.02, DARK, [s * 0.08, 0.1, 0.355], mats); box(body, 0.03, 0.03, 0.02, [1, 1, 1], [s * 0.09, 0.13, 0.36], mats, null, [0.6, 0.6, 0.6]);
    box(body, 0.05, 0.03, 0.02, [1, 0.45, 0.55], [s * 0.12, 0.02, 0.355], mats); // rosy cheeks
    box(body, 0.02, 0.16, 0.02, DARK, [s * 0.07, 0.27, 0.22], mats, [0.2, 0, s * -0.3]);
    for (const z of [-0.18, 0]) box(body, 0.03, 0.1, 0.03, DARK, [s * 0.1, -0.2, z], mats);
  }
  box(body, 0.08, 0.02, 0.02, [0.5, 0.12, 0.06], [0, 0, 0.355], mats); // a smile
  const wings = [];
  for (const s of [-1, 1]) { const pv = new THREE.Group(); pv.position.set(s * 0.08, 0.16, -0.08); body.add(pv); box(pv, 0.26, 0.02, 0.16, [0.82, 0.92, 1], [s * 0.13, 0, 0], mats, null, null, 0.6); wings.push(pv); }
  g.userData = { mats, body, wings };
  return g;
}
function makeSign18(text, w, h, bg, fg) {
  let tex = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas'); c.width = 160; c.height = 32;
    const x = c.getContext('2d');
    if (x && x.fillRect) {
      x.fillStyle = bg; x.fillRect(0, 0, 160, 32);
      x.fillStyle = fg; x.font = 'bold 15px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(text, 80, 17);
      tex = new THREE.CanvasTexture(c); tex.magFilter = THREE.NearestFilter;
    }
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial(tex ? { map: tex, side: THREE.DoubleSide } : { color: 0xff70a0, side: THREE.DoubleSide }));
}

// ================= client =================
export function installWishBatch18Client(Game) {
  const P = Game.prototype;
  const o = { update: P.update, resetFeatureRun: P.resetFeatureRun, onMyKill: P.onMyKill };
  const unparent = (m) => { if (m && m.parent) m.parent.remove(m); };
  const EVIL = ENEMY_TYPES.indexOf('evilbob');
  const tone = (g, a) => { if (g.sound && g.sound.tone) g.sound.tone(a); };
  Object.defineProperties(P, Object.getOwnPropertyDescriptors({
    resetFeatureRun() {
      o.resetFeatureRun.call(this);
      this.cuddleLeft = 0; this.cuddleMap = null; this.evilSeen = new Set(); this.evilTalkAt = 0; this.evilLine = 0;
    },

    // ---------- THE CUDDLE ROOM ----------
    stepCuddle(dt) {
      const map = this.world && this.world.map;
      const ok = !!(map && this.entityRoot && this.world.stage === 'hive' && !map.city && this.wishOn('cuddle'));
      if (this.cuddle && (this.cuddle.map !== map || !ok)) { unparent(this.cuddle.group); this.cuddle = null; }
      if (!ok) return;
      const C = W18.cuddle;
      if (!this.cuddle) {
        const room = cuddleRoom(map), group = new THREE.Group(), list = [];
        if (room) {
          cuddleSpots(room).forEach((s, i) => {
            const m = makeBuzzby();
            m.position.set(s.x, s.y + 1, s.z); m.rotation.y = Math.atan2(room.x - s.x, room.z - s.z) + Math.PI;
            group.add(m); list.push({ home: s, mesh: m, ph: i * 1.3 });
          });
          const sign = makeSign18('THE CUDDLE ROOM', 2.4, 0.48, '#40102a', '#ff90c0'); sign.position.set(room.x, room.y + 3.1, room.z); group.add(sign);
          this.entityRoot.add(group);
          group.userData.sign = sign;
        }
        this.cuddle = { map, room, group, list, inside: false, hugT: 0, healT: 0, talkT: 1.2, heartT: 0, line: 0, hugging: false };
        if (this.cuddleMap !== map) { this.cuddleMap = map; this.cuddleLeft = room ? C.budget : 0; } // each floor's room has its own hugs
      }
      const U = this.cuddle;
      if (!U.room) return;
      const me = this.mover && this.mover.pos, t = this.time || 0;
      const inside = !!(me && !this.dead && inCuddleRoom(map, U.room, me.x, me.y, me.z));
      if (inside && !U.inside) {
        this.ui.banner('THE CUDDLE ROOM. FIVE BUZZBYS. THERE IS NO ESCAPE (THERE IS. IT IS THE DOOR)', 4);
        tone(this, { type: 'sine', f0: 520, f1: 780, dur: 0.25, vol: 0.06 });
        const bd = this.buddy;
        if (bd && bd.enabled) { bd.say = 'THOSE ARE MY COUSINS. ALL FIVE.'; bd.sayT = 3.5; bd.sayPri = 3; bd.lastSay = this.time; bd.mood = 2; }
        if (this.stats) this.stats.add('cuddleRooms');
      }
      U.inside = inside;
      if (U.group.userData.sign && me) U.group.userData.sign.rotation.y = Math.atan2(me.x - U.room.x, me.z - U.room.z);
      let close = 0;
      U.list.forEach((b, i) => {
        const p = b.mesh.position, u = b.mesh.userData;
        let tx, ty, tz;
        if (inside) { const a = (i / C.n) * Math.PI * 2 + t * 0.7; tx = me.x + Math.sin(a) * C.ring; tz = me.z + Math.cos(a) * C.ring; ty = me.y + 0.75 + Math.sin(t * 3 + b.ph) * 0.12 + (i % 2) * 0.35; }
        else { tx = b.home.x; tz = b.home.z; ty = b.home.y + 1 + Math.sin(t * 2 + b.ph) * 0.15; }
        const dx = tx - p.x, dy = ty - p.y, dz = tz - p.z, d = Math.hypot(dx, dy, dz), step = Math.min(d, C.speed * dt);
        if (d > 0.001) { p.x += dx / d * step; p.y += dy / d * step; p.z += dz / d * step; }
        const fx = inside ? me.x - p.x : U.room.x - p.x, fz = inside ? me.z - p.z : U.room.z - p.z;
        if (Math.hypot(fx, fz) > 0.05) b.mesh.rotation.y = Math.atan2(fx, fz);
        const hug = inside && Math.hypot(me.x - p.x, me.z - p.z) < C.close;
        if (hug) close++;
        u.body.rotation.z = hug ? Math.sin(t * 9 + b.ph) * 0.25 : 0; // a happy wiggle
        const fl = Math.sin(t * 50 + b.ph) * 0.6; u.wings[0].rotation.z = 0.25 + fl; u.wings[1].rotation.z = -0.25 - fl;
      });
      U.hugging = close >= C.need;
      if (!U.hugging || this.paused) return;
      U.heartT -= dt; U.talkT -= dt; U.healT -= dt;
      if (U.heartT <= 0) { U.heartT = C.heart; if (this.particles) this.particles.burst(me.x, me.y + 1.3, me.z, 3, [1, 0.45, 0.65], 1.2, 0.09, 0.9, -1.5); }
      if (U.talkT <= 0) { U.talkT = C.talk; this.ui.toast(`BUZZBY: ${CUDDLE_LINES[U.line++ % CUDDLE_LINES.length]}`); tone(this, { type: 'triangle', f0: 660, f1: 880, dur: 0.1, vol: 0.04 }); }
      if (U.healT <= 0) {
        U.healT = C.every;
        if ((this.cuddleLeft || 0) > 0 && (this.hp ?? 100) < (this.maxHp ?? 100)) {
          const a = Math.min(C.heal, this.cuddleLeft);
          this.cuddleLeft -= a;
          this.toHost({ t: 'heal', a }, true);
          if (this.cuddleLeft <= 0) this.ui.toast('BUZZBY: THAT IS ALL THE HEALING WE HAVE. THE CUDDLES ARE UNLIMITED');
        }
      }
    },

    // ---------- EVIL BOB: you are told, he talks, and he has last words ----------
    stepEvilBob(dt) {
      if (!this.enemies || EVIL < 0) return;
      const me = this.mover && this.mover.pos, t = this.time || 0;
      for (const [id, e] of this.enemies) {
        if (e.type !== EVIL || !e.model || e.goneT) continue;
        const u = e.model.userData;
        if (u.steam) { u.steam.position.y = -0.42 + ((t * 0.5 + id * 0.37) % 1) * 0.16; u.steam.visible = Math.floor(t * 6 + id) % 3 !== 0; }
        if (!this.evilSeen) this.evilSeen = new Set();
        if (!this.evilSeen.has(id)) {
          this.evilSeen.add(id);
          this.ui.banner("EVIL BOB IS ON THIS FLOOR. HE IS BOB'S BROTHER. HE IS EVIL", 4);
          tone(this, { type: 'sawtooth', f0: 180, f1: 90, dur: 0.5, vol: 0.07 });
          if (this.stats) this.stats.add('evilBobs');
        }
        const q = e.model.position;
        if (me && !this.dead && t >= (this.evilTalkAt || 0) && Math.hypot(q.x - me.x, q.z - me.z) < W18.evil.near && Math.abs(q.y - me.y) < 4) {
          this.evilTalkAt = t + W18.evil.talk;
          this.ui.toast(`EVIL BOB: ${EVIL_BOB_LINES[(this.evilLine || 0) % EVIL_BOB_LINES.length]}`);
          this.evilLine = (this.evilLine || 0) + 1;
        }
      }
    },
    onMyKill(m) {
      o.onMyKill.call(this, m);
      if (!m || m.type !== EVIL || EVIL < 0) return;
      this.ui.toast(`EVIL BOB: ${EVIL_BOB_LAST[Math.floor(Math.random() * EVIL_BOB_LAST.length)]}`);
      if (this.addStyle) this.addStyle(25, 'SIBLING RIVALRY');
      if (this.stats) this.stats.add('evilBobKills');
    },

    update(dt) {
      o.update.call(this, dt);
      if (this.mode !== 'play' || !this.world) return;
      this.stepCuddle(dt);
      this.stepEvilBob(dt);
    },
  }));
}
