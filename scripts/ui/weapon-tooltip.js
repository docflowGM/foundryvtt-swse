/**
 * Weapon Breakdown Tooltip System
 *
 * ARCHITECTURE NOTE: BREAKDOWN PROVIDER ONLY
 *
 * This module provides BREAKDOWN DATA for weapons—i.e., "where did this attack bonus/damage come from?"
 *
 * ✗ Does NOT provide definition content ("what is this?")
 * ✓ Definitions live in: TooltipGlossary.WeaponAttack, .WeaponDamage
 * ✓ Definitions are localized in: lang/en.json SWSE.Discovery.Tooltip.Weapon*
 *
 * BREAKDOWN RESPONSIBILITY:
 * - Provide detailed math breakdowns for weapon calculations
 * - Show all sources contributing to final calculations:
 *   * Base attack/damage calculation (dice + type)
 *   * Attack bonus components (BAB, ability, range, enhancement, proficiency)
 *   * Damage bonus components (half level, ability, enhancement, two-handed, talents)
 *   * All registered modifiers
 *   * Weapon property effects
 * - Register with TooltipRegistry.registerBreakdownProvider() for semantic lookup
 *
 * DEFERRED INTEGRATION:
 * - Currently weapon tooltips are item-sheet-specific (Phase 8+)
 * - Providers ready but not yet wired to character sheet weapon display
 * - This separation enables future expansion without rework
 */

import { SWSELogger as swseLogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import WeaponsEngine from "/systems/foundryvtt-swse/scripts/engine/combat/weapons-engine.js";
import { resolveAttackBonus, resolveDamageBonus } from "/systems/foundryvtt-swse/scripts/engine/combat/combat-roll-math.js";

// F-ACT-001: the tooltip reads the canonical resolvers directly (these used to be WeaponsEngine pass-through getters, whose import of combat-roll-math
// closed a ModifierEngine/WeaponsEngine/combat-roll-math import cycle). Identical math to actual attack and damage rolls.
const attackBreakdown = (actor, weapon) => {
  if (!actor || !weapon || weapon.type !== 'weapon') return { total: 0, components: {} };
  const result = resolveAttackBonus(actor, weapon);
  return { total: result.total, components: result.components };
};
const damageBreakdown = (actor, weapon) => {
  if (!actor || !weapon || weapon.type !== 'weapon') return { total: 0, components: {} };
  const result = resolveDamageBonus(actor, weapon);
  // AMEND-40: an unsettled term is shown as Size Unresolved, never as a number
  if (result.unresolved) return { total: null, components: result.components, unresolved: result.unresolved };
  return { total: result.total, components: result.components };
};
import { TooltipRegistry } from "/systems/foundryvtt-swse/scripts/ui/discovery/tooltip-registry.js";

export class WeaponTooltip {

  /**
   * Initialize: register weapon breakdown providers with the registry.
   * Note: Weapon tooltips are currently handled by element-specific data attributes
   * and are not yet integrated with the registry's semantic lookup.
   * This is preserved for future expansion.
   */
  static registerProviders() {
    // Future: register semantic weapon providers here
  }

  /**
   * Get attack bonus breakdown text.
   * @param {Actor} actor
   * @param {Item} weapon
   * @returns {{title: string, body: string}}
   */
  static getAttackBreakdownContent(actor, weapon) {
    const breakdown = attackBreakdown(actor, weapon);
    const modifiers = this._getModifiersForTarget(actor, 'attack.bonus');

    let lines = [];
    lines.push('Attack Bonus Components:');
    for (const [source, value] of Object.entries(breakdown.components)) {
      if (value !== 0) {
        lines.push(`  ${source}: ${value > 0 ? '+' : ''}${value}`);
      }
    }
    lines.push(`  Subtotal: ${breakdown.total}`);

    if (modifiers.length > 0) {
      lines.push('');
      lines.push(`Active Modifiers (${modifiers.length}):`);
      modifiers.forEach(mod => {
        lines.push(`  ${mod.sourceName}: ${mod.value > 0 ? '+' : ''}${mod.value}`);
      });
    }

    const total = breakdown.total + (modifiers.reduce((sum, m) => sum + m.value, 0));
    lines.push('');
    lines.push(`Final Attack Bonus: ${total}`);

    return {
      title: `${weapon.name} — Attack Breakdown`,
      body: lines.join('\n')
    };
  }

  /**
   * Get damage bonus breakdown text.
   * @param {Actor} actor
   * @param {Item} weapon
   * @returns {{title: string, body: string}}
   */
  static getDamageBreakdownContent(actor, weapon) {
    const breakdown = damageBreakdown(actor, weapon);
    const modifiers = this._getModifiersForTarget(actor, 'damage.melee');
    const properties = this._getWeaponPropertyEffects(weapon);

    let lines = [];
    lines.push('Damage Bonus Components:');
    for (const [source, value] of Object.entries(breakdown.components)) {
      if (value === null) lines.push(`  ${source}: Size Unresolved`);
      else if (value !== 0) {
        lines.push(`  ${source}: ${value > 0 ? '+' : ''}${value}`);
      }
    }
    lines.push(breakdown.unresolved ? '  Subtotal: Size Unresolved (the GM decides, so this total is incomplete)' : `  Subtotal: ${breakdown.total}`);

    if (modifiers.length > 0) {
      lines.push('');
      lines.push(`Active Modifiers (${modifiers.length}):`);
      modifiers.forEach(mod => {
        lines.push(`  ${mod.sourceName}: ${mod.value > 0 ? '+' : ''}${mod.value}`);
      });
    }

    if (properties.length > 0) {
      lines.push('');
      lines.push('Properties:');
      properties.forEach(prop => {
        lines.push(`  ${prop.name}: ${prop.effect}`);
      });
    }

    const total = breakdown.unresolved ? null : breakdown.total + (modifiers.reduce((sum, m) => sum + m.value, 0));
    lines.push('');
    lines.push(total === null ? 'Final Damage Bonus: Size Unresolved (the GM decides)' : `Final Damage Bonus: ${total}`);

    return {
      title: `${weapon.name} — Damage Breakdown`,
      body: lines.join('\n')
    };
  }

  /**
   * Get attack bonus breakdown
   * @deprecated Use getAttackBreakdownContent instead
   */
  static getAttackBreakdown(actor, weapon) {
    const breakdown = attackBreakdown(actor, weapon);
    const modifiers = this._getModifiersForTarget(actor, 'attack.bonus');

    return {
      weaponName: weapon.name,
      components: breakdown.components,
      subtotal: breakdown.total,
      total: breakdown.total + (modifiers.reduce((sum, m) => sum + m.value, 0)),
      modifiers: modifiers,
      properties: []
    };
  }

  /**
   * Get damage bonus breakdown
   * @deprecated Use getDamageBreakdownContent instead
   */
  static getDamageBreakdown(actor, weapon) {
    const breakdown = damageBreakdown(actor, weapon);
    const modifiers = this._getModifiersForTarget(actor, 'damage.melee');
    const properties = this._getWeaponPropertyEffects(weapon);

    return {
      weaponName: weapon.name,
      baseDamage: WeaponsEngine.getBaseDamage(weapon),
      components: breakdown.components,
      subtotal: breakdown.total,
      total: breakdown.unresolved ? null : breakdown.total + (modifiers.reduce((sum, m) => sum + m.value, 0)),
      unresolved: breakdown.unresolved ?? null,
      modifiers: modifiers,
      properties: properties
    };
  }

  /**
   * Get modifiers for a specific target
   * @private
   */
  static _getModifiersForTarget(actor, target) {
    // Try to get modifiers from derived data if available
    const breakdown = actor.system.derived?.modifiers?.[target];
    if (breakdown && breakdown.modifiers) {
      return breakdown.modifiers.map(mod => ({
        sourceName: mod.description || mod.source,
        source: mod.source,
        type: mod.type,
        value: mod.value,
        description: mod.description
      }));
    }

    return [];
  }

  /**
   * Get weapon property effects
   * @private
   */
  static _getWeaponPropertyEffects(weapon) {
    const effects = [];
    const props = weapon.system?.weaponProperties || {};

    if (props.keen === true) {
      effects.push({
        name: 'Keen',
        effect: 'Crit range expanded by 1'
      });
    }

    if (props.flaming === true) {
      effects.push({
        name: 'Flaming',
        effect: '+1d6 fire damage'
      });
    }

    if (props.frost === true) {
      effects.push({
        name: 'Frost',
        effect: '+1d6 cold damage'
      });
    }

    if (props.shock === true) {
      effects.push({
        name: 'Shock',
        effect: '+1d6 sonic damage'
      });
    }

    if (props.vorpal === true) {
      effects.push({
        name: 'Vorpal',
        effect: 'On 20: instant kill'
      });
    }

    return effects;
  }
}

export default WeaponTooltip;
