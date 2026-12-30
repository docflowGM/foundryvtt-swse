// D3 / D12.1 (owner 2026-12-29): the legacy Shipyard (Customization Bay shipyard lane, VehicleCustomizationEngine) is retired.
// Every entry point resolves to the canonical Shipyard (the vehicle sheet's VehicleInstallationService panel).
// D4 / D12.2: ship current HP is system.hp.value only. OFFLINE VERIFIED, LIVE VALIDATION PENDING.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
registerFoundryPathLoader();
installFoundryShimGlobals({});

const route = await import('../scripts/ui/shell/canonical-shipyard-route.js');
const { VehicleCustomizationRouter } = await import('../scripts/applications/vehicle/vehicle-customization-router.js');

function fakeSheet({ rendered = false } = {}) {
  const calls = { render: 0, focus: 0 };
  const panel = { closest: () => ({ dataset: { tab: 'stats' } }), scrollIntoView: () => { calls.focus++; } };
  const tabLink = { click: () => { calls.tab = true; } };
  const element = { querySelector: (sel) => sel.startsWith('a.item') ? tabLink : panel };
  return { calls, sheet: { rendered, element: rendered ? element : null, render: async () => { calls.render++; }, _swsePendingShipyardFocus: false }, element };
}
const warns = [];
globalThis.ui = { notifications: { warn: (m) => warns.push(m), error: () => {}, info: () => {} } };

// 1. request classification
assert.equal(route.isLegacyShipyardRequest('customization', { bayMode: 'shipyard' }), true);
assert.equal(route.isLegacyShipyardRequest('customization', { mode: 'shipyard' }), true);
assert.equal(route.isLegacyShipyardRequest('customization', { bayMode: 'garage' }), false, 'Droid Garage stays on the Bay');
assert.equal(route.isLegacyShipyardRequest('sheet', { bayMode: 'shipyard' }), false);

// 2. closed sheet: opened and focus deferred to its next render
{
  const { sheet, calls } = fakeSheet({ rendered: false });
  const ok = await route.openCanonicalShipyard({ type: 'vehicle', name: 'V', sheet });
  assert.equal(ok, true); assert.equal(calls.render, 1); assert.equal(sheet._swsePendingShipyardFocus, true);
}
// 3. open sheet: panel focused immediately, no re-render
{
  const { sheet, calls } = fakeSheet({ rendered: true });
  await route.openCanonicalShipyard({ type: 'vehicle', name: 'V', sheet });
  assert.equal(calls.render, 0); assert.equal(calls.focus, 1); assert.equal(calls.tab, true); assert.equal(sheet._swsePendingShipyardFocus, false);
}
// 4. non-vehicle refused
assert.equal(await route.openCanonicalShipyard({ type: 'character', sheet: { render() { throw new Error('no'); } } }), false);
// 5. target resolution
assert.equal(route.resolveShipyardTarget({ type: 'character' }, {}), null);
const veh = { type: 'vehicle', id: 'v1' };
assert.equal(route.resolveShipyardTarget(veh, {}), veh);
globalThis.game = { actors: { get: (id) => (id === 'v2' ? { type: 'vehicle', id: 'v2' } : undefined) } };
assert.equal(route.resolveShipyardTarget({ type: 'character' }, { targetActorId: 'v2' }).id, 'v2');

// 6. the old router no longer opens the Bay surface
{
  const { sheet, calls } = fakeSheet({ rendered: false });
  await VehicleCustomizationRouter.openVehicleCustomization({ type: 'vehicle', name: 'V', sheet });
  assert.equal(calls.render, 1, 'router opens the vehicle sheet');
}
{
  const src = read('scripts/applications/vehicle/vehicle-customization-router.js');
  assert.doesNotMatch(src, /openSurface\([^)]*'customization'/);
}

// 7. wiring: no entry point opens the legacy shipyard Bay
{
  const host = read('scripts/ui/shell/ShellHost.js');
  assert.match(host, /isLegacyShipyardRequest\(surfaceId, options\)/, 'setSurface redirects every legacy shipyard request');
  const mStart = host.indexOf("if (action === 'modify')"), mEnd = host.indexOf("if (action === 'request-sale')", mStart);
  const modify = host.slice(mStart, mEnd);
  assert.match(modify, /targetActor\.type === 'vehicle'[\s\S]*?this\._openShipyardForAsset\(targetActor/, 'Asset Bay modify on a ship uses the canonical Shipyard');
  assert.match(modify, /this\.setSurface\('customization',/, 'Droid Garage keeps its inline Bay route');
  assert.match(host.slice(host.indexOf('async _openShipyardForAsset')), /VehicleCustomizationRouter\.openVehicleCustomization/, 'router (now canonical) stays the single launcher');
  const sheet = read('scripts/sheets/v2/vehicle-actor-sheet.js');
  const b = sheet.indexOf('[data-action="customize-vehicle"]');
  const handler = sheet.slice(b, b + 700);
  assert.match(handler, /focusShipyardPanel\(root\)/);
  assert.doesNotMatch(handler, /setSurface\('customization'/);
  const base = read('scripts/sheets/v2/actor-sheet-base.js');
  assert.match(base, /_openShipyardForAsset\(this\.actor/, 'vehicle Home Shipyard tile -> canonical');
  assert.match(read('scripts/ui/shell/AssetBaySurfaceService.js'), /Open Shipyard \(ship sheet\)/);
  assert.doesNotMatch(read('scripts/ui/shell/AssetBaySurfaceService.js'), /Modify in Shipyard/);
}

// 8. the legacy Bay shipyard lane never charges or writes
{
  const bay = read('scripts/apps/customization/customization-bay-app.js');
  assert.doesNotMatch(bay, /applyVehicleCustomization\(/);
  assert.match(bay, /legacy Shipyard is retired/);
  assert.doesNotMatch(read('scripts/engine/upgrades/UpgradeService.js'), /VehicleCustomizationEngine/);
}

// 9. D4: ship current HP has one editable field, system.hp.value
{
  const c = await import('../scripts/sheets/v2/vehicle-sheet/vehicle-edit-form-contract.js');
  assert.equal(c.isVehicleFieldWritable('system.hp.value', 'custom'), true);
  assert.equal(c.isVehicleFieldWritable('system.hull.value', 'custom'), false);
  assert.equal(c.isVehicleFieldWritable('system.hull.max', 'custom'), false);
  assert.equal(c.isVehicleFieldWritable('system.hp.max', 'custom'), false, 'max HP is written only by ActorEngine.recomputeHP');
  const tpl = read('templates/actors/vehicle/v2/partials/vehicle-sheet-content.hbs');
  assert.match(tpl, /name="system\.hp\.value"/);
  assert.doesNotMatch(tpl, /name="system\.hull\./);
  const factory = read('scripts/engine/vehicles/vehicle-factory.js');
  assert.match(factory, /hp: \{\s*value: templateSystem\.hp\?\.value/, 'custom-path ships are created with system.hp');
  assert.doesNotMatch(read('scripts/drag-drop/drop-handler.js'), /'system\.hull': template/);
}
console.log('shipyard-legacy-retirement-d3.test.mjs: all assertions passed');
