/**
 * Canonical Shipyard routing (Doc D3 / D12.1: retire the legacy Shipyard).
 *
 * The one Shipyard authority is VehicleInstallationService, surfaced as the Shipyard panels of the vehicle's own sheet
 * (vehicle-schema-panel.hbs, bound by vehicle-shipyard-actions.js). The former Customization Bay "shipyard" mode
 * (VehicleCustomizationEngine) is no longer a destination: every launcher resolves here instead. No purchase, install
 * or checkout logic lives in this module; it only opens the vehicle sheet and brings the canonical panel into view.
 */

export const SHIPYARD_PANEL_SELECTOR = '.swse-vehicle-shipyard-jobs-panel, .swse-vehicle-installed-panel';

/** True when a surface request targets the retired Customization Bay shipyard lane. */
export function isLegacyShipyardRequest(surfaceId, options = {}) {
  return surfaceId === 'customization' && (options?.bayMode === 'shipyard' || options?.mode === 'shipyard');
}

/** Show the tab holding the canonical Shipyard panel and scroll it into view. Returns true when the panel was found. */
export function focusShipyardPanel(root) {
  const panel = root?.querySelector?.(SHIPYARD_PANEL_SELECTOR);
  if (!panel) return false;
  const tabSection = panel.closest?.('section.tab[data-tab]');
  const tabKey = tabSection?.dataset?.tab;
  if (tabKey) {
    const link = root.querySelector(`a.item[data-tab="${tabKey}"]`);
    link?.click?.();
  }
  panel.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  return true;
}

/** Open the vehicle's own sheet and focus its canonical Shipyard panel (now, or on its next render). */
export async function openCanonicalShipyard(vehicle) {
  const notify = globalThis.ui?.notifications;
  if (!vehicle || vehicle.type !== 'vehicle') {
    notify?.warn?.('Select a vehicle actor before opening the Shipyard.');
    return false;
  }
  const sheet = vehicle.sheet;
  if (!sheet?.render) {
    notify?.warn?.(`${vehicle.name} does not have an openable sheet.`);
    return false;
  }
  sheet._swsePendingShipyardFocus = true;
  if (sheet.rendered && sheet.element) {
    if (focusShipyardPanel(sheet.element)) sheet._swsePendingShipyardFocus = false;
    return true;
  }
  await sheet.render(true);
  return true;
}

/** Resolve the vehicle a legacy shipyard request meant: explicit target id first, then the host's own actor. */
export function resolveShipyardTarget(hostActor, options = {}) {
  const id = options?.targetActorId;
  if (id) {
    const found = globalThis.game?.actors?.get?.(id);
    if (found) return found;
  }
  return hostActor?.type === 'vehicle' ? hostActor : null;
}
