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
