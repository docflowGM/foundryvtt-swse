// Amendment A3 (P5C-RATCHET-AMEND-15; owner-approved design 2026-12-15): the proficiency.armor contract. The contract is parsed from the live readers
// (UnlockAdapter.processGrant/handleProficiency -> _unlockGrants.proficiencies.armor -> collectActorArmorProficiencies; armorProficiencyRank ladder).
// It must accept the three shipped abilityMeta.grants declarations and reject every shape those readers would ignore. It certifies the category grant
// ONLY; special equipment bonuses other than the Fortitude equipment bonus, the legacy proficiencyGrants carrier and the feat-name path stay open.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import * as V from '../tools/phase-5c-ratchet/feat-contract-validator.mjs';

globalThis.window = globalThis.window || {};
registerFoundryPathLoader(); installFoundryShimGlobals();
const C = await V.loadContracts();
const pack = V.loadPack();
const has = (problems, re) => assert.ok(problems.some((p) => re.test(p)), `expected ${re} in ${JSON.stringify(problems)}`);
const grant = (n) => pack.find((r) => r.name === n).system.abilityMeta.grants.find((g) => g.proficiencyType === 'armor');

const contract = C.proficiencyContracts['proficiency.armor'];
assert.equal(contract.carrier, 'grants');
assert.deepEqual([...contract.categories].sort(), ['heavy', 'light', 'medium'], 'categories parsed from the armorProficiencyRank ladder');
assert.deepEqual([...contract.fields].sort(), ['category', 'proficiencies', 'proficiencyType'], 'field read-set parsed from processGrant/handleProficiency');
assert.deepEqual(Object.keys(C.proficiencyContracts), ['proficiency.armor']);

for (const [feat, want] of [['Armor Proficiency (Light)', ['light']], ['Armor Proficiency (Medium)', ['light', 'medium']], ['Armor Proficiency (Heavy)', ['light', 'medium', 'heavy']]]) {
  const g = grant(feat);
  assert.deepEqual(g.proficiencies, want, `${feat} declares its coverage ladder`);
  assert.deepEqual(V.validateDeclaration(C, 'proficiency.armor', g), [], `${feat} conforms`);
}
const g = grant('Armor Proficiency (Light)');
has(V.validateDeclaration(C, 'proficiency.armor', { ...g, proficiencyType: 'weapon' }), /proficiencyType/);
has(V.validateDeclaration(C, 'proficiency.armor', { ...g, proficiencies: ['ultra'] }), /not an armor category/);
has(V.validateDeclaration(C, 'proficiency.armor', { ...g, proficiencies: [] }), /at least one/);
has(V.validateDeclaration(C, 'proficiency.armor', { ...g, category: 'SKILL_TRAINING' }), /grant category/);
has(V.validateDeclaration(C, 'proficiency.armor', { ...g, armorCategory: 'light' }), /unsupported executable field/);
has(V.validateDeclaration(C, 'proficiency.nope', g), /unknown proficiency contract/);

// Registry level: three entries certified, routed through the contract and its carrier, scope limited to the grant.
const registry = JSON.parse(fs.readFileSync(V.REGISTRY_PATH, 'utf8'));
const entries = registry.entries.filter((x) => x.contract === 'proficiency.armor');
assert.deepEqual(entries.map((x) => x.feat).sort(), ['Armor Proficiency (Heavy)', 'Armor Proficiency (Light)', 'Armor Proficiency (Medium)']);
for (const e of entries) {
  assert.equal(e.carrier, 'grants'); assert.equal(e.evidenceLevel, 'OFFLINE_TESTED');
  assert.match(e.scope, /NOT certified: any special equipment bonus other than the Fortitude equipment bonus/, 'no unverified equipment bonus is certified');
}
const wrong = { entries: [{ ...entries[0], carrier: 'proficiencyGrants' }] };
assert.ok(V.checkRegistry(C, wrong, pack, V.loadCanonicalIds()).some((f) => /expected exactly one generated declaration|reads abilityMeta\.grants/.test(f)), 'wrong carrier rejected');
const wrongContract = { entries: [{ ...entries[0], contract: 'skill.checkBonus', consumer: 'proficiency.armor' }] };
assert.ok(V.checkRegistry(C, wrongContract, pack, V.loadCanonicalIds()).length > 0, 'wrong contract rejected');
assert.deepEqual(V.checkRegistry(C, registry, pack, V.loadCanonicalIds()), [], 'the whole registry conforms');
console.log('feat-validator-amendment-a3-contracts OK');
