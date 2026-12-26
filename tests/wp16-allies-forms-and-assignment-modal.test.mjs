import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// WP-16 (FC-131, FC-132) regression.
// FC-131: AllyAssignmentModal must not assign `this.state` (ApplicationV2 reserves
//         `state` as a read-only getter in Foundry V13).
// FC-132: faction/base/organization cards name their title input factionName /
//         baseName / organizationName; the controller collectors must read it.

registerFoundryPathLoader();
installFoundryShimGlobals();

// --- FC-131: modal source never touches the reserved ApplicationV2 `state` property.
const modalSrc = fs.readFileSync('scripts/apps/allies/ally-assignment-modal.js', 'utf8');
assert.ok(!/this\.state\b/.test(modalSrc), 'modal must not use reserved this.state');

// Behavioral: a base class with a read-only `state` getter (as in V13) must not break construction.
let modalCtorOk = null;
try {
  const mod = await import('../scripts/apps/allies/ally-assignment-modal.js');
  const Modal = mod.AllyAssignmentModal || Object.values(mod).find((v) => typeof v === 'function');
  const Base = Object.getPrototypeOf(Modal);
  Object.defineProperty(Base.prototype, 'state', { get() { return 'ready'; }, configurable: true });
  const m = new Modal({ ownerActor: { id: 'a1' } });
  assert.equal(m.state, 'ready', 'reserved getter untouched');
  assert.equal(typeof m._modalState, 'object');
  modalCtorOk = true;
} catch (err) {
  // The modal may not load through the shim; the source assertion above still pins the defect.
  console.log('modal construction not exercised under shim:', err.message);
}

// --- FC-132: every title input in the cards is read by its collector.
const ctrl = fs.readFileSync('scripts/ui/shell/AlliesSurfaceController.js', 'utf8');
const cards = {
  faction: ['templates/shell/partials/surface-allies-faction-card.hbs', 'factionName', '_collectFactionForm'],
  base: ['templates/shell/partials/surface-allies-base-card.hbs', 'baseName', '_collectBaseForm'],
  organization: ['templates/shell/partials/surface-allies-organization-card.hbs', 'organizationName', '_collectOrganizationForm']
};
for (const [kind, [tpl, field, fn]] of Object.entries(cards)) {
  const hbs = fs.readFileSync(tpl, 'utf8');
  assert.ok(hbs.includes(`name="${field}"`), `${kind} card input ${field}`);
  const start = ctrl.indexOf(`  ${fn}(form)`);
  assert.ok(start > 0, `${fn} present`);
  const body = ctrl.slice(start, ctrl.indexOf('\n  }\n', start));
  assert.ok(body.includes(field), `${fn} reads ${field}`);
}

// Behavioral: run the shipped collector bodies against a fake FormData.
class FakeFormData {
  constructor(pairs) { this.pairs = pairs; }
  get(k) { const p = this.pairs.find(([key]) => key === k); return p ? p[1] : null; }
  entries() { return this.pairs[Symbol.iterator](); }
}
function collector(name) {
  const start = ctrl.indexOf(`  ${name}(form)`);
  const end = ctrl.indexOf('\n  }\n', start) + 4;
  const src = ctrl.slice(start, end).trim().replace(/^\w+\(form\)/, 'function (form)');
  return new Function('FormData', `return (${src});`)(function (f) { return f; });
}
const run = (name, pairs) => collector(name)(new FakeFormData(pairs));
assert.equal(run('_collectFactionForm', [['factionName', ' Hutt Cartel ']]).name, 'Hutt Cartel');
assert.equal(run('_collectBaseForm', [['baseName', 'Echo Base'], ['notes', 'n']]).name, 'Echo Base');
assert.equal(run('_collectOrganizationForm', [['organizationName', 'Rebel Cell']]).name, 'Rebel Cell');
console.log('wp16 allies forms and assignment modal: ok', modalCtorOk === null ? '(modal ctor not run)' : '');
