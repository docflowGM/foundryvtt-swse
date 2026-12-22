/**
 * Mathematical Utilities for SWSE
 */

/**
 * Calculate ability modifier from ability score
 * @param {number} score - Ability score
 * @returns {number} Ability modifier
 */
export function calculateAbilityModifier(score) {
    return Math.floor((score - 10) / 2);
}

/**
 * Calculate Base Attack Bonus
 * @param {number} level - Character level
 * @param {string} progression - "fast", "medium", or "slow"
 * @returns {number} Base Attack Bonus
 */
export function calculateBAB(level, progression = 'medium') {
    const rates = {
        fast: 1.0,
        medium: 0.75,
        slow: 0.5
    };
    return Math.floor(level * (rates[progression] || 0.75));
}

/**
 * Calculate defense value
 * @param {number} base - Base defense (usually 10)
 * @param {number} abilityMod - Ability modifier
 * @param {number} armorBonus - Armor bonus
 * @param {number[]} otherBonuses - Array of other bonuses
 * @returns {number} Total defense
 */
export function calculateDefense(base = 10, abilityMod = 0, armorBonus = 0, otherBonuses = []) {
    const otherTotal = otherBonuses.reduce((sum, bonus) => sum + bonus, 0);
    return base + abilityMod + armorBonus + otherTotal;
}

/**
 * Calculate damage threshold
 * @param {number} fortitudeDefense - Fortitude defense value
 * @param {string} size - Creature size
 * @returns {number} Damage threshold
 */
export function calculateDamageThreshold(fortitudeDefense, size = 'medium') {
    const sizeMods = {
        fine: -10,
        diminutive: -5,
        tiny: -5,
        small: 0,
        medium: 0,
        large: 5,
        huge: 10,
        gargantuan: 20,
        colossal: 50,
        'colossal (frigate)': 100,
        'colossal (crassets/uiser)': 150,
        'colossal (station)': 200
    };

    const sizeMod = sizeMods[size.toLowerCase()] || 0;
    return fortitudeDefense + sizeMod;
}

/**
 * Calculate half level
 * @param {number} level - Character level
 * @returns {number} Half level (rounded down)
 */
export function halfLevel(level) {
    return Math.trunc(level / 2);
}

/**
 * Calculate carrying capacity
 * @param {number} strength - Strength score
 * @param {string} size - Creature size
 * @returns {object} Carrying capacity limits
 */
export function calculateCarryingCapacity(strength, size = 'medium') {
    // SWSE Core Rulebook p. 140 (owner ruling SPD-RD-001, 2026-12-22), effective Strength, kilograms:
    //   heavy-load threshold = (Str / 2)^2; normal lift = Str^2 x 0.5; strained lift (overloaded) = Str^2.
    // Size multipliers: Core Rulebook p. 140 (owner ruling SPD-RD-002, 2026-12-22).
    const str = Math.max(0, Number(strength) || 0);
    const sizeMultipliers = {
        fine: 0.01,
        diminutive: 0.25,
        tiny: 0.5,
        small: 0.75,
        medium: 1,
        large: 2,
        huge: 5,
        gargantuan: 10,
        colossal: 20
    };
    const multiplier = sizeMultipliers[String(size || 'medium').toLowerCase()] || 1;
    const heavyThreshold = ((str / 2) ** 2) * multiplier;
    const normalLift = (str ** 2) * 0.5 * multiplier;
    const strainedLift = (str ** 2) * multiplier;
    return {
        heavyThreshold,
        normalLift,
        strainedLift,
        // Legacy keys kept for existing readers: light = up to the heavy-load threshold, medium = (no SWSE medium band) same,
        // heavy = up to normal lift.
        light: heavyThreshold,
        medium: heavyThreshold,
        heavy: normalLift
    };
}
