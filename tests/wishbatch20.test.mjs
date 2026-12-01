// The twentieth batch of wishes (src/wishbatch20.js). Run with `node tests/wishbatch20.test.mjs`
import './_seed.mjs';
const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ data: new Uint8ClampedArray(4) })), set: (t, k, v) => { t[k] = v; return true; } });
if (!globalThis.document) globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }), addEventListener() {} };
const THREE = await import('three');
const { readFileSync } = await import('node:fs');
const { makePlayerModel } = await import('../src/models.js');
const { WISH_FEATURES } = await import('../src/wishbatch1.js');
const { W20, WISH20_FEATURES, DUNCE_SELF_LINES, DUNCE_OTHER_LINES, dunceOf, makeDunceCap, setDunceCap, installWishBatch20Client } = await import('../src/wishbatch20.js');

let fails = 0, passes = 0;
function ok(c, msg) { if (c) passes++; else { fails++; console.log(`FAIL: ${msg}`); } }
ok(WISH20_FEATURES.length === 1 && WISH20_FEATURES.every((f) => WISH_FEATURES.includes(f)) && WISH20_FEATURES[0].by === 'DIHLICKER', 'one switch on the WISH FEATURES screen, with the wisher on it');

// ---- who is the dunce ----
{
  const party = ['bee-c', 'bee-a', 'bee-b'];
  ok(dunceOf({ run: 1, seed: 5, floor: 1 }, ['solo']) === null && dunceOf({ run: 1, seed: 5, floor: 1 }, ['x', 'x']) === null, 'never in solo play');
  ok(dunceOf(null, party) === null && dunceOf({ seed: 1 }, null) === null, 'no world, no party: no dunce');
  let picked = 0; const who = new Map(); const N = 2000;
  for (let k = 0; k < N; k++) {
    const w = { run: 1 + (k % 7), seed: (k * 7919) >>> 0, floor: 1 + (k % 12) };
    const d = dunceOf(w, party);
    ok(d === dunceOf(w, [...party].reverse()) && d === dunceOf(w, [...party, 'bee-a']), 'every client agrees, whatever order they know the party in');
    if (d) { picked++; ok(party.includes(d), 'the dunce is in the lobby'); who.set(d, (who.get(d) || 0) + 1); }
  }
  ok(picked > N * (W20.dunce.chance - 0.06) && picked < N * (W20.dunce.chance + 0.06), `a random chance, not every floor (${picked} of ${N})`);
  ok(who.size === 3 && [...who.values()].every((n) => n > picked / 6), 'anyone can be the dunce');
}

// ---- the cap ----
{
  const cap = makeDunceCap();
  ok(cap.userData.dunce && cap.userData.mats.length >= 3 && cap.children.length >= 3, 'a tall cap with a D on it');
  const m = makePlayerModel('#ff8800', 'A', 'none');
  const c1 = setDunceCap(m, true);
  ok(c1 && c1.parent === m.userData.head && m.userData.dunceCap === c1, 'it goes on the head');
  ok(setDunceCap(m, true) === c1 && m.userData.head.children.filter((x) => x.userData && x.userData.dunce).length === 1, 'only one cap, however often you ask');
  ok(setDunceCap(m, false) === null && !c1.parent && !m.userData.dunceCap, 'and it comes off');
  const tall = makePlayerModel('#ff8800', 'A', 'tophat'); const c2 = setDunceCap(tall, true);
  ok(c2.position.y > W20.dunce.y, 'on top of any hat you already wear');
  const plain = new THREE.Group(); const c3 = setDunceCap(plain, true);
  ok(c3.parent === plain && c3.position.y === W20.dunce.gltfY, 'a model with no head gets it at the top');
  ok(setDunceCap(null, true) === null, 'no model: nothing happens');
  ok([...DUNCE_SELF_LINES, ...DUNCE_OTHER_LINES].map((l) => l.replace('%s', 'X')).every((l) => l === l.toUpperCase() && l.length <= 80) && DUNCE_OTHER_LINES.every((l) => l.includes('%s')), 'the lines fit a toast and name the dunce');
}

// ---- the client ----
{
  // find a floor where someone is the dunce, and one where nobody is
  const party = ['me', 'you'];
  let dw = null, nw = null;
  for (let s = 1; s < 500 && (!dw || !nw); s++) { const w = { run: 1, seed: s, floor: 1 }; const d = dunceOf(w, party); if (d === 'you' && !dw) dw = w; if (!d && !nw) nw = w; }
  ok(dw && nw, 'floors to test on');
  class G { update() { this.updated = true; } resetFeatureRun() { this.wasReset = true; } }
  installWishBatch20Client(G);
  const toasts = [], tones = [];
  const g = Object.assign(new G(), {
    mode: 'play', myId: 'me', world: { ...nw, stage: 'hive' }, others: new Map(), selfModel: makePlayerModel('#fff', '', 'none'),
    net: { connected: ['you'], nameOf: (id) => (id === 'you' ? 'Dihlicker' : 'ME') },
    sound: { tone: (a) => tones.push(a) }, ui: { toast: (t) => toasts.push(t) },
    wishOff: {}, wishOn(id) { return !this.wishOff[id]; },
  });
  g.resetFeatureRun();
  ok(g.wasReset && g.dunceKey === null, 'a new run starts clean');
  const you = { model: makePlayerModel('#0f0', 'Dihlicker', 'none') };
  g.others.set('you', you);
  g.update(0.016);
  ok(g.updated && toasts.length === 0 && !you.model.userData.dunceCap && !g.selfModel.userData.dunceCap, 'most floors: no dunce, nobody is told anything');
  g.world = { ...dw, stage: 'hive' }; g.update(0.016);
  ok(you.model.userData.dunceCap && you.model.userData.dunceCap.parent && !g.selfModel.userData.dunceCap, 'the dunce wears the cap, I do not');
  ok(toasts.length === 1 && toasts[0].includes('DIHLICKER') && tones.length === 2, 'I am told who it is, with a wah wah');
  for (let k = 0; k < 50; k++) g.update(0.016);
  ok(toasts.length === 1 && you.model.userData.head.children.filter((x) => x.userData && x.userData.dunce).length === 1, 'told once, one cap');
  // their model is rebuilt (they changed hats): the new model gets the cap
  you.model = makePlayerModel('#0f0', 'Dihlicker', 'crown'); g.update(0.016);
  ok(you.model.userData.dunceCap && you.model.userData.dunceCap.parent, 'a rebuilt bee still wears it');
  // the next floor with nobody: it comes off
  const old = you.model.userData.dunceCap;
  g.world = { ...nw, stage: 'hive' }; g.update(0.016);
  ok(!old.parent && !you.model.userData.dunceCap, 'a floor with no dunce: the cap comes off');
  // me as the dunce
  let mw = null;
  for (let s = 1; s < 500 && !mw; s++) { const w = { run: 2, seed: s, floor: 3 }; if (dunceOf(w, party) === 'me') mw = w; }
  const t0 = toasts.length;
  g.world = { ...mw, stage: 'hive' }; g.update(0.016);
  ok(g.selfModel.userData.dunceCap && !you.model.userData.dunceCap && toasts.length === t0 + 1 && DUNCE_SELF_LINES.some((l) => toasts[t0] === l), 'when it is me: I wear it and I am told');
  // switched off
  g.wishOff = { dunce: true }; g.update(0.016);
  ok(!g.selfModel.userData.dunceCap && g.dunceId === null, 'switched off: no cap');
  g.wishOff = {}; g.mode = 'menu'; g.selfModel.userData.dunceCap = null; g.update(0.016);
  ok(!g.selfModel.userData.dunceCap, 'nothing happens in the menu');
  // solo play
  const solo = Object.assign(new G(), { mode: 'play', myId: 'me', world: { ...mw, stage: 'hive' }, others: new Map(), net: null, ui: { toast: (t) => toasts.push(t) }, wishOff: {}, wishOn() { return true; } });
  solo.resetFeatureRun(); const t1 = toasts.length; solo.update(0.016);
  ok(solo.dunceId === null && toasts.length === t1, 'alone, you are never the dunce');
}

const src = readFileSync(new URL('../src/wishbatch20.js', import.meta.url), 'utf8');
ok(!/fetch\(|XMLHttpRequest|WebSocket|eval\(|innerHTML/.test(src), 'no network, no eval');

console.log(fails ? `${fails} FAILURE(S), ${passes} passed` : `ALL WISH BATCH 20 TESTS PASSED (${passes} checks)`);
process.exit(fails ? 1 : 0);
