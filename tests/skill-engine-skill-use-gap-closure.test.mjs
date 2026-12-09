// Skill Use gap closure (owner direction 2026-12-09: "review these gaps individually; implement missing legitimate functionality using the
// existing Skill Engine and Skill Use interfaces; do not duplicate existing actions or create unnecessary registries").
// Seven published applications are added as ordinary records in packs/extraskilluses.db from data/extraskilluses.json, with values taken
// from the verified master skill audit. The remaining gaps stay in the skill data ledger, each with the reason it is not authored.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.ui = globalThis.ui ?? { notifications: { warn: () => {}, info: () => {}, error: () => {} } };

let checks = 0;
const ok = (name) => { checks++; console.log(`ok - ${name}`); };
const root = new URL('../', import.meta.url);
const pack = fs.readFileSync(new URL('packs/extraskilluses.db', root), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const { GAPS } = await import('../tools/skill-engine/skill-data-ledger.mjs');
const { ExtraSkillUseRegistry } = await import('../scripts/utils/extra-skill-use-registry.js');
const { SkillUseFilter } = await import('../scripts/utils/skill-use-filter.js');
const { SkillEnforcementEngine } = await import('../scripts/engine/skills/skill-enforcement-engine.js');

const ADDED = {
  'High Jump': { skill: 'jump', dc: null, trainedOnly: false, time: 'part of movement', source: ['Saga Edition Core Rulebook', 68] },
  'Fast Mount or Dismount': { skill: 'ride', dc: 20, trainedOnly: false, time: 'swift action on success (otherwise the normal move action)', source: ['Saga Edition Core Rulebook', 72] },
  'Find a Good Score': { skill: 'gatherInformation', dc: null, trainedOnly: true, time: '1 hour', source: ['Scum and Villainy', 19] },
  'Hot Shot': { skill: 'mechanics', dc: null, trainedOnly: true, time: '1 hour', source: ['Scum and Villainy', 20] },
  'Improvised Communication': { skill: 'persuasion', dc: null, trainedOnly: false, time: 'move action', source: ['The Force Unleashed Campaign Guide', 31] },
  'Use Communications: Hail': { skill: 'useComputer', dc: null, trainedOnly: false, time: 'swift action', source: ['Starships of the Galaxy', 19] },
  'Use Communications: Secure': { skill: 'useComputer', dc: null, trainedOnly: false, time: 'move action', source: ['Starships of the Galaxy', 19] }
};

// 1. Each added application is one ordinary record, sourced and cited; table DCs carry their wording and no false number.
for (const [application, want] of Object.entries(ADDED)) {
  const docs = pack.filter((d) => d.system.application === application);
  assert.equal(docs.length, 1, `${application}: exactly one record`);
  const sys = docs[0].system;
  assert.equal(sys.skill, want.skill, application);
  assert.equal(sys.dc, want.dc, `${application}: DC`);
  if (want.dc === null) assert.ok(sys.dcText && sys.dcText.length > 3, `${application}: DC wording shown`);
  assert.equal(sys.trainedOnly, want.trainedOnly, application);
  assert.equal(sys.time, want.time, application);
  assert.deepEqual([sys.sourcebook, sys.page], want.source, `${application}: book and page`);
  assert.ok(!GAPS.some((g) => g.application === application), `${application}: no longer listed as a gap`);
}
ok('seven published applications added as ordinary, cited records; no false fixed DCs');

// 2. They reach the Skill tab through the existing registry, and the check receives only a fixed DC.
for (const [application, want] of Object.entries(ADDED)) {
  const use = ExtraSkillUseRegistry._normalize(pack.find((d) => d.system.application === application));
  assert.equal(SkillUseFilter._parseDc(use.dc ?? use.system?.dc), want.dc === null ? null : want.dc, `${application}: DC passed to the check`);
}
ok('the registry normalizes them like every other record');

// 3. Training comes from the canonical permission authority: trained-only uses refuse an untrained roller.
{
  const actor = (skillKey, trained) => ({ id: 'a', items: [], system: { skills: { [skillKey]: { trained } }, derived: { skills: { [skillKey]: { trained } } } } });
  const record = (application) => pack.find((d) => d.system.application === application);
  const score = record('Find a Good Score');
  assert.equal(SkillEnforcementEngine.evaluate({ actor: actor('gatherInformation', false), skillKey: 'gatherInformation', context: { skillUse: score } }).allowed, false, 'Find a Good Score is trained-only');
  assert.equal(SkillEnforcementEngine.evaluate({ actor: actor('gatherInformation', true), skillKey: 'gatherInformation', context: { skillUse: score } }).allowed, true);
  const hail = record('Use Communications: Hail');
  assert.equal(SkillEnforcementEngine.evaluate({ actor: actor('useComputer', false), skillKey: 'useComputer', context: { skillUse: hail } }).allowed, true, 'hailing is allowed untrained');
  ok('trained-only and untrained permissions decided by the canonical gate');
}

// 4. Every remaining gap states why it is not authored.
assert.equal(GAPS.length, 14);
for (const g of GAPS) assert.ok(typeof g.reason === 'string' && g.reason.length > 20, `${g.application}: reason recorded`);
ok(`remaining gaps (${GAPS.length}) each carry their blocking reason`);

// 5. Reconciliation with the Stage 6 gap list (owner check 2026-12-09: no inflated or concealed count). Stage 6 listed 19 gap rows; one row
//    was "Use Sensors / Use Communications". The seven added records closed five rows outright and the Communications half of that row.
//    19 rows - 5 closed = 14 remaining identities, and each carries exactly one category.
{
  const { GAP_CATEGORIES } = await import('../tools/skill-engine/skill-data-ledger.mjs');
  const STAGE6_ROWS = ['High Jump', 'Jump Down', 'Guide with Knees', 'Stay in Saddle', 'Use Mount as Cover', 'Soft Fall', 'Leap', 'Control Mount in Battle',
    'Fast Mount or Dismount', 'Know Direction', 'Fly Casual', 'Find a Good Score', 'Booby Trap', 'Hot Shot', 'Quick Search', 'Improvised Communication',
    'Extended Survival', 'Extreme Conditions (situational modifier)', 'Use Sensors / Use Communications'];
  assert.equal(STAGE6_ROWS.length, 19);
  const closed = ['High Jump', 'Fast Mount or Dismount', 'Find a Good Score', 'Hot Shot', 'Improvised Communication'];
  const split = { 'Use Sensors / Use Communications': { closedBy: ['Use Communications: Hail', 'Use Communications: Secure'], remains: 'Use Sensors' } };
  const expected = STAGE6_ROWS.filter((r) => !closed.includes(r)).map((r) => split[r]?.remains ?? r).sort();
  assert.deepEqual(GAPS.map((g) => g.application).sort(), expected, 'remaining gap identities are exactly the unclosed Stage 6 rows');
  assert.deepEqual([...closed, ...Object.values(split).flatMap((s) => s.closedBy)].sort(), Object.keys(ADDED).sort(), 'the seven records are exactly the closed rows');
  for (const g of GAPS) assert.ok(GAP_CATEGORIES.includes(g.category), `${g.application}: one category`);
  const by = Object.fromEntries(GAP_CATEGORIES.map((c) => [c, GAPS.filter((g) => g.category === c).map((g) => g.application)]));
  assert.deepEqual(by.EXECUTABLE_BLOCKED_ENGINE, ['Quick Search']);
  assert.deepEqual(by.SKILL_MODIFIER.sort(), ['Extreme Conditions (situational modifier)', 'Fly Casual']);
  assert.deepEqual(by.DOMAIN_WORKFLOW, ['Use Sensors']);
  assert.equal(by.EXECUTABLE_BLOCKED_SOURCE.length, 10);
  ok('gap accounting reconciles: 19 Stage 6 rows -> 7 records (5 rows + the Communications half of one) -> 14 categorized identities');
}

console.log(`skill use gap closure: ${checks} checks passed`);
