/** Drives the real Background step, plan compiler and materializer offline; the test only answers the choice dialogs. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './foundry-shim/globals.mjs';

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

const { character } = await import('./recon-fixture.mjs');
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

const records = JSON.parse(fs.readFileSync(new URL('../../data/backgrounds.json', import.meta.url), 'utf8'));
const all = Object.values(records.backgrounds ?? records).flat(3).flatMap((v) => (v?.id ? [v] : Object.values(v ?? {}).filter((x) => x?.id)));
const bg = (id) => structuredClone(all.find((b) => b.id === id));
BackgroundRegistry.ensureLoaded = async () => {};
BackgroundRegistry.resolve = async (ref) => bg(typeof ref === 'string' ? ref : ref.id);

const ANY = 'Knowledge (Any)';
const FLAG = 'foundryvtt-swse';
const prompts = [];
/** Answers each choice dialog in turn; null is Cancel. */
const answer = (...answers) => { prompts.length = 0; BackgroundChoiceDialog.prompt = async (options) => { prompts.push(options); assert.ok(answers.length, `unexpected prompt: ${options.title}`); return answers.shift(); }; };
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

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const mergeObject = (target, source) => { for (const [k, v] of Object.entries(source)) { if (isObject(v) && isObject(target[k])) mergeObject(target[k], v); else target[k] = structuredClone(v); } };
/** Like a Foundry document update: dotted paths, and object values MERGE into what is there (arrays replace). */
const foundryUpdate = (actor, set) => {
  for (const [path, value] of Object.entries(set)) {
    const keys = path.split('.'); const last = keys.pop();
    let node = actor; for (const key of keys) node = node[key] ??= {};
    if (isObject(value) && isObject(node[last])) mergeObject(node[last], value); else node[last] = structuredClone(value);
  }
  return actor;
};
/** Replaces a finished character's background through the real single-step plan. */
const replaceBackground = async (actor, id, ...answers) => {
  const ctx = open({ actor });
  answer(...answers);
  await ctx.step.onItemCommitted(id, ctx.shell);
  return foundryUpdate(actor, await F._compileSingleStepBackgroundSet(actor, ctx.session.draftSelections));
};

export { ANY, BackgroundRegistry, BackgroundStep, F, FLAG, KNOWLEDGE_SKILL_KEYS, OWN, S, SETTINGS, SkillState, all, answer, apply, applyBg, assessChargenLegality, character, finish, foundryUpdate, knowledge, levelUp, offered, open, prompts, replaceBackground };
