/**
 * F-GAM-003 — GameCreditEscrowService.settleTableCreditBalances() must never pay out more than the escrowed pot (buy-ins + house stake).
 * Real production code: GameCreditEscrowService, GameSessionStore (in-memory world setting). Injected: TransactionEngine.executeCreditAdjustment
 * (recorded model) and game.actors. Level: L1 offline.
 */
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {}; globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.randomID ??= (n = 8) => Math.random().toString(36).slice(2, 2 + n);
globalThis.foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));
globalThis.Hooks = { callAll() {}, on() {}, once() {} };
const { GameCreditEscrowService: Svc } = await import('/systems/foundryvtt-swse/scripts/games/wagers/game-credit-escrow-service.js');
const { TransactionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/store/transaction-engine.js');
const clone = (v) => JSON.parse(JSON.stringify(v));
const savedAdjust = TransactionEngine.executeCreditAdjustment; const savedGame = globalThis.game;
const world = { sessions: [] }; const calls = [];
function install() {
  world.sessions = []; calls.length = 0;
  const actors = { A: { id: 'A', name: 'Actor A', system: { credits: 900 } }, B: { id: 'B', name: 'Actor B', system: { credits: 900 } } };
  globalThis.game = { ...(savedGame ?? {}), user: { id: 'gm', isGM: true }, actors: { get: (id) => actors[id] ?? null },
    settings: { get: (_m, key) => (key === 'gamesSessions' ? world.sessions : ({ gamesEnabled: true, gamesAllowWagers: true, gamesAllowCreditWagers: true }[key])),
      set: async (_m, key, value) => { if (key === 'gamesSessions') world.sessions = clone(value); } } };
  TransactionEngine.executeCreditAdjustment = async (ctx) => { calls.push({ actorId: ctx.actor.id, amount: ctx.amount }); return { success: true, transactionId: `tx${calls.length}`, error: null }; };
  const session = { id: 'game1', gameId: 'sabacc', title: 'Sabacc Night', status: 'active', rulesMode: 'wagered', wagerProfile: { mode: 'credits', buyIn: 100 },
    seats: ['A', 'B'].map((id) => ({ seatId: `seat_${id}`, type: 'player', actorId: id, displayName: `Seat ${id}`, status: 'accepted' })),
    escrow: { credits: { escrowId: 'esc1', status: 'escrowed', buyIn: 100, pot: 200, entries: ['A', 'B'].map((id) => ({ seatId: `seat_${id}`, seatLabel: `Seat ${id}`, actorId: id, actorName: `Actor ${id}`, amount: 100, transactionId: `dtx_${id}` })), transactions: [], refunds: [] } }, log: [] };
  world.sessions = [clone(session)];
  return session;
}
const results = [];
async function check(name, fn) {
  try { await fn(); results.push(true); console.log(`  PASS  ${name}`); }
  catch (e) { results.push(false); console.log(`  FAIL  ${name}\n        -> ${e.message.split('\n')[0]}`); }
  finally { TransactionEngine.executeCreditAdjustment = savedAdjust; globalThis.game = savedGame; }
}
await check('balances summing to the pot are paid out (conserved)', async () => {
  const r = await Svc.settleTableCreditBalances(install(), { balances: { seat_A: 150, seat_B: 50 } });
  assert.equal(r.ok, true); assert.equal(calls.reduce((s, c) => s + c.amount, 0), 200);
});
await check('balances below the pot are still paid (no equality rule invented)', async () => {
  const r = await Svc.settleTableCreditBalances(install(), { balances: { seat_A: 120, seat_B: 30 } });
  assert.equal(r.ok, true); assert.equal(calls.reduce((s, c) => s + c.amount, 0), 150);
});
await check('balances exceeding the escrowed pot pay NOTHING and fail with a conservation error', async () => {
  const r = await Svc.settleTableCreditBalances(install(), { balances: { seat_A: 180, seat_B: 80 } });
  assert.equal(r.ok, false); assert.equal(calls.length, 0, 'no credit moved'); assert.match(r.error, /exceed.*pot|pot.*exceed/i);
  const credits = world.sessions[0].escrow.credits;
  assert.equal(credits.status, 'payout-failed', 'recorded in a state that stays refundable'); assert.equal(credits.payouts?.length ?? 0, 0);
});
await check('a refundable failed cashout can still be refunded (no stuck escrow)', async () => {
  await Svc.settleTableCreditBalances(install(), { balances: { seat_A: 180, seat_B: 80 } });
  const r = await Svc.refundSession(clone(world.sessions[0]), 'conservation failure');
  assert.equal(r.ok, true); assert.equal(calls.filter((c) => c.amount === 100).length, 2);
});
await check('AI-house sessions keep their own GM-approval policy path (the player-pool bound does not apply)', async () => {
  const s = install(); s.seats.push({ seatId: 'seat_AI', type: 'ai', displayName: 'Droid', status: 'accepted' }); world.sessions = [clone(s)];
  const r = await Svc.settleTableCreditBalances(s, { balances: { seat_A: 180, seat_B: 80 } });
  assert.doesNotMatch(String(r.error ?? ''), /would exceed the escrowed pot/, 'not rejected by the player-pool conservation bound');
});
const failed = results.filter((x) => !x).length;
if (failed) { console.log(`${failed} failing`); process.exit(1); }
console.log('game escrow cashout conservation: ok');
