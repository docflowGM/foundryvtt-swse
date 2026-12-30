import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { VehicleRules } from "/systems/foundryvtt-swse/scripts/engine/combat/vehicle/VehicleRules.js";
import { CombatWorkflowResult } from "/systems/foundryvtt-swse/scripts/engine/combat/workflow/combat-workflow-result.js";

/**
 * EnhancedShields — Directional shield management and recharge mechanics.
 *
 * Features:
 *   - Four shield zones: fore, aft, port, starboard
 *   - Shield operator can redistribute shield points between zones
 *   - Per-round recharge (configurable rate)
 *   - Shield overcharge (focus all to one zone)
 *   - Integration with SubsystemEngine (shields subsystem damage)
 *
 * Gated behind enableEnhancedShields world setting.
 * Does NOT modify subsystem states or power allocation directly.
 */

/**
 * AMEND-34 (FC-030): structured results. A refusal is a CombatWorkflowResult `refused` outcome (nothing was written, spent or posted); `ok`
 * mirrors `success`, `reason` is a stable code and `message` is the human text. No cost, DC or expense is implied (FC030-HOUSERULE-COSTS stays deferred).
 */
const refuse = (reason, message, extra = {}) => CombatWorkflowResult.refused(reason, { ok: false, message, ...extra });
const resolve = (payload = {}) => CombatWorkflowResult.resolved(payload, { ok: true, ...payload });

export class EnhancedShields {

  static ZONES = Object.freeze(['fore', 'aft', 'port', 'starboard']);

  /* -------------------------------------------------------------------------- */
  /*  SETTINGS                                                                  */
  /* -------------------------------------------------------------------------- */

  static get enabled() {
    try {
      return VehicleRules.enhancedShieldsEnabled();
    } catch {
      return false;
    }
  }

  /* -------------------------------------------------------------------------- */
  /*  STATE ACCESS                                                              */
  /* -------------------------------------------------------------------------- */

  /**
   * Get directional shield state for a vehicle.
   *
   * @param {Actor} vehicle
   * @returns {{ fore: number, aft: number, port: number, starboard: number, total: number, max: number, rechargeRate: number }}
   */
  static getShieldState(vehicle) {
    if (!vehicle || vehicle.type !== 'vehicle') {
      return { fore: 0, aft: 0, port: 0, starboard: 0, total: 0, max: 0, rechargeRate: 0 };
    }

    const shields = vehicle.system.enhancedShields ?? {};
    const maxTotal = vehicle.system.shields?.max ?? 0;
    const rechargeRate = vehicle.system.shields?.regenRate ?? Math.floor(maxTotal / 4);

    const state = {
      fore: shields.fore ?? Math.floor(maxTotal / 4),
      aft: shields.aft ?? Math.floor(maxTotal / 4),
      port: shields.port ?? Math.floor(maxTotal / 4),
      starboard: shields.starboard ?? Math.floor(maxTotal / 4),
      max: maxTotal,
      rechargeRate
    };

    state.total = state.fore + state.aft + state.port + state.starboard;
    return state;
  }

  /* -------------------------------------------------------------------------- */
  /*  SHIELD OPERATIONS                                                        */
  /* -------------------------------------------------------------------------- */

  /**
   * Initialize directional shields from total shield pool.
   * Distributes evenly across all four zones.
   *
   * @param {Actor} vehicle
   * @returns {Promise<void>}
   */
  static async initializeShields(vehicle) {
    if (!vehicle || vehicle.type !== 'vehicle') return;

    const maxTotal = vehicle.system.shields?.max ?? 0;
    const perZone = Math.floor(maxTotal / 4);
    const remainder = maxTotal - (perZone * 4);

    // PHASE 2B: Route through ActorEngine
    await ActorEngine.updateActor(vehicle, {
      'system.enhancedShields.fore': perZone + remainder, // Extra point goes fore
      'system.enhancedShields.aft': perZone,
      'system.enhancedShields.port': perZone,
      'system.enhancedShields.starboard': perZone
    });
  }

  /**
   * Redistribute shields between zones.
   * Shield operator Standard Action.
   * Total must not exceed max shields.
   *
   * @param {Actor} vehicle
   * @param {{ fore: number, aft: number, port: number, starboard: number }} distribution
   * @returns {Promise<object>} `{ ok:true, status:'resolved', distribution }` or a `refused` result
   *   (NOT_A_VEHICLE, RULE_OFF, NO_SHIELDS, OVER_CAPACITY, NEGATIVE_VALUE). A refusal writes and posts nothing.
   */
  static async redistribute(vehicle, distribution) {
    if (!vehicle || vehicle.type !== 'vehicle') return refuse('NOT_A_VEHICLE', 'Shield operations need a vehicle.');
    if (!this.enabled) return refuse('RULE_OFF', 'The Enhanced Shields house rule is off.');

    const maxTotal = vehicle.system.shields?.max ?? 0;
    if (!(maxTotal > 0)) return refuse('NO_SHIELDS', `${vehicle.name} has no shields to redistribute.`);
    const total = (distribution.fore ?? 0) + (distribution.aft ?? 0) +
                  (distribution.port ?? 0) + (distribution.starboard ?? 0);

    if (total > maxTotal) {
      ui.notifications?.warn(`Cannot exceed maximum shield capacity (${maxTotal}).`);
      return refuse('OVER_CAPACITY', `Cannot exceed maximum shield capacity (${maxTotal}).`, { total, max: maxTotal, notified: true });
    }

    // Validate no negative values
    for (const zone of this.ZONES) {
      if ((distribution[zone] ?? 0) < 0) {
        ui.notifications?.warn('Shield values cannot be negative.');
        return refuse('NEGATIVE_VALUE', 'Shield values cannot be negative.', { zone, notified: true });
      }
    }

    // PHASE 2B: Route through ActorEngine
    await ActorEngine.updateActor(vehicle, {
      'system.enhancedShields.fore': distribution.fore ?? 0,
      'system.enhancedShields.aft': distribution.aft ?? 0,
      'system.enhancedShields.port': distribution.port ?? 0,
      'system.enhancedShields.starboard': distribution.starboard ?? 0
    });

    await SWSEChat.postHTML({
      content: `<div class="swse-shields-msg">
        <strong>Shields Redistributed — ${vehicle.name}</strong><br>
        Fore: ${distribution.fore} | Aft: ${distribution.aft} | Port: ${distribution.port} | Starboard: ${distribution.starboard}
      </div>`,
      actor: vehicle
    });

    return resolve({
      distribution: { fore: distribution.fore ?? 0, aft: distribution.aft ?? 0, port: distribution.port ?? 0, starboard: distribution.starboard ?? 0 }
    });
  }

  /**
   * Focus all shields to a single zone (overcharge).
   * Shield operator Swift Action.
   *
   * @param {Actor} vehicle
   * @param {string} zone - 'fore', 'aft', 'port', or 'starboard'
   * @returns {Promise<object>} the `redistribute` result, or a `refused` result (RULE_OFF, INVALID_ZONE)
   */
  static async focusShields(vehicle, zone) {
    if (vehicle?.type === 'vehicle' && !this.enabled) return refuse('RULE_OFF', 'The Enhanced Shields house rule is off.');
    if (!this.ZONES.includes(zone)) return refuse('INVALID_ZONE', `Unknown shield zone: ${zone}`, { zone });

    const state = this.getShieldState(vehicle);
    const distribution = { fore: 0, aft: 0, port: 0, starboard: 0 };
    distribution[zone] = state.total;

    return this.redistribute(vehicle, distribution);
  }

  /**
   * Equalize shields across all zones.
   * Shield operator Swift Action.
   *
   * @param {Actor} vehicle
   * @returns {Promise<object>} the `redistribute` result
   */
  static async equalizeShields(vehicle) {
    const state = this.getShieldState(vehicle);
    const perZone = Math.floor(state.total / 4);
    const remainder = state.total - (perZone * 4);

    return this.redistribute(vehicle, {
      fore: perZone + remainder,
      aft: perZone,
      port: perZone,
      starboard: perZone
    });
  }

  /* -------------------------------------------------------------------------- */
  /*  DAMAGE APPLICATION                                                       */
  /* -------------------------------------------------------------------------- */

  /**
   * Apply damage to a specific shield zone.
   * Returns remaining damage that passes through to hull.
   *
   * @param {Actor} vehicle
   * @param {string} zone - Which shield zone is hit
   * @param {number} damage - Incoming damage
   * @returns {Promise<{ absorbed: number, overflow: number }>}
   */
  static async applyDamageToZone(vehicle, zone, damage) {
    if (!this.enabled || !vehicle || vehicle.type !== 'vehicle') {
      return { absorbed: 0, overflow: damage };
    }

    if (!this.ZONES.includes(zone)) {
      return { absorbed: 0, overflow: damage };
    }

    const current = vehicle.system.enhancedShields?.[zone] ?? 0;
    const absorbed = Math.min(current, damage);
    const overflow = damage - absorbed;

    // PHASE 2B: Route through ActorEngine
    await ActorEngine.updateActor(vehicle, {
      [`system.enhancedShields.${zone}`]: current - absorbed
    });

    if (absorbed > 0) {
      await SWSEChat.postHTML({
        content: `<div class="swse-shields-msg">
          ${vehicle.name}'s ${zone} shields absorb ${absorbed} damage.
          ${overflow > 0 ? `<br><strong>${overflow} damage passes through to hull!</strong>` : ''}
        </div>`,
        actor: vehicle
      });
    }

    return { absorbed, overflow };
  }

  /**
   * Determine which shield zone faces the attacker based on relative position.
   *
   * @param {Token} vehicleToken
   * @param {Token} attackerToken
   * @returns {string} Zone name
   */
  static determineFacingZone(vehicleToken, attackerToken) {
    if (!vehicleToken || !attackerToken) return 'fore';

    const dx = attackerToken.x - vehicleToken.x;
    const dy = attackerToken.y - vehicleToken.y;
    const angle = Math.atan2(dy, dx);

    // Vehicle rotation in radians
    const rotation = (vehicleToken.rotation ?? 0) * (Math.PI / 180);
    let relative = angle - rotation;

    // Normalize to 0-2PI
    while (relative < 0) relative += 2 * Math.PI;
    while (relative >= 2 * Math.PI) relative -= 2 * Math.PI;

    // Divide into quadrants
    const quarter = Math.PI / 2;
    if (relative < quarter || relative >= 3.5 * quarter) return 'fore';
    if (relative < 1.5 * quarter) return 'starboard';
    if (relative < 2.5 * quarter) return 'aft';
    return 'port';
  }

  /* -------------------------------------------------------------------------- */
  /*  RECHARGE                                                                  */
  /* -------------------------------------------------------------------------- */

  /**
   * Recharge shields at the start of the vehicle's turn.
   * Distributes recharge evenly or to the most depleted zone.
   *
   * @param {Actor} vehicle
   * @returns {Promise<number>} Amount recharged
   */
  static async recharge(vehicle) {
    if (!this.enabled || !vehicle || vehicle.type !== 'vehicle') return 0;

    const state = this.getShieldState(vehicle);
    const rechargeAmount = state.rechargeRate;

    if (rechargeAmount <= 0 || state.total >= state.max) return 0;

    // Distribute recharge to the most depleted zones first
    const maxPerZone = Math.floor(state.max / 4);
    const updates = {};
    let remaining = Math.min(rechargeAmount, state.max - state.total);

    for (const zone of this.ZONES) {
      if (remaining <= 0) break;

      const current = state[zone];
      const canAdd = maxPerZone - current;
      if (canAdd <= 0) continue;

      const add = Math.min(remaining, canAdd);
      updates[`system.enhancedShields.${zone}`] = current + add;
      remaining -= add;
    }

    if (Object.keys(updates).length > 0) {
      // PHASE 2B: Route through ActorEngine
      await ActorEngine.updateActor(vehicle, updates);
    }

    const recharged = rechargeAmount - remaining;
    if (recharged > 0) {
      await SWSEChat.postHTML({
        content: `<div class="swse-shields-msg">
          ${vehicle.name}'s shields recharge ${recharged} points.
        </div>`,
        actor: vehicle
      });
    }

    return recharged;
  }
}
