/**
 * ShellHostMixin — Surface/overlay/drawer state for the character sheet shell (Phase 11)
 *
 * Apply this mixin to make any ApplicationV2 class a shell host:
 *
 *   class MySheet extends ShellHostMixin(HandlebarsApplicationMixin(ActorSheetV2)) { ... }
 *
 * The mixin adds:
 *   - Surface state: surfaceId controls which content fills the window
 *   - Overlay state: a modal-like layer above the current surface
 *   - Drawer state: a side panel alongside the current surface
 *   - ShellRouter registration/unregistration on open/close
 *
 * Container classification (Phase 11 Addendum):
 *   Route   → setSurface('progression' | 'chargen' | 'upgrade')
 *   Overlay → openOverlay('upgrade-single-item' | 'confirm-*' | 'warning-*')
 *   Drawer  → openDrawer('item-detail' | 'choice-detail' | 'modifier-breakdown' | ...)
 */

import { ShellRouter } from '/systems/foundryvtt-swse/scripts/ui/shell/ShellRouter.js';
import { ShellSurfaceRegistry } from '/systems/foundryvtt-swse/scripts/ui/shell/ShellSurfaceRegistry.js';
import { SWSELogger } from '/systems/foundryvtt-swse/scripts/utils/logger.js';
import { resolveSurfaceGuard } from '/systems/foundryvtt-swse/scripts/engine/progression/utils/chargen-completion.js';
import { assetModifyAuthorization } from '/systems/foundryvtt-swse/scripts/ui/shell/AssetBaySurfaceService.js';
import { ShellSurfaceState } from '/systems/foundryvtt-swse/scripts/ui/shell/ShellSurfaceState.js';
import { ShellMutationGuard } from '/systems/foundryvtt-swse/scripts/ui/shell/ShellMutationGuard.js';
import { ShellUiStatePreserver } from '/systems/foundryvtt-swse/scripts/ui/shell/ShellUiStatePreserver.js';
import { sheetSurfaceRedrawsOnHolonetSync, sheetSurfaceRedrawsOnActorUpdate, actorUpdateRelation } from '/systems/foundryvtt-swse/scripts/ui/shell/shell-redraw-rules.js';
import { isLegacyShipyardRequest, openCanonicalShipyard, resolveShipyardTarget } from '/systems/foundryvtt-swse/scripts/ui/shell/canonical-shipyard-route.js';
import { MessengerSurfaceController } from '/systems/foundryvtt-swse/scripts/ui/shell/MessengerSurfaceController.js';
import { AtlasSurfaceController } from '/systems/foundryvtt-swse/scripts/ui/shell/AtlasSurfaceController.js';
import { TransmissionDecryptionSurfaceController } from '/systems/foundryvtt-swse/scripts/ui/shell/TransmissionDecryptionSurfaceController.js';

/**
 * @param {class} BaseClass - The ApplicationV2 base class to mix into
 * @returns {class}
 */
export function ShellHostMixin(BaseClass) {
  return class ShellHostMixinClass extends BaseClass {

    // ─── Surface State ──────────────────────────────────────────────────────────

    /** @type {string} Active surface: 'sheet' | 'progression' | 'chargen' | 'upgrade' */
    _shellSurface = 'sheet';

    /** @type {object} Options passed to the current surface */
    _shellSurfaceOptions = {};

    /** @type {{overlayId: string, options: object}|null} Active overlay */
    _shellOverlay = null;

    /** @type {{drawerId: string, options: object}|null} Active drawer */
    _shellDrawer = null;

    /** @type {{modalId: string, options: object}|null} Active modal */
    _shellModal = null;

    /** @type {number|null} Holonet sync hook id */
    _holonetSyncHookId = null;
    _actorSyncHookId = null;
    _actorRenderDebounce = null;

    /** @type {Set<string>} Thread ids currently being auto-marked read. */
    _holonetReadSyncInFlight = new Set();

    /** @type {number|null} Debounce handle for Holonet-driven shell rerenders. */
    _holonetRenderDebounce = null;

    /** @type {object|null} Captured Messenger UI state restored after rerender. */
    _pendingMessengerUiState = null;

    /** @type {ShellSurfaceState|null} Canonical per-surface UI state store. */
    _shellSurfaceState = null;

    /** @type {Promise|null} Coalesced shell surface render promise. */
    _shellRenderPromise = null;

    /** @type {boolean} Prevents double-render storms when Messenger action handlers already scheduled a refresh. */
    _messengerActionRefreshQueued = false;

    /** @type {Set<string>} Player-originated Messenger socket requests waiting for GM commit sync. */
    _messengerPendingRequestIds = new Set();

    /** @type {{starts:number[], suppressUntil:number, delayedRender:number|null, warnedAt:number}} Home render storm circuit breaker. */
    _homeRenderGuard = { starts: [], suppressUntil: 0, delayedRender: null, warnedAt: 0 };

    // ─── Accessors ──────────────────────────────────────────────────────────────

    get shellSurface() { return this._shellSurface; }
    get shellSurfaceOptions() { return this._shellSurfaceOptions; }
    get shellOverlay() { return this._shellOverlay; }
    get shellDrawer() { return this._shellDrawer; }
    get shellModal() { return this._shellModal; }

    // ─── Surface Routing ────────────────────────────────────────────────────────

    /**
     * Switch the active surface (ROUTE container).
     * Clears overlay and drawer when the surface changes.
     *
     * @param {string} surfaceId
     * @param {object} [options]
     */
    async setSurface(surfaceId, options = {}) {
      // PROGRESSION INTEGRITY: the level-up surface is only for characters whose chargen is complete. This is the single
      // choke point for sheet buttons, shortcuts, Holopad routes, commands and direct navigation.
      const guard = resolveSurfaceGuard(this.actor || this.document, surfaceId, options ?? {});
      if (guard.action === 'block') {
        ui?.notifications?.warn?.(guard.message);
        SWSELogger.warn('[ShellHost] Level-up surface refused', { actor: (this.actor || this.document)?.id, state: guard.resolution?.state, problems: guard.resolution?.problems });
        return;
      }
      if (guard.action === 'redirect') {
        SWSELogger.warn('[ShellHost] Level-up surface redirected to chargen', { actor: (this.actor || this.document)?.id, state: guard.resolution?.state });
        surfaceId = guard.surfaceId;
        options = guard.options;
      }
      if (isLegacyShipyardRequest(surfaceId, options)) {
        // D3/D12.1: no inline legacy Shipyard. Any remaining caller lands on the canonical vehicle-sheet Shipyard panel.
        const shipyardTarget = resolveShipyardTarget(this.actor || this.document, options);
        await openCanonicalShipyard(shipyardTarget);
        return;
      }
      const normalizedSurfaceId = surfaceId === 'upgrade' ? 'workbench' : surfaceId;
      SWSELogger.debug(`[ShellHost] setSurface: ${this._shellSurface} → ${normalizedSurfaceId}`);
      this._ensureShellSurfaceState();
      this._shellSurface = normalizedSurfaceId;
      const nextOptions = this._shellSurfaceState.patch(normalizedSurfaceId, options ?? {});
      ShellMutationGuard.withSurfaceOptionsMutation(this, () => { this._shellSurfaceOptions = nextOptions; });
      // Surface transitions clear the overlay/drawer stack
      this._shellOverlay = null;
      this._shellDrawer = null;
    }

    _ensureShellSurfaceState() {
      ShellMutationGuard.install(this, { label: 'ShellHostMixin', logger: SWSELogger });
      ShellUiStatePreserver.install(this, { logger: SWSELogger });
      if (!this._shellSurfaceState) {
        this._shellSurfaceState = new ShellSurfaceState({
          [this._shellSurface || 'home']: this._shellSurfaceOptions || {}
        });
      }
      return this._shellSurfaceState;
    }

    getSurfaceState(surfaceId = this._shellSurface) {
      return this._ensureShellSurfaceState().get(surfaceId);
    }

    patchSurfaceState(surfaceId = this._shellSurface, patch = {}, { render = false, reason = 'surface-state-patch' } = {}) {
      const next = this._ensureShellSurfaceState().patch(surfaceId, patch);
      if (surfaceId === this._shellSurface) {
        ShellMutationGuard.withSurfaceOptionsMutation(this, () => { this._shellSurfaceOptions = next; });
      }
      if (render) void this.requestSurfaceRender({ reason, surfaceId });
      return next;
    }

    patchSurfaceOptions(patch = {}, options = {}) {
      return this.patchSurfaceState(this._shellSurface, patch, options);
    }

    requestSurfaceRender({ reason = 'surface-render', surfaceId = this._shellSurface, preserveUi = true } = {}) {
      const guard = this._homeRenderGuard ??= { starts: [], suppressUntil: 0, delayedRender: null, warnedAt: 0 };
      const now = Date.now();
      if ((surfaceId || this._shellSurface) === 'home') {
        guard.starts = (guard.starts || []).filter(ts => now - ts < 1800);
        if (now < Number(guard.suppressUntil || 0)) {
          if (!guard.delayedRender) {
            guard.delayedRender = window.setTimeout(() => {
              guard.delayedRender = null;
              if (this.rendered && this._shellSurface === 'home') void this.requestSurfaceRender({ reason: 'home-render-storm-recovery', surfaceId: 'home' });
            }, Math.max(120, Number(guard.suppressUntil || 0) - now));
          }
          return Promise.resolve(this);
        }
        if (guard.starts.length >= 12) {
          guard.suppressUntil = now + 900;
          if (now - Number(guard.warnedAt || 0) > 5000) {
            guard.warnedAt = now;
            SWSELogger.warn('[ShellHost] Suppressed a home-surface render storm; a recovery render will run after the storm window.');
          }
          return Promise.resolve(this);
        }
      }

      if (this._shellRenderPromise) {
      if (preserveUi) this._shellUiStatePreserver?.capture?.(this.element, { surfaceId, reason: `${reason}:coalesced-before-render` });
      return this._shellRenderPromise;
    }
      this._shellRenderPromise = Promise.resolve().then(async () => {
        SWSELogger.debug(`[ShellHost] requestSurfaceRender: ${surfaceId} (${reason})`);
        if (preserveUi) this._shellUiStatePreserver?.capture?.(this.element, { surfaceId, reason: `${reason}:before-render` });
        while (this._isRendering) {
          await new Promise(resolve => window.setTimeout(resolve, 0));
        }
        return ShellMutationGuard.withSurfaceRender(this, () => this.render(false), { reason, surfaceId });
      }).finally(() => {
        this._shellRenderPromise = null;
      });
      return this._shellRenderPromise;
    }

    /**
     * Return to the primary sheet surface.
     */
    async returnToSheet() {
      await this.setSurface('sheet');
      await this.requestSurfaceRender({ reason: 'return-to-sheet', surfaceId: 'sheet' });
    }

    // ─── Overlay Management ─────────────────────────────────────────────────────

    /**
     * Open an overlay above the current surface (OVERLAY container).
     *
     * @param {string} overlayId
     * @param {object} [options]
     */
    async openOverlay(overlayId, options = {}) {
      SWSELogger.debug(`[ShellHost] openOverlay: ${overlayId}`);
      this._shellOverlay = { overlayId, options };
    }

    /**
     * Close the current overlay.
     */
    async closeOverlay() {
      this._shellOverlay = null;
    }

    // ─── Drawer Management ──────────────────────────────────────────────────────

    /**
     * Open a side drawer alongside the current surface (DRAWER container).
     *
     * @param {string} drawerId
     * @param {object} [options]
     */
    async openDrawer(drawerId, options = {}) {
      SWSELogger.debug(`[ShellHost] openDrawer: ${drawerId}`);
      this._shellDrawer = { drawerId, options };
    }

    /**
     * Close the current drawer.
     */
    async closeDrawer() {
      this._shellDrawer = null;
    }

    // ─── Modal Management ───────────────────────────────────────────────────────

    /**
     * Open a blocking modal layer.
     *
     * @param {string} modalId
     * @param {object} [options]
     */
    async openModal(modalId, options = {}) {
      this._shellModal = { modalId, options };
    }

    /**
     * Close the current modal.
     */
    async closeModal() {
      this._shellModal = null;
    }

    // ─── Lifecycle Hooks ────────────────────────────────────────────────────────

    /**
     * Override _prepareContext to inject shell state into the template context.
     * Builds surface view model when a non-sheet surface is active.
     */
    async _prepareContext(options) {
      const context = await super._prepareContext(options);

      context.shellSurface = this._shellSurface;
      context.shellSurfaceOptions = this._shellSurfaceOptions;
      context.shellOverlay = this._shellOverlay;
      context.shellDrawer = this._shellDrawer;
      context.shellModal = this._shellModal;
      context.shellIsSheet = this._shellSurface === 'sheet';

      // Build surface view model for non-sheet surfaces
      if (this._shellSurface !== 'sheet') {
        try {
          const actor = this.actor || this.document;
          context.shellSurfaceVm = await ShellSurfaceRegistry.buildSurfaceVm({
            actor,
            surfaceId: this._shellSurface,
            surfaceOptions: this._shellSurfaceOptions,
            shellHost: this
          });
        } catch (err) {
          SWSELogger.error('[ShellHost] Surface VM build failed:', err);
          context.shellSurfaceVm = { error: err.message, surfaceId: this._shellSurface };
        }
      }

      // Build overlay view model if overlay is active
      if (this._shellOverlay) {
        try {
          const actor = this.actor || this.document;
          context.shellOverlayVm = await ShellSurfaceRegistry.buildOverlayVm({
            actor,
            overlayId: this._shellOverlay.overlayId,
            overlayOptions: this._shellOverlay.options,
            shellHost: this
          });
        } catch (err) {
          SWSELogger.error('[ShellHost] Overlay VM build failed:', err);
          context.shellOverlayVm = { error: err.message };
        }
      }

      // Build drawer view model if drawer is active
      if (this._shellDrawer) {
        try {
          const actor = this.actor || this.document;
          context.shellDrawerVm = await ShellSurfaceRegistry.buildDrawerVm({
            actor,
            drawerId: this._shellDrawer.drawerId,
            drawerOptions: this._shellDrawer.options,
            shellHost: this
          });
        } catch (err) {
          SWSELogger.error('[ShellHost] Drawer VM build failed:', err);
          context.shellDrawerVm = { error: err.message };
        }
      }

      return context;
    }

    /**
     * Override _onRender to wire shell-level events (back button, overlay close, etc.)
     * and register with ShellRouter.
     */
    async _onRender(context, options) {
      if (this._shellSurface === 'home') {
        const guard = this._homeRenderGuard ??= { starts: [], suppressUntil: 0, delayedRender: null, warnedAt: 0 };
        const now = Date.now();
        guard.starts = (guard.starts || []).filter(ts => now - ts < 1800);
        guard.starts.push(now);
      }
      await super._onRender(context, options);
      this._shellUiStatePreserver?.restore?.(this.element, { surfaceId: this._shellSurface });

      const actor = this.actor || this.document;
      if (actor?.id) {
        ShellRouter.register(actor.id, this);
      }

      if (this._holonetSyncHookId == null) {
        this._holonetSyncHookId = Hooks.on('swseHolonetUpdated', (syncData = {}) => {
          if (!this.rendered) return;
          if (sheetSurfaceRedrawsOnHolonetSync(this._shellSurface, syncData)) {
            this._scheduleHolonetSurfaceRender(syncData);
          }
        });
      }

      // FC-108: Allies/Mentor repaint on actor updates through the same rules table (UI only, debounced, no actor writes).
      if (this._actorSyncHookId == null) {
        this._actorSyncHookId = Hooks.on('updateActor', (updated, changes = {}) => {
          if (!this.rendered) return;
          const owner = this.actor || this.document;
          const relation = actorUpdateRelation(owner, updated);
          if (!sheetSurfaceRedrawsOnActorUpdate(this._shellSurface, changes, relation)) return;
          if (this._actorRenderDebounce) window.clearTimeout(this._actorRenderDebounce);
          this._actorRenderDebounce = window.setTimeout(() => {
            this._actorRenderDebounce = null;
            if (this.rendered) void this.requestSurfaceRender({ reason: 'actor-sync', surfaceId: this._shellSurface });
          }, 120);
        });
      }

      // Shell event wiring is owned by the sheet class (SWSEV2ActorSheetBase._wireShellEvents, signal-torn-down).
    }

    /**
     * Wire Asset Bay owner dashboard actions.
     * Asset Bay is the centralized control point for owned property actors.
     * It opens owned droid/vehicle actor sheets for play/status, and routes
     * modifications into Garage or Shipyard so property management stays
     * separate from the owner's main character sheet.
     */
    _wireAssetBaySurfaceEvents(root, signal) {
      const surfaceRoot = root.querySelector('[data-shell-region="surface-asset-bay"]');
      if (!surfaceRoot) {
        SWSELogger.warn('[AssetBay] Surface root not found while wiring events.');
        return;
      }

      SWSELogger.debug('[AssetBay] Wiring delegated action handler', {
        mode: surfaceRoot.dataset.bayMode || this._shellSurfaceOptions?.bayMode || 'all'
      });

      surfaceRoot.addEventListener('click', async (ev) => {
        const el = ev.target?.closest?.('[data-asset-bay-action]');
        if (!el || !surfaceRoot.contains(el)) return;
        ev.preventDefault();
        ev.stopPropagation();
        ev.stopImmediatePropagation?.();

        const action = el.dataset.assetBayAction;
        const rawActorId = el.dataset.actorId || '';
        const bayModeFromEl = el.dataset.bayMode || surfaceRoot.dataset.bayMode || this._shellSurfaceOptions?.bayMode || this._shellSurfaceOptions?.mode || 'all';
        SWSELogger.log('[AssetBay] action clicked', {
          action,
          actorId: rawActorId || null,
          bayMode: bayModeFromEl,
          disabled: !!el.disabled
        });

        if (el.disabled) {
          SWSELogger.debug('[AssetBay] Ignored disabled action', { action, actorId: rawActorId || null });
          return;
        }
        if (!action) {
          SWSELogger.warn('[AssetBay] Clicked asset bay control without action dataset', { dataset: { ...el.dataset } });
          return;
        }

        try {
          if (action === 'switch-mode') {
            const bayMode = el.dataset.bayMode || 'all';
            SWSELogger.log('[AssetBay] switching mode', { bayMode });
            await this.setSurface('asset-bay', {
              source: 'asset-bay-filter',
              bayMode,
              mode: bayMode
            });
            await this.requestSurfaceRender({ reason: `asset-bay-${bayMode}-filter`, surfaceId: 'asset-bay' });
            return;
          }

          if (action === 'design-ship' || action === 'review-designs' || action === 'ship-projects') {
            // Custom starship construction: the dialogs collect input; CustomVehicleConstructionService decides.
            const ui = await import('/systems/foundryvtt-swse/scripts/ui/shell/construction-designer-ui.js');
            const result = action === 'design-ship' ? await ui.openShipDesigner(this.actor)
              : action === 'ship-projects' ? await ui.openShipProjects(this.actor) : await ui.openDesignReview();
            if (result?.success) await this.requestSurfaceRender({ reason: `asset-bay-${action}`, surfaceId: 'asset-bay' });
            return;
          }

          if (!rawActorId) {
            SWSELogger.warn('[AssetBay] Missing actor id for action', { action, dataset: { ...el.dataset } });
            ui.notifications?.warn?.('That asset action is missing an actor id. See console for details.');
            return;
          }

          const actorId = this._normalizeAssetActorId(rawActorId);
          const targetActor = game.actors?.get?.(actorId) ?? null;
          if (!targetActor) {
            SWSELogger.warn('[AssetBay] Actor not found for action', { action, rawActorId, actorId });
            ui.notifications?.warn?.('That owned actor could not be found. See console for details.');
            await this.requestSurfaceRender({ reason: 'asset-bay-missing-actor', surfaceId: 'asset-bay' });
            return;
          }

          SWSELogger.debug('[AssetBay] resolved target actor', {
            action,
            actorId: targetActor.id,
            actorName: targetActor.name,
            actorType: targetActor.type
          });

          if (action === 'open-sheet') {
            if (!targetActor.sheet?.render) {
              SWSELogger.warn('[AssetBay] Target actor has no renderable sheet', { actorId: targetActor.id, actorName: targetActor.name });
              ui.notifications?.warn?.(`${targetActor.name} does not have an openable sheet.`);
              return;
            }
            targetActor.sheet.render(true);
            return;
          }

          if (action === 'modify') {
            const modifyAuth = assetModifyAuthorization({ user: game.user, ownerActor: this.actor, assetActor: targetActor });
            if (!modifyAuth.allowed) {
              ui.notifications?.warn?.(`You cannot modify ${targetActor.name} from here (${modifyAuth.reason}).`);
              return;
            }
            const bayMode = bayModeFromEl || (targetActor.type === 'vehicle' ? 'shipyard' : 'garage');
            if (targetActor.type === 'vehicle') {
              // D3/D12.1: the legacy Customization Bay shipyard lane is retired; ships are modified only through the
              // vehicle sheet's canonical Shipyard panel (VehicleInstallationService).
              await this._openShipyardForAsset(targetActor, { source: 'asset-bay' });
              return;
            }
            SWSELogger.log('[AssetBay] launching modification route', { bayMode, actorId: targetActor.id, actorType: targetActor.type });
            // PART 7 — Asset Bay routing symmetry (Phase 1). Garage and Shipyard
            // both stay inline inside the OWNER's already-open Holopad — neither
            // opens the asset's own actor sheet as a second window. The prior
            // special case here routed vehicles through VehicleCustomizationRouter
            // -> ShellRouter.openSurface(vehicle, ...), which opened/reused the
            // VEHICLE's own shell (a second window) and dropped the ownerActor
            // reference, breaking "return to Asset Bay". VehicleCustomizationRouter
            // itself is untouched and remains the correct entry point for direct
            // vehicle-sheet Shipyard access (see _openShipyardForAsset's other
            // caller below, for the vehicle's own home-surface tile).
            await this.setSurface('customization', {
              source: 'asset-bay',
              returnSurface: 'asset-bay',
              ownerActorId: this.actor?.id ?? this.document?.id ?? '',
              targetActorId: targetActor.id,
              bayMode,
              mode: bayMode,
              contextMode: 'modifyExisting'
            });
            await this.requestSurfaceRender({ reason: `${bayMode}-asset-bay-launch`, surfaceId: 'customization' });
            return;
          }

          if (action === 'request-sale') {
            const { initiateAssetResale } = await import('/systems/foundryvtt-swse/scripts/apps/store/resale-ui.js');
            await initiateAssetResale(targetActor, this.actor);
            return;
          }

          if (action === 'grant-access') {
            const bayMode = bayModeFromEl || (targetActor.type === 'vehicle' ? 'shipyard' : 'garage');
            SWSELogger.log('[AssetBay] opening grant access dialog', { bayMode, actorId: targetActor.id });
            await this._promptGrantAssetAccess(targetActor, bayMode);
            return;
          }

          SWSELogger.warn('[AssetBay] Unknown asset bay action', { action, dataset: { ...el.dataset } });
          ui.notifications?.warn?.(`Unknown asset action: ${action}`);
        } catch (err) {
          SWSELogger.error('[AssetBay] action failed', {
            action,
            actorId: rawActorId || null,
            bayMode: bayModeFromEl,
            error: err?.message,
            stack: err?.stack
          });
          ui.notifications?.error?.(`Asset Bay action failed: ${err.message}`);
        }
      }, { signal });
    }


    _normalizeAssetActorId(value) {
      return String(value ?? '').replace(/^Actor\./, '').replace(/^Compendium\.[^.]+\.[^.]+\.Actor\./, '').trim();
    }

    // (The former _idsFromAssetReference / _resolveAssetOwnerActor were unreferenced and carried a second owner parser that disagreed with the
    // canonical recorded-owner authority (droid-asset-owner.js); they are removed. Ownership checks use assetModifyAuthorization.)

    async _openShipyardForAsset(targetVehicle, options = {}) {
      try {
        const { VehicleCustomizationRouter } = await import('/systems/foundryvtt-swse/scripts/applications/vehicle/vehicle-customization-router.js');
        return await VehicleCustomizationRouter.openVehicleCustomization(targetVehicle);
      } catch (err) {
        SWSELogger.error('[ShellHost] Failed to open the canonical Shipyard:', err);
        ui.notifications?.error?.('Failed to open the Shipyard. See console for details.');
        return false;
      }
    }


    async _promptGrantAssetAccess(assetActor, bayMode = 'garage') {
      if (!game.user?.isGM) {
        ui.notifications?.warn?.('Only a GM can grant droid or ship access.');
        return false;
      }
      const recipients = Array.from(game.users?.contents ?? game.users ?? [])
        .filter(user => !user?.isGM && user?.character)
        .map(user => ({ user, actor: user.character }))
        .filter(row => row.actor?.id);
      if (!recipients.length) {
        ui.notifications?.warn?.('No player character actors are available to receive this asset.');
        return false;
      }

      const checkboxes = recipients.map(({ actor }) => `
        <label style="display:block;margin:.25rem 0;">
          <input type="checkbox" name="recipientActorIds" value="${actor.id}" checked>
          ${actor.name}
        </label>`).join('');
      const primaryOptions = recipients.map(({ actor }) => `<option value="${actor.id}">${actor.name}</option>`).join('');
      const label = bayMode === 'shipyard' ? 'ship' : 'droid';
      const content = `
        <form class="swse-asset-grant-dialog">
          <p>Grant access to <strong>${assetActor.name}</strong>. One ${label} actor is shared; this does not copy the asset or charge credits.</p>
          <label>Primary owner / captain
            <select name="primaryActorId">${primaryOptions}</select>
          </label>
          <fieldset style="margin-top:.5rem;">
            <legend>Access recipients</legend>
            ${checkboxes}
          </fieldset>
        </form>`;

      return new Promise(resolve => {
        new Dialog({
          title: `Grant ${assetActor.name}`,
          content,
          buttons: {
            grant: {
              icon: '<i class="fas fa-gift"></i>',
              label: 'Grant Access',
              callback: async (html) => {
                try {
                  const form = html?.[0]?.querySelector?.('form') ?? html?.querySelector?.('form');
                  const data = new FormData(form);
                  const recipientActorIds = data.getAll('recipientActorIds').map(String).filter(Boolean);
                  const recipientActors = recipientActorIds.map(id => game.actors?.get?.(id)).filter(Boolean);
                  const primaryOwnerActor = game.actors?.get?.(String(data.get('primaryActorId') || '')) ?? recipientActors[0] ?? null;
                  if (!recipientActors.length) {
                    ui.notifications?.warn?.('Select at least one recipient actor.');
                    resolve(false);
                    return;
                  }
                  const { AssetGrantService } = await import('/systems/foundryvtt-swse/scripts/engine/assets/AssetGrantService.js');
                  await AssetGrantService.grantAssetAccess({
                    assetActor,
                    recipientActors,
                    primaryOwnerActor,
                    shared: recipientActors.length > 1,
                    grantSource: `${bayMode}-gm-grant`,
                    requesterId: game.user?.id ?? null,
                    notes: `Granted from ${bayMode === 'shipyard' ? 'Shipyard' : 'Garage'}.`
                  });
                  ui.notifications?.info?.(`${assetActor.name} access granted to ${recipientActors.length} actor(s).`);
                  await this.requestSurfaceRender({ reason: 'asset-bay-grant-access', surfaceId: 'asset-bay' });
                  resolve(true);
                } catch (err) {
                  SWSELogger.error('[ShellHost] Asset grant failed:', err);
                  ui.notifications?.error?.(`Asset grant failed: ${err.message}`);
                  resolve(false);
                }
              }
            },
            cancel: { label: 'Cancel', callback: () => resolve(false) }
          },
          default: 'grant',
          close: () => resolve(false)
        }).render(true);
      });
    }

    _holonetMessengerThreadId(record, element = null) {
      const dataset = element?.dataset || {};
      const metadata = record?.metadata || {};
      const actionOptions = metadata.actionOptions || {};
      const direct = dataset.holonetThreadId || actionOptions.threadId || metadata.threadId || record?.threadId;
      if (direct) return String(direct);
      const projection = Array.isArray(record?.projections)
        ? record.projections.find(entry => String(entry?.surfaceType || entry?.type || '').toLowerCase().includes('messenger') && (entry?.threadId || entry?.metadata?.threadId))
        : null;
      return projection?.threadId || projection?.metadata?.threadId ? String(projection.threadId || projection.metadata.threadId) : '';
    }

    _holonetMessengerSourceRecordId(record, element = null) {
      const dataset = element?.dataset || {};
      const metadata = record?.metadata || {};
      const actionOptions = metadata.actionOptions || {};
      return String(dataset.holonetSourceRecordId || actionOptions.sourceRecordId || metadata.sourceRecordId || metadata.recordId || record?.id || '');
    }

    _holonetRecordRouteData(record, element = null) {
      const dataset = element?.dataset || {};
      const metadata = record?.metadata || {};
      const route = metadata.route || {};
      const actionOptions = metadata.actionOptions || {};
      const sourceFamily = String(record?.sourceFamily || '').toLowerCase();
      const intent = String(record?.intent || '').toLowerCase();
      const surface = String(
        dataset.holonetActionSurface
        || actionOptions.surface
        || metadata.actionSurface
        || dataset.routeId
        || metadata.routeId
        || route.surface
        || route.routeId
        || ''
      ).toLowerCase();
      const threadId = this._holonetMessengerThreadId(record, element);
      const sourceRecordId = this._holonetMessengerSourceRecordId(record, element);
      const appMode = String(dataset.appMode || actionOptions.appMode || metadata.appMode || route.appMode || '').toLowerCase();
      const routeIntent = String(dataset.routeIntent || actionOptions.routeIntent || metadata.routeIntent || route.routeIntent || intent || '').toLowerCase();
      const targetActorId = this._normalizeAssetActorId(
        dataset.actorId
        || actionOptions.targetActorId
        || actionOptions.actorId
        || metadata.targetActorId
        || metadata.actorId
        || metadata.draftActorId
        || route.targetActorId
        || route.actorId
        || ''
      );
      const bayMode = String(dataset.bayMode || actionOptions.bayMode || metadata.bayMode || route.bayMode || '').toLowerCase();
      return {
        sourceFamily,
        intent,
        surface,
        threadId,
        sourceRecordId,
        appMode,
        routeIntent,
        targetActorId,
        bayMode,
        tab: dataset.tabTarget || actionOptions.tab || metadata.tab || route.tab || null,
        sheetAnchor: dataset.sheetAnchor || actionOptions.sheetAnchor || metadata.sheetAnchor || route.sheetAnchor || null,
        workbenchCategory: dataset.workbenchCategory || actionOptions.category || metadata.workbenchCategory || route.category || null,
        initialCategory: dataset.initialCategory || actionOptions.initialCategory || metadata.initialCategory || route.initialCategory || null,
        mode: dataset.mode || actionOptions.mode || metadata.mode || route.mode || null,
        entryPoint: dataset.entryPoint || actionOptions.entryPoint || metadata.entryPoint || route.entryPoint || null
      };
    }

    _inferHolonetBayMode(record, routeData = {}) {
      if (routeData.bayMode) return routeData.bayMode;
      const family = routeData.sourceFamily;
      const approvalType = String(record?.metadata?.approvalType || record?.metadata?.assetType || '').toLowerCase();
      const targetActor = routeData.targetActorId ? game.actors?.get?.(routeData.targetActorId) : null;
      const type = String(targetActor?.type || approvalType || '').toLowerCase();
      if (family === 'garage' || family === 'droid' || type.includes('droid')) return 'garage';
      if (family === 'shipyard' || family === 'ship' || type.includes('vehicle') || type.includes('ship')) return 'shipyard';
      return 'all';
    }

    async _openHolonetSurface(surfaceId, options = {}, reason = 'holonet-route') {
      await this.setSurface(surfaceId, options);
      if (this._shellDrawer?.drawerId === 'holonet-notifications') await this.closeDrawer();
      await this.requestSurfaceRender({ reason, surfaceId });
      return true;
    }

    /**
     * Surface-controller attach/teardown, called by the sheet's single wiring authority
     * (SWSEV2ActorSheetBase._wireShellEvents) after every render.
     */
    _syncAtlasSurfaceController(root) {
      if (this._shellSurface === 'atlas') {
        this._atlasSurfaceController ??= new AtlasSurfaceController(this, this.actor || this.document);
        this._atlasSurfaceController.attach(root);
      } else {
        this._atlasSurfaceController?.destroy?.();
      }
    }

    _syncTransmissionDecryptionSurfaceController(root) {
      if (this._shellSurface === 'transmission-decryption') {
        this._transmissionDecryptionSurfaceController ??= new TransmissionDecryptionSurfaceController(this, this.actor || this.document);
        this._transmissionDecryptionSurfaceController.attach(root);
      } else {
        this._transmissionDecryptionSurfaceController?.destroy?.();
      }
    }

    /** Home-feed HoloNet row click: mark read, then route the record through the shared action router. */
    async _handleHomeFeedRecordClick(el) {
      const recordId = el?.dataset?.holonetRecordId;
      if (!recordId) return;
      try {
        const { HolonetEngine } = await import('/systems/foundryvtt-swse/scripts/holonet/holonet-engine.js');
        const { HolonetDeliveryRouter } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-delivery-router.js');
        const recipientId = HolonetDeliveryRouter.getCurrentRecipientId();
        const record = await HolonetEngine.getRecord?.(recordId);
        if (recipientId) await HolonetEngine.markRead(recordId, recipientId);
        if (record && await this._routeHolonetRecordAction(record, el)) return;
        SWSELogger.warn('[ShellHost] HoloNet feed record had no actionable route', {
          recordId,
          routeId: el.dataset.routeId || null,
          sourceFamily: record?.sourceFamily || null,
          intent: record?.intent || null
        });
        await this.requestSurfaceRender({ reason: 'holonet-record-read' });
      } catch (err) {
        SWSELogger.error('[ShellHost] Failed to process HoloNet feed record:', err);
        ui?.notifications?.warn?.('Unable to open that HoloNet item. See console for details.');
      }
    }

    async _routeHolonetRecordAction(record, element = null) {
      const routeData = this._holonetRecordRouteData(record, element);
      const family = routeData.sourceFamily;
      const surface = routeData.surface;
      const intent = routeData.intent;
      const routeIntent = routeData.routeIntent;
      const isJob = routeData.appMode === 'jobs'
        || routeIntent.includes('job')
        || intent.includes('job')
        || String(record?.metadata?.category || '').toLowerCase().includes('job');

      SWSELogger.debug('[ShellHost] Routing HoloNet record', {
        recordId: record?.id,
        family,
        surface,
        intent,
        routeIntent,
        threadId: routeData.threadId || null,
        targetActorId: routeData.targetActorId || null
      });

      if (routeData.threadId && (family === 'messenger' || surface === 'messenger' || isJob)) {
        return this._openHolonetSurface('messenger', {
          source: 'holonet-notice',
          appMode: isJob ? 'jobs' : 'chat',
          threadId: routeData.threadId,
          compose: false,
          ...(routeData.sourceRecordId ? { highlightRecordId: routeData.sourceRecordId } : {})
        }, isJob ? 'holonet-open-job-thread' : 'holonet-open-messenger-thread');
      }

      if (surface === 'store' || family === 'store') {
        return this._openHolonetSurface('store', {
          source: 'holonet-notice',
          mode: routeData.mode || null,
          initialCategory: routeData.initialCategory || null,
          tab: routeData.tab || null,
          entryPoint: routeData.entryPoint || null,
          highlightRecordId: record?.id || null
        }, 'holonet-open-store');
      }

      if (surface === 'asset-bay' || family === 'approvals' || family === 'garage' || family === 'shipyard' || family === 'droid' || family === 'ship') {
        const bayMode = this._inferHolonetBayMode(record, routeData);
        return this._openHolonetSurface('asset-bay', {
          source: 'holonet-notice',
          bayMode,
          mode: bayMode,
          targetActorId: routeData.targetActorId || null,
          highlightActorId: routeData.targetActorId || null,
          highlightRecordId: record?.id || null
        }, 'holonet-open-asset-bay');
      }

      if (surface === 'workbench' || family === 'workbench') {
        return this._openHolonetSurface('workbench', {
          source: 'holonet-notice',
          selectedCategoryId: routeData.workbenchCategory || routeData.initialCategory || null,
          category: routeData.workbenchCategory || routeData.initialCategory || null,
          mode: routeData.mode || null,
          highlightRecordId: record?.id || null
        }, 'holonet-open-workbench');
      }

      if (surface === 'allies' || family === 'allies' || family === 'faction' || family === 'follower') {
        return this._openHolonetSurface('allies', {
          source: 'holonet-notice',
          tab: routeData.tab || null,
          targetActorId: routeData.targetActorId || null,
          highlightRecordId: record?.id || null
        }, 'holonet-open-allies');
      }

      if (surface === 'games' || family === 'games') {
        return this._openHolonetSurface('games', {
          source: 'holonet-notice',
          mode: routeData.mode || null,
          highlightRecordId: record?.id || null
        }, 'holonet-open-games');
      }

      if (surface === 'training' || surface === 'progression' || family === 'training' || family === 'progression') {
        return this._openHolonetSurface('progression', {
          source: 'holonet-notice',
          stepId: routeData.entryPoint || routeData.mode || null,
          highlightRecordId: record?.id || null
        }, 'holonet-open-training');
      }

      if (surface === 'mentor' || family === 'mentor') {
        return this._openHolonetSurface('mentor', {
          source: 'holonet-notice',
          highlightRecordId: record?.id || null
        }, 'holonet-open-mentor');
      }

      if (surface === 'sheet' || family === 'healing') {
        await this.setSurface('sheet', {
          source: 'holonet-notice',
          tab: routeData.tab || 'overview',
          sheetAnchor: routeData.sheetAnchor || 'health',
          highlightRecordId: record?.id || null
        });
        if (this._shellDrawer?.drawerId === 'holonet-notifications') await this.closeDrawer();
        await this.requestSurfaceRender({ reason: 'holonet-open-sheet', surfaceId: 'sheet' });
        return true;
      }

      SWSELogger.warn('[ShellHost] HoloNet record has no actionable route', {
        recordId: record?.id,
        family,
        surface,
        intent,
        routeData
      });
      return false;
    }

    async _wireHolonetNotificationDrawerEvents(root, signal) {
      const drawerRoot = root.querySelector('[data-drawer-id="holonet-notifications"]');
      if (!drawerRoot) return;

      const { HolonetNoticeCenterService } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-notice-center-service.js');
      const { HolonetEngine } = await import('/systems/foundryvtt-swse/scripts/holonet/holonet-engine.js');
      const recipientId = await HolonetNoticeCenterService.currentRecipientId();

      drawerRoot.querySelectorAll('[data-holonet-record-id]').forEach(el => {
        el.addEventListener('click', async (ev) => {
          ev.preventDefault();
          const recordId = el.dataset.holonetRecordId;
          if (!recordId || !recipientId) return;
          const record = await HolonetEngine.getRecord?.(recordId);
          await HolonetEngine.markRead(recordId, recipientId);
          if (record && await this._routeHolonetRecordAction(record, el)) {
            return;
          }
          await this.requestSurfaceRender({ reason: 'holonet-record-read' });
        }, { signal });
      });

      drawerRoot.querySelectorAll('[data-holonet-action="mark-all-read"]').forEach(el => {
        el.addEventListener('click', async (ev) => {
          ev.preventDefault();
          await HolonetNoticeCenterService.markAllRead(recipientId);
          await this.requestSurfaceRender({ reason: 'holonet-mark-all-read' });
        }, { signal });
      });
    }


    _getMessengerSurfaceController() {
      this._messengerSurfaceController ??= new MessengerSurfaceController(this, this.actor || this.document);
      this._messengerSurfaceController.setActor?.(this.actor || this.document);
      return this._messengerSurfaceController;
    }

    _scheduleHolonetSurfaceRender(syncData = {}) {
      this._getMessengerSurfaceController()?.scheduleHolonetSurfaceRender(syncData);
    }

    async _refreshMessengerSurface(options = {}) {
      return this._getMessengerSurfaceController()?.refreshSurface(options);
    }

    _captureMessengerUiState(root = this.element, overrides = {}) {
      return this._getMessengerSurfaceController()?.captureUiState(root, overrides) ?? { ...overrides };
    }

    _restoreMessengerUiState(root = this.element) {
      return this._getMessengerSurfaceController()?.restoreUiState(root);
    }

    async _wireMessengerSurfaceEvents(root, signal = null) {
      return this._getMessengerSurfaceController()?.attach(root, signal);
    }

    /**
     * Unregister from ShellRouter when the sheet closes.
     */
    async close(options) {
      const actor = this.actor || this.document;
      if (actor?.id) {
        ShellRouter.unregister(actor.id);
      }
      try {
        const { CustomizationSurfaceAdapter } = await import('/systems/foundryvtt-swse/scripts/ui/shell/CustomizationSurfaceAdapter.js');
        CustomizationSurfaceAdapter.destroyForHost?.(this);
      } catch (err) {
        SWSELogger.warn('[ShellHost] Failed to destroy customization adapters for closing host:', err);
      }
      if (this._homeRenderGuard?.delayedRender) {
        window.clearTimeout(this._homeRenderGuard.delayedRender);
        this._homeRenderGuard.delayedRender = null;
      }
      this._atlasSurfaceController?.destroy?.();
      this._transmissionDecryptionSurfaceController?.destroy?.();
      if (this._holonetSyncHookId != null) {
        Hooks.off('swseHolonetUpdated', this._holonetSyncHookId);
        this._holonetSyncHookId = null;
      }
      if (this._actorSyncHookId != null) {
        Hooks.off('updateActor', this._actorSyncHookId);
        this._actorSyncHookId = null;
      }
      if (this._actorRenderDebounce) {
        window.clearTimeout(this._actorRenderDebounce);
        this._actorRenderDebounce = null;
      }
      return super.close(options);
    }
  };
}
