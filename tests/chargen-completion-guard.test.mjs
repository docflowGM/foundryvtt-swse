import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import './helpers/session-harness.mjs';

const {
  resolveChargenCompletion, resolveSurfaceGuard, resolveProgressionAction, assertLevelUpEligible, CHARGEN_STATES
} = await import('../scripts/engine/progression/utils/chargen-completion.js');
const req = await import('../scripts/engine/progression/utils/chargen-completion.js');
const read = rel => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const clone = v => JSON.parse(JSON.stringify(v));

const cls = (level = 1, name = 'Noble') => ({ _id: `c-${name}`, type: 'class', name, system: { level } });
const actor = (over = {}) => {
  const a = { id: 'a1', type: 'character', name: 'Aria Vale', items: [], system: { level: 0, progression: {} }, flags: {}, ...over };
  return a;
};
const complete = (level = 1, extra = {}) => actor({ name: 'Done', items: [cls(level)], system: { level, progression: { chargenComplete: true } }, ...extra });

test('fresh Level 0 actor -> chargen', () => {
  const r = resolveChargenCompletion(actor());
  assert.equal(r.state, CHARGEN_STATES.INCOMPLETE); assert.equal(r.canAdvance, false); assert.equal(r.route, 'chargen');
  assert.equal(resolveProgressionAction(actor()).surfaceId, 'chargen');
});

test('Level 1 is NOT proof: no class / existing class / custom name / manual attributes all route to chargen', () => {
  const noClass = actor({ system: { level: 1, progression: {} } });
  const withClass = actor({ items: [cls(1)], system: { level: 1, progression: {} } });
  const named = actor({ name: 'Custom Hero', items: [cls(1)], system: { level: 1, progression: {} } });
  const scores = actor({ name: 'Custom Hero', items: [cls(1)], system: { level: 1, attributes: { str: { base: 14 }, dex: { base: 12 } }, progression: {} } });
  for (const [label, a] of [['no class', noClass], ['class', withClass], ['name', named], ['scores', scores]]) {
    const r = resolveChargenCompletion(a);
    assert.equal(r.canAdvance, false, label);
    assert.notEqual(r.state, CHARGEN_STATES.COMPLETE, label);
    assert.equal(resolveProgressionAction(a).label === 'Level Up', false, label);
    assert.equal(assertLevelUpEligible(a).ok, false, label);
  }
  assert.equal(resolveProgressionAction(withClass).label, 'Continue Character Creation');
  assert.equal(resolveProgressionAction(actor()).label, 'Chargen');
});

test('completed Level 1 and Level 2+ actors are eligible for ordinary level-up', () => {
  for (const level of [1, 2, 5]) {
    const a = complete(level);
    const r = resolveChargenCompletion(a);
    assert.equal(r.state, CHARGEN_STATES.COMPLETE, `L${level}`); assert.equal(r.canAdvance, true);
    assert.equal(resolveProgressionAction(a).label, 'Level Up');
    assert.equal(assertLevelUpEligible(a).ok, true);
  }
});

test('every supported completion evidence shape counts; a bare level-up receipt does not', () => {
  const base = () => actor({ items: [cls(1)], system: { level: 1, progression: {} } });
  const finalizerReceipt = base(); finalizerReceipt.flags = { 'foundryvtt-swse': { progression: { chargen: { completed: { completed: true } } } } };
  const completedAt = base(); completedAt.flags = { 'foundryvtt-swse': { progression: { chargen: { completedAt: '2026-01-01' } } } };
  const legacy = base(); legacy.flags = { 'foundryvtt-swse': { chargen: { completed: true } } };
  const attested = base(); attested.flags = { 'foundryvtt-swse': { progression: { chargenReconciliation: { attested: true } } } };
  for (const a of [finalizerReceipt, completedAt, legacy, attested]) assert.equal(resolveChargenCompletion(a).state, CHARGEN_STATES.COMPLETE);
  const levelupReceiptOnly = base(); levelupReceiptOnly.flags = { 'foundryvtt-swse': { progression: { levelup: { completed: { completed: true } } } } };
  assert.equal(resolveChargenCompletion(levelupReceiptOnly).canAdvance, false);
});

test('stale/conflicting metadata: a complete marker with a disagreeing class-level ledger is refused, never reclassified', () => {
  const a = complete(2); a.items = [cls(1)];        // marker says done, level 2, one class level
  const r = resolveChargenCompletion(a);
  assert.equal(r.state, CHARGEN_STATES.CONFLICT); assert.equal(r.canAdvance, false); assert.equal(r.route, 'review');
  assert.ok(r.problems.includes('CLASS_LEVELS_DISAGREE_WITH_ACTOR_LEVEL'));
  assert.equal(assertLevelUpEligible(a).code, 'CHARGEN_RECORD_CONFLICT');
  assert.equal(resolveProgressionAction(a).surfaceId, 'review');
  const markerAtLevelZero = actor({ system: { level: 0, progression: { chargenComplete: true } } });
  assert.equal(resolveChargenCompletion(markerAtLevelZero).state, CHARGEN_STATES.CONFLICT);
});

test('legacy/imported characters are not reclassified as incomplete and are never silently stamped', () => {
  const imported = actor({ name: 'Old Hero', items: [cls(3)], system: { level: 3, progression: {} } });
  const before = JSON.stringify(imported);
  const r = resolveChargenCompletion(imported);
  assert.equal(r.state, CHARGEN_STATES.LEGACY_UNVERIFIED); assert.equal(r.canAdvance, true);
  assert.equal(JSON.stringify(imported), before, 'resolver is pure: no completion marker is fabricated');
  assert.equal(resolveChargenCompletion(imported).evidence.length, 0);
  const finalizedBeforeMarkers = actor({ items: [cls(1)], system: { level: 1, progression: {} }, flags: { 'foundryvtt-swse': { progression: { chargen: { session: { currentStepId: 'summary', completedStepIds: ['summary'] } } } } } });
  assert.equal(resolveChargenCompletion(finalizedBeforeMarkers).state, CHARGEN_STATES.LEGACY_UNVERIFIED);
});

test('NPC / vehicle actors are exempt from this resolver (their own authorities decide)', () => {
  for (const type of ['npc', 'vehicle']) assert.equal(resolveChargenCompletion(actor({ type, system: { level: 0 } })).state, CHARGEN_STATES.EXEMPT);
});

test('FORENSIC: the reconstructed affected actor (Level 2 / Noble 1, chargen parked at profile-archetype) is refused at every gate', () => {
  const a = JSON.parse(fs.readFileSync(new URL('./fixtures/actor-NsbuP2T9X6CHKyom.reconstructed.json', import.meta.url), 'utf8'));
  const before = JSON.stringify(a);
  const r = resolveChargenCompletion(a);
  assert.equal(r.canAdvance, false);
  assert.equal(r.state, CHARGEN_STATES.CONFLICT, 'level 2 vs class levels 1, no completion marker, unfinished chargen session');
  assert.ok(r.problems.includes('CLASS_LEVELS_DISAGREE_WITH_ACTOR_LEVEL'));
  assert.ok(r.problems.includes('PROGRESSION_LEDGER_DISAGREES_WITH_ACTOR_LEVEL'));
  assert.equal(r.evidence.length, 0, 'the level-up receipt/certification is not chargen evidence');
  assert.equal(resolveSurfaceGuard(a, 'progression', { source: 'sheet' }).action, 'block');
  assert.equal(assertLevelUpEligible(a).ok, false);
  assert.equal(JSON.stringify(a), before, 'forensic fixture is never modified');
});

test('direct navigation to the progression surface cannot bypass the guard; approved workflows still pass', () => {
  const unfinished = actor({ items: [cls(1)], system: { level: 1, progression: {} } });
  const redirect = resolveSurfaceGuard(unfinished, 'progression', { source: 'sheet', stepId: 'attribute', currentStep: 'attribute' });
  assert.equal(redirect.action, 'redirect'); assert.equal(redirect.surfaceId, 'chargen');
  assert.equal(redirect.options.stepId, 'attribute', 'the attribute/class/species shortcut keeps its target step inside chargen');
  assert.equal(resolveSurfaceGuard(complete(1), 'progression', {}).action, 'allow');
  assert.equal(resolveSurfaceGuard(unfinished, 'sheet', {}).action, 'allow');
  for (const mode of ['reconcile', 'freeAdd', 'follower']) assert.equal(resolveSurfaceGuard(unfinished, 'progression', { mode }).action, 'allow', mode);
  assert.equal(resolveSurfaceGuard(unfinished, 'progression', { progressionMode: 'follower' }).action, 'allow');
});

test('FINALIZER: an unfinished or conflicting actor is refused BEFORE any mutation is compiled or applied', async () => {
  const { ProgressionFinalizer } = await import('../scripts/apps/progression-framework/shell/progression-finalizer.js');
  const session = { subtype: 'actor', draftSelections: {}, subtypeAdapter: null };
  let compiled = false; const realCompile = ProgressionFinalizer._compileMutationPlan;
  ProgressionFinalizer._compileMutationPlan = async () => { compiled = true; throw new Error('must not compile'); };
  let applied = false; const realApply = ProgressionFinalizer._applyMutationPlan;
  ProgressionFinalizer._applyMutationPlan = async () => { applied = true; return {}; };
  try {
    const unfinished = actor({ id: 'w1', items: [cls(1)], system: { level: 1, progression: {} } });
    const conflict = JSON.parse(fs.readFileSync(new URL('./fixtures/actor-NsbuP2T9X6CHKyom.reconstructed.json', import.meta.url), 'utf8'));
    conflict.id = 'w2';
    for (const a of [unfinished, conflict]) {
      const res = await ProgressionFinalizer.finalize({ mode: 'levelup', sessionId: 'sess-1', actor: a, progressionSession: session }, a);
      assert.equal(res.success, false);
      assert.equal(res.chargenIncomplete, true);
      assert.equal(res.committed, false);
      assert.match(res.code, /CHARGEN_NOT_COMPLETE|CHARGEN_RECORD_CONFLICT/);
    }
    assert.equal(compiled, false); assert.equal(applied, false);
  } finally { ProgressionFinalizer._compileMutationPlan = realCompile; ProgressionFinalizer._applyMutationPlan = realApply; }
});

test('FINALIZER: a completed character passes the gate (legitimate level-up is not blocked); chargen finalization is untouched', async () => {
  const { ProgressionFinalizer } = await import('../scripts/apps/progression-framework/shell/progression-finalizer.js');
  const session = { subtype: 'actor', draftSelections: {}, subtypeAdapter: null };
  const realCompile = ProgressionFinalizer._compileMutationPlan;
  let reachedCompile = false;
  ProgressionFinalizer._compileMutationPlan = async () => { reachedCompile = true; throw new Error('stop after gate'); };
  try {
    const done = complete(2, { id: 'ok1' });
    const levelup = await ProgressionFinalizer.finalize({ mode: 'levelup', sessionId: 'sess-2', actor: done, progressionSession: session }, done);
    // It gets past the eligibility gate and fails later, on the ordinary level-up readiness rules (a general feat is owed).
    assert.equal(levelup.chargenIncomplete, undefined);
    assert.match(levelup.error ?? '', /Level-up incomplete/);
    const fresh = actor({ id: 'new1' });
    const chargen = await ProgressionFinalizer.finalize({ mode: 'chargen', sessionId: 'sess-3', actor: fresh, progressionSession: session }, fresh);
    assert.equal(chargen.chargenIncomplete, undefined, 'chargen mode is never gated by level-up eligibility');
    assert.doesNotMatch(chargen.error ?? '', /Complete character creation/);
  } finally { ProgressionFinalizer._compileMutationPlan = realCompile; }
});

test('SOURCE CONTRACTS: no entry point treats level > 0 as completion; guards are wired at every entry', () => {
  const sheet = read('scripts/sheets/v2/character-like-sheet.js');
  assert.equal(/Number\((?:sys\.)?level(?: \?\? 1)?\) > 0/.test(sheet), false, 'sheet no longer uses level>0 as completion');
  assert.match(sheet, /resolveProgressionAction/);
  const entry = read('scripts/apps/progression-framework/progression-entry.js');
  assert.match(entry, /resolveChargenCompletion/);
  assert.match(entry, /CHARGEN_STATES\.CONFLICT/);
  assert.match(read('scripts/ui/shell/ShellHost.js'), /resolveSurfaceGuard/);
  assert.match(read('scripts/ui/shell/ShellSurfaceRegistry.js'), /resolveSurfaceGuard\(actor, 'progression'/);
  assert.match(read('scripts/apps/progression-framework/levelup-shell.js'), /assertLevelUpEligible/);
  assert.match(read('scripts/apps/progression-framework/shell/progression-shell.js'), /assertLevelUpEligible/);
  assert.match(read('scripts/apps/progression-framework/shell/progression-finalizer.js'), /assertLevelUpEligible\(actor\)/);
  const header = read('templates/actors/character/v2-concept/partials/frame/header-block.hbs');
  assert.match(header, /progressionAction\.label/);
  assert.equal(/\{\{else\}\}\s*<button[^>]*cmd-levelup[^>]*>Level Up/.test(header), false, 'Level Up label is only shown when chargen is complete');
});

test('GM reconciliation: GM-only, reason required, refuses inconsistent ledgers, writes one flag and never level/items', async () => {
  const { attestChargenComplete } = await import('../scripts/engine/progression/utils/chargen-reconciliation.js');
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const writes = [];
  const real = ActorEngine.updateActor; ActorEngine.updateActor = async (a, patch) => { writes.push(patch); };
  try {
    const legacy = actor({ name: 'Old Hero', items: [cls(3)], system: { level: 3, progression: {} } });
    assert.equal((await attestChargenComplete(legacy, { reason: 'long-running campaign character', user: { isGM: false } })).code, 'GM_REQUIRED');
    assert.equal((await attestChargenComplete(legacy, { reason: 'x', user: { isGM: true, id: 'gm' } })).code, 'REASON_REQUIRED');
    const bad = JSON.parse(fs.readFileSync(new URL('./fixtures/actor-NsbuP2T9X6CHKyom.reconstructed.json', import.meta.url), 'utf8'));
    assert.equal((await attestChargenComplete(bad, { reason: 'trust me please', user: { isGM: true, id: 'gm' } })).code, 'LEDGER_REPAIR_REQUIRED');
    assert.equal(writes.length, 0);
    const ok = await attestChargenComplete(legacy, { reason: 'long-running campaign character', user: { isGM: true, id: 'gm' } });
    assert.equal(ok.ok, true); assert.equal(writes.length, 1);
    assert.deepEqual(Object.keys(writes[0]), ['flags.foundryvtt-swse.progression.chargenReconciliation']);
  } finally { ActorEngine.updateActor = real; }
});

test('mid-chargen Level 1 with no class item yet and an open session continues creation, not "records inconsistent" (Kaelin)', () => {
  const session = { currentStepId: 'force-powers', lastStepId: 'force-powers' };
  const a = actor({ system: { level: 1, progression: {} }, flags: { 'foundryvtt-swse': { progression: { chargen: { session } } } } });
  const r = resolveChargenCompletion(a);
  assert.equal(r.state, CHARGEN_STATES.INCOMPLETE); assert.equal(r.route, 'chargen'); assert.equal(r.canAdvance, false);
  assert.equal(resolveSurfaceGuard(a, 'progression').action, 'redirect');
  assert.equal(resolveProgressionAction(a).surfaceId, 'chargen');
  // Without an open session the same shape is still a conflict (never auto-routed).
  assert.equal(resolveChargenCompletion(actor({ system: { level: 1, progression: {} } })).state, CHARGEN_STATES.CONFLICT);
  // A multi-level actor with no class items stays a conflict even with an open session.
  const l3 = actor({ system: { level: 3, progression: {} }, flags: { 'foundryvtt-swse': { progression: { chargen: { session } } } } });
  assert.equal(resolveChargenCompletion(l3).state, CHARGEN_STATES.CONFLICT);
});

test('Kaelin at the summary step: finalization re-entry is allowed (same authority as the entry route)', () => {
  const { assertChargenReentryAllowed } = req;
  const session = { currentStepId: 'summary', completedStepIds: ['species', 'class', 'force-powers'] };
  const a = actor({ system: { level: 1, progression: {} }, flags: { 'foundryvtt-swse': { progression: { chargen: { session } } } } });
  assert.equal(resolveChargenCompletion(a).state, CHARGEN_STATES.INCOMPLETE);
  assert.equal(assertChargenReentryAllowed(a).ok, true);
});
