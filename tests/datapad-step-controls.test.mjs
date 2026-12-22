// Inside the holopad the progression application is never rendered as a window, so `shell.element` is empty and the surface is
// `getRootElement()`. Steps that read `shell.element` left their search boxes, name fields and buttons unwired there, and fields bound to the
// elements themselves also went dead after the first repaint. Real steps and the real shell gate, minimal DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader(); installFoundryShimGlobals();
class AppV2 { static DEFAULT_OPTIONS = {}; static PARTS = {}; }
globalThis.foundry.applications ??= {}; globalThis.foundry.applications.api = { ApplicationV2: AppV2, HandlebarsApplicationMixin: (B) => B, DialogV2: class {}, ...(globalThis.foundry.applications.api ?? {}) };
globalThis.document ??= { querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.HTMLElement ??= class {}; globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {};

class El extends EventTarget {
  constructor(parts = {}, props = {}) { super(); this.parts = parts; this.dataset = {}; this.value = ''; this.hidden = false; this.isConnected = true; Object.assign(this, props); }
  querySelector(s) { const v = this.parts[s]; return Array.isArray(v) ? v[0] ?? null : v ?? null; }
  querySelectorAll(s) { const v = this.parts[s]; return Array.isArray(v) ? v : v ? [v] : []; }
}
const type = (el, value) => { el.value = value; el.dispatchEvent(new Event('input')); };
const embedded = (root, extra = {}) => ({ element: undefined, _inlineElement: root, getRootElement() { return this.element ?? this._inlineElement; }, actor: { id: 'a', items: [], system: {} }, mode: 'chargen', steps: [], requestRender() {}, ...extra });
const steps = '/systems/foundryvtt-swse/scripts/apps/progression-framework/steps/';
const { ProfileArchetypeStep, ProfileReviewStep } = await import(`${steps}galactic-profile-step.js`);
const { SummaryStep } = await import(`${steps}summary-step.js`);

const gallery = () => {
  const card = (id, text) => new El({}, { dataset: { profileTemplateId: id, profileSearchText: text } });
  const cards = [card('a', 'jedi guardian'), card('b', 'noble senator')]; const search = new El();
  const g = new El({ '[data-profile-gallery-search]': search, '[data-profile-template-id]': cards });
  return { root: new El({ '.prog-galactic-profile--archetype': g }), cards, search };
};

test('the profile gallery search works in the datapad, and still works after choosing a profile repaints the gallery', async () => {
  const step = new ProfileArchetypeStep({ stepId: 'profile-archetype' }); const first = gallery(); const shell = embedded(first.root);
  await step.onDataReady(shell); type(first.search, 'noble');
  assert.deepEqual(first.cards.map((c) => c.hidden), [true, false]);
  const second = gallery(); shell._inlineElement = second.root;
  await step.afterRender(shell, null);
  assert.equal(second.search.value, 'noble', 'the search text survives'); assert.deepEqual(second.cards.map((c) => c.hidden), [true, false]);
  type(second.search, ''); assert.deepEqual(second.cards.map((c) => c.hidden), [false, false]);
});

test('a name typed on the profile review page is kept', async () => {
  const step = new ProfileReviewStep({ stepId: 'profile-review' }); const input = new El();
  const session = { profileSelection: { templateId: 'a' }, draftSelections: {}, commitSelection() {} };
  const shell = embedded(new El({ '[data-profile-character-name]': input }), { progressionSession: session });
  await step.afterRender(shell, null); type(input, 'Yarek');
  assert.equal(session.profileSelection.characterName, 'Yarek');
});

test('a name typed on the Summary page is kept, before and after the details panel repaints', async () => {
  const step = new SummaryStep({ stepId: 'summary' }); const input = new El(); const shell = embedded(new El({ '.summary-step-name-input': input }));
  await step.onDataReady(shell); type(input, 'Rellin');
  assert.equal(step._characterName, 'Rellin'); assert.equal(step._hasCharacterName(shell), true);
  const again = new El(); shell._inlineElement = new El({ '.summary-step-name-input': again });
  await step.afterDetailsRender(shell); assert.equal(again.value, 'Rellin'); type(again, 'Rellin Kave');
  assert.equal(step._characterName, 'Rellin Kave');
});

test('a replaced datapad surface hydrates once more; a repaint of the same surface does not', async () => {
  const { ProgressionShell } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/progression-shell.js');
  let runs = 0; const plugin = { onDataReady() { runs += 1; } };
  const shell = { _dataReadyToken: new Map(), _dataReadyRoot: null, _stepDataRevision: 0, _onDataReadyCalls: 0, root: {}, getRootElement() { return this.root; }, _shouldRunDataReady: ProgressionShell.prototype._shouldRunDataReady };
  const paint = () => ProgressionShell.prototype._maybeRunOnDataReady.call(shell, { stepId: 'feats' }, plugin);
  await paint(); await paint(); assert.equal(runs, 1);
  shell.root = {}; await paint(); await paint(); assert.equal(runs, 2);
});

test('no progression step reads shell.element directly', () => {
  const dir = new URL('../scripts/apps/progression-framework/steps/', import.meta.url);
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.js'))) {
    const code = fs.readFileSync(new URL(f, dir), 'utf8').split('\n').filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l)).join('\n');
    assert.doesNotMatch(code, /[sS]hell\??\.element\b/, f);
  }
});
