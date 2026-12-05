// Phase 5C-M1C — Weapon Focus (Core Rulebook p.89; certified shape in data/canonical/feats.json): choose an exotic weapon or weapon group
// and gain +1 on attacks with it; repeatable for different selections; effects do not stack on the same selection.
// Executed through the REAL resolveAttackBonus WITH the production feat middleware. Single applicator: the typed selected-choice modifier
// (CombatOptionResolver.collectModifierRollBonuses); ScopedCombatFeatResolver's name-keyed branch only serves legacy items without it.
// Same-selection non-stacking is enforced at ACQUISITION (FeatChoiceResolver.isDuplicateChoice rejects a second instance with the same
// choice); the calculation itself would add a forced duplicate (pinned below, documented in the registry scope).
import assert from 'node:assert/strict';
import * as P from './helpers/feat-v2-probes.mjs';
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
(await import('/systems/foundryvtt-swse/scripts/engine/feats/core-attack-option-runtime-patches.js')).registerCoreAttackOptionRuntimePatches();
(await import('/systems/foundryvtt-swse/scripts/engine/feats/combat-feat-damage-runtime-patches.js')).registerCombatFeatDamageRuntimePatches();

let seq = 0;
const wf = (choice) => { const f = P.packFeat('Weapon Focus'); if (choice !== undefined) f.system.selectedChoice = choice; f.id = `wf${seq++}`; return f; };
const atk = (feats, w, ctx = {}) => { const r = P.math.resolveAttackBonus(P.makeActor({ feats }), w, null, ctx); return Number(r?.total ?? r); };
const pistol = P.ranged({ weaponGroup: 'Pistols' });
const rifle = P.ranged({ weaponGroup: 'Rifles', proficiency: 'rifles', damage: '3d8', name: 'Blaster Rifle' });
const base = atk([], pistol);
assert.equal(atk([wf('Pistols')], pistol), base + 1, '+1 with the chosen group');
assert.equal(atk([wf('Pistols')], rifle), atk([], rifle), 'nothing with another group');
assert.equal(atk([wf()], pistol), base, 'nothing without a selection');
assert.equal(atk([wf('Pistols'), wf('Rifles')], pistol), base + 1, 'repeatable for different selections: each applies only to its own group');
assert.equal(atk([wf('Pistols'), wf('Rifles')], rifle), atk([], rifle) + 1);
// Single applicator: the name-keyed fallback is silent for the data-driven record, and still serves a legacy copy.
const { ScopedCombatFeatResolver } = await import('/systems/foundryvtt-swse/scripts/engine/feat/scoped-combat-feat-resolver.js');
assert.equal(ScopedCombatFeatResolver.getBonus(P.makeActor({ feats: [wf('Pistols')] }), pistol, 'attack', {}), 0, 'scoped fallback silent for the shipped record');
const legacy = wf('Pistols'); delete legacy.system.abilityMeta;
assert.equal(atk([legacy], pistol), base + 1, 'legacy copy without abilityMeta: fallback +1, once');

// Same-selection non-stacking: enforced at acquisition.
const { FeatChoiceResolver } = await import('/systems/foundryvtt-swse/scripts/engine/progression/feats/feat-choice-resolver.js');
const held = wf('Pistols'); const actor = P.makeActor({ feats: [held] });
const candidate = { ...wf(), id: 'new', name: 'Weapon Focus' };
assert.equal(FeatChoiceResolver.getChoiceMeta(candidate)?.repeatable, true, 'shipped record is repeatable');
assert.equal(FeatChoiceResolver.isDuplicateChoice(actor, candidate, 'Pistols'), true, 'a second Weapon Focus (Pistols) is rejected');
assert.equal(FeatChoiceResolver.isDuplicateChoice(actor, candidate, 'Rifles'), false, 'a different selection is allowed');
// DEFECT (ECG-005, owner ruling 2026-12-05: must be +1): a FORCED duplicate (bypassing acquisition validation) is summed by the calculation.
// Pinned so the general-workstream fix is visible; the failure-first spec is tests/contract-gap-specs/ecg-005-weapon-focus-same-choice-non-stacking.spec.mjs.
assert.equal(atk([wf('Pistols'), wf('Pistols')], pistol), base + 2, 'forced same-selection duplicate stacks in calculation (acquisition prevents it)');
console.log('M1C Weapon Focus OK');
