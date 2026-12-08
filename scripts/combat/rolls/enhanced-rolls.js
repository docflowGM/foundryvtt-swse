import { AUTOFIRE_ATTACK_PENALTY } from "/systems/foundryvtt-swse/scripts/engine/combat/autofire-rules.js";
import { isVehicleManagedWeaponItem } from "/systems/foundryvtt-swse/scripts/domain/vehicles/vehicle-weapon-damage.js";
import { swseLogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { SchemaAdapters } from "/systems/foundryvtt-swse/scripts/utils/schema-adapters.js";
import { RollEngine } from "/systems/foundryvtt-swse/scripts/engine/roll-engine.js";
import { rollDamage } from "/systems/foundryvtt-swse/scripts/combat/rolls/damage.js";
import { checkAttackSourceReadiness, refuseUnreadyAttack, revalidateAttackSource } from "/systems/foundryvtt-swse/scripts/combat/rolls/attack-readiness-gate.js";
import { createForcePointTransaction } from "/systems/foundryvtt-swse/scripts/combat/rolls/force-point-transaction.js";
import { rollAttack as canonicalRollAttack } from "/systems/foundryvtt-swse/scripts/combat/rolls/attacks.js";
import { resolveAutofireArea } from "/systems/foundryvtt-swse/scripts/items/weapon-runtime/area-shape.js";
import { askSpecialQuestion } from "/systems/foundryvtt-swse/scripts/items/weapon-runtime/special-mechanics.js";
import { computeFinalAttackComposition, resolveCanonicalAttackStage } from "/systems/foundryvtt-swse/scripts/combat/rolls/attacks.js";
import { resolveAttackWeaponRuntime, resolveAttackShapeFor, weaponFormRecord, attackSelectionOf, buildAttackForms } from "/systems/foundryvtt-swse/scripts/items/weapon-runtime/index.js";
import { WeaponRuntimeError, reportWeaponRuntimeError } from "/systems/foundryvtt-swse/scripts/items/weapon-runtime/errors.js";
import { FireStateStore } from "/systems/foundryvtt-swse/scripts/engine/combat/fire-state-store.js";
import { summarizeCombatWorkflowContext } from "/systems/foundryvtt-swse/scripts/engine/combat/workflow/combat-context-serializer.js";
import { ActionEngine } from "/systems/foundryvtt-swse/scripts/engine/combat/action/action-engine.js";
import { ActionEconomyPersistence } from "/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-persistence.js";
import { computeAttackBonus, computeDamageBonus, getCoverBonus, getConcealmentMissChance, getEffectiveCritRange, getCriticalMultiplier } from "/systems/foundryvtt-swse/scripts/combat/utils/combat-utils.js";
import { getHalfCharacterLevel } from "/systems/foundryvtt-swse/scripts/actors/derived/level-split.js";
import { ForcePointsService } from "/systems/foundryvtt-swse/scripts/engine/force/force-points-service.js";
import { AmmoSystem } from "/systems/foundryvtt-swse/scripts/engine/inventory/ammo-system.js";
import { ResolutionContext } from "/systems/foundryvtt-swse/scripts/engine/resolution/resolution-context.js";
import { RULES } from "/systems/foundryvtt-swse/scripts/engine/execution/rules/rule-enum.js";
import {
  ROLL_HOOKS,
  callPreRollHook,
  callPostRollHook,
  RollHistory,
  showRollModifiersDialog,
  rollConcealmentCheck
} from "/systems/foundryvtt-swse/scripts/rolls/roll-config.js";
import {
  getReadiedWeaponSelection,
  calculateFullAttackConfig,
  showFullAttackDialog,
  generateFullAttackCard
} from "/systems/foundryvtt-swse/scripts/combat/multi-attack.js";
import { RollCore } from "/systems/foundryvtt-swse/scripts/engine/roll/roll-core.js";
import { registerCommandRoller } from "/systems/foundryvtt-swse/scripts/commands/register-commands.js";
import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";
import { MetaResourceFeatResolver } from "/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js";
import { ReactionEngine } from "/systems/foundryvtt-swse/scripts/engine/combat/reactions/reaction-engine.js";
import { rollSkillCheck as canonicalRollSkillCheck } from "/systems/foundryvtt-swse/scripts/rolls/skills.js";
// Phase 2 rolling-system alignment: SWSE does not use a critical-confirmation
// roll. AttackOutcomeResolver (Phase 1) is the single authority for natural-1/
// natural-20/critical-threat interpretation; it replaces the old confirmation-
// roll helpers formerly used by this file's rollAutofire()/rollFullAttack()
// (see docs/audits/rolling-system-alignment-phase-2.md).
import { AttackOutcomeResolver } from "/systems/foundryvtt-swse/scripts/engine/combat/attack-outcome-resolver.js";



function getWeaponDamageFormula(weapon) {
  // Installed vehicle weapons never take damage from the editable Item field (certified installation only).
  if (isVehicleManagedWeaponItem(weapon)) return '';
  const system = weapon?.system ?? {};
  const candidates = [
    system.damage,
    system.damageFormula,
    system.damageRoll,
    system.formula,
    system.weapon?.damage,
    system.attack?.damage,
    system.rolls?.damage
  ];
  for (let candidate of candidates) {
    if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
      candidate = candidate.formula ?? candidate.value ?? candidate.base ?? candidate.dice ?? candidate.roll ?? candidate.primary;
    }
    if (candidate !== undefined && candidate !== null && String(candidate).trim()) {
      return String(candidate).trim();
    }
  }
  return '';
}

function getWeaponDamageType(weapon) {
  const value = weapon?.system?.damageType ?? weapon?.system?.damage?.type ?? weapon?.system?.damageTypes ?? '';
  if (Array.isArray(value)) return value.filter(Boolean).join(', ');
  return String(value ?? '').trim();
}

function hasFightingDefensivelyEffect(actor) {
  return Array.from(actor?.effects ?? []).some(effect => effect?.flags?.['foundryvtt-swse']?.combatAction === 'fighting-defensively');
}

function getFightingDefensivelyAttackPenalty(actor, options = {}) {
  const active = options?.fightingDefensively === true || hasFightingDefensivelyEffect(actor);
  if (!active) return 0;
  const preparedPenalty = Number(actor?.system?.attackPenalty ?? 0) || 0;
  return preparedPenalty <= -5 ? 0 : -5;
}

function normalizeDefenseKey(value = 'reflex') {
  const key = String(value || 'reflex').toLowerCase();
  if (key === 'fort' || key === 'fortitude') return 'fortitude';
  if (key === 'will') return 'will';
  if (key === 'dc') return 'dc';
  return 'reflex';
}

function getDefenseValue(actor, defenseType = 'reflex') {
  if (!actor) return null;
  const key = normalizeDefenseKey(defenseType);
  if (key === 'dc') return null;
  const value = actor.system?.defenses?.[key]?.total
    ?? actor.system?.derived?.defenses?.[key]?.total
    ?? actor.system?.defenses?.[key]?.value
    ?? null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function resolveTargetContext(options = {}, fallbackTarget = null, coverBonus = 0) {
  const ctx = options.targetContext ?? null;
  const mode = String(ctx?.mode || '').toLowerCase();
  if (mode === 'manual') {
    const value = Number(ctx?.defenseValue);
    return {
      target: null,
      targetName: ctx?.label || 'Manual Target',
      defenseType: normalizeDefenseKey(ctx?.defenseType || 'reflex'),
      defenseValue: Number.isFinite(value) ? value + Number(coverBonus || 0) : null,
      mode: 'manual'
    };
  }
  if (mode === 'none') {
    return { target: null, targetName: 'GM adjudication', defenseType: normalizeDefenseKey(ctx?.defenseType || 'reflex'), defenseValue: null, mode: 'none' };
  }
  const target = fallbackTarget;
  const defenseType = normalizeDefenseKey(ctx?.defenseType || 'reflex');
  const base = getDefenseValue(target, defenseType);
  return {
    target,
    targetName: target?.name ?? '',
    defenseType,
    defenseValue: base != null ? base + Number(coverBonus || 0) : null,
    mode: target ? 'token' : 'none'
  };
}


/**
 * SWSERoll — Unified SWSE Rolling Engine for v13+
 *
 * Features:
 * - Modular FP middleware with pre-roll hooks
 * - Centralized attack math (Attack System C)
 * - Hybrid skill breakdown (Skill Mode 3)
 * - FP timing = BEFORE roll
 * - Full Condition Track penalties & Active Effect handling
 * - Clean, modern chat cards
 * - Roll history/audit logging
 * - Critical hit handling (nat 20 auto-crit, expanded ranges need confirmation)
 * - Cover/concealment integration
 * - Advantage/disadvantage support
 * - Pre/post roll hooks for all roll types
 * - Auto-compare attack vs target defense
 *
 * @class
 * @example
 * // Roll an attack
 * const result = await SWSERoll.rollAttack(actor, weapon);
 *
 * // Roll with dialog for modifiers
 * const result = await SWSERoll.rollAttack(actor, weapon, { showDialog: true });
 *
 * // Roll a skill check
 * const result = await SWSERoll.rollSkill(actor, 'acrobatics');
 *
 * // Roll bulk attacks against multiple targets
 * const results = await SWSERoll.rollBulkAttack(actor, weapon, targets);
 */
/**
 * Phase 5D-F: resolve the canonical selected form an Autofire / Burst Fire attack is made with. Autofire consumes the same
 * authority as every other attack (profile, branch, range, ammunition, damage, special mechanics) -- it never reconstructs the
 * attack from the Item's default profile. When no explicit selection is carried and the default form cannot autofire, the
 * weapon's unique autofire-capable form (structured rateOfFire / mode) is the selection; none -> refused.
 *   legacy/custom weapon -> { source:'legacy' } (existing property-based capability check stays)
 *   unresolvable / not autofire-capable canonical form -> { error } (refused before anything is spent)
 */
export function resolveAutofireForm(weapon, options = {}) {
  const sel = { ...attackSelectionOf(options.weaponForm ?? options), ...(options.answers ? { answers: options.answers } : {}) };
  try {
    let runtime = resolveAttackWeaponRuntime(weapon, sel);
    if (runtime.source !== 'canonical') return { source: 'legacy' };
    let shape = resolveAttackShapeFor(runtime, sel);
    if (!shape.fireModes.autofire) {
      const explicit = !!(sel.profileId || sel.modeId);
      const candidates = explicit ? [] : buildAttackForms(weapon, {}).forms.filter((f) => {
        try { return resolveAttackShapeFor(resolveAttackWeaponRuntime(weapon, { ...sel, profileId: f.profileId, configurationId: f.configurationId ?? sel.configurationId, modeId: f.modeId ?? undefined }), sel).fireModes.autofire; } catch (err) { if (err instanceof WeaponRuntimeError) return false; throw err; }
      });
      if (candidates.length < 1) return { error: new WeaponRuntimeError('attack-shape-illegal', `${runtime.identityKey}/${runtime.profile.id} cannot autofire`, { identityKey: runtime.identityKey, profileId: runtime.profile.id, reason: 'form-cannot-autofire' }) };
      const pick = candidates[0];
      Object.assign(sel, { profileId: pick.profileId, ...(pick.configurationId ? { configurationId: pick.configurationId } : {}), ...(pick.modeId ? { modeId: pick.modeId } : {}) });
      runtime = resolveAttackWeaponRuntime(weapon, sel);
      shape = resolveAttackShapeFor(runtime, sel);
    }
    return { source: 'canonical', runtime, shape, selection: sel, form: weaponFormRecord(runtime, runtime.resolved.selection.damageMode) };
  } catch (err) {
    if (!(err instanceof WeaponRuntimeError)) throw err;
    return { error: err };
  }
}

export class SWSERoll {

  /* ========================================================================== */
  /* UTILITY METHODS                                                            */
  /* ========================================================================== */

  /**
   * Get the currently selected actor from canvas
   * @returns {Actor|null} The selected actor or null
   */
  static getSelectedActor() {
    return canvas.tokens.controlled[0]?.actor ?? null;
  }

  /**
   * Get the current target from user's targets
   * @returns {Actor|null} The target actor or null
   */
  static getTargetActor() {
    const target = game.user.targets.first();
    return target?.actor ?? null;
  }

  /**
   * Safely evaluate a roll with proper error handling
   * @param {string} formula - The roll formula
   * @param {Object} [data={}] - Data for formula substitution
   * @returns {Promise<Roll|null>} The evaluated roll or null on error
   * @private
   */
  static async _safeRoll(formula, data = {}) {
    try {
      const roll = await RollEngine.safeRoll(formula, data);
      if (!roll) {
        ui.notifications.error('Roll failed. Check console for details.');
      }
      return roll;
    } catch (err) {
      swseLogger.error('Roll failed:', formula, err);
      ui.notifications.error('Roll failed. Check console for details.');
      return null;
    }
  }

  /**
   * Resolve Force Point usage BEFORE the roll.
   * Uses Force Point Middleware (FP-O3).
   * @param {Actor} actor - The actor spending the Force Point
   * @param {string} [reason=""] - The reason for spending (for display)
   * @returns {Promise<number>} bonus from FP (0 if not spent)
   */
  static async promptForcePointUse(actor, reason = '') {
    const tx = await this.beginForcePointUse(actor, reason);
    if (!tx) {return 0;}
    if (!(await tx.commit())) {return 0;}   // the Force Point could not be spent; the player has been told
    await tx.announce();   // never throws; the point is spent and the bonus applies even if the card or a hook failed (the player is warned)
    return tx.result;
  }

  /**
   * E4-C1 WP5-C3: the Force Point as a TRANSACTION. `beginForcePointUse` asks, runs the PRE_FORCE_POINT middleware and rolls the bonus, but spends
   * nothing and posts nothing. A caller whose use depends on a later decision (an attack that may still be refused) commits at its own point of
   * commitment, after its last readiness check; a refusal before that costs no Force Point and leaves no "Force Point Used" message.
   *   commit()    spends one Force Point through ActorEngine (the one authority). Resolves true, or false when it could not be spent.
   *   rollback()  gives back exactly what this spend took (relative, by entry id) through ActorEngine, preserving any concurrent change; only after a commit.
   *   announce()  posts the chat message and the POST_FORCE_POINT hook; only after a commit, and only once the use is final.
   * @returns {Promise<null|{result:number, formula:string, committed:boolean, commit:Function, rollback:Function, announce:Function}>} null when declined / not rolled
   */
  static async beginForcePointUse(actor, reason = '') {
    const fp = actor.system.forcePoints;
    if (!fp || fp.value <= 0) {return null;}

    // Get canonical dice from ForcePointsService
    const { diceCount: numDice, dieSize: die } = await ForcePointsService.getScalingDice(actor);
    const formulaDisplay = await ForcePointsService.getFormulaDisplay(actor);

    const confirmed = await new Promise(resolve => {
      new SWSEDialogV2({
        title: 'Spend a Force Point?',
        content: `
          <p>Spend a Force Point to boost your ${reason}?</p>
          <p>FP: ${fp.value}/${fp.max}</p>
          <p>Die: <strong>${formulaDisplay}</strong></p>
        `,
        buttons: {
          yes: { label: 'Use Force Point', callback: () => resolve(true) },
          no:  { label: 'No', callback: () => resolve(false) }
        },
        default: 'no'
      }).render(true);
    });

    if (!confirmed) {return null;}

    // Build FP context (middleware pattern)
    const fpContext = {
      numDice: numDice,
      die: die,
      keep: 'highest', // RAW
      flatBonus: 0,
      multiplier: 1,
      reason
    };

    // Allow talents, feats, and AE middleware to modify FP roll
    Hooks.callAll(ROLL_HOOKS.PRE_FORCE_POINT, actor, fpContext);

    // Perform the roll
    const formula = `${fpContext.numDice}${fpContext.die}`;
    const roll = await this._safeRoll(formula);

    if (!roll) {return null;}

    const diceResults = roll.dice[0].results.map(r => r.result);
    let result = 0;

    switch (fpContext.keep) {
      case 'lowest':
        result = Math.min(...diceResults);
        break;
      case 'sum':
        result = diceResults.reduce((a, b) => a + b, 0);
        break;
      case 'all':
        result = diceResults; // Developer mode
        break;
      case 'highest':
      default:
        result = Math.max(...diceResults);
        break;
    }

    result = result * fpContext.multiplier + fpContext.flatBonus;

    return createForcePointTransaction({ actor, result, formula, reason, roll });   // WP5-C3: spends nothing until commit()
  }


  /* ========================================================================== */
  /* ATTACK ROLLS                                                               */
  /* ========================================================================== */

  /**
   * Roll an attack with full SWSE mechanics
   *
   * Features:
   * - Pre/post roll hooks
   * - Force Point support
   * - Critical hit detection (nat 20 auto-crit, expanded ranges need confirmation)
   * - Cover/concealment integration
   * - Auto-compare vs target defense
   * - Roll history logging
   *
   * @param {Actor} actor - The attacking actor
   * @param {Item} weapon - The weapon being used
   * @param {Object} [options={}] - Attack options
   * @param {boolean} [options.showDialog=false] - Show roll modifiers dialog
   * @param {boolean} [options.skipFP=false] - Skip Force Point prompt
   * @param {Actor} [options.target] - Specific target actor
   * @param {string} [options.cover='none'] - Target's cover level
   * @param {string} [options.concealment='none'] - Target's concealment level
   * @param {number} [options.customModifier=0] - Additional modifier
   * @returns {Promise<Object|null>} Attack result object or null
   */
  static async rollAttack(actor, weapon, options = {}) {
    if (!actor || !weapon) {
      ui.notifications.error('Attack failed: missing actor or weapon.');
      return null;
    }
    { const gate = checkAttackSourceReadiness(actor, weapon, options); if (!gate.ok) return refuseUnreadyAttack(weapon, gate); }   // before any dialog, cost or roll

    try {
      let modifiers = {
        cover: options.cover || 'none',
        concealment: options.concealment || 'none',
        customModifier: Number(options.customModifier || 0) || 0,
        situationalBonus: Number(options.situationalBonus || 0) || 0,
        useForcePoint: options.useForcePoint || false
      };

      if (options.showDialog) {
        const dialogResult = await showRollModifiersDialog({
          title: `${weapon.name} Attack`,
          rollType: 'attack',
          actor,
          weapon,
          sourceElement: options?.sourceElement ?? null,
          sheet: options?.sheet ?? null
        });

        if (!dialogResult) return null;
        modifiers = { ...modifiers, ...dialogResult };
      }

      const context = {
        actor,
        weapon,
        target: options.target || this.getTargetActor(),
        modifiers,
        attackBonus: 0,
        formula: '',
        fpBonus: 0
      };

      if (!callPreRollHook(ROLL_HOOKS.PRE_ATTACK, context)) {
        return { cancelled: true };
      }

      // WP5-C2 R4: the dialog and hook awaited; re-check before anything is spent
      if (!revalidateAttackSource(actor, weapon, options, 'the attack dialog')) return null;
      // WP5-C3: the Force Point is rolled here, spent by the attack at its commitment point
      const fpTx = (options.skipFP || !modifiers.useForcePoint) ? null : await this.beginForcePointUse(actor, 'attack roll');
      const fpBonus = fpTx?.result ?? 0;
      context.fpBonus = fpBonus;

      const attackResult = await canonicalRollAttack(actor, weapon, {
        ...options,
        ...modifiers,
        target: context.target,
        forcePointBonus: fpBonus,
        fpBonus,
        forcePointTransaction: fpTx,
        sourceElement: options?.sourceElement ?? null,
        companionSource: options?.companionSource ?? null,
        sheet: options?.sheet ?? null,
        showRollCompanion: options?.showRollCompanion !== false
      });

      if (!attackResult) return null;
      if (fpTx?.committed) await fpTx.announce();   // the attack was rolled with the Force Point; only now is the use final

      const rolled = attackResult.roll ?? attackResult;
      const attackContext = attackResult.swseAttackContext ?? rolled.swseAttackContext ?? attackResult ?? {};
      const d20 = attackResult.d20 ?? rolled?.dice?.[0]?.results?.[0]?.result ?? null;
      const result = {
        roll: rolled,
        d20,
        total: attackResult.total ?? rolled.total,
        attackBonus: attackContext.attackBonus ?? attackResult.atkBonus ?? null,
        fpBonus,
        isCritThreat: attackContext.isCritical === true || attackResult.isCritical === true,
        isNat20: Number(d20 ?? 0) === 20,
        critConfirmed: attackContext.isCritical === true || attackResult.isCritical === true,
        critMultiplier: attackContext.critMultiplier ?? attackResult.critMultiplier ?? Math.max(Number(weapon.system?.critMultiplier ?? weapon.system?.criticalMultiplier ?? 2) || 2, 2),
        targetReflex: attackContext.targetDefenseValue ?? attackResult.targetReflex ?? null,
        isHit: attackContext.isHit ?? attackResult.isHit ?? null,
        coverBonus: attackContext.defenseAdjustment ?? 0,
        workflowContext: attackResult.workflowContext ?? null,
        actionId: attackResult.actionId ?? options.actionId ?? null,
        actionData: attackResult.actionData ?? options.actionData ?? null,
        canonicalResult: attackResult,
        modifiers,
        canonical: true
      };

      RollHistory.record({
        roll: rolled,
        actor,
        type: 'attack',
        result: { isHit: result.isHit, isCrit: result.critConfirmed, targetReflex: result.targetReflex },
        context
      });

      callPostRollHook(ROLL_HOOKS.POST_ATTACK, { ...context, result });
      return result;

    } catch (err) {
      swseLogger.error('Attack roll failed:', err);
      ui.notifications.error('Attack roll failed. Check console for details.');
      return null;
    }
  }

  /**
   * Roll attacks against multiple targets (for autofire, grenades, etc.)
   * @param {Actor} actor - The attacking actor
   * @param {Item} weapon - The weapon being used
   * @param {Array<Actor>} targets - Array of target actors
   * @param {Object} [options={}] - Attack options (passed to each rollAttack)
   * @returns {Promise<Array<Object>>} Array of attack results
   */
  static async rollBulkAttack(actor, weapon, targets, options = {}) {
    if (!actor || !weapon) {
      ui.notifications.error('Bulk attack failed: missing actor or weapon.');
      return [];
    }

    if (!targets || targets.length === 0) {
      ui.notifications.warn('No targets selected for bulk attack.');
      return [];
    }

    const results = [];

    // Show summary header
    await SWSEChat.postHTML({ actor, content: `
        <div class="swse-bulk-attack-header">
          <h3><i class="fa-solid fa-crosshairs"></i> ${weapon.name} — Attacking ${targets.length} target${targets.length > 1 ? 's' : ''}</h3>
        </div>
      ` });

    for (const target of targets) {
      const result = await this.rollAttack(actor, weapon, {
        ...options,
        target,
        skipFP: results.length > 0 // Only prompt FP on first attack
      });
      results.push(result);
    }

    return results;
  }

  /**
   * Roll an Autofire attack against a 2×2 area
   *
   * Autofire mechanics:
   * - Targets a 2×2 square area
   * - Single attack roll at -5 penalty (-2 if braced)
   * - Hits deal full damage, misses deal half damage
   * - Consumes 10 shots/slugs
   * - Evasion talent: half damage becomes no damage on miss
   * - Improved Evasion: half damage on hit instead
   *
   * Burst Fire mechanics:
   * - Targets single target instead of area
   * - Single attack roll at -5 penalty
   * - Adds 2 extra dice of the weapon's damage type
   * - Consumes only 5 shots/slugs
   * - Not an area attack, so Evasion doesn't reduce damage
   *
   * @param {Actor} actor - The attacking actor
   * @param {Item} weapon - The weapon being used (must have autofire property)
   * @param {Object} [options={}] - Autofire options
   * @param {Array<Actor>} [options.targets] - Target actors in the area (or single target for Burst Fire)
   * @param {boolean} [options.braced=false] - Whether weapon is braced (-2 instead of -5)
   * @param {boolean} [options.burstFire=false] - Use Burst Fire feat (single target, +2 dice damage, 5 ammo)
   * @param {boolean} [options.showDialog=false] - Show roll modifiers dialog
   * @returns {Promise<Object|null>} Autofire result with area effects
   */
  static async rollAutofire(actor, weapon, options = {}) {
    if (!actor || !weapon) {
      ui.notifications.error('Autofire failed: missing actor or weapon.');
      return null;
    }
    { const gate = checkAttackSourceReadiness(actor, weapon, options); if (!gate.ok) return refuseUnreadyAttack(weapon, gate); }   // before any dialog, cost or roll

    try {
      // Check if weapon has autofire capability. Canonical weapons: the selected form's structured fire modes; legacy: Item properties.
      const canon = resolveAutofireForm(weapon, options);
      if (canon.error) {
        reportWeaponRuntimeError(canon.error, { notify: false });
        ui.notifications.warn(`${weapon.name} cannot autofire: ${canon.error.message}`);
        return null;
      }
      const isCanonical = canon.source === 'canonical';
      const hasAutofire = isCanonical || weapon.system?.properties?.includes('autofire') ||
                          weapon.system?.strippedFeatures?.autofire === true;
      if (!hasAutofire) {
        ui.notifications.warn(`${weapon.name} does not have autofire capability.`);
        return null;
      }

      // Get ammunition info. Ammo is enforced only when the Track Blaster
      // Charges house rule is enabled and the weapon has an ammo pool.
      const ammo = weapon.system?.ammunition;
      // Phase 5D-F: canonical autofire units come from the selected form (Burst Fire's five shots are the feat's own cost)
      const ammoRequired = options.burstFire ? 5 : (isCanonical && Number.isFinite(canon.shape.autofireUnits) ? canon.shape.autofireUnits : 10);
      const currentAmmo = ammo?.current ?? 0;
      const enforceAmmo = AmmoSystem.isTrackingEnabled() && AmmoSystem.weaponUsesAmmunition(weapon);

      if (enforceAmmo && currentAmmo < ammoRequired) {
        ui.notifications.error(
          `${weapon.name} requires ${ammoRequired} shots but only has ${currentAmmo}.`
        );
        return null;
      }

      // Get modifiers from dialog if requested
      let modifiers = {
        customModifier: options.customModifier || 0,
        situationalBonus: 0,
        useForcePoint: false
      };

      if (options.showDialog) {
        const dialogResult = await showRollModifiersDialog({
          title: `${weapon.name} ${options.burstFire ? 'Burst Fire' : 'Autofire'}`,
          rollType: 'attack',
          actor,
          weapon
        });

        if (!dialogResult) {return null;}
        modifiers = { ...modifiers, ...dialogResult };
      }

      // Create roll context for hooks
      const context = {
        actor,
        weapon,
        targets: options.targets || [],
        attackBonus: 0,
        formula: '',
        fpBonus: 0,
        isAutofire: true,
        isBurstFire: options.burstFire || false,
        isBraced: options.braced || false,
        ammoConsumed: ammoRequired
      };

      // Call pre-roll hook
      if (!callPreRollHook(ROLL_HOOKS.PRE_ATTACK, context)) {
        return { cancelled: true };
      }

      // Force Point before roll
      // WP5-C2 R4: dialog, hook and Force Point prompt all await; the source is judged again before the first expenditure
      if (!revalidateAttackSource(actor, weapon, options, 'the attack dialog')) {return null;}
      // WP5-C3: rolled now, spent at the commitment point below (after the last readiness check)
      const fpTx = (options.skipFP || !modifiers.useForcePoint) ? null : await this.beginForcePointUse(actor, `${options.burstFire ? 'Burst Fire' : 'Autofire'} attack`);
      const fpBonus = fpTx?.result ?? 0;
      context.fpBonus = fpBonus;

      // Calculate attack penalty
      // Autofire: -5 normally, -2 if braced
      // Burst Fire: -5 (same as autofire)
      const autofirePenalty = (options.braced && !options.burstFire) ? -2 : AUTOFIRE_ATTACK_PENALTY;

      // Calculate attack bonus
      // Phase 5D-F: a canonical autofire attack uses the SAME attack composition as every other attack (proficiency of the selected
      // form, canonical range band penalty, typed modifiers); Burst Fire's -5 comes from its own attack option, so the separate
      // autofire penalty is not added a second time. Legacy weapons keep computeAttackBonus.
      let totalBonus;
      let autofireTemporal = { ok: true, paid: [] };
      // Phase 5D-H: bracing an autofire-only form (Core: two swift actions immediately before the attack). A form with a structured
      // braceRule (retractable stock) cannot be braced unless that state holds; refused BEFORE anything is spent.
      let braceActions = [];
      if (isCanonical && options.braced && !options.burstFire) {
        const brace = FireStateStore.previewBrace(weapon, canon.shape, { mounted: typeof options.mounted === 'boolean' ? options.mounted : undefined });
        if (!brace.legal) {
          ui.notifications.warn(`${weapon.name} cannot be braced: ${brace.reason === 'stock-not-extended' ? 'its stock is not extended' : brace.reason === 'tripod-or-mount-required' ? 'it is not on a tripod or mount' : brace.reason}.`);
          return null;
        }
        // Phase 5D-I-A: a mount-only brace whose mount state is unobserved is asked once (stored); only a definite "no" refuses
        if (brace.pending === 'mount-state') {
          const mountedAnswer = await askSpecialQuestion({ id: 'brace-mount-state', family: 'brace-rule', question: `Is ${weapon.name} on a tripod or mount? (required to brace it)` });
          if (mountedAnswer === false) { ui.notifications.warn(`${weapon.name} cannot be braced: it is not on a tripod or mount.`); return null; }
        }
        braceActions = brace.requiredActions;
      }
      if (isCanonical) {
        const autofireOptions = {
          ...canon.selection,
          rangeBand: options.rangeBand ?? null,
          autofire: true, attackMode: 'autofire', fireMode: options.burstFire ? 'burst' : 'autofire',
          braced: options.braced === true,
          // Phase 5D-I-B: owned-state facts the caller states for this attack (mount, crew regulation, operators, hands)
          ...(typeof options.mounted === 'boolean' ? { mounted: options.mounted } : {}), ...(typeof options.crewRegulated === 'boolean' ? { crewRegulated: options.crewRegulated } : {}),
          ...(options.operators !== undefined ? { operators: options.operators } : {}), ...(options.wieldedHands !== undefined ? { wieldedHands: options.wieldedHands } : {}),
          combatOptions: { ...(options.attackOptions ?? options.combatOptions ?? {}), ...(options.burstFire ? { burstFire: true } : {}) },
          sequencePenalty: options.burstFire ? 0 : autofirePenalty,
          customModifier: modifiers.customModifier, situationalBonus: modifiers.situationalBonus,
        };
        // Phase 5D-I-A: the selected form's attack-stage mechanics (weapon-level fire-state modifiers such as the unbraced-autofire penalty,
        // registered conditional modifiers) are resolved exactly as rollAttack does and ride the same situational-contribution pipeline
        const autofireStage = await resolveCanonicalAttackStage(actor, weapon, autofireOptions);
        // Phase 5D-I-B: the same owned-state / target / activation legality as every other attack, before anything is spent
        if (autofireStage.refusal) {
          ui.notifications.warn(`${weapon.name} cannot make this attack (${String(autofireStage.refusal.reason).replace(/-/g, ' ')}): ${autofireStage.refusal.failed.map((c) => String(c).replace(/[-_]/g, ' ')).join('; ')}.`);
          return null;
        }
        const comp = await computeFinalAttackComposition(actor, weapon, { ...autofireOptions, ...(autofireStage.situationalContributions ? { situationalContributions: autofireStage.situationalContributions } : {}) });
        if (!comp.ok) {
          if (comp.weaponRuntimeError) reportWeaponRuntimeError(comp.weaponRuntimeError, { notify: false });
          ui.notifications.error(`Autofire could not be resolved: ${comp.weaponRuntimeError?.message ?? comp.reason}`);
          return null;
        }
        totalBonus = comp.atkBonus + fpBonus;
        // Phase 5D-G: temporal firing state of the selected form (reload / cooldown / reset) gates Autofire like every other attack,
        // before the roll and before any ammunition is consumed
        if (comp.readiness && !comp.readiness.ready) {
          ui.notifications.warn(`${weapon.name} cannot fire yet: ${comp.readiness.blockers.map((b) => b.reason).join('; ')}`);
          return null;
        }
        const requiredNow = [...(comp.readiness?.requiredActions ?? []), ...braceActions];
        if (!revalidateAttackSource(actor, weapon, options, 'the brace question and attack resolution')) {return null;}   // WP5-C2 R4: before the action spend
        autofireTemporal = requiredNow.length
          ? await FireStateStore.spendRequiredActions(actor, requiredNow, { weaponName: weapon.name })
          : { ok: true, paid: [], rollback: async () => {} };
        if (!autofireTemporal.ok) {
          ui.notifications.warn(`${weapon.name} cannot fire: a required ${autofireTemporal.failed?.action ?? ''} action could not be paid.`);
          return null;
        }
      } else {
        const atkBonus = computeAttackBonus(actor, weapon);
        totalBonus = atkBonus + autofirePenalty + fpBonus + modifiers.customModifier + modifiers.situationalBonus;
      }
      context.attackBonus = totalBonus;

      // Build formula
      const formula = `1d20 + ${totalBonus}`;
      context.formula = formula;

      // WP5-C2 R4: last check before the dice; an action payment already made is given back
      if (!revalidateAttackSource(actor, weapon, options, 'action payment')) {
        await autofireTemporal?.rollback?.();
        return null;
      }
      // WP5-C3: the Force Point is committed here and checked once more, because committing awaits; a refusal after the spend restores it exactly
      if (fpTx) {
        if (!(await fpTx.commit())) {
          await autofireTemporal?.rollback?.();
          return null;
        }
        if (!revalidateAttackSource(actor, weapon, options, 'the Force Point payment')) {
          await fpTx.rollback();
          await autofireTemporal?.rollback?.();
          return null;
        }
      }
      // Perform the roll
      const roll = await this._safeRoll(formula);
      if (!roll) {
        await fpTx?.rollback?.();
        return null;
      }
      if (fpTx?.committed) await fpTx.announce();

      if (isCanonical) await FireStateStore.commitFired(actor, weapon, canon.runtime, canon.selection, autofireTemporal.paid);
      const d20 = roll.dice?.[0]?.results?.[0]?.result ?? null;
      const critRange = getEffectiveCritRange(actor, weapon);
      const critMultiplier = getCriticalMultiplier(actor, weapon);

      // Process damage for each target. One shared d20/attack roll, but each
      // target gets its own AttackOutcomeResolver verdict against its own
      // defense — SWSE does not use a critical-confirmation roll, and a
      // natural 1/20 on the shared roll applies to every target uniformly.
      const targetResults = [];

      if (context.targets && context.targets.length > 0) {
        for (const target of context.targets) {
          const targetReflex = target.system?.defenses?.reflex?.total ?? 10;

          const outcome = AttackOutcomeResolver.resolve({
            naturalD20: d20,
            total: roll.total,
            targetDefense: targetReflex,
            criticalThreshold: critRange,
            critMultiplier
          });
          const isHit = outcome.hit;
          const critConfirmed = outcome.critical;

          // Roll damage
          let damageRoll = null;

          if (isCanonical) {
            // Phase 5D-F: canonical damage of the selected form; Burst Fire's +2 weapon dice come from the Burst Fire option through the
            // one damage composition (no virtual weapon with rewritten dice)
            // Phase 5D-G: every affected target's damage keeps the ORIGINATING attack's canonical context (form, fire mode, area shape,
            // that target's own hit/crit outcome); one attack roll and one ammunition expenditure serve all targets
            const targetContext = summarizeCombatWorkflowContext({}, {
              actor, weapon, target, targetId: target?.id ?? null, targetName: target?.name ?? '',
              weaponForm: canon.form, hit: isHit, isCritical: critConfirmed, critMultiplier,
              isArea: !options.burstFire, isAutofire: true, isBurstFire: options.burstFire === true,
              attackShape: { fireMode: options.burstFire ? 'burst' : 'autofire', attackIndex: 0, sequenceLength: 1, area: options.burstFire ? undefined : { kind: 'autofire-area', ...(({ widthSquares, heightSquares }) => ({ widthSquares, heightSquares }))(resolveAutofireArea(canon.runtime?.resolved?.operation, { braced: options.braced === true })) } },
              ruleData: options.burstFire ? { halfDamageOnMiss: true } : { areaAttack: true, halfDamageOnMiss: true },
            });
            damageRoll = await rollDamage(actor, weapon, {
              ...canon.selection, weaponForm: canon.form, target, combatContext: targetContext, workflowContext: targetContext,
              isCritical: critConfirmed, critMultiplier: critConfirmed ? critMultiplier : 1,
              autofire: true, attackMode: 'autofire',
              combatOptions: { ...(options.attackOptions ?? options.combatOptions ?? {}), ...(options.burstFire ? { burstFire: true } : {}) },
            });
          } else
          // Burst Fire adds 2 extra damage dice (same type as weapon)
          if (options.burstFire) {
            // Extract the dice type from weapon damage (e.g., "3d10" -> "d10")
            const baseFormula = weapon.system?.damage ?? '1d6';
            const diceMatch = baseFormula.match(/d(\d+)/);
            const diceType = diceMatch ? diceMatch[0] : 'd6';

            // PHASE 4: Use virtual weapon object — no DB writes, no restore needed
            const modifiedDamage = `${baseFormula} + 2${diceType}`;
            const virtualWeapon = {
              ...weapon,
              system: { ...weapon.system, damage: modifiedDamage }
            };
            damageRoll = await rollDamage(actor, virtualWeapon, {
              isCrit: critConfirmed,
              critMultiplier: critConfirmed ? critMultiplier : 1
            });
          } else {
            damageRoll = await rollDamage(actor, weapon, {
              isCrit: critConfirmed,
              critMultiplier: critConfirmed ? critMultiplier : 1
            });
          }

          // Check for Evasion talent
          const hasEvasion = actor.items.some(item =>
            (item.type === 'talent') &&
            (item.name?.toLowerCase().includes('evasion') || item.name?.toLowerCase().includes('improved evasion'))
          );
          const hasImprovedEvasion = actor.items.some(item =>
            (item.type === 'talent') &&
            (item.name?.toLowerCase().includes('improved evasion'))
          );

          // Apply damage reduction for area attacks (not burst fire)
          let finalDamage = damageRoll?.total ?? 0;
          let damageType = 'full';

          if (!options.burstFire) {
            // Area attack - apply Evasion talent rules
            if (isHit) {
              damageType = 'full';
            } else {
              if (hasEvasion) {
                damageType = 'noDamage';
                finalDamage = 0;
              } else {
                damageType = 'half';
                finalDamage = Math.ceil(finalDamage / 2);
              }
            }
          } else {
            // Burst Fire - single target, not an area attack
            // Evasion doesn't apply to burst fire
            if (!isHit) {
              damageType = 'half';
              finalDamage = Math.ceil(finalDamage / 2);
            }
          }

          targetResults.push({
            target,
            roll: roll.total,
            targetReflex,
            isHit,
            outcome,
            damageRoll,
            finalDamage,
            damageType,
            isCrit: critConfirmed
          });
        }
      }

      // Consume ammunition via AmmoSystem when the optional tracking rule is on.
      const ammoResult = enforceAmmo
        ? await AmmoSystem.consumeAmmunition(actor, weapon, ammoRequired)
        : { success: true, skipped: true, newAmmo: currentAmmo, previousAmmo: currentAmmo, ammoConsumed: 0 };
      if (ammoResult.success === false) {
        ui.notifications.error(ammoResult.message || `${weapon.name} does not have enough ammunition.`);
        return null;
      }
      const newAmmo = ammoResult.newAmmo ?? currentAmmo;

      // Build HTML result
      const attackTypeLabel = options.burstFire ? 'Burst Fire' : 'Autofire';
      const penaltyLabel = options.braced && !options.burstFire ? '-2' : '-5';

      const targetHTMLs = targetResults.map(tr => `
        <div class="autofire-target-result">
          <div class="target-name"><strong>${tr.target.name}</strong></div>
          <div class="target-vs-defense">
            Target Reflex: ${tr.targetReflex}
          </div>
          <div class="attack-result">
            <div class="roll-total">${tr.roll}</div>
            ${tr.isHit
              ? `<div class="attack-outcome hit">HIT — Full Damage (${tr.finalDamage})</div>`
              : (options.burstFire
                ? `<div class="attack-outcome miss">MISS — Half Damage (${tr.finalDamage})</div>`
                : `<div class="attack-outcome ${tr.damageType === 'noDamage' ? 'evaded' : 'miss'}">
                    MISS — ${tr.damageType === 'noDamage' ? 'No Damage (Evasion)' : `Half Damage (${tr.finalDamage})`}
                  </div>`)
            }
          </div>
        </div>
      `).join('');

      const html = `
        <div class="swse-autofire-card">
          <div class="header">
            <h3>${weapon.name} — ${attackTypeLabel}</h3>
          </div>

          <div class="attack-info">
            <div class="roll-result">
              <span class="label">Attack Roll:</span>
              <span class="roll">${roll.total}</span>
              <span class="formula">(${formula})</span>
            </div>
            <div class="attack-penalty">
              Penalty: ${penaltyLabel}
              ${options.braced && !options.burstFire ? ' <i title="Weapon is braced">(Braced)</i>' : ''}
              ${fpBonus ? `, FP +${fpBonus}` : ''}
            </div>
            ${enforceAmmo ? `<div class="ammo-consumption">
              Ammunition: ${currentAmmo} → ${newAmmo} (${ammoRequired} shots used)
            </div>` : ''}
          </div>

          <div class="targets-header">
            <h4>${options.burstFire ? 'Target' : '2×2 Area Targets'}</h4>
          </div>

          ${targetResults.length > 0
            ? targetHTMLs
            : '<div class="no-targets">No targets in area</div>'}

        </div>
      `;

      // Phase 5D-F consumer-defect fix: this path referenced an `attackRerollOptions` that was never defined, so every Autofire/Burst Fire
      // threw a ReferenceError AFTER consuming ammunition and rolling damage ("Autofire roll failed"). Built here exactly as rollAttack does.
      const attackRerollOptions = MetaResourceFeatResolver.buildAttackRerollChatOptions(actor, weapon, roll, {
        ...options, formula, weaponId: weapon.id, isHit: targetResults.length ? targetResults.some((t) => t.isHit) : null, target: context.targets?.[0] ?? null
      });

      const message = await SWSEChat.postHTML({ actor: actor, content: html, rolls: [roll],
        flags: { 'foundryvtt-swse': { attackRoll: true, weaponId: weapon.id, attackRerollOptions } } });

      const result = {
        success: true,
        roll,
        formula,
        totalBonus,
        fpBonus,
        targets: targetResults,
        ammoConsumed: ammoRequired,
        newAmmoTotal: newAmmo,
        message
      };

      // Show 3D dice if available
      if (game.dice3d) {
        await game.dice3d.showForRoll(roll, game.user, true);
      }

      // Call post-roll hook
      callPostRollHook(ROLL_HOOKS.POST_ATTACK, { ...context, result });

      return result;

    } catch (err) {
      swseLogger.error('Autofire roll failed:', err);
      ui.notifications.error('Autofire roll failed. Check console for details.');
      return null;
    }
  }

  /**
   * Execute a Full Attack action with multiple attacks
   *
   * Handles:
   * - Two-weapon fighting (double weapons and dual wielding)
   * - Double Attack feat (-5 penalty on all attacks)
   * - Triple Attack feat (additional -5 penalty)
   * - Dual Weapon Mastery I/II/III (reduces two-weapon penalty)
   *
   * @param {Actor} actor - The attacking actor
   * @param {Object} [options={}] - Full attack options
   * @param {Item} [options.primaryWeapon] - Override primary weapon
   * @param {Item} [options.offhandWeapon] - Override offhand weapon
   * @param {boolean} [options.skipDialog=false] - Skip confirmation dialog
   * @param {Actor} [options.target] - The target actor
   * @param {string} [options.cover='none'] - Target's cover level
   * @param {string} [options.concealment='none'] - Target's concealment level
   * @returns {Promise<Object|null>} Full attack result with all attack rolls
   */
  static async rollFullAttack(actor, options = {}) {
    if (!actor) {
      ui.notifications.error('Full Attack failed: no actor selected.');
      return null;
    }

    try {
      // Get equipped weapons
      const equippedWeapons = getReadiedWeaponSelection(actor);

      // Allow overrides
      if (options.primaryWeapon) {
        equippedWeapons.primary = options.primaryWeapon;
      }
      if (options.offhandWeapon) {
        equippedWeapons.offhand = options.offhandWeapon;
      }

      // an explicit override is still an attack source: it must be an owned, verified READIED weapon (or the virtual unarmed source)
      for (const [role, w] of [['primary', options.primaryWeapon], ['offhand', options.offhandWeapon]]) {
        if (!w) continue;
        const gate = checkAttackSourceReadiness(actor, w, options);
        if (!gate.ok) { refuseUnreadyAttack(w, gate); return null; }
      }
      if (!equippedWeapons.primary) {
        ui.notifications.warn('No ready weapon for Full Attack. Ready a weapon (verified READIED) or choose which ready weapon to use.');
        return null;
      }

      // Show dialog to confirm full attack configuration
      let config;
      if (options.skipDialog) {
        config = calculateFullAttackConfig(actor, equippedWeapons.primary, equippedWeapons.offhand);
      } else {
        config = await showFullAttackDialog(actor, equippedWeapons);
        if (!config) {return null;} // User cancelled
      }

      // Get target
      const target = options.target || this.getTargetActor();
      const targetReflex = target
        ? (target.system?.defenses?.reflex?.total || 10) + getCoverBonus(options.cover || 'none')
        : null;

      // Create context for hooks
      const context = {
        actor,
        config,
        target,
        targetReflex,
        isFullAttack: true
      };

      // Call pre-roll hook for full attack
      if (!callPreRollHook(ROLL_HOOKS.PRE_ATTACK, context)) {
        return { cancelled: true };
      }

      // WP5-C2 R4: the FINALIZED attack list (the configuration the dialog / calculator produced, not only the overrides above) is what will actually be
      // rolled. Every weapon in it must still be an owned, verified READIED weapon (or the genuine virtual unarmed source) before anything is spent;
      // a single refusal refuses the whole full attack.
      const attackSourcesReady = (boundary) => (config.attacks ?? []).every((a) => revalidateAttackSource(actor, a.weapon, options, boundary));
      if (!attackSourcesReady('the Full Attack configuration')) {return null;}

      // Prompt for Force Point once for the entire full attack
      const fpTx = await this.beginForcePointUse(actor, 'Full Attack');   // WP5-C3: rolled now, spent when the first attack is about to be rolled
      const fpBonus = fpTx?.result ?? 0;
      let fpCommitted = false;

      // Roll each attack
      const results = [];

      for (const attack of config.attacks) {
        const weapon = attack.weapon;

        // WP5-C2 R4: the loop awaits (dice, concealment, hooks); each attack is judged against the equipment as it is NOW. A source that stopped being
        // ready ends the sequence: attacks already rolled stand, later ones are not rolled, and the player is told.
        if (!revalidateAttackSource(actor, weapon, options, `attack ${attack.attackNumber ?? results.length + 1} of the Full Attack`)) {break;}
        if (fpTx && !fpCommitted) {
          // commit (and re-check, because committing awaits) only when an attack is actually about to be rolled
          if (!(await fpTx.commit())) {return null;}
          fpCommitted = true;
          if (!revalidateAttackSource(actor, weapon, options, 'the Force Point payment')) {
            await fpTx.rollback();
            fpCommitted = false;
            break;
          }
        }

        // Calculate attack bonus with this attack's specific penalty
        const baseAttackBonus = computeAttackBonus(actor, weapon);
        const attackPenalty = attack.penalty || 0;
        const totalBonus = baseAttackBonus + attackPenalty + fpBonus;

        // Build formula
        const formula = `1d20 + ${totalBonus}`;

        // Roll the attack
        const roll = await this._safeRoll(formula);
        if (!roll) {continue;}

        const d20 = roll.dice[0].results[0].result;

        // Get weapon crit properties (with rule support for range and multiplier)
        const critRange = getEffectiveCritRange(actor, weapon);
        const critMultiplier = getCriticalMultiplier(actor, weapon);

        // Check concealment (a separate miss-chance mechanic, not a
        // critical-confirmation roll — preserved as-is).
        let concealmentHit = true;
        const missChance = getConcealmentMissChance(options.concealment || 'none');
        if (missChance > 0) {
          const concealResult = await rollConcealmentCheck(missChance, actor);
          concealmentHit = concealResult.hit;
        }

        // AttackOutcomeResolver is the single authority for natural-1/
        // natural-20/critical-threat interpretation — SWSE does not use a
        // separate critical-confirmation roll. Concealment is layered on top
        // as an independent miss-chance check, same as before.
        const outcome = AttackOutcomeResolver.resolve({
          naturalD20: d20,
          total: roll.total,
          targetDefense: targetReflex,
          criticalThreshold: critRange,
          critMultiplier
        });
        const isHit = outcome.hit === null ? null : (outcome.hit && concealmentHit);
        const critConfirmed = outcome.critical;

        const attackResult = {
          roll,
          d20,
          total: roll.total,
          attackBonus: totalBonus,
          baseBonus: baseAttackBonus,
          penalty: attackPenalty,
          penaltySource: attack.penaltySource,
          weapon,
          label: attack.label,
          source: attack.source,
          isNat20: outcome.automaticHit,
          isCritThreat: outcome.criticalThreat,
          critConfirmed,
          critMultiplier,
          outcome,
          targetReflex,
          isHit,
          concealmentMiss: !concealmentHit
        };

        results.push(attackResult);

        // Record each attack in history
        RollHistory.record({
          roll,
          actor,
          type: 'attack',
          result: {
            isHit,
            isCrit: critConfirmed,
            targetReflex,
            isFullAttack: true,
            attackNumber: attack.attackNumber
          },
          context: { ...context, weapon, attack }
        });
      }

      if (fpCommitted) {
        if (results.length === 0) { await fpTx.rollback(); fpCommitted = false; }   // no attack used it
        else { await fpTx.announce(); }
      }

      // Generate combined chat card
      const cardHtml = generateFullAttackCard(actor, results, config);

      // Create chat message
      const message = await SWSEChat.postHTML({ actor, content: cardHtml });

      // Show 3D dice if available
      if (game.dice3d) {
        for (const result of results) {
          await game.dice3d.showForRoll(result.roll, game.user, true);
        }
      }

      // Build final result object
      const fullResult = {
        config,
        results,
        message,
        summary: {
          totalAttacks: results.length,
          hits: results.filter(r => r.isHit).length,
          crits: results.filter(r => r.critConfirmed).length,
          misses: results.filter(r => r.isHit === false).length,
          hasDoubleAttack: config.hasDoubleAttack,
          hasTripleAttack: config.hasTripleAttack,
          usingDualWeapons: config.usingDualWeapons
        }
      };

      // Call post-roll hook
      callPostRollHook(ROLL_HOOKS.POST_ATTACK, { ...context, result: fullResult });

      // Notify user
      const summary = fullResult.summary;
      ui.notifications.info(
        `Full Attack: ${summary.hits}/${summary.totalAttacks} hits` +
        (summary.crits > 0 ? ` (${summary.crits} critical!)` : '')
      );

      return fullResult;

    } catch (err) {
      swseLogger.error('Full Attack failed:', err);
      ui.notifications.error('Full Attack failed. Check console for details.');
      return null;
    }
  }

  /* ========================================================================== */
  /* DAMAGE ROLLS                                                               */
  /* ========================================================================== */

  /**
   * Roll damage for a weapon attack
   * @param {Actor} actor - The attacking actor
   * @param {Item} weapon - The weapon used
   * @param {Object} [options={}] - Damage options
   * @param {boolean} [options.isCritical=false] - Is this a critical hit?
   * @param {number} [options.critMultiplier=2] - Critical damage multiplier
   * @param {Actor} [options.target] - The target actor
   * @returns {Promise<Roll|null>} The damage roll
   */
  static async rollDamage(actor, weapon, options = {}) {
    // Get modifiers from dialog if requested
    let modifiers = {
      customModifier: 0,
      useForcePoint: false
    };

    if (options.showDialog) {
      const dialogResult = await showRollModifiersDialog({
        title: `${weapon.name} Damage`,
        rollType: 'damage',
        actor,
        weapon,
        showCover: false,
        showConcealment: false
      });

      if (!dialogResult) {return null;} // Cancelled
      modifiers = { ...modifiers, ...dialogResult };
    }

    const context = {
      actor,
      weapon,
      target: options.target,
      isCritical: options.isCritical || false,
      critMultiplier: options.critMultiplier || 2,
      modifiers
    };

    // Call pre-roll hook
    if (!callPreRollHook(ROLL_HOOKS.PRE_DAMAGE, context)) {
      return null;
    }

    // Force Point if requested
    const fpBonus = modifiers.useForcePoint
      ? await this.promptForcePointUse(actor, 'damage roll')
      : 0;

    const result = await rollDamage(actor, weapon, { ...options, fpBonus });

    // Record in history
    if (result) {
      RollHistory.record({
        roll: result,
        actor,
        type: 'damage',
        result: { total: result.total, isCritical: context.isCritical },
        context
      });
    }

    // Call post-roll hook
    callPostRollHook(ROLL_HOOKS.POST_DAMAGE, { ...context, roll: result });

    return result;
  }

  /* ========================================================================== */
  /* SKILL CHECKS                                                               */
  /* ========================================================================== */

  /**
   * Roll a skill check through the canonical RollCore + SWSEChat pipeline.
   * This preserves the public SWSERoll API for legacy callers while ensuring
   * skill rolls use the same holo chat card and modifier dialog flow as v2 sheets.
   * @param {Actor} actor - The actor making the check
   * @param {string} skillKey - The skill key (e.g., 'acrobatics', 'perception')
   * @param {Object} [options={}] - Skill check options
   * @param {boolean} [options.showDialog=false] - Show modifiers dialog
   * @param {number} [options.dc] - DC to compare against
   * @returns {Promise<Object|null>} Skill check result
   */
  static async rollSkill(actor, skillKey, options = {}) {
    const skill = actor?.system?.skills?.[skillKey];
    if (!skill) {
      ui.notifications.warn(`Skill ${skillKey} not found.`);
      return null;
    }

    const requiresTraining = skill.untrained === false;
    if (requiresTraining && !skill.trained) {
      const context = new ResolutionContext(actor);
      if (!context.hasRule(RULES.TREAT_SKILL_AS_TRAINED, { skillId: skillKey })) {
        ui.notifications.warn(`${skillKey} .`);
        return null;
      }
    }

    try {
      let modifiers = {
        customModifier: Number(options?.customModifier || 0),
        useForcePoint: options?.useForcePoint === true
      };

      if (options.showDialog) {
        const dialogResult = await showRollModifiersDialog({
          title: `${skill.label ?? skillKey} Check`,
          rollType: 'skill',
          actor,
          skillKey,
          showCover: false,
          showConcealment: false
        });

        if (!dialogResult) {return null;}
        modifiers = {
          customModifier: Number(dialogResult.customModifier || 0),
          useForcePoint: dialogResult.useForcePoint === true
        };
      }

      const result = await canonicalRollSkillCheck(actor, skillKey, {
        dc: options?.dc,
        customModifier: modifiers.customModifier,
        useForcePoint: modifiers.useForcePoint,
        mode: options?.mode,
        take10: options?.take10 === true,
        skillUse: options?.skillUse,
        useKey: options?.useKey,
        actionType: options?.actionType,
        sourceType: options?.sourceType,
        sourceLabel: options?.sourceLabel
      });

      if (!result?.roll) {
        return null;
      }

      const derivedSkill = actor.system?.derived?.skills?.[skillKey] ?? null;
      return {
        roll: result.roll,
        total: result.roll.total,
        d20: result.roll.dice?.[0]?.results?.[0]?.result ?? null,
        skillTotal: Number(derivedSkill?.total ?? skill.total ?? 0),
        dc: typeof options?.dc === 'number' ? options.dc : null,
        success: result.success,
        modifiers
      };
    } catch (err) {
      swseLogger.error('Skill roll failed:', err);
      ui.notifications.error('Skill roll failed. Check console for details.');
      return null;
    }
  }

  /* ========================================================================== */
  /* ABILITY ROLLS                                                              */
  /* ========================================================================== */

  /**
   * Roll an ability check (d20 + ability modifier)
   * @param {Actor} actor - The actor making the ability check
   * @param {string} abilityKey - 'str', 'dex', 'con', 'int', 'wis', or 'cha'
   * @param {Object} [options={}] - Ability roll options
   * @param {number} [options.dc] - DC to beat
   * @returns {Promise<Object|null>} Ability roll result
   */
  static async rollAbility(actor, abilityKey, options = {}) {
    const ability = actor?.system?.derived?.attributes?.[abilityKey]
      ?? actor?.system?.attributes?.[abilityKey]
      ?? actor?.system?.abilities?.[abilityKey];
    if (!actor || !ability) {
      ui.notifications.warn(`Ability ${abilityKey} not found.`);
      return null;
    }

    const abilityLabels = {
      str: 'Strength',
      dex: 'Dexterity',
      con: 'Constitution',
      int: 'Intelligence',
      wis: 'Wisdom',
      cha: 'Charisma'
    };
    const abilityLabel = abilityLabels[abilityKey] || abilityKey.toUpperCase();

    try {
      const abilityMod = Number.isFinite(Number(ability.mod))
        ? Number(ability.mod)
        : Number.isFinite(Number(actor?.system?.derived?.attributes?.[abilityKey]?.mod))
          ? Number(actor.system.derived.attributes[abilityKey].mod)
          : Math.floor((Number(ability.total ?? ability.value ?? ability.base ?? 10) - 10) / 2);

      let modifiers = {
        customModifier: Number(options?.customModifier || 0),
        situationalBonus: Number(options?.situationalBonus || 0),
        useForcePoint: options?.useForcePoint === true || options?.useForce === true,
        checkMode: options?.checkMode || (options?.take20 === true ? 'take20' : options?.take10 === true ? 'take10' : 'roll'),
        rollMode: options?.rollMode || ''
      };

      if (options.showDialog === true) {
        const dialogResult = await showRollModifiersDialog({
          title: `${abilityLabel} Check`,
          rollType: 'ability',
          actor,
          abilityKey,
          baseBonus: abilityMod,
          showCover: false,
          showConcealment: false
        });

        if (!dialogResult) { return null; }

        modifiers = {
          ...modifiers,
          customModifier: Number(dialogResult.customModifier || 0),
          situationalBonus: Number(dialogResult.situationalBonus || 0),
          useForcePoint: dialogResult.useForcePoint === true,
          checkMode: dialogResult.checkMode || 'roll',
          rollMode: dialogResult.rollMode || modifiers.rollMode,
          rollNote: dialogResult.rollNote || '',
          targetContext: dialogResult.targetContext || null,
          situational: dialogResult.situational || {}
        };
      }

      const checkMode = String(modifiers.checkMode || 'roll').toLowerCase();
      const takeXValue = checkMode === 'take20' ? 20 : checkMode === 'take10' ? 10 : Number(options.takeXValue || 10);
      const isTakeX = checkMode === 'take10' || checkMode === 'take20' || options.isTakeX === true;
      const totalBaseBonus = abilityMod + Number(modifiers.customModifier || 0) + Number(modifiers.situationalBonus || 0);

      const rollResult = await RollCore.execute({
        actor,
        domain: `ability.${abilityKey}`,
        baseBonus: totalBaseBonus,
        context: {
          ...options,
          rollType: 'ability',
          abilityKey,
          abilityLabel,
          label: `${abilityLabel} Check`,
          baseBonus: abilityMod,
          customModifier: Number(modifiers.customModifier || 0),
          situationalBonus: Number(modifiers.situationalBonus || 0),
          checkMode,
          targetContext: modifiers.targetContext || null,
          rollNote: modifiers.rollNote || '',
          situational: modifiers.situational || {}
        },
        rollOptions: {
          baseDice: '1d20',
          useForce: modifiers.useForcePoint === true,
          isTakeX,
          takeXValue
        },
        rollData: actor.getRollData?.() ?? {}
      });

      if (!rollResult?.success) {
        ui.notifications.warn(rollResult?.error || 'Ability roll failed.');
        return null;
      }

      let roll = rollResult.roll;
      if (!roll && rollResult.isTakeX) {
        roll = await new Roll(String(rollResult.finalTotal), actor.getRollData?.() ?? {}).evaluate({ async: true });
      }
      const total = rollResult.finalTotal;
      const d20 = rollResult.baseRoll;
      const dc = options.dc;
      const success = dc != null ? total >= dc : null;
      const margin = dc != null ? total - dc : null;

      const result = {
        roll,
        d20,
        total,
        abilityMod,
        dc,
        success,
        margin,
        breakdown: rollResult.breakdown,
        domain: rollResult.domain
      };

      if (roll) {
        const msg = await SWSEChat.postRoll({
          roll,
          actor,
          flavor: `${abilityLabel} Check`,
          flags: { 'foundryvtt-swse': { rollType: 'ability', abilityKey } },
          rollMode: modifiers.rollMode || options.rollMode || null,
          context: {
            ...options,
            rollType: 'ability',
            abilityKey,
            abilityLabel,
            label: `${abilityLabel} Check`,
            baseBonus: abilityMod,
            customModifier: Number(modifiers.customModifier || 0),
            situationalBonus: Number(modifiers.situationalBonus || 0),
            checkMode,
            takeXValue: rollResult.isTakeX ? takeXValue : null,
            targetContext: modifiers.targetContext || null,
            rollNote: modifiers.rollNote || '',
            situational: modifiers.situational || {},
            dc,
            success,
            margin,
            category: success === true ? 'success' : success === false ? 'fail' : undefined
          }
        });
        result.message = msg;

        if (game.dice3d) {
          await game.dice3d.showForRoll(roll, game.user, true);
        }
      }

      return result;
    } catch (err) {
      console.error('Ability roll failed:', err);
      ui.notifications.error('Ability roll failed. Check console for details.');
      return null;
    }
  }

  /* ========================================================================== */
  /* SAVE ROLLS                                                                 */
  /* ========================================================================== */

  /**
   * Roll a defense/save check
   * @param {Actor} actor - The actor making the save
   * @param {string} defenseType - 'fortitude', 'reflex', or 'will'
   * @param {Object} [options={}] - Save options
   * @param {number} [options.dc] - DC to beat
   * @returns {Promise<Object|null>} Save result
   */
  static async rollSave(actor, defenseType, options = {}) {
    const defense = actor.system.defenses?.[defenseType];
    if (!defense) {
      ui.notifications.warn(`Defense ${defenseType} not found.`);
      return null;
    }

    try {
      const context = {
        actor,
        defenseType,
        defense,
        dc: options.dc
      };

      // Pre-roll hook
      if (!callPreRollHook(ROLL_HOOKS.PRE_SAVE, context)) {
        return { cancelled: true };
      }

      const formula = `1d20 + ${defense.total}`;
      const roll = await this._safeRoll(formula);
      if (!roll) {return null;}

      const d20 = roll.dice[0].results[0].result;
      const dc = options.dc;
      const success = dc != null ? roll.total >= dc : null;

      const result = {
        roll,
        d20,
        total: roll.total,
        defenseTotal: defense.total,
        dc,
        success
      };

      // Record in history
      RollHistory.record({
        roll,
        actor,
        type: 'save',
        result: { defenseType, success, dc },
        context
      });

      // Chat card
      const dcHTML = dc != null ? `
        <div class="save-dc ${success ? 'success' : 'failure'}">
          vs DC ${dc}: ${success ? 'SUCCESS' : 'FAILURE'}
        </div>
      ` : '';

      const html = `
        <div class="swse-save-card">
          <h3>${defenseType.toUpperCase()} Save</h3>
          <div class="roll-total">${roll.total}</div>
          <div class="roll-d20">d20: ${d20}</div>
          <div class="roll-formula">${formula}</div>
          ${dcHTML}
        </div>
      `;

      const msg = await SWSEChat.postHTML({ actor: actor, content: html, rolls: [roll] });

      result.message = msg;

      if (game.dice3d) {
        await game.dice3d.showForRoll(roll, game.user, true);
      }

      // Post-roll hook
      callPostRollHook(ROLL_HOOKS.POST_SAVE, { ...context, result });

      return result;

    } catch (err) {
      swseLogger.error('Save roll failed:', err);
      ui.notifications.error('Save roll failed. Check console for details.');
      return null;
    }
  }

  /* ========================================================================== */
  /* INITIATIVE ROLLS                                                           */
  /* ========================================================================== */

  /**
   * Roll initiative for an actor
   * @param {Actor} actor - The actor rolling initiative
   * @param {Object} [options={}] - Initiative options
   * @returns {Promise<Object|null>} Initiative result
   */
  static async rollInitiative(actor, options = {}) {
    try {
      // Guard: actor must be provided
      if (!actor) {
        swseLogger.error('rollInitiative: No actor provided');
        ui.notifications.error('Initiative roll failed: No actor selected');
        return null;
      }

      const context = { actor };

      
      const mode = options?.mode ?? (options?.take10 ? "take10" : "roll");
if (!callPreRollHook(ROLL_HOOKS.PRE_INITIATIVE, context)) {
        return { cancelled: true };
      }

      // SchemaAdapters.getAbilityMod() is the canonical ability-modifier
      // authority (docs/systems/ABILITY_SCHEMA_AUTHORITY.md). This method
      // has no callers in the current sheet/talent/macro source (the live
      // initiative path is CombatEngine.rollInitiative() ->
      // SWSEInitiative.rollInitiative()), but is exposed on window.SWSERoll
      // for console/macro use, so it is hardened the same way.
      const dexMod = SchemaAdapters.getAbilityMod(actor, 'dex');
      const initBonus = actor.system.derived?.initiative?.adjustment ?? actor.system.initiative?.misc ?? 0;
      const total = dexMod + initBonus;

      const formula = `1d20 + ${total}`;
      const roll = await this._safeRoll(formula);
      if (!roll) {return null;}

      const d20 = roll.dice[0].results[0].result;

      const result = {
        roll,
        d20,
        total: roll.total,
        initiativeBonus: total
      };

      // Record in history
      RollHistory.record({
        roll,
        actor,
        type: 'initiative',
        result: { total: roll.total },
        context
      });

      const html = `
        <div class="swse-initiative-card">
          <h3><i class="fa-solid fa-bolt"></i> Initiative</h3>
          ${mode === "take10" ? `<div class="roll-mode">Take 10</div>` : ``}
          <div class="roll-total">${roll.total}</div>
          <div class="roll-formula">${formula}</div>
          <div class="roll-breakdown">DEX ${dexMod >= 0 ? '+' : ''}${dexMod}${initBonus ? `, Misc ${initBonus >= 0 ? '+' : ''}${initBonus}` : ''}</div>
        </div>
      `;

      const msg = await SWSEChat.postHTML({ actor: actor, content: html, rolls: [roll] });

      result.message = msg;

      if (game.dice3d) {
        await game.dice3d.showForRoll(roll, game.user, true);
      }

      callPostRollHook(ROLL_HOOKS.POST_INITIATIVE, { ...context, result });

      return result;

    } catch (err) {
      swseLogger.error('Initiative roll failed:', err);
      ui.notifications.error('Initiative roll failed. Check console for details.');
      return null;
    }
  }

  /* ========================================================================== */
  /* FORCE POWER ROLLS                                                          */
  /* ========================================================================== */

  /**
   * Parse and roll damage dice from effect strings
   * @param {string} effectText - Effect text like "6d6 lightning damage + stun"
   * @param {string} bonusDice - Optional bonus dice to add (e.g., "2d6" from FP effect)
   * @returns {Promise<Object|null>} Damage result or null
   * @private
   */
  static async _parsePowerDamage(effectText, bonusDice = null) {
    if (!effectText) {return null;}

    const damagePattern = /(\d+d\d+)(?:\s+(?:lightning|energy|fire|cold|sonic|force)?\s*(?:damage|healing))?/i;
    const match = effectText.match(damagePattern);

    if (!match) {return null;}

    let formula = match[1];
    let bonusApplied = false;

    if (bonusDice) {
      formula = `${formula} + ${bonusDice}`;
      bonusApplied = true;
    }

    const damageRoll = await this._safeRoll(formula);
    if (!damageRoll) {return null;}

    let damageType = 'damage';
    if (/healing/i.test(effectText)) {damageType = 'healing';} else if (/lightning/i.test(effectText)) {damageType = 'lightning';} else if (/energy/i.test(effectText)) {damageType = 'energy';} else if (/fire/i.test(effectText)) {damageType = 'fire';} else if (/cold/i.test(effectText)) {damageType = 'cold';} else if (/sonic/i.test(effectText)) {damageType = 'sonic';} else if (/force/i.test(effectText)) {damageType = 'force';}

    return {
      formula,
      roll: damageRoll,
      total: damageRoll.total,
      type: damageType,
      bonusApplied
    };
  }

  /**
   * Parse Force Point effect for mechanical bonuses
   * @param {string} fpEffect - Force Point effect text
   * @returns {Object} Parsed mechanics
   * @private
   */
  static _parseFPMechanics(fpEffect) {
    if (!fpEffect) {return {};}

    const result = {};

    const damageBonusPattern = /\+(\d+)(?:d(\d+))?\s*(?:dice|die)?\s*(?:of\s+)?damage/i;
    const damageMatch = fpEffect.match(damageBonusPattern);

    if (damageMatch) {
      const numDice = damageMatch[1];
      const dieSize = damageMatch[2] || '6';
      result.bonusDice = `${numDice}d${dieSize}`;
    }

    const dcPattern = /(?:lower|reduce).*?DC.*?by\s*(\d+)/i;
    const dcMatch = fpEffect.match(dcPattern);

    if (dcMatch) {
      result.dcReduction = parseInt(dcMatch[1], 10);
    }

    if (/double\s+duration/i.test(fpEffect)) {
      result.durationMultiplier = 2;
    } else if (/triple\s+duration/i.test(fpEffect)) {
      result.durationMultiplier = 3;
    }

    if (!result.bonusDice && !result.dcReduction && !result.durationMultiplier) {
      result.customEffect = true;
    }

    return result;
  }

  /**
   * Process force technique and secret enhancements
   * @param {Actor} actor
   * @param {Item} power
   * @param {Object} enhancements
   * @returns {Promise<Object>} Enhancement effects
   * @private
   */
  static async _processEnhancements(actor, power, enhancements) {
    const effects = {
      damageMultiplier: 1,
      rangeMultiplier: 1,
      additionalTargets: 0,
      techniques: [],
      secrets: [],
      displayHTML: ''
    };

    if (!enhancements || (!enhancements.techniques?.length && !enhancements.secrets?.length)) {
      return effects;
    }

    const displayParts = [];

    if (enhancements.techniques?.length > 0) {
      for (const tech of enhancements.techniques) {
        effects.techniques.push(tech);
        displayParts.push(`
          <div class="enhancement-active technique">
            <img src="${tech.img}" class="enhancement-icon" />
            <div class="enhancement-name"><i class="fa-solid fa-hand-sparkles"></i> ${tech.name}</div>
            <div class="enhancement-effect">${tech.system.description}</div>
          </div>
        `);
      }
    }

    if (enhancements.secrets?.length > 0) {
      for (const secret of enhancements.secrets) {
        const useDP = await this._promptSecretCost(actor, secret);

        if (useDP === null) {continue;}

        // PHASE 3: Route resource spending through ActorEngine
        const { ActorEngine } = await import("/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js");

        let fpReceipt = null;
        let dpReceipt = null;
        if (useDP) {
          const dp = actor.system.destinyPoints?.value || 0;
          if (dp > 0) {
            dpReceipt = await ActorEngine.spendDestinyPoints(actor, 1);
          }
        } else {
          const fp = actor.system.forcePoints?.value || 0;
          if (fp > 0) {
            fpReceipt = await ActorEngine.spendForcePoints(actor, 1, { useKind: 'ability-option', abilitySourceRef: 'enhanced-rolls:_processEnhancements' });
          }
        }

        this._applySecretEffect(secret, effects, useDP);
        // The paid enhancement now exists: settle the receipt exactly (also what lets Temptation observe the spend).
        if (dpReceipt?.receiptId) { try { await ActorEngine.finalizeDestinyPointSpend(actor, dpReceipt); } catch (error) { console.error('[SWSE] Destiny Point paid effect applied but finality was not persisted; receipt stays committed for audit.', error); } }
        if (fpReceipt?.receiptId) { try { await ActorEngine.finalizeForcePointSpend(actor, fpReceipt); } catch (error) { console.error('[SWSE] Force Point paid effect applied but finality was not persisted; receipt stays committed for audit.', error); } }

        effects.secrets.push(secret);
        displayParts.push(`
          <div class="enhancement-active secret">
            <img src="${secret.img}" class="enhancement-icon" />
            <div class="enhancement-name"><i class="fa-solid fa-star"></i> ${secret.name}</div>
            <div class="enhancement-cost">${useDP ? 'Destiny Point' : 'Force Point'} spent</div>
            <div class="enhancement-effect">${secret.system.description}</div>
          </div>
        `);
      }
    }

    if (displayParts.length > 0) {
      effects.displayHTML = `
        <div class="force-enhancements-active">
          <div class="enhancements-header">
            <i class="fa-solid fa-magic"></i> Active Enhancements
          </div>
          ${displayParts.join('')}
        </div>
      `;
    }

    return effects;
  }

  /**
   * Prompt for Force Point or Destiny Point cost
   * @private
   */
  static async _promptSecretCost(actor, secret) {
    const fp = actor.system.forcePoints?.value || 0;
    const dp = actor.system.destinyPoints?.value || 0;

    if (dp === 0 && fp > 0) {return false;}
    if (fp === 0 && dp > 0) {return true;}
    if (fp === 0 && dp === 0) {
      ui.notifications.warn(`No Force Points or Destiny Points available for ${secret.name}!`);
      return null;
    }

    return new Promise(resolve => {
      new SWSEDialogV2({
        title: `Activate ${secret.name}`,
        content: `
          <p><strong>${secret.name}</strong></p>
          <p>Available: FP: ${fp}, DP: ${dp}</p>
        `,
        buttons: {
          fp: { label: 'Force Point', callback: () => resolve(false) },
          dp: { label: 'Destiny Point', callback: () => resolve(true) },
          cancel: { label: 'Cancel', callback: () => resolve(null) }
        },
        default: 'fp'
      }).render(true);
    });
  }

  /**
   * Apply force secret effects
   * @private
   */
  static _applySecretEffect(secret, effects, usedDP) {
    const name = secret.name;

    switch (name) {
      case 'Devastating Power':
        effects.damageMultiplier *= usedDP ? 2 : 1.5;
        break;
      case 'Distant Power':
        effects.rangeMultiplier *= usedDP ? 999999 : 10;
        break;
      case 'Multitarget Power':
        const level = effects.actor?.system?.level || 1;
        effects.additionalTargets += usedDP ? Math.floor(level / 4) : 1;
        break;
      case 'Quicken Power':
        effects.actionTimeReduction = usedDP ? 'reaction' : 'swift';
        break;
      case 'Enlarged Power':
        effects.areaMultiplier = usedDP ? 5 : 2;
        break;
    }
  }

  /**
   * Roll Use the Force for a power
   * @param {Actor} actor - The actor using the power
   * @param {Item} power - The Force Power item
   * @param {Object} [enhancements=null] - Force techniques and secrets to apply
   * @returns {Promise<Object|null>} Power roll result
   */
  static async rollUseTheForce(actor, power, enhancements = null) {
    if (!actor || !power) {
      ui.notifications.error('Use the Force failed: missing actor or power.');
      return null;
    }

    const skill = actor.system.skills.useTheForce;
    if (!skill) {
      ui.notifications.warn('Use the Force skill not found.');
      return null;
    }

    try {
      const context = { actor, power, enhancements };

      if (!callPreRollHook(ROLL_HOOKS.PRE_FORCE_POWER, context)) {
        return { cancelled: true };
      }

      const enhancementEffects = await this._processEnhancements(actor, power, enhancements);

      const fpBonus = await this.promptForcePointUse(actor, 'Use the Force check');
      const fpSpent = fpBonus > 0;
      const total = skill.total + fpBonus;
      const formula = `1d20 + ${total}`;

      const fpMechanics = fpSpent && power.system.forcePointEffect
        ? this._parseFPMechanics(power.system.forcePointEffect)
        : {};

      const roll = await this._safeRoll(formula);
      if (!roll) {return null;}

      const d20 = roll.dice[0].results[0].result;

      const dcChart = power.system.dcChart || [];
      let resultTier = null;

      if (dcChart.length > 0) {
        const dcReduction = fpMechanics.dcReduction || 0;
        const adjustedTotal = roll.total + dcReduction;
        const sorted = [...dcChart].sort((a, b) => b.dc - a.dc);
        resultTier = sorted.find(tier => adjustedTotal >= tier.dc);
      }

      let damageResult = null;
      if (resultTier?.effect) {
        const bonusDice = fpMechanics.bonusDice || null;
        damageResult = await this._parsePowerDamage(resultTier.effect, bonusDice);

        if (enhancementEffects.damageMultiplier !== 1 && damageResult) {
          const originalTotal = damageResult.total;
          damageResult.total = Math.floor(damageResult.total * enhancementEffects.damageMultiplier);
          damageResult.enhancementApplied = true;
          damageResult.enhancementNote = `×${enhancementEffects.damageMultiplier} (${originalTotal} → ${damageResult.total})`;
        }
      }

      const parts = [];
      const halfLevel = getHalfCharacterLevel(actor);
      parts.push(`½ Level +${halfLevel}`);
      if (skill.trained) {parts.push(`Trained +5`);}
      if (skill.focused) {parts.push(`Skill Focus +5`);}
      const abilityMod = SchemaAdapters.getAbilityMod(actor, skill.selectedAbility);
      parts.push(`${skill.selectedAbility.toUpperCase()} ${abilityMod >= 0 ? '+' : ''}${abilityMod}`);
      if (skill.miscMod) {parts.push(`Misc ${skill.miscMod >= 0 ? '+' : ''}${skill.miscMod}`);}
      if (fpBonus) {parts.push(`FP +${fpBonus}`);}

      const result = {
        roll,
        d20,
        total: roll.total,
        resultTier,
        damageResult,
        fpSpent,
        fpMechanics,
        enhancementEffects
      };

      // Record in history
      RollHistory.record({
        roll,
        actor,
        type: 'forcePower',
        result: { powerName: power.name, resultTier: resultTier?.dc },
        context
      });

      const message = await SWSEChat.postRoll({
        roll,
        actor,
        flavor: `${power.name} — Use the Force`,
        flags: { 'foundryvtt-swse': { rollType: 'force', forcePowerId: power.id } },
        context: {
          type: 'force',
          label: power.name,
          itemId: power.id,
          itemName: power.name,
          dc: resultTier?.dc ?? power.system?.dc ?? null,
          passed: Boolean(resultTier),
          success: Boolean(resultTier),
          outcomeLabel: resultTier ? 'Resolved' : 'No Tier Reached',
          descriptor: power.system?.discipline ?? power.system?.descriptor ?? power.system?.descriptors?.[0] ?? 'light',
          descriptors: power.system?.descriptors ?? power.system?.tags ?? [power.system?.discipline].filter(Boolean),
          dcChart,
          baseBonus: total,
          forcePower: power,
          resultTier
        }
      });

      result.message = message;

      if (game.dice3d) {
        await game.dice3d.showForRoll(roll, game.user, true);
        if (damageResult?.roll) {
          await game.dice3d.showForRoll(damageResult.roll, game.user, true);
        }
      }

      callPostRollHook(ROLL_HOOKS.POST_FORCE_POWER, { ...context, result });

      return result;

    } catch (err) {
      swseLogger.error('Force power roll failed:', err);
      ui.notifications.error('Force power roll failed. Check console for details.');
      return null;
    }
  }
}

/* ============================================================================ */
/* CHAT BUTTON HANDLERS                                                         */
/* ============================================================================ */

// Chat button rendering is centralized in ChatInteractionBridge.
// Keep SWSERoll as the compatibility facade; do not register independent chat hooks here.

/* ============================================================================ */
/* GLOBAL EXPORTS                                                               */
/* ============================================================================ */

// Expose globally for macros
window.SWSERoll = SWSERoll;

// /swse roll ability: the command layer imports no roll module, so the roll owner binds its own runner. The pre-roll dialog is forced on;
// rollAbility returns null for a cancelled dialog (a failure also returns null, after warning the user).
registerCommandRoller('ability', async (actor, key) => ({ cancelled: (await SWSERoll.rollAbility(actor, key, { showDialog: true })) === null }));

// Export roll history and config for external use
export { RollHistory, ROLL_HOOKS };
