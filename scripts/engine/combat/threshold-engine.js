/**
 * ThresholdEngine — Centralized authority for Damage Threshold & Massive Damage
 *
 * House Rule Module: Enhanced Massive Damage
 * All logic gated behind enableEnhancedMassiveDamage world setting.
 *
 * Responsibilities:
 *   - Damage Threshold calculations (RAW + optional formula override)
 *   - Threshold exceed behavior
 *   - Massive damage behavior (persistent CT, double threshold, stun threshold)
 *   - CT penalty application from threshold events
 *   - Eliminate instant death logic
 *   - Glancing hit detection
 *   - Last Grasp trigger detection
 *
 * Does NOT:
 *   - Modify subsystem states
 *   - Modify power allocation
 *   - Modify pilot maneuvers
 *   - Modify commander effects
 *
 * Integration order (damage resolution):
 *   1. Roll or compute damage
 *   2. Apply shields
 *   3. Apply Glancing (if applicable)
 *   4. Apply HP damage
 *   5. ThresholdEngine logic (this engine)
 *   6. SWES subsystem logic (external)
 *   7. Check for Last Grasp
 *   8. Apply shutdown if HP <= 0
 */

import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { ModifierEngine } from "/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js";
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";
import { HouseRuleService } from "/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js";
import { getDamageThresholdSizeBonus, resolveActorSizeOrNull } from "/systems/foundryvtt-swse/scripts/engine/combat/combat-stat-rules.js";
import { DROID_SIZE_UNRESOLVED_NOTICE } from "/systems/foundryvtt-swse/scripts/domain/droids/droid-size-presentation.js";
import { ConditionTrackRules } from "/systems/foundryvtt-swse/scripts/engine/combat/ConditionTrackRules.js";
import { ImplantEffectRules } from "/systems/foundryvtt-swse/scripts/engine/implants/ImplantEffectRules.js";
import { wornArmorStunThresholdBonus } from "/systems/foundryvtt-swse/scripts/engine/customization/modification-v2-runtime/modification-effects.js";

/* -------------------------------------------------------------------------- */
/*  COMBAT END HOOKS (Per-encounter feat flags)                              */
/* -------------------------------------------------------------------------- */

// Clear per-encounter feat flags when combat ends
Hooks.on('deleteCombat', async (combat, _options, userId) => {
  // Runs on every client; only the originating user's client clears the flags (and only on actors it may modify).
  if (userId !== undefined && userId !== game.user?.id) return;
  // Clear threshold exceeded flags for Galactic Alliance Military Training feat
  for (const combatant of combat?.combatants || []) {
    const actor = combatant.actor;
    if (actor && actor.isOwner !== false) {
      await ActorEngine.unsetActorFlag(actor, 'foundryvtt-swse', 'damageThresholdExceededThisEncounter', { recalc: false });
    }
  }
});

export class ThresholdEngine {

  /* -------------------------------------------------------------------------- */
  /*  BASE THRESHOLD CALCULATION (PURE)                                         */
  /* -------------------------------------------------------------------------- */

  /**
   * Compute base damage threshold without modifiers.
   * RAW: DT = Fortitude Defense + Size Modifier
   *
   * @param {Actor} actor
   * @returns {number} Base threshold value
   */
  /**
   * Size threshold bonus mapping (RAW)
   * @private
   */
  static #sizeThresholdMap = {
    fine: 0,
    diminutive: 0,
    tiny: 0,
    small: 0,
    medium: 0,
    large: 5,
    huge: 10,
    gargantuan: 20,
    colossal: 50
  };

  static computeBaseThreshold(actor) {
    if (!actor) return 0;

    const system = actor.system;

    // system.derived.damageThreshold is the canonical, feat-rule-aware
    // authority (derived-calculator.js): it already folds in
    // MetaResourceFeatResolver's flat bonus (e.g. Improved Damage
    // Threshold's +5) and "use Will as base" rules, which a raw
    // fort+sizeMod recompute here cannot see. Previously this always
    // recomputed from scratch, silently disagreeing with the
    // sheet-displayed value for any actor with such a feat. See
    // docs/audits/v2-math-integrity-authority-ledger.md's Damage
    // Threshold domain for the live fail-before proof. The raw
    // fort+sizeMod formula remains as a fallback for when derived data
    // isn't yet populated.
    const canonical = Number(system.derived?.damageThreshold);
    if (Number.isFinite(canonical)) return canonical;

    const fort = system.derived?.defenses?.fortitude?.total ?? 10;

    // Map size string to threshold bonus (RAW)
    const sizeMod = getDamageThresholdSizeBonus(actor);

    return fort + sizeMod;
  }

  /**
   * Get full damage threshold with ModifierEngine support.
   * Collects modifiers from "damageThreshold" domain.
   *
   * @param {Actor} actor
   * @param {Object} context - Roll context for modifiers
   * @returns {Promise<Object>} { base, modifierTotal, total, breakdown }
   */
  static async getDamageThreshold(actor, context = {}) {
    const base = this.computeBaseThreshold(actor);

    // A static "defense.damageThreshold"-targeted ModifierEngine modifier is
    // already folded into the canonical system.derived.damageThreshold:
    // DerivedCalculator builds it via modifierMap['defense.damageThreshold'],
    // and modifierMap itself comes from ModifierEngine.aggregateAll(), which
    // internally calls the SAME getAllModifiers() this function used to
    // re-query and re-add on top of `base` -- double-counting it whenever
    // computeBaseThreshold() returned the canonical value (live fail-before
    // proof: a stored 25 that already includes a +5 modifier became 30).
    // See docs/audits/v2-math-integrity-authority-ledger.md's Damage
    // Threshold domain. Only re-collect these modifiers when
    // computeBaseThreshold() had to fall back to the raw fort+size formula
    // (system.derived.damageThreshold not yet populated), where they were
    // never included in `base` to begin with.
    const canonicalDT = Number(actor?.system?.derived?.damageThreshold);
    const usedCanonicalBase = Number.isFinite(canonicalDT);

    let modifiers = [];
    if (!usedCanonicalBase) {
      try {
        const allModifiers = await ModifierEngine.getAllModifiers(actor);
        modifiers = (allModifiers || []).filter(m => {
          if (!m || m.enabled === false) return false;
          const target = String(m.target || '').toLowerCase();
          return target === 'damagethreshold' || target === 'damage.threshold' || target === 'defense.damagethreshold';
        });
      } catch {
        // ModifierEngine unavailable; use base only
      }
    }

    const modifierTotal = modifiers.reduce((sum, m) => sum + Number(m.value || 0), 0);
    // Damage threshold against stun: the Nerve Reinforcement Implant (KotOR p.75) and Mesh Underlay worn armor (KotOR p.76; Modification V2,
    // derived from the verified catalog, never stored) each grant a +5 EQUIPMENT bonus. Bonuses of the same type do not stack: the higher
    // applies (D-017, source-verified), and the breakdown names the one that does not.
    const isStunEvent = String(context?.damageType ?? '').toLowerCase() === 'stun';
    const implantStun = isStunEvent ? Number(ImplantEffectRules.getStunDamageThresholdBonus(actor)) || 0 : 0;
    const armorStun = isStunEvent ? wornArmorStunThresholdBonus(actor) : { value: 0, source: null };
    const stunEquipmentBonus = Math.max(0, implantStun, armorStun.value);
    const implantApplies = implantStun > 0 && implantStun >= armorStun.value;
    const notStacking = ': not applied (equipment bonuses do not stack)';
    const stunBreakdown = [
      ...(implantStun > 0 ? [{ label: `Nerve Reinforcement Implant${implantApplies ? '' : notStacking}`, value: implantApplies ? implantStun : 0 }] : []),
      ...(armorStun.value > 0 ? [{ label: `Mesh Underlay${armorStun.source ? ` (${armorStun.source})` : ''}${implantApplies ? notStacking : ''}`, value: implantApplies ? 0 : armorStun.value }] : []),
    ];

    // Phase 5D-I-C-A: an attack-specific adjustment (Disruptor: "as though its damage threshold were 5 lower") shapes the EFFECTIVE threshold of
    // THIS damage event only; the actor's stored / derived Damage Threshold is never modified.
    const attackAdjustment = Number(context?.thresholdAdjustment);
    const adjustment = Number.isFinite(attackAdjustment) ? attackAdjustment : 0;
    const adjustmentBreakdown = adjustment ? [{ label: 'Attack threshold adjustment', value: adjustment }] : [];

    return {
      base,
      modifierTotal: modifierTotal + stunEquipmentBonus + adjustment,
      total: Math.max(0, base + modifierTotal + stunEquipmentBonus + adjustment),
      // the part of this event's threshold that depends on the damage event (not the attack): evaluateThreshold must add it too
      eventThresholdBonus: stunEquipmentBonus,
      breakdown: [
        ...modifiers.map(m => ({
          label: m.label,
          value: m.value
        })),
        ...stunBreakdown,
        ...adjustmentBreakdown
      ]
    };
  }

  /* -------------------------------------------------------------------------- */
  /*  SETTINGS HELPERS                                                          */
  /* -------------------------------------------------------------------------- */

  static get enabled() {
    return HouseRuleService.isEnabled('enableEnhancedMassiveDamage');
  }

  static _setting(key) {
    try {
      return HouseRuleService.get(key);
    } catch {
      return false;
    }
  }

  /* -------------------------------------------------------------------------- */
  /*  DAMAGE THRESHOLD CALCULATION                                              */
  /* -------------------------------------------------------------------------- */

  /**
   * Calculate Damage Threshold for an actor.
   * RAW: DT = Fortitude Defense (characters) or Fortitude + Size Modifier (vehicles)
   * Optional override: DT = Fortitude + heroicLevel + sizeModifier (or half heroicLevel)
   *
   * @param {Actor} actor
   * @returns {number}
   */
  static calculateDamageThreshold(actor) {
    if (!actor) return 0;

    const system = actor.system;
    const isVehicle = actor.type === 'vehicle';

    // If enhanced massive damage is disabled, use RAW calculation
    if (!this.enabled || !this._setting('modifyDamageThresholdFormula')) {
      return system.derived?.damageThreshold ?? system.damageThreshold ?? 0;
    }

    // Enhanced formula
    const formulaType = this._setting('damageThresholdFormulaType') ?? 'fullLevel';

    if (isVehicle) {
      const fortDefense = system.fortitudeDefense ?? 10;
      const sizeMod = this._getVehicleSizeDTModifier(system.size);
      const vehicleLevel = system.challengeLevel ?? 0;

      if (formulaType === 'halfLevel') {
        return fortDefense + Math.floor(vehicleLevel / 2) + sizeMod;
      }
      return fortDefense + vehicleLevel + sizeMod;
    }

    // Character / Droid / NPC: DerivedCalculator's certified DT (published modifiers, substituted defense, size bonus and, when the optional house rule is
    // enabled, the level modifier added once) is the single authority. ThresholdEngine no longer reconstructs the optional formula itself (F-CMB-003).
    return this.computeBaseThreshold(actor);
  }

  /**
   * Vehicle size-specific DT modifier (same as RAW)
   * @private
   */
  static _getVehicleSizeDTModifier(size) {
    const modifiers = {
      'large': 5,
      'huge': 10,
      'gargantuan': 20,
      'colossal': 50,
      'colossal (frigate)': 100,
      'colossal (cruiser)': 200,
      'colossal (station)': 500
    };
    return modifiers[(size || 'colossal').toLowerCase()] ?? 0;
  }

  /**
   * Character size modifier for enhanced DT formula
   * @private
   */
  static _getCharacterSizeModifier(size) {
    const modifiers = {
      'fine': 0,
      'diminutive': 0,
      'tiny': 0,
      'small': 0,
      'medium': 0,
      'large': 5,
      'huge': 10,
      'gargantuan': 20,
      'colossal': 50
    };
    return modifiers[(size || 'medium').toLowerCase()] ?? 0;
  }

  /* -------------------------------------------------------------------------- */
  /*  THRESHOLD EVALUATION                                                      */
  /* -------------------------------------------------------------------------- */

  /**
   * Evaluate massive damage effects for a single hit.
   * Called AFTER shields and glancing are applied, AFTER HP damage.
   * Returns an array of CT shift effects to apply.
   *
   * @param {object} params
   * @param {Actor} params.target - Target actor
   * @param {number} params.damage - Final damage dealt (after shields, glancing)
   * @param {boolean} [params.isStun=false] - Whether damage is stun
   * @param {boolean} [params.isIon=false] - Whether damage is ion
   * @param {Actor} [params.attacker] - Attacker actor (for logging)
   * @param {number} [params.eventThresholdBonus=0] - Bonus that applies to this damage event (getDamageThreshold().eventThresholdBonus)
   * @returns {ThresholdResult}
   */
  static evaluateThreshold({ target, damage, isStun = false, isIon = false, attacker = null, thresholdAdjustment = 0, eventThresholdBonus = 0 }) {
    if (!target) return ThresholdResult.empty();

    // P5C-RATCHET-AMEND-31 (FC-028/FC-144): the damage threshold includes a size bonus. For a creature with no recorded size the threshold cannot be
    // established, so no threshold check is made and no condition-track shift is applied automatically: the GM adjudicates (sets a size, or applies the
    // published threshold rule at the table). The result is flagged so nothing presents it as a completed mechanical result. Vehicles keep their own path.
    if (target.type !== 'vehicle' && !resolveActorSizeOrNull(target)) {
      ui?.notifications?.warn?.(`${target.name ?? 'Target'}: damage threshold not checked. ${DROID_SIZE_UNRESOLVED_NOTICE}`);
      const unresolved = new ThresholdResult(target, damage, 0);
      unresolved.sizeUnresolved = true;
      return unresolved;
    }

    // Phase 5D-I-C-A: effective threshold of this damage event = stored threshold + the attack's own adjustment + the bonus that applies to
    // this kind of damage (getDamageThreshold's eventThresholdBonus, e.g. the equipment bonus against stun); none of it is persisted
    const adjustment = Number(thresholdAdjustment);
    const eventBonus = Number(eventThresholdBonus);
    const dt = Math.max(0, this.calculateDamageThreshold(target) + (Number.isFinite(adjustment) ? adjustment : 0) + (Number.isFinite(eventBonus) ? eventBonus : 0));
    const result = new ThresholdResult(target, damage, dt);

    // RAW threshold check (always applies)
    if (damage >= dt && dt > 0) {
      result.thresholdExceeded = true;

      // Standard: worsen by 1 CT step
      let ctShift = 1;

      // Ion (Core pp. 159-160, owner-verified): ion damage whose FULL (unhalved) amount reaches the threshold moves a droid,
      // vehicle, electronic device or cybernetic creature two steps. The caller passes isIon only for a target the ion rules
      // apply to; an Ion Shielding style cap is applied afterwards by the damage resolution, so the two do not stack.
      if (isIon) {
        ctShift = Math.max(ctShift, ION_THRESHOLD_CT_STEPS);
        result.ionThreshold = true;
      }

      // Double threshold penalty
      if (this.enabled && this._setting('doubleThresholdPenalty') && damage >= 2 * dt) {
        ctShift = 2;
        result.doubleThreshold = true;
      }

      // Stun threshold variant
      if (this.enabled && this._setting('stunThresholdRule') && isStun) {
        ctShift = 2;
        result.stunThreshold = true;

        // Stun >= 2x DT: immediately unconscious
        if (damage >= 2 * dt) {
          result.stunKnockout = true;
        }
      }

      // Determine persistence with cap support
      const persistentEnabled = this.enabled && this._setting('persistentDTPenalty');
      const persistentCap = Math.max(0, Number(this._setting('persistentDTPenaltyCap') ?? 3));
      const currentPersistent = Math.max(0, Number(target.system?.conditionTrack?.persistentSteps ?? 0));
      const remainingPersistent = Math.max(0, persistentCap - currentPersistent);
      const persistentSteps = persistentEnabled ? Math.min(ctShift, remainingPersistent) : 0;
      const normalSteps = ctShift - persistentSteps;
      if (persistentSteps > 0) result.addCTShift(persistentSteps, true, 'threshold');
      if (normalSteps > 0) result.addCTShift(normalSteps, false, 'threshold');
    }

    // Ion: the DT check uses the original (not halved) damage -- the caller passes that value (thresholdDamageOverride).

    // Eliminate instant death
    if (this.enabled && this._setting('eliminateInstantDeath')) {
      result.preventInstantDeath = true;
    }

    // Log for debugging
    if (this._setting('devMode')) {
      this.logThresholdEvent(attacker, target, damage, result);
    }

    return result;
  }

  /* -------------------------------------------------------------------------- */
  /*  APPLY THRESHOLD RESULT                                                    */
  /* -------------------------------------------------------------------------- */

  /**
   * Apply the threshold result CT shifts to the target actor.
   * CT shifts stack cleanly but do not duplicate.
   *
   * Order:
   *   1. Apply threshold CT shift
   *   2. Apply stun CT shift (if applicable)
   *   3. Apply HP=0 CT shift (handled externally)
   *   4. SWES escalation (handled externally)
   *
   * @param {ThresholdResult} result
   * @returns {Promise<void>}
   */
  static async applyResult(result) {
    if (!result || !result.target || result.ctShifts.length === 0) return;

    const target = result.target;
    const currentCT = target.system.conditionTrack?.current ?? 0;
    const totalShift = result.ctShifts.reduce((sum, shift) => sum + Math.abs(Number(shift?.steps || 0)), 0);
    const persistentShift = result.ctShifts.reduce((sum, shift) => sum + (shift?.persistent ? Math.abs(Number(shift?.steps || 0)) : 0), 0);
    const shouldPersist = persistentShift > 0;

    const conditionStepCap = ConditionTrackRules.getConditionStepCap();
    if (result.stunKnockout) {
      await ActorEngine.setConditionStep(target, conditionStepCap, 'threshold');
      if (shouldPersist) await ActorEngine.setConditionPersistent(target, true, 'threshold');
      await this._postChatMessage(target, result, conditionStepCap);
      return;
    }

    let newCT = currentCT;
    if (totalShift > 0) {
      await ActorEngine.applyConditionShift(target, totalShift, 'threshold');
      newCT = Math.min(currentCT + totalShift, conditionStepCap);
    }
    if (shouldPersist) {
      await ActorEngine.setConditionPersistent(target, true, 'threshold');
      await ActorEngine.incrementPersistentConditionSteps(target, persistentShift, 'threshold');
    }

    await this._postChatMessage(target, result, newCT);
  }

  /* -------------------------------------------------------------------------- */
  /*  GLANCING HIT DETECTION                                                    */
  /* -------------------------------------------------------------------------- */

  /**
   * Check if an attack qualifies as a glancing hit.
   *
   * @param {number} attackTotal - Attack roll total
   * @param {number} defense - Target defense value
   * @returns {boolean}
   */
  static isGlancingHit(attackTotal, defense) {
    if (!this._setting('enableGlancingHit')) return false;
    return attackTotal >= defense && attackTotal <= defense + 1;
  }

  /**
   * Apply glancing hit damage reduction.
   * Damage is halved after shields but before HP application.
   *
   * @param {number} damage
   * @returns {number}
   */
  static applyGlancingReduction(damage) {
    return Math.floor(damage / 2);
  }

  /* -------------------------------------------------------------------------- */
  /*  LAST GRASP DETECTION                                                      */
  /* -------------------------------------------------------------------------- */

  /**
   * Check if Last Grasp should trigger for a vehicle that just hit 0 HP.
   *
   * @param {Actor} vehicle - The vehicle at 0 HP
   * @returns {{ eligible: boolean, pilot: Actor|null }}
   */
  static checkLastGrasp(vehicle) {
    if (!this._setting('enableLastGrasp')) return { eligible: false, pilot: null };
    if (vehicle.type !== 'vehicle') return { eligible: false, pilot: null };

    const pilotData = vehicle.system.crewPositions?.pilot;
    const pilotName = typeof pilotData === 'string' ? pilotData : pilotData?.name;
    if (!pilotName) return { eligible: false, pilot: null };

    const pilot = game.actors?.getName(pilotName);
    if (!pilot) return { eligible: false, pilot: null };

    // Must be a PC
    if (!pilot.hasPlayerOwner) return { eligible: false, pilot: null };

    // Must have Force Points
    const fp = pilot.system.forcePoints?.value ?? 0;
    if (fp < 1) return { eligible: false, pilot: null };

    return { eligible: true, pilot };
  }

  /**
   * Pay one Force Point through V2 (committed, NOT finalized). Returns the receipt, or null when V2 denies (nothing charged).
   * @private
   */
  static async _payForcePoint(actor, abilitySourceRef, options = {}) {
    let receipt;
    try {
      receipt = await ActorEngine.spendForcePoints(actor, 1, {
        useKind: 'ability-option', abilitySourceRef, ...(options.gmAdjudication ? { gmAdjudication: options.gmAdjudication } : {})
      });
    } catch (err) {
      console.warn(`SWSE | ${abilitySourceRef}: Force Point spend denied: ${err?.message ?? err}`);
      return null;
    }
    if (!receipt?.receiptId) return null;
    return receipt; // caller finalizes after the guarded effect exists, or rolls back this exact receipt
  }

  /**
   * The single ship HP source (D4): system.hp.value. Returns null when the record has no numeric HP (for example a legacy
   * hull-only record); callers must refuse rather than treat that as 0.
   * @param {Actor} vehicle
   * @returns {number|null}
   */
  static _shipHpValue(vehicle) {
    const raw = vehicle?.system?.hp?.value;
    if (raw === null || raw === undefined || raw === '') return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }

  /**
   * Execute Last Grasp: deduct Force Point and return action info.
   *
   * @param {Actor} pilot
   * @returns {Promise<boolean>}
   */
  static async executeLastGrasp(pilot, options = {}) {
    if (!pilot) return false;

    // Contract-on is not proof the trigger occurred: bind a trusted event context BEFORE paying. The vehicle must be supplied,
    // be at 0 hull, and have this actor as its crewed pilot (checkLastGrasp re-checks setting, PC, and an available point).
    const vehicle = options.vehicle;
    // AMEND-41 (D4): ship HP has ONE source, system.hp.value. A legacy hull-only record has no ship HP to read: fail closed (refused,
    // nothing charged), never a silent 0 that would read as "at 0 hull".
    const hull = ThresholdEngine._shipHpValue(vehicle);
    if (!vehicle || hull === null || hull > 0) return false;
    const eligible = ThresholdEngine.checkLastGrasp(vehicle);
    if (!eligible.eligible || eligible.pilot?.id !== pilot.id) return false;

    // Decision A: pay through the V2 typed Force Point spend (authorization, round cap, receipt) instead of a direct decrement.
    const receipt = await ThresholdEngine._payForcePoint(pilot, 'threshold:lastGrasp', options);
    if (!receipt) return false;
    // The paid effect is the final action this grants (a chat announcement); finalize once it is posted.
    // Post chat message
    await SWSEChat.postHTML({
      content: `<div class="swse-threshold-msg">
        <strong>Last Grasp!</strong><br>
        ${pilot.name} spends a Force Point to take one final action before the vehicle is disabled.
        <br><em>One Standard Action allowed. Then vehicle enters disabled state.</em>
      </div>`,
      actor: pilot
    }).catch((e) => console.warn('SWSE | Last Grasp chat card failed', e));
    await ActorEngine.finalizeForcePointSpend(pilot, receipt);

    return true;
  }

  /* -------------------------------------------------------------------------- */
  /*  EMERGENCY PATCH                                                           */
  /* -------------------------------------------------------------------------- */

  /**
   * Check if emergency patch is available for a vehicle.
   *
   * @param {Actor} vehicle
   * @returns {boolean}
   */
  static canEmergencyPatch(vehicle) {
    if (!this._setting('enableEmergencyPatch')) return false;
    if (vehicle.type !== 'vehicle') return false;

    // Check if already used this encounter
    const used = vehicle.getFlag('foundryvtt-swse', 'emergencyPatchUsed') ?? false;
    return !used;
  }

  /**
   * Attempt an emergency patch on a vehicle subsystem.
   * Requires: Standard Action, Mechanics DC 20, 1 Force Point from engineer.
   *
   * @param {Actor} vehicle
   * @param {Actor} engineer - The engineer crew member
   * @param {string} subsystem - Subsystem name to repair
   * @param {number} mechanicsCheck - Result of Mechanics check
   * @returns {Promise<{success: boolean, message: string}>}
   */
  static async attemptEmergencyPatch(vehicle, engineer, subsystem, mechanicsCheck, options = {}) {
    if (!this.canEmergencyPatch(vehicle)) {
      return { success: false, message: 'Emergency Patch not available.' };
    }

    // Validate BEFORE payment: a finite Mechanics result, and the engineer is this vehicle's crewed engineer. An absent or
    // non-numeric result must never read as a success (undefined < 20 is false).
    if (!Number.isFinite(Number(mechanicsCheck)) || mechanicsCheck === null || mechanicsCheck === '' || typeof mechanicsCheck === 'boolean') {
      return { success: false, message: 'A valid Mechanics check result is required.' };
    }
    mechanicsCheck = Number(mechanicsCheck);
    const engData = vehicle.system?.crewPositions?.engineer;
    const engName = typeof engData === 'string' ? engData : engData?.name;
    if (!engineer?.id || !engName || engName !== engineer.name) {
      return { success: false, message: `${engineer?.name ?? 'Actor'} is not this vehicle's crewed engineer.` };
    }

    const engineerFP = engineer.system.forcePoints?.value ?? 0;
    if (engineerFP < 1) {
      return { success: false, message: `${engineer.name} has no Force Points remaining.` };
    }

    // Decision A: V2 typed spend under a HOUSE_RULE contract (threshold:* in ability-option-contracts.js; authorized while the GM-enabled
    // setting is on, V2 cap still applies). Optional house rule, not RAW. Provisional policy awaiting owner confirmation (FP-RD-015): a failed Mechanics check
    // still consumes the Force Point.
    const receipt = await ThresholdEngine._payForcePoint(engineer, 'threshold:emergencyPatch', options);
    if (!receipt) return { success: false, message: `${engineer.name} cannot spend a Force Point for Emergency Patch.` };

    // Mark used for this encounter. If the write rejects, re-read the document: when the mark did not land the attempt never
    // began, so exactly this receipt is returned; when it did land the attempt stands and the point is finalized (no double charge).
    let marked = false;
    try {
      await ActorEngine.updateActorFlags(vehicle, 'foundryvtt-swse', 'emergencyPatchUsed', true, { recalc: false });
      marked = true;
    } catch (err) {
      marked = vehicle.getFlag?.('foundryvtt-swse', 'emergencyPatchUsed') === true;
      if (!marked) {
        await ActorEngine.rollbackForcePointSpend(engineer, receipt).catch((e) => console.error('SWSE | Emergency Patch rollback failed', e));
        return { success: false, message: `Emergency Patch could not begin (${err?.message ?? err}); no Force Point was spent.` };
      }
    }
    await ActorEngine.finalizeForcePointSpend(engineer, receipt);

    const dc = 20;
    if (mechanicsCheck < dc) {
      const msg = `Emergency Patch failed! ${engineer.name} rolled ${mechanicsCheck} vs DC ${dc}. Force Point spent.`;
      await SWSEChat.postHTML({
        content: `<div class="swse-threshold-msg"><strong>Emergency Patch Failed</strong><br>${msg}</div>`,
        actor: engineer
      });
      return { success: false, message: msg };
    }

    // Success — caller handles the actual subsystem tier change
    const msg = `Emergency Patch succeeded! ${engineer.name} rolled ${mechanicsCheck} vs DC ${dc}. ${subsystem} downgraded by one damage tier.`;
    await SWSEChat.postHTML({
      content: `<div class="swse-threshold-msg"><strong>Emergency Patch Succeeded!</strong><br>${msg}</div>`,
      actor: engineer
    });

    return { success: true, message: msg };
  }

  /* -------------------------------------------------------------------------- */
  /*  SUBSYSTEM REPAIR COST                                                     */
  /* -------------------------------------------------------------------------- */

  /**
   * Calculate repair cost for a subsystem tier.
   *
   * @param {Actor} vehicle
   * @param {number} [tiers=1] - Number of tiers to repair
   * @returns {number} Credit cost
   */
  static calculateRepairCost(vehicle, tiers = 1) {
    if (!this._setting('enableSubsystemRepairCost')) return 0;
    if (vehicle.type !== 'vehicle') return 0;

    const baseCost = vehicle.system.cost?.new ?? 0;
    return Math.floor(baseCost * 0.15) * tiers;
  }

  /* -------------------------------------------------------------------------- */
  /*  ELIMINATE INSTANT DEATH                                                   */
  /* -------------------------------------------------------------------------- */

  /**
   * Apply instant death prevention.
   * Instead of death, target drops to 0 HP and moves to bottom of CT.
   *
   * @param {Actor} target
   * @returns {Promise<{applied:boolean, reason?:string}>}
   */
  static async applyDeathPrevention(target) {
    if (!this.enabled || !this._setting('eliminateInstantDeath')) return { applied: false, reason: 'DISABLED' };

    const isVehicle = target.type === 'vehicle';
    // AMEND-41 (D4): both actor kinds write system.hp.value. A vehicle without numeric system.hp (legacy hull-only) is refused and
    // nothing is written; the GM adjudicates.
    if (isVehicle && ThresholdEngine._shipHpValue(target) === null) {
      console.warn(`SWSE | Death prevention refused for ${target?.name ?? 'vehicle'}: no system.hp (legacy hull-only record); nothing written.`);
      globalThis.ui?.notifications?.warn?.(`${target?.name ?? 'Vehicle'} has no ship HP (system.hp); death prevention was not applied. GM adjudication required.`);
      return { applied: false, reason: 'NO_SHIP_HP' };
    }
    const hpField = 'system.hp.value';

    // PHASE 2B: Route through ActorEngine
    await ActorEngine.updateActor(target, {
      [hpField]: 0,
      'system.conditionTrack.current': 5
    });

    await SWSEChat.postHTML({
      content: `<div class="swse-threshold-msg">
        <strong>Death Prevented!</strong><br>
        ${target.name} drops to 0 HP and becomes helpless instead of dying.
        <br><em>Stabilization rules apply.</em>
      </div>`,
      actor: target
    });
    return { applied: true };
  }

  /* -------------------------------------------------------------------------- */
  /*  CHAT MESSAGES                                                             */
  /* -------------------------------------------------------------------------- */

  /** @private */
  static async _postChatMessage(target, result, newCT) {
    const parts = [];

    if (result.thresholdExceeded) {
      parts.push(`Damage (${result.damage}) exceeded Damage Threshold (${result.dt}).`);
    }
    if (result.doubleThreshold) {
      parts.push('Double Threshold! -2 CT steps applied.');
    }
    if (result.stunThreshold) {
      parts.push('Stun Threshold! -2 CT steps from stun damage.');
    }
    if (result.stunKnockout) {
      parts.push('Stun Knockout! Target falls unconscious.');
    }

    const persistentNote = result.ctShifts.some(s => s.persistent)
      ? ' (Persistent — requires medical/engineering treatment to remove)'
      : '';

    const labels = ['Normal', '-1', '-2', '-5', '-10', 'Helpless'];
    parts.push(`Condition Track: ${labels[newCT] ?? 'Unknown'}${persistentNote}`);

    await SWSEChat.postHTML({
      content: `<div class="swse-threshold-msg">
        <strong>Massive Damage — ${target.name}</strong><br>
        ${parts.join('<br>')}
      </div>`,
      actor: target
    });
  }

  /* -------------------------------------------------------------------------- */
  /*  DEBUG LOGGING                                                             */
  /* -------------------------------------------------------------------------- */

  /**
   * Log threshold event for debugging.
   * Only active when devMode is enabled.
   */
  static logThresholdEvent(attacker, target, damage, result) {
    const devMode = game.settings?.get('foundryvtt-swse', 'devMode') ?? false;
    if (!devMode) return;

    SWSELogger.info('ThresholdEngine Event', {
      attacker: attacker?.name ?? 'Unknown',
      target: target?.name ?? 'Unknown',
      damage,
      dt: result.dt,
      thresholdExceeded: result.thresholdExceeded,
      doubleThreshold: result.doubleThreshold,
      stunThreshold: result.stunThreshold,
      stunKnockout: result.stunKnockout,
      preventInstantDeath: result.preventInstantDeath,
      ctShifts: result.ctShifts
    });
  }

  /* -------------------------------------------------------------------------- */
  /*  COMBAT RESET                                                              */
  /* -------------------------------------------------------------------------- */

  /**
   * Reset encounter-specific flags (emergency patch usage).
   * Should be called when combat ends.
   *
   * @param {Combat} combat
   */
  static async onCombatEnd(combat) {
    if (!combat) return;

    for (const combatant of combat.combatants) {
      const actor = combatant.actor;
      if (!actor || actor.type !== 'vehicle') continue;

      try {
        await ActorEngine.unsetActorFlag(actor, 'foundryvtt-swse', 'emergencyPatchUsed', { recalc: false });
      } catch {
        // Flag might not exist; ignore
      }
    }
  }
}

/* -------------------------------------------------------------------------- */
/*  THRESHOLD RESULT DATA CLASS                                               */
/* -------------------------------------------------------------------------- */

/** Condition-track steps an ion hit that reaches the damage threshold costs a susceptible target (Core pp. 159-160). */
export const ION_THRESHOLD_CT_STEPS = 2;

export class ThresholdResult {
  /**
   * @param {Actor} target
   * @param {number} damage
   * @param {number} dt
   */
  constructor(target, damage, dt) {
    this.target = target;
    this.damage = damage;
    this.dt = dt;
    this.thresholdExceeded = false;
    this.doubleThreshold = false;
    this.stunThreshold = false;
    this.stunKnockout = false;
    this.preventInstantDeath = false;
    /** @type {Array<{steps: number, persistent: boolean, source: string}>} */
    this.ctShifts = [];
  }

  addCTShift(steps, persistent, source) {
    this.ctShifts.push({ steps, persistent, source });
  }

  get totalCTShift() {
    return this.ctShifts.reduce((sum, s) => sum + s.steps, 0);
  }

  static empty() {
    return new ThresholdResult(null, 0, 0);
  }
}
