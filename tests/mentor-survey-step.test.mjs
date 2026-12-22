// Step-level checks: the real Foundry step classes driven by a fake shell/session (no Foundry runtime).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
registerFoundryPathLoader();
installFoundryShimGlobals({ game: { items: [], user: { isGM: true }, settings: { get: () => true, settings: new Map() } } });
globalThis.window = globalThis.window ?? { addEventListener: () => {}, removeEventListener: () => {} };
globalThis.localStorage = globalThis.localStorage ?? { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.document = globalThis.document ?? { readyState: 'complete', addEventListener: () => {}, removeEventListener: () => {}, activeElement: null };
globalThis.HTMLElement = globalThis.HTMLElement ?? class FakeHTMLElement {};
globalThis.Element = globalThis.Element ?? globalThis.HTMLElement;
globalThis.foundry.applications = globalThis.foundry.applications ?? {
  api: { ApplicationV2: class ApplicationV2Stub { async close() { return this; } }, HandlebarsApplicationMixin: (Base) => class extends Base {}, DocumentSheetV2: class {}, DialogV2: class {} },
  handlebars: { renderTemplate: async () => '' }, ux: { TextEditor: { implementation: { enrichHTML: async (v) => v } } },
};
globalThis.fetch = async (url) => {
  const rel = String(url).replace(/^\/?systems\/foundryvtt-swse\//, '');
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) return { ok: false, json: async () => { throw new Error(`404 ${rel}`); } };
  return { ok: true, json: async () => JSON.parse(fs.readFileSync(file, 'utf8')) };
};
const { MentorSurveyStep, MulticlassSurveyStep, PrestigeSurveyStep } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/steps/mentor-survey-step.js');
const { buildSurveyLedgerPatch } = await import('/systems/foundryvtt-swse/scripts/mentor/mentor-survey-v2/finalization.js');

function fakeShell({ cls, actorClasses = {}, species = null }) {
  const store = {};
  const items = Object.entries(actorClasses).map(([name, level]) => ({ type: 'class', name, id: name, system: { level } }));
  return {
    element: null, actor: { items, system: { skills: {} }, flags: {} },
    renders: [],
    requestRender(o) { this.renders.push(o.reason); },
    progressionSession: {
      sessionId: 'levelup-test-1',
      getSelection: (k) => (k === 'class' ? { name: cls } : k === 'species' ? species : store[k] ?? null),
      commitSelection: (stepId, k, v) => { store[k] = JSON.parse(JSON.stringify(v)); return true; },
      store,
    },
  };
}
const click = (step, shell, action, ds) => step.handleAction(action, { preventDefault() {} }, { dataset: ds }, shell);

test('MC-03 MulticlassSurveyStep runs a real Noble->Jedi session: render data, answers, commit staged in the session only', async () => {
  const shell = fakeShell({ cls: 'Jedi', actorClasses: { Noble: 3 } });
  const step = new MulticlassSurveyStep({ stepId: 'base-class-survey' });
  await step.onStepEnter(shell);
  let d = await step.getStepData({ shell });
  assert.equal(d.phase, 'question'); assert.equal(d.preview, true); assert.equal(d.view.questionId, 'q1'); assert.equal(d.view.options.length, 6);
  assert.equal(d.title, 'What do you want from this new training?');
  assert.deepEqual(Object.keys(shell.progressionSession.store.mentorSurvey.drafts), ['multiclass:jedi']);
  await click(step, shell, 'msurvey-choose', { questionId: 'q1', optionId: d.view.options[0].optionId, seq: String(d.seq) });
  d = await step.getStepData({ shell }); assert.equal(d.view.questionId, 'q2');
  assert.deepEqual(d.view.options.map((o) => o.optionId), ['mc.q2.alt', 'mc.q2.undecided'], 'no evidence-backed strength in this fixture: only E and F');
  await click(step, shell, 'msurvey-choose', { questionId: 'q2', optionId: 'mc.q2.undecided', seq: String(d.seq) });
  d = await step.getStepData({ shell }); assert.equal(d.view.questionId, 'q3');
  // a duplicate click with the same token changes nothing
  const before = JSON.stringify(shell.progressionSession.store.mentorSurvey);
  await click(step, shell, 'msurvey-choose', { questionId: 'q1', optionId: 'mc.jedi.q1.noble.02', seq: '1' });
  assert.equal(JSON.stringify(shell.progressionSession.store.mentorSurvey), before);
  await click(step, shell, 'msurvey-choose', { questionId: 'q3', optionId: 'mc.q3.swim', seq: String(d.seq) });
  d = await step.getStepData({ shell }); assert.equal(d.view.questionId, 'q4');
  await click(step, shell, 'msurvey-choose', { questionId: 'q4', optionId: d.view.options[0].optionId, seq: String(d.seq) });
  d = await step.getStepData({ shell }); assert.equal(d.view.questionId, 'q5');
  await click(step, shell, 'msurvey-choose', { questionId: 'q5', optionId: d.view.options[0].optionId, seq: String(d.seq) });
  d = await step.getStepData({ shell }); assert.equal(d.view.questionId, 'q6'); assert.equal(d.questionNumber, 6); assert.equal(d.totalQuestions, 6, 'Q2 counts; NOT/AM are inner stages of Q6');
  assert.ok(d.view.situation.length > 40, 'Q6 shows the composed Mentor reading');
  await click(step, shell, 'msurvey-choose', { questionId: 'q6', optionId: 'mc.q6.choice.a', seq: String(d.seq) });
  d = await step.getStepData({ shell }); assert.equal(d.phase, 'ready');
  assert.equal(shell.actor.flags['foundryvtt-swse'], undefined, 'nothing is written to the actor by the step');
  assert.deepEqual(step.getSelection(), { selected: [], count: 0, isComplete: false });
  await click(step, shell, 'msurvey-finish', { seq: String(d.seq) });
  assert.equal(step.getSelection().isComplete, true);
  const patch = buildSurveyLedgerPatch({ actor: shell.actor, selection: shell.progressionSession.store.mentorSurvey, transactionId: shell.progressionSession.sessionId, level: 4, completedAt: 'now' });
  const ev = patch['flags.foundryvtt-swse.mentorSurvey.events'];
  assert.equal(ev[0].typed.declaredClassInvestmentDepth, 'swim'); assert.equal(ev[0].scopeId, 'jedi'); assert.deepEqual(ev.map((e) => e.type), ['survey_completed', 'reflection_snapshot']);
  assert.ok(shell.renders.length > 0);
});

test('MC-04/SV-09 step offers the origin lens for two prior foundation classes, and shows nothing for a further level in a held class', async () => {
  const many = fakeShell({ cls: 'Jedi', actorClasses: { Noble: 2, Scout: 2 } });
  const s1 = new MulticlassSurveyStep({ stepId: 'base-class-survey' }); await s1.onStepEnter(many);
  const dm = await s1.getStepData({ shell: many });
  assert.equal(dm.phase, 'question'); assert.equal(dm.view.questionId, 'q0'); assert.equal(dm.questionNumber, null); assert.equal(dm.totalQuestions, 6, 'the origin lens is not counted');
  await click(s1, many, 'msurvey-choose', { questionId: 'q0', optionId: 'mc.origin.noble', seq: String(dm.seq) });
  assert.equal((await s1.getStepData({ shell: many })).view.questionId, 'q1');
  const further = fakeShell({ cls: 'Noble', actorClasses: { Noble: 2, Soldier: 1 } });
  const s2 = new MulticlassSurveyStep({ stepId: 'base-class-survey' }); await s2.onStepEnter(further);
  assert.equal((await s2.getStepData({ shell: further })).phase, 'unavailable', 'a further level in a held class is not a new class');
});

test('SV-13 the L1 and multiclass drafts merge into one session value without overwriting each other', async () => {
  const shell = fakeShell({ cls: 'Jedi', actorClasses: { Noble: 3 }, species: { name: 'Human' } });
  const l1 = new MentorSurveyStep({ stepId: 'l1-survey' }); await l1.onStepEnter(shell);
  const mc = new MulticlassSurveyStep({ stepId: 'base-class-survey' }); await mc.onStepEnter(shell);
  assert.deepEqual(Object.keys(shell.progressionSession.store.mentorSurvey.drafts).sort(), ['l1', 'multiclass:jedi']);
});

test('SV-01/MC-13 multiclass cutover: legacy step/definitions are deleted, node and session wiring use the single mentorSurvey key', () => {
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  for (const gone of ['scripts/apps/progression-framework/steps/base-class-survey-step.js', 'scripts/apps/progression-framework/steps/legacy-class-survey-step-base.js', 'scripts/mentor/mentor-survey/base-class-survey-definitions.js']) assert.ok(!fs.existsSync(path.join(ROOT, gone)), gone);
  assert.match(read('scripts/apps/progression-framework/registries/node-descriptor-mapper.js'), /'base-class-survey': MulticlassSurveyStep/);
  assert.match(read('scripts/engine/progression/registries/progression-node-definitions.js'), /nodeId: 'base-class-survey'[\s\S]*?selectionKey: 'mentorSurvey'/);
  const session = read('scripts/apps/progression-framework/shell/progression-session.js');
  assert.ok(!/classSurveys|classSurveyDrafts/.test(session));
  const fin = read('scripts/apps/progression-framework/shell/progression-finalizer.js');
  assert.ok(!/classSurveyResponses|classSurveyBias|classSurveyIntentBiases|progression\.classSurveys/.test(fin), 'legacy class-survey stores are no longer written');
  assert.match(fin, /buildSurveyLedgerPatch\(\{[\s\S]*?selections\.mentorSurvey/);
  assert.match(read('scripts/apps/progression-framework/shell/active-step-computer.js'), /multiclassTrigger/);
  for (const f of ['suggestion-context-builder', 'suggestion-context-adapter', 'build-signals-normalizer']) {
    const p = f === 'suggestion-context-builder' ? 'scripts/engine/progression/suggestion/' : 'scripts/engine/progression/forecast/';
    assert.ok(!/classSurvey(Responses|IntentBiases)|classSurveys/.test(read(`${p}${f}.js`)), f);
  }
});

test('PR-03 PrestigeSurveyStep runs a real Ace Pilot acquisition: Q1 browse, routed Q3, depth, purposes; commit staged in the session only', async () => {
  const shell = fakeShell({ cls: 'Ace Pilot', actorClasses: { Scout: 6 } });
  const step = new PrestigeSurveyStep({ stepId: 'prestige-survey' });
  await step.onStepEnter(shell);
  let d = await step.getStepData({ shell });
  assert.equal(d.phase, 'question'); assert.equal(d.view.questionId, 'q1'); assert.equal(d.questionNumber, 1);
  assert.equal(d.view.options.length, 7, 'Q1 browse page: six substantive answers plus the neutral answer, source order, no ranking claim'); assert.equal(d.view.page.hasMore, true);
  await click(step, shell, 'msurvey-more', { questionId: 'q1', seq: String(d.seq) });
  d = await step.getStepData({ shell }); assert.equal(d.view.questionId, 'q1'); assert.equal(d.view.page.index, 1);
  await click(step, shell, 'msurvey-choose', { questionId: 'q1', optionId: d.view.options[0].optionId, seq: String(d.seq) });
  d = await step.getStepData({ shell }); assert.equal(d.view.questionId, 'q2');
  assert.deepEqual(d.view.options.map((o) => o.optionId), ['pr.ace_pilot.q2.alt', 'pr.ace_pilot.q2.undecided'], 'no evidence-backed strength in this fixture: only E and F');
  await click(step, shell, 'msurvey-choose', { questionId: 'q2', optionId: 'pr.ace_pilot.q2.alt', seq: String(d.seq) });
  d = await step.getStepData({ shell }); assert.equal(d.view.questionId, 'q3'); assert.equal(d.view.options.length, 5); assert.ok(d.view.situation);
  await click(step, shell, 'msurvey-choose', { questionId: 'q3', optionId: d.view.options[1].optionId, seq: String(d.seq) });
  d = await step.getStepData({ shell });
  assert.equal(d.neutralFrame, false); assert.notEqual(d.mentorName, 'Reflection', 'Q1-Q5 keep the normal Mentor presentation');
  assert.equal(d.view.questionId, 'q4'); assert.equal(d.title, 'What does this achievement mean to you?');
  assert.equal(d.questionNumber, 4); assert.equal(d.totalQuestions, 6, 'Q5 second purpose is an inner stage, not a seventh question');
  await click(step, shell, 'msurvey-choose', { questionId: 'q4', optionId: 'pr.q4.swim', seq: String(d.seq) });
  d = await step.getStepData({ shell }); assert.equal(d.view.questionId, 'q5'); assert.equal(d.view.options.length, 7);
  await click(step, shell, 'msurvey-choose', { questionId: 'q5', optionId: 'pr.ace_pilot.q5.calling', seq: String(d.seq) });
  d = await step.getStepData({ shell }); assert.equal(d.view.questionId, 'q5b'); assert.equal(d.questionNumber, 5);
  await click(step, shell, 'msurvey-choose', { questionId: 'q5b', optionId: 'pr.ace_pilot.q5b.decline', seq: String(d.seq) });
  d = await step.getStepData({ shell }); assert.equal(d.view.questionId, 'q6'); assert.equal(d.questionNumber, 6);
  assert.ok(d.view.neutralFrame === true && d.view.surveyKind === 'prestige', 'the shared reflection with the neutral, unattributed frame');
  assert.equal(d.neutralFrame, true); assert.equal(d.mentorName, 'Reflection'); assert.equal(d.mentorTitle, null); assert.equal(d.mentorPortraitMarkup, '', 'no Mentor portrait on the unattributed frame');
  await click(step, shell, 'msurvey-choose', { questionId: 'q6', optionId: 'mc.q6.choice.a', seq: String(d.seq) });
  d = await step.getStepData({ shell }); assert.equal(d.phase, 'ready');
  await click(step, shell, 'msurvey-finish', { seq: String(d.seq) });
  const ev = buildSurveyLedgerPatch({ actor: shell.actor, selection: shell.progressionSession.store.mentorSurvey, transactionId: 'levelup-ap', level: 9, completedAt: 'now' })['flags.foundryvtt-swse.mentorSurvey.events'];
  const done = ev.find((e) => e.type === 'survey_completed');
  assert.match(done.typed.classDiscoverySourceId, /^AP-Q1-/); assert.match(done.typed.responsibilityScene, /^AP-Q3-S0[1-5]$/); assert.match(done.typed.responsibilityLetter, /^[A-E]$/);
  assert.equal(done.typed.declaredPrestigeDepth, 'swim'); assert.equal(done.typed.primaryPurpose, 'calling');
  assert.equal(done.coverage.complete, true, 'all six questions were asked and answered through the shared components');
  assert.deepEqual(done.coverage.unavailable, []);
  assert.equal(shell.actor.flags['foundryvtt-swse'], undefined);
});

test('PR-03 a prestige class that is already held, or a foundation class, shows nothing', async () => {
  for (const [cls, owned] of [['Ace Pilot', { 'Ace Pilot': 3 }], ['Jedi', { Noble: 2 }]]) {
    const shell = fakeShell({ cls, actorClasses: owned });
    const step = new PrestigeSurveyStep({ stepId: 'prestige-survey' }); await step.onStepEnter(shell);
    assert.equal((await step.getStepData({ shell })).phase, 'unavailable'); assert.equal(shell.progressionSession.store.mentorSurvey, undefined);
  }
});

test('SV-01/PR-01 prestige cutover: the legacy four-question survey, its pruning arithmetic and every legacy survey module are gone', () => {
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  assert.ok(!fs.existsSync(path.join(ROOT, 'scripts/mentor/mentor-survey')), 'legacy scripts/mentor/mentor-survey directory');
  for (const gone of ['scripts/apps/progression-framework/steps/prestige-survey-step.js', 'scripts/mentor/mentor-survey.js', 'scripts/apps/mentor/mentor-survey.js', 'templates/apps/progression-framework/steps/l1-survey-work-surface.hbs']) assert.ok(!fs.existsSync(path.join(ROOT, gone)), gone);
  const all = [];
  (function walk(d) { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const rel = `${d}/${e.name}`; if (e.isDirectory()) walk(rel); else if (/\.(js|mjs)$/.test(e.name)) all.push(rel); } })('scripts');
  const offenders = all.filter((f) => /mergePrestigeBias|pruneWeight|oldIdentityRetention|prestigeWeight|prestigeMeaning|profileReading/.test(read(f)));
  assert.deepEqual(offenders, [], 'no file carries the retired weighted-pruning prestige arithmetic');
  assert.match(read('scripts/apps/progression-framework/registries/node-descriptor-mapper.js'), /'prestige-survey': PrestigeSurveyStep/);
  assert.match(read('scripts/apps/progression-framework/levelup-shell.js'), /PrestigeSurveyStep \} from '\.\/steps\/mentor-survey-step\.js'/);
  assert.match(read('scripts/engine/progression/registries/progression-node-definitions.js'), /nodeId: 'prestige-survey'[\s\S]*?selectionKey: 'mentorSurvey'/);
  const fin = read('scripts/apps/progression-framework/shell/progression-finalizer.js');
  assert.ok(!/prestigeSurveyResponses|progression\.prestigeSurveys|mergedBias/.test(fin), 'legacy prestige stores are no longer written');
  assert.ok(!/prestigeSurvey/.test(read('scripts/apps/progression-framework/shell/progression-session.js')));
  assert.match(read('scripts/apps/progression-framework/shell/active-step-computer.js'), /prestigeTrigger/);
  const sys = JSON.parse(read('system.json')); assert.ok(sys.styles.includes('styles/progression-framework/steps/mentor-survey-step.css'), 'shared survey styles still shipped for the V2 template');
});


test('SV-18 the work-surface template drops the Mentor portrait, scan, voice-keyed text and "Mentor Interview" heading when the frame is neutral, and keeps them otherwise', () => {
  const t = fs.readFileSync(path.join(ROOT, 'templates/apps/progression-framework/steps/mentor-survey-work-surface.hbs'), 'utf8');
  assert.match(t, /\{\{#unless neutralFrame\}\}\{\{\{mentorPortraitMarkup\}\}\}[\s\S]*?mentor-scan[\s\S]*?\{\{\/unless\}\}/);
  // Owner direction 2026-12-21: the "Mentor Interview" eyebrow is gone from the player-facing surface (the neutral frame is still
  // labelled "Reflection" through the nameplate, and preview provenance stays in the details panel + GM flag).
  assert.doesNotMatch(t, /Mentor Interview/);
  const src = fs.readFileSync(path.join(ROOT, 'scripts/apps/progression-framework/steps/mentor-survey-step.js'), 'utf8');
  assert.match(src, /if \(v\.view\?\.neutralFrame === true\) return;[^\n]*\n\s*const key =/, 'the Mentor-keyed Aurebesh translation sidecar is skipped for the neutral frame');
});


// ---------------------------------------------------------------------------------------------------------------------------
// Compact layout + footer Next (owner direction 2026-12-21)
// ---------------------------------------------------------------------------------------------------------------------------
test('SV-30 compact header: small upper-right portrait, centred smaller title, no eyebrow/subtitle, answers unchanged', () => {
  const t = fs.readFileSync(path.join(ROOT, 'templates/apps/progression-framework/steps/mentor-survey-work-surface.hbs'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'styles/progression-framework/steps/mentor-survey-step.css'), 'utf8');
  assert.ok(t.indexOf('prog-l1-survey-stage__title') < t.indexOf('prog-l1-survey-stage__mentor-frame'), 'title column first, portrait to its right');
  assert.ok(t.indexOf('prog-l1-survey-stage__mentor-frame') < t.indexOf('prog-l1-survey-stage__dialogue-panel'), 'dialogue below the header');
  assert.doesNotMatch(t, /prog-l1-survey-stage__eyebrow/);
  assert.doesNotMatch(t, /Optional\. You can skip any question/);
  assert.doesNotMatch(t, /msurvey-skip-survey/, 'whole-interview skip is the footer Next with a confirmation');
  assert.match(t, /class="prog-l1-survey-stage__skip-link" data-action="msurvey-skip-question"[^>]*>Prefer not to answer</);
  assert.match(t, /data-action="msurvey-back"[^>]*>Previous question</);
  assert.match(t, /\{\{#if preview\}\}\{\{#if isGM\}\}<span class="prog-l1-survey-stage__preview-flag"/, 'preview provenance: GM flag');
  // the answer markup itself is untouched: same classes, same label span, no added index/letter labels
  assert.match(t, /<button type="button" class="prog-l1-survey-stage__choice \{\{#if \(eq this\.optionId \.\.\/selectedOptionId\)\}\}is-selected\{\{\/if\}\}"/);
  assert.doesNotMatch(t, /choice-index/);
  const tail = css.slice(css.indexOf('Compact interview layout'));
  assert.match(tail, /\.prog-l1-survey-stage__mentor-portrait \{[^}]*width: clamp\(125px, 8vw, 150px\);[^}]*max-height: 176px;/s);
  assert.match(tail, /\.prog-l1-survey-stage__mentor-frame \{[^}]*min-height: 0;/s);
  assert.match(tail, /\.prog-l1-survey-stage__title \{[^}]*font-size: clamp\(22px, 1\.8vw, 28px\);[^}]*text-align: center;/s);
  const details = fs.readFileSync(path.join(ROOT, 'templates/apps/progression-framework/steps/mentor-survey-details.hbs'), 'utf8');
  assert.match(details, /Editorial preview:/, 'provenance still shown in the details panel');
});

test('SV-31 footer Next: unfinished -> confirm (No stays, Yes skips with no intent); ready -> finish; complete/skipped -> no prompt', async () => {
  const shell = fakeShell({ cls: 'Jedi', actorClasses: { Noble: 3 } });
  const step = new MulticlassSurveyStep({ stepId: 'base-class-survey' });
  await step.onStepEnter(shell);
  let prompts = 0; let answer = false;
  step._confirmSkipInterview = async () => { prompts += 1; return answer; };
  let d = await step.getStepData({ shell });
  assert.equal(d.phase, 'question');
  await click(step, shell, 'msurvey-choose', { questionId: 'q1', optionId: d.view.options[0].optionId, seq: String(d.seq) });
  const before = JSON.stringify(shell.progressionSession.store.mentorSurvey);
  assert.equal(await step.beforeAdvance(shell), false, 'No / dismiss keeps the player here');
  assert.equal(prompts, 1);
  assert.equal(JSON.stringify(shell.progressionSession.store.mentorSurvey), before, 'cancel changes nothing');
  answer = true;
  assert.equal(await step.beforeAdvance(shell), true, 'Yes advances');
  d = await step.getStepData({ shell });
  assert.equal(d.phase, 'skipped');
  assert.equal(step.getSelection().isComplete, false, 'a skipped interview stages no commit');
  const patch = buildSurveyLedgerPatch({ actor: shell.actor, selection: shell.progressionSession.store.mentorSurvey, transactionId: 's', level: 4, completedAt: 'now' });
  assert.equal((patch['flags.foundryvtt-swse.mentorSurvey.events'] || []).some((e) => e.type === 'survey_completed'), false, 'no survey intent recorded');
  assert.equal(await step.beforeAdvance(shell), true); assert.equal(prompts, 2, 'already skipped: no further prompt');

  // ready -> finish through the controller
  const s2 = fakeShell({ cls: 'Jedi', actorClasses: { Noble: 3 } });
  const st2 = new MulticlassSurveyStep({ stepId: 'base-class-survey' });
  await st2.onStepEnter(s2);
  let p2 = 0; st2._confirmSkipInterview = async () => { p2 += 1; return false; };
  for (let i = 0; i < 12; i++) {
    const v = await st2.getStepData({ shell: s2 });
    if (v.phase !== 'question') break;
    const opt = v.view.options.find((o) => /undecided/.test(o.optionId)) ?? v.view.options[0];
    await click(st2, s2, 'msurvey-choose', { questionId: v.view.questionId, optionId: opt.optionId, seq: String(v.seq) });
  }
  assert.equal((await st2.getStepData({ shell: s2 })).phase, 'ready');
  assert.equal(await st2.beforeAdvance(s2), true);
  assert.equal(p2, 0, 'no skip prompt for a finished interview');
  assert.equal(st2.getSelection().isComplete, true, 'finish() staged the commit record');
  const staged = JSON.stringify(s2.progressionSession.store.mentorSurvey);
  assert.equal(await st2.beforeAdvance(s2), true, 'complete: advance without prompt');
  assert.equal(JSON.stringify(s2.progressionSession.store.mentorSurvey), staged, 'no duplicate commit');
});

test('SV-32 the shell asks the step before advancing (inside single-flight Next), and survey reveal is fast', async () => {
  const shellSrc = fs.readFileSync(path.join(ROOT, 'scripts/apps/progression-framework/shell/progression-shell.js'), 'utf8');
  const impl = shellSrc.slice(shellSrc.indexOf('async _onNextStepImpl('), shellSrc.indexOf('async _onNextStepImpl(') + 4000);
  assert.ok(impl.indexOf('beforeAdvance') > 0 && impl.indexOf('beforeAdvance') < impl.indexOf('onStepExit(this'), 'hook runs before the step is left');
  const step = fs.readFileSync(path.join(ROOT, 'scripts/apps/progression-framework/steps/mentor-survey-step.js'), 'utf8');
  assert.match(step, /export const SURVEY_REVEAL_MS = 600;/);
  assert.match(step, /shell\.modals\.confirm\(\{\s*title: 'Skip the Mentor Interview\?'/);
  assert.match(step, /cancelLabel: 'Stay in Interview'/); assert.match(step, /confirmLabel: 'Skip Interview'/);
  assert.doesNotMatch(step, /DialogV2/, 'no separate Foundry window');
  const tr = fs.readFileSync(path.join(ROOT, 'scripts/ui/dialogue/aurebesh-translator.js'), 'utf8');
  assert.match(tr, /static _pacing\(config, glyphCount, durationMs\)/);
});

test('SV-33 the dialogue uses a wide responsive column (all survey variants share this template and stylesheet)', () => {
  const css = fs.readFileSync(path.join(ROOT, 'styles/progression-framework/steps/mentor-survey-step.css'), 'utf8');
  const rule = css.match(/\.prog-l1-survey-stage__dialogue-text \{([^}]*)\}/)[1];
  assert.match(rule, /width: 100%;/);
  assert.match(rule, /max-width: min\(100%, 1200px\);/, 'wide on desktop, never wider than the panel');
  assert.match(rule, /line-height: 1\.5;/);
  assert.doesNotMatch(css, /max-width: 880px/);
  assert.match(css, /\.prog-l1-survey-stage__question-block \{[^}]*width: 100%;[^}]*min-width: 0;/);
  const choice = css.match(/\.prog-l1-survey-stage__choice \{([^}]*)\}/)[1];
  assert.match(choice, /width: 100%;/, 'answers stay full width');
  for (const Step of [MentorSurveyStep, MulticlassSurveyStep, PrestigeSurveyStep]) {
    assert.match(new Step({ stepId: 'x' }).renderWorkSurface({}).template, /mentor-survey-work-surface\.hbs$/);
  }
});
