// Feat workstream 1 (Skill feats): skill-use declarations are table-resolved (no runtime reads them), so what they SAY must match the printed rule.
// Each assertion pins one corrected clause to its source: Expert Droid Repair (CWCG p.29, no minimum), Gearhead (KOTOR CG p.33), Intimidator
// (Unknown Regions p.27: until the end of YOUR next turn, line of sight), Improved Sleight of Hand (Unknown Regions p.26: swift Deception,
// opposed Perception must beat both). Expert Briber is deferred (AUD-RQ-SKL-006). Nothing may read these types: no false automation.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const PACK = fs.readFileSync(new URL('../packs/feats.db', import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const rules = (n) => PACK.find((d) => d.name === n).system.abilityMeta.skillUseRules;

const edr = rules('Expert Droid Repair')[0];
assert.equal(edr.targetCountFormula, 'int.mod'); assert.ok(!/minimum/i.test(edr.description.replace('states no minimum', '')), 'no invented minimum of 2');
const gh = rules('Gearhead')[0];
assert.equal(gh.type, 'ACCELERATE_SKILL_ACTION'); assert.equal(gh.oncePer, 'encounter'); assert.match(gh.description, /full-round becomes standard.*move becomes swift.*half the normal time at a -10/);
const intim = rules('Intimidator')[0];
assert.deepEqual(intim.targetEffects.map((e) => [e.target, e.value, e.duration]), [['skills', -5, 'untilEndOfYourNextTurn'], ['attack', -2, 'untilEndOfYourNextTurn']]);
assert.equal(intim.targetEffects[1].condition, 'while you are within its line of sight');
const sleight = rules('Improved Sleight of Hand')[0];
assert.equal(sleight.type, 'DECEPTION_WITH_SLEIGHT_OF_HAND'); assert.equal(sleight.action, 'swift'); assert.match(sleight.description, /must exceed both your Deception check and your Stealth check/);

// No false automation: nothing under scripts/ reads any of these declaration types. (ACCELERATE_SKILL_ACTION is read by exactly one module,
// the Skill Engine acceleration reader, as declared-context automation since F05 batch 1; see tests/skill-use-acceleration-gearhead.test.mjs.)
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(`${d}/${e.name}`) : /\.(js|mjs)$/.test(e.name) ? [`${d}/${e.name}`] : []);
const src = walk(new URL('../scripts', import.meta.url).pathname).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
for (const t of ['DECEPTION_WITH_SLEIGHT_OF_HAND', 'INTIMIDATE_DEBUFF_ON_SUCCESS', 'MULTI_TARGET_SKILL_USE', 'REDUCE_RUSH_PENALTY_OR_TIME', 'SKILL_AIDS_SKILL_USE', 'SKILL_USE_TIME_OVERRIDE', 'PERSUASION_STANDARD_ACTION', 'SCAVENGE_MATERIALS']) assert.ok(!src.includes(t), `no runtime reads ${t}`);
// Manual-resolution certifications (WS1-A4): Droidcraft, Surgical Expertise (10 minutes), Experienced Medic (Int bonus, minimum 2), Silver Tongue (standard action), Scavenger.
assert.equal(rules('Droidcraft')[0].duration, '10 minutes'); assert.equal(rules('Surgical Expertise')[0].duration, '10 minutes');
assert.equal(rules('Experienced Medic')[0].targetCountFormula, 'max(2,int.mod)');
assert.equal(rules('Scavenger')[0].valueFormula, 'checkTotal * 30 credits');
// WS1-A5 (certified canonicalRulesShape): Expert Briber is Haggle-only; Expert Droid Repair has no minimum; Biotech Surgery keeps the Surgical Expertise time; Return Fire grants no attack bonus.
const brib = rules('Expert Briber')[0]; assert.deepEqual(brib.applications, ['Haggle']); assert.equal(brib.dcModifier, -10);
assert.ok(!/minimum 2/i.test(PACK.find((d) => d.name === 'Expert Droid Repair').system.benefit), 'no invented minimum in the benefit text');
assert.ok(!/bribery/i.test(PACK.find((d) => d.name === 'Expert Briber').system.benefit), 'Expert Briber benefit text is Haggle-only');
assert.ok(rules('Biotech Surgery').some((r) => r.requiresFeat === 'Surgical Expertise' && r.duration === '10 minutes'));
assert.ok((PACK.find((d) => d.name === 'Return Fire').system.abilityMeta.modifiers ?? []).every((m) => m.enabled === false && m.value === 0), 'Return Fire carries no attack bonus (the printed rule has none)');
assert.ok(!src.includes('SKILL_USE_DC_ADJUSTMENT') && !src.includes('ENABLE_SKILL_APPLICATION') && !src.includes('DECEPTION_IMPERSONATE_SPECIFIC_PERSON'), 'no runtime reads the new manual declarations');
console.log('skill-use-declarations-printed-rules OK');
