/**
 * "Back to Character Setup" from the Galactic Profile gallery (offline; real ChargenShell step routing, real IntroStep
 * plugin, real ProgressionShell step activation, real ProgressionSession; not FOUNDRY_TESTED — no DOM render or animation).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession } from './helpers/session-harness.mjs';
import { installPackShim, installFetchShim } from './helpers/pack-shim.mjs';

installPackShim();
installFetchShim();
globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {};
globalThis.document.addEventListener ??= () => {}; globalThis.document.removeEventListener ??= () => {}; globalThis.document.readyState ??= 'complete';
globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };
for (const l of ['log', 'info', 'debug', 'warn']) console[l] = () => {};
const { ChargenShell } = await import('../scripts/apps/progression-framework/chargen-shell.js');
const { returnToCharacterSetup } = await import('../scripts/apps/progression-framework/steps/galactic-profile-step.js');
const { SessionStorage } = await import('../scripts/apps/progression-framework/shell/session-storage.js');

/** A ChargenShell with the real routing/_initializeSteps/_activateStep; only UI subsystems are inert. */
async function bootShell(subtype = 'actor') {
  const session = await createSession(subtype);
  const actor = { id: 'a', name: 'New', type: subtype === 'droid' ? 'droid' : 'character', items: [], system: { level: 0, skills: {}, attributes: {}, abilities: {}, ...(subtype === 'droid' ? { isDroid: true } : {}) }, flags: {}, img: 'x' };
  const shell = Object.create(ChargenShell.prototype);
  const calls = { init: 0, persist: 0, renders: 0 };
  Object.assign(shell, {
    actor, mode: 'chargen', progressionSession: session, options: {}, steps: [], stepPlugins: new Map(), currentStepIndex: 0, _targetStepId: null,
    _conditionalResolver: { resolveForContext: async () => [] }, utilityBar: { setConfig() {} }, mentor: {}, _stepActivationToken: 0,
    invalidateStepData() {}, _syncLegacyCommittedSelectionsFromSession() {}, _syncMentorForStep() {}, _presentStepPluginGuidance() {},
    requestMentorRecommendation() {}, _syncAskMentorState() {}, mentorRecommendations: { reset() {} },
    requestRender() { calls.renders += 1; }, _persistSessionSnapshot: async () => { calls.persist += 1; },
  });
  const realInit = ChargenShell.prototype._initializeSteps;
  shell._initializeSteps = async function () { calls.init += 1; return realInit.call(this); };
  await shell._initializeSteps();
  await shell._activateStep(shell.steps.findIndex(d => d.stepId === 'intro'), { source: 'test-open' });
  return { shell, session, actor, calls };
}
const intro = shell => shell.stepPlugins.get('intro');
const stopIntro = async shell => { await intro(shell)?.onStepExit?.(shell); };
/** The intro's own Galactic Profile handler state change (intro-step.js, `[data-role="intro-galactic-profile"]`). */
async function openGallery(shell) {
  intro(shell)._skipIntro();   // the player saw the completed splash
  shell.progressionSession.profilePickerMode = true;
  shell.progressionSession.profileStepsComplete = false;
  shell.progressionSession.profileSelection ??= {};
  shell.currentStepIndex = 0;
  shell._targetStepId = 'profile-archetype';
  await stopIntro(shell);
  await shell._initializeSteps();
  await shell._activateStep(shell.steps.findIndex(d => d.stepId === 'profile-archetype'), { source: 'test-gallery' });
}

test('1-2. gallery -> Back -> the completed splash (no replay); Continue leads into normal chargen', async () => {
  const { shell, session, actor } = await bootShell('actor');
  const actorBefore = JSON.stringify(actor); const draftBefore = JSON.stringify(session.draftSelections);
  await openGallery(shell);
  assert.ok(shell.steps.some(d => d.stepId === 'profile-archetype'));
  const r = await returnToCharacterSetup(shell);
  assert.deepEqual(r, { ok: true });
  assert.equal(shell.steps[shell.currentStepIndex].stepId, 'intro');
  const plugin = intro(shell);
  assert.equal(plugin._complete, true, 'completed splash');
  assert.equal(plugin._localizedMode, true, 'translated');
  assert.equal(plugin._state, 'complete-awaiting-click');
  assert.equal(plugin._animationSequenceStarted, true, 'afterRender will not start the cinematic');
  assert.equal(plugin._actorV2StageIndex, 7, 'final actor-v2 stage');
  assert.equal(shell._introReturnCompleted, false, 'one-shot flag consumed');
  assert.equal(session.profilePickerMode, false);
  assert.equal(shell.steps.some(d => d.stepId.startsWith('profile-')), false, 'profile steps removed');
  assert.equal(shell.steps[shell.currentStepIndex + 1].stepId, 'species', 'Continue goes to the first normal chargen step');
  assert.equal(JSON.stringify(actor), actorBefore, 'no actor mutation');
  assert.equal(JSON.stringify(session.draftSelections), draftBefore, 'no draft change');
  await stopIntro(shell);
});

test('3. Back -> Galactic Profiles again works', async () => {
  const { shell } = await bootShell('actor');
  await openGallery(shell);
  await returnToCharacterSetup(shell);
  await openGallery(shell);
  assert.equal(shell.steps[shell.currentStepIndex].stepId, 'profile-archetype');
  await returnToCharacterSetup(shell);
  assert.equal(shell.steps[shell.currentStepIndex].stepId, 'intro');
  await stopIntro(shell);
});

test('4. a previewed (not applied) profile leaks nothing into manual chargen', async () => {
  const { shell, session } = await bootShell('actor');
  const draftBefore = JSON.stringify(session.draftSelections);
  await openGallery(shell);
  session.profileSelection.templateId = 'noble_leader'; session.profileSelection.classId = 'noble';
  session.updateMentorContext({ mentorId: 'Noble', mentorKey: 'Noble', className: 'Noble', source: 'class-selection', confidence: 0.98, reason: 'galactic profile class selection', fallback: false }, { force: true });
  await returnToCharacterSetup(shell);
  assert.deepEqual(session.profileSelection, {}, 'picker preview cleared');
  assert.notEqual(session.mentorContext?.reason, 'galactic profile class selection', 'preview mentor dropped');
  assert.equal(JSON.stringify(session.draftSelections), draftBefore, 'no preset selection in the manual draft');
  await stopIntro(shell);
});

test('5. droid chargen returns to the completed droid splash', async () => {
  const { shell, session } = await bootShell('droid');
  await openGallery(shell);
  assert.deepEqual(await returnToCharacterSetup(shell), { ok: true });
  const plugin = intro(shell);
  assert.equal(plugin._isDroidIntro, true);
  assert.equal(plugin._complete, true);
  assert.equal(plugin._droidV2StageIndex, 6, 'final droid-v2 stage');
  assert.equal(session.subtype, 'droid', 'subtype preserved');
  assert.equal(shell.steps.some(d => d.stepId.startsWith('profile-')), false);
  await stopIntro(shell);
});

test('6. rapid repeated clicks cause one transition and one step rebuild', async () => {
  const { shell, calls } = await bootShell('actor');
  await openGallery(shell);
  const before = calls.init;
  const [a, b] = await Promise.all([returnToCharacterSetup(shell), returnToCharacterSetup(shell)]);
  assert.deepEqual([a.ok, b.code], [true, 'IN_PROGRESS']);
  assert.equal(calls.init - before, 1);
  await stopIntro(shell);
});

test('7. save/reload does not re-enable the picker (picker state is not persisted)', async () => {
  const { shell, session } = await bootShell('actor');
  await openGallery(shell);
  await returnToCharacterSetup(shell);
  const fresh = await createSession('actor');
  SessionStorage.restoreIntoSession(fresh, JSON.parse(JSON.stringify(SessionStorage._compileSessionData(session, 'chargen'))));
  assert.notEqual(fresh.profilePickerMode, true);
  assert.equal(fresh.draftSelections.profileApplication ?? null, null);
  await stopIntro(shell);
});

test('8. an applied profile is never discarded from the gallery; a failed return restores the picker', async () => {
  const { shell, session } = await bootShell('actor');
  await openGallery(shell);
  session.draftSelections.profileApplication = { profileId: 'noble_leader', owned: {} };
  assert.equal((await returnToCharacterSetup(shell)).code, 'PROFILE_APPLIED');
  assert.equal(session.profilePickerMode, true);
  assert.equal(shell.steps[shell.currentStepIndex].stepId, 'profile-archetype');
  session.draftSelections.profileApplication = null;

  let fail = true;
  const realInit = shell._initializeSteps;
  shell._initializeSteps = async function () { if (fail) { fail = false; throw new Error('boom'); } return realInit.call(this); };
  session.profileSelection.templateId = 'scout_sniper';
  const r = await returnToCharacterSetup(shell);
  assert.equal(r.code, 'NAVIGATION_FAILED');
  assert.equal(session.profilePickerMode, true, 'picker state restored');
  assert.equal(session.profileSelection.templateId, 'scout_sniper');
  assert.equal(shell._introReturnCompleted, false);
  assert.equal(shell.steps[shell.currentStepIndex].stepId, 'profile-archetype', 'gallery re-entered');
});

test('9. the first gallery page carries the Back to Character Setup action, hidden once a profile is applied', async () => {
  const fs = await import('node:fs');
  const tpl = fs.readFileSync(new URL('../templates/apps/progression-framework/steps/galactic-profile-archetype-work-surface.hbs', import.meta.url), 'utf8');
  const block = tpl.split('{{#if canReturnToSetup}}')[1]?.split('{{/if}}')[0] ?? '';
  assert.match(block, /data-action="profile-back-to-setup"/);
  assert.match(block, /Back to Character Setup/);
  assert.ok(tpl.indexOf('profile-back-to-setup') < tpl.indexOf('gpux-class-filters'), 'above the class filters');
  const step = fs.readFileSync(new URL('../scripts/apps/progression-framework/steps/galactic-profile-step.js', import.meta.url), 'utf8');
  assert.match(step, /canReturnToSetup: !getProfileApplication\(/);
});
