// Wave 4 F05: evidence pins for the remaining UNREVIEWED skill-feat effects. Classification only; no rule is invented (CLAUDE.md).
// Real pack declarations, real canonical feats.json, real runtime sources (no false automation, no double application).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const PACK = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const meta = (n) => PACK.find((d) => d.name === n).system.abilityMeta;
const IDS = JSON.parse(fs.readFileSync('data/canonical/feats.json', 'utf8')).identities;
const content = (n) => IDS.find((x) => x.displayName === n).certifiedPublications[0].content;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.m?js$/.test(e.name) ? [path.join(d, e.name)] : []));
const SRC = walk('scripts').map((f) => [f, fs.readFileSync(f, 'utf8')]);
const readers = (needle) => SRC.filter(([, t]) => t.includes(needle)).map(([f]) => f);

// Ample Foraging (Rebellion Era CG p.31): certified content is SUMMARY ONLY -> canonical-accuracy standard not met -> BLOCKED_DEPENDENCY.
assert.equal(content('Ample Foraging').status, 'DESCRIPTION_INCOMPLETE_SUMMARY_ONLY');
assert.deepEqual(readers('ALLY_FOOD_BUFF_NOTE'), [], 'Ample Foraging: no runtime reads the food buff');
assert.equal(meta('Ample Foraging').modifiers[0].enabled, false, 'Ample Foraging: the +2 is not a static modifier');

// Distracting Droid (Scavenger's Guide to Droids p.22): text verified. The action card is presented but no module executes areaSkillAttack.
assert.equal(content('Distracting Droid').status, 'CANONICAL_TEXT_MATCHES_RULE');
const dd = meta('Distracting Droid').actionRules[0];
assert.equal(dd.rangeSquares, 6); assert.equal(dd.targetDefense, 'will'); assert.equal(dd.action, 'standard');
assert.deepEqual(readers("'areaSkillAttack'"), ['scripts/engine/combat/droid-combat-action-adapter.js'], 'only the (read-only) action card names it; nothing executes it');
assert.deepEqual(readers('getDistractingDroidActions').sort(), ['scripts/engine/combat/droid-combat-action-adapter.js', 'scripts/engine/feats/droid-combat-runtime-patches.js'], 'presentation helper only');

// Droid Focus defense half (+1 all defenses vs the selected droid degree): declared in pack riderRules, no reader anywhere.
assert.equal(content('Droid Focus').status, 'CANONICAL_TEXT_MATCHES_RULE');
assert.deepEqual(readers('requiresAttackerSelectedChoice'), []);

// Quick Skill (KOTOR CG p.34): Take 10 half has a consumer; Take 20 half-time declaration stays unread (manual). The shared once-per-encounter
// limit is reported by take-x-rule and recorded by the canonical caller (AMEND-20, tests/skill-quick-skill-encounter-use.test.mjs).
assert.equal(content('Quick Skill').status, 'CANONICAL_TEXT_MATCHES_RULE');
assert.deepEqual(readers('TAKE_20_HALF_TIME'), []);
const takeX = fs.readFileSync('scripts/engine/skills/rules/take-x-rule.js', 'utf8');
assert.ok(/encounterUse/.test(takeX), 'take-x-rule reports the Quick Skill once-per-encounter use (recorded by scripts/rolls/skills.js)');

// Feat of Strength (Legacy Era CG p.35): declaration matches the certified text and is tagged manual; nothing reads it.
assert.equal(content('Feat of Strength').status, 'DESCRIPTION_PARTIAL_AND_SUMMARY_ERROR');
const fos = meta('Feat of Strength').skillUseRules[0];
assert.equal(fos.automation, 'manual'); assert.equal(fos.secondUse.dc, 15); assert.equal(fos.oncePer, 'encounter');
assert.deepEqual(readers('TAKE_20_ON_STRENGTH_CHECK'), []);

// Informer (FUCG p.33): prerequisite SOURCE_INTERNAL_CONFLICT; considered-trained/time/reroll clauses have no reader.
assert.equal(content('Informer').status, 'SOURCE_INTERNAL_CONFLICT');
for (const t of ['CONSIDERED_TRAINED', 'TIME_REDUCTION', 'REROLL_SUBSTITUTION']) assert.ok(!readers(`'${t}'`).some((f) => /informer/i.test(f)));

// Powerful Rage (FUCG p.34): Strength-check half through ability.str modifier (tests/powerful-rage-strength-check.test.mjs), skills via skillCheckBonuses.
const pr = meta('Powerful Rage');
assert.equal(pr.modifiers[0].target, 'ability.str'); assert.deepEqual(pr.skillCheckBonuses[0].skillKeys, ['climb', 'jump', 'swim']);
console.log('feat-w4-f05-unreviewed-classification OK');
