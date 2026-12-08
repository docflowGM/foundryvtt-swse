/**
 * F-GAM-002 / PKG-B2 (D-3): every escrow credit leg (buy-in, payout, table cash-out, approved settlement, refund) carries a stable, per-leg TransactionEngine idempotency key,
 * so a replayed settlement is deduplicated by the ledger. (Harness copied from game-escrow-cashout-conservation.test.mjs.)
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
  TransactionEngine.executeCreditAdjustment = async (ctx) => { calls.push({ actorId: ctx.actor.id, amount: ctx.amount, key: ctx.idempotencyKey ?? null, context: ctx.transactionContext }); return { success: true, transactionId: `tx${calls.length}`, error: null }; };
  const session = { id: 'game1', gameId: 'sabacc', title: 'Sabacc Night', status: 'active', rulesMode: 'wagered', wagerProfile: { mode: 'credits', buyIn: 100 },
    seats: ['A', 'B'].map((id) => ({ seatId: `seat_${id}`, type: 'player', actorId: id, displayName: `Seat ${id}`, status: 'accepted' })),
    escrow: { credits: { escrowId: 'esc1', status: 'escrowed', buyIn: 100, pot: 200, entries: ['A', 'B'].map((id) => ({ seatId: `seat_${id}`, seatLabel: `Seat ${id}`, actorId: id, actorName: `Actor ${id}`, amount: 100, transactionId: `dtx_${id}` })), transactions: [], refunds: [] } }, log: [] };
  world.sessions = [clone(session)];
  return session;
}
let n = 0;
const ok = (m) => console.log(`  [${++n}] ${m} OK`);
const keysOf = () => calls.map((c) => c.key);

// 1. table cash-out: one key per paid seat, namespaced by the escrow, identical on a replay
let r = await Svc.settleTableCreditBalances(install(), { balances: { seat_A: 150, seat_B: 50 } });
assert.equal(r.ok, true);
const first = keysOf();
assert.equal(first.length, 2); assert.ok(first.every((k) => typeof k === 'string' && k.startsWith('game-escrow:esc1:payout-table:seat_')), JSON.stringify(first));
assert.equal(new Set(first).size, 2, 'distinct per seat');
calls.length = 0; world.sessions = [JSON.parse(JSON.stringify(world.sessions[0]))];
await Svc.settleTableCreditBalances(install(), { balances: { seat_A: 150, seat_B: 50 } });
assert.deepEqual(keysOf(), first, 'the same logical payout always carries the same key');
ok('table cash-out legs carry stable per-seat keys');

// 2. refund legs: one key per original debit, so a replayed refund of the same debit is the same key
r = await Svc.refundSession(install(), 'cancelled');
assert.equal(r.ok, true);
const refundKeys = keysOf();
assert.equal(refundKeys.length, 2); assert.ok(refundKeys.every((k) => /^game-escrow:esc1:refund:seat_[AB]:/.test(k)), JSON.stringify(refundKeys));
ok('refund legs are keyed by the debit they reverse');

// 3. missing escrow identity => NO shared fallback key (null), never a collision
const s3 = install(); delete s3.escrow.credits.escrowId; world.sessions = [JSON.parse(JSON.stringify(s3))];
await Svc.refundSession(s3, 'cancelled');
assert.ok(keysOf().every((k) => k === null), 'no escrow id => no key (not a shared fallback)');
ok('a missing escrow id never produces a shared key');
process.stdout.write('game-escrow-idempotency-keys: ok\n');
