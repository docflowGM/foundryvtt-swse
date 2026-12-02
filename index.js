// ============================================
// FILE: index.js
// Star Wars Saga Edition (SWSE) - FoundryVTT
// ============================================

import { SWSE } from "./scripts/core/config.js";
import { SWSEV2CharacterSheet } from "./scripts/sheets/v2/character-sheet.js";
import { SWSEV2NpcSheet } from "./scripts/sheets/v2/npc-actor-sheet.js";
import { SWSEV2DroidSheet } from "./scripts/sheets/v2/droid-actor-sheet.js";
import { SWSEV2VehicleSheet } from "./scripts/sheets/v2/vehicle-actor-sheet.js";
import { SWSEItemSheet } from "./scripts/items/swse-item-sheet.js";
import { EntityCreateBrowser, openEntityCreateBrowser } from "./scripts/dialogs/entity-dialog/entity-create-browser.js";
import { preloadHandlebarsTemplates } from "./scripts/load-templates.js";
import { SWSEStore } from "./scripts/apps/store/store-main.js";
import * as SWSEData from "./scripts/core/swse-data.js";
import { WorldDataLoader } from "./scripts/core/world-data-loader.js";
import { SWSEV2BaseActor } from "./scripts/actors/v2/base-actor.js";
import { SWSEItemBase } from "./scripts/items/base/swse-item-base.js";
import { SWSECombatDocument } from "./scripts/combat/swse-combat.js";
import { SWSECombatant } from "./scripts/combat/swse-combatant.js";
import { registerSystemSettings } from "./scripts/core/settings.js";
import { registerVehiclePreCreateHooks } from "./scripts/actors/vehicle/vehicle-precreate-hooks.js";
import { registerVehicleErrataMigration } from "./scripts/engine/vehicles/vehicle-errata-migration-service.js";
import { registerCP23C4ObservationSetting } from "./scripts/domain/vehicles/vehicle-cp23c4-gm-observation-ledger.js";
import { auditUniversalVehicleRuntime, openUniversalVehicleSampleSheet } from "./scripts/domain/vehicles/vehicle-phase4d-runtime-audit.js";
import { runUniversalVehicleScratchImport } from "./scripts/domain/vehicles/vehicle-phase4d-scratch-import.js";
import { registerForceTraditionHouseRuleSettings } from "./scripts/settings/force-tradition-house-rules.js";
import { registerCustomContentApprovalSettings } from "./scripts/settings/custom-content-approval.js";
import { registerMentorSurveyPreviewSetting } from "./scripts/settings/mentor-survey-preview.js";
import { primeManifest as primeMentorSurveyManifest } from "./scripts/mentor/mentor-survey-v2/content-loader.js";
import { UIManager } from "./scripts/ui/ui-manager.js";
import { registerInitHooks } from "./scripts/infrastructure/hooks/init-hooks.js";
import { initializeSceneControls } from "./scripts/scene-controls/init.js";
import { resolveOptionCardAction } from "./scripts/apps/progression-framework/shell/option-card-action.js";
import { initializeDiscoverySystem, onDiscoveryReady } from "./scripts/ui/discovery/index.js";
import { initializeSentinelGovernance } from "./scripts/governance/sentinel/sentinel-init.js";
import { MutationInterceptor } from "./scripts/governance/mutation/MutationInterceptor.js";
import { ActorEngine } from "./scripts/governance/actor-engine/actor-engine.js";
import { openEnforcerResourceDelivery } from "./scripts/apps/enforcer-resource-delivery-dialog.js";
import { openOfficerShareTalentAction } from "./scripts/apps/officer-share-talent-dialog.js";
import { openJediMasterSerenity } from "./scripts/apps/jedi-master-serenity-dialog.js";
import { openSithLordTemptation, reviewSithLordTemptationConsequences } from "./scripts/apps/sith-lord-temptation-dialog.js";
import { openProphetGmVisionReview } from "./scripts/apps/force-disciple-prophet-review-dialog.js";
import { registerOfficerShareTalentCleanup } from "./scripts/engine/combat/officer-share-talent-service.js";
import { registerJediMasterSerenityCleanup } from "./scripts/engine/combat/jedi-master-serenity-service.js";
import { registerSithLordTemptationHooks } from "./scripts/engine/combat/sith-lord-temptation-service.js";
import { ConditionTrackFeatActions } from "./scripts/engine/feats/condition-track-feat-actions.js";
import { SystemInitHooks } from "./scripts/engine/progression/hooks/system-init-hooks.js";
import { registerHandlebarsHelpers as registerSystemHandlebarsHelpers } from "./helpers/handlebars/index.js";
import { PoisonEngine } from "./scripts/engine/poison/poison-engine.js";
import { RecurringDamageEngine } from "./scripts/engine/combat/recurring-damage-engine.js";
import { SWSEGrappling } from "./scripts/combat/systems/grappling-system.js";
import { repairActorForcePowerAbilityMeta, repairWorldForcePowerAbilityMeta } from "./scripts/engine/abilities/force-power/force-power-ability-meta.js";
import { migrateDarkSidePoints } from "./scripts/migration/dark-side-points-migration.js";
import { installItemEditorTrace } from "./scripts/debug/item-editor-trace.js";
import { registerCompendiumDirectoryClickRepair } from "./scripts/core/compendium-directory-click-repair.js";
import { registerCompendiumInteractionDiagnostic } from "./scripts/governance/sentinel/sentinel-compendium-forensics.js";
import { DefenseCalculator } from "./scripts/actors/derived/defense-calculator.js";
import { initializeHolonet } from "./scripts/holonet/integration/holonet-init.js";
import { initializeGames } from "./scripts/games/game-init.js";
import { initSidebarIconFallback } from "./scripts/core/sidebar-icon-fallback.js";
import { initSidebarIconDiagnostics } from "./scripts/core/sidebar-icon-diagnostics.js";
import { FeatRegistry } from "./scripts/registries/feat-registry.js";
import { FeatEffectRegistry } from "./scripts/engine/features/feat-effect-registry.js";
import { FeatEffectApplier, initializeFeatEffectsHooks } from "./scripts/engine/features/feat-effect-applier.js";
import { FeatPackSeeder } from "./scripts/registries/feat-pack-seeder.js";
import { RollEngine } from "./scripts/engine/roll-engine.js";
import { registerForceExecutorChatHooks } from "./scripts/engine/force/force-executor.js";
import { registerProgressionCreditRecovery } from "./scripts/apps/progression-framework/shell/progression-credit-settlement.js";
import { registerForceSuiteRuntimeRepairs } from "./scripts/engine/force/force-suite-runtime-repairs.js";
import { registerActionEconomyHooks } from "./scripts/engine/combat/action/action-economy-hooks.js";
import { registerFeatHousekeepingRuntimePatches } from "./scripts/engine/progression/feats/feat-housekeeping-runtime-patches.js";
import { registerConsularTalentActions } from "./scripts/engine/talent/consular-talent-actions.js";
import { registerSentinelTalentActions } from "./scripts/engine/talent/sentinel-talent-actions.js";
import { registerLightsaberTalentActions } from "./scripts/engine/talent/lightsaber-talent-actions.js";
import { registerJediPrestigeTalentActions } from "./scripts/engine/talent/jedi-prestige-talent-actions.js";
import { registerSithTalentActions } from "./scripts/engine/talent/sith-talent-actions.js";
import { registerForceAdeptTalentActions } from "./scripts/engine/talent/force-adept-talent-actions.js";
import { registerForceAlchemyWorkbench, openForceAlchemyWorkbench } from "./scripts/apps/force-alchemy/force-alchemy-workbench-app.js";
import { registerForceTraditionPickerHooks } from "./scripts/apps/force-tradition/force-tradition-picker.js";
import { registerCustomTalentTreeWorkbenchHooks } from "./scripts/apps/talent-tree-workbench/custom-talent-tree-workbench-hooks.js";
import { registerCustomTalentTreeProgressionOverlay } from "./scripts/apps/talent-tree-workbench/custom-talent-tree-progression-overlay.js";
import { registerCustomContentGmApprovalIntegration } from "./scripts/apps/talent-tree-workbench/custom-content-gm-approval-integration.js";
import { registerCustomTalentEffectWizardIntegration } from "./scripts/apps/talent-tree-workbench/custom-talent-effect-wizard-integration.js";
import { registerLightsaberConstructionHooks } from "./scripts/applications/lightsaber/lightsaber-router.js";
import { initializeConceptParityDiagnostics } from "./scripts/ui/concept-parity/concept-parity-diagnostics.js";
import { initializeShellResponsiveObserver } from "./scripts/ui/shell/shell-responsive-observer.js";
import { registerTokenNameSyncHooks } from "./scripts/core/token-name-sync.js";
import { registerNpcDamageHydrationHooks } from "./scripts/engine/import/npc-damage-hydration-hooks.js";
import { AttackRollDiagnostics } from "./scripts/engine/combat/attack-roll-diagnostics.js";
import { registerActorPerfDiagnostics } from "./scripts/utils/actor-perf-diagnostics.js";
import { isResponsibleGM } from "./scripts/utils/responsible-gm.js";
// F-PAT-003: composition of the hotfix layer. ORDER MATTERS: the hotfix modules register their hooks / patches at module evaluation, so this import stays
// ahead of the talent init modules below (it previously ran as a side effect of squad-actions-init.js, i.e. at exactly this point).
import "./scripts/patches/runtime-bugfix-hotfixes-init.js";
import "./scripts/talents/squad-actions-init.js";
import "./scripts/talents/minion-actions-init.js";

UIManager.init();

// ============================================
// INIT HOOK
// ============================================
Hooks.once("init", async () => {
  console.log("SWSE | Initializing Star Wars Saga Edition system...");
  registerForceSuiteRuntimeRepairs();
  registerProgressionCreditRecovery();
  installItemEditorTrace();

  globalThis.SWSE ??= {};
  globalThis.SWSE.debug ??= {};
  globalThis.SWSE.debug.defenses = (actor) => DefenseCalculator.debugFor(actor);
  globalThis.SWSE.debug.featPacks = (options = {}) => FeatRegistry.diagnosePackRegistration({ reason: 'manual SWSE.debug.featPacks()', ...options });
  globalThis.SWSE.debug.seedFeatsPack = (options = {}) => FeatPackSeeder.seedIfEmpty({ reason: 'manual SWSE.debug.seedFeatsPack()', ...options });
  // Phase 2 rolling-system alignment: opt-in attack-roll diagnostics.
  // Enable with SWSE.debug.attackRolls.enabled = true, then inspect
  // SWSE.debug.attackRolls.events after rolling an attack. Disabled (no-op,
  // no logging) by default.
  globalThis.SWSE.debug.attackRolls = AttackRollDiagnostics;
  // Phase 4D: explicitly invoked GM-only native pack/Actor data inspection.
  // No startup scanning, no auto-import, no world mutations or attack trust.
  globalThis.SWSE.debug.vehicles = Object.freeze({
    audit: (options = {}) => auditUniversalVehicleRuntime(options),
    openSampleSheet: (sourceKey, options = {}) => openUniversalVehicleSampleSheet(sourceKey, options),
    scratchImport: (options = {}) => runUniversalVehicleScratchImport(options)
  });
  // Phase 1 actor authority + performance baseline: opt-in actor/derived/
  // modifier-cache/sheet-context timing. Enable the 'performanceDiagnostics'
  // (or 'debugMode') client setting, then use SWSE.debug.performance.actor(actor),
  // SWSE.debug.performance.summary(), and SWSE.debug.performance.reset().
  // Disabled (near-zero cost) by default. See scripts/utils/actor-perf-diagnostics.js
  // and docs/audits/v2-actor-authority-performance-phase-1.md.
  registerActorPerfDiagnostics();

  const { Actors, Items } = foundry.documents.collections;
  const { ActorSheet, ItemSheet } = foundry.appv1.sheets;

  CONFIG.SWSE = SWSE;
  game.swse = {
    data: SWSEData,
    SWSE,
    ActorEngine,
    ConditionTrackFeatActions,
    RollEngine,
    EntityCreateBrowser,
    openEntityCreateBrowser,
    openForceAlchemyWorkbench,
    // GM tools for a paid effect whose Force Point receipt never settled (client closed, write rejected): inventory + a recorded GM decision.
    forcePointReceipts: {
      listUnsettled: (actor) => ActorEngine.listUnsettledForcePointReceipts(actor),
      reconcile: (actor, receiptId, options) => ActorEngine.reconcileForcePointReceipt(actor, receiptId, options)
    },
    classFeatures: {
      enforcerResources: { open: openEnforcerResourceDelivery },
      officerShareTalent: { open: openOfficerShareTalentAction },
      jediMasterSerenity: { open: openJediMasterSerenity },
      sithLordTemptation: {
        open: openSithLordTemptation,
        reviewConsequences: reviewSithLordTemptationConsequences
      },
      forceDiscipleProphet: { review: openProphetGmVisionReview }
    }
  };

  globalThis.SWSE.ActorEngine = ActorEngine;
  globalThis.SWSE.ConditionTrackFeatActions = ConditionTrackFeatActions;
  globalThis.SWSE.RollEngine = RollEngine;
  globalThis.SWSE.EntityCreateBrowser = EntityCreateBrowser;
  globalThis.SWSE.openEntityCreateBrowser = openEntityCreateBrowser;

  CONFIG.Actor.documentClass = SWSEV2BaseActor;
  CONFIG.Item.documentClass = SWSEItemBase;
  CONFIG.Combat.documentClass = SWSECombatDocument;
  CONFIG.Combatant.documentClass = SWSECombatant;
  registerTokenNameSyncHooks();

  Actors.unregisterSheet("core", ActorSheet);
  Items.unregisterSheet("core", ItemSheet);

  Actors.registerSheet("swse", SWSEV2CharacterSheet, {
    types: ["character"],
    label: "SWSE Character Sheet v2",
    makeDefault: true
  });

  Actors.registerSheet("swse", SWSEV2NpcSheet, {
    types: ["npc"],
    label: "SWSE NPC Actor Sheet v2 (Actor Shell)",
    makeDefault: true
  });

  Actors.registerSheet("swse", SWSEV2DroidSheet, {
    types: ["droid"],
    label: "SWSE Droid Actor Sheet v2 (Actor Shell)",
    makeDefault: true
  });

  Actors.registerSheet("swse", SWSEV2VehicleSheet, {
    types: ["vehicle"],
    label: "SWSE Vehicle Actor Sheet v2 (Actor Shell)",
    makeDefault: true
  });

  Items.registerSheet("swse", SWSEItemSheet, {
    types: SWSE.itemTypes,
    label: "SWSE Item Sheet",
    makeDefault: true
  });

  registerLegacyHandlebarsHelpers();
  registerSystemHandlebarsHelpers();

  registerForceTraditionHouseRuleSettings();
  registerCustomContentApprovalSettings();
  registerMentorSurveyPreviewSetting();
  await registerSystemSettings();
  registerCP23C4ObservationSetting(); // Unverified audit observations only; no trust or receipt issuer

  registerInitHooks();
  // Vehicle provenance / ledger / shipyard-Item guards and stock-weapon arming were registered ONLY in scripts/core/init.js, which nothing imports,
  // so they never ran in production. index.js is the single owner (registerVehiclePreCreateHooks is idempotent).
  registerVehiclePreCreateHooks();
  registerVehicleErrataMigration(); // GM-controlled; never migrates on its own
  // NOTE: store-sheet header hook is registered by registerInitHooks() via ui-hooks.js (single owner).
  // A direct call here previously double-registered the 'swse-store-sheet' hook ("already registered. Overwriting").
  SystemInitHooks.registerHooks();
  initializeSceneControls();
  initializeDiscoverySystem();
  initializeSentinelGovernance();
  // Registers the compendium click-propagation diagnostic as a Sentinel
  // layer and bootstraps Sentinel immediately (idempotent — sentinel-init.js's
  // own ready-hook bootstrap() call becomes a no-op). Must run before
  // registerCompendiumDirectoryClickRepair() so, when the layer is enabled,
  // its document-capture listener observes clicks before the repair's own
  // document-capture listener can stopImmediatePropagation() them (see
  // docs/audits/compendium-interaction-forensics-2026-08.md, Sentinel
  // Architecture Alignment section).
  registerCompendiumInteractionDiagnostic();
  registerCompendiumDirectoryClickRepair();
  registerNpcDamageHydrationHooks();
  registerForceExecutorChatHooks();
  registerActionEconomyHooks();
  registerOfficerShareTalentCleanup();
  registerJediMasterSerenityCleanup();
  registerSithLordTemptationHooks();
  registerFeatHousekeepingRuntimePatches();
  registerConsularTalentActions();
  registerSentinelTalentActions();
  registerLightsaberTalentActions();
  registerJediPrestigeTalentActions();
  registerSithTalentActions();
  registerForceAdeptTalentActions();
  registerForceAlchemyWorkbench();
  registerForceTraditionPickerHooks();
  registerCustomTalentTreeWorkbenchHooks();
  registerCustomTalentTreeProgressionOverlay();
  registerCustomContentGmApprovalIntegration();
  registerCustomTalentEffectWizardIntegration();
  registerLightsaberConstructionHooks();
  initializeShellResponsiveObserver();
  await initializeGames();

  FeatEffectRegistry.initialize();
  initializeFeatEffectsHooks();
  globalThis.SWSE.FeatRegistry = FeatRegistry;
  globalThis.SWSE.FeatEffectRegistry = FeatEffectRegistry;
  globalThis.SWSE.FeatEffectApplier = FeatEffectApplier;

  const templatesReady = await preloadHandlebarsTemplates();
  if (!templatesReady) {
    throw new Error('SWSE bootstrap failed: one or more required Handlebars templates could not be preloaded.');
  }

  const requiredHelpers = ["add", "div", "subtract", "multiply", "and", "or", "not", "arrayIncludes", "truncate", "range"];
  const missingHelpers = requiredHelpers.filter(h => !Handlebars.helpers[h]);
  if (missingHelpers.length) {
    console.error("SWSE | Missing required Handlebars helpers:", missingHelpers);
  }

  console.log("SWSE | System initialization complete.");
});

// ============================================
// READY HOOK
// ============================================
Hooks.once("ready", async () => {
  // Prime the mentor-survey release manifest so synchronous step activation can consult it (fails closed if it cannot load).
  primeMentorSurveyManifest().catch((err) => console.warn("SWSE | mentor survey manifest unavailable; surveys stay hidden", err));
  console.log("SWSE | System ready. May the Force be with you.");

  MutationInterceptor.initialize();
  RecurringDamageEngine.initializeHooks();
  PoisonEngine.initializeHooks();
  SWSEGrappling.init();

  await initializeHolonet();
  initializeConceptParityDiagnostics();
  initSidebarIconDiagnostics();
  initSidebarIconFallback();

  game.swse.openStore = actor => SWSEStore.open(actor ?? null);
  game.swse.repairForcePowerAbilityMeta = async (actor = null, options = {}) => {
    return actor
      ? repairActorForcePowerAbilityMeta(actor, options)
      : repairWorldForcePowerAbilityMeta(options);
  };

  onDiscoveryReady();

  // F-MIG-002: only the responsible (active) GM runs world-data load and startup migrations; with two GMs connected, both clients no longer run them.
  if (isResponsibleGM()) {
    await WorldDataLoader.autoLoad();
    try {
      await repairWorldForcePowerAbilityMeta({ silent: true });
    } catch (err) {
      console.warn('SWSE | Force power abilityMeta backfill failed:', err);
    }
    try {
      await migrateDarkSidePoints({ silent: true });
    } catch (err) {
      console.warn('SWSE | Dark Side Points migration failed:', err);
    }
  }
});

// ============================================
// HANDLEBARS HELPERS (LEGACY COMPATIBILITY)
// ============================================
function registerLegacyHandlebarsHelpers() {
  const helpers = {
    // Option-card button label and accessible name. The progression work-surface partial option-card-action.hbs calls these; they used to be
    // registered only in scripts/core/init.js, which nothing imports, so they were missing in production. Both route through the one resolver.
    optionCardLabel: options => resolveOptionCardAction(options?.hash ?? {}).label,
    optionCardAria: options => resolveOptionCardAction(options?.hash ?? {}).ariaLabel,
    // Confidence bar helpers used by templates/partials/suggestion-card.hbs (also previously only in the dead init.js).
    mul: (a, b) => a * b,
    roundPercent: num => Math.round((num || 0) * 100),
    toUpperCase: str => typeof str === "string" ? str.toUpperCase() : "",
    array: function () { return Array.prototype.slice.call(arguments, 0, -1); },
    keys: obj => obj ? Object.keys(obj) : [],
    eq: (a, b) => a === b,
    lte: (a, b) => a <= b,
    gt: (a, b) => Number(a) > Number(b),
    capitalize: str => typeof str === "string" ? str.charAt(0).toUpperCase() + str.slice(1) : "",
    json: context => JSON.stringify(context),
    add: (a, b) => Number(a) + Number(b),
    getCrewName: id => {
      const actor = game.actors.get(id) || canvas.tokens.get(id)?.actor;
      return actor ? actor.name : "";
    }
    // NOTE: `calculateDamageThreshold` and `getSkillMod` helpers were removed here
    // (2026-08 Phase 1 authority audit). Both independently reimplemented SWSE rules
    // math (DT/skill totals) in template-facing code and had zero live call sites in
    // any .hbs template — verified by repo-wide search. The authoritative
    // computations live in ThresholdEngine.calculateDamageThreshold() / defenses.js
    // (DT) and DerivedCalculator/skills-reference.js (skill totals); templates read
    // system.derived.* rather than recomputing rules. See
    // docs/audits/v2-actor-authority-performance-phase-1.md, section "UI-side rule
    // math audit".
  };

  for (const [name, helper] of Object.entries(helpers)) {
    if (!Handlebars.helpers[name]) Handlebars.registerHelper(name, helper);
  }
}

