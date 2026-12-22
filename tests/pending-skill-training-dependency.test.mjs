// Skill Training chosen earlier in a level-up trains its skill (and only trains it) for later choices, validation and finalization.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals();
const S = '/systems/foundryvtt-swse/scripts/';
const { ProgressionFinalizer: F } = await import(`${S}apps/progression-framework/shell/progression-finalizer.js`);
const { FeatChoiceResolver: R } = await import(`${S}engine/progression/feats/feat-choice-resolver.js`);
const { chosenSkillsForFeat } = await import(`${S}engine/progression/feats/feat-shape.js`);
const { validateFinalProgressionPrerequisites: validate } = await import(`${S}engine/progression/validation/finalization-prerequisite-validator.js`);

const training = { id: 't', name: 'Skill Training', system: { selectedChoice: { id: 'useTheForce', value: 'useTheForce' } } };
const focus = { id: 'f', name: 'Skill Focus', system: { selectedChoice: { id: 'useTheForce', value: 'useTheForce' } } };

assert.deepEqual(chosenSkillsForFeat([training, focus, { name: 'Skill Training', system: {} }], 'skill training'), ['useTheForce']);
assert.deepEqual(F._extractSkillFocusKeysFromSelections({ feats: [training] }), [], 'Skill Training grants no focus');
assert.equal(F._extractSkillFocusKeysFromSelections({ feats: [training, focus] }).length, 1);

const actor = { name: 'X', system: { skills: { endurance: { trained: true } } }, items: [] };
const pending = { selectedSkills: chosenSkillsForFeat([training], 'skill training').map((key) => ({ key })) };
const options = R._resolveSkillChoiceOptions(actor, { pending }, { trainedOnly: true }).map((o) => o.label.toLowerCase());
assert.ok(options.includes('use the force'), JSON.stringify(options));

const run = async (feats) => (await validate({ actor, progressionSession: { draftSelections: { feats } } })).errors.filter((e) => /Skill Focus \(/.test(e));
assert.equal((await run([training, focus])).length, 0);
assert.equal((await run([focus])).length, 1, 'removing Skill Training invalidates the dependent focus');
// The stored shape on a live actor (Xyra'tek export): a lowercased key.
assert.equal(F._canonicalSkillKey(chosenSkillsForFeat([{ name: 'Skill Training', system: { selectedChoice: { key: 'usetheforce' } } }], 'skill training')[0]), 'useTheForce');
// Skill Focus never offers a skill another Skill Focus already holds.
const owner = { system: { skills: { stealth: { trained: true }, endurance: { trained: true } } }, items: [{ id: 'owned', type: 'feat', name: 'Skill Focus', system: { selectedChoice: { value: 'stealth' } } }] };
const focusFeat = { id: '1592aaedf4b6e40a', name: 'Skill Focus' };
const focusOptions = R._resolveFixedOptions(owner, {}, {}, 'skill_focus', focusFeat, {}).map((o) => o.id);
assert.deepEqual(focusOptions, ['endurance']);

// The certification audit refuses a Skill Training item whose skill is not trained (the Xyra'tek state).
const { auditTransactionMaterialization: audit } = await import(`${S}engine/progression/utils/levelup-finalization-audit.js`);
const made = { id: 't', type: 'feat', name: 'Skill Training', flags: { 'foundryvtt-swse': { progression: { sourceSession: 's1' } } } };
const state = (trained) => ({ items: [made], system: { skills: { useTheForce: { trained } } } });
assert.equal(audit(state(false), { feats: [training] }, 's1').ok, false);
assert.equal(audit(state(true), { feats: [training] }, 's1').ok, true);
console.log('PASS pending skill training dependency');
// With the cross-class rule off, "Knowledge (all skills, taken individually)" on the class being taken offers each Knowledge skill.
{
  const { SkillRules } = await import(`${S}engine/skills/SkillRules.js`);
  const was = SkillRules.crossClassSkillTrainingEnabled;
  SkillRules.crossClassSkillTrainingEnabled = () => false;
  const { KNOWLEDGE_SKILL_KEYS } = await import(`${S}utils/skill-normalization.js`);
  const skills = Object.fromEntries([...KNOWLEDGE_SKILL_KEYS, 'stealth', 'deception'].map((key) => [key, { trained: false }]));
  const noble = { selectedClass: { name: 'Noble', classSkills: ['Deception', 'Knowledge (all skills, taken individually)'] } };
  const ids = R._resolveFixedOptions({ system: { skills }, items: [] }, noble, {}, 'skill_training', { name: 'Skill Training' }, {}).map((o) => String(o.id).toLowerCase());
  SkillRules.crossClassSkillTrainingEnabled = was;
  assert.equal(ids.filter((id) => id.startsWith('knowledge')).length, 7, ids.join());
  assert.ok(!ids.includes('stealth'));
}
