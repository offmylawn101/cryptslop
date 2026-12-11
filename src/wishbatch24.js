// WISHES, BATCH 24 (from the Petition Bee board, 2026-12-05):
//   dihlicker         PET & CUDDLE MILK THE CAT: walk up to Milk in the Honey Lounge and press E to pet her
//                     (first-person petting hand, happy hops, loud purrs, hearts, and affection tiers).
//                     Petting Milk or hanging out near her makes her give you cuddles: she circles and nuzzles
//                     your boots, showers hearts, heals up to 30 HP per floor, and grants a COZY CUDDLE boost!
import * as THREE from 'three';
import { inLounge } from './mapgen.js';
import { drawText, drawSmall } from './font.js';
import { WISH_FEATURES } from './wishbatch1.js';

export const W24 = {
  cat: {
    petDist: 2.6,       // max horizontal distance to pet Milk
    petDur: 0.65,       // petting hand animation length (seconds)
    petCd: 0.45,        // minimum seconds between pets
    petHeal: 5,         // HP restored per pet (within floor budget)
    cuddleDist: 2.2,    // distance within which Milk starts cuddling you
    cuddleWait: 1.1,    // seconds near purring Milk before auto-cuddle begins
    cuddleBreak: 3.3,   // distance at which player walks away from cuddles
    cuddleOrbit: 0.68,  // radius Milk circles/nuzzles around your boots
    cuddleSpeed: 3.2,   // how briskly Milk weaves around your ankles
    cuddleHeal: 3,      // HP restored per heal tick while cuddling
    cuddleEvery: 1.0,   // seconds between cuddle heal ticks
    healBudget: 30,     // max HP Milk heals per floor
    heartEvery: 0.35,   // seconds between heart bursts during cuddles
    purrEvery: 1.25,    // seconds between soft purr tones during cuddles
    talkEvery: 4.5,     // seconds between cuddle quips
    cozySec: 25,        // COZY CUDDLE speed buff duration (seconds)
    cozySpeed: 1.08,    // +8% cozy speed boost
  },
};

export const WISH24_FEATURES = [
  { id: 'catcuddle', name: 'PET & CUDDLE MILK THE CAT (E)', by: 'DIHLICKER' },
];
for (const f of WISH24_FEATURES) if (!WISH_FEATURES.some((x) => x.id === f.id)) WISH_FEATURES.push(f);

export const CAT_PET_LINES = [
  'YOU PET MILK. PRRRRRRRR <3',
  'MILK LEANS RIGHT INTO YOUR HAND!',
  'MILK SLOW-BLINKS AT YOU. YOU ARE CHOSEN.',
  'MILK DOES A HAPPY STRETCH. GOOD CAT.',
  'SOFTEST CAT IN THE ENTIRE HIVE.',
  'MILK MAKES BISCUITS ON YOUR BOOTS!',
  'MRRP! MILK DEMANDS ONE MORE PET.',
];

export const CAT_CUDDLE_LINES = [
  'MILK RUBS AGAINST YOUR ANKLES. CUDDLE TIME!',
  'MILK CURLS AROUND YOUR BOOTS AND PURRS LIKE AN ENGINE.',
  'MILK HEADBUTTS YOUR SHIN. AFFECTION +100.',
  'MILK IS CUDDLING YOU. THE HIVE CAN WAIT.',
  'PURE FELINE WARMTH. YOU FEEL COZY AND UNSTOPPABLE.',
  'MILK GIVES YOU A BIG LOUNGE CUDDLE! <3',
];

export const CAT_MILESTONES = {
  5: 'MILK LOVES YOU! (5 PETS - FAVORITE BEE)',
  10: 'MILK IS YOUR BEST FRIEND! (10 PETS)',
  20: 'MILK SOULMATE ACHIEVED! (20 PETS)',
};

// ================= pure helpers (unit tested) =================
export function catAffectionTitle(pets = 0) {
  const n = Math.max(0, Math.floor(pets || 0));
  if (n >= 20) return 'SOULMATE';
  if (n >= 10) return 'BEST FRIEND';
  if (n >= 5) return 'FAVORITE BEE';
  if (n >= 1) return 'LIKES YOU';
  return 'LOUNGE CAT';
}

export function cuddlePosition(me, angle, map) {
  const tx = me.x + Math.sin(angle) * W24.cat.cuddleOrbit;
  const tz = me.z + Math.cos(angle) * W24.cat.cuddleOrbit;
  if (map && !inLounge(map, tx, tz)) return { x: me.x, z: me.z };
  return { x: tx, z: tz };
}

export function lookingDownAtCat(g) {
  if (!g || !g.cat || !g.cat.model || !g.mover || !g.mover.pos) return false;
  if ((g.pitch || 0) > -0.35) return false;
  const p = g.mover.pos, q = g.cat.model.position;
  const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
  if (d < 0.01) return true;
  const fx = -Math.sin(g.yaw || 0), fz = -Math.cos(g.yaw || 0);
  return (dx * fx + dz * fz) / d > 0.6;
}

export function hasOtherLoungeInteractable(g) {
  if (!g || !g.mover || !g.mover.pos) return false;
  if (g.riding || g.inTank) return true;
  if (g.nearProp && g.nearProp()) return true;
  const p = g.mover.pos;
  const on = (id) => (g.wishOn ? g.wishOn(id) : true);
  if (g.w23Tank && on('abrams') && Math.hypot(g.w23Tank.x - p.x, g.w23Tank.z - p.z) < 3.4) return true;
  if (g.w23GunStand && on('agun') && Math.hypot(g.w23GunStand.x - p.x, g.w23GunStand.z - p.z) < 2.4) return true;
  if (g.w23CheeseWheel && on('cheese') && Math.hypot(g.w23CheeseWheel.x - p.x, g.w23CheeseWheel.z - p.z) < 2.7) return true;
  if (g.w25BackfireStand && on('backfire') && Math.hypot(g.w25BackfireStand.x - p.x, g.w25BackfireStand.z - p.z) < 2.5) return true;
  if (g.w25HexStand && on('hexblade') && Math.hypot(g.w25HexStand.x - p.x, g.w25HexStand.z - p.z) < 2.6) return true;
  if (g.w25FarmSign && on('barnyard') && Math.hypot(g.w25FarmSign.x - p.x, g.w25FarmSign.z - p.z) < 2.6) return true;
  if (g.w29BowStand && on('bow') && Math.hypot(g.w29BowStand.x - p.x, g.w29BowStand.z - p.z) < 2.6) return true;
  if (g.w30Crate && on('fedorapotato') && Math.hypot(g.w30Crate.x - p.x, g.w30Crate.z - p.z) < 2.7) return true;
  return false;
}

export function canPetCat(g) {
  if (!g || g.mode !== 'play' || g.dead || g.paused || g.riding || g.inTank) return false;
  const map = g.world && g.world.map;
  if (!map || g.world.stage !== 'hive' || map.city) return false;
  const on = (id) => (g.wishOn ? g.wishOn(id) : true);
  if (!on('whitecat') || !on('catcuddle')) return false;
  const c = g.cat;
  if (!c || !c.model || !c.model.parent || !g.mover || !g.mover.pos) return false;
  const p = g.mover.pos, q = c.model.position;
  if (!inLounge(map, p.x, p.z)) return false;
  if (Math.hypot(p.x - q.x, p.z - q.z) > W24.cat.petDist) return false;
  if (hasOtherLoungeInteractable(g) && !lookingDownAtCat(g)) return false;
  return true;
}

// ================= first-person petting hand model =================
export function makePetHand() {
  const g = new THREE.Group();
  const glove = new THREE.MeshLambertMaterial({ color: 0xf4c842 });
  const cuff = new THREE.MeshLambertMaterial({ color: 0x261a14 });
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.022, 0.068), glove);
  g.add(palm);
  const wrist = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.024, 0.035), cuff);
  wrist.position.set(0, 0, 0.05);
  g.add(wrist);
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.014, 0.036), glove);
    f.position.set(-0.02 + i * 0.013, -0.004, -0.048);
    f.rotation.x = 0.25;
    g.add(f);
  }
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.028), glove);
  thumb.position.set(-0.032, -0.004, -0.015);
  thumb.rotation.y = 0.45;
  g.add(thumb);
  g.userData = { w24: 'petHand' };
  return g;
}

// ================= client =================
export function installWishBatch24Client(Game, UI) {
  const P = Game.prototype;
  const o = {
    resetFeatureRun: P.resetFeatureRun,
    stepCat: P.stepCat,
    interact: P.interact,
    inputState: P.inputState,
    update: P.update,
    updateCamera: P.updateCamera,
  };
  const tone = (g, a) => { if (g.sound && g.sound.tone) g.sound.tone(a); };
  const on = (g, id) => (g.wishOn ? g.wishOn(id) : true);

  Object.defineProperties(P, Object.getOwnPropertyDescriptors({
    resetFeatureRun() {
      if (o.resetFeatureRun) o.resetFeatureRun.call(this);
      this.catPets = 0;
      this.catCuddles = 0;
      this.catPetAnim = 0;
      this.catPetCd = 0;
      this.catCozyT = 0;
      this.catHealLeft = 0;
      this.catHealMap = null;
      this.catBuzzbyMap = null;
      this.catPetIdx = 0;
      this.catCuddleIdx = 0;
    },

    healFromMilk(amount) {
      const a = Math.min(amount, this.catHealLeft || 0);
      if (a <= 0 || (this.hp ?? 100) >= (this.maxHp ?? 100)) return 0;
      this.catHealLeft -= a;
      if (this.toHost) this.toHost({ t: 'heal', a }, true);
      return a;
    },

    startCatCuddle(fromPet = false) {
      const c = this.cat;
      if (!c || !c.model) return false;
      const map = this.world && this.world.map;
      const me = this.mover && this.mover.pos;
      const pos = c.model.position;
      c.cuddling = true;
      c.state = 'cuddle';
      c.cuddleAngle = me ? Math.atan2(pos.x - me.x, pos.z - me.z) : 0;
      c.cuddleHeartT = 0;
      c.cuddlePurrT = 0.2;
      c.cuddleTalkT = fromPet ? 2.8 : W24.cat.talkEvery;
      c.cuddleHealT = 0.6;
      this.catCuddles = (this.catCuddles || 0) + 1;
      this.catCozyT = Math.max(this.catCozyT || 0, W24.cat.cozySec);
      if (this.stats) this.stats.add('catCuddles');
      tone(this, { type: 'sine', f0: 155, f1: 120, dur: 0.28, vol: 0.05 });
      tone(this, { type: 'triangle', f0: 540, f1: 760, dur: 0.14, vol: 0.05, delay: 0.06 });
      if (this.particles) this.particles.burst(pos.x, pos.y + 0.85, pos.z, 10, [1, 0.45, 0.7], 1.8, 0.08, 0.9);
      if (!fromPet && this.ui) {
        this.ui.toast(CAT_CUDDLE_LINES[(this.catCuddleIdx || 0) % CAT_CUDDLE_LINES.length]);
        this.catCuddleIdx = (this.catCuddleIdx || 0) + 1;
      }
      if (this.buddy && this.buddy.enabled && map && this.catBuzzbyMap !== map) {
        this.catBuzzbyMap = map;
        this.buddy.say = 'HEY! I CAN PURR TOO. BZZZZZZ. SEE?';
        this.buddy.sayT = 3.5;
        this.buddy.sayPri = 3;
        this.buddy.lastSay = this.time || 0;
        this.buddy.mood = 2;
      }
      return true;
    },

    petCat() {
      if (!canPetCat(this) || (this.catPetCd || 0) > 0) return false;
      const c = this.cat;
      const pos = c.model.position;
      this.catPetAnim = W24.cat.petDur;
      this.catPetCd = W24.cat.petCd;
      this.catPets = (this.catPets || 0) + 1;
      c.pets = (c.pets || 0) + 1;
      c.hopT = 0.35;
      c.petWiggleT = 0.9;
      this.catCozyT = Math.max(this.catCozyT || 0, W24.cat.cozySec);
      // Warm purr + affectionate trill
      tone(this, { type: 'triangle', f0: 560, f1: 880, dur: 0.11, vol: 0.055 });
      tone(this, { type: 'sine', f0: 145, f1: 115, dur: 0.24, vol: 0.05, delay: 0.08 });
      if (this.particles) {
        this.particles.burst(pos.x, pos.y + 0.85, pos.z, 10, [1, 0.42, 0.68], 2.0, 0.075, 0.95);
        this.particles.burst(pos.x, pos.y + 0.95, pos.z, 4, [1, 0.86, 0.4], 1.5, 0.06, 0.75);
      }
      const healed = this.healFromMilk(W24.cat.petHeal);
      if (this.stats) this.stats.add('catPets');
      if (this.catPets === 1 || this.catPets % 5 === 0) {
        if (this.addStyle) this.addStyle(15, 'GOOD CAT');
      }
      if (this.ui) {
        const ms = CAT_MILESTONES[this.catPets];
        if (ms) {
          this.ui.toast(ms);
        } else {
          const line = CAT_PET_LINES[(this.catPetIdx || 0) % CAT_PET_LINES.length];
          this.catPetIdx = (this.catPetIdx || 0) + 1;
          this.ui.toast(healed > 0 ? `${line} (+${healed} HP)` : line);
        }
      }
      if (!c.cuddling) this.startCatCuddle(true);
      else c.cuddleHeartT = 0;
      return true;
    },

    stepCat(dt) {
      if (o.stepCat) o.stepCat.call(this, dt);
      const map = this.world && this.world.map;
      const c = this.cat;
      if (this.catPetAnim > 0) this.catPetAnim = Math.max(0, this.catPetAnim - dt);
      if (this.catPetCd > 0) this.catPetCd = Math.max(0, this.catPetCd - dt);
      if (!c || !c.model || !c.model.parent || !map || !on(this, 'catcuddle') || !on(this, 'whitecat')) {
        if (c) { c.cuddling = false; c.closeT = 0; }
        return;
      }
      if (this.catHealMap !== map) {
        this.catHealMap = map;
        this.catHealLeft = W24.cat.healBudget;
      }
      const M = c.model, pos = M.position, u = M.userData || {};
      const me = this.mover && this.mover.pos;
      const aliveHere = !!(me && !this.dead && !this.inTank && inLounge(map, me.x, me.z));
      const d = aliveHere ? Math.hypot(me.x - pos.x, me.z - pos.z) : Infinity;

      if (c.hopT > 0) c.hopT = Math.max(0, c.hopT - dt);
      if (c.petWiggleT > 0) c.petWiggleT = Math.max(0, c.petWiggleT - dt);

      // Auto-cuddle when hanging out close to purring Milk in the lounge
      if (!c.cuddling) {
        if (aliveHere && d < W24.cat.cuddleDist && (c.state === 'purr' || c.state === 'sit')) {
          c.closeT = (c.closeT || 0) + dt;
          if (c.closeT >= W24.cat.cuddleWait) this.startCatCuddle(false);
        } else {
          c.closeT = Math.max(0, (c.closeT || 0) - dt * 2);
        }
      }

      if (c.cuddling) {
        if (!aliveHere || d > W24.cat.cuddleBreak) {
          c.cuddling = false;
          c.closeT = 0;
          if (u.body) u.body.rotation.z = 0;
          if (u.head) u.head.rotation.x = 0;
          if (u.tail) u.tail.rotation.x = 0;
        } else {
          c.state = 'cuddle';
          c.cuddleAngle = (c.cuddleAngle || 0) + dt * 2.1;
          const tgt = cuddlePosition(me, c.cuddleAngle, map);
          const dx = tgt.x - pos.x, dz = tgt.z - pos.z, td = Math.hypot(dx, dz);
          if (td > 0.02) {
            const step = Math.min(td, W24.cat.cuddleSpeed * dt);
            const nx = pos.x + (dx / td) * step, nz = pos.z + (dz / td) * step;
            if (inLounge(map, nx, nz)) { pos.x = nx; pos.z = nz; }
            M.rotation.y = Math.atan2(dx, dz);
          } else {
            M.rotation.y = Math.atan2(me.x - pos.x, me.z - pos.z);
          }
          // Affectionate nuzzle & ankle-rub pose
          const t = c.t || 0;
          if (u.legs) u.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 14 + (i % 2 ? Math.PI : 0)) * 0.42; });
          if (u.body) {
            const hop = c.hopT > 0 ? Math.sin((c.hopT / 0.35) * Math.PI) * 0.24 : 0;
            u.body.position.y = Math.abs(Math.sin(t * 18)) * 0.025 + hop;
            u.body.rotation.z = 0.14 + Math.sin(t * 6) * 0.12;
          }
          if (u.head) u.head.rotation.x = -0.24 - Math.sin(t * 8) * 0.08;
          if (u.tail) {
            u.tail.rotation.y = Math.sin(t * 5) * 0.5;
            u.tail.rotation.x = -0.35;
          }
          this.catCozyT = Math.max(this.catCozyT || 0, W24.cat.cozySec);
          if (!this.paused) {
            c.cuddleHeartT = (c.cuddleHeartT || 0) - dt;
            if (c.cuddleHeartT <= 0) {
              c.cuddleHeartT = W24.cat.heartEvery;
              c.hearts = (c.hearts || 0) + 1;
              if (this.particles) this.particles.burst(pos.x, pos.y + 0.85, pos.z, 4, [1, 0.45, 0.7], 1.3, 0.07, 0.85);
            }
            c.cuddlePurrT = (c.cuddlePurrT || 0) - dt;
            if (c.cuddlePurrT <= 0) {
              c.cuddlePurrT = W24.cat.purrEvery;
              tone(this, { type: 'sine', f0: 135, f1: 110, dur: 0.22, vol: 0.035 });
            }
            c.cuddleTalkT = (c.cuddleTalkT || 0) - dt;
            if (c.cuddleTalkT <= 0) {
              c.cuddleTalkT = W24.cat.talkEvery;
              if (this.ui) {
                this.ui.toast(CAT_CUDDLE_LINES[(this.catCuddleIdx || 0) % CAT_CUDDLE_LINES.length]);
                this.catCuddleIdx = (this.catCuddleIdx || 0) + 1;
              }
            }
            c.cuddleHealT = (c.cuddleHealT || 0) - dt;
            if (c.cuddleHealT <= 0) {
              c.cuddleHealT = W24.cat.cuddleEvery;
              this.healFromMilk(W24.cat.cuddleHeal);
            }
          }
        }
      } else if (c.petWiggleT > 0 || c.hopT > 0) {
        const t = c.t || 0;
        const hop = c.hopT > 0 ? Math.sin((c.hopT / 0.35) * Math.PI) * 0.24 : 0;
        if (u.body) { u.body.position.y = hop; u.body.rotation.z = Math.sin(t * 16) * 0.12; }
        if (u.head) u.head.rotation.x = -0.3;
        if (u.tail) u.tail.rotation.y = Math.sin(t * 14) * 0.8;
      } else {
        if (u.body) u.body.rotation.z = 0;
        if (u.head) u.head.rotation.x = 0;
        if (u.tail) u.tail.rotation.x = 0;
      }
    },

    interact() {
      if (canPetCat(this)) {
        this.petCat();
        return;
      }
      if (o.interact) return o.interact.call(this);
    },

    inputState() {
      const r = o.inputState ? o.inputState.call(this) : null;
      if (!r) return r;
      if ((this.catCozyT || 0) > 0 && on(this, 'catcuddle')) {
        r.speedMul = (r.speedMul || 1) * W24.cat.cozySpeed;
      }
      return r;
    },

    update(dt) {
      if (o.update) o.update.call(this, dt);
      if (this.mode !== 'play' || this.paused || this.dead) return;
      if ((this.catCozyT || 0) > 0 && !(this.cat && this.cat.cuddling)) {
        this.catCozyT = Math.max(0, this.catCozyT - dt);
      }
    },

    updateCamera(dt) {
      if (o.updateCamera) o.updateCamera.call(this, dt);
      const v = this.viewmodel;
      if (!v) return;
      const u = v.userData || (v.userData = {});
      if (!u.w24PetHand) {
        u.w24PetHand = makePetHand();
        u.w24PetHand.visible = false;
        v.add(u.w24PetHand);
      }
      const active = (this.catPetAnim || 0) > 0 && this.mode === 'play' && !this.dead;
      u.w24PetHand.visible = active;
      if (active) {
        const k = 1 - this.catPetAnim / W24.cat.petDur; // 0..1 across petting motion
        const stroke = Math.sin(k * Math.PI * 3);
        const reach = Math.sin(k * Math.PI);
        u.w24PetHand.position.set(0.03 + stroke * 0.02, -0.055 + stroke * 0.014, -0.11 - reach * 0.055);
        u.w24PetHand.rotation.set(-0.22 + stroke * 0.18, -0.15, stroke * 0.12);
      }
    },
  }));

  // HUD prompts, cozy glow, and cuddle indicator
  if (UI) {
    const draw = UI.prototype.draw;
    UI.prototype.draw = function (dt) {
      draw.call(this, dt);
      const g = this.g;
      if (!g || g.mode !== 'play' || !g.world || this.screen || !this.ctx) return;
      if (g.dead || (g.casino && g.casino.open) || !on(g, 'catcuddle') || !on(g, 'whitecat')) return;
      const ctx = this.ctx, Wd = this.W, Hd = this.H, cx = Math.floor(Wd / 2), cy = Math.floor(Hd / 2);
      const cuddling = !!(g.cat && g.cat.cuddling);
      if (cuddling) {
        // Warm cozy pink frame tint while Milk cuddles you
        ctx.fillStyle = 'rgba(255, 120, 175, 0.12)';
        ctx.fillRect(0, 0, Wd, 5);
        ctx.fillRect(0, Hd - 5, Wd, 5);
        ctx.fillRect(0, 5, 5, Hd - 10);
        ctx.fillRect(Wd - 5, 5, 5, Hd - 10);
        const pets = g.catPets || 0;
        const label = `MILK CUDDLES! <3  ${catAffectionTitle(pets)} (${pets} PET${pets === 1 ? '' : 'S'})`;
        drawText(ctx, label, cx, Hd - 66, '#ff98c8', 1, 'center');
      } else if ((g.catCozyT || 0) > 0) {
        drawSmall(ctx, `COZY CUDDLE ${Math.ceil(g.catCozyT)}S`, cx, Hd - 64, '#ff98c8', 'center');
      }
      if (canPetCat(g)) {
        drawText(ctx, cuddling ? '[E] PET MILK (CUDDLING!)' : '[E] PET MILK', cx, cy + 44, '#ff98c8', 1, 'center');
      }
    };
  }
}
