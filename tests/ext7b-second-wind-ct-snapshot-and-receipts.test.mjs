// EXT-7 review fixes (P5C-RATCHET-AMEND-08): (1) the Condition Track "before" snapshot is taken BEFORE the actor write, proven with a MUTATING
// updateActor (as in Foundry); (2) rider idempotency does not depend on a swallowed receipt write.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() { return true; } };
const { ActorEngine } = await import(new URL('../scripts/governance/actor-engine/actor-engine.js', import.meta.url).href);
const { HouseRuleService } = await import('/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js');
const R = await import('/systems/foundryvtt-swse/scripts/engine/second-wind/second-wind-rider-registry.js');

// Mutating mocks: like Foundry, the write changes the document, so a read after updateActor sees the NEW value.
const setPath = (obj, path, v) => { const k = path.split('.'); let o = obj; for (const p of k.slice(0, -1)) o = o[p] ??= {}; o[k.at(-1)] = v; };
let failFlagWrites = false; const flagWrites = [];
ActorEngine.updateActor = async (actor, data) => { for (const [p, v] of Object.entries(data)) setPath(actor, p, v); return actor; };
ActorEngine.updateActorFlags = async (actor, scope, key, value) => {
  if (failFlagWrites) throw new Error('flag persistence rejected');
  flagWrites.push(key); actor.flags[scope] = { ...(actor.flags[scope] ?? {}), [key]: JSON.parse(JSON.stringify(value)) };
};
let improved = false; HouseRuleService.isEnabled = (k) => (k === 'secondWindImproved' ? improved : false);
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const mk = ({ ct = 2, steps = 0 } = {}) => {
  const items = []; items.get = () => undefined;
  if (steps) items.push({ id: 'f', type: 'feat', name: 'X', system: { abilityMeta: { resourceRules: { secondWind: [{ type: 'CONDITION_RECOVERY_ON_USE', steps }] } } } });
  return { id: 'a1', name: 'A', type: 'character', items, flags: { 'foundryvtt-swse': {} },
    getFlag(s, k) { return this.flags[s]?.[k]; },
    system: { heroicLevel: 6, level: 6, hp: { value: 20, max: 60 }, secondWind: { uses: 1 }, conditionTrack: { current: ct },
      derived: { attributes: { con: { total: 14, mod: 2 } } }, defenses: { fortitude: { classBonus: 0 } } } };
};
const reset = () => { for (const r of R.listSecondWindRiders()) R.unregisterSecondWindRider(r.riderId, r.sourceIdentity); flagWrites.length = 0; failFlagWrites = false; improved = false; };

// 1. Condition Track outcome with a mutating write: none, one step, several steps, floor, house rule, combined.
for (const [label, setup, ctStart, expBefore, expAfter, expSteps] of [
  ['no recovery', {}, 3, 3, 3, 0],
  ['one step (feat)', { steps: 1 }, 3, 3, 2, 1],
  ['several steps (feat)', { steps: 2 }, 4, 4, 2, 2],
  ['floor: more steps than track', { steps: 2 }, 1, 1, 0, 1],
  ['already at the top', { steps: 2 }, 0, 0, 0, 0],
  ['house rule only', { house: true }, 3, 3, 2, 1],
  ['house rule + feat', { house: true, steps: 1 }, 4, 4, 2, 2]
]) {
  reset(); improved = setup.house === true; let seen;
  R.registerSecondWindRider({ riderId: 'ct', sourceIdentity: 'talent:ct', execute: (c) => { seen = c.outcome; return { status: 'declined' }; } });
  const a = mk({ ct: ctStart, steps: setup.steps });
  const r = await ActorEngine.applySecondWind(a);
  assert.equal(r.success, true, label);
  assert.equal(a.system.conditionTrack.current, expAfter, `${label}: the canonical CT write is unchanged`);
  assert.equal(seen.conditionBefore, expBefore, `${label}: before is the pre-write value`);
  assert.equal(seen.conditionAfter, expAfter, `${label}: after is the committed value`);
  assert.equal(seen.conditionStepsApplied, expSteps, `${label}: steps applied`);
  assert.equal(r.conditionStepsApplied, expSteps); assert.equal(r.conditionImproved, expSteps > 0);
}
// 2. A receipt write that is rejected: the side-effecting rider is NOT run (claim could not be recorded).
{
  reset(); let runs = 0; failFlagWrites = true;
  R.registerSecondWindRider({ riderId: 'fx', sourceIdentity: 'talent:fx', execute: () => { runs++; return { status: 'applied' }; } });
  const r = await ActorEngine.applySecondWind(mk());
  assert.equal(r.success, true, 'the committed Second Wind is unaffected');
  assert.equal(runs, 0, 'no persisted claim, no side effect');
  assert.equal(r.riders[0].status, 'failed');
}
// 3. Claim persisted but the FINAL receipt write fails: the rider ran once, is reported honestly, and a repeat does not run it again.
{
  reset(); let runs = 0; let calls = 0;
  const realWrite = ActorEngine.updateActorFlags;
  ActorEngine.updateActorFlags = async (...args) => { if (++calls >= 2) throw new Error('rejected'); return realWrite(...args); };
  R.registerSecondWindRider({ riderId: 'fx', sourceIdentity: 'talent:fx', execute: () => { runs++; return { status: 'applied' }; } });
  const a = mk(); const r = await ActorEngine.applySecondWind(a);
  assert.equal(runs, 1); assert.equal(r.riders[0].status, 'applied'); assert.equal(r.riders[0].receiptPersisted, false);
  ActorEngine.updateActorFlags = realWrite;
  const again = await R.runSecondWindRiders(ActorEngine, a, { executionId: r.executionId, actorId: 'a1' });
  assert.equal(runs, 1, 'a repeated call after a lost final receipt does not apply the rider again');
  assert.equal(again[0].status, 'failed');
}
// 4. Normal repeat is still idempotent; a throwing rider stays retryable ('failed' receipt) and nothing double applies on success.
{
  reset(); let runs = 0; let boom = true;
  R.registerSecondWindRider({ riderId: 'fx', sourceIdentity: 'talent:fx', execute: () => { runs++; if (boom) throw new Error('x'); return { status: 'applied' }; } });
  const a = mk(); const r = await ActorEngine.applySecondWind(a);
  assert.equal(r.riders[0].status, 'failed'); boom = false;
  const retry = await R.runSecondWindRiders(ActorEngine, a, { executionId: r.executionId, actorId: 'a1' });
  assert.equal(retry[0].status, 'applied'); assert.equal(runs, 2);
  const repeat = await R.runSecondWindRiders(ActorEngine, a, { executionId: r.executionId, actorId: 'a1' });
  assert.equal(repeat[0].repeated, true); assert.equal(runs, 2);
}
// 5. Concurrency: simultaneous submissions are serialized per actor (delayed, mutating flag writes make the race deterministic).
{
  reset();
  const realWrite = ActorEngine.updateActorFlags;
  ActorEngine.updateActorFlags = async (actor, scope, key, value) => { await new Promise((r) => setTimeout(r, 10)); return realWrite(actor, scope, key, value); };
  const ledgerOf = (a) => a.flags['foundryvtt-swse'].secondWindRiderLedger;
  let runsA = 0; let runsB = 0;
  R.registerSecondWindRider({ riderId: 'a', sourceIdentity: 'talent:a', optional: true, getOptions: () => ['x'], execute: async (c) => { runsA++; await new Promise((r) => setTimeout(r, 5)); return { status: 'applied', receipt: { picked: c.selection } }; } });
  R.registerSecondWindRider({ riderId: 'b', sourceIdentity: 'talent:b', optional: true, getOptions: () => ['y'], execute: async () => { runsB++; return { status: 'applied' }; } });
  const a = mk(); const r = await ActorEngine.applySecondWind(a);
  assert.deepEqual(r.riders.map((x) => x.status), ['pending-choice', 'pending-choice']);
  const outcome = { executionId: r.executionId, actorId: 'a1' };
  // (a) the same optional rider submitted twice at once executes exactly once
  const [one, two] = await Promise.all([
    R.resolveSecondWindRider(ActorEngine, a, outcome, 'a', 'talent:a', 'x'),
    R.resolveSecondWindRider(ActorEngine, a, outcome, 'a', 'talent:a', 'x')
  ]);
  assert.equal(runsA, 1, 'the side effect occurs exactly once');
  assert.deepEqual([one.status, two.status].sort(), ['applied', 'applied']); assert.equal([one, two].filter((x) => x.repeated).length, 1, 'the loser returns the recorded terminal receipt');
  const entry = ledgerOf(a).find((e) => e.executionId === r.executionId);
  assert.equal(entry.receipts['a|talent:a'].status, 'applied', 'one terminal receipt');
  // (b) two different riders resolved at once both keep their receipts
  const [rb, rb2] = await Promise.all([
    R.resolveSecondWindRider(ActorEngine, a, outcome, 'b', 'talent:b', 'y'),
    R.resolveSecondWindRider(ActorEngine, a, outcome, 'a', 'talent:a', 'x')
  ]);
  assert.equal(rb.status, 'applied'); assert.equal(rb2.repeated, true); assert.equal(runsA, 1); assert.equal(runsB, 1);
  const after = ledgerOf(a).find((e) => e.executionId === r.executionId);
  assert.equal(after.receipts['a|talent:a'].status, 'applied'); assert.equal(after.receipts['b|talent:b'].status, 'applied', 'neither receipt was clobbered');
  // (c) the same Second Wind outcome offered to the registry twice at once runs a non-optional rider once
  reset(); let runsC = 0;
  R.registerSecondWindRider({ riderId: 'c', sourceIdentity: 'talent:c', execute: async () => { runsC++; return { status: 'applied' }; } });
  const a2 = mk(); const o2 = { executionId: 'sw-fixed', actorId: 'a1', conditionBefore: 0, conditionAfter: 0 };
  await Promise.all([R.runSecondWindRiders(ActorEngine, a2, o2), R.runSecondWindRiders(ActorEngine, a2, o2)]);
  assert.equal(runsC, 1, 'concurrent runs of the same execution apply a rider once');
  ActorEngine.updateActorFlags = realWrite;
}
console.log('ext7b-second-wind-ct-snapshot-and-receipts: ok');
