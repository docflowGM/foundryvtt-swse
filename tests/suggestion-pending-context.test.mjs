// Shakedown 2026-12-22 (Yarek feat suggestions): the suggestion engine must read the PENDING build during chargen, and must not narrow
// a pool the feat step already validated with that build. Advisory only: legality stays with AbilityEngine / selection / finalization.
import assert from 'node:assert/strict';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.game = { ...(globalThis.game ?? {}), settings: { get: () => false }, user: { isGM: true }, actors: { get: () => null } };
for (const l of ['log', 'info', 'debug', 'warn']) console[l] = () => {};
const { BuildIntent } = await import('/systems/foundryvtt-swse/scripts/engine/suggestion/BuildIntent.js');
const { SnapshotBuilder } = await import('/systems/foundryvtt-swse/scripts/engine/suggestion/SnapshotBuilder.js');
const { CandidatePoolBuilder } = await import('/systems/foundryvtt-swse/scripts/engine/suggestion/CandidatePoolBuilder.js');
const { AbilityEngine } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/AbilityEngine.js');

const items = []; items.size = 0;
const bareActor = () => ({ id: 'yarek', type: 'character', name: 'Yarek', items: Object.assign([], { size: 0 }), flags: {}, _stats: { modifiedTime: 1 },
  getFlag: () => undefined,
  system: { attributes: { str: { total: 10 }, dex: { total: 10 }, con: { total: 10 }, int: { total: 10 }, wis: { total: 10 }, cha: { total: 10 } }, skills: {}, level: 0 } });
const pending = (vals, cls = { classId: 'scoundrel', name: 'Scoundrel' }) => ({ selectedClass: cls, abilityIncreases: { finalValues: vals } });

test('BuildIntent reads the pending class and pending final ability scores, not the bare actor', async () => {
  const actor = bareActor(); const before = JSON.stringify(actor.system);
  const st = await BuildIntent._buildActorState(actor, pending({ str: 8, dex: 14, con: 14, int: 8, wis: 9, cha: 18 }));
  assert.equal(st.highestAbility, 'cha'); assert.equal(st.highestScore, 18);
  assert.deepEqual(st.classes, { Scoundrel: 1 });
  const st2 = await BuildIntent._buildActorState(actor, pending({ str: 16, dex: 12, con: 12, int: 10, wis: 10, cha: 8 }, { classId: 'soldier', name: 'Soldier' }));
  assert.equal(st2.highestAbility, 'str'); assert.deepEqual(st2.classes, { Soldier: 1 }, 'changing the pending build changes the analysis');
  assert.equal(JSON.stringify(actor.system), before, 'the actor document is not modified');
  const noPending = await BuildIntent._buildActorState(actor, {});
  assert.deepEqual(noPending.classes, {}); assert.equal(noPending.highestScore, 10, 'without a pending build the actor is used as before');
});

test('suggestion cache snapshot changes when pending attributes or the pending class change', () => {
  const a = bareActor();
  const h = (p) => SnapshotBuilder.hashFromActor(a, 'feats', p);
  const base = h(pending({ dex: 14, cha: 18 }));
  assert.notEqual(h(pending({ dex: 16, cha: 16 })), base, 'abilityIncreases is part of the hash');
  assert.notEqual(h(pending({ dex: 14, cha: 18 }, { classId: 'soldier', name: 'Soldier' })), base, 'classId is part of the hash');
  assert.equal(h(pending({ dex: 14, cha: 18 })), base, 'deterministic');
});

test('a pre-validated feat pool is not narrowed by an actor-only legality recheck; otherwise behaviour is unchanged', async () => {
  const actor = bareActor();
  const cands = [{ _id: 'f1', id: 'f1', name: 'Skill Focus', type: 'feat', system: {} }, { _id: 'f2', id: 'f2', name: 'Dodge', type: 'feat', system: {} }];
  const orig = AbilityEngine.canAcquire;
  AbilityEngine.canAcquire = (_a, c) => c.name === 'Dodge';   // the bare actor "fails" Skill Focus (e.g. pending Dex not visible)
  try {
    const slot = { slotKind: 'feat', slotType: 'heroic' };
    const pre = await CandidatePoolBuilder.build(actor, slot, cands, { candidatesPreValidated: true, disableCandidatePoolCache: true });
    assert.deepEqual(pre.filteredCandidates.map((c) => c.name).sort(), ['Dodge', 'Skill Focus']);
    const chk = await CandidatePoolBuilder.build(actor, slot, cands, { disableCandidatePoolCache: true });
    assert.deepEqual(chk.filteredCandidates.map((c) => c.name), ['Dodge'], 'callers that do not pre-validate keep the recheck');
    assert.notEqual(CandidatePoolBuilder._buildCacheKey(actor, slot, cands, { candidatesPreValidated: true }), CandidatePoolBuilder._buildCacheKey(actor, slot, cands, {}), 'the two pools never share a cache entry');
  } finally { AbilityEngine.canAcquire = orig; }
});

test('an explicit talent slot gets the pending class, so chargen talent suggestions see the class trees', async () => {
  const { SuggestionEngineCoordinator } = await import('/systems/foundryvtt-swse/scripts/engine/suggestion/SuggestionEngineCoordinator.js');
  const { getAllowedTalentTrees } = await import('/systems/foundryvtt-swse/scripts/engine/progression/talents/tree-authority.js');
  const scoundrel = { classId: 'scoundrel', name: 'Scoundrel', system: { talent_trees: ['Fortune', 'Misfortune', 'Slicer', 'Spacer'] } };
  const pendingData = { selectedClass: scoundrel, activeSlotContext: { slotKind: 'talent', slotType: 'class', classId: 'scoundrel', activeSlotIndex: 0 } };
  const actor = bareActor();
  const slot = SuggestionEngineCoordinator._normalizeSlotContextForKind('talent', actor, pendingData, {});
  assert.equal(slot.isExplicit, true); assert.equal(slot.selectedClass, scoundrel);
  const before = getAllowedTalentTrees(actor, pendingData.activeSlotContext);
  const after = getAllowedTalentTrees(actor, slot);
  assert.equal(before.length, 0, 'without the pending class the bare chargen actor has no class trees (the shakedown symptom)');
  assert.ok(after.length > 0, `pending Scoundrel trees resolve: ${JSON.stringify(after)}`);
  // an explicit slot that already names its class is left as is
  const own = { slotKind: 'talent', slotType: 'class', selectedClass: { name: 'Soldier' } };
  assert.equal(SuggestionEngineCoordinator._normalizeSlotContextForKind('talent', actor, { ...pendingData, activeSlotContext: own }, {}).selectedClass.name, 'Soldier');
});
