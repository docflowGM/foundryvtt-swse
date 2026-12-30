/** WP-32 G1: the Holopad Store hosts the existing vehicle-ammunition purchase view (no second purchase path). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { installSystemsResolver } from './helpers/systems-resolver.mjs';
import { installFoundryStubs } from './helpers/foundry-stubs.mjs';
installSystemsResolver(); installFoundryStubs();
const S = await import('../scripts/ui/shell/store-vehicle-ammo-surface.js');
const ctx = { vehicleId: 'veh1', launcherKey: 'stock:a', mode: 'ammunition' };
const actor = { id: 'p1', name: 'P' };

test('adapter state persists across renders, binds host render/close, and close clears it', () => {
  S.clearVehicleAmmoStores();
  const calls = []; const host = { requestSurfaceRender: o => calls.push(['render', o?.reason]), patchSurfaceOptions: (p, o) => calls.push(['patch', p, o]) };
  const a = S.getVehicleAmmoStore(actor, ctx, host);
  assert.equal(a.vehicleAmmo.vehicleId, 'veh1'); assert.equal(a.vehicleAmmo.quantities['stock:a'], 1); assert.equal(a.vehicleAmmo.payment, 'credits');
  a.vehicleAmmo.quantities['stock:a'] = 3;
  assert.equal(S.getVehicleAmmoStore(actor, ctx, host), a, 'same adapter on re-render');
  assert.equal(S.getVehicleAmmoStore(actor, ctx, host).vehicleAmmo.quantities['stock:a'], 3);
  a.render(); assert.deepEqual(calls[0], ['render', 'vehicle-ammunition']);
  a.close();
  assert.deepEqual(calls[1][1], { vehicleAmmunition: null }); assert.equal(calls[1][2].render, false);
  assert.notEqual(S.getVehicleAmmoStore(actor, ctx, host), a, 'closed context starts fresh');
});

test('a different purchaser or vehicle gets its own state; no context builds no view', async () => {
  S.clearVehicleAmmoStores();
  assert.notEqual(S.getVehicleAmmoStore(actor, ctx), S.getVehicleAmmoStore({ id: 'p2' }, ctx));
  assert.equal(await S.buildVehicleAmmoSurfaceView(actor, null), null);
  assert.equal(await S.buildVehicleAmmoSurfaceView(null, ctx), null);
});

test('surface wiring: service, controller, template and the sheet shortcut route to the one Holopad Store', () => {
  const r = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  assert.match(r('scripts/ui/shell/StoreSurfaceService.js'), /options\.vehicleAmmunition\?\.vehicleId/);
  assert.match(r('scripts/ui/shell/StoreSurfaceController.js'), /bindVehicleAmmoSurface/);
  const tpl = r('templates/shell/partials/surface-store.hbs');
  assert.match(tpl, /else if vm\.vehicleAmmunition/); assert.match(tpl, /data-vehicle-ammo-confirm|vehicle-ammo-confirm/);
  const sc = r('scripts/sheets/v2/vehicle-sheet/vehicle-ammunition-shortcuts.js');
  assert.match(sc, /store-launcher\.js/); assert.doesNotMatch(sc, /store-main\.js/);
});
