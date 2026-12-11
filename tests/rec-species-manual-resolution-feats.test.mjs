// Shrewd Bargainer (Rebellion Era Campaign Guide p.35), Survivor of Ryloth (p.36) and Unwavering Focus (p.36) are certified MANUAL_RESOLUTION:
// the printed rule is resolved at the table (a Persuasion check against Will Defense without the target's insight/morale bonuses; the hourly
// Survival-for-Fortitude substitution against extreme heat or cold; the reaction -2 on another creature's skill check). Foundry has no consumer for any of
// their declarations and claims no automation. The pack text carries the printed rule (corrected from a short summary that omitted the numbers).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
const { SkillFeatResolver: S } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');
const pack = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const feat = (n) => pack.find((d) => d.name === n);

assert.match(feat('Shrewd Bargainer').system.benefit, /Persuasion check against a target's Will Defense.*does not receive the benefit of insight or morale bonuses to its Will Defense/);
assert.match(feat('Survivor of Ryloth').system.benefit, /Once per hour.*extreme heat or cold.*Survival check.*You and up to 10 allies.*in place of your Fortitude Defenses.*hourly attack roll/);
assert.match(feat('Unwavering Focus').system.benefit, /mind-affecting effect that requires a skill check against your Will Defense.*as a reaction.*-2 penalty to that skill check/);

// The declarations are read by nothing under scripts/ (no false automation, no conflicting code).
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } })('scripts');
const blob = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
for (const key of ['SUPPRESS_TARGET_DEFENSE_BONUS_TYPES', 'FORTITUDE_DEFENSE_REPLACEMENT_NOTE', 'INCOMING_SKILL_CHECK_PENALTY', 'archived_reactionRules', 'socialRules', 'survivor_of_ryloth_extreme_environment']) {
  assert.ok(!blob.includes(key), `no code reads ${key}`);
}

// Survivor of Ryloth's substitution carrier names a defense (no toSkill), so the skill engine never substitutes a skill for it.
const actor = { id: 'a', items: [{ id: 'f', type: 'feat', ...structuredClone(feat('Survivor of Ryloth')) }], system: { skills: {} } };
for (const skill of ['survival', 'endurance']) assert.equal(S.resolveSkillUseSubstitution(actor, { application: 'Extreme Heat' }, skill, {}), null, `${skill}: no automatic substitution`);
console.log('rec-species-manual-resolution-feats: ok');
