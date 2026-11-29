#!/usr/bin/env node
/**
 * Seeded Hintaro AI-vs-AI benchmark (offline engineering measurement, NOT a rules claim and NOT a Foundry test).
 * Plays whole rounds through the real HintaroEngine. The seat under test is driven by hintaro-ai.js with the profile being measured; the
 * engine's own automated seat plays the baseline profile. Table credits are reset to the same stake before every round so a result is
 * the average of (measured seat net - baseline seat net) per round, which is zero-sum (positive = the measured profile wins credits from the baseline). The same-profile rows are the control for any seat/position effect. Dice and the AI's random source
 * are seeded, so a run is reproducible.
 * Usage: node tools/hintaro-ai-benchmark.mjs [roundsPerPair=400] [seed=1]
 */
import { registerFoundryPathLoader } from '../tests/helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../tests/helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.game.user = { id: 'gm', isGM: true, name: 'GM' }; globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } }; globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
const rt = globalThis.setTimeout; globalThis.setTimeout = (fn, _m, ...a) => rt(fn, 0, ...a);
const { HintaroEngine } = await import('../scripts/games/games/hintaro/hintaro-engine.js');
const ai = await import('../scripts/games/games/hintaro/hintaro-ai.js');
const { GameSessionStore } = await import('../scripts/games/game-session-store.js');
const { GameNotificationService } = await import('../scripts/games/game-notification-service.js'); GameNotificationService.emitSessionUpdated = () => {};
const ROUNDS = Number(process.argv[2] || 400); let seed = Number(process.argv[3] || 1);
const prng = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
Math.random = prng;
const LEVELS = ['easy', 'medium', 'hard', 'pro', 'grandmaster'];
const SHARED = { easy: 0.28, medium: 0.12, hard: 0.05, pro: 0.015, grandmaster: 0 }; // shared profile mistake rates
async function pair(measured, baseline, personality = 'methodical') {
  let session = null; GameSessionStore.getSession = () => session; GameSessionStore.upsertSession = async (s) => { session = s; return s; };
  const made = await HintaroEngine.createSoloAiSession({ actor: { id: 'a1', name: 'Hero', img: '' }, title: 'bench' }); session = session || made;
  const me = session.seats.find((s) => s.type !== 'ai' && !s.aiProfile); const foe = session.seats.find((s) => s.type === 'ai' || s.aiProfile);
  foe.aiProfile = { ...(foe.aiProfile || {}), difficulty: baseline, personality, fairness: 'fair', gmControlled: false, mistakeRate: SHARED[baseline] };
  const myProfile = { difficulty: measured, personality, fairness: 'fair', gmControlled: false, mistakeRate: SHARED[measured] };
  const act = (action, payload = {}) => HintaroEngine.submitAction({ sessionId: session.id, seatId: me.seatId, action, payload });
  const nets = [];
  for (let round = 0; round < ROUNDS; round += 1) {
    const st = session.gameState;
    if (['round-complete', 'ready'].includes(st.phase)) { for (const p of Object.values(st.players)) p.tableCredits = 500; st.carriedPot = 0; await act('next-round'); }
    else if (round === 0) { for (const p of Object.values(st.players)) p.tableCredits = 500; }
    for (let step = 0; step < 60 && !['round-complete', 'complete'].includes(session.gameState.phase); step += 1) {
      const s = session.gameState; if (s.activeSeatId !== me.seatId) break;
      const obs = ai.buildHintaroObservation(session, s, me.seatId);
      let r;
      if (s.phase === 'betting') {
        const d = ai.chooseHintaroBetting(obs, myProfile, prng);
        r = await act(d.type, { amount: d.amount });
        if (!r.ok) r = await act(ai.legalHintaroBettingActions(obs).some((a) => a.type === 'drop') ? 'drop' : 'check');
      } else { const d = ai.chooseHintaroReroll(obs, myProfile, prng); r = await act(d.type === 'reroll-die' ? 'reroll-die' : 'keep-roll', { dieIndex: d.dieIndex }); }
      if (!r.ok) break;
    }
    const end = session.gameState; if (!['round-complete', 'complete'].includes(end.phase)) break;
    // zero-sum measure: this seat's net minus the opponent's net (rounds with no winner carry the pot, which the per-round reset discards for both)
    nets.push((end.players[me.seatId].tableCredits - 500) - (end.players[foe.seatId].tableCredits - 500));
  }
  const n = nets.length; const mean = nets.reduce((a, b) => a + b, 0) / Math.max(1, n);
  const sd = Math.sqrt(nets.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n - 1));
  return { measured, baseline, personality, rounds: n, mean, stderr: sd / Math.sqrt(Math.max(1, n)) };
}
const rows = [];
for (const baseline of ['easy', 'medium']) for (const measured of LEVELS) rows.push(await pair(measured, baseline));
console.log(`seeded Hintaro AI benchmark: ${ROUNDS} rounds per pairing; mean zero-sum net credits per round for the MEASURED profile vs the baseline (+/- 1 standard error)`);
for (const r of rows) console.log(`${r.measured.padEnd(12)} vs ${r.baseline.padEnd(7)} ${r.mean >= 0 ? '+' : ''}${r.mean.toFixed(2).padStart(7)} +/- ${r.stderr.toFixed(2)}  (${r.rounds} rounds)`);
