import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { registerMetaTuningSettings } from "/systems/foundryvtt-swse/scripts/engine/MetaTuning.js";
import { registerEpicOverrideSetting } from "/systems/foundryvtt-swse/scripts/settings/epic-override.js";
import { registerFollowerHouseRuleSettings } from "/systems/foundryvtt-swse/scripts/infrastructure/hooks/follower-house-rule-settings.js";
import { registerActionEconomySettings } from "/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-settings.js";
import { getActorSheetThemeOptions } from "/systems/foundryvtt-swse/scripts/theme/actor-sheet-theme-registry.js";
import { getActorSheetMotionStyleOptions } from "/systems/foundryvtt-swse/scripts/theme/actor-sheet-motion-registry.js";
import { ThemeResolutionService } from "/systems/foundryvtt-swse/scripts/ui/theme/theme-resolution-service.js";
import { registerHolonetSettings } from "/systems/foundryvtt-swse/scripts/holonet/integration/holonet-init.js";
import { registerHouseruleSettings, hideNonfunctionalHouseruleSettings, registerHouseruleRuntimeHooks } from "/systems/foundryvtt-swse/scripts/houserules/houserule-settings.js";
import { registerHouseRuleSettings } from "/systems/foundryvtt-swse/scripts/settings/house-rules.js";
import { registerGameSettings } from "/systems/foundryvtt-swse/scripts/games/game-settings.js";
import { registerFactionRegistrySettings } from "/systems/foundryvtt-swse/scripts/allies/faction-registry-service.js";
import { registerLocationRegistrySettings } from "/systems/foundryvtt-swse/scripts/locations/location-registry-service.js";
import { registerSkillChallengeSettings } from "/systems/foundryvtt-swse/scripts/engine/skill-challenges/SkillChallengeStore.js";

/**
 * System settings for SWSE
 */
export async function registerSystemSettings() {



  // Owner ruling V-P6C-01 (2026-11-03): firing arcs of published stock vehicle weapons.
  if (!game.settings.settings.has('foundryvtt-swse.vehicleStockSilentArcPolicy')) {
    game.settings.register('foundryvtt-swse', 'vehicleStockSilentArcPolicy', {
      name: 'Published vehicle weapons: unstated firing arcs',
      hint: "Where a sourcebook states a weapon's firing arc (for example a fixed-forward cannon) that arc is enforced. Where the source states no arc, 'No arc restriction' (default) lets the weapon fire; 'GM approves each attack' requires a GM adjudication instead. Targets, crew, permissions and every other check apply either way.",
      scope: 'world',
      config: true,
      type: String,
      choices: { 'unrestricted': 'No arc restriction when the source states none (default)', 'gm-per-attack': 'GM approves each attack' },
      default: 'unrestricted'
    });
  }

  // FC-143: Character Reset repair. Default OFF; interrupted resets can still be reconciled while OFF.
  if (!game.settings.settings.has('foundryvtt-swse.characterResetEnabled')) {
    game.settings.register('foundryvtt-swse', 'characterResetEnabled', {
      name: 'Enable Character Reset (experimental)',
      hint: 'Shows a Reset button on character sheets. Reset snapshots everything it owns before deleting anything and can be resumed or restored if interrupted. Live validation pending: leave OFF unless the GM has tested it on a copy.',
      scope: 'world',
      config: true,
      type: Boolean,
      default: false
    });
  }

  if (!game.settings.settings.has('foundryvtt-swse.maxTemplatesPerItem')) {
    game.settings.register('foundryvtt-swse', 'maxTemplatesPerItem', {
      name: 'Maximum Templates Per Item',
      hint: 'Default maximum number of templates that can be attached to a weapon, armor, or gear item in the customization workbench.',
      scope: 'world',
      config: true,
      type: Number,
      range: { min: 1, max: 5, step: 1 },
      default: 1
    });
  }

game.settings.register('foundryvtt-swse', 'debugMode', {
  name: 'Debug Mode',
  hint: 'Enable verbose logging for SWSE system',
  scope: 'client',
  config: true,
  type: Boolean,
  default: false
});

game.settings.register('foundryvtt-swse', 'postRenderDiagnostics', {
  name: 'Post-Render Diagnostics',
  hint: 'Enable post-render DOM assertions for debugging sheet panel rendering.',
  scope: 'client',
  config: true,
  type: Boolean,
  default: false
});


game.settings.register('foundryvtt-swse', 'performanceDiagnostics', {
  name: 'Performance Diagnostics',
  hint: 'Enable lightweight SWSE performance timing logs for sheets, progression, and panel builders. Disabled by default.',
  scope: 'client',
  config: true,
  type: Boolean,
  default: false
});

  game.settings.register("foundryvtt-swse", "darkSideMaxMultiplier", {
    name: "Dark Side Max Multiplier",
    hint: "Multiplier applied to Wisdom score to determine maximum Dark Side Score.",
    scope: "world",
    config: true,
    type: Number,
    default: 1,
    range: {
      min: 1,
      max: 5,
      step: 0.5
    }
  });

  game.settings.register("foundryvtt-swse", "sithApprenticeMinimumDSP", {
    name: "Sith Apprentice Dark Side Score Requirement",
    hint: "Legacy setting (inactive): Sith Apprentice now requires 1 DSP.",
    scope: "world",
    config: false,
    type: String,
    choices: {
      "minimum": "At least 1 (Dark Side Score)",
      "10percent": "10% of Wisdom",
      "25percent": "25% of Wisdom",
      "50percent": "50% of Wisdom",
      "75percent": "75% of Wisdom",
      "100percent": "100% of Wisdom (Default - Dark Side Score = Wisdom)"
    },
    default: "minimum"
  });

  game.settings.register("foundryvtt-swse", "sithLordMinimumDSP", {
    name: "Sith Lord Dark Side Score Requirement",
    hint: "Legacy setting (inactive): Sith Lord now requires 1 DSP.",
    scope: "world",
    config: false,
    type: String,
    choices: {
      "100percent": "100% of Wisdom (Default - Dark Side Score = Wisdom, RAW)",
      "75percent": "75% of Wisdom",
      "50percent": "50% of Wisdom",
      "25percent": "25% of Wisdom",
      "10percent": "10% of Wisdom",
      "minimum": "At least 1 (Dark Side Score)"
    },
    default: "minimum"
  });

  // Dark Side Score edit-permission policy (Phase 3)
  game.settings.register("foundryvtt-swse", "darkSideScoreEditPolicy", {
    name: "Dark Side Score Editing",
    hint: "Controls who may edit a character's Dark Side Score from the sheet.",
    scope: "world",
    config: true,
    type: String,
    choices: {
      gmOnly: "Gamemaster Only",
      ownerOrGM: "Actor Owners and Gamemasters"
    },
    default: "gmOnly"
  });

  SWSELogger.log('SWSE | Registering settings...');

  game.settings.register('foundryvtt-swse', 'enableAutomation', {
    name: 'SWSE.Settings.EnableAutomation.Name',
    hint: 'SWSE.Settings.EnableAutomation.Hint',
    scope: 'world',
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register('foundryvtt-swse', 'autoDamageThreshold', {
    name: 'SWSE.Settings.AutoDamageThreshold.Name',
    hint: 'SWSE.Settings.AutoDamageThreshold.Hint',
    scope: 'world',
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register('foundryvtt-swse', 'autoConditionRecovery', {
    name: 'SWSE.Settings.AutoConditionRecovery.Name',
    hint: 'SWSE.Settings.AutoConditionRecovery.Hint',
    scope: 'world',
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register('foundryvtt-swse', 'resetResourcesOnCombat', {
    name: 'SWSE.Settings.ResetResourcesOnCombat.Name',
    hint: 'SWSE.Settings.ResetResourcesOnCombat.Hint',
    scope: 'world',
    config: true,
    type: Boolean,
    default: false
  });

  game.settings.register('foundryvtt-swse', 'welcomeShown', {
    name: 'SWSE.Settings.WelcomeShown.Name',
    hint: 'SWSE.Settings.WelcomeShown.Hint',
    scope: 'world',
    config: false,
    type: Boolean,
    default: false
  });

  game.settings.register('foundryvtt-swse', 'devMode', {
    name: 'SWSE.Settings.DevMode.Name',
    hint: 'SWSE.Settings.DevMode.Hint',
    scope: 'client',
    config: true,
    type: Boolean,
    default: false
  });

  game.settings.register('foundryvtt-swse', 'safeMode', {
    name: 'SWSE.Settings.SafeMode.Name',
    hint: 'SWSE.Settings.SafeMode.Hint',
    scope: 'world',
    config: true,
    type: Boolean,
    default: false
  });

  // Sentinel Engine + Sentry + Investigator
  game.settings.register('foundryvtt-swse', 'sentinelMode', {
    name: 'System Integrity Mode',
    hint: 'Enable runtime diagnostics: OFF (disabled), DEV (verbose), STRICT (aggressive), PRODUCTION (errors only). Investigator disabled in PRODUCTION.',
    scope: 'client',
    config: true,
    type: String,
    choices: {
      'OFF': 'Disabled',
      'DEV': 'Development',
      'STRICT': 'Strict (Experimental)',
      'PRODUCTION': 'Production'
    },
    default: 'DEV'
  });

  // Phase 3: AppV2 Strict Mode (dev-only enforcement)
  game.settings.register('foundryvtt-swse', 'sentinelAppv2Strict', {
    name: 'AppV2 Strict Enforcement Mode',
    hint: 'When enabled (dev mode only): Missing super._onRender() in SWSE-owned apps becomes ERROR immediately. Foundry core apps remain WARN. Helps catch regressions during sheet migration.',
    scope: 'client',
    config: true,
    type: Boolean,
    default: false
  });

  // Sheet Guardrails monitoring
  game.settings.register('foundryvtt-swse', 'sentinelSheetGuardrails', {
    name: 'Sheet Guardrails Monitoring',
    hint: 'Enable Sentinel sheet guardrails to monitor context hydration and listener accumulation.',
    scope: 'client',
    config: true,
    type: Boolean,
    default: true
  });

  // Read once at init by registerCompendiumInteractionDiagnostic(), after this registration.
  game.settings.register('foundryvtt-swse', 'sentinelCompendiumInteraction', {
    name: 'Compendium Click Tracing',
    hint: 'Log how clicks travel through the Compendium Directory, to investigate packs that do not open. Leave off for normal play. Needs System Integrity Mode, and a reload to turn on or off.',
    scope: 'client',
    config: true,
    type: Boolean,
    default: false,
    requiresReload: true
  });

  game.settings.register('foundryvtt-swse', 'dailyForcePoints', {
    name: 'SWSE.Settings.DailyForcePoints.Name',
    hint: 'SWSE.Settings.DailyForcePoints.Hint',
    scope: 'world',
    config: true,
    type: Boolean,
    default: false
  });

  // Epic Override
  registerEpicOverrideSetting();

  // Theme Settings
  // Player-facing client theme authority for all SWSE datapad surfaces.
  // Palettes are owned by ACTOR_SHEET_THEME_REGISTRY and resolved via
  // ThemeResolutionService; the older uiTheme object is compatibility-only.
  game.settings.register('foundryvtt-swse', 'sheetTheme', {
    name: 'SWSE Datapad Theme',
    hint: 'Select the visual theme used by character sheets, workbenches, dialogs, chat cards, tooltips, and other SWSE datapad surfaces.',
    scope: 'client',
    config: true,
    type: String,
    choices: Object.fromEntries(getActorSheetThemeOptions().map(option => [option.value, option.label])),
    default: ThemeResolutionService.defaultTheme,
    onChange: async (value) => {
      if (game.ready) {
        const { UIManager } = await import("/systems/foundryvtt-swse/scripts/ui/ui-manager.js");
        UIManager.applyTheme(value);
      }
    }
  });

  game.settings.register('foundryvtt-swse', 'sheetMotionStyle', {
    name: 'SWSE Datapad Motion Style',
    hint: 'Controls decorative motion for character sheets, workbenches, dialogs, chat cards, tooltips, and other SWSE datapad surfaces.',
    scope: 'client',
    config: true,
    type: String,
    choices: Object.fromEntries(getActorSheetMotionStyleOptions().map(option => [option.value, option.label])),
    default: ThemeResolutionService.defaultMotionStyle,
    onChange: async (value) => {
      if (game.ready) {
        const { UIManager } = await import("/systems/foundryvtt-swse/scripts/ui/ui-manager.js");
        UIManager.applyMotionStyle(value);
      }
    }
  });

  if (!game.settings.settings.has('foundryvtt-swse.uiTheme')) {
    game.settings.register('foundryvtt-swse', 'uiTheme', {
      name: 'Deprecated UI Theme Compatibility Settings',
      hint: 'Legacy adapter object. Palettes are resolved through sheetTheme and the actor-sheet theme registry.',
      scope: 'client',
      config: false,
      type: Object,
      default: ThemeResolutionService.legacyDefaults
    });
  }

  // Migration tracking setting (hidden from config UI)
  game.settings.register('foundryvtt-swse', 'actorValidationMigration', {
    name: 'Actor Validation Migration Version',
    hint: 'Tracks the version of the actor validation migration that has been run',
    scope: 'world',
    config: false,
    type: String,
    default: ''
  });

  // Item validation migration tracking setting
  game.settings.register('foundryvtt-swse', 'itemValidationMigration', {
    name: 'Item Validation Migration Version',
    hint: 'Tracks the version of the item validation migration that has been run',
    scope: 'world',
    config: false,
    type: String,
    default: ''
  });

  // Force compendiums population migration tracking
  game.settings.register('foundryvtt-swse', 'forceCompendiumsPopulation', {
    name: 'Force Compendiums Population Version',
    hint: 'Tracks the version of the force compendiums population migration that has been run',
    scope: 'world',
    config: false,
    type: String,
    default: ''
  });

  // Species traits update migration tracking
  game.settings.register('foundryvtt-swse', 'speciesTraitsUpdate', {
    name: 'Species Traits Update Version',
    hint: 'Tracks the version of the species traits update migration that has been run',
    scope: 'world',
    config: false,
    type: String,
    default: ''
  });

  // Item weight fix migration tracking
  game.settings.register('foundryvtt-swse', 'fixItemWeightMigration', {
    name: 'Fix Item Weight Migration Version',
    hint: 'Tracks the version of the item weight fix migration that has been run',
    scope: 'world',
    config: false,
    type: String,
    default: ''
  });

  // Talent effect validation migration tracking
  game.settings.register('foundryvtt-swse', 'talentEffectValidationMigration', {
    name: 'Talent Effect Validation Migration Version',
    hint: 'Tracks the version of the talent effect validation migration that has been run',
    scope: 'world',
    config: false,
    type: String,
    default: ''
  });

  // Talent SSOT Refactor migration tracking
  game.settings.register('foundryvtt-swse', 'talentSSOTRefactor', {
    name: 'Talent SSOT Refactor Migration Version',
    hint: 'Tracks the version of the talent SSOT refactor migration that has been run',
    scope: 'world',
    config: false,
    type: String,
    default: ''
  });

  // Class to Talent Tree ID migration tracking (Phase 3)
  game.settings.register('foundryvtt-swse', 'classToTalentTreeIdMigration', {
    name: 'Class to Talent Tree ID Migration Version',
    hint: 'Tracks the version of the class to talent tree ID migration (Phase 3) that has been run',
    scope: 'world',
    config: false,
    type: String,
    default: ''
  });

  // JSON-backed ID migration tracking (backgrounds/languages)
  game.settings.register('foundryvtt-swse', 'jsonBackedIdsMigration', {
    name: 'JSON-backed IDs Migration Version',
    hint: 'Tracks the version of the JSON-backed ID migration that has been run',
    scope: 'world',
    config: false,
    type: String,
    default: ''
  });

  // Dark Side Points canonical-storage migration tracking (Phase 2)
  game.settings.register('foundryvtt-swse', 'darkSidePointsPhase2Migration', {
    name: 'Dark Side Points Migration Version',
    hint: 'Tracks the version of the Dark Side Points canonical-storage migration (Phase 2) that has been run',
    scope: 'world',
    config: false,
    type: String,
    default: ''
  });

  // World data loader tracking
  game.settings.register('foundryvtt-swse', 'dataLoaded', {
    name: 'World Data Loaded',
    hint: 'Tracks whether world data has been loaded',
    scope: 'world',
    config: false,
    type: Boolean,
    default: false
  });
  // Skill Favorites (per-user storage of favorited skill actions)
  game.settings.register('foundryvtt-swse', 'skillFavorites', {
    name: 'Skill Favorites',
    hint: 'Stores user-marked favorite skill actions',
    scope: 'client',
    config: false,
    type: Object,
    default: {}
  });

  // Mentor Guidance Popups Setting
  game.settings.register('foundryvtt-swse', 'mentorGuidanceEnabled', {
    name: 'Enable Mentor Guidance Popups',
    hint: 'Display mentor guidance popups when choosing class, skills, feats, and talents. Disable to receive messages only in chat.',
    scope: 'client',
    config: true,
    type: Boolean,
    default: true
  });


  // Mentor rail choice-reaction tuning. These settings affect the in-rail
  // micro-reactions fired by normal progression clicks, not the core step
  // guidance/fallback dialogue.
  game.settings.register('foundryvtt-swse', 'mentorReactionMode', {
    name: 'Mentor Rail Choice Reactions',
    hint: 'Controls how often the mentor rail reacts to progression choices. Full reacts to normal choices, Important Only speaks for high-impact choices, Off disables choice reactions.',
    scope: 'client',
    config: true,
    type: String,
    choices: {
      full: 'Full',
      important: 'Important Only',
      off: 'Off'
    },
    default: 'full'
  });

  game.settings.register('foundryvtt-swse', 'mentorFocusReactionsEnabled', {
    name: 'Mentor Rail Focus Reactions',
    hint: 'Allow brief mentor rail reactions when browsing/focusing choices. Commit/select reactions still follow the Mentor Rail Choice Reactions setting.',
    scope: 'client',
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register('foundryvtt-swse', 'mentorReactionDebug', {
    name: 'Mentor Rail Reaction Debugging',
    hint: 'Expose mentor rail debug console helpers and additional diagnostics for GMs and content maintainers.',
    scope: 'client',
    config: true,
    type: Boolean,
    default: false
  });

  // Phase 3b: Store GM Approval Gate Setting
  game.settings.register('foundryvtt-swse', 'store.requireGMApproval', {
    name: 'SWSE.Settings.Store.RequireGMApproval.Name',
    hint: 'SWSE.Settings.Store.RequireGMApproval.Hint',
    scope: 'world',
    config: true,
    type: Boolean,
    default: false
  });

  // Pending Custom Purchases Queue (for GM approval)
  game.settings.register('foundryvtt-swse', 'pendingCustomPurchases', {
    name: 'Pending Custom Purchases',
    hint: 'Queue of custom droid/vehicle builds awaiting GM approval (internal use)',
    scope: 'world',
    config: false,  // Hidden from config UI, managed by Store GM Dashboard
    type: Object,
    default: []
  });

  // GM Store Dashboard Menu (Primary Entry Point - V2 Safe)
  // This is the cleanest entry point: no DOM mutation, no sidebar hacks, native Foundry pattern
  try {
    const { GMStoreDashboard } = await import('/systems/foundryvtt-swse/scripts/apps/gm-store-dashboard.js');
    game.settings.registerMenu('foundryvtt-swse', 'gmStoreDashboard', {
      name: 'Store Dashboard',
      label: 'Open Store Dashboard',
      hint: 'Manage store policies, approval queues, and inventory filters',
      icon: 'fas fa-store',
      type: GMStoreDashboard,
      restricted: true  // GM-only
    });
  } catch (err) {
    console.warn('[SWSE] Failed to register GM Store Dashboard menu:', err);
  }

  // Campaign faction/organization registry used by the GM Workspace and Allies app.
  registerFactionRegistrySettings();

  // Campaign location/Atlas registry used by GM Locations and player Atlas.
  registerLocationRegistrySettings();

  // Register MetaTuning settings for suggestion engine
  registerMetaTuningSettings();

  // Action Economy Enforcement Settings
  registerActionEconomySettings();

  // Follower house rules (combined follower cap, shared recruiting benefits)
  registerFollowerHouseRuleSettings();

  // Phase 1: Chat narration setting
  game.settings.register('foundryvtt-swse', 'enableChatNarrationForRolls', {
    name: 'Enable Narrative Chat Supplements',
    hint: 'If enabled, rolls and actions also post short narrative lines to chat. Roll cards remain unchanged.',
    scope: 'world',
    config: true,
    type: Boolean,
    default: true,
  });

  // Phase 5: Starting credit mode setting
  game.settings.register('foundryvtt-swse', 'startingCreditMode', {
    name: 'Starting Credit Mode',
    hint: 'Determines how base class starting credits are determined during chargen: rolled, maximum, or player choice.',
    scope: 'world',
    config: true,
    type: String,
    choices: {
      roll: 'Roll',
      max: 'Take Maximum',
      playerChoice: 'Player Choice',
    },
    default: 'roll',
  });

  // Phase 3.4: Suite Reselection Houserule
  game.settings.register('foundryvtt-swse', 'allowSuiteReselection', {
    name: 'Allow Suite Reselection on Level Up',
    hint: 'When enabled, Force Powers and Starship Maneuvers may be fully reselected during level up. Suites are cleared and rebuilt with current derived capacity. GM-only setting.',
    scope: 'world',
    config: true,
    type: Boolean,
    default: false
  });

  // Multiclass Policy: Granular feature flags for enhanced multiclass behavior
  // All flags disabled = RAW (Standard Saga Rules)
  // Individual flags enable specific enhanced features

  game.settings.register('foundryvtt-swse', 'multiclassEnhancedEnabled', {
    name: 'Enable Enhanced Multiclass Mode',
    hint: 'Master toggle for enhanced multiclass features. When enabled, individual feature flags below control behavior.',
    scope: 'world',
    config: true,
    type: Boolean,
    default: false
  });

  game.settings.register('foundryvtt-swse', 'multiclassRetraining', {
    name: 'Allow Skill Retraining on Multiclass',
    hint: 'When enabled (and Enhanced Mode ON), players may retrain skills when multiclassing to a new base class.',
    scope: 'world',
    config: true,
    type: Boolean,
    default: false
  });

  game.settings.register('foundryvtt-swse', 'multiclassExtraStartingFeats', {
    name: 'Grant Full Starting Feats on Multiclass',
    hint: 'When enabled (and Enhanced Mode ON), grant the new class\'s full starting feat list instead of just 1.',
    scope: 'world',
    config: true,
    type: Boolean,
    default: false
  });

  game.settings.register('foundryvtt-swse', 'multiclassBonusSkillDelta', {
    name: 'Grant Bonus Skill Trainings (Delta Rule)',
    hint: 'When enabled (and Enhanced Mode ON), grant bonus skill trainings equal to the delta between new class and original base class.',
    scope: 'world',
    config: true,
    type: Boolean,
    default: false
  });

  // Combat Visual Effects Settings
  game.settings.register('foundryvtt-swse', 'enableCinematicEffects', {
    name: 'Enable Cinematic Combat Effects',
    hint: 'When enabled, displays projectiles, impact flashes, screen shake, and other visual effects during combat. Disable for performance or preference.',
    scope: 'world',
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register('foundryvtt-swse', 'enableCinematicShields', {
    name: 'Enable Cinematic Shield Visuals',
    hint: 'When enabled, displays energy shield aura around tokens with active shields.',
    scope: 'world',
    config: true,
    type: Boolean,
    default: true
  });

  // Store: Aurebesh font for loading overlay glyphs
  game.settings.register('foundryvtt-swse', 'useAurebesh', {
    name: 'Use Aurebesh Font in Store',
    hint: 'When enabled, the Store loading overlay and item glyphs display in Aurebesh (the Star Wars alphabet). Disable for standard Latin characters.',
    scope: 'client',
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register('foundryvtt-swse', 'enableRawCustomizationWorkbench', {
    name: 'Enable RAW Customization Workbench',
    hint: 'Routes supported item customization (blaster, melee weapon, armor, gear) through the new RAW-compliant workbench. Disable to fall back to legacy category apps.',
    scope: 'client',
    config: true,
    type: Boolean,
    default: false
  });

  // Lightsaber Construction Mode
  game.settings.register('foundryvtt-swse', 'lightsaberConstructionMode', {
    name: 'Lightsaber Construction Mode',
    hint: 'Controls who can construct a self-built lightsaber milestone. Raw supports non-Jedi Force traditions; Jedi modes add class-level gates.',
    scope: 'world',
    config: true,
    type: String,
    choices: {
      raw: 'Raw: Heroic 7 + Force Sensitive + Lightsaber Proficiency',
      heroicAndJedi: 'Heroic 7 + Jedi 1 + Force Sensitive + Lightsaber Proficiency',
      jediOnly: 'Jedi 7 + Force Sensitive + Lightsaber Proficiency'
    },
    default: 'raw'
  });

  // WP-23: Party Fund chain cache `{ seq, balance, operationId }` (hidden; the authority is the settlement journal, this is only the cache).
  game.settings.register('foundryvtt-swse', 'wp23-party-fund-cache', {
    scope: 'world',
    config: false,
    restricted: true,
    type: Object,
    default: {}
  });

  // WP-23: executor lease record for the settlement fence (hidden, GM-written; same shape as equipment-executor-lease.js).
  game.settings.register('foundryvtt-swse', 'wp23-settlement-lease', {
    scope: 'world',
    config: false,
    restricted: true,
    type: Object,
    default: null
  });

  // WP-23: GM-controlled test gate for the credit/XP settlement slot chain. OFF by default; with it off, credit and XP behavior is unchanged.
  game.settings.register('foundryvtt-swse', 'wp23-settlement-chain', {
    name: 'Settlement chain (WP-23 test gate)',
    hint: 'Enables the cross-client credit/XP settlement chain for GM-issued operations. Use only on disposable test actors until live validation is complete. Off by default.',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false
  });

  // PHASE 1: Mutation Enforcement Level
  game.settings.register('foundryvtt-swse', 'dev-strict-enforcement', {
    name: 'Enable Strict Mutation Enforcement (Dev)',
    hint: 'When enabled, unauthorized mutations THROW immediately (dev/test environments). Disable to allow legacy code paths during migration.',
    scope: 'world',
    config: true,
    type: Boolean,
    default: false
  });
game.settings.register('foundryvtt-swse', 'themePromptShown', {
  name: 'Theme Prompt Shown',
  hint: 'Tracks whether the first-run theme selection prompt has already been shown to this user.',
  scope: 'client',
  config: false,
  type: Boolean,
  default: false
});

  // Register houserule settings (with idempotency check to avoid duplicate registrations)
  registerHouseruleSettings();

  // Register class-tree / follower / dark side prestige houlerule settings
  registerHouseRuleSettings();

  // Hide settings with no reachable runtime reader from the settings sheet (registration and saved values preserved)
  hideNonfunctionalHouseruleSettings();

  // Runtime hooks for house rules that have a live consumer (autoRemoveOnRest)
  registerHouseruleRuntimeHooks();

  // Register Holopad Games settings
  registerGameSettings();

  // Register Holonet settings (bulletin system)
  registerHolonetSettings();

  // Register Skill Challenge tracker settings
  registerSkillChallengeSettings();

  SWSELogger.log('SWSE | Settings registered');
}
