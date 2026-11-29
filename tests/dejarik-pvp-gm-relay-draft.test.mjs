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

// 2. DJ-RD-007 (owner-approved 2026-11-29): in Skirmish PvP each human drafts and deploys their OWN team; nobody is handed a random team.
{
  session = pvp(); await act('clear-draft');
  const mine = ids.slice(0, 4), theirs = ids.slice(4, 8);
  for (const id of mine) assert.equal((await act('select-monster', { monsterId: id }, 'p1')).ok, true);
  for (const id of theirs) assert.equal((await act('select-monster', { monsterId: id }, 'p2')).ok, true);
  assert.deepEqual(session.gameState.draft.selectionsBySeat, { p1: mine, p2: theirs }, 'each seat has its own selection');
  const first = await act('deploy-team', {}, 'p1'); assert.equal(first.ok, true, first.error);
  assert.equal(session.gameState.phase, 'draft', 'play waits until both players have locked in');
  assert.equal((await act('select-monster', { monsterId: ids[9] }, 'p1')).ok, false, 'a locked team cannot be edited');
  assert.equal((await act('deploy-team', {}, 'p1')).ok, true, 'a duplicate deploy is idempotent'); assert.equal(session.gameState.phase, 'draft');
  const second = await act('deploy-team', {}, 'p2'); assert.equal(second.ok, true, second.error);
  const byOwner = (seat) => Object.values(session.gameState.pieces).filter((p) => p.ownerSeatId === seat).map((p) => p.creatureId).sort();
  assert.deepEqual(byOwner('p1'), [...mine].sort(), 'p1 fields exactly the team p1 chose'); assert.deepEqual(byOwner('p2'), [...theirs].sort(), 'p2 fields exactly the team p2 chose');
  assert.equal(session.gameState.phase, 'playing'); assert.equal(session.gameState.activeSeatId, 'p1');
}
console.log('dejarik pvp / gm relay draft: ok');
