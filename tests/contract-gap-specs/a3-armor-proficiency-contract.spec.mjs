// A3 failure-first SPECIFICATION (PROPOSED, awaiting Doc's amendment approval; governance files are protected and are NOT edited here).
// Wave 6A audit (docs/audits/wave6a-f03-f09-armor-defense-audit-2026-12-15.md, section F03-A3). Printed rule: Core Rulebook p.82, Armor Proficiency
// (Light/Medium/Heavy). Runtime behavior is already proven by tests/armor-proficiency-feats.test.mjs and tests/armor-proficiency-grants-carrier.test.mjs.
// This spec pins the CERTIFICATION half only: the feat-contract validator must expose a `proficiency.armor` contract whose field set is parsed from the
// live readers (UnlockAdapter.register -> _unlockGrants.proficiencies.armor -> collectActorArmorProficiencies), accept the three shipped `grants`
// declarations, and reject every shape those readers would ignore. Same method as AMEND-03 (skill.forcePointDie, defense.betterAbility).
// Expected today: FAILS at "proficiency.armor contract exists". Guard: tests/wave6a-specs-are-failure-first.test.mjs.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from '../helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../helpers/foundry-shim/globals.mjs';
import * as V from '../../tools/phase-5c-ratchet/feat-contract-validator.mjs';

globalThis.window = globalThis.window || {};
registerFoundryPathLoader(); installFoundryShimGlobals();
const C = await V.loadContracts();
const pack = V.loadPack();
const grant = (n) => pack.find((r) => r.name === n).system.abilityMeta.grants.find((g) => g.proficiencyType === 'armor');
const has = (problems, re) => assert.ok(problems.some((p) => re.test(p)), `expected ${re} in ${JSON.stringify(problems)}`);

const contract = C.proficiencyContracts?.['proficiency.armor'];
assert.ok(contract, 'proficiency.armor contract exists');
assert.equal(contract.carrier, 'grants');
assert.deepEqual([...contract.categories].sort(), ['heavy', 'light', 'medium'], 'categories come from the armor coverage ladder (armorProficiencyRank)');

for (const [feat, cat] of [['Armor Proficiency (Light)', 'light'], ['Armor Proficiency (Medium)', 'medium'], ['Armor Proficiency (Heavy)', 'heavy']]) {
  const g = grant(feat);
  assert.deepEqual(g.proficiencies, [cat]);
  assert.deepEqual(V.validateDeclaration(C, 'proficiency.armor', g), [], `${feat} conforms`);
}
const g = grant('Armor Proficiency (Light)');
has(V.validateDeclaration(C, 'proficiency.armor', { ...g, proficiencyType: 'weapon' }), /proficiencyType/);
has(V.validateDeclaration(C, 'proficiency.armor', { ...g, proficiencies: ['ultra'] }), /not an armor category/);
has(V.validateDeclaration(C, 'proficiency.armor', { ...g, proficiencies: [] }), /at least one/);
has(V.validateDeclaration(C, 'proficiency.armor', { ...g, category: 'SKILL_TRAINING' }), /category/);
has(V.validateDeclaration(C, 'proficiency.armor', { ...g, armorCategory: 'light' }), /unsupported executable field/);
console.log('A3 armor proficiency contract specification satisfied');
