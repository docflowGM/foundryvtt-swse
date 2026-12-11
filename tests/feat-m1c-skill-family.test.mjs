// Phase 5C batch 1 — skill-check bonus and skill-reroll feats, executed through the REAL feat-skill authority:
//   SkillFeatResolver.getSkillCheckBonuses / getSkillRerollOptions (scripts/engine/skills/skill-feat-resolver.js), whose result the protected
//   skill roll (scripts/rolls/skills.js) adds to the check (featSkillBonuses.total) and offers as chat reroll buttons.
// Printed rules: data/canonical/feats.json canonicalRulesShape. Offline calculation evidence only (live Foundry requirements in the registry).
import assert from 'node:assert/strict';
const P = await import('./helpers/feat-v2-probes.mjs');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const { SkillFeatResolver: S } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');

const actor = (...feats) => P.makeActor({ feats: feats.map((f) => (typeof f === 'string' ? P.packFeat(f) : f)) });
const bonus = (a, skill, ctx = {}) => S.getSkillCheckBonuses(a, skill, ctx);
const use = (application) => ({ skillUse: { application } });

// --- Galaxy at War Team Feats (owner-approved scaling, AUD-RQ-FEA-003/EXP-1): +3 competence, +1 per other ally with the same feat within
// 12 squares, maximum +7, evaluated at check time from a TEAM_FEAT_SKILL_BONUS rule read by SkillFeatResolver (no static +3 copy, so no
// double +3). The ally count is PLAYER-DECLARED (roll prompt) — positional verification is not automated. Competence stacking with Skill
// Focus is NOT applied by the protected skill roll (untyped sum) — ECG-008. The secondary teamworkRules clause is not certified here.
const TEAM = [['Wary Sentries', 'perception'], ['Mounted Regiment', 'ride'], ['Ascension Specialists', 'climb'], ['Technical Experts', 'mechanics'], ['Medical Team', 'treatInjury'],
  ['Aquatic Specialists', 'swim'], ['Unhindered Approach', 'jump'], ['Nimble Team', 'acrobatics'], ['Covert Operatives', 'stealth'], ['Slicer Team', 'useComputer'],
  ['Unified Squadron', 'pilot'], ['Tireless Squad', 'endurance'], ['Wilderness Specialists', 'survival']];
for (const [name, skill] of TEAM) {
  const a = actor(name);
  const solo = bonus(a, skill);
  assert.equal(solo.total, 3, `${name}: +3 on ${skill} with no declared allies`);
  assert.equal(solo.bonuses.length, 1, `${name}: exactly one bonus entry (no static +3 alongside the scaling rule)`);
  assert.equal(solo.bonuses[0].type, 'competence', `${name}: competence bonus`);
  assert.equal(solo.bonuses[0].allyCountSource, 'player-declared', `${name}: ally count is declared, not positionally verified`);
  assert.equal(bonus(a, skill, { teamFeatAllyCount: 2 }).total, 5, `${name}: +1 per declared ally`);
  assert.equal(bonus(a, skill, { teamFeatAllyCount: 4 }).total, 7, `${name}: four allies reach the +7 maximum`);
  assert.equal(bonus(a, skill, { teamFeatAllyCount: 9 }).total, 7, `${name}: capped at +7`);
  assert.equal(bonus(a, skill, { teamFeatAllyCount: -3 }).total, 3, `${name}: a negative count is treated as zero`);
  // Per-rule counts written by the roll prompt use SkillFeatResolver.teamFeatCountKeys and take precedence over the generic count.
  const [rule] = S.collectTeamFeatSkillRules(a, skill);
  const key = S.teamFeatCountKeys(rule)[0];
  assert.equal(bonus(a, skill, { teamFeatAllyCounts: { [key]: 1 }, teamFeatAllyCount: 4 }).total, 4, `${name}: per-rule declared count wins`);
  assert.equal(bonus(a, skill === 'perception' ? 'deception' : 'perception', { teamFeatAllyCount: 4 }).total, 0, `${name}: no bonus on another skill`);
}
// Two different team feats on one actor apply only on their own skills.
{
  const two = actor('Wary Sentries', 'Slicer Team');
  assert.equal(bonus(two, 'perception', { teamFeatAllyCount: 1 }).bonuses.length, 1, 'only the Perception team feat applies to Perception');
}
// The skill roll's ally prompt and the resolver share one key function (team-feat-runtime-patches delegates; no wrapper on getSkillCheckBonuses).
{
  const fs = await import('node:fs');
  const rt = fs.readFileSync(new URL('../scripts/engine/feats/team-feat-runtime-patches.js', import.meta.url), 'utf8');
  assert.ok(rt.includes('SkillFeatResolver.teamFeatCountKeys('), 'prompt writes counts with the resolver key function');
  assert.ok(!/SkillFeatResolver\.getSkillCheckBonuses\s*=/.test(rt), 'no monkey-patch of getSkillCheckBonuses');
}

// --- Veteran Spacer (Rebellion Era Campaign Guide p.36): +5 to Use Computer checks to Astrogate aboard a starship (species type: ECG-003).
const vs = actor('Veteran Spacer');
assert.equal(bonus(vs, 'useComputer', use('Astrogate (plot hyperspace route)')).total, 5, 'Veteran Spacer: +5 to astrogate');
assert.equal(bonus(vs, 'useComputer', use('Improve Access')).total, 0, 'Veteran Spacer: no bonus on other Use Computer applications');
assert.equal(bonus(vs, 'useComputer').total, 0, 'Veteran Spacer: no bonus without the astrogation use');

// --- Disarming Charm (REGC p.31): +2 circumstance to Deception and Persuasion against a target whose attitude you improved (24 hours).
const dc = actor('Disarming Charm');
for (const skill of ['deception', 'persuasion']) {
  assert.equal(bonus(dc, skill, { contextFlags: ['targetAttitudeImprovedByYou'] }).total, 2, `Disarming Charm: +2 ${skill} vs the improved target`);
  assert.equal(bonus(dc, skill).total, 0, `Disarming Charm: no ${skill} bonus otherwise`);
}

// --- Master of Disguise (Galaxy of Intrigue p.28): +5 on Deception to create a deceptive appearance or forged document.
const md = actor('Master of Disguise');
assert.equal(bonus(md, 'deception', use('Deceptive Appearance')).total, 5, 'Master of Disguise: +5 deceptive appearance');
assert.equal(bonus(md, 'deception', use('Forged Document')).total, 5, 'Master of Disguise: +5 forged document');
assert.equal(bonus(md, 'deception', use('Feint')).total, 0, 'Master of Disguise: no bonus on other Deception uses');

// --- Powerful Rage (Force Unleashed p.34): +4 Strength-based skill checks while raging (Climb, Jump, Swim).
const pr = actor('Powerful Rage');
for (const skill of ['climb', 'jump', 'swim']) {
  assert.equal(bonus(pr, skill, { contextFlags: ['raging'] }).total, 4, `Powerful Rage: +4 ${skill} while raging`);
  assert.equal(bonus(pr, skill).total, 0, `Powerful Rage: no ${skill} bonus when not raging`);
}
assert.equal(bonus(pr, 'perception', { contextFlags: ['raging'] }).total, 0, 'Powerful Rage: no bonus on non-Strength skills');

// --- Focused Rage (Force Unleashed p.33): while raging, patience/concentration skills usable at -5.
const fr = actor('Focused Rage');
assert.equal(bonus(fr, 'useComputer', { contextFlags: ['raging', 'requiresPatience'] }).total, -5, 'Focused Rage: -5 on a patience skill while raging');
assert.equal(bonus(fr, 'useComputer', { contextFlags: ['raging'] }).total, 0, 'Focused Rage: no penalty on skills not requiring patience');

// --- Pall of the Dark Side (Clone Wars p.31): + half Dark Side Score (minimum +1) to Use the Force to resist Sense Force detection.
const pall = (dss) => { const a = actor('Pall of the Dark Side'); a.system.darkSide = { value: dss }; return a; };
const resist = { skillUse: { application: 'Sense Force' }, contextFlags: ['resistDetection'] };
assert.equal(bonus(pall(6), 'useTheForce', resist).total, 3, 'Pall of the Dark Side: DSS 6 => +3');
assert.equal(bonus(pall(0), 'useTheForce', resist).total, 1, 'Pall of the Dark Side: minimum +1');
assert.equal(bonus(pall(6), 'useTheForce', use('Move Object')).total, 0, 'Pall of the Dark Side: only when resisting Sense Force');

// --- Rerolls. Dreadful Countenance (Behind the Threat): reroll Persuasion / Use the Force to activate a fear effect; must accept the reroll.
const dcn = actor('Dreadful Countenance');
const opts = (a, skill, ctx = {}) => S.getSkillRerollOptions(a, skill, ctx);
assert.deepEqual(opts(dcn, 'persuasion', use('Intimidate')).map((o) => o.outcome), ['keepSecond'], 'Dreadful Countenance: Persuasion (intimidate/fear) reroll, accept second');
assert.deepEqual(opts(dcn, 'useTheForce', use('Fear')).map((o) => o.outcome), ['keepSecond'], 'Dreadful Countenance: Use the Force fear reroll');
assert.equal(opts(dcn, 'persuasion', use('Change Attitude')).length, 0, 'Dreadful Countenance: no reroll for non-fear Persuasion');

// "Whenever you reroll <skill>, always keep the better result": upgrades an existing reroll, never grants one.
const rerollSource = (skill) => ({ name: `Test Reroll Source (${skill})`, system: { abilityMeta: { skillRerolls: [{ id: `test-${skill}`, skillKey: skill, outcome: 'keepSecond' }] } } });
for (const [name, skill] of [['Perfect Intuition', 'initiative'], ['Perfect Swimmer', 'swim'], ['Flawless Pilot', 'pilot'], ["Hunter's Instincts", 'perception'], ['Forest Stalker', 'stealth']]) {
  assert.equal(opts(actor(name), skill).length, 0, `${name}: grants no reroll by itself`);
  assert.deepEqual(opts(actor(rerollSource(skill)), skill).map((o) => o.outcome), ['keepSecond'], `${name} fixture: the reroll source alone keeps the second result`);
  const up = opts(actor(name, rerollSource(skill)), skill);
  assert.deepEqual(up.map((o) => o.outcome), ['keepBetter'], `${name}: an existing ${skill} reroll keeps the better result`);
  assert.equal(up[0].outcomeUpgradedBy, name, `${name}: upgrade is attributed`);
}
// Real-feat interaction: Conditioning's Swim reroll (accept second) becomes keep-better with Perfect Swimmer.
// Conditioning applies only to skills the actor is trained in (printed: "for skills that you are trained in"), so the actor is trained in Swim.
const trainedIn = (a, ...skills) => { a.system.skills = Object.fromEntries(skills.map((k) => [k, { trained: true }])); return a; };
assert.deepEqual(opts(trainedIn(actor('Conditioning', 'Perfect Swimmer'), 'swim'), 'swim').map((o) => o.outcome), ['keepBetter'], 'Conditioning + Perfect Swimmer: keep better');
// Conditioning alone (canonical rules shape): reroll Strength- and Constitution-based skill checks, must accept the reroll.
for (const skill of ['climb', 'jump', 'swim', 'endurance']) {
  assert.deepEqual(opts(trainedIn(actor('Conditioning'), skill), skill).map((o) => o.outcome), ['keepSecond'], `Conditioning: ${skill} reroll, accept the second result`);
}
assert.equal(opts(actor('Conditioning'), 'perception').length, 0, 'Conditioning: no reroll on a non-Str/Con skill');
// Instinctive Perception's benefit is a temporary Force Point when a Perception reroll lowers the result; it grants no reroll.
assert.equal(opts(actor('Instinctive Perception'), 'perception').length, 0, 'Instinctive Perception: grants no reroll');

// Mind of Reason (Rebellion Era Campaign Guide p.34): "You may use your Wisdom bonus instead of your Intelligence bonus for all
// Intelligence-based Skill Checks" — optional, so the shape applies the Wisdom-over-Intelligence delta only when it is positive.
{
  const mor = (int, wis) => { const a = actor('Mind of Reason'); a.system.attributes.int = { ...a.system.attributes.int, mod: int }; a.system.attributes.wis = { ...a.system.attributes.wis, mod: wis }; return a; };
  for (const skill of ['knowledgeGalacticLore', 'knowledgeTactics', 'mechanics', 'useComputer']) {
    assert.equal(bonus(mor(0, 3), skill).total, 3, `Mind of Reason: Wis +3 over Int +0 on ${skill} => +3`);
  }
  assert.equal(bonus(mor(4, 1), 'mechanics').total, 0, 'Mind of Reason: Intelligence already better => no change');
  assert.equal(bonus(mor(0, 3), 'perception').total, 0, 'Mind of Reason: Wisdom skill not affected');
  assert.equal(bonus(mor(0, 3), 'deception').total, 0, 'Mind of Reason: Charisma skill not affected');
}

console.log('M1C skill family OK');
