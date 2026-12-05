import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.game.user = { id: 'gm', isGM: true, name: 'GM' };
globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
const realSetTimeout = globalThis.setTimeout; globalThis.setTimeout = (fn, _ms, ...a) => realSetTimeout(fn, 0, ...a);
const { HintaroEngine } = await import('../scripts/games/games/hintaro/hintaro-engine.js');
const { GameSessionStore } = await import('../scripts/games/game-session-store.js');
const { GameNotificationService } = await import('../scripts/games/game-notification-service.js');
GameNotificationService.emitSessionUpdated = () => {};
const { getHintaroDieFaces, evaluateHintaroRoll } = await import('../scripts/games/games/hintaro/hintaro-rules.js');
// Integration: whole rounds through the real engine with the printed dice (blank dice, one-face rerolls, the global special die, exact ranking, AI rerolls).
const actor = { id: 'a1', name: 'Hero', img: '' };
let rounds = 0, blanks = 0, noRank = 0, ranked = 0;
for (let game = 0; game < 12; game += 1) {
  let session = null; GameSessionStore.getSession = () => session; GameSessionStore.upsertSession = async (s) => { session = s; return s; };
  const made = await HintaroEngine.createSoloAiSession({ actor, title: 't' }); session = session || made;
  const seat = session.seats.find((s) => s.type !== 'ai' && !s.aiProfile);
  const act = (action, payload = {}) => HintaroEngine.submitAction({ sessionId: session.id, seatId: seat.seatId, action, payload });
  for (let round = 0; round < 4; round += 1) {
    let r = { ok: true };
    if (['ready', 'round-complete'].includes(session.gameState.phase)) { r = await act('next-round'); if (!r.ok) break; }
    for (let step = 0; step < 40 && !['round-complete', 'complete'].includes(session.gameState.phase); step += 1) {
      const st = session.gameState;
      if (st.activeSeatId !== seat.seatId) break;
      if (st.phase === 'betting') { const toCall = Math.max(0, (st.betting?.currentBet || 0) - (st.betting?.contributions?.[seat.seatId] || 0)); r = await act(toCall > 0 ? 'call-bet' : 'check'); }
      else if (st.phase === 'rerolling' || st.phase === 'reroll') r = await act(step % 2 ? 'keep-roll' : 'reroll-die', { dieIndex: step % 2 });
      else { r = await act('keep-roll'); }
      assert.equal(r.ok, true, `action failed in phase ${st.phase}: ${r.error}`);
    }
    const st = session.gameState;
    if (!['round-complete', 'complete'].includes(st.phase)) break;
    rounds += 1;
    assert(st.hintaroDie, 'the special die was rolled'); assert(getHintaroDieFaces().some((f) => f.label === st.hintaroDie.label && f.hin === st.hintaroDie.hin && f.taro === st.hintaroDie.taro), 'a printed face');
    assert(!(st.hintaroDie.hin && st.hintaroDie.taro), 'no combined Hin/Taro face is ever rolled');
    for (const p of Object.values(st.players)) {
      if (p.dropped) continue;
      assert(Array.isArray(p.dice) && p.dice.length === 2, 'two regular dice per player'); assert(p.dice.every((d) => d.length <= 2), '0-2 symbols per die');
      assert.deepEqual(p.symbols, p.dice.flat(), 'symbols are exactly the dice');
      const ev = evaluateHintaroRoll(p.symbols, st.hintaroDie); assert.equal(p.evaluation.rank, ev.rank, 'stored evaluation matches the one evaluator');
      if (p.dice.some((d) => d.length === 0)) blanks += 1; if (ev.rank === 0) noRank += 1; else ranked += 1;
    }
    if (st.phase === 'complete') break;
  }
}
assert(rounds >= 12, `played ${rounds} rounds`); assert(noRank > 0, 'most hands are unranked under the printed dice');
console.log(`hintaro round integration: ok (${rounds} rounds, ${blanks} hands with a blank die, ${noRank} unranked, ${ranked} ranked)`);
