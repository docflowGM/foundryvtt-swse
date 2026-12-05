import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.game.user = { id: 'u0', isGM: false, name: 'P0' }; globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } }; globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
const { SabaccViewModel } = await import('../scripts/games/games/sabacc/sabacc-view-model.js');
const { SabaccEngine } = await import('../scripts/games/games/sabacc/sabacc-engine.js');
// The ORSL controls only offer wagers the engine accepts (no all-in: a wager keeps the 10-credit junk penalty, SAB-RD-016); legacy tables are unchanged.
function vmFor(variant, credits, currentBet) {
  const seats = [0, 1].map((i) => ({ seatId: `s${i}`, type: 'player', userId: `u${i}`, displayName: `P${i}`, recipientId: `u${i}`, status: 'accepted' }));
  const session = { id: 'x', gameId: 'sabacc', seats, rulesMode: 'republic-senate', wagerProfile: { mode: 'none' }, escrow: {}, metadata: { sabaccVariant: variant }, log: [] };
  const st = SabaccEngine.getState(session);
  st.phase = 'betting'; st.activeSeatId = 's0'; st.betting = { round: 1, currentBet, minBet: 20, minRaise: 20, actedSeatIds: [], contributions: { s0: 0, s1: 0 } };
  st.players.s0.tableCredits = credits; st.players.s0.hand = []; st.players.s1.tableCredits = 500; session.gameState = st;
  return SabaccViewModel.build({ session, actor: null, participantId: 'u0' });
}
const o = vmFor('corellian-spike-orsl-v1.1', 25, 20); const l = vmFor('corellian-spike-holopad-wagered', 25, 20);
const bo = o.betting, bl = l.betting;
assert.ok(bo && bl, 'betting view present');
assert.equal(bo.canCall, false, 'ORSL: a call leaving 5 credits (< the 10 penalty) is not offered');
assert.equal(bl.canCall, true, 'legacy: the same call is offered');
assert.equal(bo.maxBet, 15); assert.equal(bl.maxBet, 25);
assert.equal(vmFor('corellian-spike-orsl-v1.1', 40, 20).betting.canCall, true, '40 - 20 = 20 >= 10 keeps the reserve');
assert.equal(vmFor('corellian-spike-orsl-v1.1', 25, 0).betting.canBet, false, 'an opening bet of 20 would leave 5');
assert.equal(vmFor('corellian-spike-orsl-v1.1', 30, 0).betting.canBet, true);
console.log('sabacc-orsl-betting-controls OK');

// A finished ORSL hand renders: the showdown view builds from the ORSL evaluation (label, no throw) for every viewer, including after a void.
{
  globalThis.game.user = { id: 'gm', isGM: true, name: 'GM' };
  const rt = globalThis.setTimeout; globalThis.setTimeout = (fn, _m, ...a) => rt(fn, 0, ...a);
  const { GameSessionStore } = await import('../scripts/games/game-session-store.js');
  const { GameNotificationService } = await import('../scripts/games/game-notification-service.js'); GameNotificationService.emitSessionUpdated = () => {};
  let session;
  GameSessionStore.getSession = () => session; GameSessionStore.upsertSession = async (s) => { session = s; return s; };
  const seats = [0, 1].map((i) => ({ seatId: `s${i}`, type: 'player', userId: `u${i}`, displayName: `P${i}`, recipientId: `u${i}`, status: 'accepted' }));
  session = { id: 'fin', gameId: 'sabacc', title: 't', status: 'active', seats, rulesMode: 'republic-senate', wagerProfile: { mode: 'none' }, escrow: {}, metadata: { sabaccVariant: 'corellian-spike-orsl-v1.1' }, log: [] };
  session.gameState = SabaccEngine.getState(session); for (const s of seats) session.gameState.players[s.seatId].tableCredits = 500;
  const act = (seatId, action, payload = {}) => SabaccEngine.submitAction({ sessionId: 'fin', seatId, action, payload });
  assert.equal((await act('s0', 'next-hand')).ok, true);
  const real = Math.random; Math.random = () => 0.99;
  try { for (let round = 0; round < 3; round += 1) { for (let i = 0; i < 2; i += 1) await act(session.gameState.activeSeatId, 'stand'); for (let i = 0; i < 2; i += 1) await act(session.gameState.activeSeatId, 'check'); } } finally { Math.random = real; }
  assert.equal(session.gameState.phase, 'hand-complete');
  for (const user of ['u0', 'u1']) { const vm = SabaccViewModel.build({ session, actor: null, participantId: user }); assert.ok(vm.showdown, 'showdown view exists'); assert.ok(String(vm.showdown.reason || vm.message).length > 0); }
}
console.log('sabacc-orsl showdown view OK');
