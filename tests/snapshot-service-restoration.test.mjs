import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals, resetFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import { resetFakeActorEngine } from './helpers/foundry-shim/fakes/actor-engine.fake.mjs';

// P1-7 — Exact, Failure-Aware Snapshot Restoration.
//
// Exercises the REAL production scripts/governance/snapshot/snapshot-service.js
// (only ActorEngine is faked — see fakes/actor-engine.fake.mjs's doc
// comment; this file's own `restoreFromSnapshot` fake is a separate,
// pre-existing, deliberately-simplified reimplementation left untouched
// for OTHER tests — this suite calls the granular
// createEmbeddedDocuments/updateEmbeddedDocuments/deleteEmbeddedDocuments/
// updateActor methods the real SnapshotService actually uses).
//
// Coverage tier: (a) direct production-path through the Foundry-shim
// harness — this is the actual trust/correctness boundary named by the
// review; source-regex tests alone would not prove any of this.

registerFoundryPathLoader();

function actorLike(overrides = {}) {
  return {
    id: 'actor-1',
    name: 'Test Actor',
    img: 'actor.png',
    system: { hp: { value: 10 } },
    flags: { 'foundryvtt-swse': {} },
    ownership: { default: 0 },
    prototypeToken: { name: 'Test Actor' },
    items: [],
    effects: [],
    getFlag(scope, key) { return this.flags?.[scope]?.[key]; },
    ...overrides
  };
}

async function freshService() {
  installFoundryShimGlobals();
  resetFakeActorEngine();
  const { SnapshotService } = await import('/systems/foundryvtt-swse/scripts/governance/snapshot/snapshot-service.js');
  return SnapshotService;
}

function snapshotOf(actor, overrides = {}) {
  return {
    actorId: actor.id,
    schemaVersion: 2,
    scope: 'full-actor',
    name: actor.name,
    img: actor.img,
    system: JSON.parse(JSON.stringify(actor.system)),
    flags: JSON.parse(JSON.stringify(actor.flags)),
    ownership: JSON.parse(JSON.stringify(actor.ownership)),
    prototypeToken: JSON.parse(JSON.stringify(actor.prototypeToken)),
    items: actor.items.map(i => JSON.parse(JSON.stringify(i))),
    effects: actor.effects.map(e => JSON.parse(JSON.stringify(e))),
    ...overrides
  };
}

// 1. Full root restoration succeeds.
{
  const SnapshotService = await freshService();
  const actor = actorLike();
  const snapshot = snapshotOf(actor);
  actor.system.hp.value = 999;
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(actor.system.hp.value, 10);
}

// 2. System fields added after the snapshot are deleted.
{
  const SnapshotService = await freshService();
  const actor = actorLike();
  const snapshot = snapshotOf(actor);
  actor.system.newField = 'introduced-later';
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(actor.system.newField, undefined);
}

// 3. System fields removed after the snapshot are restored.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ system: { hp: { value: 10 }, mp: { value: 5 } } });
  const snapshot = snapshotOf(actor);
  delete actor.system.mp;
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(actor.system.mp.value, 5);
}

// 4. Flags added after the snapshot are deleted.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ flags: { 'foundryvtt-swse': { a: 1 } } });
  const snapshot = snapshotOf(actor);
  actor.flags['foundryvtt-swse'].b = 2;
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(actor.flags['foundryvtt-swse'].b, undefined);
  assert.equal(actor.flags['foundryvtt-swse'].a, 1);
}

// 5. Flags removed after the snapshot are restored.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ flags: { 'foundryvtt-swse': { a: 1, b: 2 } } });
  const snapshot = snapshotOf(actor);
  delete actor.flags['foundryvtt-swse'].b;
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(actor.flags['foundryvtt-swse'].b, 2);
}

// 6. Ownership values are restored.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ ownership: { default: 0, userA: 3 } });
  const snapshot = snapshotOf(actor);
  actor.ownership.userA = 1;
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(actor.ownership.userA, 3);
}

// 7. Ownership keys introduced later are deleted, not set to NONE.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ ownership: { default: 0, userA: 3 } });
  const snapshot = snapshotOf(actor);
  actor.ownership.userB = 2;
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal('userB' in actor.ownership, false);
}

// 8. prototypeToken fields are restored.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ prototypeToken: { name: 'Original', sight: { range: 30 } } });
  const snapshot = snapshotOf(actor);
  actor.prototypeToken.name = 'Renamed';
  actor.prototypeToken.sight.range = 60;
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(actor.prototypeToken.name, 'Original');
  assert.equal(actor.prototypeToken.sight.range, 30);
}

// 9. Unchanged Item retains the same id.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1', name: 'Blaster', system: {} }] });
  const snapshot = snapshotOf(actor);
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(actor.items.length, 1);
  assert.equal(actor.items[0]._id, 'item-1');
}

// 10. Modified Item is updated in place (same id).
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1', name: 'Blaster', system: { damage: '3d8' } }] });
  const snapshot = snapshotOf(actor);
  actor.items[0].system.damage = '1d4';
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(actor.items.length, 1);
  assert.equal(actor.items[0]._id, 'item-1');
  assert.equal(actor.items[0].system.damage, '3d8');
}

// 11. Deleted snapshot Item is recreated with the original id.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1', name: 'Blaster' }] });
  const snapshot = snapshotOf(actor);
  actor.items = [];
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(result.exact, true);
  assert.equal(actor.items.length, 1);
  assert.equal(actor.items[0]._id, 'item-1', 'keepId must preserve the original Item id');
}

// 12. Newly added Item (not in snapshot) is deleted.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1', name: 'Blaster' }] });
  const snapshot = snapshotOf(actor);
  actor.items.push({ _id: 'item-2', id: 'item-2', name: 'New Item' });
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(actor.items.length, 1);
  assert.equal(actor.items[0]._id, 'item-1');
}

// 13. Unchanged Active Effect retains the same id.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ effects: [{ _id: 'effect-1', id: 'effect-1', label: 'Buff' }] });
  const snapshot = snapshotOf(actor);
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(actor.effects[0]._id, 'effect-1');
}

// 14. Modified Active Effect is updated in place.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ effects: [{ _id: 'effect-1', id: 'effect-1', label: 'Buff', changes: [{ value: 1 }] }] });
  const snapshot = snapshotOf(actor);
  actor.effects[0].changes = [{ value: 99 }];
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(actor.effects[0]._id, 'effect-1');
  assert.deepEqual(actor.effects[0].changes, [{ value: 1 }]);
}

// 15. Missing snapshot Effect is recreated with the original id.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ effects: [{ _id: 'effect-1', id: 'effect-1', label: 'Buff' }] });
  const snapshot = snapshotOf(actor);
  actor.effects = [];
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(actor.effects[0]._id, 'effect-1');
}

// 16. New Effect (not in snapshot) is deleted.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ effects: [{ _id: 'effect-1', id: 'effect-1', label: 'Buff' }] });
  const snapshot = snapshotOf(actor);
  actor.effects.push({ _id: 'effect-2', id: 'effect-2', label: 'Extra' });
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(actor.effects.length, 1);
  assert.equal(actor.effects[0]._id, 'effect-1');
}

// 17. Item recreation actually verifies keepId — assert restoredItemIds
// matches the snapshot's own ids, not fresh ones.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1', name: 'Blaster' }] });
  const snapshot = snapshotOf(actor);
  actor.items = [];
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.deepEqual(result.restoredItemIds, ['item-1']);
  assert.equal(result.verification.itemsMatched, true);
}

// 18. Effect recreation verifies keepId the same way.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ effects: [{ _id: 'effect-1', id: 'effect-1', label: 'Buff' }] });
  const snapshot = snapshotOf(actor);
  actor.effects = [];
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.deepEqual(result.restoredEffectIds, ['effect-1']);
  assert.equal(result.verification.effectsMatched, true);
}

// 19. An id mismatch (Foundry "refuses" keepId, simulated by the fake's
// _forceIdConflict marker) returns exact: false rather than silently
// claiming identity was preserved.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1', name: 'Blaster' }] });
  const snapshot = snapshotOf(actor);
  snapshot.items[0]._forceIdConflict = true;
  actor.items = [];
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true, 'the underlying data restore still succeeds');
  assert.equal(result.exact, false, 'an id that could not be preserved must never be reported as exact');
  assert.ok(!actor.items.some(i => i._id === 'item-1'), 'the new id is NOT the original one');
}

// 20/21. Known-reference remapping is out of scope for this pass — a
// mismatch degrades exactness rather than silently fabricating a remap or
// throwing. idRemap is present (empty) as an honest placeholder, not
// populated with fabricated entries.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1', name: 'Blaster' }] });
  const snapshot = snapshotOf(actor);
  snapshot.items[0]._forceIdConflict = true;
  actor.items = [];
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.deepEqual(result.idRemap, {}, 'this pass does not attempt reference remapping — documented limitation, not fabricated');
}

// 22. Root-step failure returns structured failure.
{
  const SnapshotService = await freshService();
  const actor = actorLike();
  const snapshot = snapshotOf(actor);
  actor.system.hp.value = 1;
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const original = ActorEngine.updateActor;
  ActorEngine.updateActor = async () => { throw new Error('simulated root update failure'); };
  try {
    const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
    assert.equal(result.success, false);
    assert.equal(result.failedStep, 'root');
    assert.equal(result.code, 'SNAPSHOT_ROOT_RESTORE_FAILED');
  } finally {
    ActorEngine.updateActor = original;
  }
}

// 23. Item-delete failure returns structured failure.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1' }] });
  const snapshot = snapshotOf(actor, { items: [] });
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const original = ActorEngine.deleteEmbeddedDocuments;
  ActorEngine.deleteEmbeddedDocuments = async () => { throw new Error('simulated delete failure'); };
  try {
    const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
    assert.equal(result.success, false);
    assert.equal(result.failedStep, 'items');
    assert.equal(result.code, 'SNAPSHOT_ITEM_RESTORE_FAILED');
  } finally {
    ActorEngine.deleteEmbeddedDocuments = original;
  }
}

// 24. Item-update failure returns structured failure.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1', name: 'A' }] });
  const snapshot = snapshotOf(actor);
  actor.items[0].name = 'B';
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const original = ActorEngine.updateEmbeddedDocuments;
  ActorEngine.updateEmbeddedDocuments = async () => { throw new Error('simulated update failure'); };
  try {
    const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
    assert.equal(result.success, false);
    assert.equal(result.failedStep, 'items');
  } finally {
    ActorEngine.updateEmbeddedDocuments = original;
  }
}

// 25. Item-create failure returns structured failure.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1' }] });
  const snapshot = snapshotOf(actor);
  actor.items = [];
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const original = ActorEngine.createEmbeddedDocuments;
  ActorEngine.createEmbeddedDocuments = async () => { throw new Error('simulated create failure'); };
  try {
    const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
    assert.equal(result.success, false);
    assert.equal(result.failedStep, 'items');
  } finally {
    ActorEngine.createEmbeddedDocuments = original;
  }
}

// 26. Effect-step failure returns structured failure with its own code.
{
  const SnapshotService = await freshService();
  const actor = actorLike();
  const snapshot = snapshotOf(actor, { effects: [{ _id: 'effect-1', id: 'effect-1' }] });
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const original = ActorEngine.createEmbeddedDocuments;
  ActorEngine.createEmbeddedDocuments = async (a, embeddedName, ...rest) => {
    if (embeddedName === 'ActiveEffect') throw new Error('simulated effect create failure');
    return original(a, embeddedName, ...rest);
  };
  try {
    const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
    assert.equal(result.success, false);
    assert.equal(result.failedStep, 'effects');
    assert.equal(result.code, 'SNAPSHOT_EFFECT_RESTORE_FAILED');
  } finally {
    ActorEngine.createEmbeddedDocuments = original;
  }
}

// 27-31. Compensation: a failure partway through attempts a bounded
// compensation restore from the in-memory pre-restore safety snapshot,
// reports whether it succeeded, and never recurses (compensation runs
// with _isCompensation, which itself never captures another safety
// snapshot or attempts a second compensation).
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1', name: 'Original' }] });
  const snapshot = snapshotOf(actor);
  actor.items[0].name = 'Changed';
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const originalCreate = ActorEngine.createEmbeddedDocuments;
  // Force a failure on the EFFECTS step (after items already restored),
  // so compensation has something concrete to prove it undid.
  ActorEngine.createEmbeddedDocuments = async (a, embeddedName, ...rest) => {
    if (embeddedName === 'ActiveEffect') throw new Error('simulated late failure');
    return originalCreate(a, embeddedName, ...rest);
  };
  const snapshotWithEffect = snapshotOf(actor, { effects: [{ _id: 'effect-1', id: 'effect-1' }] });
  try {
    const result = await SnapshotService.restoreFromSnapshot(actor, snapshotWithEffect);
    assert.equal(result.success, false);
    assert.equal(result.compensationAttempted, true);
    assert.equal(result.compensationSucceeded, true);
    // Compensation restored the item back to its PRE-RESTORE ("Changed") state.
    assert.equal(actor.items[0].name, 'Changed');
  } finally {
    ActorEngine.createEmbeddedDocuments = originalCreate;
  }
}

// 30. Compensation failure is reported honestly. The forward restore
// deletes an existing Item (snapshot has none) and then fails on the
// Effects step — undoing that deletion during compensation requires
// recreating the Item, which fails too (both forward and compensation
// creates are forced to throw), so compensation itself genuinely fails
// rather than trivially succeeding because nothing needed undoing.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1', name: 'Original' }] });
  const snapshot = snapshotOf(actor, { items: [], effects: [{ _id: 'effect-1', id: 'effect-1' }] });
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const original = ActorEngine.createEmbeddedDocuments;
  ActorEngine.createEmbeddedDocuments = async () => { throw new Error('everything fails'); };
  try {
    const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
    assert.equal(result.success, false);
    assert.equal(result.compensationAttempted, true);
    assert.equal(result.compensationSucceeded, false);
    assert.ok(result.compensationErrors.length > 0);
  } finally {
    ActorEngine.createEmbeddedDocuments = original;
  }
}

// 31. Compensation does not recurse: a compensation call (_isCompensation)
// that itself fails reports failure directly, without attempting a
// second, nested compensation.
{
  const SnapshotService = await freshService();
  const actor = actorLike();
  const snapshot = snapshotOf(actor);
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const original = ActorEngine.updateActor;
  ActorEngine.updateActor = async () => { throw new Error('always fails'); };
  try {
    const result = await SnapshotService.restoreFromSnapshot(actor, snapshot, { _isCompensation: true });
    assert.equal(result.success, false);
    assert.equal(result.compensationAttempted, false, 'a compensation attempt must never itself trigger another compensation');
    assert.equal(result.code, 'SNAPSHOT_COMPENSATION_FAILED');
  } finally {
    ActorEngine.updateActor = original;
  }
}

// 32. Verification mismatch (an id silently vanished with no thrown
// error) is still detected and downgrades exact to false.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1' }] });
  const snapshot = snapshotOf(actor);
  actor.items = [];
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const original = ActorEngine.createEmbeddedDocuments;
  ActorEngine.createEmbeddedDocuments = async (a, embeddedName) => {
    // Simulate a create that "succeeds" but silently produces nothing.
    return [];
  };
  try {
    const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
    assert.equal(result.success, true);
    assert.equal(result.exact, false);
    assert.deepEqual(result.verification.missingItemIds, ['item-1']);
  } finally {
    ActorEngine.createEmbeddedDocuments = original;
  }
}

// 33. Legacy snapshot (no schemaVersion) loads without destructive
// over-restoration — only fields actually present are restored (flags
// absent from the legacy snapshot are left completely untouched) — and
// reports exact: false unconditionally.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ flags: { 'foundryvtt-swse': { livePreserved: true } } });
  const legacySnapshot = { system: JSON.parse(JSON.stringify(actor.system)), name: actor.name, img: actor.img, items: [], effects: [] };
  actor.system.hp.value = 999;
  const result = await SnapshotService.restoreFromSnapshot(actor, legacySnapshot);
  assert.equal(result.success, true);
  assert.equal(actor.system.hp.value, 10, 'system is still restored from a legacy snapshot');
  assert.equal(actor.flags['foundryvtt-swse'].livePreserved, true, 'flags absent from a legacy snapshot must never be touched');
  assert.equal(result.exact, false, 'a legacy snapshot must never claim exact restoration');
}

// 34. Wrong/missing Actor is rejected.
{
  const SnapshotService = await freshService();
  const result = await SnapshotService.restoreFromSnapshot(null, {});
  assert.equal(result.success, false);
  assert.equal(result.code, 'SNAPSHOT_ACTOR_MISMATCH');
}

// 35. Missing snapshot is rejected.
{
  const SnapshotService = await freshService();
  const actor = actorLike();
  const result = await SnapshotService.restoreFromSnapshot(actor, null);
  assert.equal(result.success, false);
  assert.equal(result.code, 'SNAPSHOT_NOT_FOUND');
}

// --- ROUND-2 CORRECTION tests (exact-head audit findings) ---
// The tests above all predate the round-2 correction pass; they exercise
// forward/backward restoration mechanics but never proved that a
// SILENT (non-throwing) root or content divergence is actually detected,
// that scopes are genuinely enforced on mutation (not merely on paper),
// or that Actor identity/schema/scope are validated. These do.

// 36. A root update that "succeeds" (no throw) but leaves the actor's
// root state genuinely different from what the patch itself should have
// produced is caught by real verification — not a boolean copy of
// "was root in scope" — and downgrades exact to false.
{
  const SnapshotService = await freshService();
  const actor = actorLike();
  const snapshot = snapshotOf(actor);
  actor.system.hp.value = 999;
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const original = ActorEngine.updateActor;
  // Simulate Foundry accepting the update call but not actually applying it.
  ActorEngine.updateActor = async (a) => a;
  try {
    const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
    assert.equal(result.success, true, 'no error was thrown, so this is a "successful" restore per the old (buggy) contract');
    assert.equal(result.verification.rootMatched, false, 'root state must be genuinely compared, not assumed');
    assert.equal(result.verification.systemMatched, false);
    assert.equal(result.exact, false, 'a root update that silently failed to apply must never report exact: true');
  } finally {
    ActorEngine.updateActor = original;
  }
}

// 37. Ownership/flags/prototypeToken drift is independently detected —
// each *Matched field reflects an actual comparison, not a shared boolean.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ ownership: { default: 0, userA: 3 }, prototypeToken: { name: 'Original' } });
  const snapshot = snapshotOf(actor);
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const original = ActorEngine.updateActor;
  // Root patch is computed and "applied," but the fake silently drops
  // ownership/prototypeToken writes specifically.
  ActorEngine.updateActor = async (a, data) => {
    for (const [path, value] of Object.entries(data)) {
      if (path.startsWith('ownership') || path.startsWith('prototypeToken')) continue;
      const parts = path.split('.');
      let node = a;
      for (let i = 0; i < parts.length - 1; i++) node = node[parts[i]] ??= {};
      node[parts[parts.length - 1]] = value;
    }
    return a;
  };
  actor.ownership.userA = 1;
  actor.prototypeToken.name = 'Drifted';
  try {
    const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
    assert.equal(result.verification.ownershipMatched, false);
    assert.equal(result.verification.prototypeTokenMatched, false);
    assert.equal(result.verification.nameMatched, true, 'fields that DID apply correctly must independently report matched');
    assert.equal(result.exact, false);
  } finally {
    ActorEngine.updateActor = original;
  }
}

// 38. An Item update that "succeeds" (no throw) but does not actually
// change the Item's content is detected via CONTENT comparison, not just
// id-set presence.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1', name: 'Blaster', system: { damage: '3d8' } }] });
  const snapshot = snapshotOf(actor);
  actor.items[0].system.damage = '1d4';
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const original = ActorEngine.updateEmbeddedDocuments;
  ActorEngine.updateEmbeddedDocuments = async (a, embeddedName, updates) => updates; // no-op: id stays, content does not change
  try {
    const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
    assert.equal(result.success, true);
    assert.equal(actor.items[0].system.damage, '1d4', 'the fake genuinely left the content unchanged');
    assert.deepEqual(result.verification.itemContentMismatches, ['item-1']);
    assert.equal(result.verification.itemsMatched, false, 'id presence alone must not be enough to report items matched');
    assert.equal(result.exact, false);
  } finally {
    ActorEngine.updateEmbeddedDocuments = original;
  }
}

// 39. An Active Effect content mismatch is detected the same way.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ effects: [{ _id: 'effect-1', id: 'effect-1', label: 'Buff', changes: [{ value: 1 }] }] });
  const snapshot = snapshotOf(actor);
  actor.effects[0].changes = [{ value: 99 }];
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const original = ActorEngine.updateEmbeddedDocuments;
  ActorEngine.updateEmbeddedDocuments = async (a, embeddedName, updates) => updates;
  try {
    const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
    assert.deepEqual(result.verification.effectContentMismatches, ['effect-1']);
    assert.equal(result.verification.effectsMatched, false);
    assert.equal(result.exact, false);
  } finally {
    ActorEngine.updateEmbeddedDocuments = original;
  }
}

// 40. A '_stats'-only difference (Foundry-managed bookkeeping) is
// deliberately excluded from content comparison and does not, by itself,
// downgrade exactness.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1', name: 'Blaster', _stats: { modifiedTime: 1 } }] });
  const snapshot = snapshotOf(actor);
  actor.items[0]._stats = { modifiedTime: 999 };
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.verification.itemContentMismatches.length, 0);
  assert.equal(result.verification.itemsMatched, true);
}

// 41. scope: 'system-and-flags' never touches Items or Active Effects,
// even though the snapshot's own item/effect arrays differ from the
// actor's current ones — verified both by absence of mutation AND by
// the ActorEngine call log never invoking an Item/Effect mutation method.
{
  const SnapshotService = await freshService();
  const actor = actorLike({
    items: [{ _id: 'item-1', id: 'item-1', name: 'Live Item' }],
    effects: [{ _id: 'effect-1', id: 'effect-1', label: 'Live Effect' }]
  });
  const snapshot = snapshotOf(actor, { scope: 'system-and-flags', items: [], effects: [] });
  actor.system.hp.value = 999;
  const { fakeActorEngineCallLog } = await import('./helpers/foundry-shim/fakes/actor-engine.fake.mjs');
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(actor.system.hp.value, 10, 'system IS in scope and must still be restored');
  assert.equal(actor.items.length, 1, 'Items must be completely untouched by a system-and-flags scope');
  assert.equal(actor.effects.length, 1, 'Active Effects must be completely untouched by a system-and-flags scope');
  const embeddedCalls = fakeActorEngineCallLog.filter(c => c.method !== 'updateActor');
  assert.equal(embeddedCalls.length, 0, 'no embedded-document mutation call may be issued at all for this scope');
  assert.equal(result.verification.itemsMatched, true, 'items are outside this scope, so they trivially "match" (never checked, never touched)');
}

// 42. scope: 'embedded-items' never touches root fields, flags, or
// Active Effects.
{
  const SnapshotService = await freshService();
  const actor = actorLike({
    flags: { 'foundryvtt-swse': { live: true } },
    effects: [{ _id: 'effect-1', id: 'effect-1', label: 'Live Effect' }]
  });
  const snapshot = snapshotOf(actor, { scope: 'embedded-items', flags: { 'foundryvtt-swse': { snapshotted: true } }, effects: [] });
  actor.name = 'Renamed Live';
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(actor.name, 'Renamed Live', 'root fields are outside this scope and must never be touched');
  assert.equal(actor.flags['foundryvtt-swse'].live, true, 'flags are outside this scope and must never be touched');
  assert.equal(actor.effects.length, 1, 'Active Effects are outside this scope and must never be touched');
}

// 43. An unsupported/forged scope value is rejected outright, before any
// mutation, rather than silently falling through to full-actor behavior.
{
  const SnapshotService = await freshService();
  const actor = actorLike();
  const snapshot = snapshotOf(actor, { scope: 'not-a-real-scope' });
  actor.system.hp.value = 999;
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, false);
  assert.equal(result.code, 'SNAPSHOT_SCOPE_UNSUPPORTED');
  assert.equal(actor.system.hp.value, 999, 'no mutation may occur once the scope is rejected');
}

// 44. A snapshot captured for a DIFFERENT Actor is rejected before any
// mutation, never silently applied to this one.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ id: 'actor-1' });
  const snapshot = snapshotOf(actor, { actorId: 'actor-999' });
  actor.system.hp.value = 999;
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, false);
  assert.equal(result.code, 'SNAPSHOT_ACTOR_MISMATCH');
  assert.equal(actor.system.hp.value, 999, 'no mutation may occur once Actor identity is rejected');
}

// 45. A matching actorId is accepted (identity check is not overbroad).
{
  const SnapshotService = await freshService();
  const actor = actorLike({ id: 'actor-1' });
  const snapshot = snapshotOf(actor, { actorId: 'actor-1' });
  actor.system.hp.value = 999;
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(actor.system.hp.value, 10);
}

// 46. An unsupported schemaVersion is rejected outright.
{
  const SnapshotService = await freshService();
  const actor = actorLike();
  const snapshot = snapshotOf(actor, { schemaVersion: 999 });
  actor.system.hp.value = 999;
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, false);
  assert.equal(result.code, 'SNAPSHOT_SCHEMA_UNSUPPORTED');
  assert.equal(actor.system.hp.value, 999, 'no mutation may occur once schema is rejected');
}

// 47. options.requireExact fails an inexact restore CLOSED — running the
// same bounded compensation pass a thrown error gets — instead of
// returning a soft {success: true, exact: false}.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1', name: 'Original' }] });
  const snapshot = snapshotOf(actor);
  snapshot.items[0]._forceIdConflict = true;
  actor.items = [];
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot, { requireExact: true });
  assert.equal(result.success, false, 'requireExact must convert an inexact-but-otherwise-successful outcome into a failure');
  assert.equal(result.exact, false);
  assert.equal(result.code, 'SNAPSHOT_IDENTITY_MISMATCH');
  assert.equal(result.compensationAttempted, true, 'the fail-closed path must run the SAME compensation logic a thrown mutation error gets');
}

// 48. Without requireExact, the exact same inexact scenario still reports
// a soft success (existing, non-rollback-purpose callers are unaffected).
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1', name: 'Original' }] });
  const snapshot = snapshotOf(actor);
  snapshot.items[0]._forceIdConflict = true;
  actor.items = [];
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(result.exact, false);
  assert.equal(result.usable, false);
  assert.equal(result.requiresManualReview, true);
}

// 49. Compensation itself must be exact to be reported as succeeded — a
// compensation restore that "succeeds" (no throw) but is itself
// identity-inexact (e.g. it can't reacquire the exact original Item id
// either) is reported honestly as compensationSucceeded: false, never as
// a clean recovery.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1', name: 'Original' }] });
  // Forward restore: snapshot has no items (deletes item-1), then fails on effects.
  const snapshot = snapshotOf(actor, { items: [], effects: [{ _id: 'effect-1', id: 'effect-1' }] });
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const originalCreate = ActorEngine.createEmbeddedDocuments;
  ActorEngine.createEmbeddedDocuments = async (a, embeddedName, data, options) => {
    if (embeddedName === 'ActiveEffect') throw new Error('simulated late failure to trigger compensation');
    // Compensation will try to recreate 'item-1' with keepId — force Foundry to refuse it.
    return originalCreate(a, embeddedName, data.map(d => ({ ...d, _forceIdConflict: true })), options);
  };
  try {
    const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
    assert.equal(result.success, false);
    assert.equal(result.compensationAttempted, true);
    assert.equal(result.compensationSucceeded, false, 'compensation "succeeded" at the data level but was not identity-exact, so it must not be reported as a clean recovery');
    assert.equal(result.compensationExact, false);
  } finally {
    ActorEngine.createEmbeddedDocuments = originalCreate;
  }
}

// --- ROUND-3 CORRECTION tests (second exact-head audit findings) ---
// The `requireExact` fail-closed path used to exempt legacy snapshots
// (`&& !isLegacy`), and schema-v2 identity enforcement only rejected a
// MISMATCHED actorId, never a MISSING one — a malformed schema-v2
// snapshot with no actorId at all silently bypassed identity checking
// entirely. These tests prove both gaps are closed.

// 50. A legacy snapshot with requireExact: false still returns an
// explicitly inexact, manual-review result — unchanged from before,
// confirmed here alongside the requireExact: true case below so the two
// policies are directly contrasted.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ flags: { 'foundryvtt-swse': { livePreserved: true } } });
  const legacySnapshot = { system: JSON.parse(JSON.stringify(actor.system)), name: actor.name, img: actor.img, items: [], effects: [] };
  actor.system.hp.value = 999;
  const result = await SnapshotService.restoreFromSnapshot(actor, legacySnapshot);
  assert.equal(result.success, true);
  assert.equal(result.exact, false);
  assert.equal(result.usable, false, 'a legacy restore must never be reported usable');
  assert.equal(result.requiresManualReview, true);
}

// 51. A legacy snapshot with requireExact: true now fails CLOSED — the
// prior `&& !isLegacy` exemption let this slip through as
// {success: true, exact: false}, which several high-risk rollback
// callers (checking only `.success` on the assumption requireExact
// guarantees exactness) would have silently accepted as a completed
// rollback.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1', name: 'Original' }] });
  const legacySnapshot = { system: JSON.parse(JSON.stringify(actor.system)), name: actor.name, img: actor.img, items: [{ _id: 'item-1', id: 'item-1', name: 'Original' }], effects: [] };
  actor.items[0].name = 'Changed';
  const result = await SnapshotService.restoreFromSnapshot(actor, legacySnapshot, { requireExact: true });
  assert.equal(result.success, false, 'requireExact: true must fail closed for a legacy snapshot, not return a soft success');
  assert.equal(result.exact, false);
  assert.equal(result.code, 'SNAPSHOT_LEGACY_INEXACT');
  assert.equal(result.compensationAttempted, true, 'mutation began (the legacy restore itself mutated the actor), so bounded compensation must run');
}

// 52. requireExact: true also fails closed for a non-legacy, otherwise
// mundane inexact result — re-confirms the `!isLegacy` exemption is
// fully gone, not merely bypassed for the legacy case specifically.
{
  const SnapshotService = await freshService();
  const actor = actorLike({ items: [{ _id: 'item-1', id: 'item-1', name: 'Original' }] });
  const snapshot = snapshotOf(actor);
  snapshot.items[0]._forceIdConflict = true;
  actor.items = [];
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot, { requireExact: true });
  assert.equal(result.success, false);
  assert.equal(result.code, 'SNAPSHOT_IDENTITY_MISMATCH');
}

// 53. A schema-v2 snapshot MISSING actorId entirely is rejected before
// any mutation — the prior check only rejected a MISMATCHED actorId,
// silently accepting a schema-v2 snapshot that omitted actorId
// altogether (bypassing identity enforcement for a forged/malformed
// snapshot rather than falling back to the (also identity-blind, but at
// least explicitly documented) legacy path).
{
  const SnapshotService = await freshService();
  const actor = actorLike({ id: 'actor-1' });
  const snapshot = snapshotOf(actor);
  delete snapshot.actorId;
  actor.system.hp.value = 999;
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, false);
  assert.equal(result.code, 'SNAPSHOT_ACTOR_MISMATCH');
  assert.equal(actor.system.hp.value, 999, 'no mutation may occur for a malformed schema-v2 snapshot missing actorId');
}

// 54. A schema-v2 snapshot with a correct, present actorId is still
// accepted normally (re-confirms the new missing-actorId check is not
// overbroad).
{
  const SnapshotService = await freshService();
  const actor = actorLike({ id: 'actor-1' });
  const snapshot = snapshotOf(actor);
  actor.system.hp.value = 999;
  const result = await SnapshotService.restoreFromSnapshot(actor, snapshot);
  assert.equal(result.success, true);
  assert.equal(actor.system.hp.value, 10);
}

// 55. A legacy snapshot (no schemaVersion at all) is still permitted to
// omit actorId — the new requirement applies ONLY to schema-v2
// snapshots, never to legacy ones (which have their own, separate,
// always-inexact policy).
{
  const SnapshotService = await freshService();
  const actor = actorLike({ id: 'actor-1' });
  const legacySnapshot = { system: JSON.parse(JSON.stringify(actor.system)), name: actor.name, img: actor.img, items: [], effects: [] };
  actor.system.hp.value = 999;
  const result = await SnapshotService.restoreFromSnapshot(actor, legacySnapshot);
  assert.equal(result.success, true, 'a legacy snapshot missing actorId must still restore normally, not be rejected as malformed schema-v2');
  assert.equal(actor.system.hp.value, 10);
  assert.equal(result.exact, false);
}

resetFoundryShimGlobals();
console.log('SnapshotService exact restoration (P1-7) production-path tests passed.');
