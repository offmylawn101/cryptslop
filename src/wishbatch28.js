// WISHES, BATCH 28 (from the Petition Bee board, 2026-12-08):
//   andersonedwards2  SUPER MEGA OMEGA MARROW-LORD (PHASE IV): an original 4-phase skeletal-hive
//                     bullet-hell overlord boss. Appears in the natural boss rotation AND can be
//                     guaranteed on your next boss door via the OMEGA CHALLENGE ALTAR in the
//                     Honey Lounge. Escalates through 4 distinct phases (Calcium Warm-Up, Hyper
//                     Marrow Overdrive, Mega Fracture Singularity, and Super Mega Omega Last Breath)
//                     with Marrow Turret sweeping beams, Bone-Spire waves, Telekinetic Gravity Slams,
//                     Phantom Sidesteps, and a Phase 4 Omega Carousel finale with an exhausted
//                     stagger window. Defeating him unlocks the OMEGA SKULL CROWN cosmetic hat.
import * as THREE from 'three';
import { ENEMIES, ENEMY_TYPES, ATTACK_CD } from './data.js';
import { ENEMY_BUILDERS, part } from './models.js';
import { rng, T, W, FLOOR, propUnder } from './mapgen.js';
import { drawSmall } from './font.js';
import { WISH_FEATURES } from './wishbatch1.js';

const r2 = (v) => Math.round(v * 100) / 100;
const on = (x, id) => (x && x.wishOn ? x.wishOn(id) : true);

export const WISH28_FEATURES = [
  { id: 'marrowlord', name: 'OMEGA MARROW-LORD (4-PHASE BOSS)', by: 'ANDERSONEDWARDS2' },
];
for (const f of WISH28_FEATURES) if (!WISH_FEATURES.some((x) => x.id === f.id)) WISH_FEATURES.push(f);

export const W28 = {
  standIn: 'warden',
  thresholds: [0.75, 0.50, 0.25], // HP fractions triggering Phases 2, 3, 4
  phaseBoost: {
    speed: [1.0, 1.12, 1.24, 1.38],
    dmg: [1.0, 1.12, 1.25, 1.40],
    cdMul: [1.0, 0.88, 0.76, 0.62],
  },
  beam: {
    telegraph: 0.68,
    width: 1.35,
    len: 28,
    dmg: 22,
    counts: [1, 2, 3, 3],
  },
  bonewall: {
    speed: 15,
    dmg: 13,
    count: 7,
    spread: 1.15,
    waves: [1, 2, 2, 3],
  },
  gravslam: {
    windup: 0.58,
    liftVy: 11.5,
    shockV: 13,
    shockMax: 22,
    dmg: 20,
  },
  blink: {
    dist: 7.5,
    shards: [5, 7, 9, 11],
    speed: 17,
    dmg: 12,
  },
  omeganova: {
    dur: 2.6,
    tick: 0.13,
    exhaustSec: 2.0,
    vulnMul: 1.35,
    dmg: 13,
    speed: 11,
  },
  altar: {
    near: 2.7,
  },
  reward: {
    style: 300,
    honeyBonus: 150,
  },
};

Object.assign(ATTACK_CD, {
  bonewall: 2.4,
  marrowbeam: 2.9,
  gravslam: 3.1,
  marrowblink: 2.0,
  omeganova: 4.2,
});

export const MARROW_PHASES = [
  {
    phase: 1,
    roman: 'I',
    title: 'CALCIUM WARM-UP',
    banner: 'SUPER MEGA OMEGA MARROW-LORD ENTERS: PHASE I - CALCIUM WARM-UP!',
    color: '#40f0ff',
    rgb: [0.22, 0.92, 1.0],
    turrets: 1,
    pattern: ['bonewall', 'marrowbeam', 'marrowblink', 'gravslam', 'bonewall'],
  },
  {
    phase: 2,
    roman: 'II',
    title: 'HYPER MARROW OVERDRIVE',
    banner: 'PHASE II: HYPER MARROW OVERDRIVE! DOUBLE TURRETS ONLINE!',
    color: '#6b7bff',
    rgb: [0.42, 0.48, 1.0],
    turrets: 2,
    pattern: ['marrowbeam', 'bonewall', 'marrowblink', 'gravslam', 'marrowbeam', 'bonewall'],
  },
  {
    phase: 3,
    roman: 'III',
    title: 'MEGA FRACTURE SINGULARITY',
    banner: 'PHASE III: MEGA FRACTURE SINGULARITY! GRAVITY IS BROKEN!',
    color: '#ff42e6',
    rgb: [1.0, 0.25, 0.90],
    turrets: 3,
    pattern: ['gravslam', 'marrowbeam', 'marrowblink', 'bonewall', 'marrowbeam', 'gravslam', 'bonewall'],
  },
  {
    phase: 4,
    roman: 'IV',
    title: 'SUPER MEGA OMEGA LAST BREATH',
    banner: 'PHASE IV: SUPER MEGA OMEGA LAST BREATH!! SURVIVE THE FINALE!',
    color: '#ffd840',
    rgb: [1.0, 0.85, 0.25],
    turrets: 4,
    pattern: ['omeganova', 'marrowbeam', 'marrowblink', 'gravslam', 'bonewall', 'marrowbeam', 'omeganova'],
  },
];

export const MARROW_BLINK_QUIPS = [
  'TOO SLOW!',
  'NOPE! TRY AGAIN!',
  'NOT EVEN CLOSE!',
  'NICE AIM, BEE!',
  'MY TURN!',
];

export const MARROW_BUZZBY_LINES = {
  intro: 'OH NO. HIS HEALTH BAR HAS FOUR PHASES. GOOD LUCK, CHAMP.',
  phase4: 'PHASE FOUR?! HE REFUSES TO STAY DOWN! WATCH THE LASER CAROUSEL!',
  defeat: 'YOU ACTUALLY BEAT PHASE FOUR! THAT SKULL CROWN LOOKS GREAT ON YOU!',
};

// ================= pure helpers (unit tested) =================
export function marrowPhaseForRatio(ratio) {
  const r = Number.isFinite(ratio) ? ratio : 1;
  if (r <= W28.thresholds[2]) return 4;
  if (r <= W28.thresholds[1]) return 3;
  if (r <= W28.thresholds[0]) return 2;
  return 1;
}

export function marrowPhaseMeta(phase) {
  const idx = Math.max(0, Math.min(MARROW_PHASES.length - 1, (Math.floor(phase) || 1) - 1));
  return MARROW_PHASES[idx];
}

export function marrowAttackDamage(base, phase = 1, floor = 1, dmgMul = 1) {
  const pIdx = Math.max(0, Math.min(3, (Math.floor(phase) || 1) - 1));
  const fl = Math.max(1, floor || 1);
  return Math.round(base * W28.phaseBoost.dmg[pIdx] * (1 + 0.06 * (fl - 1)) * Math.max(0.1, dmgMul || 1));
}

export function isPointInBeam(x0, z0, x1, z1, px, pz, halfWidth = W28.beam.width) {
  const vx = x1 - x0, vz = z1 - z0;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) return Math.hypot(px - x0, pz - z0) <= halfWidth;
  const t = Math.max(0, Math.min(1, ((px - x0) * vx + (pz - z0) * vz) / lenSq));
  const cx = x0 + vx * t, cz = z0 + vz * t;
  return Math.hypot(px - cx, pz - cz) <= halfWidth;
}

export function awardMarrowCrown(meta) {
  if (!meta) return false;
  if (!Array.isArray(meta.hats)) meta.hats = [];
  const had = meta.hats.includes('marrow');
  if (!had) meta.hats.push('marrow');
  meta.hat = 'marrow';
  return !had;
}

export function canToggleOmegaAltar(g) {
  if (!g || g.mode !== 'play' || g.dead || g.paused) return false;
  if (!on(g, 'marrowlord')) return false;
  if (g.casino && g.casino.open) return false;
  if (!g.w28Altar || !g.mover || !g.mover.pos) return false;
  const a = g.w28Altar, p = g.mover.pos;
  if (Math.abs(p.y - a.y) > 1.8) return false;
  return Math.hypot(p.x - a.x, p.z - a.z) <= W28.altar.near;
}

// ================= host (Sim) =================
export function installWishBatch28(Sim) {
  const S = Sim.prototype;
  const o = {
    startRun: S.startRun,
    loadFloor: S.loadFloor,
    loadTransit: S.loadTransit,
    loadBossRoom: S.loadBossRoom,
    floorMsg: S.floorMsg,
    welcomeMsg: S.welcomeMsg,
    handle: S.handle,
    think: S.think,
    damageEnemy: S.damageEnemy,
    killEnemy: S.killEnemy,
    bossAttack: S.bossAttack,
    stepBossBusy: S.stepBossBusy,
    step: S.step,
  };

  Object.defineProperties(S, Object.getOwnPropertyDescriptors({
    startRun() {
      this.w28Armed = false;
      this.w28Beams = [];
      return o.startRun.call(this);
    },

    loadFloor() {
      this.w28Beams = [];
      return o.loadFloor.call(this);
    },

    loadTransit() {
      this.w28Beams = [];
      return o.loadTransit.call(this);
    },

    floorMsg() {
      const m = o.floorMsg.call(this);
      if (this.w28Armed) m.w28a = 1;
      return m;
    },

    welcomeMsg() {
      const m = o.welcomeMsg.call(this);
      if (this.w28Armed) m.w28a = 1;
      return m;
    },

    loadBossRoom() {
      o.loadBossRoom.call(this);
      this.w28Beams = [];
      if (!on(this, 'marrowlord')) {
        this.w28Armed = false;
        this.bossQueue = (this.bossQueue || []).map((t) => (t === 'marrowlord' ? W28.standIn : t));
        return;
      }
      if (this.w28Armed) {
        this.w28Armed = false;
        if (this.bossTotal > 1 && this.bossQueue && this.bossQueue.length) {
          this.bossQueue[this.bossQueue.length - 1] = 'marrowlord';
        } else {
          this.bossQueue = ['marrowlord'];
          this.bossTotal = 1;
        }
      }
    },

    handle(from, msg) {
      if (msg && msg.t === 'w28' && msg.a === 'arm') {
        const p = this.players.get(from);
        if (!p || p.dead || this.stage !== 'hive' || !on(this, 'marrowlord')) return;
        this.w28Armed = !this.w28Armed;
        this.ev({ k: 'w28', s: 'arm', on: this.w28Armed ? 1 : 0, by: from });
        return;
      }
      return o.handle.call(this, from, msg);
    },

    damageEnemy(e, dmg, byId, src) {
      if (e && e.type === 'marrowlord' && dmg > 0) {
        if ((e.w28Invuln || 0) > this.time) return;
        let eff = dmg;
        if ((e.w28Exhaust || 0) > this.time) eff *= W28.omeganova.vulnMul;
        const curPhase = e.w28Phase || 1;
        if (curPhase < 4 && e.maxHp > 0) {
          // Stop giant single-hit bursts at the next phase boundary so every phase gets its moment
          const nextThresh = W28.thresholds[curPhase - 1];
          const floorHp = Math.max(1, Math.floor(e.maxHp * nextThresh) - 1);
          if (e.hp - eff < floorHp) eff = Math.max(1, e.hp - floorHp);
        }
        return o.damageEnemy.call(this, e, eff, byId, src);
      }
      return o.damageEnemy.call(this, e, dmg, byId, src);
    },

    killEnemy(e, byId, src) {
      const wasMarrow = !!(e && e.type === 'marrowlord' && this.enemies.has(e.id));
      const ex = wasMarrow ? e.x : 0, ey = wasMarrow ? e.y : 0, ez = wasMarrow ? e.z : 0, eid = wasMarrow ? e.id : 0;
      const r = o.killEnemy.call(this, e, byId, src);
      if (wasMarrow && !this.enemies.has(eid)) {
        this.w28Beams = [];
        this.ev({ k: 'w28', s: 'defeat', id: eid, x: r2(ex), y: r2(ey), z: r2(ez), by: byId || '' });
      }
      return r;
    },

    think(e, alive, dt, hunt) {
      if (e && e.type === 'marrowlord') {
        if (!e.w28Phase) {
          e.w28Phase = 1;
          e.w28IntroSent = true;
          this.ev({ k: 'w28', s: 'phase', id: e.id, phase: 1, x: r2(e.x), y: r2(e.y), z: r2(e.z) });
        }
        const ratio = e.hp / (e.maxHp || 1);
        const want = marrowPhaseForRatio(ratio);
        if (want > e.w28Phase) {
          const nextPhase = Math.min(4, e.w28Phase + 1);
          e.w28Phase = nextPhase;
          const meta = MARROW_PHASES[nextPhase - 1];
          e.def = { ...ENEMIES.marrowlord, pattern: meta.pattern };
          e.speedMul = W28.phaseBoost.speed[nextPhase - 1];
          e.dmgMul = W28.phaseBoost.dmg[nextPhase - 1];
          const dur = nextPhase === 4 ? 1.85 : 1.15;
          e.busy = dur;
          e.busyKind = 'w28phase';
          e.w28Invuln = this.time + (nextPhase === 4 ? 1.85 : 1.0);
          e.w28Exhaust = 0;
          e.pat = 0;
          e.patCd = 0.5;
          e.stun = 0;
          e.kb = null;
          e.state = 2;
          this.addShock(e, 11 + nextPhase * 1.5, 18 + nextPhase * 2, (16 + nextPhase * 4) * (e.dmgMul || 1));
          this.ev({ k: 'w28', s: 'phase', id: e.id, phase: nextPhase, x: r2(e.x), y: r2(e.y), z: r2(e.z) });
        }
      }
      return o.think.call(this, e, alive, dt, hunt);
    },

    bossAttack(e, p, d, atk) {
      if (!e || !p) return o.bossAttack.call(this, e, p, d, atk);
      const kind = atk.split(':')[0];
      const phase = e.w28Phase || 1;
      const fl = Math.max(1, this.floor || 1);
      const dmg = (base) => base * (e.dmgMul || 1) * (1 + 0.06 * (fl - 1));
      const oy = e.y + (e.def.hover || 0) + 1.5;

      if (e.type === 'marrowlord') {
        const cdMul = W28.phaseBoost.cdMul[Math.max(0, Math.min(3, phase - 1))];
        if (e.patCd > 0) e.patCd *= cdMul;
      }

      switch (kind) {
        case 'bonewall': {
          const waves = W28.bonewall.waves[Math.max(0, Math.min(3, phase - 1))];
          const baseYaw = Math.atan2(p.x - e.x, p.z - e.z);
          const count = W28.bonewall.count;
          const sp = W28.bonewall.speed + phase * 1.2;
          for (let w = 0; w < waves; w++) {
            const gap = (w % 2 === 0) ? Math.floor(count / 2) : (Math.floor(count / 2) + 2) % count;
            for (let k = 0; k < count; k++) {
              if (k === gap) continue; // deliberate weave gap
              const off = (k - (count - 1) / 2) * (W28.bonewall.spread / count) * 2.2;
              const a = baseYaw + off;
              const yOff = (w % 2 === 0 ? 0.9 : 1.85);
              this.addProj(
                e.x + Math.sin(a) * (1.2 + w * 0.9),
                e.y + yOff,
                e.z + Math.cos(a) * (1.2 + w * 0.9),
                Math.sin(a) * sp,
                0,
                Math.cos(a) * sp,
                dmg(W28.bonewall.dmg),
              );
            }
          }
          this.ev({ k: 'w28', s: 'bonewall', id: e.id, phase, x: r2(e.x), y: r2(e.y), z: r2(e.z) });
          return;
        }

        case 'marrowbeam': {
          const count = W28.beam.counts[Math.max(0, Math.min(3, phase - 1))];
          const beams = this.w28Beams || (this.w28Beams = []);
          const baseA = Math.atan2(p.z - e.z, p.x - e.x);
          for (let k = 0; k < count; k++) {
            const ang = baseA + ((k - (count - 1) / 2) * (Math.PI * 0.55)) + (Math.random() - 0.5) * 0.25;
            const dist = 7 + (k % 2) * 3;
            const x0 = p.x + Math.cos(ang) * dist;
            const z0 = p.z + Math.sin(ang) * dist;
            const dx = p.x - x0, dz = p.z - z0, dl = Math.hypot(dx, dz) || 1;
            const x1 = x0 + (dx / dl) * W28.beam.len;
            const z1 = z0 + (dz / dl) * W28.beam.len;
            const bid = this.nextId++;
            const y = p.y + 1.1;
            beams.push({
              id: bid,
              eid: e.id,
              x0, y, z0, x1, z1,
              t: W28.beam.telegraph,
              dmg: dmg(W28.beam.dmg),
              phase,
            });
            this.ev({
              k: 'w28', s: 'beamwarn', id: bid, phase,
              x0: r2(x0), y: r2(y), z0: r2(z0), x1: r2(x1), z1: r2(z1),
              tt: W28.beam.telegraph,
            });
          }
          e.state = 2;
          return;
        }

        case 'gravslam': {
          e.busy = W28.gravslam.windup + 0.22;
          e.busyKind = 'w28grav';
          e.w28GravDone = false;
          e.state = 2;
          this.ev({
            k: 'w28', s: 'gravwarn', id: e.id, phase,
            x: r2(p.x), y: r2(p.y), z: r2(p.z), tt: W28.gravslam.windup,
          });
          return;
        }

        case 'marrowblink': {
          const a = Math.random() * Math.PI * 2;
          let tx = e.x, tz = e.z, ty = e.y;
          for (let k = 0; k < 8; k++) {
            const ang = a + k * 0.8;
            const cx = p.x + Math.sin(ang) * W28.blink.dist;
            const cz = p.z + Math.cos(ang) * W28.blink.dist;
            const ti = this.tileAt(cx, cz);
            if (ti < 0 || !this.map || this.map.type[ti] === 1 || this.map.fh[ti] < -1.5) continue;
            tx = cx; tz = cz; ty = this.map.fh[ti] || 0;
            break;
          }
          const ox = e.x, oy0 = e.y, oz = e.z;
          e.x = tx; e.y = ty; e.z = tz;
          const shards = W28.blink.shards[Math.max(0, Math.min(3, phase - 1))];
          const aim = Math.atan2(p.x - e.x, p.z - e.z);
          for (let k = 0; k < shards; k++) {
            const off = (k - (shards - 1) / 2) * 0.14;
            const sa = aim + off;
            this.addProj(e.x, oy, e.z, Math.sin(sa) * W28.blink.speed, 0, Math.cos(sa) * W28.blink.speed, dmg(W28.blink.dmg));
          }
          this.ev({
            k: 'w28', s: 'blink', id: e.id, phase,
            x0: r2(ox), y0: r2(oy0), z0: r2(oz),
            x1: r2(tx), y1: r2(ty), z1: r2(tz),
            q: Math.floor(Math.random() * MARROW_BLINK_QUIPS.length),
          });
          return;
        }

        case 'omeganova': {
          e.busy = W28.omeganova.dur;
          e.busyKind = 'w28nova';
          e.busyTick = 0;
          e.w28Spin = Math.random() * Math.PI * 2;
          e.w28BeamSent = false;
          e.state = 2;
          this.ev({ k: 'w28', s: 'nova', id: e.id, x: r2(e.x), y: r2(e.y), z: r2(e.z) });
          return;
        }
      }
      return o.bossAttack.call(this, e, p, d, atk);
    },

    stepBossBusy(e, p, dt) {
      if (!e) return o.stepBossBusy.call(this, e, p, dt);
      const phase = e.w28Phase || 1;
      const fl = Math.max(1, this.floor || 1);
      const dmg = (base) => base * (e.dmgMul || 1) * (1 + 0.06 * (fl - 1));

      if (e.busyKind === 'w28phase') {
        e.state = e.busy > dt ? 2 : 1;
        return;
      }

      if (e.busyKind === 'w28grav') {
        e.state = 2;
        if (!e.w28GravDone && e.busy <= 0.22) {
          e.w28GravDone = true;
          this.addShock(e, W28.gravslam.shockV + phase, W28.gravslam.shockMax, dmg(W28.gravslam.dmg));
          this.ev({
            k: 'w28', s: 'gravslam', id: e.id, phase,
            vy: W28.gravslam.liftVy,
            x: r2(e.x), y: r2(e.y), z: r2(e.z),
          });
        }
        return;
      }

      if (e.busyKind === 'w28nova') {
        e.state = 2;
        e.busyTick = (e.busyTick || 0) - dt;
        if (e.busyTick <= 0) {
          e.busyTick = W28.omeganova.tick;
          e.w28Spin = (e.w28Spin || 0) + 0.42;
          for (let arm = 0; arm < 4; arm++) {
            const a = e.w28Spin + (arm * Math.PI) / 2;
            const spd = W28.omeganova.speed + (arm % 2) * 3;
            this.addProj(e.x, e.y + 1.4, e.z, Math.sin(a) * spd, 0, Math.cos(a) * spd, dmg(W28.omeganova.dmg));
          }
        }
        if (!e.w28BeamSent && e.busy <= W28.omeganova.dur * 0.5 && p) {
          e.w28BeamSent = true;
          this.bossAttack(e, p, Math.hypot(p.x - e.x, p.z - e.z), 'marrowbeam');
          // Keep omega nova running after firing cross-turrets
          e.busyKind = 'w28nova';
        }
        if (e.busy <= dt) {
          e.busy = W28.omeganova.exhaustSec;
          e.busyKind = 'w28exhaust';
          e.w28Exhaust = this.time + W28.omeganova.exhaustSec;
          e.state = 3;
          this.ev({ k: 'w28', s: 'exhaust', id: e.id, tt: W28.omeganova.exhaustSec });
        }
        return;
      }

      if (e.busyKind === 'w28exhaust') {
        e.state = e.busy > dt ? 3 : 1;
        return;
      }

      return o.stepBossBusy.call(this, e, p, dt);
    },

    step(dt) {
      const r = o.step.call(this, dt);
      if (!this.w28Beams || !this.w28Beams.length) return r;
      const alive = [...this.players.values()].filter((q) => !q.dead && !q.away);
      const keep = [];
      for (const b of this.w28Beams) {
        b.t -= dt;
        if (b.t > 0) {
          keep.push(b);
          continue;
        }
        // Only fire if boss is still alive
        if (!this.enemies.has(b.eid)) continue;
        for (const q of alive) {
          if (Math.abs((q.y + 0.9) - b.y) > 2.2) continue;
          if (!isPointInBeam(b.x0, b.z0, b.x1, b.z1, q.x, q.z, W28.beam.width)) continue;
          if (q.parryUntil > this.time) {
            this.parried(q, 1);
            continue;
          }
          this.hurtPlayer(q, b.dmg, b.x0, b.z0);
        }
        this.ev({
          k: 'w28', s: 'beamfire', id: b.id, phase: b.phase,
          x0: r2(b.x0), y: r2(b.y), z0: r2(b.z0), x1: r2(b.x1), z1: r2(b.z1),
        });
      }
      this.w28Beams = keep;
      return r;
    },
  }));
}

// ================= 3D models =================
function box(g, w, h, d, color, pos, mats, rot, emissive) {
  return part(g, new THREE.BoxGeometry(w, h, d), color, {
    pos, mats, rot: rot || [0, 0, 0], emissive: emissive || [0, 0, 0],
  });
}

// Floating Marrow Turret Skull (used both orbiting the boss and firing arena beams)
export function makeMarrowTurret(rgb = [0.22, 0.92, 1.0]) {
  const g = new THREE.Group(), mats = [];
  const bone = [0.94, 0.92, 0.86];
  // Craggy horned turret skull
  part(g, new THREE.BoxGeometry(0.46, 0.42, 0.56), bone, { pos: [0, 0.08, 0], mats, emissive: [0.14, 0.14, 0.16] });
  part(g, new THREE.BoxGeometry(0.36, 0.16, 0.42), bone, { pos: [0, -0.2, 0.08], mats, emissive: [0.1, 0.1, 0.12] });
  // Swept horns
  for (const s of [-1, 1]) {
    part(g, new THREE.ConeGeometry(0.11, 0.42, 5), bone, {
      pos: [s * 0.26, 0.24, -0.18], rot: [-0.65, 0, -s * 0.42], mats, emissive: [0.1, 0.12, 0.16],
    });
    // Glowing eye sockets
    part(g, new THREE.SphereGeometry(0.08, 6, 5), rgb, {
      pos: [s * 0.12, 0.1, 0.28], mats, emissive: rgb,
    });
  }
  // Core mouth emitter
  const core = part(g, new THREE.SphereGeometry(0.14, 8, 6), rgb, {
    pos: [0, -0.08, 0.26], mats, emissive: rgb,
  });
  g.userData = { mats, core };
  return g;
}

// SUPER MEGA OMEGA MARROW-LORD: towering floating skeletal-hive phantom overlord
export function makeMarrowLord() {
  const g = new THREE.Group(), mats = [];
  const body = new THREE.Group();
  g.add(body);

  const BONE = [0.94, 0.92, 0.86];
  const DARK = [0.08, 0.09, 0.16];
  const CLOAK = [0.12, 0.16, 0.34];
  const GOLD = [0.98, 0.78, 0.22];
  const CYAN = [0.22, 0.92, 1.0];

  // Tattered midnight royal cloak & floating lower coattails
  box(body, 1.18, 1.45, 0.62, CLOAK, [0, 1.55, -0.06], mats, null, [0.06, 0.1, 0.24]);
  box(body, 1.38, 0.26, 0.72, GOLD, [0, 2.26, -0.02], mats, null, [0.28, 0.2, 0.04]); // royal collar trim
  for (const s of [-1, 1]) {
    box(body, 0.34, 0.88, 0.16, CLOAK, [s * 0.44, 0.72, -0.18], mats, [0.14, 0, s * 0.12], [0.05, 0.08, 0.2]);
    // Spiked bone pauldrons
    part(body, new THREE.ConeGeometry(0.26, 0.56, 5), BONE, {
      pos: [s * 0.78, 2.46, 0], rot: [0, 0, -s * 0.45], mats, emissive: [0.12, 0.14, 0.18],
    });
  }

  // Exposed ribcage & glowing reactor heart core
  const core = part(body, new THREE.OctahedronGeometry(0.32, 0), CYAN, {
    pos: [0, 1.65, 0.26], mats, emissive: CYAN,
  });
  for (let k = 0; k < 4; k++) {
    const ry = 1.25 + k * 0.24;
    box(body, 0.76 - k * 0.04, 0.08, 0.12, BONE, [0, ry, 0.3], mats, null, [0.12, 0.12, 0.14]);
  }
  // Floating spine column
  box(body, 0.18, 1.05, 0.18, BONE, [0, 0.95, 0], mats, null, [0.08, 0.08, 0.1]);

  // Towering horned grinning skull-helm
  const head = new THREE.Group();
  head.position.set(0, 2.86, 0.04);
  body.add(head);
  part(head, new THREE.BoxGeometry(0.76, 0.68, 0.72), BONE, { pos: [0, 0.08, 0], mats, emissive: [0.16, 0.16, 0.18] });
  // Grinning jaw & teeth slits
  box(head, 0.62, 0.18, 0.58, BONE, [0, -0.26, 0.06], mats, null, [0.1, 0.1, 0.12]);
  for (let k = -2; k <= 2; k++) {
    box(head, 0.04, 0.16, 0.06, DARK, [k * 0.11, -0.24, 0.36], mats);
  }
  // Dark sockets
  box(head, 0.18, 0.16, 0.08, DARK, [-0.17, 0.1, 0.35], mats);
  box(head, 0.18, 0.16, 0.08, DARK, [0.17, 0.1, 0.35], mats);
  // Blazing orbital eye (right socket) + secondary Phase 3-4 eye (left socket)
  const eyeMain = part(head, new THREE.SphereGeometry(0.11, 8, 6), CYAN, {
    pos: [0.17, 0.1, 0.39], mats, emissive: CYAN,
  });
  const eyeFlare = part(head, new THREE.OctahedronGeometry(0.16, 0), CYAN, {
    pos: [0.17, 0.1, 0.42], mats, emissive: CYAN, opacity: 0.72,
  });
  const eyeAlt = part(head, new THREE.SphereGeometry(0.09, 6, 5), [1.0, 0.25, 0.9], {
    pos: [-0.17, 0.1, 0.39], mats, emissive: [1.0, 0.25, 0.9],
  });
  eyeAlt.visible = false;
  // Twin upward bone horns + royal brow crest
  for (const s of [-1, 1]) {
    part(head, new THREE.ConeGeometry(0.13, 0.62, 5), BONE, {
      pos: [s * 0.34, 0.56, -0.06], rot: [-0.25, 0, -s * 0.32], mats, emissive: [0.14, 0.16, 0.2],
    });
  }

  // Two detached floating bony gauntlet hands
  const handL = new THREE.Group();
  handL.position.set(-1.05, 1.75, 0.45);
  body.add(handL);
  box(handL, 0.34, 0.38, 0.34, BONE, [0, 0, 0], mats, null, [0.12, 0.14, 0.18]);
  box(handL, 0.18, 0.18, 0.12, CYAN, [0, 0, 0.18], mats, null, CYAN);

  const handR = new THREE.Group();
  handR.position.set(1.05, 1.75, 0.45);
  body.add(handR);
  box(handR, 0.34, 0.38, 0.34, BONE, [0, 0, 0], mats, null, [0.12, 0.14, 0.18]);
  box(handR, 0.18, 0.18, 0.12, CYAN, [0, 0, 0.18], mats, null, CYAN);

  // Orbiting Marrow Turrets (4 created; visibility scales by phase 1..4)
  const turretRing = new THREE.Group();
  turretRing.position.set(0, 2.55, 0);
  body.add(turretRing);
  const turrets = [];
  for (let k = 0; k < 4; k++) {
    const t = makeMarrowTurret(CYAN);
    t.scale.setScalar(0.68);
    const a = (k / 4) * Math.PI * 2;
    t.position.set(Math.cos(a) * 1.65, (k % 2) * 0.25, Math.sin(a) * 1.65);
    t.visible = k === 0;
    turretRing.add(t);
    turrets.push(t);
  }

  // Twin Omega Halo Rings (activate in Phase 3 & 4)
  const haloA = new THREE.Mesh(
    new THREE.TorusGeometry(1.45, 0.06, 6, 20),
    new THREE.MeshBasicMaterial({ color: 0x40f0ff, transparent: true, opacity: 0.78 }),
  );
  haloA.position.set(0, 2.8, -0.35);
  haloA.visible = false;
  body.add(haloA);

  const haloB = new THREE.Mesh(
    new THREE.TorusGeometry(1.9, 0.06, 6, 20),
    new THREE.MeshBasicMaterial({ color: 0xff42e6, transparent: true, opacity: 0.78 }),
  );
  haloB.position.set(0, 2.8, -0.35);
  haloB.visible = false;
  body.add(haloB);

  g.userData = {
    mats, body, head, core, eyeMain, eyeFlare, eyeAlt, handL, handR,
    turretRing, turrets, haloA, haloB, kind: 'w28', w28: 'marrowlord',
  };
  return g;
}

for (const [t, fn] of [['marrowlord', makeMarrowLord]]) {
  const i = ENEMY_TYPES.indexOf(t);
  if (i >= 0) ENEMY_BUILDERS[i] = fn;
}

// Honey Lounge OMEGA CHALLENGE ALTAR: press E to guarantee fighting Super Mega Omega Marrow-Lord next!
export function makeOmegaAltar() {
  const g = new THREE.Group(), mats = [];
  // Stepped obsidian-and-bone plinth
  box(g, 1.05, 0.18, 1.05, [0.12, 0.12, 0.18], [0, 0.09, 0], mats, null, [0.04, 0.05, 0.1]);
  box(g, 0.72, 0.88, 0.72, [0.16, 0.16, 0.24], [0, 0.62, 0], mats, null, [0.06, 0.08, 0.16]);
  box(g, 0.84, 0.1, 0.84, [0.92, 0.9, 0.84], [0, 1.1, 0], mats, null, [0.14, 0.14, 0.16]);
  // Floating mini horned skull emblem
  const skull = makeMarrowTurret([0.22, 0.92, 1.0]);
  skull.scale.setScalar(0.85);
  skull.position.set(0, 1.68, 0);
  g.add(skull);
  // Glowing status ring around base (lights up bright magenta/gold when armed)
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x40f0ff, side: THREE.DoubleSide, transparent: true, opacity: 0.65 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.86, 18), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  g.add(ring);
  g.userData = { mats, skull, ring, ringMat, w28: 'altar' };
  return g;
}

function findAltarSpot(map) {
  if (!map || !map.rooms || !map.rooms[0]) return null;
  const r = map.rooms[0];
  const R = rng(((map.seed >>> 0) ^ 0x4f4d4547) >>> 0);
  const cands = [];
  for (let j = r.y + 1; j < r.y + r.h - 1; j++) {
    for (let i = r.x + 1; i < r.x + r.w - 1; i++) {
      const k = j * W + i;
      if (map.type[k] !== FLOOR || map.roomOf[k] !== 0) continue;
      const x = (i + 0.5) * T, z = (j + 0.5) * T;
      if (Math.hypot(x - map.spawn.x, z - map.spawn.z) < 3.6) continue;
      if (propUnder(map, x, z, 2.2) >= 0) continue;
      cands.push({ x, y: map.fh[k] || 0, z });
    }
  }
  if (!cands.length) return { x: map.spawn.x + 3.4, y: map.spawn.y || 0, z: map.spawn.z - 2.4 };
  return cands[Math.floor(R() * cands.length)];
}

// Procedural retro synth tones (original WebAudio chords, no external files)
function playTone(g, { type = 'square', f0 = 320, f1 = 220, dur = 0.16, vol = 0.07, delay = 0 }) {
  try {
    const ctx = g && g.sound && g.sound.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch (e) { /* audio context unavailable */ }
}

function playPhaseFanfare(g, phase) {
  const chords = [
    [220, 277, 330, 440],
    [262, 330, 392, 523],
    [311, 392, 466, 622],
    [349, 440, 523, 698, 880],
  ];
  const notes = chords[Math.max(0, Math.min(3, (phase || 1) - 1))];
  notes.forEach((f, idx) => {
    playTone(g, { type: phase >= 3 ? 'sawtooth' : 'square', f0: f, f1: f * 1.03, dur: 0.18, vol: 0.065, delay: idx * 0.07 });
  });
}

function animateMarrowLord(e, t, dt, phase = 1) {
  const u = e.model && e.model.userData;
  if (!u || u.w28 !== 'marrowlord') return;
  const st = e.st || 0;
  const speed = 1.6 + phase * 0.55;
  const hover = 0.32 + Math.sin(t * speed) * 0.22 - (st === 3 ? 0.55 : 0);
  u.body.position.y = hover;
  u.body.position.x = st === 2 ? Math.sin(t * 36) * 0.08 : 0;
  u.head.rotation.z = st === 3 ? 0.22 : Math.sin(t * (2 + phase)) * (0.08 + phase * 0.03);
  u.head.rotation.x = st === 3 ? 0.35 : Math.sin(t * 2.5) * 0.06;

  // Detached gauntlets gesture dramatically
  const lift = st === 2 ? 0.65 : st === 3 ? -0.45 : Math.sin(t * 3.4) * 0.2;
  u.handL.position.y = 1.75 + lift + Math.sin(t * 4) * 0.12;
  u.handR.position.y = 1.75 + lift + Math.cos(t * 4) * 0.12;
  u.handL.position.z = st === 2 ? 0.95 : 0.45;
  u.handR.position.z = st === 2 ? 0.95 : 0.45;

  // Orbiting turrets spin faster and multiply each phase
  u.turretRing.rotation.y += dt * (1.2 + phase * 0.9);
  const meta = marrowPhaseMeta(phase);
  for (let k = 0; k < u.turrets.length; k++) {
    u.turrets[k].visible = k < meta.turrets;
    u.turrets[k].rotation.y = -u.turretRing.rotation.y + t * 2;
  }

  // Eye & core intensity escalates across phases
  u.eyeFlare.rotation.y += dt * (3 + phase * 2);
  u.eyeFlare.scale.setScalar(0.85 + Math.sin(t * (8 + phase * 3)) * 0.25 + (phase - 1) * 0.18);
  u.eyeAlt.visible = phase >= 3;
  u.core.rotation.y += dt * (2 + phase * 1.5);
  u.core.rotation.x += dt * 1.4;

  // Twin Omega Halo rings activate in Phase 3 & 4
  u.haloA.visible = phase >= 3;
  u.haloB.visible = phase >= 4;
  if (u.haloA.visible) {
    u.haloA.rotation.z += dt * (1.8 + phase * 0.8);
    u.haloA.rotation.x = Math.sin(t * 2.1) * 0.35;
  }
  if (u.haloB.visible) {
    u.haloB.rotation.z -= dt * 3.2;
    u.haloB.rotation.y = Math.cos(t * 2.7) * 0.45;
    // Prismatic Phase 4 pulse
    const hue = (t * 0.55) % 1;
    u.haloA.material.color.setHSL(hue, 0.95, 0.62);
    u.haloB.material.color.setHSL((hue + 0.45) % 1, 0.95, 0.62);
  }
}

// ================= client =================
export function installWishBatch28Client(Game, UI) {
  const P = Game.prototype;
  const o = {
    resetFeatureRun: P.resetFeatureRun,
    onFloor: P.onFloor,
    updateEntities: P.updateEntities,
    interact: P.interact,
    onFeatureEvent: P.onFeatureEvent,
  };

  const MARROW_IDX = ENEMY_TYPES.indexOf('marrowlord');

  function clearBeams(g) {
    if (!g.w28BeamFx) return;
    for (const fx of g.w28BeamFx) {
      if (fx.group && g.entityRoot) g.entityRoot.remove(fx.group);
    }
    g.w28BeamFx = [];
  }

  function spawnBeamFx(g, m, firing) {
    if (!g.entityRoot) return;
    if (!g.w28BeamFx) g.w28BeamFx = [];
    const meta = marrowPhaseMeta(m.phase || 1);
    const dx = m.x1 - m.x0, dz = m.z1 - m.z0;
    const len = Math.max(1, Math.hypot(dx, dz));
    const group = new THREE.Group();

    // Floating Marrow Turret at origin aiming along the beam
    const turret = makeMarrowTurret(meta.rgb);
    turret.position.set(m.x0, m.y, m.z0);
    turret.rotation.y = Math.atan2(dx, dz);
    turret.scale.setScalar(firing ? 1.15 : 0.9);
    group.add(turret);

    // Beam cylinder (thin glowing telegraph line vs thick plasma blast)
    const radius = firing ? 0.55 : 0.08;
    const col = new THREE.Color(meta.rgb[0], meta.rgb[1], meta.rgb[2]);
    const cylMat = new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: firing ? 0.88 : 0.55,
      depthWrite: false,
    });
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8, 1, true), cylMat);
    cyl.position.set((m.x0 + m.x1) / 2, m.y, (m.z0 + m.z1) / 2);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, 0, dz / len));
    group.add(cyl);

    g.entityRoot.add(group);
    g.w28BeamFx.push({
      id: m.id,
      group,
      cyl,
      cylMat,
      turret,
      firing,
      t: firing ? 0.38 : (m.tt || W28.beam.telegraph),
      maxT: firing ? 0.38 : (m.tt || W28.beam.telegraph),
    });
  }

  Object.defineProperties(P, Object.getOwnPropertyDescriptors({
    resetFeatureRun() {
      o.resetFeatureRun.call(this);
      this.w28Armed = false;
      this.w28Phase = 1;
      this.w28Altar = null;
      this.w28ExhaustUntil = 0;
      clearBeams(this);
    },

    onFloor(msg) {
      clearBeams(this);
      this.w28Altar = null;
      this.w28Phase = 1;
      this.w28ExhaustUntil = 0;
      if (msg && msg.w28a !== undefined) this.w28Armed = !!msg.w28a;
      o.onFloor.call(this, msg);

      const map = this.world && this.world.map;
      if (!map || !this.entityRoot || !on(this, 'marrowlord')) return;
      // Place the OMEGA CHALLENGE ALTAR in the Honey Lounge on hive floors
      if (!map.arena && !map.city && map.rooms && map.rooms[0]) {
        const sp = findAltarSpot(map);
        if (sp) {
          const mesh = makeOmegaAltar();
          mesh.position.set(sp.x, sp.y, sp.z);
          this.entityRoot.add(mesh);
          this.w28Altar = { x: sp.x, y: sp.y, z: sp.z, mesh };
        }
      }
    },

    interact() {
      if (canToggleOmegaAltar(this)) {
        this.toHost({ t: 'w28', a: 'arm' }, true);
        if (this.sound) this.sound.play('ui');
        if (this.particles && this.w28Altar) {
          this.particles.burst(this.w28Altar.x, this.w28Altar.y + 1.4, this.w28Altar.z, 22, [0.25, 0.92, 1.0], 5, 0.08, 0.55);
        }
        return;
      }
      return o.interact.call(this);
    },

    updateEntities(dt) {
      o.updateEntities.call(this, dt);
      const t = this.time || 0;

      // Animate Honey Lounge Omega Challenge Altar
      if (this.w28Altar && this.w28Altar.mesh && this.w28Altar.mesh.userData) {
        const u = this.w28Altar.mesh.userData;
        u.skull.position.y = 1.66 + Math.sin(t * 2.8) * 0.1;
        u.skull.rotation.y += dt * (this.w28Armed ? 2.6 : 0.9);
        u.ring.rotation.z += dt * (this.w28Armed ? 2.4 : 0.6);
        u.ringMat.color.setHex(this.w28Armed ? 0xff42e6 : 0x40f0ff);
        u.ringMat.opacity = this.w28Armed ? 0.82 + Math.sin(t * 8) * 0.15 : 0.45;
      }

      // Animate active Marrow-Lord boss model
      if (this.enemies) {
        for (const e of this.enemies.values()) {
          if (e.type === MARROW_IDX && e.model) {
            const ph = Math.max(this.w28Phase || 1, marrowPhaseForRatio(e.hp));
            animateMarrowLord(e, t, dt, ph);
          }
        }
      }

      // Step Marrow Turret telegraph & laser beam meshes
      if (this.w28BeamFx && this.w28BeamFx.length) {
        const keep = [];
        for (const fx of this.w28BeamFx) {
          fx.t -= dt;
          if (fx.t <= 0) {
            if (fx.group && this.entityRoot) this.entityRoot.remove(fx.group);
            continue;
          }
          const frac = Math.max(0, fx.t / (fx.maxT || 1));
          if (fx.firing) {
            fx.cyl.scale.set(0.4 + frac * 0.9, 1, 0.4 + frac * 0.9);
            fx.cylMat.opacity = frac * 0.9;
          } else {
            fx.cylMat.opacity = 0.35 + Math.sin(t * 36) * 0.25;
            fx.turret.scale.setScalar(0.85 + (1 - frac) * 0.3);
          }
          keep.push(fx);
        }
        this.w28BeamFx = keep;
      }
    },

    onFeatureEvent(m) {
      if (m && m.k === 'w28') {
        switch (m.s) {
          case 'arm': {
            this.w28Armed = !!m.on;
            if (this.ui) {
              this.ui.banner(
                this.w28Armed
                  ? 'OMEGA CHALLENGE ARMED! SUPER MEGA OMEGA MARROW-LORD AWAITS AT THE BOSS DOOR!'
                  : 'OMEGA CHALLENGE DISARMED',
                3.2,
              );
            }
            if (this.w28Armed) playPhaseFanfare(this, 2);
            else playTone(this, { type: 'triangle', f0: 360, f1: 180, dur: 0.18, vol: 0.06 });
            return;
          }
          case 'phase': {
            const ph = Math.max(1, Math.min(4, m.phase || 1));
            this.w28Phase = ph;
            const meta = marrowPhaseMeta(ph);
            if (this.ui) this.ui.banner(meta.banner, ph === 4 ? 4.2 : 3.2);
            if (this.sound) this.sound.play('boss');
            playPhaseFanfare(this, ph);
            if (this.particles && Number.isFinite(m.x)) {
              this.particles.burst(m.x, (m.y || 0) + 1.8, m.z, 40 + ph * 12, meta.rgb, 8 + ph * 1.5, 0.12, 0.85);
            }
            if (this.fxBoom && Number.isFinite(m.x)) {
              this.fxBoom(m.x, (m.y || 0) + 1.6, m.z, 4 + ph, meta.rgb, 0.45);
            }
            if (this.buddy && this.buddy.say) {
              if (ph === 1) this.buddy.say(MARROW_BUZZBY_LINES.intro, 4);
              else if (ph === 4) this.buddy.say(MARROW_BUZZBY_LINES.phase4, 4.5);
            }
            return;
          }
          case 'bonewall': {
            playTone(this, { type: 'square', f0: 290, f1: 140, dur: 0.14, vol: 0.05 });
            return;
          }
          case 'beamwarn': {
            spawnBeamFx(this, m, false);
            playTone(this, { type: 'sine', f0: 520, f1: 980, dur: 0.22, vol: 0.05 });
            return;
          }
          case 'beamfire': {
            // Remove telegraph mesh with matching id if still present
            if (this.w28BeamFx) {
              this.w28BeamFx = this.w28BeamFx.filter((fx) => {
                if (fx.id === m.id && !fx.firing) {
                  if (fx.group && this.entityRoot) this.entityRoot.remove(fx.group);
                  return false;
                }
                return true;
              });
            }
            spawnBeamFx(this, m, true);
            if (this.sound) this.sound.play('boom');
            playTone(this, { type: 'sawtooth', f0: 660, f1: 110, dur: 0.24, vol: 0.07 });
            if (this.particles) {
              const meta = marrowPhaseMeta(m.phase || 1);
              this.particles.burst(m.x0, m.y, m.z0, 14, meta.rgb, 5.5, 0.08, 0.4);
            }
            return;
          }
          case 'gravwarn': {
            if (this.ui) this.ui.toast('TELEKINETIC SLAM INCOMING! JUMP OR PARRY!');
            playTone(this, { type: 'triangle', f0: 190, f1: 420, dur: 0.28, vol: 0.065 });
            return;
          }
          case 'gravslam': {
            if (this.mover && this.mover.vel && !this.dead) {
              this.mover.vel.y = Math.max(this.mover.vel.y || 0, m.vy || W28.gravslam.liftVy);
            }
            if (this.sound) this.sound.play('boom');
            playTone(this, { type: 'sawtooth', f0: 420, f1: 85, dur: 0.26, vol: 0.075 });
            if (this.particles && Number.isFinite(m.x)) {
              this.particles.burst(m.x, (m.y || 0) + 0.8, m.z, 36, [0.35, 0.72, 1.0], 9, 0.1, 0.7);
            }
            return;
          }
          case 'blink': {
            const quip = MARROW_BLINK_QUIPS[(m.q || 0) % MARROW_BLINK_QUIPS.length];
            if (this.ui) this.ui.toast(`MARROW-LORD: ${quip}`);
            playTone(this, { type: 'square', f0: 760, f1: 320, dur: 0.11, vol: 0.05 });
            if (this.particles) {
              this.particles.burst(m.x0, (m.y0 || 0) + 1.5, m.z0, 18, [0.22, 0.92, 1.0], 5, 0.08, 0.45);
              this.particles.burst(m.x1, (m.y1 || 0) + 1.5, m.z1, 18, [1.0, 0.25, 0.9], 5, 0.08, 0.45);
            }
            return;
          }
          case 'nova': {
            if (this.ui) this.ui.toast('OMEGA CAROUSEL! WEAVE THROUGH THE SPIRAL!');
            playPhaseFanfare(this, 4);
            return;
          }
          case 'exhaust': {
            this.w28ExhaustUntil = (this.time || 0) + (m.tt || W28.omeganova.exhaustSec);
            if (this.ui) this.ui.toast('MARROW-LORD IS EXHAUSTED! 1.35X DAMAGE WINDOW!');
            playTone(this, { type: 'triangle', f0: 300, f1: 120, dur: 0.3, vol: 0.06 });
            return;
          }
          case 'defeat': {
            clearBeams(this);
            const isNew = awardMarrowCrown(this.meta);
            if (this.meta) {
              this.hat = 'marrow';
              if (this.saveMeta) this.saveMeta();
            }
            if (this.addStyle) this.addStyle(W28.reward.style, 'OMEGA SLAYER');
            if (this.ui) {
              this.ui.banner(
                isNew
                  ? 'SUPER MEGA OMEGA MARROW-LORD DEFEATED! UNLOCKED OMEGA SKULL CROWN!'
                  : 'SUPER MEGA OMEGA MARROW-LORD DEFEATED! PHASE IV CONQUERED!',
                4.8,
              );
            }
            if (this.particles && Number.isFinite(m.x)) {
              this.particles.burst(m.x, (m.y || 0) + 2, m.z, 65, [0.22, 0.92, 1.0], 10, 0.14, 1.0);
              this.particles.burst(m.x, (m.y || 0) + 2, m.z, 55, [1.0, 0.85, 0.25], 9, 0.12, 0.95);
            }
            playPhaseFanfare(this, 4);
            if (this.buddy && this.buddy.say) this.buddy.say(MARROW_BUZZBY_LINES.defeat, 5);
            return;
          }
        }
      }
      return o.onFeatureEvent.call(this, m);
    },
  }));

  if (UI) {
    const U = UI.prototype;
    const draw = U.draw;
    U.draw = function (dt) {
      draw.call(this, dt);
      const g = this.g;
      if (!g || g.mode !== 'play' || !g.world || this.screen) return;
      const ctx = this.ctx, Wd = this.W, Hd = this.H;
      if (!ctx) return;

      // Honey Lounge Omega Challenge Altar interaction prompt
      if (canToggleOmegaAltar(g)) {
        const label = g.w28Armed
          ? '[E] DISARM OMEGA MARROW-LORD CHALLENGE (ARMED)'
          : '[E] ARM SUPER MEGA OMEGA MARROW-LORD (NEXT BOSS DOOR)';
        drawSmall(ctx, label, Wd / 2, Hd - 44, g.w28Armed ? '#ff42e6' : '#40f0ff', 'center');
      } else if (g.w28Armed && g.world.stage === 'hive') {
        drawSmall(ctx, 'OMEGA BOSS ARMED', Wd / 2, Hd - 52, '#ff42e6', 'center');
      }

      // Enhanced 4-phase boss HUD strip while fighting SUPER MEGA OMEGA MARROW-LORD
      const b = g.world.boss;
      if (b && b.type === MARROW_IDX) {
        const phase = Math.max(g.w28Phase || 1, marrowPhaseForRatio(b.hp));
        const meta = marrowPhaseMeta(phase);
        const top = this.safe ? this.safe.top : 0;
        const by = (g.world.portalOpen ? 16 : 8) + top * 1.8 + 16;
        const cx = Math.round(Wd / 2);
        const exhausted = (g.w28ExhaustUntil || 0) > (g.time || 0);

        // Phase pips: remaining phases lit in phase color
        const pipW = 18, gap = 4, totalW = 4 * pipW + 3 * gap;
        const sx = Math.round(cx - totalW / 2);
        for (let k = 0; k < 4; k++) {
          const active = k < (5 - phase);
          ctx.fillStyle = active ? meta.color : '#221a2e';
          ctx.fillRect(sx + k * (pipW + gap), by, pipW, 3);
        }

        const sub = exhausted
          ? `PHASE ${meta.roman}: EXHAUSTED! (1.35X DMG)`
          : `PHASE ${meta.roman}: ${meta.title}`;
        drawSmall(ctx, sub, cx, by + 6, exhausted ? '#60ff90' : meta.color, 'center');

        // Subtle animated Phase 4 overdrive border shimmer
        if (phase === 4) {
          const pulse = 0.16 + Math.abs(Math.sin((g.time || 0) * 5)) * 0.16;
          ctx.strokeStyle = `rgba(64, 240, 255, ${pulse.toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.strokeRect(2, 2, Wd - 4, Hd - 4);
        }
      }
    };
  }
}
