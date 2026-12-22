/**
 * Progression & Leveling Rules Adapter
 *
 * Canonical access point for Progression/Leveling family rules.
 * All progression family rule reads go through this adapter.
 * Adapter reads through HouseRuleService (SSOT).
 *
 * PHASE 3E MIGRATION: Progression family routed through adapter pattern.
 */

import { HouseRuleService } from "/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js";

export class ProgressionRules {
  /**
   * Ability Score & Advancement Rules
   */

  static getAbilityScoreMethod() {
    return HouseRuleService.getString('abilityScoreMethod', '4d6drop');
  }

  static getAbilityIncreaseMethod() {
    const mode = this.getAbilityIncreaseAllocationMode();
    return mode === 'allow_stacked_two' ? 'flexible' : 'standard';
  }

  static getAbilityIncreaseAllocationMode() {
    const modern = HouseRuleService.getString('abilityIncreaseAllocationMode', 'raw_two_different');
    if (modern === 'raw_two_different' || modern === 'allow_stacked_two') return modern;
    const legacy = HouseRuleService.getString('abilityIncreaseMethod', 'standard');
    return legacy === 'flexible' ? 'allow_stacked_two' : 'raw_two_different';
  }

  /**
   * HP Generation Rules
   */

  static getHPGeneration() {
    return HouseRuleService.getString('hpGeneration', 'average');
  }

  static getStartingCreditMode() {
    return HouseRuleService.getString('startingCreditMode', 'roll');
  }

  /**
   * Wealth talent payout basis (OWNER-APPROVED HOUSE RULE WEALTH-RD-001). 'noble-levels' = RAW (Core p.44): 5,000 x Noble class levels (the default).
   * 'lineage-levels' = Expanded Wealth: 5,000 x levels in Lineage-eligible classes. Anything missing, legacy or unknown resolves to RAW.
   */
  static getWealthPayoutMode() {
    return HouseRuleService.getString('wealthPayoutMode', 'noble-levels') === 'lineage-levels' ? 'lineage-levels' : 'noble-levels';
  }

  static getMaxStartingCreditsEnabled() {
    return HouseRuleService.getBoolean('maxStartingCredits', false);
  }

  static getMaxHPLevels() {
    return HouseRuleService.getNumber('maxHPLevels', 1);
  }

  static getLevelUpHpRecoveryMode() {
    const mode = HouseRuleService.getString('levelUpHpRecoveryMode', 'none');
    const normalized = String(mode || 'none').trim();
    return ['none', 'refillToMax', 'increaseCurrentByMaxGain'].includes(normalized)
      ? normalized
      : 'none';
  }

  /**
   * Multiclass Policy Rules
   */

  static isMulticlassEnhancedEnabled() {
    return HouseRuleService.getBoolean('multiclassEnhancedEnabled', false);
  }

  static multiclassRetrainingEnabled() {
    return HouseRuleService.getBoolean('multiclassRetraining', false);
  }

  /** The full starting package on a new base class needs BOTH the Enhanced Multiclass master switch and the feats toggle. */
  static multiclassFullStartingFeatsEnabled() {
    return this.isMulticlassEnhancedEnabled() && this.multiclassExtraStartingFeatsEnabled();
  }

  static multiclassExtraStartingFeatsEnabled() {
    return HouseRuleService.getBoolean('multiclassExtraStartingFeats', false);
  }

  static multiclassBonusSkillDeltaEnabled() {
    return HouseRuleService.getBoolean('multiclassBonusSkillDelta', false);
  }

  static getMulticlassBonusChoice() {
    return HouseRuleService.getString('multiclassBonusChoice', 'single_feat');
  }

  /**
   * Talent Access & Configuration Rules
   */

  static getTalentTreeRestriction() {
    return HouseRuleService.getString('talentTreeRestriction', 'current');
  }

  static groupDeflectBlockEnabled() {
    return HouseRuleService.getBoolean('groupDeflectBlock', false);
  }

  static getBlockDeflectTalents() {
    return HouseRuleService.getString('blockDeflectTalents', 'separate');
  }

  /**
   * Droid Construction Rules
   */

  static droidOverflowEnabled() {
    return HouseRuleService.getBoolean('allowDroidOverflow', false);
  }

  static getDroidConstructionCredits() {
    return HouseRuleService.getNumber('droidConstructionCredits', 1000);
  }

  /**
   * Droid Class & Trait Rules
   */

  static allowDroidJediClass() {
    return HouseRuleService.getBoolean('allowDroidJediClass', false);
  }

  /**
   * Character Creation Access Rules
   */

  static allowPlayersNonheroic() {
    return HouseRuleService.getBoolean('allowPlayersNonheroic', false);
  }

  /**
   * Force Suite Reselection Rule
   */

  static suiteReselectionAllowed() {
    return HouseRuleService.getBoolean('allowSuiteReselection', false);
  }
}
