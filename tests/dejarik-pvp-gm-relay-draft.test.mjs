import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.game.user = { id: 'gm', isGM: true };
globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
const { DejarikEngine } = await import('../scripts/games/games/dejarik/dejarik-engine.js');
const { GameSessionStore } = await import('../scripts/games/game-session-store.js');
const { GameNotificationService } = await import('../scripts/games/game-notification-service.js');
const { HolonetSocketService } = await import('../scripts/holonet/subsystems/holonet-socket-service.js');
const { DEJARIK_PIECES } = await import('../scripts/games/games/dejarik/dejarik-pieces.js');
GameNotificationService.emitSessionUpdated = () => {};
const ids = DEJARIK_PIECES.map((p) => p.id);
let session; const stored = () => session;
GameSessionStore.getSession = () => session; GameSessionStore.upsertSession = async (s) => { session = s; return s; };
const pvp = () => ({ id: 's1', gameId: 'dejarik', seats: [{ seatId: 'p1', type: 'player', displayName: 'One', recipientId: 'u1' }, { seatId: 'p2', type: 'player', displayName: 'Two', recipientId: 'u2' }], log: [] });
const act = (action, payload = {}, seatId = 'p1') => DejarikEngine.submitAction({ sessionId: 's1', seatId, action, payload });

// 1. DJ-03 GM relay: a non-GM client does not touch the session; it emits one 'dejarik-action' request carrying the whole intent, and the GM applies it.
{
  session = pvp(); await act('clear-draft'); // GM initializes the state
  const before = JSON.stringify(session.gameState);
  const emitted = []; const realEmit = HolonetSocketService.emitRequest;
  HolonetSocketService.emitRequest = (type, data) => { emitted.push({ type, data }); return 'req_1'; };
  globalThis.game.user = { id: 'u2', isGM: false };
  try {
    const r = await act('select-monster', { monsterId: ids[0] }, 'p1');
    assert.equal(r.pending, true); assert.equal(r.requestId, 'req_1'); assert.equal(r.sessionId, 's1');
    assert.equal(emitted.length, 1); assert.equal(emitted[0].type, 'dejarik-action');
    assert.deepEqual({ sessionId: emitted[0].data.sessionId, seatId: emitted[0].data.seatId, action: emitted[0].data.action, payload: emitted[0].data.payload }, { sessionId: 's1', seatId: 'p1', action: 'select-monster', payload: { monsterId: ids[0] } });
    assert.equal(JSON.stringify(session.gameState), before, 'the relaying client changed nothing locally');
  } finally { HolonetSocketService.emitRequest = realEmit; globalThis.game.user = { id: 'gm', isGM: true }; }
  // the GM's side of the relay applies the same payload through the same engine call
  const r = await DejarikEngine.submitAction(emitted[0].data); assert.equal(r.ok, true, r.error);
  assert.deepEqual(session.gameState.draft.selectedMonsterIds, [ids[0]]);
}

// 2. DJ-03/08 PvP draft — CHARACTERIZES CURRENT BEHAVIOUR (not a ruling): only the first human seat is the drafting seat; the second human cannot
// draft and is dealt a random team on deploy. Whether PvP players should each draft is an open design question (blocker DJ-PVP-DRAFT).
{
  session = pvp(); await act('clear-draft');
  assert.equal(session.gameState.draft.playerSeatId, 'p1', 'the first human seat is the drafting seat');
  const refused = await act('select-monster', { monsterId: ids[0] }, 'p2');
  assert.equal(refused.ok, false); assert.match(refused.error, /drafting seat/i, 'the second human cannot draft');
  for (const id of ids.slice(0, 4)) assert.equal((await act('select-monster', { monsterId: id }, 'p1')).ok, true);
  const dep = await act('deploy-team', {}, 'p1'); assert.equal(dep.ok, true, dep.error);
  const owners = Object.values(session.gameState.pieces).reduce((m, p) => (m[p.ownerSeatId] = (m[p.ownerSeatId] || 0) + 1, m), {});
  assert.deepEqual(owners, { p1: 4, p2: 4 }, 'both seats get four pieces');
  assert.deepEqual(session.gameState.draft.deployedMonsterIds, ids.slice(0, 4)); assert.equal(session.gameState.draft.aiMonsterIds.length, 4, 'the second seat\'s team is the randomly assembled one');
  assert.equal(session.gameState.phase, 'playing'); assert.equal(session.gameState.activeSeatId, 'p1');
}
console.log('dejarik pvp / gm relay draft: ok');
