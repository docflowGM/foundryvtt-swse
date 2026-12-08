import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.game.user = { id: 'gm', isGM: true, name: 'GM' };
globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
const rt = globalThis.setTimeout; globalThis.setTimeout = (fn, _m, ...a) => rt(fn, 0, ...a);
const { HintaroEngine } = await import('../scripts/games/games/hintaro/hintaro-engine.js');
const rules = await import('../scripts/games/games/hintaro/hintaro-rules.js');
const { GameSessionStore } = await import('../scripts/games/game-session-store.js');
const { GameNotificationService } = await import('../scripts/games/game-notification-service.js');
GameNotificationService.emitSessionUpdated = () => {};
// HIN-RD-008 (owner-approved 2026-11-29): an in-flight hand finishes under the rules it started with; new rounds use the corrected rules; saved
// results are never re-rolled.
const T = rules.HINTARO_SYMBOLS.TUKAR, K = rules.HINTARO_SYMBOLS.KULRO;
assert.equal(rules.evaluateHintaroRoll([T, T, T, K], null, 1).rank, rules.HINTARO_RANKS.TUKAR_TUKAR, 'version 1 keeps the threshold ranking');
assert.equal(rules.evaluateHintaroRoll([T, T, T, K], null).rank, rules.HINTARO_RANKS.NONE, 'current rules rank exact multisets only');

let session = null; GameSessionStore.getSession = () => session; GameSessionStore.upsertSession = async (s) => { session = s; return s; };
const made = await HintaroEngine.createSoloAiSession({ actor: { id: 'a1', name: 'Hero', img: '' }, title: 't' }); session = session || made;
const seat = session.seats.find((s) => s.type !== 'ai' && !s.aiProfile);
const act = (action, payload = {}) => HintaroEngine.submitAction({ sessionId: session.id, seatId: seat.seatId, action, payload });
let r; // createSoloAiSession already dealt round 1
assert.equal(session.gameState.rulesVersion, rules.HINTARO_RULES_VERSION, 'a newly dealt round is stamped with the current rules');
// Turn the live round into a saved pre-ruling round: no stamp, cube-style dice.
const st = session.gameState; delete st.rulesVersion;
const me = st.players[seat.seatId]; me.dice = [[T, T], [T, K]]; me.symbols = [T, T, T, K];
const realRandom = Math.random; Math.random = () => 0; // special die lands on its first (Blank) face in either table: no cancellation
try {
  for (let i = 0; i < 40 && !['round-complete', 'complete'].includes(session.gameState.phase); i += 1) {
    const cur = session.gameState; if (cur.activeSeatId !== seat.seatId) break;
    if (cur.phase === 'betting') { const toCall = Math.max(0, (cur.betting?.currentBet || 0) - (cur.betting?.contributions?.[seat.seatId] || 0)); r = await act(toCall > 0 ? 'call-bet' : 'check'); }
    else r = await act('keep-roll');
    assert.equal(r.ok, true, r.error);
  }
} finally { Math.random = realRandom; }
const done = session.gameState;
assert.ok(['round-complete', 'complete'].includes(done.phase), 'the in-flight round finished');
assert.deepEqual(done.players[seat.seatId].symbols, [T, T, T, K], 'saved dice were not re-rolled');
assert.equal(done.players[seat.seatId].evaluation.rank, rules.HINTARO_RANKS.TUKAR_TUKAR, 'the saved hand was judged under the rules it started with');
// The next round is dealt under the current rules.
r = await act('next-round'); assert.equal(r.ok, true, r.error);
assert.equal(session.gameState.rulesVersion, rules.HINTARO_RULES_VERSION);
console.log('hintaro-rules-version-gating OK');
