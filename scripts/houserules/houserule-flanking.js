/**
 * Flanking House Rule Mechanics
 * Handles flanking bonuses and positioning
 */

import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { CombatRules } from "/systems/foundryvtt-swse/scripts/engine/combat/CombatRules.js";
import { resolveActorSizeOrNull } from "/systems/foundryvtt-swse/scripts/engine/combat/combat-stat-rules.js";
import { DROID_SIZE_UNRESOLVED_NOTICE } from "/systems/foundryvtt-swse/scripts/domain/droids/droid-size-presentation.js";

const NS = 'foundryvtt-swse';

export class FlankingMechanics {
  static initialize() {
    // Hook into attack roll to apply flanking bonus
    Hooks.on('preRollAttack', (actor, target, roll) => this.applyFlankingBonus(actor, target, roll));
    SWSELogger.debug('Flanking mechanics initialized');
  }

  /**
   * Check if a character has allies flanking their opponent
   * @param {Token} attacker - The attacking token
   * @param {Token} target - The target token
   * @returns {boolean} - True if flanking conditions are met
   */
  static isFlanking(attacker, target) {
    if (!CombatRules.flankingEnabled()) {return false;}
    if (!attacker || !target || !attacker.scene || !target.scene) {return false;}

    // Get flanking allies
    const allies = this.getFlankerCount(target, attacker);
    return allies >= 1; // Need at least one flanker
  }

  /**
   * Count how many allies are flanking a target against an attacker
   * @param {Token} target - The target token
   * @param {Actor} attacker - The attacking actor
   * @returns {number} - Number of flanking allies
   */
  static getFlankerCount(target, attacker) {
    if (!target) {return 0;}

    const requiresConsciousness = CombatRules.flankingRequiresConsciousnessEnabled();
    const allowDiagonal = CombatRules.flankingDiagonalCountsEnabled();
    const largeCreatureRule = CombatRules.flankingLargeCreaturesEnabled();

    let flankers = 0;

    // Check if target can be flanked based on size
    if (largeCreatureRule !== 'all') {
      // FC-028/FC-144: the large-creature rule needs the target's size. An actor with no recorded size is not flankable by this rule until a GM sets it; never Medium.
      const targetSize = resolveActorSizeOrNull(target.actor);
      if (!targetSize) {
        ui?.notifications?.warn?.(`${target.actor?.name ?? 'Target'}: ${DROID_SIZE_UNRESOLVED_NOTICE} Flanking is not applied.`);
        return 0;
      }
      if (largeCreatureRule === 'mediumOrSmaller' && !['tiny', 'small', 'medium'].includes(targetSize)) {
        return 0;
      }
      if (largeCreatureRule === 'sameSizeOnly' && !this._isSameSize(target, attacker)) {
        return 0;
      }
    }

    // Find allies adjacent to target and on opposite side of attacker
    const combatants = target.scene?.tokens || [];
    for (const token of combatants) {
      if (!token.actor) {continue;}
      if (token.id === target.id) {continue;} // Skip the target
      if (token.id === attacker?.token?.id) {continue;} // Skip the attacker

      // Check if conscious/aware
      if (requiresConsciousness) {
        const hp = token.actor?.system?.health?.hp?.value || 0;
        if (hp <= 0) {continue;}
      }

      // Check if adjacent
      if (this._isAdjacent(target, token, allowDiagonal)) {
        // Check if on opposite side of target from attacker
        if (this._isOpposite(token, attacker?.token, target)) {
          flankers++;
        }
      }
    }

    return flankers;
  }

  /**
   * Check if two tokens are adjacent
   * @private
   */
  static _isAdjacent(token1, token2, allowDiagonal = false) {
    const dx = Math.abs(token1.x - token2.x);
    const dy = Math.abs(token1.y - token2.y);
    const gridSize = token1.scene?.grid?.size || 70;

    if (!allowDiagonal) {
      // Only orthogonal adjacency
      return (dx === gridSize && dy === 0) || (dx === 0 && dy === gridSize);
    } else {
      // Allow diagonal
      return (dx <= gridSize && dy <= gridSize) && !(dx === 0 && dy === 0);
    }
  }

  /**
   * Check if token is on opposite side of target from flanker
   * @private
   */
  static _isOpposite(flanker, attacker, target) {
    if (!flanker || !attacker || !target) {return false;}

    // Simple check: tokens are on opposite sides if they're on opposite sides of target
    const flankerOnLeft = flanker.x < target.x;
    const attackerOnLeft = attacker.x < target.x;

    return flankerOnLeft !== attackerOnLeft;
  }

  /**
   * Check if two actors are same size
   * @private
   */
  static _isSameSize(token1, actor2) {
    const size1 = resolveActorSizeOrNull(token1.actor);
    const size2 = resolveActorSizeOrNull(actor2);
    return size1 !== null && size1 === size2; // an unknown size is never 'the same size'
  }

  /**
   * Apply flanking bonus to an attack
   * @private
   */
  static applyFlankingBonus(actor, target, roll) {
    if (!this.isFlanking(actor, target)) {return;}

    const bonus = CombatRules.getFlankingBonus();
    let modifier = 0;

    switch (bonus) {
      case 'plusTwo':
        modifier = 2;
        break;
      case 'plusThree':
        modifier = 3;
        break;
      case 'halfDamageReduction':
        // This is handled separately in damage calculation
        break;
      case 'acBonus':
        // AC penalty is applied differently
        break;
    }

    if (modifier > 0) {
      roll.addBonus(modifier);
    }
  }

  /**
   * Get flanking attack bonus for an attacker
   * @param {Actor} attacker - The attacking actor
   * @param {Actor} target - The target actor
   * @returns {number} - Bonus to apply to attack
   */
  static getFlankingBonus(attacker, target) {
    if (!this.isFlanking(attacker, target)) {return 0;}

    const bonus = CombatRules.getFlankingBonus();

    switch (bonus) {
      case 'plusTwo':
        return 2;
      case 'plusThree':
        return 3;
      default:
        return 0;
    }
  }
}
