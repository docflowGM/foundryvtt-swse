/**
 * FC-124 regression: selecting an owned lightsaber in the shell-hosted Workbench
 * must survive a shell redraw (save state -> re-apply state).
 * Both modules import via /systems/ URLs, so methods are extracted from source.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const wb = readFileSync('scripts/apps/customization/item-customization-workbench.js', 'utf8');
const ad = readFileSync('scripts/ui/shell/WorkbenchSurfaceAdapter.js', 'utf8');

const body = (src, sig) => {
  const i = src.indexOf(sig);
  assert.ok(i > 0, `missing ${sig}`);
  let d = 0, j = i + sig.length - 1;
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') d++;
    if (src[k] === '}' && --d === 0) return src.slice(j, k + 1);
  }
  throw new Error('unbalanced');
};

const select = new Function('itemId', body(wb, '  _selectOwnedLightsaber(itemId) {'));
const apply = new Function('options', body(ad, '  _applySurfaceStateToWorkbench(options = {}) {'));

function makeWorkbench() {
  return {
    selectedCategory: 'lightsaber', mode: 'construct', routeIntent: 'lightsaber-construction',
    selectedItemId: null, search: '', _searchByCategory: new Map(), _selectedByCategory: new Map(),
    _lightsaber: { selectedOwnedSaberId: null, allowAdditionalConstruction: true },
    _rememberSelectedItem() {}
  };
}

const w = makeWorkbench();
select.call(w, 'saber1');
assert.equal(w.mode, 'owned');
assert.equal(w.routeIntent, null);
assert.equal(w._lightsaber.selectedOwnedSaberId, 'saber1');

// Saved state must carry the saber id, then re-applying it must keep the selection.
assert.match(ad, /selectedOwnedSaberId\s*\n\s*: workbench\.selectedItemId/);
const saved = { category: 'lightsaber', itemId: w._lightsaber.selectedOwnedSaberId, mode: w.mode, routeIntent: w.routeIntent };
const fresh = makeWorkbench();
apply.call({ _workbench: fresh }, saved);
assert.equal(fresh._lightsaber.selectedOwnedSaberId, 'saber1');

// Construction mode still clears selection.
const c = makeWorkbench();
apply.call({ _workbench: c }, { category: 'lightsaber', itemId: 'saber1', mode: 'construct', routeIntent: 'lightsaber-construction' });
assert.equal(c._lightsaber.selectedOwnedSaberId, null);

// Both select-item handlers use the shared helper.
assert.equal((wb.match(/this\._selectOwnedLightsaber\(/g) || []).length, 2);
console.log('FC-124 lightsaber selection: ok');
