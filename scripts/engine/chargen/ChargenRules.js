/**
 * Character Generation Rules Adapter
 *
 * Canonical access point for character-generation-owned house rules.
 * All chargen family rule reads go through this adapter.
 * Adapter reads through HouseRuleService (SSOT).
 *
 * Handles:
 * - Ability score pool settings (droid vs living)
 * - Species restrictions
 * - Background feature availability
 */

import { HouseRuleService } from "/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js";

export class ChargenRules {
  /**
   * Get droid point buy pool
   * @returns {number} Point buy pool for droid characters
   */
  static getDroidPointBuyPool() {
    return HouseRuleService.getNumber('droidPointBuyPool', 20);
  }

  /**
   * Get living point buy pool
   * @returns {number} Point buy pool for living characters
   */
  static getLivingPointBuyPool() {
    return HouseRuleService.getNumber('livingPointBuyPool', 25);
  }

  /**
   * Get banned species string
   * @returns {string} Comma-separated list of banned species keys
   */
  static getBannedSpecies() {
    return HouseRuleService.getString('bannedSpecies', '');
  }

  /**
   * True when `species` (name or id) is on the banned list. Names are compared case-insensitively.
   * The setting text says GMs may always select any species, so a GM is never restricted.
   * @param {{name?: string, id?: string}|string} species
   * @param {{isGM?: boolean}} [options]
   */
  static isSpeciesBanned(species, { isGM = globalThis.game?.user?.isGM === true } = {}) {
    if (isGM) return false;
    const banned = new Set(
      String(this.getBannedSpecies() || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean)
    );
    if (!banned.size) return false;
    const keys = typeof species === 'string' ? [species] : [species?.name, species?.id];
    return keys.some(k => k && banned.has(String(k).trim().toLowerCase()));
  }

  /** Species the current user may select (banned species removed for non-GMs). */
  static filterSelectableSpecies(list, options) {
    return (Array.isArray(list) ? list : []).filter(species => !this.isSpeciesBanned(species, options));
  }

  /**
   * Check if follower backgrounds are enabled (enableFollowerBackgrounds, default on).
   * Follower background selection also requires backgrounds to be enabled at all.
   */
  static followerBackgroundsEnabled() {
    return this.backgroundsEnabled() && HouseRuleService.getBoolean('enableFollowerBackgrounds', true);
  }

  /**
   * Check if backgrounds are enabled in chargen
   * @returns {boolean} True if backgrounds feature is enabled
   */
  static backgroundsEnabled() {
    return HouseRuleService.getBoolean('enableBackgrounds', true);
  }
}
