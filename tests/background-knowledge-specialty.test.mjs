/**
 * BG-RQ-001 (owner ruling 2026-12-22): "Knowledge (Any)" in a background is ONE Knowledge skill the player names, not all seven.
 * Real Background step, ledger builder, legality gate, plan compiler and Skills step resolver; only the choice dialog is answered by
 * the test. Offline: nothing here is FOUNDRY_TESTED.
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
for (const l of ['log', 'info', 'debug', 'error', 'warn']) console[l] = () => {};

const { character } = await import('./helpers/recon-fixture.mjs');
const S = '/systems/foundryvtt-swse/scripts/';
const { ClassesDB } = await import(`${S}data/classes-db.js`);
const { ProgressionFinalizer: F } = await import(`${S}apps/progression-framework/shell/progression-finalizer.js`);
const { ProgressionSession } = await import(`${S}apps/progression-framework/shell/progression-session.js`);
const { ProgressionContentAuthority } = await import(`${S}engine/progression/content/progression-content-authority.js`);
const { BackgroundRegistry } = await import(`${S}registries/background-registry.js`);
const { BackgroundStep } = await import(`${S}apps/progression-framework/steps/background-step.js`);
const { BackgroundChoiceDialog } = await import(`${S}apps/progression-framework/dialogs/background-choice-dialog.js`);
const { SkillsStep } = await import(`${S}apps/progression-framework/steps/skills-step.js`);
const { SkillState } = await import(`${S}engine/progression/skills/skill-state.js`);
const { assessChargenLegality } = await import(`${S}engine/progression/utils/chargen-legality-gate.js`);
const { applyCanonicalBackgroundsToActor: applyBg } = await import(`${S}engine/progression/helpers/apply-canonical-backgrounds-to-actor.js`);
const { KNOWLEDGE_SKILL_KEYS } = await import(`${S}utils/skill-normalization.js`);
ProgressionContentAuthority.initialize = async () => {};

const records = JSON.parse(fs.readFileSync(new URL('../data/backgrounds.json', import.meta.url), 'utf8'));
const all = Object.values(records.backgrounds ?? records).flat(3).flatMap((v) => (v?.id ? [v] : Object.values(v ?? {}).filter((x) => x?.id)));
const bg = (id) => structuredClone(all.find((b) => b.id === id));
BackgroundRegistry.ensureLoaded = async () => {};
BackgroundRegistry.resolve = async (ref) => bg(typeof ref === 'string' ? ref : ref.id);

const ANY = 'Knowledge (Any)';
const FLAG = 'foundryvtt-swse';
let prompts = [];
/** Answers each choice dialog in turn; null is Cancel. */
const answer = (...answers) => { prompts = []; BackgroundChoiceDialog.prompt = async (options) => { prompts.push(options); assert.ok(answers.length, `unexpected prompt: ${options.title}`); return answers.shift(); }; };
const classSelection = (name) => { const c = [...ClassesDB.classes.values()].find((x) => x.name === name); return { id: c.id, name: c.name, system: c.system ?? {} }; };
function open({ cls = 'Soldier', actor = null } = {}) {
  const a = actor ?? Object.assign(character({ classes: [], items: [] }), { flags: {} });
  if (!actor) { a.system.skills = {}; a.system.progression = {}; }
  const session = new ProgressionSession({ actor: a, mode: 'chargen', subtype: 'actor' });
  session.draftSelections = { ...session.draftSelections, class: classSelection(cls) };
  const step = new BackgroundStep({ stepId: 'background' });
  step._allBackgrounds = all.map((b) => structuredClone(b));
  step._commitNormalized = async (_shell, key, value) => { session.draftSelections[key] = value; return true; };
  return { step, session, actor: a, shell: { actor: a, progressionSession: session, committedSelections: new Map(), mentor: {} } };
}
const setPath = (o, p, v) => { const k = p.split('.'); let n = o; for (const x of k.slice(0, -1)) n = n[x] ??= {}; n[k.at(-1)] = structuredClone(v); };
const apply = (actor, set) => { for (const [k, v] of Object.entries(set)) setPath(actor, k, v); return actor; };
const compile = (actor, session, mode) => F._compileMutationPlan({ mode, actor, progressionSession: session, sessionId: mode }, actor, {});
const finish = async (ctx) => apply(ctx.actor, (await compile(ctx.actor, ctx.session, 'chargen')).set);
async function levelUp(actor, cls) {
  const s = new ProgressionSession({ actor, mode: 'levelup', subtype: 'actor' });
  s.draftSelections = { ...s.draftSelections, class: classSelection(cls), skills: [], survey: { hpGain: 4, hpGainResolved: true } };
  return apply(actor, (await compile(actor, s, 'levelup')).set);
}
// Soldier has Knowledge (Tactics) of its own, so it says nothing about the background.
const OWN = 'knowledgeTactics';
const knowledge = (actor) => KNOWLEDGE_SKILL_KEYS.filter((k) => k !== OWN && actor.system.skills[k]?.classSkill === true);
const offered = (shell) => Object.create(SkillsStep.prototype)._getBackgroundSkillRefs(shell);

test('Academic: choosing Knowledge asks which one, and only that skill becomes a class skill', async () => {
  const ctx = open();
  answer([ANY], ['Knowledge (Physical Sciences)']);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  assert.equal(prompts.length, 2);
  assert.equal(prompts[1].choices.length, 7);
  assert.equal(prompts[1].requiredCount, 1);
  assert.equal(prompts[1].inputType, 'radio');
  assert.ok(prompts[1].choices.every((c) => c.checked === false), 'no Knowledge skill is picked for the player');
  assert.deepEqual(offered(ctx.shell), ['Knowledge (Physical Sciences)'], 'the Skills step is offered one skill');
  assert.equal(ctx.step.validate().isValid, true);
  await finish(ctx);
  assert.deepEqual(knowledge(ctx.actor), ['knowledgePhysicalSciences']);
  assert.deepEqual(ctx.actor.flags[FLAG].backgroundClassSkills, ['knowledgePhysicalSciences']);
  assert.notEqual(ctx.actor.system.skills.knowledgePhysicalSciences.trained, true, 'a class skill is not a trained skill');
  assert.deepEqual(ctx.actor.system.progression.classSkillSources.filter((e) => e.source === 'background').map((e) => [e.key, e.backgroundName]), [['knowledgePhysicalSciences', 'Academic']]);
});

test('every Knowledge skill can be named', async () => {
  const { skillDisplayLabel } = await import(`${S}utils/skill-normalization.js`);
  for (const key of KNOWLEDGE_SKILL_KEYS) {
    const ctx = open();
    answer([ANY], [skillDisplayLabel(key)]);
    await ctx.step.onItemCommitted('academic', ctx.shell);
    await finish(ctx);
    assert.deepEqual(ctx.actor.flags[FLAG].backgroundClassSkills, [key]);
    assert.equal(ctx.actor.system.skills[key].classSkill, true);
  }
});

test('Alderaan: Knowledge is one of the two picks', async () => {
  const ctx = open();
  answer([ANY, 'Treat Injury'], ['Knowledge (Galactic Lore)']);
  await ctx.step.onItemCommitted('alderaan', ctx.shell);
  await finish(ctx);
  assert.deepEqual([...ctx.actor.flags[FLAG].backgroundClassSkills].sort(), ['knowledgeGalacticLore', 'treatInjury']);
  assert.deepEqual(knowledge(ctx.actor), ['knowledgeGalacticLore']);
});

test('a pick without Knowledge asks nothing more and grants no Knowledge skill', async () => {
  const ctx = open();
  answer(['Persuasion']);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  assert.equal(prompts.length, 1);
  assert.deepEqual(knowledge(await finish(ctx)), []);
});

test('cancelling the Knowledge prompt changes nothing', async () => {
  const ctx = open();
  answer([ANY], null);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  assert.ok(!ctx.session.draftSelections.background);
  answer([ANY], ['Knowledge (Physical Sciences)'], [ANY], null);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  assert.deepEqual(offered(ctx.shell), ['Knowledge (Physical Sciences)'], 'the earlier pick stands');
});

test('changing the named skill or the background recalculates', async () => {
  const ctx = open();
  answer([ANY], ['Knowledge (Physical Sciences)'], [ANY], ['Knowledge (Technology)'], ['Treat Injury']);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  assert.equal(prompts[3].choices.find((c) => c.checked)?.value, 'Knowledge (Physical Sciences)', 'the previous pick is shown');
  assert.deepEqual(offered(ctx.shell), ['Knowledge (Technology)']);
  await ctx.step.onItemCommitted('military', ctx.shell);
  assert.deepEqual(offered(ctx.shell), ['Treat Injury']);
  assert.deepEqual(knowledge(await finish(ctx)), []);
});

test('the named skill survives reopening the step, reload and later level-ups', async () => {
  const ctx = open();
  answer([ANY], ['Knowledge (Life Sciences)']);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  const again = new BackgroundStep({ stepId: 'background' });
  BackgroundRegistry.getAll = async () => all;
  again._getSuggestedBackgrounds = async () => {}; again._restoreCustomBackgrounds = async () => {};
  ctx.session.draftSelections = JSON.parse(JSON.stringify(ctx.session.draftSelections));
  await again.onStepEnter(ctx.shell);
  assert.deepEqual(again._backgroundSkillChoices.academic, ['Knowledge (Life Sciences)']);
  assert.equal(again.validate().isValid, true);

  let actor = JSON.parse(JSON.stringify(await finish(ctx)));
  actor.items = character({ classes: [['Soldier', 1]], items: [] }).items;
  assert.deepEqual(SkillState.getBackgroundClassSkills(actor), ['knowledgeLifeSciences']);
  await levelUp(actor, 'Soldier'); await levelUp(actor, 'Soldier');
  assert.deepEqual(knowledge(actor), ['knowledgeLifeSciences']);
  assert.equal(actor.system.progression.classSkillSources.filter((e) => e.source === 'background').length, 1);
});

test('a draft that still holds the unnamed choice is stopped, never applied as seven or as none', async () => {
  const ctx = open();
  answer([ANY], ['Knowledge (Physical Sciences)']);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  const stale = JSON.parse(JSON.stringify(ctx.session.draftSelections).replaceAll('Knowledge (Physical Sciences)', ANY));
  ctx.step._backgroundSkillChoices.academic = [ANY];
  assert.equal(ctx.step.validate().isValid, false);
  assert.match(ctx.step.getBlockingIssues()[0], /Select Academic again and name one Knowledge skill/);
  const gate = assessChargenLegality({ draft: stale, actor: ctx.actor, subtype: 'actor', facts: {} });
  assert.ok(gate.issues.some((i) => i.code === 'CHARGEN_BACKGROUND_KNOWLEDGE_UNNAMED' && i.stepId === 'background'));
  const direct = await applyBg(ctx.actor, stale.pendingBackgroundContext);
  assert.equal(direct.success, false);
  assert.deepEqual(offered({ actor: ctx.actor, progressionSession: { currentPendingBackgroundContext: stale.pendingBackgroundContext } }), []);
  const nonheroic = await F._assessChargenEntitlements({ progressionSession: { draftSelections: stale, subtype: 'nonheroic' } }, ctx.actor);
  assert.equal(nonheroic.ok, false);
});

test('grant-all house rule: every listed skill, with the Knowledge skill still named', async () => {
  SETTINGS.backgroundSkillGrantMode = 'grant_all_listed_skills';
  try {
    const ctx = open();
    answer(['Knowledge (Bureaucracy)']);
    await ctx.step.onItemCommitted('academic', ctx.shell);
    assert.equal(prompts.length, 1, 'nothing to pick from the list');
    await finish(ctx);
    assert.deepEqual([...ctx.actor.flags[FLAG].backgroundClassSkills].sort(), ['knowledgeBureaucracy', 'persuasion', 'useComputer']);
    const military = open();
    answer();
    await military.step.onItemCommitted('military', military.shell);
    assert.deepEqual([...(await finish(military)).flags[FLAG].backgroundClassSkills].sort(), ['endurance', 'ride', 'treatInjury']);
  } finally { delete SETTINGS.backgroundSkillGrantMode; }
});

test('a character saved before the ruling keeps its Knowledge skills until its background is chosen again', async () => {
  const actor = Object.assign(character({ classes: [['Soldier', 1]], items: [] }), { flags: { [FLAG]: { backgroundLedger: { classSkills: { granted: [ANY] } }, backgroundClassSkills: [...KNOWLEDGE_SKILL_KEYS] } } });
  actor.system.skills = Object.fromEntries(KNOWLEDGE_SKILL_KEYS.map((k) => [k, { classSkill: true }])); actor.system.progression = {};
  await levelUp(actor, 'Soldier');
  assert.equal(knowledge(actor).length, 6, 'all but the one Soldier has anyway');
  const ctx = open({ actor });
  answer([ANY], ['Knowledge (Physical Sciences)']);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  const { mutations } = await applyBg(actor, ctx.session.draftSelections.pendingBackgroundContext);
  apply(actor, mutations);
  assert.deepEqual(knowledge(actor), ['knowledgePhysicalSciences']);
  assert.equal(actor.system.skills[OWN].classSkill, true, 'the class keeps its own');
});

test('a class that lists every Knowledge skill still grants all seven', async () => {
  const ctx = open({ cls: 'Scoundrel' });
  answer([ANY], ['Knowledge (Physical Sciences)']);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  assert.ok(prompts[1].choices.every((c) => c.hint === 'Already a class skill'));
  await finish(ctx);
  for (const key of KNOWLEDGE_SKILL_KEYS) assert.equal(ctx.actor.system.skills[key].classSkill, true, key);
});
