/**
 * SWSE Initiative Tie Resolution Engine (V2 Consolidated)
 *
 * Implements SWSE rules for initiative ties:
 *   1. Higher initiative modifier wins.
 *   2. If still tied, reroll between tied combatants only.
 *
 * Also provides actor-level methods for:
 *   - Rolling initiative (with optional Force Point bonus)
 *   - Taking 10 on initiative
 *   - Applying results to the Combat Tracker
 */

import { RollCore } from "/systems/foundryvtt-swse/scripts/engine/roll/roll-core.js";
import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";
import { swseLogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { getEffectiveVehicleInitiative } from "/systems/foundryvtt-swse/scripts/domain/vehicles/vehicle-published-derived.js";
import { SchemaAdapters } from "/systems/foundryvtt-swse/scripts/utils/schema-adapters.js";

function numeric(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function getActorInitiativeSkillTotal(actor) {
  // Source-backed vehicles roll their printed Initiative, not a character-style Dex formula.
  const printed = getEffectiveVehicleInitiative(actor);
  if (printed !== null) return printed;
  const derivedSkills = actor?.system?.derived?.skills;
  const fromList = Array.isArray(derivedSkills?.list)
    ? derivedSkills.list.find(row => row?.key === 'initiative')
    : null;
  const candidates = [
    derivedSkills?.initiative?.total,
    fromList?.total,
    actor?.system?.derived?.initiative?.total,
    actor?.system?.derived?.initiative?.skillTotal,
    actor?.system?.skills?.initiative?.total,
    actor?.system?.skills?.initiative?.value
  ];
  for (const value of candidates) {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }

  const skill = actor?.system?.skills?.initiative ?? {};
  const abilityKey = skill.selectedAbility || skill.ability || 'dex';
  // SchemaAdapters.getAbilityMod() is the canonical ability-modifier
  // authority (docs/systems/ABILITY_SCHEMA_AUTHORITY.md): derived data
  // first, then reconstruction from system.attributes, and system.abilities
  // only as a last-resort compatibility fallback for an actor with no
  // system.attributes at all. The previous inline expression here skipped
  // straight from system.derived.attributes to the legacy system.abilities
  // mirror, never trying system.attributes[abilityKey].base in between.
  const abilityMod = numeric(SchemaAdapters.getAbilityMod(actor, abilityKey), 0);
  const halfLevel = numeric(actor?.system?.derived?.identity?.halfLevel, Math.floor(numeric(actor?.system?.level, 1) / 2));
  return abilityMod
    + halfLevel
    + (skill.trained ? 5 : 0)
    + (skill.focused ? 5 : 0)
    + numeric(skill.miscMod, 0);
}

function getInitiativeFormulaBonus(actor, options = {}) {
  return getActorInitiativeSkillTotal(actor)
    + numeric(options.customModifier, 0)
    + numeric(options.situationalBonus, 0)
    + numeric(options.modifier, 0);
}

export class SWSEInitiative {

  /* ------------------------------------------------------------------ */
  /* TIE RESOLUTION                                                      */
  /* ------------------------------------------------------------------ */

  /**
   * Resolve all initiative ties in the given combat.
   * Step 1: Group combatants sharing the same initiative value.
   * Step 2: Within each group, higher modifier breaks the tie.
   * Step 3: If modifiers are also equal, reroll between those combatants.
   * @param {Combat} combat
   */
  static async resolveTies(combat) {
    const tiedGroups = this._findTies(combat);

    for (const group of tiedGroups) {
      if (group.length < 2) continue;

      group.sort((a, b) => this._getInitMod(b) - this._getInitMod(a));

      const mods = group.map(c => this._getInitMod(c));
      const uniqueMods = new Set(mods);

      // RAW: same total initiative -> higher initiative modifier acts first.
      // Foundry tracker sorts numerically, so we apply a tiny fractional
      // tiebreaker when modifiers differ while preserving the visible total.
      if (uniqueMods.size > 1) {
        await this._applyModifierTieBreakers(group, combat);
        continue;
      }

      // Still tied on total and modifier: reroll only the tied combatants.
      await this._rerollBetween(group, combat);
    }
  }

  /**
   * Find groups of combatants that share the same initiative value.
   * @param {Combat} combat
   * @returns {Array<Combatant[]>} Groups with 2+ members sharing initiative.
   */
  static _findTies(combat) {
    const groups = {};

    for (const c of combat.combatants) {
      if (c.initiative == null) continue;
      const key = String(Math.trunc(Number(c.initiative)));
      if (!groups[key]) groups[key] = [];
      groups[key].push(c);
    }

    return Object.values(groups).filter(g => g.length > 1);
  }


  /**
   * Apply tiny deterministic fractional offsets so higher initiative
   * modifiers sort first when the rolled total is tied.
   * @param {Combatant[]} combatants
   * @param {Combat} combat
   */
  static async _applyModifierTieBreakers(combatants, combat) {
    const updates = combatants.map((combatant, index) => {
      const base = Math.trunc(Number(combatant.initiative ?? 0));
      const mod = this._getInitMod(combatant);
      const offset = (mod / 1000) - (index / 1000000);
      return { _id: combatant.id, initiative: Number((base + offset).toFixed(6)) };
    });

    if (updates.length) {
      await combat.updateEmbeddedDocuments('Combatant', updates);
    }
  }

  /**
   * Reroll initiative between a set of still-tied combatants.
   * Each gets a fresh 1d20 + mod; results replace their current initiative.
   * @param {Combatant[]} combatants
   * @param {Combat} combat
   */
  static async _rerollBetween(combatants, combat) {
    let resolved = false;

    while (!resolved) {
      const updates = [];
      const totals = [];

      for (const c of combatants) {
        const mod = this._getInitMod(c);
        const formula = `1d20 + ${mod}`;
        const rollResult = await RollCore.executeFormula({
          formula,
          actor: c.actor ?? null,
          domain: 'initiative.tie-breaker',
          rollData: c.actor?.getRollData?.() ?? {},
          context: { combatantId: c.id }
        });
        if (!rollResult.success || !rollResult.roll) continue;
        updates.push({ _id: c.id, initiative: rollResult.roll.total });
        totals.push(rollResult.roll.total);
      }

      if (updates.length) {
        await combat.updateEmbeddedDocuments('Combatant', updates);
      }

      resolved = new Set(totals).size === totals.length;
    }
  }

  /**
   * Get the canonical initiative modifier for a combatant's actor.
   * @param {Combatant} combatant
   * @returns {number}
   */
  static _getInitMod(combatant) {
    return getActorInitiativeSkillTotal(combatant.actor);
  }

  /* ------------------------------------------------------------------ */
  /* ACTOR-LEVEL INITIATIVE METHODS                                      */
  /* ------------------------------------------------------------------ */

  /**
   * Roll initiative for an actor via RollCore and apply to Combat Tracker.
   * Optionally spend a Force Point for a bonus die.
   *
   * @param {Actor} actor
   * @param {object} [options]
   * @param {boolean} [options.useForce=false]  Spend a Force Point on the roll.
   * @returns {Object} Structured initiative result { roll, total, usedForce, forceBonus, baseMod }
   */
  static async rollInitiative(actor, options = {}) {
    if (!actor) return { success: false, error: 'No actor provided' };

    const checkMode = String(options.checkMode ?? options.mode ?? 'roll').toLowerCase();
    if (checkMode === 'take20') {
      ui?.notifications?.warn?.('Take 20 is not allowed on Initiative rolls.');
      return { success: false, error: 'Take 20 is not allowed on Initiative rolls.' };
    }

    const initiativeBonus = getInitiativeFormulaBonus(actor, options);
    const isTake10 = checkMode === 'take10';

    // === UNIFIED ROLL EXECUTION via RollCore ===
    // Initiative is a SWSE skill. Use the already-derived Initiative skill total
    // as the base bonus so trained/focused/misc/half-level/talent substitutions
    // hydrate exactly like the Skills tab and Quick Stats panel.
    const rollResult = await RollCore.execute({
      actor,
      domain: 'initiative',
      baseBonus: initiativeBonus,
      rollOptions: {
        baseDice: '1d20',
        useForce: !isTake10 && (options.useForce || options.useForcePoint || false),
        isTakeX: isTake10,
        takeXValue: 10
      },
      rollData: actor?.getRollData?.() ?? {},
      context: {
        ...(options.context ?? {}),
        type: 'initiative',
        skillKey: 'initiative',
        checkMode: isTake10 ? 'take10' : 'roll',
        customModifier: numeric(options.customModifier, 0),
        situationalBonus: numeric(options.situationalBonus, 0),
        rollNote: options.rollNote ?? ''
      }
    });

    if (!rollResult.success) {
      swseLogger.error('[SWSEInitiative] Roll execution failed:', rollResult.error);
      return rollResult;
    }

    const total = rollResult.finalTotal;
    const forceBonus = rollResult.forcePointBonus || 0;
    const usedForce = forceBonus > 0;

    // RollCore.execute() already spent the Force Point (via
    // ForcePointSpendCoordinator/ActorEngine.spendForcePoints) as part of
    // rolling the bonus die above. Do not spend it again here — this used to
    // be a compensating ad hoc actor.update() that predated RollCore actually
    // paying for its own bonus, and now double-spends.

    let chatRoll = rollResult.roll;
    if (!chatRoll && rollResult.isTakeX) {
      chatRoll = await new Roll(rollResult.formula).evaluate({ async: true });
    }

    let message = null;
    if (chatRoll) {
      message = await SWSEChat.postRoll({
        roll: chatRoll,
        actor,
        flavor: isTake10 ? `${actor.name} Takes 10 on Initiative!` : `${actor.name} Reacts!`,
        rollMode: options.rollMode || null,
        flags: { 'foundryvtt-swse': { rollType: 'initiative', checkMode: isTake10 ? 'take10' : 'roll' }, core: { initiativeRoll: true } },
        context: {
          type: 'initiative',
          label: isTake10 ? 'Initiative — Take 10' : 'Initiative',
          skillKey: 'initiative',
          checkMode: isTake10 ? 'take10' : 'roll',
          baseBonus: initiativeBonus,
          forceBonus,
          usedForce,
          customModifier: numeric(options.customModifier, 0),
          situationalBonus: numeric(options.situationalBonus, 0),
          totalLabel: 'Init',
          typeChipLabel: 'Initiative',
          sourceElement: options.sourceElement ?? null,
          companionSource: options.companionSource ?? null,
          sheet: options.sheet ?? null,
          showRollCompanion: options.showRollCompanion !== false
        }
      });
    }

    await this._applyInitiativeToCombat(actor, total);

    return {
      success: true,
      roll: chatRoll,
      total,
      usedForce,
      forceBonus,
      baseMod: initiativeBonus,
      checkMode: isTake10 ? 'take10' : 'roll',
      message,
      chatPosted: Boolean(message)
    };
  }

  /**
   * Take 10 on initiative: result = 10 + modifier via RollCore
   * @param {Actor} actor
   */
  static async take10Initiative(actor, options = {}) {
    return this.rollInitiative(actor, { ...options, checkMode: 'take10', useForce: false, useForcePoint: false });
  }

  /**
   * Apply a computed initiative value to this actor's combatant in the
   * active Combat Tracker, then run tie resolution.
   * @param {Actor} actor
   * @param {number} value
   */
  static async _applyInitiativeToCombat(actor, value) {
    const combat = game.combat;
    if (!combat) return;

    let combatant = combat.combatants.find(c => c.actorId === actor.id);
    if (!combatant) {
      const created = await combat.createEmbeddedDocuments('Combatant', [{
        actorId: actor.id,
        tokenId: actor.token?.id ?? null,
        sceneId: canvas.scene?.id ?? null
      }]);
      combatant = created?.[0] ?? combat.combatants.find(c => c.actorId === actor.id);
    }

    if (!combatant) return;

    await combat.setInitiative(combatant.id, Number(value));
    await this.resolveTies(combat);
  }
}
