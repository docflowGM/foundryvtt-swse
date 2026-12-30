
function currentCombatEncounterId() {
  return game?.combat?.started && game.combat?.id ? game.combat.id : 'out-of-combat';
}

function weaponMatchesId(weapon, id) {
  if (!weapon || !id) return false;
  return String(weapon.id ?? weapon._id ?? '') === String(id);
}

function rapidAlchemyState(actor) {
  const state = actor?.getFlag?.('foundryvtt-swse', 'rapidAlchemy') ?? null;
  if (!state || state.encounterId !== currentCombatEncounterId()) return null;
  return state;
}

async function clearRapidAlchemyDamageBonus(actor, weapon) {
  const state = rapidAlchemyState(actor);
  if (!state?.sacrificePending || !weaponMatchesId(weapon, state.weaponId)) return;
  await ActorEngine.updateActorFlags(actor, 'foundryvtt-swse', 'rapidAlchemy', { ...state, sacrificePending: false, consumedAt: Date.now() }, { recalc: false });
}

import { swseLogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { AbilityEngine } from "/systems/foundryvtt-swse/scripts/engine/abilities/AbilityEngine.js";
import { RollEngine } from "/systems/foundryvtt-swse/scripts/engine/roll-engine.js";
import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";
import { mergeCombatWorkflowContextIntoRollOptions, summarizeCombatWorkflowContext } from "/systems/foundryvtt-swse/scripts/engine/combat/workflow/combat-context-serializer.js";
import { buildDamagePacket, resolveDamagePacketType } from "/systems/foundryvtt-swse/scripts/engine/combat/damage-packet-builder.js";
import { damageTypesFromContext, physicalDamageTypesOf } from "/systems/foundryvtt-swse/scripts/engine/combat/damage-type-rules.js";
import { collectDamageDieRerollDeclarations, rerollDamageDice } from "/systems/foundryvtt-swse/scripts/engine/combat/damage-die-reroll.js";
import { resolveDamageComposition, buildDamageFormula } from "/systems/foundryvtt-swse/scripts/engine/combat/combat-roll-math.js";
import { isNpcStatblockMode } from "/systems/foundryvtt-swse/scripts/actors/npc/npc-mode-adapter.js";
import { isAreaAttack } from "/systems/foundryvtt-swse/scripts/engine/combat/combat-stat-rules.js";
import { WeaponRuntimeError, reportWeaponRuntimeError } from "/systems/foundryvtt-swse/scripts/items/weapon-runtime/errors.js";
import { resolveCanonicalDamage } from "/systems/foundryvtt-swse/scripts/items/weapon-runtime/attack-consumer.js";
import { isVehicleManagedWeaponItem } from "/systems/foundryvtt-swse/scripts/domain/vehicles/vehicle-weapon-damage.js";
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { DialogPort } from "/systems/foundryvtt-swse/scripts/utils/ui-ports.js";
import { isDamageRefused, damageRefusedMessage, DAMAGE_REFUSED_TEXT } from "/systems/foundryvtt-swse/scripts/utils/damage-refusal.js";

/**
 * Roll damage for a SWSE weapon/power.
 * Handles:
 *  - Complete SWSE damage math
 *  - Talent-based damage bonuses (Sneak Attack, Skirmisher, etc.)
 *  - Active Effects (Actor.applyDamage handles thresholds)
 *
 * @param {Actor} actor - The attacking actor
 * @param {Item} weapon - The weapon used
 * @param {Object} context - Optional context {target, isCritical, aimedThisTurn}
 */
export async function rollDamage(actor, weapon, context = {}) {
  let rollContext = mergeCombatWorkflowContextIntoRollOptions(context, context?.combatContext ?? context?.workflowContext ?? null);
  let workflowContext = summarizeCombatWorkflowContext(rollContext.combatContext ?? rollContext.workflowContext ?? rollContext, {
    actor,
    weapon,
    target: rollContext.target,
    isCritical: rollContext.isCritical === true,
    critMultiplier: rollContext.critMultiplier,
    damageMode: rollContext.damageMode ?? null,
    damageType: rollContext.damageType ?? null,
    damageTypes: damageTypesFromContext({ weapon, workflowContext: rollContext.combatContext ?? rollContext.workflowContext ?? null, options: rollContext }).expanded,
    damageComponents: rollContext.damageComponents ?? rollContext.combatContext?.damage?.damageComponents ?? rollContext.workflowContext?.damage?.damageComponents ?? [],
    isStun: rollContext.stun === true || rollContext.damageMode === 'stun',
    isIon: rollContext.ion === true,
    contextTags: rollContext.damageMode === 'stun' || rollContext.stun === true ? ['stun'] : []
  });
  if (!actor || !weapon) {
    ui.notifications.error('Missing actor or weapon for damage roll.');
    return null;
  }

  // Statblock NPCs can roll printed damage formula until explicitly leveled.
  {
    const flatFormula = npcStatblockFlatDamageFormula(actor, weapon);
    if (flatFormula) {
      const roll = await RollEngine.safeRoll(flatFormula);
      if (roll) {
        roll.swseDamageFormula = flatFormula;
        if (rollContext.suppressChat !== true) {
          await SWSEChat.postRoll({
          roll,
          actor,
          flavor: `${actor.name} — ${weapon.name} Damage`,
          flags: { 'foundryvtt-swse': { damageRoll: true, weaponId: weapon.id, workflowContext } },
          context: { type: 'damage', weaponId: weapon.id, weapon, workflowContext, damageType: resolveDamagePacketType({ weapon, workflowContext, options: rollContext }), damageTypes: damageTypesFromContext({ weapon, workflowContext, options: rollContext }).expanded, damageComponents: rollContext.damageComponents ?? workflowContext?.damage?.damageComponents ?? [] }
        });
      }
      return roll;
    }
  }
  }


  // Canonical Damage SSOT (combat-roll-math.js): resolveDamageComposition()
  // is the single authority for every dice-shaped and additive damage
  // contribution (base dice, die-size steps, extra weapon dice, ½ level/
  // ability/enhancement/rage/effect-intent/combat-option/scoped-feat,
  // talent dice, Force Item/Inquisition dice, critical multiplier and
  // critical-only bonus formula). This orchestration wrapper's job is only
  // to gather workflow context, call composition + buildDamageFormula(),
  // roll it, and post/consume state — it no longer computes any damage
  // term itself. This is the actual fix for the confirmed live bug where
  // Deadeye/Burst Fire/Mighty Swing/Rapid Shot/Rapid Strike/unarmed
  // die-step contributions were silently dropped on this exact path.
  // Phase 5D-C: resolve the canonical damage definition of the attack form actually selected (carried in the workflow
  // context from the attack roll, or explicit ids) BEFORE composing anything. Invalid identity/selection/damage mode/
  // payload fails closed here -- never the default profile; a form with no ordinary damage is refused, not invented.
  const composed = composeWeaponDamage(actor, weapon, rollContext, workflowContext, context);
  if (composed.refusal) {
    if (composed.refusal.error) {
      reportWeaponRuntimeError(composed.refusal.error, { notify: false });
      ui.notifications.error(`Damage could not be resolved: ${composed.refusal.error.message}`);
    } else ui.notifications.warn(composed.refusal.message);
    return null;
  }
  rollContext = composed.rollContext;
  workflowContext = composed.workflowContext;
  const { canonicalDamage, composition, formula } = composed;
  const fpBonus = rollContext.fpBonus || 0;
  const customModifier = rollContext.customModifier || 0;

  const roll = await globalThis.SWSE.RollEngine.safeRoll(formula);
  if (roll) {
    roll.swseDamageFormula = formula;
    // Amendment 02 Part 1: declared damage-die rerolls (Assured Attack) are OPTIONAL: the player/GM must choose to reroll after seeing the dice.
    // Inert without a declaration; a declared choice (rollContext.declareDamageDieReroll) skips the prompt; headless/cancelled means keep the original.
    const damageRerolls = collectDamageDieRerollDeclarations(actor);
    if (damageRerolls.length) {
      await rerollDamageDice(roll, {
        declarations: damageRerolls,
        choose: async ({ dice, lowest, source }) => {
          if (rollContext.declareDamageDieReroll === true) return true;
          if (rollContext.declareDamageDieReroll === false || rollContext.suppressChat === true) return false;
          try {
            return (await DialogPort.confirm({
              title: source ?? 'Reroll damage die',
              content: `<p>${source ?? 'Reroll'}: your damage dice are ${dice.join(', ')}. Reroll the lowest die (${lowest})? You must keep the second result, even if it is worse.</p>`,
              defaultYes: false
            })) === true;
          } catch (_err) { return false; }
        },
        rollDie: async (faces) => (await globalThis.SWSE.RollEngine.safeRoll(`1d${faces}`))?.total,
        context: { hit: rollContext.hit ?? rollContext.isHit, isHit: rollContext.isHit }
      });
    }
  }

  // Build flavor text with breakdown
  let flavor = `${weapon.name} Damage`;
  if (rollContext.isCritical) {
    flavor += ` [CRITICAL]`;
  }
  if (composition.dice.talentBreakdown.length > 0) {
    flavor += ` (${composition.dice.talentBreakdown.join(', ')})`;
  }
  if (roll?.swseDamageDiceOriginal) {
    const o = roll.swseDamageDiceOriginal;
    flavor += ` [${o.source ?? 'Reroll'}: lowest die ${o.original} rerolled to ${o.replacement}, second result kept]`;
  }
  if (fpBonus !== 0) {
    flavor += ` [FP: +${fpBonus}]`;
  }
  if (customModifier !== 0) {
    flavor += ` [Mod: ${customModifier >= 0 ? '+' : ''}${customModifier}]`;
  }

  // Show notifications for talent bonuses
  for (const notification of composition.talentNotifications) {
    ui.notifications.info(notification);
  }

  // P6C-2C: the damage TYPE of a vehicle-managed weapon (the printed "ion" of a published group, Core pp. 159-160) comes from
  // its vehicle authority through the composition, so the card -- and the packet built from it -- carries the type the
  // source states, never the Item's own fields.
  const authorityType = isVehicleManagedWeaponItem(weapon) ? (composition.damageTypes?.[0] ?? null) : null;
  const packetOptions = authorityType ? { ...rollContext, damageType: authorityType } : rollContext;

  if (rollContext.suppressChat !== true) {
    await SWSEChat.postRoll({
      roll,
      actor,
      flavor,
      flags: { 'foundryvtt-swse': { damageRoll: true, weaponId: weapon.id, workflowContext } },
      context: {
        type: 'damage',
        weaponId: weapon.id,
        weapon,
        isCritical: rollContext.isCritical === true,
        critMultiplier: composition.critical.multiplier,
        workflowContext,
        target: rollContext.target ?? null,
        targetContext: rollContext.targetContext ?? null,
        damageType: resolveDamagePacketType({ weapon, workflowContext, options: packetOptions }),
        damageTypes: damageTypesFromContext({ weapon, workflowContext, options: packetOptions }).expanded,
        damageComponents: rollContext.damageComponents ?? workflowContext?.damage?.damageComponents ?? []
      }
    });
  }

  // Phase 5D-E: profile-owned damage riders (canonical damageComponents beyond the primary component) are SEPARATE damage events:
  // rolled from their own dice (no ability/half-level/critical modifiers), typed by the canonical component, and posted as their
  // own damage card that flows through the unchanged Apply Damage -> DamagePacket path with its own receipt.
  if (roll && canonicalDamage.source === 'canonical' && rollContext.suppressChat !== true) {
    for (const rider of canonicalDamage.damageShape?.riders ?? []) {
      await postDamageRider({ actor, weapon, rider, workflowContext, rollContext, canonicalDamage, critical: { isCritical: rollContext.isCritical === true && !isCanonicalAreaAttack(canonicalDamage, weapon, rollContext), multiplier: composition.critical.multiplier } });
    }
  }

  await clearRapidAlchemyDamageBonus(actor, weapon);

  return roll;
}

/**
 * Phase 5D-G: is this damage roll an area attack? A canonical weapon uses its SELECTED form's area shape (a single-target profile of
 * an area-capable weapon is not an area attack; an area profile/payload is) plus an explicit area flag on the workflow; legacy weapons
 * keep the Item-projection rule.
 */
function isCanonicalAreaAttack(canonicalDamage, weapon, rollContext) {
  if (canonicalDamage?.source !== 'canonical') return isAreaAttack(weapon, rollContext);
  const flagged = rollContext.areaAttack === true || rollContext.isAreaAttack === true || rollContext.workflowContext?.attack?.isArea === true || rollContext.combatContext?.attack?.isArea === true;
  return flagged || canonicalDamage.areaShape?.isArea === true;
}

async function postDamageRider({ actor, weapon, rider, workflowContext, rollContext, canonicalDamage, critical = { isCritical: false, multiplier: 1 } }) {
  const formula = rider.damage?.formula ?? null;
  if (typeof formula !== 'string' || !/^\d+d\d+([+-]\d+)?$/.test(formula.replace(/\s+/g, ''))) return null;
  // Core Rulebook: a critical hit deals double damage, with no exception for a rider that is part of the attack's damage (e.g. the
  // Neuronic Whip's 1d4 slashing). The rider stays its own typed component/card but takes the same critical multiplier.
  const critMult = critical.isCritical && critical.multiplier > 1 ? critical.multiplier : 1;
  const plain = formula.replace(/\s+/g, '');
  const riderFormula = critMult > 1 ? `(${plain}) * ${critMult}` : plain;
  const riderRoll = await globalThis.SWSE.RollEngine.safeRoll(riderFormula);
  if (!riderRoll) return null;
  riderRoll.swseDamageFormula = riderFormula;
  const types = [...(rider.damageTypes ?? [])];
  const baseCtx = workflowContext ?? {};
  const riderWorkflow = summarizeCombatWorkflowContext({
    ...baseCtx,
    contextTags: (baseCtx.contextTags ?? []).filter((t) => t !== 'stun'),
    attack: { ...(baseCtx.attack ?? {}), damageMode: 'normal', isStun: false },
    damage: { ...(baseCtx.damage ?? {}), damageMode: 'normal', isStun: false, damageType: types[0] ?? null, damageTypes: types, damageComponents: [], crit: critMult > 1, ...(critMult > 1 ? { critMultiplier: critMult } : {}) },
    // the rider card never re-executes the main card's CT/stun records (they execute once, on the main damage card)
    special: { ...(baseCtx.special ?? {}), records: undefined, riders: { [rider.componentId]: { total: riderRoll.total, formula: riderFormula, types } } }
  }, { damageMode: 'normal', isStun: false, damageType: types[0] ?? undefined, damageTypes: types });
  await SWSEChat.postRoll({
    roll: riderRoll,
    actor,
    flavor: `${weapon.name} — ${rider.componentId} (separate damage, ${types.join(' / ') || 'untyped'})${critMult > 1 ? ' [CRITICAL]' : ''}`,
    flags: { 'foundryvtt-swse': { damageRoll: true, damageRider: true, riderOf: weapon.id, weaponId: weapon.id, workflowContext: riderWorkflow } },
    context: {
      type: 'damage', weaponId: weapon.id, weapon, isCritical: critMult > 1, critMultiplier: critMult, workflowContext: riderWorkflow,
      target: rollContext.target ?? null, targetContext: rollContext.targetContext ?? null,
      damageType: types[0] ?? 'normal', damageTypes: types, damageComponents: []
    }
  });
  return riderRoll;
}

/**
 * Roll damage with full combat integration.
 * Includes talent damage bonuses and applies post-damage effects.
 *
 * @param {Actor} actor - The attacking actor
 * @param {Item} weapon - The weapon used
 * @param {Actor} target - The target actor (for post-damage effects)
 * @param {Object} context - {isCritical, aimedThisTurn}
 */
export async function rollDamageWithEffects(actor, weapon, target, context = {}) {
  const roll = await rollDamage(actor, weapon, { ...context, target });
  if (!roll) {return null;}

  // Per-target bookkeeping when there is a target
  if (target) {
    // Track last attack target for Skirmisher
    await ActorEngine.updateActorFlags(actor, 'foundryvtt-swse', 'lastAttackTarget', target.id, { recalc: false });

    // Mark sneak attack as used this round
    const abilityPanel = AbilityEngine.getCardPanelModelForActor(actor);
    if (abilityPanel.all?.some(a => a.id === 'sneak-attack')) {
      await ActorEngine.updateActorFlags(actor, 'foundryvtt-swse', 'sneakAttackUsedThisRound', true, { recalc: false });
    }
  }

  return roll;
}

/**
 * Roll generic damage (powers, hazards, GM tools)
 */
export async function rollDamageGeneric(actor, formula = '1d6', label = 'Damage') {
  if (!actor) {
    ui.notifications.warn('No actor available for damage roll.');
    return null;
  }

  const roll = await globalThis.SWSE.RollEngine.safeRoll(formula);

  await SWSEChat.postRoll({
    roll,
    actor,
    flavor: `${label} (${formula})`,
    context: { type: 'damage', label }
  });

  return roll;
}

/**
 * Apply damage to an Actor via SWSEActorBase.applyDamage().
 * NO DIRECT HP MANIPULATION ANYMORE.
 */
export async function applyDamage(token, amount, options = {}) {
  const actor = token?.actor;

  if (!actor) {
    ui.notifications.warn('No actor found on token.');
    return null;
  }

  if (typeof amount !== 'number') {
    ui.notifications.error('Damage amount must be a number.');
    return null;
  }

  try {
    const result = await actor.applyDamage(amount, options); // Uses your new CT + threshold logic
    // AMEND-28 owner correction: a refused / adjudication-required result is never announced as landed damage.
    if (isDamageRefused(result) || result?.success === false) ui.notifications.warn(damageRefusedMessage(actor.name));
    else ui.notifications.info(`${actor.name} takes ${result?.applied ?? amount} damage!`);
  } catch (err) {
    swseLogger.error(err);
    ui.notifications.error('Failed to apply damage.');
  }

  return actor;
}

/**
 * Roll damage + Apply damage in one step (optional helper)
 */
export async function rollAndApplyDamage(actor, weapon, token, context = {}) {
  const target = token?.actor ?? context?.target ?? context?.targetActor ?? null;
  const rollContext = { ...context, target };
  const roll = await rollDamage(actor, weapon, rollContext);
  if (!roll) {return null;}

  if (!target) {
    await applyDamage(token, roll.total);
    return roll;
  }

  const workflowContext = rollContext.combatContext ?? rollContext.workflowContext ?? rollContext;
  const packet = buildDamagePacket({
    attacker: actor,
    target,
    weapon,
    roll,
    amount: roll.total,
    workflowContext,
    options: rollContext
  });

  const { DamageSystem } = await import('/systems/foundryvtt-swse/scripts/combat/damage-system.js');
  await DamageSystem.applyPacketToActor(target, packet);
  return roll;
}

/** Statblock NPC printed damage formula (an NPC in statblock mode whose weapon carries a flat formula), else null. Shared by rollDamage and the Combat Loadout Preview. */
export function npcStatblockFlatDamageFormula(actor, weapon) {
  if (!(actor?.type === 'npc' && isNpcStatblockMode(actor))) return null;
  const npc = weapon?.flags?.['foundryvtt-swse']?.npc;
  const flatFormula = npc?.flatDamageFormula;
  return npc?.useFlat === true && typeof flatFormula === 'string' && flatFormula.trim() ? flatFormula : null;
}

/**
 * Weapon damage COMPOSITION (no dice, no chat, no notifications, no state): resolves the selected canonical damage definition, composes it
 * through the one damage authority and builds the damage formula. rollDamage() below and the read-only Combat Loadout Preview both call
 * THIS function, so a displayed formula can never diverge from the formula that is actually rolled.
 * @returns {{refusal:{error?:Error, message?:string}}|{canonicalDamage:object, composition:object, formula:string, rollContext:object, workflowContext:object}}
 */
export function composeWeaponDamage(actor, weapon, rollContext, workflowContext, context = rollContext) {
  let canonicalDamage;
  try {
    canonicalDamage = resolveCanonicalDamage(weapon, { ...rollContext, actor });
  } catch (err) {
    if (!(err instanceof WeaponRuntimeError)) throw err;
    return { refusal: { error: err } };
  }
  if (canonicalDamage.source === 'canonical') {
    if (canonicalDamage.status === 'no-damage' || canonicalDamage.status === 'special') {
      return { refusal: { message: `${weapon.name}: the selected attack form has no ordinary damage roll (${canonicalDamage.reason}).` } };
    }
    // Phase 5D-E native-stun: the structured stun capability makes stun the effective mode even when the caller never said so
    // (e.g. a Damage roll started from the sheet); the workflow context/packet type must agree with the dice that were resolved.
    if (canonicalDamage.damageMode === 'stun' && rollContext.damageMode !== 'stun') {
      rollContext = { ...rollContext, damageMode: 'stun', stun: true };
      workflowContext = summarizeCombatWorkflowContext(workflowContext, { damageMode: 'stun', isStun: true, contextTags: ['stun'] });
    }
    // canonical structured damage types (never description text); an explicit caller-supplied type still wins
    const types = canonicalDamage.damageTypes;
    const explicitType = context.damageType ?? null;
    rollContext = {
      ...rollContext,
      // Phase 5D-F: option gating at damage time (Burst Fire / Deadeye / Rapid Shot dice) uses the SELECTED form's branch, like the attack side
      attackType: rollContext.attackType ?? canonicalDamage.runtime.branch ?? undefined,
      damageType: canonicalDamage.damageMode === 'stun' ? 'stun'
        : explicitType ?? canonicalDamage.selectedDamageType ?? (canonicalDamage.requiresDamageTypeSelection ? rollContext.damageType : (types[0] ?? rollContext.damageType)),
      // A class-granted unarmed stun mode must never retain a stale physical
      // damage-type array carried from the weapon's normal form.
      damageTypes: canonicalDamage.damageMode === 'stun' ? ['stun']
        : Array.isArray(context.damageTypes) && context.damageTypes.length ? context.damageTypes : (types.length ? [...types] : rollContext.damageTypes)
    };
    // D-016: record the physical subtype(s) this attack form deals ("and": all; "or": the chosen one only) for type-specific protections
    const physical = physicalDamageTypesOf(canonicalDamage, explicitType);
    workflowContext = summarizeCombatWorkflowContext(workflowContext, { physicalDamageTypes: physical.types, physicalDamageTypeResolved: physical.resolved });
  }
  const compositionContext = { ...rollContext, weapon, canonicalDamage, forceTwoHanded: rollContext.twoHanded || false };
  const composition = resolveDamageComposition(actor, weapon, compositionContext);
  // AMEND-40: an unsettled ability term is the GM's question, never a rolled total
  if (composition.abilityUnresolved) return { refusal: { message: `${weapon.name}: damage not rolled. ${composition.abilityUnresolved.gmDecides.join(' ')}. GM adjudicates.`, abilityUnresolved: composition.abilityUnresolved } };

  // Add Force Point bonus if present
  const fpBonus = rollContext.fpBonus || 0;
  // Add custom modifier if present
  const customModifier = rollContext.customModifier || 0;

  const formula = buildDamageFormula(composition, {
    extraTerms: [fpBonus !== 0 ? fpBonus : null, customModifier !== 0 ? customModifier : null],
    isAreaAttack: isCanonicalAreaAttack(canonicalDamage, weapon, rollContext)
  });

  return { canonicalDamage, composition, formula, rollContext, workflowContext };
}
