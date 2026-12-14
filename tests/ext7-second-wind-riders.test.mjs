// EXT-7 (P5C-RATCHET-AMEND-08): sanctioned post-success Second Wind rider interface, through the REAL ActorEngine.applySecondWind chain.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() { return true; } };
const { ActorEngine } = await import(new URL('../scripts/governance/actor-engine/actor-engine.js', import.meta.url).href);
const R = await import('/systems/foundryvtt-swse/scripts/engine/second-wind/second-wind-rider-registry.js');

const writes = []; const flagWrites = [];
ActorEngine.updateActor = async (actor, data) => { writes.push(JSON.parse(JSON.stringify(data))); return actor; };
ActorEngine.updateActorFlags = async (actor, scope, key, value) => {
  flagWrites.push({ key, value: JSON.parse(JSON.stringify(value)) });
  actor.flags[scope] = { ...(actor.flags[scope] ?? {}), [key]: value };
};
const mk = ({ hp = 20, max = 60, ct = 2, uses = 1 } = {}) => {
  const items = []; items.get = () => undefined;
  return { id: 'a1', name: 'A', type: 'character', items, flags: { 'foundryvtt-swse': {} },
    getFlag(s, k) { return this.flags[s]?.[k]; },
    system: { heroicLevel: 6, level: 6, hp: { value: hp, max }, secondWind: { uses }, conditionTrack: { current: ct },
      derived: { attributes: { con: { total: 14, mod: 2 } } }, defenses: { fortitude: { classBonus: 0 } } } };
};
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const reset = () => { for (const r of R.listSecondWindRiders()) R.unregisterSecondWindRider(r.riderId, r.sourceIdentity); writes.length = 0; flagWrites.length = 0; };

// 1. No riders: result shape gains executionId/riders; committed outcome is accurate (baseline Second Wind never moves the track).
{
  reset(); const a = mk(); const r = await ActorEngine.applySecondWind(a);
  assert.equal(r.success, true); assert.match(r.executionId, /^sw-a1-/); assert.deepEqual(r.riders, []);
  assert.equal(r.conditionImproved, false, 'no improvement committed -> false'); assert.equal(r.conditionStepsApplied, 0); assert.equal(r.newCondition, undefined);
}
// 2. Riders run only after a committed success, receive a frozen accurate outcome, and cannot mutate it.
{
  reset(); let seen; let tried = 0;
  R.registerSecondWindRider({ riderId: 'probe', sourceIdentity: 'talent:probe', execute: (ctx) => {
    seen = ctx.outcome; tried++;
    assert.throws(() => { 'use strict'; ctx.outcome.healed = 999; }, TypeError);
    return { status: 'applied', detail: 'ok', receipt: { n: 1 } };
  } });
  const blocked = await ActorEngine.applySecondWind(mk({ hp: 50 })); // above half HP -> refused before commit
  assert.equal(blocked.success, false); assert.equal(tried, 0, 'rider never runs after a refused Second Wind');
  const r = await ActorEngine.applySecondWind(mk({ hp: 20, ct: 2 }));
  assert.equal(tried, 1); assert.equal(seen.healed, 15); assert.equal(seen.hpBefore, 20); assert.equal(seen.hpAfter, 35); assert.equal(seen.usesRemaining, 0);
  assert.equal(seen.executionId, r.executionId); assert.equal(Object.isFrozen(seen), true);
  assert.equal(r.riders[0].status, 'applied');
}
// 3. Failing rider: committed result unchanged, reported as failed, no throw; a second rider still runs.
{
  reset();
  R.registerSecondWindRider({ riderId: 'boom', sourceIdentity: 'talent:boom', execute: () => { throw new Error('nope'); } });
  R.registerSecondWindRider({ riderId: 'fine', sourceIdentity: 'talent:fine', execute: () => ({ status: 'applied' }) });
  const r = await ActorEngine.applySecondWind(mk());
  assert.equal(r.success, true); assert.equal(r.healed, 15);
  assert.deepEqual(r.riders.map((x) => [x.riderId, x.status]), [['boom', 'failed'], ['fine', 'applied']]);
}
// 4. Optional rider: never auto-executes; pending-choice; resumes with a selection exactly once (idempotent), no second Second Wind use.
{
  reset(); let runs = 0;
  R.registerSecondWindRider({ riderId: 'opt', sourceIdentity: 'talent:opt', optional: true, getOptions: () => ['fear', 'mind'], execute: (ctx) => { runs++; return { status: 'applied', receipt: { picked: ctx.selection } }; } });
  const a = mk(); const r = await ActorEngine.applySecondWind(a);
  assert.equal(runs, 0, 'optional rider is not consumed without a player selection');
  assert.equal(r.riders[0].status, 'pending-choice'); assert.deepEqual(r.riders[0].options, ['fear', 'mind']);
  const usesWritten = writes.length;
  const refused = await R.resolveSecondWindRider(ActorEngine, a, { executionId: 'sw-other' }, 'opt', 'talent:opt', 'fear');
  assert.equal(refused.status, 'refused', 'rider not offered for that execution cannot be resolved');
  const outcome = { executionId: r.executionId, actorId: 'a1' };
  const first = await R.resolveSecondWindRider(ActorEngine, a, outcome, 'opt', 'talent:opt', 'fear');
  const again = await R.resolveSecondWindRider(ActorEngine, a, outcome, 'opt', 'talent:opt', 'mind');
  assert.equal(first.status, 'applied'); assert.equal(again.repeated, true); assert.equal(runs, 1, 'idempotent by execution id and source identity');
  assert.equal(writes.length, usesWritten, 'resolution writes no Second Wind use/HP update');
}
// 5. Accurate condition outcome: feat-style recovery is reported from what was committed, and capped at the track floor.
{
  reset(); let seen;
  R.registerSecondWindRider({ riderId: 'ct', sourceIdentity: 'talent:ct', execute: (c) => { seen = c.outcome; return { status: 'declined' }; } });
  const a = mk({ ct: 0 });
  a.items.push({ id: 'f', type: 'feat', name: 'X', system: { abilityMeta: {}, resourceRules: { secondWind: [{ type: 'CONDITION_RECOVERY_ON_USE', steps: 2 }] } } });
  const r = await ActorEngine.applySecondWind(a);
  assert.equal(r.conditionImproved, false); assert.equal(seen.conditionImproved, false, 'at the top of the track nothing improved');
}
// 6. Duplicate registration and missing identity are rejected.
{
  reset(); R.registerSecondWindRider({ riderId: 'd', sourceIdentity: 's', execute() {} });
  assert.throws(() => R.registerSecondWindRider({ riderId: 'd', sourceIdentity: 's', execute() {} }));
  assert.throws(() => R.registerSecondWindRider({ riderId: 'x', execute() {} }));
}
console.log('ext7-second-wind-riders: ok');
