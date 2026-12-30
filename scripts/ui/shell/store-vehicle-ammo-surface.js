/**
 * Vehicle ammunition / fuel / supplies purchase VIEW inside the Holopad Store (WP-32 G1).
 *
 * Not a second purchase path: the compatible lines, quotes, payment sources and purchase calls are the existing
 * VehicleAmmunitionPurchaseService / TransactionEngine workflow, driven by the existing context functions in
 * apps/store/store-vehicle-ammunition.js. This module only gives those functions a small store-shaped adapter
 * (actor, vehicleAmmo state, render, close) so the shell store surface can host them. State lives here, keyed by
 * purchaser and vehicle, and is cleared when the view is closed.
 */
import {
  initVehicleAmmunitionContext,
  buildVehicleAmmunitionView,
  bindVehicleAmmunition
} from '/systems/foundryvtt-swse/scripts/apps/store/store-vehicle-ammunition.js';

const stores = new Map();
const keyOf = (actor, ctx) => `${actor?.id}:${ctx?.vehicleId}:${ctx?.mode ?? 'ammunition'}:${ctx?.launcherKey ?? ''}`;

/** The store-shaped adapter for this purchaser and vehicle context (created once, state persists across renders). */
export function getVehicleAmmoStore(actor, ctx, host = null) {
  const key = keyOf(actor, ctx);
  let store = stores.get(key);
  if (!store) {
    store = { actor, vehicleAmmo: null, currentView: null, _onCheckoutComplete: null, render() {}, close() {} };
    initVehicleAmmunitionContext(store, { vehicleAmmunition: ctx });
    stores.set(key, store);
  }
  if (host) {
    store.render = () => host.requestSurfaceRender?.({ reason: 'vehicle-ammunition' });
    store.close = () => {
      stores.delete(key);
      host.patchSurfaceOptions?.({ vehicleAmmunition: null }, { render: false });
      host.requestSurfaceRender?.({ reason: 'vehicle-ammunition-close' });
    };
  }
  return store;
}

/** The view model for the surface, or null when this open is not a vehicle-ammunition open. */
export async function buildVehicleAmmoSurfaceView(actor, ctx) {
  if (!actor || !ctx?.vehicleId) return null;
  return buildVehicleAmmunitionView(getVehicleAmmoStore(actor, ctx));
}

/** Wire the view's controls (quantities, payment source, confirm, cancel) onto the host surface. */
export function bindVehicleAmmoSurface(host, actor, ctx, root, signal) {
  if (!actor || !ctx?.vehicleId) return;
  bindVehicleAmmunition(getVehicleAmmoStore(actor, ctx, host), root, signal);
}

export function clearVehicleAmmoStores() { stores.clear(); }
