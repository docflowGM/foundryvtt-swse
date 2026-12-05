/**
 * F-GAM-004 — settlement idempotency must not depend on the caller's session snapshot: a stale 'escrowed' snapshot cannot pay twice, and concurrent settlements pay once.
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
await check('a stale escrowed snapshot cannot settle a second time (table-credit cashout)', async () => {
  const stale = install();
  const first = await Svc.settleTableCreditBalances(clone(stale), { balances: { seat_A: 150, seat_B: 50 } });
  assert.equal(first.ok, true);
  const paidOnce = calls.length; assert.ok(paidOnce > 0);
  const second = await Svc.settleTableCreditBalances(clone(stale), { balances: { seat_A: 150, seat_B: 50 } }); // the caller still holds the old "escrowed" copy
  assert.equal(second.ok, true); assert.equal(second.skipped, true); assert.equal(calls.length, paidOnce, 'no second payout');
});
await check('a stale escrowed snapshot cannot settle a second time (winner settlement)', async () => {
  const stale = install();
  const first = await Svc.settleSession(clone(stale), { winnerSeatId: 'seat_A' }); assert.equal(first.ok, true);
  const paidOnce = calls.length;
  const second = await Svc.settleSession(clone(stale), { winnerSeatId: 'seat_B' });
  assert.equal(second.skipped, true); assert.equal(calls.length, paidOnce, 'no second payout, and the first winner stands');
});
await check('two concurrent settlements pay once', async () => {
  const stale = install();
  const [a, b] = await Promise.all([Svc.settleTableCreditBalances(clone(stale), { balances: { seat_A: 150, seat_B: 50 } }), Svc.settleTableCreditBalances(clone(stale), { balances: { seat_A: 50, seat_B: 150 } })]);
  const ok = [a, b].filter((r) => r.ok && !r.skipped); const refused = [a, b].filter((r) => !r.ok || r.skipped);
  assert.equal(ok.length, 1, 'exactly one settlement ran'); assert.equal(refused.length, 1);
  const total = calls.reduce((n, c) => n + c.amount, 0); assert.ok(total <= 200, `paid ${total} of a 200 pot`);
});
await check('a stored session that is not escrowed refuses an optimistic snapshot', async () => {
  const stale = install(); world.sessions[0].escrow.credits.status = 'refunded';
  const r = await Svc.settleSession(clone(stale), { winnerSeatId: 'seat_A' });
  assert.equal(r.ok, false); assert.equal(calls.length, 0, 'nothing was paid');
});
const failed = results.filter((ok) => !ok).length;
if (failed) { console.log(`game settlement idempotency: ${failed} failed`); process.exit(1); }
console.log('game settlement idempotency: ok');
