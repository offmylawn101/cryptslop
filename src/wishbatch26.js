// WISHES, BATCH 26 (from the Petition Bee board, 2026-12-06):
//   dihlicker         QTE & MINIGAME IMMUNITY: whenever you are in ANY quick-time event (QTE),
//                     microgame, rooftop wire puzzle, John Fister air-kick clash, or typing test
//                     on any floor or boss room, you are completely immune to enemy and hazard damage
//                     (with a brief exit grace window and a glowing shield HUD indicator).
import { drawText, drawSmall } from './font.js';
import { WISH_FEATURES } from './wishbatch1.js';

export const W26 = {
  grace: 0.5,         // brief seconds of shield linger after a QTE/minigame closes
  blockFlash: 0.45,   // HUD flash duration when a hit is blocked
  blockSoundCd: 0.25, // minimum seconds between shield-block chimes
  kinds: {
    qte: 'QTE SHIELD',
    microgame: 'MINIGAME SHIELD',
    wires: 'PUZZLE SHIELD',
    clash: 'CLASH SHIELD',
    typing: 'TYPING SHIELD',
  },
};

export const WISH26_FEATURES = [
  { id: 'qteimmune', name: 'QTE & MINIGAME IMMUNITY', by: 'DIHLICKER' },
];
for (const f of WISH26_FEATURES) if (!WISH_FEATURES.some((x) => x.id === f.id)) WISH_FEATURES.push(f);

// ================= pure helpers (unit tested) =================
export function detectQteOrMinigame(g) {
  if (!g || g.dead) return null;
  if (g.micro && g.micro.open) return 'microgame';
  if ((g.ui && g.ui.screen === 'wires') || g.wirePuzzle) return 'wires';
  if (g.qte && g.qte.active) return 'qte';
  if (g.clash) return 'clash';
  if (g.casino && g.casino.open && g.casino.o && g.casino.o.kind === 'typing') return 'typing';
  return null;
}

export function isQteMinigameImmune(sim, p) {
  if (!sim || !p || p.dead) return false;
  if (sim.wishOn && !sim.wishOn('qteimmune')) return false;
  return !!p.inQteMinigame;
}

export function shieldBannerText(kind, graceOnly = false) {
  const label = W26.kinds[kind] || 'MINIGAME SHIELD';
  return graceOnly ? `${label}: FADING` : `${label}: IMMUNE`;
}

// ================= host (Sim) =================
export function installWishBatch26(Sim) {
  const S = Sim.prototype;
  const o = {
    startRun: S.startRun,
    loadFloor: S.loadFloor,
    loadTransit: S.loadTransit,
    loadBossRoom: S.loadBossRoom,
    hurtPlayer: S.hurtPlayer,
    handle: S.handle,
    step: S.step,
  };

  function clearAllImmunity(sim) {
    if (!sim || !sim.players) return;
    for (const p of sim.players.values()) {
      p.inQteMinigame = false;
      p.qteKind = null;
    }
  }

  Object.defineProperties(S, Object.getOwnPropertyDescriptors({
    startRun() {
      clearAllImmunity(this);
      return o.startRun.call(this);
    },

    loadFloor() {
      clearAllImmunity(this);
      return o.loadFloor.call(this);
    },

    loadTransit() {
      clearAllImmunity(this);
      return o.loadTransit.call(this);
    },

    loadBossRoom() {
      clearAllImmunity(this);
      return o.loadBossRoom.call(this);
    },

    hurtPlayer(p, dmg, fx, fz) {
      if (isQteMinigameImmune(this, p)) {
        this.ev({ k: 'w26', s: 'block', id: p.id, kind: p.qteKind || 'minigame' });
        return;
      }
      return o.hurtPlayer.call(this, p, dmg, fx, fz);
    },

    handle(from, msg) {
      if (msg && msg.t === 'w26') {
        const p = this.ensurePlayer(from);
        if (msg.s === 'imm') {
          if (!p || p.dead) {
            if (p) { p.inQteMinigame = false; p.qteKind = null; }
            return;
          }
          p.inQteMinigame = !!msg.on;
          p.qteKind = p.inQteMinigame && typeof msg.kind === 'string' ? msg.kind.slice(0, 16) : null;
          return;
        }
        return;
      }
      if (msg && (msg.t === 'sunburn' || msg.t === 'fall')) {
        const p = this.players.get(from);
        if (isQteMinigameImmune(this, p)) {
          this.ev({ k: 'w26', s: 'block', id: p.id, kind: p.qteKind || 'minigame' });
          return;
        }
      }
      return o.handle.call(this, from, msg);
    },

    step(dt) {
      const preHp = new Map();
      if (this.players) {
        for (const p of this.players.values()) {
          if (p.dead) {
            p.inQteMinigame = false;
            p.qteKind = null;
            continue;
          }
          if (isQteMinigameImmune(this, p)) {
            preHp.set(p.id, p.hp);
            p.drainAcc = 0;
          }
        }
      }
      o.step.call(this, dt);
      if (preHp.size && this.players) {
        for (const [id, hp0] of preHp) {
          const p = this.players.get(id);
          if (p && !p.dead && isQteMinigameImmune(this, p)) {
            if (p.hp < hp0) p.hp = hp0;
            p.drainAcc = 0;
          }
        }
      }
    },
  }));
}

// ================= client =================
export function installWishBatch26Client(Game, UI) {
  const P = Game.prototype;
  const o = {
    resetFeatureRun: P.resetFeatureRun,
    onFloor: P.onFloor,
    update: P.update,
    onNetMsg: P.onNetMsg,
    onFeatureEvent: P.onFeatureEvent,
  };

  function resetClientShield(g) {
    g.w26ImmuneKind = null;
    g.w26GraceT = 0;
    g.w26Sent = false;
    g.w26SentKind = '';
    g.w26BlockFlash = 0;
    g.w26SoundCd = 0;
  }

  Object.defineProperties(P, Object.getOwnPropertyDescriptors({
    resetFeatureRun() {
      o.resetFeatureRun.call(this);
      resetClientShield(this);
    },

    onFloor(msg) {
      o.onFloor.call(this, msg);
      resetClientShield(this);
    },

    isQteMinigameImmuneClient() {
      if (!this.wishOn || !this.wishOn('qteimmune') || this.dead) return false;
      return !!(detectQteOrMinigame(this) || (this.w26GraceT || 0) > 0);
    },

    onNetMsg(from, msg) {
      if (msg && msg.t === 'w26') {
        if (this.sim) this.sim.handle(from, msg);
        return;
      }
      return o.onNetMsg.call(this, from, msg);
    },

    update(dt) {
      o.update.call(this, dt);
      if ((this.w26BlockFlash || 0) > 0) this.w26BlockFlash = Math.max(0, this.w26BlockFlash - dt);
      if ((this.w26SoundCd || 0) > 0) this.w26SoundCd = Math.max(0, this.w26SoundCd - dt);

      const enabled = !!(this.wishOn && this.wishOn('qteimmune'));
      if (this.mode === 'play' && this.world && !this.dead && enabled) {
        const kind = detectQteOrMinigame(this);
        if (kind) {
          this.w26ImmuneKind = kind;
          this.w26GraceT = W26.grace;
        } else if ((this.w26GraceT || 0) > 0) {
          this.w26GraceT = Math.max(0, this.w26GraceT - dt);
          if (this.w26GraceT <= 0) this.w26ImmuneKind = null;
        }
        const active = !!kind || (this.w26GraceT || 0) > 0;
        const sendKind = kind || (active ? (this.w26ImmuneKind || 'minigame') : '');
        if (active !== !!this.w26Sent || (active && sendKind !== this.w26SentKind)) {
          this.w26Sent = active;
          this.w26SentKind = sendKind;
          if (this.toHost) this.toHost({ t: 'w26', s: 'imm', on: active ? 1 : 0, kind: sendKind }, true);
        }
      } else {
        this.w26GraceT = 0;
        this.w26ImmuneKind = null;
        if (this.w26Sent) {
          this.w26Sent = false;
          this.w26SentKind = '';
          if (this.toHost && this.world) this.toHost({ t: 'w26', s: 'imm', on: 0, kind: '' }, true);
        }
      }
    },

    onFeatureEvent(m) {
      if (m && m.k === 'w26') {
        if (m.s === 'block' && m.id === this.myId) {
          this.w26BlockFlash = W26.blockFlash;
          if ((this.w26SoundCd || 0) <= 0) {
            this.w26SoundCd = W26.blockSoundCd;
            if (this.sound && this.sound.tone) {
              this.sound.tone({ freq: 880, to: 1320, dur: 0.09, type: 'triangle', vol: 0.14 });
            }
          }
        }
        return true;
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
      if (!g || g.mode !== 'play' || !g.world || g.dead) return;
      if (!g.isQteMinigameImmuneClient || !g.isQteMinigameImmuneClient()) return;

      const ctx = this.ctx, Wd = this.W, Hd = this.H, cx = Math.floor(Wd / 2);
      const activeKind = detectQteOrMinigame(g);
      const graceOnly = !activeKind;
      const blocked = (g.w26BlockFlash || 0) > 0;
      const pulse = 0.55 + 0.35 * Math.sin((g.time || 0) * 10);
      const borderColor = blocked
        ? '#ffffff'
        : activeKind === 'qte'
          ? `rgba(255,216,80,${(graceOnly ? 0.35 : pulse).toFixed(2)})`
          : `rgba(80,240,255,${(graceOnly ? 0.35 : pulse).toFixed(2)})`;

      // Subtle glowing immunity frame around the screen edges
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = blocked ? 3 : 2;
      ctx.strokeRect(1, 1, Wd - 2, Hd - 2);

      // Top-center immunity pill (cleanly replaces Batch 23's pill when active so they never overlap)
      const label = shieldBannerText(activeKind || g.w26ImmuneKind, graceOnly);
      const bw = Math.min(200, Wd - 16), bx = Math.round(cx - bw / 2);
      ctx.fillStyle = blocked ? 'rgba(24,64,88,0.94)' : 'rgba(10,28,44,0.9)';
      ctx.fillRect(bx, 6, bw, 13);
      const accent = blocked ? '#ffffff' : activeKind === 'qte' ? '#ffd850' : '#4ff0ff';
      ctx.fillStyle = accent;
      ctx.fillRect(bx, 6, bw, 1);
      ctx.fillRect(bx, 18, bw, 1);
      drawText(ctx, label, cx, 9, accent, 1, 'center');

      if (blocked) {
        drawSmall(ctx, 'IMMUNE! DAMAGE BLOCKED', cx, 22, '#ffffff', 'center');
      }
    };
  }
}
