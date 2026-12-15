// F05 unreviewed skill-use effects: evidence-pinning test. Records, against the real pack declarations and the real runtime sources,
// which declarations have a production consumer and which have none (so no handler can falsely claim automation, and nothing double-applies).
// No mechanics are invented here: classification only (CLAUDE.md rules-coverage standards 3 and 4).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const PACK = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const meta = (n) => PACK.find((d) => d.name === n).system.abilityMeta;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.m?js$/.test(e.name) ? [path.join(d, e.name)] : []));
const SRC = walk('scripts').map((f) => [f, fs.readFileSync(f, 'utf8')]);
const readers = (type) => SRC.filter(([, t]) => t.includes(type)).map(([f]) => f);
const types = (n) => new Set(['skillUseRules', 'rules', 'actionRules', 'skillUseEffects'].flatMap((k) => (meta(n)[k] ?? []).map((r) => r?.type).filter(Boolean)));

// Declarations with NO runtime consumer: skill-use clauses resolved at the table (never auto-applied).
const NO_CONSUMER = {
  'Ample Foraging': ['ALLY_FOOD_BUFF_NOTE'],
  'Hideous Visage': ['DECEPTION_VS_WILL_FEAR_PUSH'],
  'Improved Sleight of Hand': ['DECEPTION_WITH_SLEIGHT_OF_HAND', 'STEALTH_DRAW_AND_PALM_SMALL_WEAPON'],
  'Distracting Droid': ['PERSUASION_AREA_MOVE_DENIAL'],
  'Combat Trickery': ['TWO_SWIFTS_MAKE_TARGET_FLAT_FOOTED'],
  Hyperblazer: ['ASTROGATION_HYPERSPACE_TANGLE_BONUS'],
  Intimidator: ['INTIMIDATE_DEBUFF_ON_SUCCESS'],
  Informer: ['CONSIDERED_TRAINED', 'TIME_REDUCTION', 'REROLL_SUBSTITUTION'],
  'Quick Skill': ['TAKE_20_HALF_TIME']
};
for (const [feat, list] of Object.entries(NO_CONSUMER)) {
  for (const t of list) {
    assert.ok(types(feat).has(t), `${feat} still declares ${t}`);
    assert.deepEqual(readers(t), [], `${feat}/${t}: no runtime module reads the declaration (no false automation, no double application)`);
  }
}

// Quick Skill: the Take 10 when rushed declaration IS consumed (take-x-rule) - only that clause.
assert.deepEqual(readers('TAKE_10_WHEN_RUSHED'), ['scripts/engine/skills/rules/take-x-rule.js']);

// Gearhead (F05 batch 1): the ACCELERATE_SKILL_ACTION declaration now has exactly one reader, the Skill Engine acceleration rule
// (declared context; behavior pinned by tests/skill-use-acceleration-gearhead.test.mjs).
assert.deepEqual(readers('ACCELERATE_SKILL_ACTION'), ['scripts/engine/skills/rules/skill-use-acceleration.js']);

// Cut the Red Tape: the substitution has a reader (resolveSkillUseSubstitution). The considered-trained clause (owner interpretation
// F05-RQ-004, contextual to the check) and the reroll clause are declared as MANUAL (no reader): no feat or talent grants a Gather
// Information reroll,.
const crt = meta('Cut the Red Tape');
assert.equal(crt.skillUseSubstitutions.length, 1);
assert.deepEqual(crt.skillUseRules.map((r) => [r.type, r.automation]).sort(), [['CONSIDERED_TRAINED', 'manual'], ['REROLL_SUBSTITUTION', 'manual']]);

// Feats whose canonical identity has no certified rules shape (Unknown Regions): source evidence missing, so nothing may be implemented.
const IDS = JSON.parse(fs.readFileSync('data/canonical/feats.json', 'utf8')).identities;
for (const n of ['Improved Sleight of Hand', 'Combat Trickery', 'Hyperblazer', 'Intimidator']) {
  const p = IDS.find((x) => x.displayName === n).certifiedPublications[0];
  assert.equal(p.book, 'Unknown Regions');
  assert.equal(p.content, undefined, `${n}: no certified canonicalRulesShape in feats.json (BLOCKED_DEPENDENCY: source content not certified)`);
}
// Informer: certified source conflict on prerequisites (feat table vs entry) -> rules decision, not for the worker.
const inf = IDS.find((x) => x.displayName === 'Informer').certifiedPublications[0].content;
assert.equal(inf.status, 'SOURCE_INTERNAL_CONFLICT');
console.log('feat-f05-unreviewed-skill-use-classification OK');
