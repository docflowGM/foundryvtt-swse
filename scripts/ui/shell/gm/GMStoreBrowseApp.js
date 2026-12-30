/**
 * GMStoreBrowseApp — GM-only, actor-less window that hosts the existing Holopad Store surface in its
 * browse-only state (owner decision: a GM with no purchasing character may browse; checkout needs an explicit purchaser).
 *
 * It does NOT implement a second Store. It mounts the same surface-store partial, view model
 * (StoreSurfaceService.buildViewModel(null, { browseOnly: true })) and controller (StoreSurfaceController) the
 * shell uses. It only provides the small host contract the controller needs; no shell contract changes.
 * Cart, checkout and purchaser-dependent actions are refused by the controller while there is no actor;
 * "choose-purchaser" routes through the canonical launcher to the normal per-actor Holopad Store.
 */
import { StoreSurfaceService } from '/systems/foundryvtt-swse/scripts/ui/shell/StoreSurfaceService.js';
import { StoreSurfaceController } from '/systems/foundryvtt-swse/scripts/ui/shell/StoreSurfaceController.js';

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class GMStoreBrowseApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: 'swse-gm-store-browse',
    classes: ['swse', 'swse-gm-store-browse'],
    position: { width: 1100, height: 760 },
    window: { title: 'Holopad Store (GM browse only)', resizable: true }
  };

  static PARTS = {
    body: { template: 'systems/foundryvtt-swse/templates/shell/gm-store-browse.hbs' }
  };

  _browseOptions = { browseOnly: true };
  _controller = null;

  // ---- host contract used by StoreSurfaceController (no actor: browse-only) ----
  get actor() { return null; }
  get shellSurfaceOptions() { return this._browseOptions; }
  /** Read by StoreSurfaceController as host._shellSurfaceOptions (read only; this window is not a ShellHost). */
  get _shellSurfaceOptions() { return this._browseOptions; }

  patchSurfaceOptions(patch = {}, { render = true } = {}) {
    this._browseOptions = { ...this._browseOptions, ...patch, browseOnly: true };
    if (render) void this.render();
  }

  requestSurfaceRender() { return this.render(); }

  /** The controller may switch surfaces; this window only hosts the store. */
  async setSurface() { return this.render(); }

  async _prepareContext(options) {
    if (!game.user?.isGM) return { denied: true };
    const vm = await StoreSurfaceService.buildViewModel(null, { ...this._browseOptions, browseOnly: true });
    return { denied: false, vm };
  }

  async _onRender(context, options) {
    await super._onRender?.(context, options);
    if (context?.denied) return;
    this._controller ??= new StoreSurfaceController(this, null);
    this._controller.attach(this.element);
  }

  async _onClose(options) {
    this._controller?.destroy?.();
    this._controller = null;
    return super._onClose?.(options);
  }
}

let _instance = null;

/** Open (or focus) the GM browse-only Holopad Store window. GM only. */
export async function openGMStoreBrowse() {
  if (!game.user?.isGM) {
    ui.notifications?.warn?.('Only a GM can browse the store without a purchasing character.');
    return null;
  }
  _instance ??= new GMStoreBrowseApp();
  await _instance.render({ force: true });
  return _instance;
}

export default GMStoreBrowseApp;
