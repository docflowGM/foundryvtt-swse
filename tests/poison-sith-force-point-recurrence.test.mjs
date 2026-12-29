// FC-012: Sith Poison recurs when the poisoned character spends a Force Point.
// Executes the REAL ActorEngine Force Point ledger (spend -> finalize -> outbox) and the REAL PoisonEngine consumer/tickPoisons.
// Only PoisonEngine.resolvePoisonAttack (the Will-defense attack roll) is observed, not re-implemented.
// Not FOUNDRY_TESTED: offline Node + Foundry shim only.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import { graftRealForcePointMethods, setPath } from './helpers/real-force-point-engine.mjs';

globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.ui = globalThis.ui ?? { notifications: { warn() {}, info() {}, error() {} } };
globalThis.foundry.utils.randomID = (() => { let n = 0; return () => `rcpt-${++n}`; })();
const handlers = {};
globalThis.Hooks = { on: (n, f) => { (handlers[n] ??= []).push(f); return f; }, once() {}, callAll: async () => {} };
globalThis.game = Object.assign(globalThis.game ?? {}, { user: { isGM: true }, actors: [], time: { worldTime: 0 }, swse: {} });

const { PoisonEngine } = await import('/systems/foundryvtt-swse/scripts/engine/poison/poison-engine.js');
const { registerForcePointTriggerConsumer } = await import('/systems/foundryvtt-swse/scripts/engine/force/force-point-trigger-registry.js');
const writer = async (actor, update) => { for (const [p, v] of Object.entries(update)) setPath(actor, p, v); return actor; };
const { fake: ActorEngine } = await graftRealForcePointMethods(writer);

const calls = [];
PoisonEngine.resolvePoisonAttack = async (args) => { calls.push({ key: args.poison.key, actor: args.targetActor.id }); return { success: true }; };

const makeActor = (id, poisonKey = 'sith-poison') => ({
  id, name: id, type: 'character',
  system: { forcePoints: { value: 3, max: 3 }, level: { heroic: 1 } },
  flags: { 'foundryvtt-swse': { bonusForcePoints: { value: 0, entries: [] }, activePoisons: poisonKey ? [{ id: `i-${id}`, poisonKey }] : [] } },
  items: [], getFlag(s, n) { return this.flags?.[s]?.[n]; }
});
let req = 0;
const spend = (a, amt = 1) => ActorEngine.spendForcePoints(a, amt, { useKind: 'roll-bonus', rollDomain: 'skill.acrobatics', requestId: `r${++req}` });
const ledger = (a) => a.flags['foundryvtt-swse'].forcePointLedger?.receipts ?? [];
let n = 0; const ok = (l) => console.log(`  [${++n}] ${l} OK`);

// 0. no code path may listen on the unproduced hook any more
PoisonEngine.initializeHooks();
assert.equal(handlers['swse.forcePointSpent'], undefined, 'no listener on the never-emitted swse.forcePointSpent hook');
ok('listener on unproduced hook removed; consumer registered with the ActorEngine outbox');
const before = PoisonEngine._forcePointConsumerUnregister; PoisonEngine.initializeHooks(); // guarded by game.swse flag, no double registration
assert.equal(PoisonEngine._forcePointConsumerUnregister, before);

// 1. a committed-but-not-finalized spend does not recur
{
  const a = makeActor('a1'); calls.length = 0;
  const r = await spend(a);
  assert.equal(calls.length, 0, 'committed spend must not trigger');
  // 2. finalization ticks exactly once
  await ActorEngine.finalizeForcePointSpend(a, r);
  assert.deepEqual(calls, [{ key: 'sith-poison', actor: 'a1' }]);
  ok('finalized spend recurs Sith Poison exactly once; committed spend does not');
  // 3. retry / re-dispatch never duplicates
  await ActorEngine.finalizeForcePointSpend(a, r);
  await ActorEngine.dispatchForcePointTriggers(a, { receiptId: r.receiptId });
  assert.equal(calls.length, 1);
  assert.equal(ledger(a)[0].trigger.state, 'delivered');
  ok('alreadyFinalized retry and redispatch do not recur again');
}

// 4. failed/rolled-back spend never triggers
{
  const a = makeActor('a4'); calls.length = 0;
  const r = await spend(a);
  assert.equal((await ActorEngine.rollbackForcePointSpend(a, r)).rolledBack, true);
  assert.equal((await ActorEngine.finalizeForcePointSpend(a, r)).finalized, false);
  assert.equal(calls.length, 0);
  // insufficient Force Points: spend itself fails
  const broke = makeActor('a4b'); broke.system.forcePoints.value = 0; broke.system.forcePoints.max = 0;
  let res; try { res = await spend(broke); } catch { res = null; }
  assert.ok(!res || res.success === false || res.spent === 0 || ledger(broke).length === 0 || ledger(broke)[0].state !== 'finalized');
  assert.equal(calls.length, 0);
  ok('rolled-back and unaffordable spends never recur the poison');
}

// 5. consumer retry after a SIBLING consumer fails does not double-tick
{
  const a = makeActor('a5'); calls.length = 0;
  let fail = true;
  const off = registerForcePointTriggerConsumer(async () => { if (fail) { fail = false; throw new Error('sibling failure'); } });
  const r = await spend(a);
  await ActorEngine.finalizeForcePointSpend(a, r);
  assert.equal(ledger(a)[0].trigger.state, 'pending');
  assert.equal(calls.length, 1);
  await ActorEngine.dispatchForcePointTriggers(a, { receiptId: r.receiptId });
  assert.equal(ledger(a)[0].trigger.state, 'delivered');
  assert.equal(calls.length, 1, 'redelivery must not tick twice');
  off();
  ok('redelivery after sibling consumer failure ticks exactly once');
}

// 6. direct invalid events are rejected; non-FP-recurring poisons and unpoisoned actors do nothing
{
  calls.length = 0;
  const a = makeActor('a6');
  const good = { actor: a, resource: 'force', spent: 1, committed: true, receiptId: 'x', source: 'ActorEngine.finalizeForcePointSpend' };
  for (const bad of [{ ...good, committed: false }, { ...good, resource: 'destiny' }, { ...good, source: 'caller' }, { ...good, spent: 0 }, { ...good, receiptId: null }])
    assert.equal((await PoisonEngine.handleForcePointSpend(bad)).handled, false);
  assert.equal(calls.length, 0);
  const other = makeActor('a6b', 'obah');
  await PoisonEngine.handleForcePointSpend({ ...good, actor: other });
  assert.equal(calls.length, 0, 'poisons that do not recur on Force Point spend are untouched');
  const clean = makeActor('a6c', null);
  assert.equal((await PoisonEngine.handleForcePointSpend({ ...good, actor: clean })).handled, true);
  assert.equal(calls.length, 0);
  ok('forged/invalid events rejected; other poisons and unpoisoned actors unaffected');
}
console.log(`poison-sith-force-point-recurrence: ${n} groups passed`);
