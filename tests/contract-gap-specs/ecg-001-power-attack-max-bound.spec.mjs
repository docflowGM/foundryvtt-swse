// ECG-001 failure-first SPECIFICATION (handed to the general architectural workstream; deliberately NOT a *.test.mjs file
// at tests/ top level, so the rolling runner does not execute it until the protected change lands).
//
// Owner ruling 2026-12-04: ECG-001 APPROVED. Power Attack's printed cap is the character's base attack bonus (approved ruling;
// Core Rulebook). CombatOptionResolver gets the smallest targeted extension: an explicit, validated attack-option field
// `maxBound: "baseAttackBonus"` that the consumer interprets directly. No NaN sentinels, undocumented fallbacks or arbitrary maximums.
//
// Expected state today (baseline 325c5ee8f): this spec FAILS at the first Power Attack assertion (5 offered at BAB 12).
// tests/feat-ecg001-spec-is-failure-first.test.mjs pins that failure. When the general workstream lands the change, this spec must
// pass; then move it under tests/ as a *.test.mjs file, flip the guard test, and advance the ratchet baseline through the reviewed
// baseline-update path. Assertions marked [FEAT-SIDE] are the feat workstream's follow-up (Layer B + canonical record), not the
// protected change.
//
// Run: node tests/contract-gap-specs/ecg-001-power-attack-max-bound.spec.mjs
import assert from 'node:assert/strict';
import * as P from '../helpers/feat-v2-probes.mjs';

const { CombatOptionResolver } = P;
const sword = { id: 'S', name: 'Sword', type: 'weapon', system: { damage: '2d8', weaponType: 'melee', range: 'melee', weaponCategory: 'melee' } };
const rifle = { id: 'R', name: 'Rifle', type: 'weapon', system: { damage: '3d8', weaponType: 'ranged', range: 'rifle', weaponCategory: 'ranged' } };
const option = (featName, optionId, bab, { mutate = null, weapon = sword, context = {} } = {}) => {
  const feat = P.packFeat(featName);
  if (mutate) mutate(feat.system.abilityMeta.rules.find((r) => (r.option ?? r.id) === optionId));
  const actor = P.makeActor({ bab, feats: [feat] }); actor.system.baseAttackBonus = bab; actor.system.level = Math.max(1, bab);
  return CombatOptionResolver.getAvailableAttackOptions(actor, weapon, context).find((o) => o.id === optionId);
};
const declareBound = (r) => { delete r.max; delete r.maximum; r.maxBound = 'baseAttackBonus'; };

// 1. Power Attack declared with maxBound (the canonical record after the feat-side follow-up): bounded by BAB, no implicit 5.
for (const bab of [12, 20, 6, 5, 3, 1]) assert.equal(option('Power Attack', 'powerAttack', bab, { mutate: declareBound }).max, bab, `Power Attack maxBound: BAB ${bab} => ${bab}`);
const zero = option('Power Attack', 'powerAttack', 0, { mutate: declareBound });
assert.equal(zero.max, 0); assert.equal(zero.disabled, true, 'BAB 0 => disabled');
// value clamping follows the new max
assert.equal(option('Power Attack', 'powerAttack', 12, { mutate: declareBound, context: { combatOptions: { powerAttack: 9 } } }).value, 9, 'selection 9 kept at BAB 12');
assert.equal(option('Power Attack', 'powerAttack', 4, { mutate: declareBound, context: { combatOptions: { powerAttack: 9 } } }).value, 4, 'selection clamped to BAB');

// 2. Defaults: a Power Attack copy that declares no maximum (statblock/import) follows the same approved bound.
assert.equal(option('Power Attack', 'powerAttack', 12, { mutate: (r) => { delete r.max; delete r.maximum; } }).max, 12, 'DEFAULT_ATTACK_OPTIONS.powerAttack is BAB-bounded (maxBound), not 5');

// 3. Unknown bound values never widen the slider (validated contract; unknown => existing max/default applies).
assert.equal(option('Power Attack', 'powerAttack', 12, { mutate: (r) => { r.maxBound = 'strength'; } }).max, 5, 'unknown maxBound ignored: declared max 5 still applies');

// 4. Unaffected sliders (NO rules change; these pin current behavior, not a ruling).
//    Melee Defense: declared max 5 and default max 5 stay as they are.
assert.equal(option('Melee Defense', 'meleeDefense', 12).max, 5, 'Melee Defense unchanged (5 at BAB 12)');
assert.equal(option('Melee Defense', 'meleeDefense', 3).max, 3, 'Melee Defense unchanged (BAB-clamped below 5)');
assert.equal(option('Melee Defense', 'meleeDefense', 12, { mutate: (r) => { delete r.max; delete r.maximum; } }).max, 5, 'Melee Defense default unchanged (5)');
//    Power Blast: shipped max 99 (pre-existing declaration; out of ECG-001 scope) keeps its current behavior.
assert.equal(option('Power Blast', 'powerBlast', 12, { weapon: rifle }).max, 12, 'Power Blast unchanged');
assert.equal(option('Power Blast', 'powerBlast', 3, { weapon: rifle }).max, 3, 'Power Blast unchanged');

// 5. [FEAT-SIDE] Layer B reads maxBound from the resolver and validates its value.
const V = await import('../../tools/phase-5c-ratchet/feat-contract-validator.mjs');
const C = await V.loadContracts();
assert.ok(C.attackOptionFields.includes('maxBound'), 'maxBound is in the resolver read-set');
const rule = P.packFeat('Power Attack').system.abilityMeta.rules.find((r) => (r.option ?? r.id) === 'powerAttack');
const ok = { ...rule, maxBound: 'baseAttackBonus' }; delete ok.max;
assert.deepEqual(V.validateDeclaration(C, 'ATTACK_OPTION', ok), [], 'canonical Power Attack declaration conforms');
assert.ok(V.validateDeclaration(C, 'ATTACK_OPTION', { ...ok, maxBound: 'strength' }).length > 0, 'unknown maxBound rejected');
assert.ok(V.validateDeclaration(C, 'ATTACK_OPTION', { ...ok, max: 'BAB' }).length > 0, 'sentinel still rejected');

console.log('ECG-001 maxBound specification satisfied');
