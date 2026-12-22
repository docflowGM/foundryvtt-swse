/**
 * Feat browser (P0 prerequisite integrity): Available Only / Show All governs search as well as browsing, and selecting a feat re-checks
 * its prerequisites against live state instead of trusting the cached availability flag. Real FeatStep; legality from AbilityEngine.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/session-harness.mjs';

for (const l of ['log', 'info', 'debug', 'warn']) console[l] = () => {};
globalThis.foundry.applications = {
  ...(globalThis.foundry.applications || {}),
  api: { ApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {}, DocumentSheetV2: class {}, DialogV2: class {} },
  handlebars: { renderTemplate: async () => '' },
  ux: { TextEditor: { implementation: { enrichHTML: async (v) => v } } },
};
const warnings = [];
globalThis.ui = { notifications: { warn: (m) => warnings.push(m), info() {}, error() {} } };

const { FeatStep } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/steps/feat-step.js');
const { AbilityEngine } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/AbilityEngine.js');

const legal = { id: 'f-legal', name: 'Shadow Step', isAvailable: true, system: { description: { value: 'Stealthy movement.' } } };
const locked = { id: 'f-locked', name: 'Shadow Master', isAvailable: false, unavailabilityReason: 'Missing: Shadow Step', system: { description: { value: 'Stealthy mastery.' } } };

test('Available Only (default) searches only the selectable pool; Show All searches the full catalog', () => {
  const step = new FeatStep({ stepId: 'general-feat', slotType: 'heroic' });
  step._allFeats = [legal, locked];
  step._legalFeats = [legal];
  step._searchQuery = 'shadow';
  assert.equal(step._showAll, false, 'Available Only is the default');
  assert.deepEqual(step._getSearchResultFeats().map((f) => f.name), ['Shadow Step']);
  step._showAll = true;
  assert.deepEqual(step._getSearchResultFeats().map((f) => f.name).sort(), ['Shadow Master', 'Shadow Step']);
});

test('selection re-validates prerequisites live: a stale isAvailable=true is refused when the authority says illegal', async () => {
  const step = new FeatStep({ stepId: 'general-feat', slotType: 'heroic' });
  const stale = { id: 'f-stale', _id: 'f-stale', name: 'Echani Training', isAvailable: true, system: { prerequisite: 'Dexterity 13, Martial Arts I' } };
  step._allFeats = [stale]; step._legalFeats = [stale];
  step._getFeat = () => stale;
  step._getCommittedFeatSelections = () => [];
  step._getRequiredFeatCount = () => 1;
  step._buildPendingAbilityData = () => ({});
  step._buildEvaluationActorForPrereqs = async (a) => a;
  let built = 0;
  step._buildCanonicalFeatSelection = () => { built += 1; return null; };
  const shell = { actor: { id: 'a', items: [], system: {} } };
  const real = AbilityEngine.evaluateAcquisition;
  try {
    AbilityEngine.evaluateAcquisition = () => ({ legal: false, missingPrereqs: ['Martial Arts I'], blockingReasons: [] });
    await step._onItemCommittedBase({ id: 'f-stale' }, shell);
    assert.equal(built, 0, 'nothing is built or committed for an illegal feat');
    assert.ok(warnings.some((w) => /Martial Arts I/.test(w)), JSON.stringify(warnings));
    AbilityEngine.evaluateAcquisition = () => { throw new Error('boom'); };
    await step._onItemCommittedBase({ id: 'f-stale' }, shell);
    assert.equal(built, 0, 'an evaluation failure fails closed');
    AbilityEngine.evaluateAcquisition = () => ({ legal: true, missingPrereqs: [], blockingReasons: [] });
    await step._onItemCommittedBase({ id: 'f-stale' }, shell).catch(() => {});
    assert.equal(built, 1, 'a legal feat proceeds to the normal selection path');
  } finally { AbilityEngine.evaluateAcquisition = real; }
});
