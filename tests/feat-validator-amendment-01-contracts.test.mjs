// Amendment 01 CONTRACTS (A1 skill.forcePointDie, A2 defense.betterAbility; owner-authorized 2026-12-10). The new validator contracts must accept the
// shipped declarations and reject every shape the real readers would ignore, so valid JSON alone never certifies a feat.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import * as V from '../tools/phase-5c-ratchet/feat-contract-validator.mjs';

globalThis.window = globalThis.window || {};
registerFoundryPathLoader(); installFoundryShimGlobals();
const C = await V.loadContracts();
const pack = V.loadPack();
const meta = (n) => pack.find((r) => r.name === n).system.abilityMeta;
const has = (problems, re) => assert.ok(problems.some((p) => re.test(p)), `expected ${re} in ${JSON.stringify(problems)}`);

// Contracts are parsed from the live readers.
assert.ok(C.skillContracts['skill.forcePointDie'].fields.includes('dieUpgradeSteps') && C.skillContracts['skill.forcePointDie'].fields.includes('skillKeys'));
assert.deepEqual(C.defenseContracts['defense.betterAbility'].fields, ['abilities', 'defense', 'type'], 'field set parsed from DefenseCalculator._getDefenseSourceProfile');

// A1: the four shipped declarations conform; each shape the reader would ignore is rejected.
for (const [feat, skill] of [['Sharp Senses', 'perception'], ['Master Tracker', 'survival'], ['Nature Specialist', 'knowledgeLifeSciences'], ['Imperceptible Liar', 'deception']]) {
  const rule = meta(feat).rules.find((r) => r.type === 'SKILL_FORCE_POINT_DIE_UPGRADE');
  assert.deepEqual(V.validateDeclaration(C, 'skill.forcePointDie', rule), [], `${feat} conforms`);
  assert.deepEqual(rule.skillKeys, [skill]);
  const bad = { ...rule };
  delete bad.skillKeys; has(V.validateDeclaration(C, 'skill.forcePointDie', bad), /skillKeys must name the skill/);
  has(V.validateDeclaration(C, 'skill.forcePointDie', { ...rule, dieUpgradeSteps: 0 }), /dieUpgradeSteps must be a finite positive number/);
  has(V.validateDeclaration(C, 'skill.forcePointDie', { ...rule, bonus: 2 }), /unsupported executable field "bonus"/);
  has(V.validateDeclaration(C, 'skill.forcePointDie', { ...rule, type: 'SKILL_BONUS' }), /is not SKILL_FORCE_POINT_DIE_UPGRADE/);
}

// A2: the three shipped declarations conform; wrong shapes are rejected.
for (const feat of ['Force of Personality', 'Predictive Defense', 'Resilient Strength']) {
  const rule = meta(feat).defenseAbilityRules[0];
  assert.deepEqual(V.validateDeclaration(C, 'defense.betterAbility', rule), [], `${feat} conforms`);
  has(V.validateDeclaration(C, 'defense.betterAbility', { ...rule, abilities: [rule.abilities[0]] }), /at least two ability keys/);
  has(V.validateDeclaration(C, 'defense.betterAbility', { ...rule, abilities: [rule.abilities[0], 'luck'] }), /at least two ability keys/);
  has(V.validateDeclaration(C, 'defense.betterAbility', { ...rule, defense: 'damageThreshold' }), /is not one DefenseCalculator resolves/);
  has(V.validateDeclaration(C, 'defense.betterAbility', { ...rule, value: 2 }), /unsupported executable field "value"/);
  has(V.validateDeclaration(C, 'defense.betterAbility', { ...rule, type: 'USE_ABILITY' }), /is not USE_BETTER_ABILITY/);
}

console.log('feat-validator-amendment-01-contracts OK');
