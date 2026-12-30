// FC-028/FC-144 follow-up: unresolved stock-droid size is presented as "Size Unresolved" (Store + sheet), never Medium.
import assert from 'node:assert/strict';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals({ game: { packs: new Map(), user: { isGM: true, id: 'gm' }, settings: { settings: { has: () => true }, get: () => 0, set: async () => {} } } });
for (const l of ['log', 'info', 'debug']) console[l] = () => {};
const P = await import('/systems/foundryvtt-swse/scripts/domain/droids/droid-size-presentation.js');
const C = await import('/systems/foundryvtt-swse/scripts/engine/store/store-catalog.js');
const S = await import('/systems/foundryvtt-swse/scripts/ui/shell/StoreSurfaceService.js');
const { DroidSheetContextBuilder } = await import('/systems/foundryvtt-swse/scripts/sheets/v2/droid-sheet/context-builder.js');

const entry = (size) => ({ _id: 'AbCdEf0123456789', name: 'Test Droid', type: 'droid', system: { degree: '3rd-Degree', cost: 1000, costNumeric: 1000, size } });

test('presentation helper never maps unknown to Medium', () => {
  for (const v of ['', null, undefined, 'unknown', ' ', 'N/A']) {
    const r = P.resolveDroidSizePresentation(v);
    assert.equal(r.status, 'UNRESOLVED'); assert.equal(r.label, 'Size Unresolved'); assert.equal(r.key, '');
  }
  assert.deepEqual(P.resolveDroidSizePresentation('Large'), { status: 'RESOLVED', key: 'large', label: 'Large', unresolved: false, source: 'PUBLISHED' });
});

test('Store listing for an unsized droid is purchasable-shaped and labelled Size Unresolved; system.size is untouched', () => {
  const l = C.buildIndexedListing(entry(''), { domain: 'droid', pack: 'foundryvtt-swse.droids', rawId: 'AbCdEf0123456789' });
  assert.equal(l.droidSizeStatus, 'UNRESOLVED');
  assert.equal(l.droidSizeLabel, 'Size Unresolved');
  assert.equal(l.system.size, '');
  const sized = C.buildIndexedListing(entry('small'), { domain: 'droid', pack: 'foundryvtt-swse.droids', rawId: 'AbCdEf0123456789' });
  assert.equal(sized.droidSizeLabel, 'Small');
});

test('Store detail rows show Size Unresolved and flag it; sized droid shows its size', () => {
  const un = S.buildSelectedProductDetailForTest?.(C.buildIndexedListing(entry(''), { domain: 'droid', pack: 'foundryvtt-swse.droids', rawId: 'AbCdEf0123456789' }));
  assert.ok(un, 'detail builder exported for test');
  assert.equal(un.rows.find((r) => r.label === 'Size').value, 'Size Unresolved');
  assert.equal(un.droidSizeUnresolved, true);
  const ok = S.buildSelectedProductDetailForTest(C.buildIndexedListing(entry('large'), { domain: 'droid', pack: 'foundryvtt-swse.droids', rawId: 'AbCdEf0123456789' }));
  assert.equal(ok.rows.find((r) => r.label === 'Size').value, 'Large');
  assert.equal(ok.droidSizeUnresolved, false);
});

test('Droid sheet summary preserves unresolved state and never reports Medium', () => {
  const build = (system) => DroidSheetContextBuilder.prototype.buildDroidSummaryPanel.call({ system, isEditable: true, _calculateMaxModPoints: () => 0, _calculateUsedModPoints: () => 0, _calculateAvailableModPoints: () => 0 });
  const un = build({ size: '', droidSystems: { size: '' } });
  assert.equal(un.sizeUnresolved, true); assert.equal(un.sizeLabel, 'Size Unresolved'); assert.equal(un.size, '');
  const sized = build({ size: 'tiny', droidSystems: {} });
  assert.equal(sized.sizeLabel, 'Tiny'); assert.equal(sized.sizeUnresolved, false);
});
