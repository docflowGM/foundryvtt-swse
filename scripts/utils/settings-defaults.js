/**
 * Canonical system setting defaults.
 * Shared by HouseRuleService and SettingsHelper to avoid split-brain defaults.
 */
export const SETTINGS_DEFAULTS = {
    // Datapad Theme / Motion
    sheetTheme: 'holo',
    sheetMotionStyle: 'standard',
    uiTheme: {
        theme: 'holo',
        motionStyle: 'standard',
        shellColor: 'cyan',
        scanStrength: 0.03,
        animSpeed: 1,
        glow: 1,
        breathing: true,
        reducedMotion: false,
        language: 'basic'
    },

    // Character Creation
    abilityScoreMethod: '4d6drop',
    pointBuyPool: 32,
    allowAbilityReroll: true,
    allowPlayersNonheroic: false,
    maxStartingCredits: false,
    wealthPayoutMode: 'noble-levels',
    holonetRequireCreditTransferApproval: false,
    holonetPartyFundEnabled: false,
    holonetPartyFundBalance: 0,
    holonetPartyFundDefaultCutPercent: 0,
    holonetPartyFundLedger: [],
    holonetCustomPersonas: [],

    // Store / Commerce
    storeOpen: true,
    globalBuyModifier: 0,
    storeMarkup: 0,
    storeDiscount: 0,
    storeApprovalThreshold: 5000,
    storeHistoryRetentionWeeks: 52,
    storeRollbackWindowDays: 30,
    "store.requireGMApproval": false,
    autoAcceptItemSales: false,
    automaticSalePercentage: 50,
    resaleBasis: 'acquisition',
    disallowAutoSellNoPrice: true,
    visibleRarities: {
        standard: true,
        licensed: true,
        rare: false,
        restricted: false,
        military: false,
        illegal: false,
        common: true,
        uncommon: true
    },
    visibleItemTypes: {
        weapons: true,
        armor: true,
        gear: true,
        droids: true,
        vehicles: true
    },
    storeCategoryMarkups: {
        weapons: 0,
        armor: 0,
        gear: 0,
        droids: 10,
        vehicles: 15,
        restricted: 10,
        military: 20,
        illegal: 25
    },
    blacklistedItems: [],
    pendingSales: [],
    pendingCustomPurchases: [],
    storeInventoryPolicies: {},

    characterCreation: {},

    // Backgrounds
    enableBackgrounds: true,
    enableFollowerBackgrounds: true,
    allowHumanFollowerNormalBonus: false,
    allowDroidFollowers: true,
    allowDroidFollowerSizeChoice: false,
    backgroundSelectionCount: 1,
    backgroundSkillGrantMode: 'raw_choice',

    // Droids
    droidPointBuyPool: 20,
    livingPointBuyPool: 25,
    droidConstructionCredits: 1000,
    allowDroidDestiny: false,

    // Hit Points
    hpGeneration: 'average',
    maxHPLevels: 1,
    levelUpHpRecoveryMode: 'none',

    // Death & Dying
    deathSystem: {
      system: 'standard',
      strikesUntilDeath: 3,
      returnToHP: 0,
      strikeRemoval: 'never',
      displayStrikes: false,
      deathAtNegativeCon: false,
      massiveDamageThreshold: 0
    },
    deathSaveDC: 10,

    // Combat Rules
    conditionTrackCap: 0,
    criticalHitVariant: 'standard',
    diagonalMovement: 'swse',
    weaponRangeReduction: 'none',
    weaponRangeMultiplier: 1.0,
    armoredDefenseForAll: false,
    trackBlasterCharges: false,
    allowOffhandDoubleTripleAttacks: false,
    autoGrantDoubleTripleAttackByBAB: false,

    // Second Wind
    secondWindImproved: false,
    secondWindRecovery: 'encounter',
    secondWindWebEnhancement: false,

    // Skills & Feats
    feintSkill: 'deception',
    skillFocusVariant: 'normal',
    skillFocusActivationLevel: 7,
    knowledgeSkillMode: 'standard',
    athleticsConsolidation: false,

    // Force Rules
    forceTrainingAttribute: 'wisdom',
    blockDeflectTalents: 'separate',
    blockMechanicalAlternative: false,
    forceSensitiveJediOnly: false,
    darkSideMaxMultiplier: 1,
    darkSidePowerIncreaseScore: true,
    darkInspirationEnabled: false,
    forcePointRecovery: 'level',
    darkSideTemptation: 'strict',

    // Combat Feats
    weaponFinesseDefault: false,
    pointBlankShotDefault: false,
    powerAttackDefault: false,
    preciseShotDefault: false,
    dodgeDefault: false,

    // Talents
    groupDeflectBlock: false,
    talentTreeRestriction: 'current',
    talentWiki: false,
    talentEveryLevel: false,
    talentEveryLevelExtraL1: true,
    talentDoubleLevels: false,
    crossClassSkillTraining: true,
    retrainingEnabled: false,

    // Multiclass
    multiclassBonusChoice: 'single_feat',

    // Prestige Classes
    prestigeClassLevelThreshold: 'enter_on_threshold_level',

    // Ability Scores
    abilityIncreaseMethod: 'standard',
    abilityIncreaseAllocationMode: 'raw_two_different',
    republicCloneAbilityAllocation: 'printed_plus_two_one_score',

    // Space Combat
    spaceInitiativeSystem: 'individual',
    initiativeRolePriority: ['pilot', 'shields', 'weapons', 'engineering', 'other'],
    weaponsOperatorsRollInit: true,

    // Experience
    enableExperienceSystem: true,

    // Preset
    houserulePreset: 'standard',

    // Grapple
    grappleEnabled: false,
    grappleVariant: 'standard',
    grappleDCBonus: 1,

    // Recovery & Healing
    recoveryEnabled: false,
    recoveryHPType: 'standard',
    customRecoveryHP: 5,
    recoveryVitality: false,
    recoveryVitalityAmount: 5,
    recoveryTiming: 'afterRest',
    recoveryRequiresFullRest: true,

    // Condition Track
    conditionTrackEnabled: false,
    conditionTrackStartDamage: 0,
    conditionTrackProgression: 5,
    conditionTrackVariant: 'swseStandard',
    conditionTrackAutoApply: false,

    // Flanking
    flankingEnabled: false,
    flankingBonus: 'plusTwo',
    flankingRequiresConsciousness: true,
    flankingLargeCreatures: 'all',
    flankingDiagonalCounts: false,

    // Skill Training
    skillTrainingEnabled: false,
    trainingPointsPerLevel: 'three',
    trainingPointsPerRest: 0,
    skillTrainingCap: 'none',
    trainingCostScale: 'linear',
    trainingRequiresTrainer: false,

    // Status Effects
    statusEffectsEnabled: false,
    statusEffectsList: 'combatConditions',
    autoApplyFromConditionTrack: false,
    statusEffectDurationTracking: 'manual',
    autoRemoveOnRest: false,

    // Healing Skills
    healingSkillEnabled: false,
    firstAidEnabled: true,
    firstAidHealingType: 'levelPlusDC',
    firstAidFixedAmount: 10,
    longTermCareEnabled: true,
    longTermCareHealing: 'characterLevel',
    longTermCareFixedAmount: 5,
    longTermCareMultipleTargets: 1,
    performSurgeryEnabled: true,
    performSurgeryHealing: 'conBonus',
    performSurgeryFixedAmount: 20,
    surgeryFailureDamage: true,
    revivifyEnabled: true,
    revivifyWindow: 1,
    criticalCareEnabled: false,
    criticalCareHealing: 'levelPlusDC',
    criticalCareFixedAmount: 15,

    // Character Restrictions
    bannedSpecies: '',

    // Enhanced Massive Damage
    enableEnhancedMassiveDamage: false,
    persistentDTPenalty: false,
    persistentDTPenaltyCap: 3,
    doubleThresholdPenalty: false,
    stunThresholdRule: false,
    eliminateInstantDeath: false,
    modifyDamageThresholdFormula: false,
    damageThresholdFormulaType: 'fullLevel',

    // House Rules Variants
    enableGlancingHit: false,
    enableLastGrasp: false,
    enableEmergencyPatch: false,
    limitMoveObjectDamage: false,
    enableSubsystemRepairCost: false,

    // Starship Engine Modules
    enableScaleEngine: false,
    enableSWES: false,
    enableEnhancedShields: false,
    enableEnhancedEngineer: false,
    enableEnhancedPilot: false,
    enableEnhancedCommander: false,
    enableVehicleTurnController: false,
    initialVehicleAmmunitionIncluded: true,

    // Merged settings (2026-12-31)
    freeDefaultFeats: [],
    enhancedStarshipRoles: [],
    secondWindOptions: [],
    damageThresholdFormula: 'raw',
    houseRuleMergeVersion: 0
  };
