// EXT-10 failure-first SPECIFICATION (Engine Contract Extension workstream; not a rolling-suite file until the owner approves the design).
// docs/audits/engine-contract-extension-ext10-revision.md sections 4, 5 and 7. It describes the PROPOSED helper API and fails today at the import
// (the module does not exist). Run with the foundry shim preloaded:
//   node --import ./tests/helpers/foundry-shim/preload.mjs tests/contract-gap-specs/ext10-persistent-conditions.spec.mjs
import assert from 'node:assert/strict';
const P = await import('/systems/foundryvtt-swse/scripts/engine/conditions/persistent-conditions.js');

const clone = (v) => JSON.parse(JSON.stringify(v));
const mkActor = (ct = {}) => ({ id: 'A', system: { conditionTrack: { current: 2, persistent: false, persistentSteps: 0, persistentConditions: [], ...ct } } });
// A fake ActorEngine: applies the dotted updates it is given, so tests observe exactly what would be persisted in ONE write.
const engineFor = (actor, writes = []) => ({ async updateActor(a, data) { writes.push(clone(data)); for (const [k, v] of Object.entries(data)) { const p = k.split('.'); let o = a; for (const s of p.slice(0, -1)) o = o[s]; o[p.at(-1)] = clone(v); } } });
const rec = (id, o = {}) => ({ id, source: { kind: 'poison', identity: `poison:${id}`, name: id }, stepsImposed: 1, removal: { mode: 'all', requirements: [{ id: `${id}-r`, kind: 'treatment', params: { dc: 15 }, printed: 'treated', eval: 'declared', satisfiedAt: null }] }, ...o });

// 1. Legacy boolean is persistent on its own and is never written by adding or removing records.
{
  const a = mkActor({ persistent: true }); const w = []; const e = engineFor(a, w);
  assert.equal(P.isConditionPersistent(a), true);
  await P.addPersistentCondition(e, a, rec('p1'));
  await P.removePersistentCondition(e, a, 'p1');
  assert.equal(a.system.conditionTrack.persistent, true, 'legacy persistence survives add/remove of a record');
  assert.equal(P.isConditionPersistent(a), true);
  assert.ok(w.every((d) => !('system.conditionTrack.persistent' in d)), 'record operations never write the boolean');
}
// 2. Removing one record preserves every other record.
{
  const a = mkActor(); const e = engineFor(a);
  await P.addPersistentCondition(e, a, rec('poison')); await P.addPersistentCondition(e, a, rec('disease'));
  await P.removePersistentCondition(e, a, 'poison');
  assert.deepEqual(a.system.conditionTrack.persistentConditions.map((r) => r.id), ['disease']);
  assert.equal(P.isConditionPersistent(a), true);
}
// 3. Removing the last record does NOT move the Condition Track or touch persistentSteps.
{
  const a = mkActor({ current: 3, persistentSteps: 2 }); const e = engineFor(a);
  await P.addPersistentCondition(e, a, rec('p1')); await P.removePersistentCondition(e, a, 'p1');
  assert.equal(P.isConditionPersistent(a), false);
  assert.equal(a.system.conditionTrack.current, 3, 'no automatic step recovery'); assert.equal(a.system.conditionTrack.persistentSteps, 2);
}
// 4/5. 'all' needs every requirement; 'any' needs one; satisfying never removes by itself.
{
  const a = mkActor(); const e = engineFor(a);
  const all = rec('all', { removal: { mode: 'all', requirements: [{ id: 'x', kind: 'rest', params: { hours: 8 }, printed: 'rest', eval: 'declared', satisfiedAt: null }, { id: 'y', kind: 'food', params: {}, printed: 'eat', eval: 'declared', satisfiedAt: null }] } });
  const any = rec('any', { removal: { mode: 'any', requirements: [{ id: 'm', kind: 'treatment', params: { dc: 20 }, printed: 'DC 20', eval: 'declared', satisfiedAt: null }, { id: 'n', kind: 'rest', params: { hours: 8 }, printed: '8 hours', eval: 'declared', satisfiedAt: null }] } });
  await P.addPersistentCondition(e, a, all); await P.addPersistentCondition(e, a, any);
  await P.satisfyRequirement(e, a, 'all', 'x', { how: 'declared by player' });
  assert.equal(P.isRemovable(a.system.conditionTrack.persistentConditions.find((r) => r.id === 'all')), false, 'all: one of two is not enough');
  await P.satisfyRequirement(e, a, 'any', 'n', { how: 'declared by GM' });
  assert.equal(P.isRemovable(a.system.conditionTrack.persistentConditions.find((r) => r.id === 'any')), true, 'any: one is enough');
  assert.equal(a.system.conditionTrack.persistentConditions.length, 2, 'satisfying does not remove');
}
// 6. Manual requirements are never satisfied by evaluation; unknown kinds degrade to manual.
{
  const a = mkActor(); const e = engineFor(a);
  await P.addPersistentCondition(e, a, rec('odd', { removal: { mode: 'all', requirements: [{ id: 'q', kind: 'never-heard-of-it', params: {}, printed: 'text', eval: 'auto', satisfiedAt: null }] } }));
  const evaluated = await P.evaluateRequirements(a);
  assert.equal(evaluated.find((r) => r.id === 'odd').requirements[0].eval, 'manual');
  assert.equal(P.isRemovable(a.system.conditionTrack.persistentConditions[0]), false);
}
// 7/8. Recover refused while any persistence exists; other improvements still apply.
{
  const a = mkActor(); const e = engineFor(a);
  await P.addPersistentCondition(e, a, rec('p1'));
  assert.equal(P.canUseRecoverAction(a).allowed, false);
  assert.equal(P.canUseRecoverAction(mkActor()).allowed, true);
}
// 9. Migration: atomic, idempotent, never drops a record, never makes a persistent actor non-persistent.
{
  const a = mkActor({ persistent: true }); const w = []; const e = engineFor(a, w);
  await P.addPersistentCondition(e, a, rec('p1')); w.length = 0;
  const first = await P.migrateLegacyPersistent(e, a);
  assert.equal(first.migrated, true); assert.equal(w.length, 1, 'single write');
  assert.equal(P.isConditionPersistent(a), true); assert.ok(a.system.conditionTrack.persistentConditions.some((r) => r.id === 'p1'));
  const second = await P.migrateLegacyPersistent(e, a);
  assert.equal(second.migrated, false); assert.equal(w.length, 1, 'idempotent');
}
// 10. Serializable.
{
  const a = mkActor(); const e = engineFor(a); await P.addPersistentCondition(e, a, rec('p1'));
  assert.deepEqual(JSON.parse(JSON.stringify(a.system.conditionTrack.persistentConditions)), a.system.conditionTrack.persistentConditions);
}
console.log('ext10-persistent-conditions spec: ok');
