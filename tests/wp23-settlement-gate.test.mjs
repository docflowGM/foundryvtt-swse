import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// WP-23 gate: with the gate off, the self-test failing, or a non-GM user, new settlement operations REFUSE and touch nothing; there is no fallback to the old path.
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {}; globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.randomID ??= () => Math.random().toString(36).slice(2, 10);
globalThis.foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.applications = globalThis.foundry.applications ?? { api: { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => B } };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };

const { memoryLeaseStore } = await import('/systems/foundryvtt-swse/scripts/engine/equipment/equipment-executor-lease.js');
const { executeSettlementOperation, REFUSED } = await import('/systems/foundryvtt-swse/scripts/engine/store/settlement/settlement-service.js');
const { evaluateGate, GATE_SETTING } = await import('/systems/foundryvtt-swse/scripts/engine/store/settlement/foundry-adapters.js');
const { TransactionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/store/transaction-engine.js');
const { makeWorld } = await import('./helpers/wp23-sim-world.mjs');

let n = 0; const ok = (m) => console.log(`  [${++n}] ${m} OK`);
const input = { operationId: 'g-1', actorId: 'A', pool: 'credits', kind: 'DELTA', amount: 100 };
const spies = () => { const calls = []; return { calls, docs: { create: async () => { calls.push('create'); return { created: true }; }, read: async () => { calls.push('read'); return null; }, update: async () => calls.push('update') },
  port: () => ({ read: async () => { calls.push('port.read'); return { seq: 0, balance: 0 }; }, apply: async () => { calls.push('port.apply'); return true; } }) }; };
const gm = { id: 'u1', isGM: true };
const settingsWith = (v) => () => ({ get: (sys, key) => { assert.equal(key, GATE_SETTING); return v; } });

{ // gate off: refused, nothing touched
  const s = spies();
  const r = await executeSettlementOperation(input, { docs: s.docs, port: s.port, user: () => gm, gateDeps: { settings: settingsWith(false), user: () => gm, docs: s.docs } });
  assert.equal(r.status, REFUSED); assert.equal(r.reason, 'gate-off'); assert.deepEqual(s.calls, []);
  ok('gate off: refused, no document or actor touched, no fallback');
}
{ // gate on, self-test fails (server accepts duplicates): refused
  const bad = makeWorld({ seed: 1, brokenServer: true }).client('g1'); let applied = false;
  const r = await executeSettlementOperation(input, { docs: bad.docs, port: () => ({ read: async () => ({ seq: 0, balance: 0 }), apply: async () => { applied = true; } }), user: () => gm, gateDeps: { settings: settingsWith(true), user: () => gm, docs: bad.docs } });
  assert.equal(r.status, REFUSED); assert.equal(r.reason, 'self-test-failed'); assert.equal(applied, false);
  ok('gate on but duplicate-id self-test fails: refused (fails closed), nothing applied');
}
{ // non-GM: refused even with gate on; caller-supplied GM flags are ignored
  const w = makeWorld({ seed: 2 }).client('p1'); const player = { id: 'p1', isGM: false };
  const r = await executeSettlementOperation({ ...input, isGM: true, requester: { userId: 'u1', role: 'GM' } }, { docs: w.docs, port: w.port, user: () => player, gateDeps: { settings: settingsWith(true), user: () => player, docs: w.docs } });
  assert.equal(r.status, REFUSED); assert.equal(r.reason, 'not-a-gm');
  ok('non-GM refused; authority comes from the authenticated user, never from caller-supplied fields');
}
{ // gate on, self-test passes, GM: applies through the chain; identity captured from the authenticated user and the page session
  const world = makeWorld({ seed: 3, actors: { A: { credits: 0 } } }); const c = world.client('g1');
  const r = await executeSettlementOperation({ ...input, requester: { userId: 'forged' } }, { docs: c.docs, port: c.port, user: () => gm, sessionId: 'tab-1', leaseStore: memoryLeaseStore(), gateDeps: { settings: settingsWith(true), user: () => gm, docs: c.docs } });
  assert.equal(r.status, 'APPLIED'); assert.equal(world.server.actors.A.credits, 100);
  const slot = [...world.server.docs.values()].find((d) => d.type === 'slot');
  assert.equal(slot.requester.userId, 'u1'); assert.equal(slot.executor.sessionId, 'tab-1'); assert.equal(r.evidence, 'offline-or-single-client');
  ok('gate on + GM: applied; requester is the authenticated user (forged value ignored), executor carries the tab session id');
}
{ // real fence: a second tab cannot execute while another holds the lease; a superseded executor's late write is suppressed
  const store = memoryLeaseStore();
  const world = makeWorld({ seed: 4, actors: { A: { credits: 0 } } }); const c = world.client('g1');
  const base = { docs: c.docs, port: c.port, user: () => gm, leaseStore: store, gateDeps: { settings: settingsWith(true), user: () => gm, docs: c.docs } };
  const first = await executeSettlementOperation({ ...input, operationId: 'op-a' }, { ...base, sessionId: 'tab-1' });
  assert.equal(first.status, 'APPLIED');
  const other = await executeSettlementOperation({ ...input, operationId: 'op-b' }, { ...base, sessionId: 'tab-2' });
  assert.equal(other.status, REFUSED); assert.match(other.reason, /held-by-another/);
  assert.equal(world.server.actors.A.credits, 100, 'the refused tab changed nothing');
  // supersede mid-operation: tab-1 is suspended right before its actor write; the lease is taken over (expired) by tab-2
  const w2 = makeWorld({ seed: 5, actors: { A: { credits: 0 } } }); const c2 = w2.client('g1'); const s2 = memoryLeaseStore();
  let clock = 1000; const now = () => clock;
  let hooked = false; c2.hooks.beforeApply = async () => { if (hooked) return; hooked = true; clock += 60_000; await executeSettlementOperation({ ...input, operationId: 'op-c' }, { docs: c2.docs, port: c2.port, user: () => gm, leaseStore: s2, sessionId: 'tab-2', now, gateDeps: { settings: settingsWith(true), user: () => gm, docs: c2.docs } }); };
  const late = await executeSettlementOperation({ ...input, operationId: 'op-d' }, { docs: c2.docs, port: c2.port, user: () => gm, leaseStore: s2, sessionId: 'tab-1', now, gateDeps: { settings: settingsWith(true), user: () => gm, docs: c2.docs } });
  await w2.settle();
  assert.notEqual(late.status, 'APPLIED', 'a superseded executor must not report applied');
  ok('executor lease fence: a second tab is refused while the lease is held; a superseded executor stops before its actor write (narrows the window, does not prove exactly-once)');
}
{ // TransactionEngine exposes it, gate off by default setting
  assert.equal(typeof TransactionEngine.executeSettlementOperation, 'function');
  globalThis.game = { settings: { get: () => false }, user: gm };
  const r = await TransactionEngine.executeSettlementOperation(input);
  assert.equal(r.status, REFUSED); assert.equal(r.reason, 'gate-off');
  ok('TransactionEngine.executeSettlementOperation is the entry point and refuses when the setting is off');
}
// duplicate detection never trusts error wording: it re-reads the document by id
{
  const { foundryDocStore } = await import('/systems/foundryvtt-swse/scripts/engine/store/settlement/foundry-adapters.js');
  const docs = new Map();
  const mk = (failWith) => foundryDocStore({ journal: () => ({ get: (id) => docs.get(id) }), JournalEntryClass: () => ({ create: async (d) => { if (failWith) throw new Error(failWith); docs.set(d._id, { id: d._id, flags: d.flags }); } }) });
  assert.deepEqual(await mk(null).create('IDAAAAAAAAAAAAAA', { type: 'slot' }), { created: true });
  assert.deepEqual(await mk('some unrelated wording').create('IDAAAAAAAAAAAAAA', { type: 'slot' }), { created: false }); // doc exists: confirmed by re-read
  await assert.rejects(() => mk('user lacks permission: does not exist or already denied').create('IDBBBBBBBBBBBBBB', { type: 'slot' })); // wording matches, but nothing owns the id: NOT CONFIRMED
  await assert.rejects(() => mk('network down').create('IDCCCCCCCCCCCCCC', { type: 'slot' }));
  ok('duplicate detection re-reads by id; an unrecognized or misleading error with no owning document is not confirmed and refuses');
}
console.log(`wp23-settlement-gate: ${n} checks passed`);
