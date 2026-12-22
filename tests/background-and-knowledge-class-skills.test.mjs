/**
 * Class-skill access survives finalization: the class list (with the Knowledge wildcard expanded) and the background's resolved choice
 * (Yarek export: Military -> Treat Injury was in the ledger but never became a class skill). Real registries, ledger builder, plan
 * compiler and Skills step resolver; offline, so nothing here is FOUNDRY_TESTED.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
const SETTINGS = {};
installFoundryShimGlobals({ game: { user: { isGM: true, id: 'gm' }, settings: { settings: { has: (k) => k.split('.').at(-1) in SETTINGS }, get: (_m, key) => SETTINGS[key], set: () => {} } } });
globalThis.window ??= globalThis;
globalThis.location ??= { hostname: 'offline-harness' };
globalThis.document ??= { addEventListener() {}, createElement: () => ({ style: {}, classList: { add() {} } }) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
class AppV2 { static DEFAULT_OPTIONS = {}; static PARTS = {}; }
globalThis.foundry.applications ??= { api: { ApplicationV2: AppV2, HandlebarsApplicationMixin: (B) => class extends B {}, DialogV2: class {}, DocumentSheetV2: class {} }, sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} }, ux: {}, handlebars: {} };
const warnings = [];
for (const l of ['log', 'info', 'debug', 'error']) console[l] = () => {};
console.warn = (...a) => warnings.push(a.map(String).join(' '));

const { character } = await import('./helpers/recon-fixture.mjs');
const S = '/systems/foundryvtt-swse/scripts/';
const { ClassesDB } = await import(`${S}data/classes-db.js`);
const { ProgressionFinalizer: F } = await import(`${S}apps/progression-framework/shell/progression-finalizer.js`);
const { ProgressionSession } = await import(`${S}apps/progression-framework/shell/progression-session.js`);
const { ProgressionContentAuthority } = await import(`${S}engine/progression/content/progression-content-authority.js`);
const { BackgroundRegistry } = await import(`${S}registries/background-registry.js`);
const { buildPendingBackgroundContext } = await import(`${S}engine/progression/backgrounds/background-pending-context-builder.js`);
const { KNOWLEDGE_SKILL_KEYS, expandClassSkillKeys, isKnowledgeWildcard } = await import(`${S}utils/skill-normalization.js`);
const { SkillState } = await import(`${S}engine/progression/skills/skill-state.js`);
const { SkillsStep } = await import(`${S}apps/progression-framework/steps/skills-step.js`);
const { BackgroundStep } = await import(`${S}apps/progression-framework/steps/background-step.js`);
ProgressionContentAuthority.initialize = async () => {};

const records = JSON.parse(fs.readFileSync(new URL('../data/backgrounds.json', import.meta.url), 'utf8'));
const allBackgrounds = Object.values(records.backgrounds ?? records).flat(3).flatMap((v) => (v?.id ? [v] : Object.values(v ?? {}).filter((x) => x?.id)));
const bg = (id) => { const r = allBackgrounds.find((b) => b.id === id); assert.ok(r, `background ${id}`); return structuredClone(r); };
BackgroundRegistry.ensureLoaded = async () => {};
BackgroundRegistry.resolve = async (ref) => bg(typeof ref === 'string' ? ref : ref.id);

const WILDCARD = 'Knowledge(all skills, taken individually)';
const classSelection = (name) => { const c = [...ClassesDB.classes.values()].find((x) => x.name === name); assert.ok(c, name); return { id: c.id, name: c.name, system: c.system ?? {} }; };
const setPath = (o, p, v) => { const k = p.split('.'); let n = o; for (const x of k.slice(0, -1)) n = n[x] ??= {}; n[k.at(-1)] = structuredClone(v); };
const apply = (actor, plan) => { for (const [k, v] of Object.entries(plan.set)) setPath(actor, k, v); return actor; };
/** The same resolution the Background step performs when the player confirms a choice. */
async function background(id, chosen) {
  const context = await buildPendingBackgroundContext([bg(id)], { multiMode: false });
  const step = Object.create(BackgroundStep.prototype);
  step._backgroundSkillChoices = { [id]: chosen }; step._backgroundLanguageChoices = {}; step._occupationKnowledge = {};
  return step._applyBackgroundSkillChoiceResolution(context);
}
async function chargen({ cls = 'Scoundrel', bgId = 'military', chosen = ['Treat Injury'], skills = [{ key: 'deception' }] } = {}) {
  const actor = character({ classes: [], items: [] });
  actor.system.skills = {}; actor.flags = {}; actor.system.progression = {};
  const s = new ProgressionSession({ actor, mode: 'chargen', subtype: 'actor' });
  s.draftSelections = { ...s.draftSelections, class: classSelection(cls), skills, pendingBackgroundContext: bgId ? await background(bgId, chosen) : null };
  const plan = await F._compileMutationPlan({ mode: 'chargen', actor, progressionSession: s, sessionId: 'c' }, actor, {});
  return apply(actor, plan);
}
async function levelUp(actor, cls, skills = []) {
  const s = new ProgressionSession({ actor, mode: 'levelup', subtype: 'actor' });
  s.draftSelections = { ...s.draftSelections, class: classSelection(cls), skills, survey: { hpGain: 4, hpGainResolved: true } };
  const plan = await F._compileMutationPlan({ mode: 'levelup', actor, progressionSession: s, sessionId: 'l' }, actor, {});
  return { plan, actor: apply(actor, plan) };
}
const classSkills = (actor) => Object.entries(actor.system.skills).filter(([, v]) => v.classSkill === true).map(([k]) => k).sort();
const owned = (cls, level) => character({ classes: [[cls, level]], items: [] });

test('character creation saves the class list and the chosen background skill', async () => {
  const actor = await chargen();
  const got = classSkills(actor);
  assert.ok(got.includes('treatInjury'), got.join());
  assert.ok(got.includes('deception'));
  for (const key of KNOWLEDGE_SKILL_KEYS) assert.ok(got.includes(key), key);
  for (const key of ['endurance', 'ride']) assert.ok(!got.includes(key) || expandClassSkillKeys(classSelection('Scoundrel').system.classSkills ?? classSelection('Scoundrel').system.class_skills ?? []).includes(key), `${key} was not chosen`);
  assert.notEqual(actor.system.skills.treatInjury.trained, true, 'a class skill is not a trained skill');
  assert.equal(actor.system.skills.deception.trained, true);
  assert.ok(actor.system.progression.classSkillSources.some((e) => e.key === 'treatInjury' && e.source === 'background' && e.backgroundName === 'Military'));
  assert.deepEqual(actor.flags['foundryvtt-swse'].backgroundClassSkills, ['treatInjury']);
});

test('no unknown skill key and no invalid persisted key', async () => {
  warnings.length = 0;
  const { actor, plan } = await levelUp(Object.assign(await chargen(), { items: owned('Scoundrel', 1).items }), 'Scoundrel');
  assert.deepEqual(warnings.filter((w) => /unknown skill key/i.test(w)), []);
  assert.deepEqual(Object.keys(actor.system.skills).filter((k) => /all|any|\(|\s/i.test(k) && !/tactic|physical|social|gather|initial/i.test(k)), []);
  for (const key of KNOWLEDGE_SKILL_KEYS) assert.equal(plan.set[`system.skills.${key}.classSkill`], true, key);
});

test('later level-ups and multiclassing keep the background skill without repeating its source', async () => {
  const actor = await chargen({ cls: 'Scoundrel' });
  actor.items = owned('Scoundrel', 1).items;
  await levelUp(actor, 'Scoundrel');
  await levelUp(actor, 'Soldier');
  assert.ok(classSkills(actor).includes('treatInjury') && classSkills(actor).includes('knowledgeTactics'));
  const ids = actor.system.progression.classSkillSources.map((e) => `${e.id}::${e.classId ?? e.source}`);
  assert.equal(new Set(ids).size, ids.length, 'sources are not duplicated');
  const reloaded = JSON.parse(JSON.stringify(actor));
  assert.deepEqual(SkillState.getBackgroundClassSkills(reloaded), ['treatInjury']);
});

test('a character saved before the fix gets the background skill from its own ledger at the next level-up', async () => {
  const actor = await chargen();
  actor.items = owned('Scoundrel', 1).items;
  actor.system.skills = { deception: { trained: true } }; actor.system.progression.classSkillSources = [];
  delete actor.flags['foundryvtt-swse'].backgroundClassSkills;
  assert.deepEqual(SkillState.getBackgroundClassSkills(actor), ['treatInjury']);
  const { plan } = await levelUp(actor, 'Scoundrel');
  assert.equal(plan.set['system.skills.treatInjury.classSkill'], true);
  assert.equal(plan.set['system.skills.treatInjury.trained'], undefined);
});

test('the Skills step offers the background skill at level-up and every Knowledge skill for the wildcard', async () => {
  const actor = await chargen();
  const step = Object.create(SkillsStep.prototype);
  assert.deepEqual(step._getBackgroundSkillRefs({ actor, progressionSession: {} }), ['Treat Injury']);
  assert.deepEqual(step._getBackgroundSkillRefs({ actor: { flags: {} }, progressionSession: {} }), []);
});

test('grant-all house rule grants every listed skill; no choice grants none', async () => {
  SETTINGS.backgroundSkillGrantMode = 'grant_all_listed_skills';
  try {
    assert.deepEqual((await chargen({ chosen: [] })).flags['foundryvtt-swse'].backgroundClassSkills, ['endurance', 'ride', 'treatInjury']);
  } finally { delete SETTINGS.backgroundSkillGrantMode; }
  assert.equal((await chargen({ chosen: [] })).flags['foundryvtt-swse'].backgroundClassSkills, undefined);
});

test('changing the background withdraws only what the old one alone granted', async () => {
  const { applyCanonicalBackgroundsToActor: applyBg } = await import(`${S}engine/progression/helpers/apply-canonical-backgrounds-to-actor.js`);
  const actor = await chargen({ cls: 'Scoundrel' });
  const swapped = (await applyBg(actor, await background('military', ['Ride']))).mutations;
  assert.equal(swapped['system.skills.ride.classSkill'], true);
  assert.equal(swapped['system.skills.treatInjury.classSkill'], false);
  assert.deepEqual(swapped['flags.foundryvtt-swse.backgroundClassSkills'], ['ride']);
  actor.system.progression.classSkillSources.push({ key: 'treatInjury', classId: 'soldier' });
  assert.equal((await applyBg(actor, await background('military', ['Ride']))).mutations['system.skills.treatInjury.classSkill'], undefined, 'Soldier still grants it');
});

test('the published wildcard is recognised and only the wildcard', () => {
  for (const ref of [WILDCARD, 'Knowledge (Any)', 'Knowledge (all)', { name: WILDCARD }]) assert.equal(isKnowledgeWildcard(ref), true, JSON.stringify(ref));
  for (const ref of ['Knowledge (Tactics)', 'Knowledge', 'Knowledge (Galactic Lore)', null]) assert.equal(isKnowledgeWildcard(ref), false, String(ref));
  assert.equal(KNOWLEDGE_SKILL_KEYS.length, 7);
  assert.deepEqual(expandClassSkillKeys(['633a13c5fa6101d7', 'Knowledge (Tactics)', 'nonsense']), ['treatInjury', 'knowledgeTactics']);
});

test('every Knowledge skill can be trained by Skill Training and satisfies a trained-skill check once finalized', async () => {
  for (const key of KNOWLEDGE_SKILL_KEYS) {
    const actor = await chargen({ skills: [{ key }] });
    assert.equal(actor.system.skills[key].trained, true, key);
    assert.equal(actor.system.skills[key].classSkill, true, key);
  }
});

test('new items record the character level, and the class level when a class granted them', async () => {
  const { stampAcquisitionLevels } = await import(`${S}apps/progression-framework/shell/mutation/acquisition-levels.js`);
  const item = (type, slotType, extra = {}) => ({ type, name: type, system: { acquisition: { slotType, classId: null, classLevel: null, characterLevel: null } }, flags: { 'foundryvtt-swse': { progression: { slotType } } }, ...extra });
  const event = { characterLevel: 4, classId: 'scoundrel', className: 'Scoundrel', classLevel: 4 };
  const [talent, classFeat, general, weapon] = stampAcquisitionLevels([item('talent', 'class'), item('feat', 'class'), item('feat', 'heroic'), item('weapon', 'class')], event);
  for (const i of [talent, classFeat]) assert.deepEqual([i.system.acquisition.classId, i.system.acquisition.classLevel, i.system.acquisition.characterLevel, i.flags['foundryvtt-swse'].progression.characterLevel], ['scoundrel', 4, 4, 4]);
  assert.deepEqual([general.system.acquisition.classId, general.system.acquisition.classLevel, general.system.acquisition.characterLevel], [null, null, 4], 'a general feat has no class');
  assert.equal(weapon.system.acquisition.characterLevel, null);
  const kept = item('feat', 'class'); kept.system.acquisition.characterLevel = 2;
  assert.equal(stampAcquisitionLevels([kept], event)[0].system.acquisition.characterLevel, 2, 'recorded values are kept');
  assert.equal(stampAcquisitionLevels([item('feat', 'class')], { characterLevel: null })[0].system.acquisition.characterLevel, null, 'nothing is invented');
});

test('real finalization stamps the automatic class grants', async () => {
  const actor = character({ classes: [], items: [] }); actor.flags = {}; actor.system.skills = {};
  const s = new ProgressionSession({ actor, mode: 'chargen', subtype: 'actor' });
  s.draftSelections = { ...s.draftSelections, class: classSelection('Scoundrel') };
  const plan = await F._compileMutationPlan({ mode: 'chargen', actor, progressionSession: s, sessionId: 'c' }, actor, {});
  const feats = plan.add.items.filter((i) => i.type === 'feat');
  assert.ok(feats.length > 0);
  for (const f of feats) assert.deepEqual([f.flags['foundryvtt-swse'].progression.characterLevel, f.flags['foundryvtt-swse'].progression.classLevel, f.flags['foundryvtt-swse'].progression.classId], [1, 1, 'scoundrel'], f.name);
});
