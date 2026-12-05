import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.game.user = { id: 'gm', isGM: true };
globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
const { DejarikEngine } = await import('../scripts/games/games/dejarik/dejarik-engine.js');
const { DejarikAi } = await import('../scripts/games/games/dejarik/dejarik-ai.js');
const { GameSessionStore } = await import('../scripts/games/game-session-store.js');
const { GameNotificationService } = await import('../scripts/games/game-notification-service.js');
const { DEJARIK_PIECES } = await import('../scripts/games/games/dejarik/dejarik-pieces.js');
GameNotificationService.emitSessionUpdated = () => {};
// T37: an automated action the engine rejects must not be resubmitted (it mutates nothing); the AI falls back to its own
// existing no-action response (end-turn) once, a GM-only diagnostic is recorded, and the turn returns to the human.
let session = { id: 's1', gameId: 'dejarik', seats: [
  { seatId: 'p', type: 'player', displayName: 'P', recipientId: 'u1' },
  { seatId: 'a', type: 'ai', displayName: 'AI', aiProfile: 'medium' }], log: [] };
GameSessionStore.getSession = () => session; GameSessionStore.upsertSession = async (s) => { session = s; return s; };
const act = (action, payload = {}, seatId = 'p') => DejarikEngine.submitAction({ sessionId: 's1', seatId, action, payload });
const ids = DEJARIK_PIECES.map((p) => p.id);
for (const id of ids.slice(0, 4)) assert.equal((await act('select-monster', { monsterId: id })).ok, true);
const realChoose = DejarikAi.chooseAction; let calls = 0;
DejarikAi.chooseAction = () => { calls += 1; return { type: 'move', pieceId: 'no-such-piece', toSpaceId: 'nowhere' }; };
try {
  assert.equal((await act('deploy-team')).ok, true);
  let st = session.gameState;
  if (st.activeSeatId === 'p') { assert.equal((await act('end-turn')).ok, true); st = session.gameState; }
  assert.equal(st.activeSeatId, 'p', 'turn came back to the human after the AI fallback');
  assert.equal(calls, 1, 'the rejected choice was not resubmitted in a loop');
  const diag = st.eventLog.find((e) => e.type === 'ai-fallback');
  assert.ok(diag && diag.gmOnly === true, 'GM-only diagnostic recorded');
} finally { DejarikAi.chooseAction = realChoose; }
console.log('dejarik-ai-rejected-action OK');
