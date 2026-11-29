import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.game.user = { id: 'gm', isGM: true };
globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
const { DejarikEngine, DEJARIK_NO_PROGRESS_LIMIT, DEJARIK_TURN_LIMIT, DEJARIK_REPETITION_LIMIT } = await import('../scripts/games/games/dejarik/dejarik-engine.js');
const { GameSessionStore } = await import('../scripts/games/game-session-store.js');
const { GameNotificationService } = await import('../scripts/games/game-notification-service.js');
const { DEJARIK_PIECES } = await import('../scripts/games/games/dejarik/dejarik-pieces.js');
GameNotificationService.emitSessionUpdated = () => {};
// DJ-RD-009 (owner-approved house rules, 2026-11-29): surrender, threefold repetition, 20 turns without damage/elimination, 100-turn limit.
assert.deepEqual([DEJARIK_NO_PROGRESS_LIMIT, DEJARIK_TURN_LIMIT, DEJARIK_REPETITION_LIMIT], [20, 100, 3]);
let session;
GameSessionStore.getSession = () => session; GameSessionStore.upsertSession = async (s) => { session = s; return s; };
const ids = DEJARIK_PIECES.map((p) => p.id);
async function match() {
  session = { id: `d${Math.random()}`, gameId: 'dejarik', seats: [{ seatId: 'p', type: 'player', displayName: 'P', recipientId: 'u1' }, { seatId: 'q', type: 'player', displayName: 'Q', recipientId: 'u2' }], log: [] };
  const act = (action, payload = {}, seatId = 'p') => DejarikEngine.submitAction({ sessionId: session.id, seatId, action, payload });
  for (const seatId of ['p', 'q']) { for (const id of ids.slice(0, 4)) await act('select-monster', { monsterId: id }, seatId); assert.equal((await act('deploy-team', {}, seatId)).ok, true); }
  assert.equal(session.gameState.phase, 'playing');
  return act;
}
// Surrender: allowed for either player at any time (even off-turn); the other player wins; recorded once; nothing further is accepted.
{
  const act = await match(); const st = () => session.gameState; const other = st().activeSeatId === 'p' ? 'q' : 'p';
  const r = await act('surrender', {}, other); assert.equal(r.ok, true, r.error);
  assert.equal(st().phase, 'complete'); assert.equal(st().winnerSeatId, other === 'p' ? 'q' : 'p'); assert.equal(st().outcome.reason, 'Surrender');
  assert.equal(st().eventLog.filter((e) => e.type === 'match-surrendered').length, 1);
  assert.equal((await act('surrender', {}, other)).ok, false, 'a finished match accepts no further action');
}
// Threefold repetition: passing back and forth repeats the position; the third occurrence is a draw.
{
  const act = await match(); const st = () => session.gameState; let turns = 0;
  while (st().phase === 'playing' && turns < 30) { const r = await act('end-turn', {}, st().activeSeatId); assert.equal(r.ok, true, r.error); turns += 1; }
  assert.equal(st().phase, 'complete'); assert.equal(st().outcome.status, 'draw'); assert.match(st().outcome.reason, /three times/); assert.ok(turns <= 6, `drawn after ${turns} passes`);
}
// No-progress limit and the hard turn limit (counters set directly: reaching them by play would need hundreds of distinct moves).
{
  const act = await match(); const st = () => session.gameState;
  st().lastHpTotal = Object.values(st().pieces).reduce((n, p) => n + Math.max(0, Number(p.hp || 0)), 0); st().lastAliveCount = Object.values(st().pieces).length;
  st().noProgressTurns = DEJARIK_NO_PROGRESS_LIMIT - 1; st().positionCounts = {};
  const r = await act('end-turn', {}, st().activeSeatId); assert.equal(r.ok, true, r.error);
  assert.equal(st().phase, 'complete'); assert.equal(st().outcome.status, 'draw'); assert.match(st().outcome.reason, /without damage/);
}
{
  const act = await match(); const st = () => session.gameState;
  st().lastHpTotal = Object.values(st().pieces).reduce((n, p) => n + Math.max(0, Number(p.hp || 0)), 0); st().lastAliveCount = Object.values(st().pieces).length;
  st().turnCount = DEJARIK_TURN_LIMIT - 1; st().noProgressTurns = 0; st().positionCounts = {};
  await act('end-turn', {}, st().activeSeatId);
  assert.equal(st().phase, 'complete'); assert.equal(st().outcome.status, 'draw'); assert.match(st().outcome.reason, /100-turn/);
}
// Damage or an elimination resets the no-progress counter.
{
  const act = await match(); const st = () => session.gameState;
  st().lastHpTotal = 999; st().lastAliveCount = 8; st().noProgressTurns = 15; // the next turn sees fewer hit points than recorded
  await act('end-turn', {}, st().activeSeatId);
  assert.equal(st().noProgressTurns, 0); assert.equal(st().phase, 'playing');
}
console.log('dejarik-house-limits OK');
