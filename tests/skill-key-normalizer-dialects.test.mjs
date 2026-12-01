import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
// F-SKL-002: alias-table equivalence over the skill-key normalizers. The canonical key space is canonicalizeSkillKey (utils/skill-normalization.js).
// Normalizers that CLAIM the canonical space must agree with it on every alias; normalizers that deliberately emit another dialect are pinned so a
// change to either side is a visible, reviewed event rather than silent drift.
const { canonicalizeSkillKey: canon } = await import('/systems/foundryvtt-swse/scripts/utils/skill-normalization.js');
const { resolveCanonicalSkillKey } = await import('/systems/foundryvtt-swse/scripts/engine/progression/prerequisites/legacy-prereq-registry.js');
const { normalizeSkillKey: chargenKey } = await import('/systems/foundryvtt-swse/scripts/engine/progression/utils/chargen-property-accessor.js');
const { normalizeSkillName: comparisonName } = await import('/systems/foundryvtt-swse/scripts/engine/suggestion/shared-suggestion-utilities.js');
const ALIASES = [
  ['Acrobatics', 'acrobatics'], ['Use the Force', 'useTheForce'], ['use_the_force', 'useTheForce'], ['Use The Force', 'useTheForce'],
  ['Gather Information', 'gatherInformation'], ['gatherInformation', 'gatherInformation'], ['Treat Injury', 'treatInjury'],
  ['Knowledge (Galactic Lore)', 'knowledgeGalacticLore'], ['Knowledge (Life Sciences)', 'knowledgeLifeSciences'], [' acrobatics ', 'acrobatics'],
  ['Mechanics', 'mechanics'], ['Initiative', 'initiative'], ['Perception', 'perception']
];
for (const [input, expected] of ALIASES) {
  assert.equal(canon(input), expected, `canonicalizeSkillKey(${JSON.stringify(input)})`);
  assert.equal(resolveCanonicalSkillKey(input), expected, `prerequisite registry agrees with the canonical space for ${JSON.stringify(input)}`);
}
// Deliberate other dialects (pinned): the retired-chargen property accessor is snake_case (F-PRG-023 retires it); the suggestion comparison helper keeps
// spaces for case-insensitive display matching and must never be used as a lookup key.
assert.equal(chargenKey('Use the Force'), 'use_the_force');
assert.equal(comparisonName('Use the Force'), 'use the force');
assert.notEqual(comparisonName('Use the Force'), canon('Use the Force'), 'the comparison helper is NOT a canonical key');
console.log('skill-key-normalizer-dialects OK');
