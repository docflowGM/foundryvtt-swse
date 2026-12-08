/**
 * force-secret-suggestion-engine.js
 * Suggests Force Secrets based on character commitment and alignment
 *
 * Conservatively suggests Force Secrets based on:
 * - Sustained Force investment (multiple powers + techniques)
 * - Character's Force path (institution bias)
 * - Archetype alignment
 * - Pattern detection
 *
 * Philosophy: Force Secrets are earned through demonstrated commitment,
 * not handed out freely. Suggestions should feel like natural progressions
 * of a character's established Force identity.
 */

import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import {
  PRESTIGE_ARCHETYPE_MAP,
  BASE_ARCHETYPE_MAP,
  DEFAULT_ARCHETYPE,
  FORCE_SECRET_ARCHETYPE_THRESHOLDS,
  FORCE_SECRET_INSTITUTION_THRESHOLDS,
  FORCE_SECRET_DSP_THRESHOLDS,
  ITEM_TYPES
} from "/systems/foundryvtt-swse/scripts/engine/progression/engine/suggestion-constants.js";
import { DSPEngine } from "/systems/foundryvtt-swse/scripts/engine/darkside/dsp-engine.js";
import { ForceChoiceContext } from "/systems/foundryvtt-swse/scripts/engine/suggestion/force-choice-context.js";
import { collectKnownForceTechniques } from "/systems/foundryvtt-swse/scripts/utils/force-knowledge.js";

export const FORCE_SECRET_TIERS = {
  PERFECT_FIT: 6,          // All conditions met + high archetype match
  EXCELLENT_MATCH: 5,      // Most conditions met + archetype match
  GOOD_MATCH: 4,           // All mandatory conditions + moderate match
  AVAILABLE_FIT: 3,        // Meets minimum requirements
  MARGINAL: 2,             // Barely meets requirements
  POSSIBLE: 1,             // Could be learned
  NOT_YET: 0               // Does not meet requirements
};

export class ForceSecretSuggestionEngine {
  /**
   * Suggest a Force Secret based on character state
   * @param {Actor} actor - The character
   * @param {Array} available - Available secrets
   * @param {Set} selected - Already selected secret IDs
   * @returns {Promise<Object>} Suggested secret
   */
  static async suggestSecret(actor, available = [], selected = new Set()) {
    try {
      const suggestions = await this.suggestForceSecrets(available, actor, {});

      // Return first suggestion not yet selected
      for (const suggestion of suggestions) {
        if (!selected.has(suggestion.id)) {
          return { ...suggestion, ...suggestion.suggestion };
        }
      }

      // Fallback to first available if all suggested ones selected
      return available[0] || null;
    } catch (e) {
      console.warn('ForceSecretSuggestionEngine error:', e);
      return this._simpleSuggest(available, selected);
    }
  }

  /**
   * Suggest Force Secrets for a character
   * Extremely conservative - only suggests when commitment is clear
   * @param {Array} availableSecrets - Secrets the character can select
   * @param {Object} actor - The actor/character
   * @param {Object} options - Additional options
   * @returns {Promise<Array>} Filtered suggestions (only tier 3+)
   */
  static async suggestForceSecrets(availableSecrets = [], actor = null, options = {}) {
    if (!availableSecrets || availableSecrets.length === 0) {
      return [];
    }

    const forceChoiceContext = options.forceChoiceContext || ForceChoiceContext.build(actor, options.pendingData || {});
    const knownPowers = this._getKnownForcePowers(actor, forceChoiceContext);
    const knownTechniques = this._getKnownForceTechniques(actor, forceChoiceContext);
    const archetype = this._getCharacterArchetype(actor);
    const institution = this._getInstitution(actor);

    const suggestions = [];

    for (const secret of availableSecrets) {
      if (ForceChoiceContext.hasSecret(forceChoiceContext, secret)) {
        continue;
      }

      const suggestion = this._scoreSecret(
        secret,
        knownPowers,
        knownTechniques,
        archetype,
        institution,
        {
          ...options,
          forceChoiceContext
        }
      );

      const matchedAssociatedPowers = ForceChoiceContext.matchedAssociatedPowers(forceChoiceContext, secret);
      if (matchedAssociatedPowers.length) {
        suggestion.reasons = suggestion.reasons || [];
        suggestion.reasons.push(`Builds on known Force power: ${matchedAssociatedPowers.join(', ')}`);
        suggestion.score = Number((Number(suggestion.score || 0) * 1.08).toFixed(2));
      }

      // Only suggest secrets that meet minimum viable investment (tier 3+)
      if (suggestion && suggestion.tier >= FORCE_SECRET_TIERS.AVAILABLE_FIT) {
        suggestions.push({
          id: secret.id,
          name: secret.name,
          type: 'force-secret',
          suggestion,
          tier: suggestion.tier,
          score: suggestion.score,
          reasons: suggestion.reasons,
          requirementsMetCount: suggestion.requirementsMetCount
        });
      }
    }

    // Sort by tier (descending) then score (descending)
    suggestions.sort((a, b) => {
      if (b.tier !== a.tier) {return b.tier - a.tier;}
      return b.score - a.score;
    });

    SWSELogger.log(
      `[FORCE-SECRET-SUGGESTION] Found ${suggestions.length} eligible Force Secrets for ${archetype || 'unknown'} with ${knownPowers.length} powers, ${knownTechniques.length} techniques`
    );

    return suggestions;
  }

  /**
   * Score a single Force Secret
   * @private
   */
  static _scoreSecret(secret, knownPowers = [], knownTechniques = [], archetype = '', institution = '', options = {}) {
    const enrichedData = secret.flags?.['foundryvtt-swse']?.suggestion ||
                        secret.system?.suggestion ||
                        {};

    const requiredCategories = enrichedData.requiredCategories || [];
    const minimumPowers = enrichedData.minimumPowers || 2;
    const minimumTechniques = enrichedData.minimumTechniques || 1;
    const archetypeBias = enrichedData.archetypeBias || {};
    const institutionBias = enrichedData.institutionBias || {};
    const powerNames = knownPowers.map(power => this._normalizePowerName(power?.name || power));
    const formPowers = knownPowers.filter(power => power?.isForm);
    const formPowerRatio = knownPowers.length > 0 ? (formPowers.length / knownPowers.length) : 0;
    const hasFormSuite = formPowers.length > 0;
    const isFormFocusedSuite = formPowerRatio >= 0.5;
    const isPureFormSuite = knownPowers.length > 0 && formPowers.length === knownPowers.length;

    let requirementsMetCount = 0;
    const reasons = [];

    // Check Category Requirement (mandatory)
    if (requiredCategories.length === 0) {
      // No specific category requirement - more permissive
      requirementsMetCount++;
    } else {
      const hasCategoryMatch = this._knownPowersMeetCategoryRequirement(requiredCategories, knownPowers);
      if (hasCategoryMatch || knownPowers.length >= minimumPowers) {
        requirementsMetCount++;
        reasons.push(hasCategoryMatch
          ? "Your Force suite already covers this secret's power lane"
          : 'Demonstrated knowledge of relevant Force categories');
      }
    }

    // Check Power Count (mandatory)
    if (knownPowers.length >= minimumPowers) {
      requirementsMetCount++;
      reasons.push(`Known ${knownPowers.length} Force Powers (requires ${minimumPowers})`);
    } else {
      reasons.push(`Need ${minimumPowers - knownPowers.length} more Force Powers`);
      return { tier: FORCE_SECRET_TIERS.NOT_YET, score: 0, reasons, requirementsMetCount: 0 };
    }

    // Check Technique Count (mandatory)
    if (knownTechniques.length >= minimumTechniques) {
      requirementsMetCount++;
      reasons.push(`Known ${knownTechniques.length} Force Techniques (requires ${minimumTechniques})`);
    } else {
      reasons.push(`Need ${minimumTechniques - knownTechniques.length} more Force Techniques`);
      return { tier: FORCE_SECRET_TIERS.NOT_YET, score: 0, reasons, requirementsMetCount: 0 };
    }

    // If we got here, mandatory requirements are met
    let score = 1.0;
    let tier = FORCE_SECRET_TIERS.AVAILABLE_FIT;

    // SECONDARY: Archetype Alignment
    const archetypeBonus = archetypeBias[archetype] || 1.0;
    score *= archetypeBonus;

    if (archetypeBonus >= FORCE_SECRET_ARCHETYPE_THRESHOLDS.PERFECT_FIT_MIN) {
      tier = FORCE_SECRET_TIERS.PERFECT_FIT;
      reasons.push(`${archetype} path perfected`);
    } else if (archetypeBonus >= FORCE_SECRET_ARCHETYPE_THRESHOLDS.EXCELLENT_MATCH_MIN) {
      tier = FORCE_SECRET_TIERS.EXCELLENT_MATCH;
      reasons.push(`Strong ${archetype} alignment`);
    } else if (archetypeBonus > FORCE_SECRET_ARCHETYPE_THRESHOLDS.GOOD_MATCH_MIN) {
      tier = Math.max(tier, FORCE_SECRET_TIERS.GOOD_MATCH);
      reasons.push(`${archetype} compatible`);
    }

    // TERTIARY: Institution Alignment
    const institutionBonus = institutionBias[institution] || 1.0;
    score *= institutionBonus;

    if (institutionBonus < FORCE_SECRET_INSTITUTION_THRESHOLDS.ANTI_ALIGNMENT_MAX) {
      score *= FORCE_SECRET_INSTITUTION_THRESHOLDS.ANTI_ALIGNMENT_PENALTY; // Heavily discourage anti-alignment (dark secret for Jedi, etc)
      reasons.push(`⚠️ Warning: Conflicts with ${institution} philosophy`);
    } else if (institutionBonus > FORCE_SECRET_INSTITUTION_THRESHOLDS.ALIGNED_MIN) {
      reasons.push(`Aligned with ${institution} teachings`);
    }

    if (hasFormSuite) {
      score *= isPureFormSuite ? 1.2 : (isFormFocusedSuite ? 1.12 : 1.06);
      reasons.push(isPureFormSuite
        ? 'Amplifies your lightsaber form power suite'
        : 'Applies cleanly across your Force powers, including lightsaber forms');
    }

    return {
      tier,
      score: Number(score.toFixed(2)),
      reasons,
      requirementsMetCount
    };
  }


  static _knownPowersMeetCategoryRequirement(requiredCategories = [], knownPowers = []) {
    if (!requiredCategories.length) return true;
    const normalizedRequired = new Set(requiredCategories.map((category) => String(category || '').trim().toLowerCase()).filter(Boolean));
    return knownPowers.some((power) => {
      const categories = new Set((power?.categories || []).map((category) => String(category || '').trim().toLowerCase()).filter(Boolean));
      const tags = new Set((power?.tags || []).map((tag) => String(tag || '').trim().toLowerCase()).filter(Boolean));
      return [...normalizedRequired].some((category) => categories.has(category) || tags.has(category));
    });
  }

  static _normalizePowerName(value = '') {
    return String(value || '').trim().toLowerCase();
  }

  /**
   * Get list of Force Powers known by character
   * @private
   */
  static _getKnownForcePowers(actor = null, forceChoiceContext = null) {
    const powers = [];

    if (actor) {
      // From full actor (levelup/play mode)
      actor.items
        .filter(item => item.type === ITEM_TYPES.FORCE_POWER)
        .forEach(power => {
          const tags = Array.isArray(power.system?.tags) ? power.system.tags : [];
          const categories = Array.isArray(power.system?.categories) ? power.system.categories : [];
          const isForm = Boolean(power.system?.form) || tags.some(tag => String(tag || '').toLowerCase() === 'lightsaber-form');
          powers.push({
            name: power.name,
            isForm,
            tags,
            categories
          });
        });
    }

    const existingNames = new Set(powers.map((power) => this._normalizePowerName(power.name)));
    for (const powerName of forceChoiceContext?.allPowerNames || []) {
      const normalized = this._normalizePowerName(powerName);
      if (!normalized || existingNames.has(normalized)) continue;
      powers.push({ name: powerName, isForm: false, tags: [], categories: [] });
      existingNames.add(normalized);
    }

    return powers;
  }

  /**
   * Get list of Force Techniques known by character
   * @private
   */
  static _getKnownForceTechniques(actor = null, forceChoiceContext = null) {
    const techniques = [];

    if (actor) {
      collectKnownForceTechniques(actor).forEach(tech => {
        if (tech?.name) techniques.push(tech.name);
      });
    }

    const existingNames = new Set(techniques.map((technique) => this._normalizePowerName(technique)));
    for (const techniqueName of forceChoiceContext?.allTechniqueNames || []) {
      const normalized = this._normalizePowerName(techniqueName);
      if (!normalized || existingNames.has(normalized)) continue;
      techniques.push(techniqueName);
      existingNames.add(normalized);
    }

    return techniques;
  }

  /**
   * Determine character's primary archetype
   * @private
   */
  static _getCharacterArchetype(actor = null) {
    // Try to determine from prestige class
    const prestigeClass = actor?.system?.swse?.prestigeClass;

    if (prestigeClass) {
      return this._getArchetypeForPrestigeClass(prestigeClass);
    }

    // Try base class
    const baseClass = actor?.system?.swse?.class;

    if (baseClass) {
      return this._getArchetypeForBaseClass(baseClass);
    }

    return DEFAULT_ARCHETYPE;
  }

  /**
   * Determine character's institution/alignment
   * @private
   */
  static _getInstitution(actor = null) {
    // Check explicit institution
    const explicit = actor?.system?.swse?.institution;
    if (explicit) {
      return explicit.toLowerCase();
    }

    // Infer from dark side points using DSPEngine (canonical source)
    return DSPEngine.getInstitution(actor);
  }

  /**
   * Map prestige class to archetype
   * @private
   */
  static _getArchetypeForPrestigeClass(prestige = '') {
    return PRESTIGE_ARCHETYPE_MAP[prestige] || DEFAULT_ARCHETYPE;
  }

  /**
   * Map base class to archetype
   * @private
   */
  static _getArchetypeForBaseClass(baseClass = '') {
    return BASE_ARCHETYPE_MAP[baseClass] || DEFAULT_ARCHETYPE;
  }

  /**
   * Simple suggestion: suggest first available secret not yet selected
   * @private
   */
  static _simpleSuggest(available = [], selected = new Set()) {
    for (const secret of available) {
      const id = secret.id || secret._id || secret.name;
      if (!selected.has(id)) {
        return secret;
      }
    }
    return available[0] || null;
  }
}
