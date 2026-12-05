/**
 * LIGHTSABER TOKEN LIGHT SYNCHRONIZATION
 *
 * Keeps token light state in sync with lightsaber weapon state.
 * When weapon state changes → light updates accordingly.
 *
 * Principle: Weapon state drives visuals, not vice versa.
 *
 * States:
 * - Weapon active + equipped + emitLight flag → Light ON
 * - Weapon inactive OR unequipped OR flag false → Light OFF
 *
 * No direct light manipulation from crystal logic.
 * All changes routed through weapon state.
 */

import { WeaponVisualProfileResolver } from "/systems/foundryvtt-swse/scripts/engine/visuals/weapon-visual-profile-resolver.js";
import { SWSELogger as swseLogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";

export class LightsaberLightSync {
  /**
   * Synchronize all actor tokens with their active lightsaber light state
   *
   * Call this:
   * - After weapon state changes (deactivate, equip/unequip)
   * - After emitLight flag toggle
   * - After blade color changes
   *
   * @param {Actor} actor - The actor to sync
   * @param {Item} [weapon] - Optional: specific weapon that changed (optimization)
   */
  static async syncActorTokenLight(actor, weapon = null) {
    if (!actor) return;

    try {
      const tokens = actor.getActiveTokens?.() || [];
      if (!tokens.length) {
        swseLogger.debug(`[LightsaberLightSync] No active tokens for ${actor.name}`);
        return;
      }

      // Resolve active lightsaber visuals through the shared cosmetic profile.
      const { item: activeSaber, profile } = WeaponVisualProfileResolver.resolveActiveLightsaber(actor);

      // Update all tokens for this actor
      for (const token of tokens) {
        await this.#updateTokenLight(token, activeSaber, profile);
      }
    } catch (err) {
      swseLogger.error("[LightsaberLightSync] Sync failed:", err);
    }
  }

  /**
   * Find the active, equipped lightsaber that should emit light
   *
   * Criteria:
   * - Type: weapon
   * - Subtype: lightsaber
   * - Active: true (or system.active if field name differs)
   * - Equipped: true
   * - Flag: emitLight = true
   *
   * Returns first match (only one should emit at a time)
   *
   * @private
   */
  static #getActiveLightsaber(actor) {
    return WeaponVisualProfileResolver.resolveActiveLightsaber(actor).item;
  }

  /**
   * Update a single token's light state
   *
   * If lightsaber is active:
   * - Extract blade color from flags
   * - Apply light effect with color
   *
   * If lightsaber is inactive/unequipped:
   * - Remove light effect entirely
   *
   * @private
   */
  static async #updateTokenLight(token, activeSaber, profile = null) {
    if (!token?.document) return;

    if (!activeSaber) {
      // No active saber → turn off light
      await token.document.update({
        light: {
          dim: 0,
          bright: 0
        }
      });
      return;
    }

    const resolvedProfile = profile || WeaponVisualProfileResolver.resolve(activeSaber, { actor: activeSaber?.actor });
    const light = resolvedProfile?.tokenLight;

    if (!light) {
      await token.document.update({
        light: {
          dim: 0,
          bright: 0
        }
      });
      return;
    }

    await token.document.update({ light });
  }

  /**
   * Optional: Cinematic flicker before light turns off
   *
   * Use this for dramatic moments (unstable crystal deactivation, etc.)
   * Flickers intensely for 600ms, then turns off
   *
   * @param {Actor} actor - Actor to flicker
   * @param {number} [duration=600] - Flicker duration in ms
   */
  static async flickerTokenLight(actor, duration = 600) {
    if (!actor) return;

    const tokens = actor.getActiveTokens?.() || [];
    if (!tokens.length) return;

    try {
      // Activate intense flicker
      for (const token of tokens) {
        await token.document.update({
          light: {
            dim: 20,
            bright: 10,
            animation: {
              type: "pulse",
              speed: 8,    // Fast pulse
              intensity: 5  // Intense
            }
          }
        });
      }

      // After duration, sync to normal state (which turns off if weapon inactive)
      await new Promise(resolve => setTimeout(resolve, duration));
      await this.syncActorTokenLight(actor);
    } catch (err) {
      swseLogger.error("[LightsaberLightSync] Flicker failed:", err);
    }
  }

  /**
   * Reset token light to default (no light)
   * Use if light state gets corrupted
   *
   * @param {Actor} actor - Actor whose tokens to reset
   */
  static async resetTokenLight(actor) {
    if (!actor) return;

    const tokens = actor.getActiveTokens?.() || [];
    if (!tokens.length) return;

    try {
      for (const token of tokens) {
        await token.document.update({
          light: {
            dim: 0,
            bright: 0
          }
        });
      }
      swseLogger.info(`[LightsaberLightSync] Reset light for ${actor.name}`);
    } catch (err) {
      swseLogger.error("[LightsaberLightSync] Reset failed:", err);
    }
  }

  /**
   * Register hooks to auto-sync light on relevant changes
   * Call this during system init
   */
  static registerAutoSyncHooks() {
    // Hook: Item updated (activation, weapon posture/occupancy, flags, blade color). This is a visual CONSUMER of item state, never a posture writer.
    // F-CUS-005: only the client that MADE the change writes the token light (updateItem fires on every client, but that client alone is known to hold the
    // permission and to be the single writer), and the sync is bound to the actual update instead of a one-shot "next updateItem" listener that could
    // fire for an unrelated item or never fire at all when the update was cancelled.
    Hooks.on("updateItem", (item, changes, _options, userId) => {
      if (userId !== game.user?.id) return;
      if (!item?.isEmbedded) return;

      const actor = item.actor;
      if (!actor) return;

      const relevantFields = [
        "system.activated",
        "system.active",
        "system.weaponPosture",
        "system.weaponOccupancy",
        "flags.foundryvtt-swse.emitLight",
        "flags.foundryvtt-swse.bladeColor",
        "flags.foundryvtt-swse.emitLight",
        "flags.foundryvtt-swse.bladeColor"
      ];

      const needsSync = relevantFields.some(field => this.#getNestedValue(changes, field) !== undefined);
      if (needsSync && WeaponVisualProfileResolver.isLightsaber(item)) {
        this.syncActorTokenLight(actor, item);
      }
    });

    swseLogger.info("[LightsaberLightSync] Auto-sync hooks registered");
  }

  /**
   * Get nested object value by dot notation path
   * @private
   */
  static #getNestedValue(obj, path) {
    const keys = path.split(".");
    let current = obj;

    for (const key of keys) {
      if (current === null || current === undefined) {
        return undefined;
      }
      current = current[key];
    }

    return current;
  }
}

export default LightsaberLightSync;

/**
 * Integration Points
 * ==================
 *
 * 1. In Phase 3 Unstable Crystal Logic:
 *
 *    await ActorEngine.updateEmbeddedDocuments(actor, "Item", [{
 *      _id: weapon.id,
 *      "system.active": false
 *    }]);
 *
 *    // Flicker effect optional
 *    await LightsaberLightSync.flickerTokenLight(actor, 600);
 *
 *    // Sync light to new state
 *    await LightsaberLightSync.syncActorTokenLight(actor, weapon);
 *
 *
 * 2. In Item Sheet Emit Light Toggle:
 *
 *    await item.update({
 *      "flags.foundryvtt-swse.emitLight": enabled
 *    });
 *
 *    await LightsaberLightSync.syncActorTokenLight(actor, item);
 *
 *
 * 3. During System Init:
 *
 *    LightsaberLightSync.registerAutoSyncHooks();
 *
 *    // Or manually sync when needed:
 *    await LightsaberLightSync.syncActorTokenLight(actor);
 *
 *
 * 4. Debug/Recovery:
 *
 *    // Reset light if corrupted
 *    await LightsaberLightSync.resetTokenLight(actor);
 *
 *
 * Architectural Guarantee
 * ======================
 *
 * Weapon state → Light sync → Visual output
 *
 * No direct light manipulation from crystal logic.
 * No ghost lights or desync.
 * All changes routed through weapon state.
 * Safe, reversible, fully testable.
 */
