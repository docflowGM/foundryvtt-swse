import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// D-10: the finalization session id.
//
// ProgressionShell used to hand the finalizer `this.element?.dataset.sessionId || 'unknown'`. Nothing sets that attribute, so
// every shell finalization was stamped 'unknown': the idempotency guard (which skipped 'unknown') never ran, and provenance
// markers of different sessions collided, so a repeatable grant re-selected in a later session was silently dropped.
//
// These tests drive the REAL handoff: ChargenShell / LevelupShell prototypes running the real _onFinalizeProgression, and the
// real ProgressionFinalizer / plan builders. They close the gap the earlier tests left (finalizer tests used hand-built ids;
// shell tests stubbed the dispatch and never looked at the session id).

for (const l of ['log', 'info', 'debug', 'warn', 'error']) console[l] = () => {};
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {}; globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.applications = globalThis.foundry.applications ?? {
  api: { ApplicationV2: class { async close() { return this; } }, HandlebarsApplicationMixin: (B) => class extends B {}, DocumentSheetV2: class {}, DialogV2: class {} },
  handlebars: { renderTemplate: async () => '' },
  ux: { TextEditor: { implementation: { enrichHTML: async (v) => v } } }
};
globalThis.window = globalThis.window ?? { addEventListener() {}, removeEventListener() {}, __SWSE_CONTRACT_INITIALIZED__: false };
globalThis.localStorage = globalThis.localStorage ?? { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document = globalThis.document ?? { createElement: () => ({ style: {}, appendChild() {}, setAttribute() {}, dataset: {} }), readyState: 'complete', addEventListener() {}, removeEventListener() {}, activeElement: null, body: { appendChild() {} }, head: { appendChild() {} } };
globalThis.Hooks = globalThis.Hooks ?? { on() {}, once() {}, callAll() {}, call() {} };
const notices = [];
globalThis.ui = { notifications: { warn: (m) => notices.push(['warn', m]), info: (m) => notices.push(['info', m]), error: (m) => notices.push(['error', m]) } };
globalThis.game = globalThis.game ?? {};

const { ProgressionFinalizer, resolveFinalizationSessionId } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/progression-finalizer.js');
const { ChargenShell } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/chargen-shell.js');
const { LevelupShell } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/levelup-shell.js');
const { ProgressionMetadataPlanBuilder } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/mutation/progression-metadata-plan-builder.js');
const { FeatTalentPlanBuilder } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/mutation/feat-talent-plan-builder.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');

/** A persisted world actor (has an id and a collection), so the draft lifecycle never materializes. */
const worldActor = (id, completedSessionId = null) => ({ id, name: id, type: 'character', collection: {}, parent: null, system: { progression: { completedSessionId } }, flags: {}, items: [], sheet: null });

/** Shell double on the REAL subclass prototype; only rendering/teardown are stubbed. The element carries a DOM session id on
 * purpose: the handoff must ignore it. */
function shellDouble(ShellClass, { actor, mode, sessionId }) {
  const shell = Object.create(ShellClass.prototype);
  Object.assign(shell, {
    actor, mode,
    persistenceEnabled: false,
    progressionSession: { sessionId, mode, draftSelections: {}, currentStepId: 'summary' },
    steps: [{ stepId: 'summary' }],
    stepPlugins: new Map(),
    currentStepIndex: 0,
    committedSelections: new Map(),
    stepData: new Map(),
    mentor: null,
    isProcessing: false,
    _singleStepMode: false,
    _embeddedInHolopad: false,
    renderScheduler: { dispose() {} },
    element: { dataset: { sessionId: 'from-the-dom' } },
    clearCheckpoints: async () => {},
    close: async () => {}
  });
  return shell;
}

/** Run the real _onFinalizeProgression with ProgressionFinalizer.finalize replaced by a recorder; returns the sessionState it got. */
async function captureHandoff(shell) {
  const original = ProgressionFinalizer.finalize;
  let captured = null;
  ProgressionFinalizer.finalize = async (sessionState) => { captured = sessionState; return { success: true, message: 'ok' }; };
  try { await shell._onFinalizeProgression(); } finally { ProgressionFinalizer.finalize = original; }
  return captured;
}

// 1. Shell handoff (ChargenShell and LevelupShell): the canonical ProgressionSession id, never the DOM value, never 'unknown'.
for (const [ShellClass, mode] of [[ChargenShell, 'chargen'], [LevelupShell, 'levelup']]) {
  const sessionId = `${mode}-a1-1000`;
  const captured = await captureHandoff(shellDouble(ShellClass, { actor: worldActor('a1'), mode, sessionId }));
  assert.ok(captured, `${ShellClass.name}: finalizer was not dispatched`);
  assert.equal(captured.sessionId, sessionId, `${ShellClass.name} handed the finalizer ${JSON.stringify(captured.sessionId)}`);
  assert.equal(captured.progressionSession.sessionId, sessionId);
}
// a shell without a canonical id hands over null (never a placeholder) — the finalizer then refuses (test 2)
{
  const shell = shellDouble(LevelupShell, { actor: worldActor('a1'), mode: 'levelup', sessionId: undefined });
  const captured = await captureHandoff(shell);
  assert.equal(captured.sessionId, null);
}

// 2. Finalizer boundary fails closed on a missing / placeholder id, before compiling or applying anything.
{
  const calls = [];
  const real = { compile: ProgressionFinalizer._compileMutationPlan, apply: ActorEngine.applyMutationPlan };
  ProgressionFinalizer._compileMutationPlan = async () => { calls.push('compile'); throw new Error('must not compile'); };
  ActorEngine.applyMutationPlan = async () => { calls.push('apply'); throw new Error('must not apply'); };
  try {
    for (const state of [
      { mode: 'chargen', sessionId: 'unknown', progressionSession: { mode: 'chargen' } },
      { mode: 'levelup', progressionSession: { mode: 'levelup', sessionId: 'unknown' } },
      { mode: 'levelup', sessionId: '  ', progressionSession: { mode: 'levelup' } },
      { mode: 'levelup', sessionId: null, progressionSession: { mode: 'levelup', sessionId: 'undefined' } }
    ]) {
      const res = await ProgressionFinalizer.finalize(state, worldActor('a2'));
      assert.equal(res.success, false, JSON.stringify(state));
      assert.equal(res.committed, false, 'refusal must let the draft lifecycle discard an actor it created for this attempt');
      assert.equal(res.missingSessionId, true);
      assert.match(String(res.error), /valid progression session id/);
    }
    assert.deepEqual(calls, [], 'nothing was compiled or applied');
  } finally { ProgressionFinalizer._compileMutationPlan = real.compile; ActorEngine.applyMutationPlan = real.apply; }

  assert.equal(resolveFinalizationSessionId({ sessionId: 'unknown', progressionSession: { sessionId: 'S-2' } }), 'S-2', 'a placeholder never shadows the canonical id');
  assert.equal(resolveFinalizationSessionId({ sessionId: ' S-3 ' }), 'S-3');
  assert.equal(resolveFinalizationSessionId({}), null);
}

// 3. The canonical id reaches every downstream builder (sessionState is normalized once at the boundary).
let normalizedState = null;
{
  // The first consumer after the session boundary; capturing there sees exactly what readiness, compile and apply receive.
  const real = ProgressionFinalizer._assertNpcProgressionAuthority;
  ProgressionFinalizer._assertNpcProgressionAuthority = (state) => { normalizedState = state; throw new Error('stop after capture'); };
  try {
    await ProgressionFinalizer.finalize({ mode: 'levelup', sessionId: 'unknown', progressionSession: { mode: 'levelup', sessionId: 'levelup-a3-2000' } }, worldActor('a3'));
  } finally { ProgressionFinalizer._assertNpcProgressionAuthority = real; }
  assert.equal(normalizedState?.sessionId, 'levelup-a3-2000', 'downstream builders must receive the canonical id');
}

// 4. Duplicate finalization through the real handoff: the same session finalized twice is refused, nothing compiled or applied.
{
  const sessionId = 'chargen-a4-3000';
  const shell = shellDouble(ChargenShell, { actor: worldActor('a4'), mode: 'chargen', sessionId });
  const handed = await captureHandoff(shell);
  const done = worldActor('a4', sessionId); // the actor after the first, successful finalization
  const calls = [];
  const real = { compile: ProgressionFinalizer._compileMutationPlan, apply: ActorEngine.applyMutationPlan };
  ProgressionFinalizer._compileMutationPlan = async () => { calls.push('compile'); throw new Error('must not compile'); };
  ActorEngine.applyMutationPlan = async () => { calls.push('apply'); throw new Error('must not apply'); };
  try {
    const second = await ProgressionFinalizer.finalize(handed, done);
    assert.equal(second.alreadyFinalized, true, JSON.stringify(second));
    assert.equal(second.committed, true);
    assert.deepEqual(calls, []);
  } finally { ProgressionFinalizer._compileMutationPlan = real.compile; ActorEngine.applyMutationPlan = real.apply; }
}

// 5. Repeatable grant across sessions: an actor that owns a repeatable talent from an earlier session gets a second copy when a
//    later session selects it again (was silently dropped when both sessions were stamped 'unknown').
{
  const owned = { id: 'a5', items: [{ type: 'talent', name: 'Contract Repeatable Talent', flags: { 'foundryvtt-swse': { progression: { sourceSession: 'levelup-a5-1000', selectionKey: 'talents', selectionId: 'contract-talent', countIndex: 0 } } } }] };
  const selections = { talents: [{ id: 'contract-talent', selectionId: 'contract-talent', name: 'Contract Repeatable Talent', repeatable: true }] };
  const later = await FeatTalentPlanBuilder.build({ actor: owned, selections, sessionState: { ...normalizedState, sessionId: 'levelup-a5-2000' } });
  const planned = (later.items ?? []).filter((i) => i.type === 'talent');
  assert.equal(planned.length, 1, 'the second copy must be planned for a new session');
  assert.equal(planned[0].flags['foundryvtt-swse'].progression.sourceSession, 'levelup-a5-2000', 'provenance carries the canonical id');
  // same session re-planned (e.g. a retried compile) is still de-duplicated
  const sameSession = { id: 'a5', items: [{ ...owned.items[0], flags: { 'foundryvtt-swse': { progression: { ...owned.items[0].flags['foundryvtt-swse'].progression, sourceSession: 'levelup-a5-2000' } } } }] };
  const again = await FeatTalentPlanBuilder.build({ actor: sameSession, selections, sessionState: { sessionId: 'levelup-a5-2000', mode: 'levelup' } });
  assert.equal((again.items ?? []).filter((i) => i.type === 'talent').length, 0);
}

// 6. Session history integrity: chargen + two level-ups each stamp their own canonical id; the ids are pairwise distinct.
{
  const ids = [];
  for (const [ShellClass, mode, sid] of [[ChargenShell, 'chargen', 'chargen-a6-1'], [LevelupShell, 'levelup', 'levelup-a6-2'], [LevelupShell, 'levelup', 'levelup-a6-3']]) {
    const handed = await captureHandoff(shellDouble(ShellClass, { actor: worldActor('a6'), mode, sessionId: sid }));
    const set = ProgressionMetadataPlanBuilder.buildSet({ actor: worldActor('a6'), sessionState: handed });
    assert.equal(set['system.progression.completedSessionId'], sid);
    assert.equal(set[`flags.foundryvtt-swse.progression.${mode}.completed`].sessionId, sid);
    ids.push(set['system.progression.completedSessionId']);
  }
  assert.equal(new Set(ids).size, 3, `session ids must be distinct: ${ids.join(', ')}`);
}

// 7. Follower progression compiles with the canonical ProgressionSession id (it read a non-existent `.id`).
{
  const { FollowerShell } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/follower-shell.js');
  const follower = Object.create(FollowerShell.prototype);
  Object.assign(follower, { mode: 'chargen', ownerActor: worldActor('owner'), progressionSession: { sessionId: 'follower-owner-4000', mode: 'chargen' } });
  const real = ProgressionFinalizer._compileMutationPlan;
  let seen = null;
  ProgressionFinalizer._compileMutationPlan = async (state) => { seen = state; throw new Error('stop after capture'); };
  try { await follower._onProgressionComplete(); } catch { /* the stop above; the follower reports it */ } finally { ProgressionFinalizer._compileMutationPlan = real; }
  assert.equal(seen?.sessionId, 'follower-owner-4000');
}

process.stdout.write('progression-finalize-session-id-contract: ok\n');
