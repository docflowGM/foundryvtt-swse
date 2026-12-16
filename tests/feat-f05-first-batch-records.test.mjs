// F05 first implementation batch (Wave 6A; owner rulings F05-RQ-001..004, 2026-12-15): record corrections and production-path
// substitution tests. Real pack records, real Skill Engine resolver. Nothing here invents a rule: every expectation is the printed text
// (Unknown Regions pp.24 and 26; Galaxy of Intrigue p.27; Force Unleashed Campaign Guide p.33) or an owner ruling in
// docs/audits/swse-rules-decisions-pending.md (F05-RQ-003 Combat Trickery, F05-RQ-004 considered-trained).
import assert from 'node:assert/strict';
import fs from 'node:fs';
const P = await import('./helpers/feat-v2-probes.mjs');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const { SkillFeatResolver: S } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.(js|mjs)$/.test(e.name) ? [`${d}/${e.name}`] : []));
const SRC = walk('scripts').map((f) => [f, fs.readFileSync(f, 'utf8')]);
const readers = (needle) => SRC.filter(([, t]) => t.includes(needle)).map(([f]) => f);
const meta = (n) => P.packFeat(n).system.abilityMeta;

// ---- Improved Sleight of Hand (Unknown Regions p.26) ----
const sleight = P.packFeat('Improved Sleight of Hand');
for (const k of ['prerequisites', 'prerequisite', 'prerequisitesText']) {
  assert.equal(sleight.system[k], 'Dexterity 15, Skill Focus (Deception), Trained in Deception, Trained in Stealth', `Improved Sleight of Hand ${k}: printed prerequisites are trained in Deception AND Stealth`);
}
assert.match(sleight.system.description, /Trained<br>in<br>Deception/, 'description prerequisites line carries trained in Deception');
const sRules = sleight.system.abilityMeta.skillUseRules;
assert.equal(sRules.length, 2);
assert.equal(sRules[0].type, 'DECEPTION_WITH_SLEIGHT_OF_HAND');
assert.equal(sRules[0].automation, 'manual');
assert.ok(!sRules.some((r) => /PASS/.test(r.type) || /pass/i.test(r.description ?? '')), 'the printed benefit never says "pass hidden objects"');
const palm = sRules[1];
assert.equal(palm.type, 'STEALTH_DRAW_AND_PALM_SMALL_WEAPON');
assert.equal(palm.automation, 'manual');
assert.equal(palm.weaponSizeStepsSmaller, 2, 'a weapon two sizes smaller than you');
assert.equal(palm.drawAction, 'single', 'draw and palm as a single action');
assert.equal(palm.concealCheck, 'stealth-free-action');
assert.equal(palm.repalmAction, 'swift');
assert.deepEqual(readers('STEALTH_DRAW_AND_PALM_SMALL_WEAPON'), [], 'manual: no runtime module reads it (no false automation)');
assert.deepEqual(readers('STEALTH_DRAW_OR_PASS_HIDDEN_OBJECT'), [], 'the inaccurate declaration type is gone');

// ---- Combat Trickery (Unknown Regions p.24; owner interpretation F05-RQ-003) ----
const ct = meta('Combat Trickery').skillUseRules;
assert.equal(ct.length, 1);
assert.equal(ct[0].type, 'TWO_SWIFTS_MAKE_TARGET_FLAT_FOOTED');
assert.equal(ct[0].automation, 'manual');
assert.equal(ct[0].targetDefense, 'will');
assert.equal(ct[0].action, 'two-successive-swift-same-turn');
const fp = ct[0].forcePointExtension;
assert.ok(fp, 'the printed Force Point clause is declared');
assert.equal(fp.automation, 'manual');
assert.equal(fp.cost, 'forcePoint');
assert.equal(fp.duration, 'endOfEncounter');
assert.equal(fp.appliesTo, 'attacksByFeatUser', 'F05-RQ-003: flat-footed against the character using Combat Trickery only');
assert.equal(fp.authority, 'F05-RQ-003 owner interpretation (not printed text)');
assert.deepEqual(readers('TWO_SWIFTS_MAKE_TARGET_FLAT_FOOTED'), [], 'manual: no runtime module reads it');

// ---- Cut the Red Tape (Galaxy of Intrigue p.27; owner interpretation F05-RQ-004) ----
const crt = meta('Cut the Red Tape');
assert.equal(crt.skillUseSubstitutions.length, 1);
assert.deepEqual(crt.skillUseRules.map((r) => r.type).sort(), ['CONSIDERED_TRAINED', 'REROLL_SUBSTITUTION']);
const trained = crt.skillUseRules.find((r) => r.type === 'CONSIDERED_TRAINED');
assert.equal(trained.skillKey, 'gatherInformation');
assert.equal(trained.scope, 'substituted-check-only', 'F05-RQ-004: contextual to the substituted check');
assert.equal(trained.unlocksTrainedOnlyApplications, false, 'F05-RQ-004: no Quick Intel / trained-only unlock');
assert.equal(trained.automation, 'manual');
const rr = crt.skillUseRules.find((r) => r.type === 'REROLL_SUBSTITUTION');
assert.equal(rr.fromSkill, 'gatherInformation'); assert.equal(rr.toSkill, 'knowledgeBureaucracy'); assert.equal(rr.automation, 'manual');
assert.deepEqual(readers('REROLL_SUBSTITUTION'), [], 'manual: no runtime module reads it');

// ---- Production-path substitutions: real records through SkillFeatResolver.resolveSkillUseSubstitution ----
const actorWith = (...names) => { const a = P.makeActor({ feats: names.map((n) => P.packFeat(n)) }); a.system.skills = { gatherInformation: { trained: false }, perception: { trained: true }, knowledgeBureaucracy: { trained: true } }; return a; };
const gi = { skill: 'gatherInformation', application: 'Gather Information (general)' };
const subst = (a, use, key) => S.resolveSkillUseSubstitution(a, use, key, {});
const informer = subst(actorWith('Informer'), gi, 'gatherInformation');
assert.equal(informer?.skillKey, 'perception', 'Informer: Perception modifier for Gather Information');
assert.equal(informer?.sourceName, 'Informer');
const tape = subst(actorWith('Cut the Red Tape'), gi, 'gatherInformation');
assert.equal(tape?.skillKey, 'knowledgeBureaucracy', 'Cut the Red Tape: Knowledge (bureaucracy) for Gather Information');
assert.equal(tape?.sourceName, 'Cut the Red Tape');
for (const [feat, use, key] of [['Informer', { skill: 'persuasion', application: 'Intimidate' }, 'persuasion'], ['Cut the Red Tape', { skill: 'useComputer', application: 'Access Information' }, 'useComputer']]) {
  assert.equal(subst(actorWith(feat), use, key), null, `${feat}: no substitution outside Gather Information`);
}
assert.equal(subst(actorWith(), gi, 'gatherInformation'), null, 'no feat, no substitution');
console.log('feat-f05-first-batch-records OK');
