import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader(); installFoundryShimGlobals();

// WP-34A: FC-080 (Near-Human builder) and FC-115 (staged portrait dropped by the finalizer).
const { NearHumanBuilder } = await import('../scripts/apps/progression-framework/steps/near-human-builder.js');
const { ProgressionFinalizer } = await import('../scripts/apps/progression-framework/shell/progression-finalizer.js');

function fakeEl(sel = '') {
  const listeners = [];
  return { sel, dataset: {}, value: '', listeners,
    addEventListener(ev, fn) { listeners.push({ ev, fn }); },
    removeEventListener(ev, fn) { const i = listeners.findIndex(l => l.ev === ev && l.fn === fn); if (i >= 0) listeners.splice(i, 1); } };
}
// A "render" produces a fresh set of nodes, as the shell does when it repaints the work surface.
function fakeSurface() {
  const nodes = { '.nh-sacrifice-radio': [fakeEl(), fakeEl()], '.nh-trait-btn': [fakeEl()], '.nh-variant-chip': [], '.nh-trait-choice-select': [], '.nh-ability-btn': [] };
  nodes['.nh-trait-btn'][0].dataset.traitId = 'darkvision';
  return { nodes, querySelector: () => null, querySelectorAll: (sel) => nodes[sel] ?? [] };
}

test('FC-080: builder controls are wired again after every redraw', () => {
  const b = new NearHumanBuilder();
  b._traitsData = { traits: [{ id: 'darkvision', name: 'Darkvision' }], variants: [] };
  let renders = 0; const shell = { requestRender() { renders++; } };

  const first = fakeSurface(); b.wireDOM(first, shell);
  first.nodes['.nh-sacrifice-radio'][0].listeners[0].fn({ target: { value: 'feat' } });
  assert.equal(b._state.sacrifice, 'feat');

  const second = fakeSurface(); b.wireDOM(second, shell);   // the repaint after choosing the sacrifice
  const btn = second.nodes['.nh-trait-btn'][0];
  assert.equal(btn.listeners.length, 1, 'trait button on the redrawn DOM has a listener');
  btn.listeners[0].fn({ preventDefault() {} });
  assert.equal(b._state.traitId, 'darkvision');
  assert.equal(b.validate().isValid, true);
  // the stale first-render nodes were detached from the builder, so no handler list grows without bound
  assert.equal(b._handlers.length, 3);
});

test('FC-080: template no longer needs the unregistered "some" helper and offers confirm/back', () => {
  const hbs = fs.readFileSync('templates/apps/progression-framework/steps/near-human-work-surface.hbs', 'utf8');
  assert.ok(!/\(some\b/.test(hbs));
  assert.ok(hbs.includes('data-action="confirm-near-human"'));
  assert.ok(hbs.includes('data-action="back-to-species"'));
  const b = new NearHumanBuilder();
  b._traitsData = { traits: [], variants: [] };
  assert.equal(b.getBuilderData().builderSummary.hasAttributeChanges, false);
  b._state.abilityAdjustments.str = 2;
  assert.equal(b.getBuilderData().builderSummary.hasAttributeChanges, true);
});

test('FC-080: the sheet surface adapter routes the near-human actions to the shell', () => {
  const src = fs.readFileSync('scripts/ui/shell/ProgressionSurfaceAdapter.js', 'utf8');
  for (const [action, method] of [['enter-near-human', '_onEnterNearHuman'], ['confirm-near-human', '_onConfirmNearHuman'], ['back-to-species', '_onBackToSpecies']]) {
    assert.ok(new RegExp(`case '${action}':\\s+await this\\._app\\.${method}`).test(src), action);
  }
});

test('FC-115: the species/background builder keeps the portrait staged on the Summary step', async () => {
  const actor = { id: 'a1', name: 'Test', type: 'character', img: 'icons/svg/mystery-man.svg', system: {}, items: [] };
  const sessionState = { mode: 'chargen', progressionSession: { draftSelections: { survey: { portraitImg: ' worlds/w/chosen.webp ' } } } };
  const plan = { set: { img: 'worlds/w/chosen.webp', 'system.species': 'x' }, add: { items: [] } };
  await ProgressionFinalizer._applySpeciesBackgroundBuilder(actor, sessionState, plan);
  assert.equal(plan.set.img, 'worlds/w/chosen.webp');
});

test('FC-115: with no staged portrait the builder result is left alone', async () => {
  const actor = { id: 'a1', name: 'Test', type: 'character', img: 'icons/svg/mystery-man.svg', system: {}, items: [] };
  const sessionState = { mode: 'chargen', progressionSession: { draftSelections: {} } };
  const plan = { set: { img: 'stale.webp' }, add: { items: [] } };
  await ProgressionFinalizer._applySpeciesBackgroundBuilder(actor, sessionState, plan);
  assert.notEqual(plan.set.img, 'stale.webp');
});

// Live report (v5.0.1): sacrifice box never looked checked, review buttons clipped, footer read "0 ... remaining".
test('Near-Human sacrifice option draws its selected state from a class, not the native radio', () => {
  const hbs = fs.readFileSync('templates/apps/progression-framework/steps/near-human-work-surface.hbs', 'utf8');
  assert.equal((hbs.match(/prog-nh-sacrifice__option--selected/g) || []).length, 2);
  assert.equal((hbs.match(/prog-nh-sacrifice__box/g) || []).length, 2);
});

test('Near-Human footer count is the number of open decisions', () => {
  const b = new NearHumanBuilder();
  b._traitsData = { traits: [{ id: 'darkvision' }, { id: 'climateAdaptation', requiredChoices: [{ name: 'climateAdaptation' }] }], variants: [] };
  assert.equal(b.validate().remainingCount, 2);
  b._state.sacrifice = 'feat';
  assert.equal(b.validate().remainingCount, 1);
  b._state.traitId = 'climateAdaptation';
  assert.equal(b.validate().remainingCount, 1);
  b.setTraitChoice('climateAdaptation', 'searing');
  assert.equal(b.validate().remainingCount, 0);
  assert.equal(b.validate().isValid, true);
});
