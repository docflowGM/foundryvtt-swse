import { focusShipyardPanel } from '/systems/foundryvtt-swse/scripts/ui/shell/canonical-shipyard-route.js';
import { RenderAssertions } from "/systems/foundryvtt-swse/scripts/core/render-assertions.js";
import { ActorPerfDiagnostics } from "/systems/foundryvtt-swse/scripts/utils/actor-perf-diagnostics.js";
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { classifyVehicleActorSource } from "/systems/foundryvtt-swse/scripts/domain/vehicles/vehicle-runtime-contract.js";
import { swseLogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { HouseRuleService } from "/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js";
import { getActorSheetThemeGroups } from "/systems/foundryvtt-swse/scripts/theme/actor-sheet-theme-registry.js";
import { ShellRouter } from "/systems/foundryvtt-swse/scripts/ui/shell/ShellRouter.js";
import { ShellSurfaceRegistry } from "/systems/foundryvtt-swse/scripts/ui/shell/ShellSurfaceRegistry.js";
import { ThemeResolutionService } from "/systems/foundryvtt-swse/scripts/ui/theme/theme-resolution-service.js";
import { VehicleOperatingContextService } from "/systems/foundryvtt-swse/scripts/engine/vehicles/vehicle-operating-context-service.js";
import { VehicleLogisticsService } from "/systems/foundryvtt-swse/scripts/engine/vehicles/vehicle-logistics-service.js";
import { FUEL_EVENTS } from "/systems/foundryvtt-swse/scripts/domain/vehicles/vehicle-logistics.js";
import { askFuelConfig, askOccupants, askConsumablesRemaining, askFuelEvent } from "/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/vehicle-logistics-dialogs.js";
import { openVehicleAmmunitionStore } from "/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/vehicle-ammunition-shortcuts.js";
import { bindWeaponActions } from "/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/vehicle-weapon-ops.js";
import { VehicleStockAmmoConfigService } from "/systems/foundryvtt-swse/scripts/engine/vehicles/vehicle-stock-ammo-config-service.js";
import { askBatteryCount } from "/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/vehicle-stock-ammo-config-dialog.js";
import { askInterdictionArea } from "/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/vehicle-stock-ammo-config-dialog.js";
import { askStockAmmoConfig } from "/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/vehicle-stock-ammo-config-dialog.js";
import { VehicleFireModeService } from "/systems/foundryvtt-swse/scripts/engine/vehicles/vehicle-fire-mode-service.js";
import { bindShipyardActions, createDefaultShipyardDeps, bindOperatingActions, createDefaultOperatingDeps } from "/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/vehicle-shipyard-actions.js";
import { VehicleInstallationService } from "/systems/foundryvtt-swse/scripts/engine/vehicles/vehicle-installation-service.js";
import { classifyVehicleActorRuntime } from "/systems/foundryvtt-swse/scripts/domain/vehicles/vehicle-runtime-contract.js";
import { loadUnusedEpTable } from "/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/vehicle-schema-view-model.js";
import { buildVehicleSheetContext, parseCargoString } from "/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/vehicle-context-builder.js";
import { VehicleRulesAdapter } from "/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/vehicle-rules-adapter.js";
import { bindVehicleCrewAssignmentControls } from "/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/vehicle-crew-assignment-controls.js";
// Imported for its module-load side effect only: registers the GM-only,
// non-mutating SWSE.debug.vehicleCrew.inspect(vehicleUuid) diagnostics
// command (Phase 7). Not otherwise referenced from this file.
import "/systems/foundryvtt-swse/scripts/engine/crew/vehicle-crew-diagnostics.js";
import { StarshipManeuversEngine } from "/systems/foundryvtt-swse/scripts/engine/StarshipManeuversEngine.js";
import { SubsystemEngine } from "/systems/foundryvtt-swse/scripts/engine/combat/starship/subsystem-engine.js";
import { EnhancedShields } from "/systems/foundryvtt-swse/scripts/engine/combat/starship/enhanced-shields.js";
import { EnhancedEngineer } from "/systems/foundryvtt-swse/scripts/engine/combat/starship/enhanced-engineer.js";
import { EnhancedPilot } from "/systems/foundryvtt-swse/scripts/engine/combat/starship/enhanced-pilot.js";
import { EnhancedCommander } from "/systems/foundryvtt-swse/scripts/engine/combat/starship/enhanced-commander.js";
import { VehicleTurnController } from "/systems/foundryvtt-swse/scripts/engine/combat/starship/vehicle-turn-controller.js";
import { bindVehicleRuleControls } from "/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/vehicle-rule-controls.js";
import { SWSEV2ActorSheetBase } from "/systems/foundryvtt-swse/scripts/sheets/v2/actor-sheet-base.js";
import { activateBrowseInspect } from "/systems/foundryvtt-swse/scripts/sheets/v2/shared/browse-inspect-ui.js";
import { applyVehicleTabSemantics, tabKeyAfter } from "/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/vehicle-tab-navigation.js";
import { isVehicleFieldWritable, coerceVehicleFieldValue } from "/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/vehicle-edit-form-contract.js";
import { SWSERoll } from "/systems/foundryvtt-swse/scripts/combat/rolls/enhanced-rolls.js";
import { buildSheetActionEconomyContext, sanitizeSheetRenderContext } from "/systems/foundryvtt-swse/scripts/sheets/v2/shared/sheet-render-context.js";







/**
 * SWSEV2VehicleSheet
 *
 * Phase 4 sheet-architecture separation: all vehicle-only context building,
 * event wiring, and form submission for the SWSE V2 vehicle actor sheet.
 * Extracted verbatim from the former monolithic SWSEV2CharacterSheet
 * (scripts/sheets/v2/character-sheet.js), which previously served all four
 * actor types (character, npc, droid, vehicle) from one class. Registered
 * in index.js for the "vehicle" actor type only.
 */
export class SWSEV2VehicleSheet extends SWSEV2ActorSheetBase {

  /**
   * Vehicle-specific render wiring, called by SWSEV2ActorSheetBase._onRender
   * after its shared preamble. Mirrors the original _onRender vehicle branch
   * verbatim: vehicles never call activateListeners(), so DropResolutionEngine
   * never binds for them -- bindVehicleCrewAssignmentControls, invoked from
   * _wireVehicleActorModeEvents, is this sheet's own independent drop stack.
   */
  _onRenderActorSheet(root, signal) {
    this._wireVehicleActorModeEvents(root, signal);
    // shared browse/inspect surface (weapons + installed systems): UI state only; operations are the existing data-action handlers
    activateBrowseInspect(this, root, { signal });

    if (this.actor?.id && !this._shellRouterRegistered) {
      ShellRouter.register(this.actor.id, this);
      this._shellRouterRegistered = true;
    }
    this._wireShellEvents(root, signal);
  }

  async _prepareContextForActorSheet({ useVehicleSheet, actor, rawContext, context, actorModeContext, derived, contextTimer }) {
    if (useVehicleSheet) {
      const vehicleContext = await this._prepareVehicleActorSheetContext({
        actor,
        rawContext,
        context,
        actorModeContext,
        derived
      });
      contextTimer.end({ mode: 'vehicle' });
      return vehicleContext;
    }

    // SWSEV2VehicleSheet is only ever registered for actor.type === 'vehicle'
    // (see index.js), so useVehicleSheet -- which mirrors actor.type -- is
    // always true here in practice. This branch mirrors the original guard
    // clause verbatim as a defensive fallback rather than assuming that
    // invariant unconditionally.
    contextTimer.end({ mode: 'vehicle-unexpected' });
    return context;
  }

  async _prepareVehicleActorSheetContext({ actor, context = {}, actorModeContext, derived = {} } = {}) {
    if (actor?.type !== 'vehicle') {
      throw new Error(`SWSEV2VehicleSheet requires actor type "vehicle", got "${actor?.type}"`);
    }

    const system = actor.system ?? {};
    // Capacity comes only from the (published) cargo string; unknown stays
    // unknown. There is no invented 500 default.
    const cargoParsed = parseCargoString(system?.cargo);
    const cargoCapacity = cargoParsed.known ? cargoParsed.kilograms : null;
    let totalCargoWeight = 0;
    const cargoItems = Array.from(actor.items ?? []).filter(item => item.type === 'equipment');
    for (const item of cargoItems) {
      const weight = Number(item.system?.weight ?? 0) || 0;
      const quantity = Number(item.system?.quantity ?? 1) || 1;
      totalCargoWeight += weight * quantity;
    }
    const cargoState = cargoCapacity === null ? 'unknown'
      : totalCargoWeight > cargoCapacity * 1.1 ? 'over' : totalCargoWeight > cargoCapacity * 0.8 ? 'near' : 'normal';

    // Failed provenance: no rule contexts are derived from the unverified source.
    const ruleContexts = classifyVehicleActorRuntime(actor).kind === 'invalid-canonical' ? {} : VehicleRulesAdapter.buildAllRuleContexts(actor);
    const epTable = await loadUnusedEpTable();
    // Installable choices for the Shipyard panel; a failed load simply offers none.
    const shipyardCatalog = await VehicleInstallationService.loadCatalog().catch(() => null);
    const panelContext = ActorPerfDiagnostics.time(
      ms => ActorPerfDiagnostics.recordSheetContext('vehicle', ms),
      () => buildVehicleSheetContext(actor, context, {
        subsystemData: ruleContexts.subsystemData,
        subsystemPenalties: ruleContexts.subsystemPenalties,
        shieldZones: ruleContexts.shieldZones,
        powerData: ruleContexts.powerData,
        pilotData: ruleContexts.pilotData,
        commanderData: ruleContexts.commanderData,
        turnPhaseData: ruleContexts.turnPhaseData,
        totalCargoWeight,
        cargoState,
        epTable,
        catalog: shipyardCatalog
      })
    );

    let actionEconomy = buildSheetActionEconomyContext({ active: false });
    if (game.combat && game.combat.combatants.some(c => c.actor?.id === actor.id)) {
      try {
        const combatId = game.combat.id;
        const { ActionEconomyPersistence } = await import('/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-persistence.js');
        const { ActionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/action/action-engine-v2.js');
        const turnState = ActionEconomyPersistence.getTurnState(actor, combatId);
        const state = ActionEngine.getVisualState(turnState);
        const breakdown = ActionEngine.getTooltipBreakdown(turnState);
        const enforcementMode = HouseRuleService.getString('actionEconomyMode', 'loose');
        actionEconomy = buildSheetActionEconomyContext({
          turnState,
          state,
          breakdown,
          enforcementMode,
          active: true
        });
      } catch (err) {
        swseLogger.warn('[SWSEV2CharacterSheet] Vehicle action economy context failed', {
          actorId: actor?.id,
          actorName: actor?.name,
          error: err?.message
        });
      }
    }

    let shellSurfaceVm = null;
    let shellOverlayVm = null;
    let shellDrawerVm = null;
    const _safeCloneVm = (value) => {
      try {
        return foundry.utils.deepClone(value);
      } catch (_err) {
        return value;
      }
    };

    if (this._shellSurface && this._shellSurface !== 'sheet') {
      try {
        const raw = await ShellSurfaceRegistry.buildSurfaceVm({
          actor,
          surfaceId: this._shellSurface,
          surfaceOptions: this._shellSurfaceOptions,
          shellHost: this
        });
        shellSurfaceVm = _safeCloneVm(raw);
      } catch (err) {
        swseLogger.error('[ShellHost] Vehicle surface VM build failed:', err);
        shellSurfaceVm = { error: err.message, surfaceId: this._shellSurface };
      }
    }

    if (this._shellOverlay) {
      try {
        const raw = await ShellSurfaceRegistry.buildOverlayVm({
          actor,
          overlayId: this._shellOverlay.overlayId,
          overlayOptions: this._shellOverlay.options,
          shellHost: this
        });
        shellOverlayVm = _safeCloneVm(raw);
      } catch (err) {
        swseLogger.error('[ShellHost] Vehicle overlay VM build failed:', err);
        shellOverlayVm = { error: err.message };
      }
    }

    if (this._shellDrawer) {
      try {
        const raw = await ShellSurfaceRegistry.buildDrawerVm({
          actor,
          drawerId: this._shellDrawer.drawerId,
          drawerOptions: this._shellDrawer.options,
          shellHost: this
        });
        shellDrawerVm = _safeCloneVm(raw);
      } catch (err) {
        swseLogger.error('[ShellHost] Vehicle drawer VM build failed:', err);
        shellDrawerVm = { error: err.message };
      }
    }

    const equipment = Array.from(actor.items ?? []).filter(item => item.type === 'equipment').map(item => ({
      id: item.id,
      name: item.name,
      type: item.type,
      img: item.img,
      system: foundry.utils.duplicate(item.system ?? {})
    }));
    const weapons = Array.from(actor.items ?? []).filter(item => item.type === 'weapon').map(item => ({
      id: item.id,
      name: item.name,
      type: item.type,
      img: item.img,
      system: foundry.utils.duplicate(item.system ?? {})
    }));
    const ownedActorMap = {};
    for (const entry of system.ownedActors || []) {
      const ownedActor = game.actors?.get?.(entry.id);
      if (ownedActor) {
        ownedActorMap[entry.id] = {
          id: ownedActor.id,
          name: ownedActor.name,
          type: ownedActor.type,
          img: ownedActor.img
        };
      }
    }

    const hp = derived.hp ?? { value: 0, max: 1, percent: 0, warning: false, critical: false };
    const sheetThemeContext = ThemeResolutionService.buildSurfaceContext({ actor });
    const safeShellSurfaceOptions = sanitizeSheetRenderContext(this._shellSurfaceOptions, { rootKey: 'vehicleShellSurfaceOptions' }) || {};
    const safeShellOverlay = sanitizeSheetRenderContext(this._shellOverlay, { rootKey: 'vehicleShellOverlay' }) || null;
    const safeShellDrawer = sanitizeSheetRenderContext(this._shellDrawer, { rootKey: 'vehicleShellDrawer' }) || null;
    const finalContext = {
      ...context,
      _sheetContractVersion: 1,
      actor: {
        id: actor.id,
        uuid: actor.uuid,
        name: actor.name,
        type: actor.type,
        img: actor.img
      },
      document: {
        id: actor.id,
        uuid: actor.uuid,
        name: actor.name,
        type: actor.type,
        img: actor.img
      },
      system: foundry.utils.duplicate(system),
      derived,
      ...actorModeContext,
      isVehicleActor: true,
      useVehicleSheet: true,
      actorSheetModeLabel: actorModeContext.actorSheetMode?.label ?? 'Vehicle Actor',
      sheetTheme: sheetThemeContext.themeKey,
      sheetThemeGroups: getActorSheetThemeGroups(sheetThemeContext.themeKey),
      sheetMotionStyle: sheetThemeContext.motionStyle,
      sheetMotionOptions: ThemeResolutionService.getMotionOptions(),
      sheetThemeStyleInline: sheetThemeContext.themeStyleInline,
      sheetMotionStyleInline: sheetThemeContext.motionStyleInline,
      sheetSurfaceStyleInline: sheetThemeContext.surfaceStyleInline,
      editable: this.isEditable,
      user: {
        id: game.user.id,
        name: game.user.name,
        role: game.user.role
      },
      actionEconomy,
      hpPercent: Math.max(0, Math.min(100, Number(hp.percent ?? 0) || 0)),
      hpWarning: hp.warning ?? false,
      hpCritical: hp.critical ?? false,
      ctWarning: Number(system?.conditionTrack?.current ?? 0) > 0,
      cargoCapacity: cargoCapacity === null ? null : Math.round(cargoCapacity * 100) / 100,
      totalCargoWeight: Math.round(totalCargoWeight * 100) / 100,
      cargoState,
      items: Array.from(actor.items ?? []).map(item => ({
        id: item.id,
        name: item.name,
        type: item.type,
        img: item.img,
        system: foundry.utils.duplicate(item.system ?? {})
      })),
      equipment,
      weapons,
      ownedActorMap,
      ...panelContext,
      houseRuleContexts: {
        subsystemPanel: ruleContexts.subsystemData ? {
          subsystemData: ruleContexts.subsystemData,
          subsystemPenalties: ruleContexts.subsystemPenalties
        } : null,
        shieldPanel: ruleContexts.shieldZones ? { shieldZones: ruleContexts.shieldZones } : null,
        powerPanel: ruleContexts.powerData || null,
        pilotPanel: ruleContexts.pilotData || null,
        commanderPanel: ruleContexts.commanderData || null,
        turnPhasePanel: ruleContexts.turnPhaseData || null
      },
      starshipManeuvers: StarshipManeuversEngine.getManeuversForActor(actor),
      shellSurface: this._shellSurface,
      shellSurfaceOptions: safeShellSurfaceOptions,
      shellOverlay: safeShellOverlay,
      shellDrawer: safeShellDrawer,
      shellIsSheet: this._shellSurface === 'sheet',
      shellSurfaceVm,
      shellOverlayVm,
      shellDrawerVm
    };

    const serializableContext = sanitizeSheetRenderContext(finalContext, { rootKey: 'vehicleContext' });
    RenderAssertions.assertContextSerializable(serializableContext, 'SWSEV2VehicleSheet');
    this._currentContext = serializableContext;
    return serializableContext;
  }

  _requestedVehicleTab() {
    const shellTab = this._shellSurfaceOptions?.tab || this.shellSurfaceOptions?.tab;
    // A new shell-requested tab wins once; afterwards the user's open tab survives redraws.
    const shellTabIsNew = shellTab && shellTab !== this._vehicleShellTabSeen;
    if (shellTabIsNew) this._vehicleShellTabSeen = shellTab;
    const requested = shellTabIsNew ? shellTab : (this._vehicleActiveTab || shellTab);
    return typeof requested === 'string' && requested.trim() ? requested.trim() : 'overview';
  }

  _activateVehicleTab(root, tabName = 'overview') {
    if (!(root instanceof HTMLElement)) return;
    const requested = String(tabName || 'overview');
    const hasRequestedTab = [...root.querySelectorAll('.sheet-content .tab')]
      .some(tab => tab.dataset?.tab === requested);
    const target = hasRequestedTab ? requested : 'overview';
    // Remember the open tab so a redraw (e.g. after a rule control click) keeps it.
    this._vehicleActiveTab = target;

    root.querySelectorAll('.sheet-tabs .item').forEach(button => {
      button.classList.toggle('active', button.dataset?.tab === target);
    });

    root.querySelectorAll('.sheet-content .tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset?.tab === target);
    });
    this._vehicleTabUid ??= Math.random().toString(36).slice(2, 8);
    applyVehicleTabSemantics(root, target, this._vehicleTabUid);
  }

  _wireVehicleActorModeEvents(root, signal) {
    if (!(root instanceof HTMLElement)) return;

    this._activateVehicleTab(root, this._requestedVehicleTab());

    // Crew-assignment buttons (assign/open/remove), station drag-and-drop,
    // the weapon-mount/crew-skill Fire buttons, and generic weapon/cargo
    // drop routing. This is the vehicle sheet's actual listener path
    // (_onRender returns early for vehicles before activateListeners()), so
    // it is bound here rather than in the character-mode listener path.
    bindVehicleCrewAssignmentControls(this, root, { signal });

    root.querySelectorAll('.sheet-tabs .item').forEach(tabBtn => {
      tabBtn.addEventListener('click', (ev) => {
        ev.preventDefault();
        const tabName = ev.currentTarget?.dataset?.tab;
        if (!tabName) return;
        this._activateVehicleTab(root, tabName);
      }, { signal });
      tabBtn.addEventListener('keydown', (ev) => {
        const keys = [...root.querySelectorAll('.sheet-tabs .item')].map(el => el.dataset?.tab);
        const key = ev.key === 'Enter' || ev.key === ' ' ? ev.currentTarget?.dataset?.tab : tabKeyAfter(keys, ev.currentTarget?.dataset?.tab, ev.key);
        if (!key) return;
        ev.preventDefault();
        this._activateVehicleTab(root, key);
        root.querySelector(`.sheet-tabs .item[data-tab="${key}"]`)?.focus();
      }, { signal });
    });

    root.querySelectorAll('.swse-v2-condition-step').forEach(el => {
      el.addEventListener('click', async (ev) => {
        ev.preventDefault();
        const step = Number(ev.currentTarget?.dataset?.step);
        if (!Number.isFinite(step)) return;
        if (typeof this.actor?.setConditionTrackStep === 'function') {
          await this.actor.setConditionTrackStep(step);
        } else if (this.actor) {
          await ActorEngine.updateActor(this.actor, { 'system.conditionTrack.current': step });
        }
      }, { signal });
    });

    const improveBtn = root.querySelector('.swse-v2-condition-improve');
    improveBtn?.addEventListener('click', async (ev) => {
      ev.preventDefault();
      await this.actor?.improveConditionTrack?.();
    }, { signal });

    const worsenBtn = root.querySelector('.swse-v2-condition-worsen');
    worsenBtn?.addEventListener('click', async (ev) => {
      ev.preventDefault();
      await this.actor?.worsenConditionTrack?.();
    }, { signal });

    root.querySelectorAll('.swse-v2-open-item').forEach(el => {
      el.addEventListener('click', (ev) => {
        ev.preventDefault();
        const itemId = ev.currentTarget?.dataset?.itemId ?? ev.currentTarget?.dataset?.weaponId;
        const item = this.actor?.items?.get?.(itemId);
        item?.sheet?.render?.(true);
      }, { signal });
    });

    root.querySelectorAll('[data-action="open-owned"]').forEach(btn => {
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        const actorId = ev.currentTarget?.dataset?.actorId;
        const ownedActor = actorId ? game.actors?.get?.(actorId) : null;
        ownedActor?.sheet?.render?.(true);
      }, { signal });
    });

    root.querySelectorAll('[data-action="remove-owned"]').forEach(btn => {
      btn.addEventListener('click', async (ev) => {
        ev.preventDefault();
        const actorId = ev.currentTarget?.dataset?.actorId;
        if (!actorId || !this.actor) return;
        const owned = this.actor.system?.ownedActors?.filter(o => o.id !== actorId) || [];
        await ActorEngine.updateActor(this.actor, { 'system.ownedActors': owned }, { source: 'vehicle-actor-shell-owned-actors' });
      }, { signal });
    });

    root.querySelectorAll('[data-action="roll-weapon"], [data-action="roll-weapon-attack"]').forEach(el => {
      el.addEventListener('click', async (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        ev.stopImmediatePropagation?.();
        const itemId = ev.currentTarget?.dataset?.itemId ?? ev.currentTarget?.dataset?.weaponId;
        if (!itemId || !this.actor) return;
        const item = this.actor.items?.get?.(itemId);
        if (!item) return;
        await this._runCanonicalAttackWithPreroll(item, {
          source: 'weapon-roll-button',
          sourceElement: ev.currentTarget,
          companionSource: ev.currentTarget,
          sheet: this
        });
      }, { signal });
    });

    // Phase 5A fix: these render on the Pilot/Engineering starship-maneuver
    // list (vehicle-sheet-content.hbs) with data-item-id/data-actor-id/
    // data-item-uuid already shaped to match StarshipManeuversEngine's ref
    // argument, but had no listener anywhere. The engine method names match
    // the action names exactly (useManeuver/regainManeuver) — this was clearly
    // built for these buttons and simply never wired.
    root.querySelectorAll('[data-action="useManeuver"]').forEach(btn => {
      btn.addEventListener('click', async (ev) => {
        ev.preventDefault();
        const { itemId, actorId, itemUuid } = ev.currentTarget?.dataset ?? {};
        await StarshipManeuversEngine.useManeuver(this.actor, { itemId, actorId, uuid: itemUuid });
        this.render?.(false);
      }, { signal });
    });

    root.querySelectorAll('[data-action="regainManeuver"]').forEach(btn => {
      btn.addEventListener('click', async (ev) => {
        ev.preventDefault();
        const { itemId, actorId, itemUuid } = ev.currentTarget?.dataset ?? {};
        await StarshipManeuversEngine.regainManeuver(this.actor, { itemId, actorId, uuid: itemUuid });
        this.render?.(false);
      }, { signal });
    });

    // Phase 5A: "Import Vehicle" has no authoritative implementation anywhere
    // in the codebase (verified: no importVehicle-style function exists in any
    // engine/subsystem). Per fix policy C, this control is disabled with an
    // explanation rather than inventing an import mechanic.
    root.querySelectorAll('[data-action="import-vehicle"]').forEach(btn => {
      btn.setAttribute('disabled', 'disabled');
      btn.title = 'Vehicle import is not implemented yet.';
      btn.setAttribute('aria-disabled', 'true');
    });

    // Phase 5A fix: the shared Ability Matrix panel (abilities-panel.hbs,
    // used by Character/Droid tabs and this Vehicle sheet alike — vehicles
    // carry ability scores for e.g. computer/pilot-relevant checks) renders
    // [data-action="toggle-abilities"] and [data-action="roll-ability"] for
    // every actor type that includes it, but Vehicle never inherited the
    // Character-like sheet's handlers for them (Vehicle extends
    // SWSEV2ActorSheetBase directly, not the Character/NPC/Droid chain).
    // "Roll for Attributes" is template-gated to actor.type === "character"
    // already and is correctly absent here; these two are not gated and were
    // genuinely unreachable. Reuses the exact same DOM toggle / SWSERoll call
    // as the Character-like implementation.
    root.querySelectorAll('[data-action="toggle-abilities"]').forEach(button => {
      button.addEventListener('click', (ev) => {
        ev.preventDefault();
        const panel = button.closest('.abilities-panel');
        if (!panel) return;
        const isExpanded = panel.classList.toggle('abilities-expanded');
        panel.querySelectorAll('.ability-row').forEach(row => {
          const collapsed = row.querySelector('.ability-collapsed');
          const expanded = row.querySelector('.ability-expanded');
          if (collapsed) collapsed.style.display = isExpanded ? 'none' : 'flex';
          if (expanded) expanded.style.display = isExpanded ? (expanded.dataset?.expandedDisplay || 'flex') : 'none';
        });
        button.setAttribute('aria-expanded', String(isExpanded));
        button.textContent = isExpanded ? 'Collapse' : (button.dataset?.collapsedLabel || 'Edit Defenses');
      }, { signal });
    });

    root.querySelectorAll('[data-action="roll-ability"]').forEach(button => {
      button.addEventListener('click', async (ev) => {
        ev.preventDefault();
        const abilityKey = button.dataset.ability;
        if (!abilityKey) return;
        try {
          await SWSERoll.rollAbility(this.actor, abilityKey, { showDialog: true, sourceElement: button, companionSource: button, sheet: this, showRollCompanion: true });
        } catch (err) {
          ui?.notifications?.error?.(`Ability roll failed: ${err.message}`);
        }
      }, { signal });
    });

    // Rule-gated controls (turn, order, maneuver, power, shields, repair):
    // a switched-off house rule now says so instead of failing silently (FC-030).
    // AMEND-34: a control without its data target answers with a structured refusal, never a bare falsy value.
    const missingTarget = (what) => ({ ok: false, status: 'refused', reason: 'MISSING_TARGET', message: `No ${what} was selected for this control.` });
    bindVehicleRuleControls(root, this.actor, {
      rules: {
        turn: VehicleTurnController,
        pilot: EnhancedPilot,
        commander: EnhancedCommander,
        engineer: EnhancedEngineer,
        shields: EnhancedShields,
        subsystems: SubsystemEngine
      },
      notify: globalThis.ui?.notifications,
      localize: (k) => globalThis.game?.i18n?.localize?.(k),
      run: {
        'repair-subsystem': (actor, el) => el.dataset?.subsystem ? SubsystemEngine.repairSubsystem(actor, el.dataset.subsystem) : missingTarget('subsystem'),
        'shield-focus': (actor, el) => el.dataset?.zone ? EnhancedShields.focusShields(actor, el.dataset.zone) : missingTarget('shield zone'),
        'shield-equalize': (actor) => EnhancedShields.equalizeShields(actor),
        'power-adjust': (actor, el) => {
          const { system, direction } = el.dataset ?? {};
          if (!system || !direction) return missingTarget('power system');
          const allocation = EnhancedEngineer.getPowerAllocation(actor);
          const current = allocation?.[system] ?? 2;
          allocation[system] = direction === 'up' ? Math.min(4, current + 1) : Math.max(0, current - 1);
          return EnhancedEngineer.allocatePower(actor, allocation);
        },
        'set-maneuver': (actor, el) => el.dataset?.maneuver ? EnhancedPilot.setManeuver(actor, el.dataset.maneuver) : missingTarget('maneuver'),
        'set-order': (actor, el) => el.dataset?.order ? EnhancedCommander.issueOrder(actor, el.dataset.order) : missingTarget('order'),
        'advance-phase': (actor) => VehicleTurnController.advancePhase(actor),
        'reset-turn': (actor) => VehicleTurnController.startTurn(actor)
      }
    }, signal);

    root.querySelectorAll('[data-action="save-vehicle"]').forEach(btn => {
      btn.addEventListener('click', async (ev) => {
        ev.preventDefault();
        await this._onSubmitVehicleActorForm(ev);
      }, { signal });
    });

    // Shipyard installation work: governed service calls only (no direct ledger/jobs edits).
    if (this.actor) bindShipyardActions(root, this.actor, createDefaultShipyardDeps(VehicleInstallationService));
    if (this.actor) bindWeaponActions(root, this.actor, { service: { fireMode: VehicleFireModeService, ammoConfig: VehicleStockAmmoConfigService }, notify: globalThis.ui.notifications, askAmmoConfig: askStockAmmoConfig, openAmmunitionStore: openVehicleAmmunitionStore, logistics: { initialize: (v, o) => VehicleLogisticsService.initialize(v, o), gmConfigureFuel: (v, o) => VehicleLogisticsService.gmConfigureFuel(v, o), gmSetOccupants: (v, o) => VehicleLogisticsService.gmSetOccupants(v, o), gmSetConsumables: (v, o) => VehicleLogisticsService.gmSetConsumables(v, o), consumeFuel: (v, o) => VehicleLogisticsService.consumeFuel(v, o), newFuelEventId: v => VehicleLogisticsService.newFuelEventId(v), fuelEvents: FUEL_EVENTS }, askFuelConfig, askOccupants, askConsumablesRemaining, askFuelEvent, askInterdictionArea, askBatteryCount });
    if (this.actor) bindOperatingActions(root, this.actor, createDefaultOperatingDeps(VehicleOperatingContextService));

    // D3/D12.1: the legacy Customization Bay shipyard lane is retired. The "Shipyard" buttons bring this sheet's own
    // canonical Shipyard panel (VehicleInstallationService) into view; they never switch to the Bay surface.
    root.querySelectorAll('[data-action="customize-vehicle"]').forEach(btn => {
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        if (!this.actor) return;
        if (!focusShipyardPanel(root)) globalThis.ui?.notifications?.warn?.('The Shipyard panel is not available for this vehicle.');
      }, { signal });
    });
    if (this._swsePendingShipyardFocus) {
      this._swsePendingShipyardFocus = false;
      focusShipyardPanel(root);
    }
  }

  /**
   * GOVERNANCE OVERRIDE: Form submission through ActorEngine
   *
   * ⚠️ CRITICAL: This method COMPLETELY BYPASSES Foundry's default form submission.
   *
   * WHY THIS IS NECESSARY:
   * - Foundry's default path: _onSubmitForm → _prepareSubmitData → actor.update()
   * - Our system: All actor.update() calls must go through ActorEngine.updateActor()
   * - Reason: MutationInterceptor blocks unauthorized writes to system.derived.* and system.hp.max
   * - Those fields are SSOT (Single Source of Truth), computed by DerivedCalculator and ActorEngine
   *
   * IMPLEMENTATION:
   * - This override intercepts the form event before it reaches Foundry's submission pipeline
   * - Collects FormData, coerces types, filters protected fields
   * - Routes updates through ActorEngine.apply() governance layer
   * - Returns early to prevent Foundry's default _processSubmitData from running
   *
   * VERSION CONSTRAINTS:
   * - Requires Foundry V13+ (AppV2 architecture)
   * - If Foundry significantly changes AppV2.render() or form handling, this must be reviewed
   * - Not compatible with V11 or earlier (they use Application API, not ApplicationV2)
   *
   * WHAT WOULD BREAK:
   * - Removing this: actor.update() calls would be blocked by MutationInterceptor
   * - Direct actor.update() in templates/items/etc would silently fail
   * - Sheet would appear to accept input but changes wouldn't persist
   *
   * @param {Event} event - Form submission event
   * @returns {Promise<void>}
   */

  async _onSubmitVehicleActorForm(event) {
    event?.preventDefault?.();
    const sourceAssessment = classifyVehicleActorSource(this.actor, undefined, { mode: 'runtime' });
    if (sourceAssessment.kind === 'invalid-canonical')
      throw new Error('UNIVERSAL_VEHICLE_SHEET_INVALID_SOURCE: ' + sourceAssessment.errors.join(','));
    // Source-only Actors are not free-form templates: mutable runtime state
    // and callsign/notes are separate from published source facts.
    const isWritable = (path) => isVehicleFieldWritable(path, sourceAssessment.kind);
    const root = this.element instanceof HTMLElement ? this.element : null;
    const source = event?.target?.closest?.('form') || root;
    if (!source) return;

    const allowed = {};
    source.querySelectorAll?.('[name]')?.forEach((field) => {
      const path = field.getAttribute('name');
      if (!path || !isWritable(path)) return;
      if (field.type === 'checkbox') allowed[path] = field.checked;
      else allowed[path] = coerceVehicleFieldValue(path, field.value);
    });

    if (!Object.keys(allowed).length) return;
    // `allowed` is already a flat map of leaf dot-paths. Pass it straight through
    // rather than expandObject()-ing it into a nested {system:{...}} object:
    // ActorEngine flattens internally, and a nested system object trips the
    // Phase 2 broad-replacement boundary guard.
    await ActorEngine.updateActor(this.actor, allowed, {
      source: 'vehicle-actor-shell-form-submit'
    });
  }
}
