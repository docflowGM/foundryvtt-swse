// ECG-014 failure-first SPECIFICATION (general architectural workstream; not a rolling-suite file until the contract lands).
// Gap (routing): feat on-hit effects (ATTACK_OPTION / HIT_RIDER `targetEffectsOnHit`, collected by CombatOptionResolver) reach only
// CombatTargetEffectAdapter, which executes condition-track shifts and turns every other type into an "unsupported target effect ...
// Resolve manually" chat note. The canonical special-mechanics families that already EXECUTE (status-effect -> outcome-effects ->
// ActorEngine.createActiveEffects with EffectIntent turn-owned expiry; threshold-adjustment -> damage options thresholdAdjustment ->
// ThresholdEngine.evaluateThreshold; grab-grapple -> grapple state machine) are fed only from the WEAPON
// (attacks.js: prepareCanonicalSpecialMechanics(weapon, ...)). Feats cannot reach them. Protected files: attacks.js,
// combat-target-effect-adapter.js, combat-option-resolver.js.
// This spec covers only ECG-014 part A (an execution surface already exists). Parts B-E need new vocabulary or new subsystems and have no
// spec until the general workstream defines them (docs/audits/phase-5c-engine-contract-gaps.md, ECG-014).
// Printed rules used (paraphrased, Phase 4-B research): Staggering Attack (Galaxy at War p.26): with a -2 attack penalty, a damaging melee
// attack gives the target -2 on skill checks until the end of your next turn. Teräs Käsi Training (Galaxy at War p.28): once per round on a
// successful unarmed attack, the target's Damage Threshold is reduced by 5 for determining that attack's effect.
// Field names below are the ones the existing surfaces already use; the general workstream owns the final routing shape.
// Expected today: FAILS at "Staggering Attack skill penalty is executable, not a manual note".
// Guard: tests/feat-ecg014-spec-is-failure-first.test.mjs.
import assert from 'node:assert/strict';
import * as P from '../helpers/feat-v2-probes.mjs';
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
const { CombatTargetEffectAdapter } = await import('../../scripts/engine/combat/combat-target-effect-adapter.js');

const target = { id: 't', name: 'Target', system: { conditionTrack: { current: 0 } } };

// Staggering Attack (-2): attack half already executes through the resolver.
const sa = P.makeActor({ feats: [P.packFeat('Staggering Attack')] });
const saMods = P.CombatOptionResolver.collectAttackModifiers(sa, P.melee(), { combatOptions: { staggeringAttackMinor: 1 }, attackOptions: { staggeringAttackMinor: 1 } });
assert.equal(saMods.attackBonus, -2, 'fixture: Staggering Attack (-2) attack penalty executes today');
assert.equal(saMods.targetEffectsOnHit.length, 1, 'fixture: one on-hit effect collected');
const saPlan = CombatTargetEffectAdapter.buildPlans({ targetActor: target, attackResult: { isHit: true, targetEffectsOnHit: saMods.targetEffectsOnHit } });
assert.equal(saPlan.manualNotes.length, 0, 'Staggering Attack skill penalty is executable, not a manual note');
assert.equal(saPlan.plans.length, 1, 'Staggering Attack skill penalty produces one target-state plan');

// Teräs Käsi Training: DT -5 for this attack only.
const unarmed = { ...P.melee({ unarmed: true, proficiency: 'unarmed', damage: '1d4' }), id: 'unarmed', name: 'Unarmed' };
const tk = P.makeActor({ feats: [P.packFeat('Teräs Käsi Training')] });
const tkMods = P.CombatOptionResolver.collectAttackModifiers(tk, unarmed, {});
assert.equal(tkMods.thresholdAdjustment, -5, 'Teräs Käsi Training reaches the per-attack threshold adjustment (-5)');
console.log('ECG-014 spec OK');
