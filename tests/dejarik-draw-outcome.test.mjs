import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.game.user = { id: 'gm', isGM: true };
globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
const { DejarikEngine } = await import('../scripts/games/games/dejarik/dejarik-engine.js');
const { dejarikOutcome } = await import('../scripts/games/games/dejarik/dejarik-rules.js');
const { GameSessionStore } = await import('../scripts/games/game-session-store.js');
const { GameNotificationService } = await import('../scripts/games/game-notification-service.js');
const { DEJARIK_PIECES } = await import('../scripts/games/games/dejarik/dejarik-pieces.js');
GameNotificationService.emitSessionUpdated = () => {};
// DJ-RD-008 (owner-approved 2026-11-29): mutual elimination is a terminal draw. Neither player wins; no further play.
let session = { id: 'd1', gameId: 'dejarik', seats: [
  { seatId: 'p', type: 'player', displayName: 'P', recipientId: 'u1' },
  { seatId: 'q', type: 'player', displayName: 'Q', recipientId: 'u2' }], log: [] };
GameSessionStore.getSession = () => session; GameSessionStore.upsertSession = async (s) => { session = s; return s; };
const act = (action, payload = {}, seatId = 'p') => DejarikEngine.submitAction({ sessionId: 'd1', seatId, action, payload });
const ids = DEJARIK_PIECES.map((p) => p.id);
for (const seatId of ['p', 'q']) { for (const id of ids.slice(0, 4)) assert.equal((await act('select-monster', { monsterId: id }, seatId)).ok, true); assert.equal((await act('deploy-team', {}, seatId)).ok, true); } // PvP: each human deploys their own team
let st = session.gameState; assert.equal(st.phase, 'playing');
assert.equal(dejarikOutcome(st).status, 'ongoing');
const active = st.activeSeatId;
for (const piece of Object.values(st.pieces)) { piece.defeated = true; piece.hp = 0; }
assert.equal(dejarikOutcome(st).status, 'draw');
const r = await act('end-turn', {}, active); assert.equal(r.ok, true, r.error);
st = session.gameState;
assert.equal(st.phase, 'complete'); assert.equal(st.winnerSeatId, null); assert.equal(st.activeSeatId, null);
assert.equal(st.outcome.status, 'draw');
assert.ok(st.eventLog.some((e) => e.type === 'match-drawn'));
assert.equal(st.eventLog.filter((e) => e.type === 'match-drawn').length, 1, 'recorded exactly once');
assert.equal((await act('end-turn', {}, active)).ok, false, 'no further action after the draw');
// one team left is still an ordinary win
{
  const live = { pieces: { a: { id: 'a', ownerSeatId: 'p', hp: 3 }, b: { id: 'b', ownerSeatId: 'q', hp: 0, defeated: true } } };
  assert.deepEqual({ s: dejarikOutcome(live).status, w: dejarikOutcome(live).winnerSeatId }, { s: 'win', w: 'p' });
  assert.equal(dejarikOutcome({ pieces: {} }).status, 'ongoing', 'an empty (pre-deploy) board is not a draw');
}
console.log('dejarik-draw-outcome OK');
