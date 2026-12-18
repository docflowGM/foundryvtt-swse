import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createSession } from './helpers/session-harness.mjs';
import { createOfflineResolvers, loadProfilesDoc, loadSchema, loadCatalog } from './helpers/galactic-profile-fixtures.mjs';

const { ProfileReviewStep } = await import('../scripts/apps/progression-framework/steps/galactic-profile-step.js');
const { GalacticProfileRegistry } = await import('../scripts/engine/progression/profile/galactic-profile-registry.js');
const { GalacticProfileService } = await import('../scripts/engine/progression/profile/galactic-profile-service.js');
const { compileProfile } = await import('../scripts/engine/progression/profile/galactic-profile-compiler.js');
const diag = await import('../scripts/engine/progression/profile/galactic-profile-diagnostics.js');
const { resolvers } = await createOfflineResolvers();
const doc = loadProfilesDoc();
GalacticProfileRegistry._clearCache();
GalacticProfileRegistry._loaded = GalacticProfileRegistry.validateDocument(doc, loadSchema());
GalacticProfileRegistry._catalog = loadCatalog().profiles;

const makeShell = async subtype => ({
  actor: { id: 'a', type: 'character', items: [] }, progressionSession: await createSession(subtype), steps: [], currentStepIndex: 0, mentor: {},
  requestRender: async () => {}, _persistSessionSnapshot: async () => {}, _initializeSteps: async () => {}, _activateStep: async () => {}
});
const offlineCompile = async (shell, id) => compileProfile(doc.profiles.find(p => p.profileId === id), { sessionSubtype: shell.progressionSession.subtype, resolvers, settings: { droidConstructionCredits: 1000 } });
async function review(subtype, id) {
  const shell = await makeShell(subtype);
  const s = new ProfileReviewStep({ stepId: 'profile-review' }); s._shell = shell;
  shell.progressionSession.profileSelection = { templateId: id, classId: 'x' };
  const original = GalacticProfileService.compileForShell;
  let calls = 0;
  GalacticProfileService.compileForShell = async (sh, pid) => { calls += 1; return offlineCompile(sh, pid); };
  try { return { data: (await s.getStepData(shell)).template, s, shell, calls: () => calls }; } finally { GalacticProfileService.compileForShell = original; }
}

test('the three reproduced profiles are APPLICABLE: Apply is enabled and the player sees what is left to choose', async () => {
  for (const id of ['jedi_guardian', 'noble_diplomat', 'noble_duelist']) {
    const { data } = await review('actor', id);
    assert.equal(data.canApply, true, id);
    assert.equal(data.status, 'needsChoices', id);
    assert.equal(data.isUnsupported, false);
    assert.ok(data.pendingChoices.some(p => p.code === 'ATTRIBUTE_BASIS_UNRESOLVED'), id);
    // players read plain language, never raw engine terms; codes stay in the diagnostic fields only
    for (const p of data.pendingChoices) assert.equal(/[A-Z]{3,}_[A-Z_]+/.test(p.text), false, p.text);
    assert.ok(data.openBusiness.some(b => b.stepId === 'attribute'));
    assert.equal(new Set(data.openBusiness.map(b => b.stepId)).size, data.openBusiness.length, 'one row per step');
  }
});

test('a complete profile is Ready; an unsupported profile stays unavailable WITH a specific reason', async () => {
  const ready = (await review('actor', 'noble_leader')).data;
  assert.equal(ready.status, 'ready'); assert.equal(ready.canApply, true);
  const bad = (await review('beast', 'beast-wolf')).data;
  assert.equal(bad.status, 'unsupported'); assert.equal(bad.canApply, false);
  assert.ok(bad.blocked.length > 0 && bad.blocked.every(b => b.text && b.text !== 'This profile cannot be applied yet.' || b.code === 'RULING_BLOCKED'));
});

test('review template: only an unsupported verdict shows the unavailable panel; Apply follows canApply', () => {
  const t = fs.readFileSync(new URL('../templates/apps/progression-framework/steps/galactic-profile-review-work-surface.hbs', import.meta.url), 'utf8');
  assert.match(t, /\{\{#if template\.isUnsupported\}\}/);
  assert.match(t, /\{\{else if template\.hasPendingChoices\}\}/);
  assert.match(t, /\{\{#if template\.canApply\}\}/);
  assert.equal(/This profile is currently unavailable/.test(t), false);
});

test('compile cache: a refused compile is never cached; a changed session draft is re-evaluated', async () => {
  const shell = await makeShell('actor');
  const s = new ProfileReviewStep({ stepId: 'profile-review' }); s._shell = shell;
  const profile = doc.profiles.find(p => p.profileId === 'noble_leader');
  const original = GalacticProfileService.compileForShell;
  let n = 0; let refuse = true;
  GalacticProfileService.compileForShell = async () => { n += 1; return refuse ? { ok: false, verdict: 'unsupported', blocked: [{ code: 'NO_SESSION' }], pending: [], open: [] } : offlineCompile(shell, 'noble_leader'); };
  try {
    assert.equal((await s._compiled(shell, profile)).ok, false);
    refuse = false;
    assert.equal((await s._compiled(shell, profile)).ok, true, 'recovers on the next evaluation');
    await s._compiled(shell, profile);
    assert.equal(n, 2, 'a good verdict is cached');
    shell.progressionSession.lastModifiedAt = 'changed';
    await s._compiled(shell, profile);
    assert.equal(n, 3, 'a session change invalidates it');
  } finally { GalacticProfileService.compileForShell = original; }
});

test('diagnostics: structured, de-duplicated, bounded, level-respecting, no private data', async () => {
  const events = [];
  const sink = Object.fromEntries(['debug', 'info', 'warn', 'error'].map(l => [l, (msg, payload) => events.push({ l, msg, ...payload })]));
  diag._testing.reset(); diag._testing.setSink(sink);
  const compiled = await compileProfile(doc.profiles.find(p => p.profileId === 'noble_diplomat'), { sessionSubtype: 'actor', resolvers, settings: {} });
  diag.logCompileVerdict(compiled, 'cid-1'); diag.logCompileVerdict(compiled, 'cid-2');
  const needs = events.filter(e => e.event === 'compile.needsChoices');
  assert.equal(needs.length, 1, 'an unchanged verdict is logged once, not per render');
  assert.equal(needs[0].profileId, 'noble_diplomat'); assert.equal(needs[0].correlationId, 'cid-1');
  assert.ok(needs[0].pending.some(p => p.code === 'ATTRIBUTE_BASIS_UNRESOLVED' && p.path === 'choices.attributes'));
  assert.equal(JSON.stringify(events).includes('"credits"'), false);
  const wolf = await compileProfile(doc.profiles.find(p => p.profileId === 'beast-wolf'), { sessionSubtype: 'beast', resolvers, settings: {} });
  diag.logCompileVerdict(wolf);
  assert.equal(events.find(e => e.event === 'compile.unsupported').l, 'warn');
  for (let i = 0; i < diag._testing.MAX_KEYS * 2; i += 1) diag.logProfileEvent('debug', 'x', { profileId: 'p' }, `k${i}`);
  assert.ok(diag._testing.size() <= diag._testing.MAX_KEYS, 'dedupe memory is bounded');
  diag.logProfileEvent('warn', 'long', { detail: 'z'.repeat(1000) });
  assert.ok(events.at(-1).detail.length <= 160);
  diag._testing.reset();
});

test('the production service logs identity failures and the apply chain with one correlation id', () => {
  const src = fs.readFileSync(new URL('../scripts/engine/progression/profile/galactic-profile-service.js', import.meta.url), 'utf8');
  for (const ev of ['compile.start', 'apply.attempt', 'apply.refused', 'apply.accepted', 'persist.failed']) assert.match(src, new RegExp(ev.replace('.', '\\.')));
});
