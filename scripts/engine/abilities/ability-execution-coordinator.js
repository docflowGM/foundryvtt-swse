/**
 * Ability Execution Coordinator
 *
 * SINGLE ENTRY POINT for actor ability registration at runtime.
 *
 * Current scope:
 * - PASSIVE execution model registration
 * - ACTIVE execution model registration
 * - ATTACK_OPTION execution model registration
 * - UNLOCK execution model registration
 * - PROGRESSION execution model registration
 * - FORCE_POWER execution model registration
 */

import { actorUsesResolvedSnapshot } from "/systems/foundryvtt-swse/scripts/species/species-variant-profile.js";
import { PassiveAdapter } from "./passive/passive-adapter.js";
import { ActiveAdapter } from "./active/active-adapter.js";
import { AttackOptionAdapter } from "./attack-option/attack-option-adapter.js";
import { UnlockAdapter } from "./unlock/unlock-adapter.js";
import { ProgressionAdapter } from "./progression/progression-adapter.js";
import { ForceAdapter } from "./force-power/force-power-adapter.js";
import { RuleCollector } from "/systems/foundryvtt-swse/scripts/engine/execution/rules/rule-collector.js";
import { SpeciesTraitPassiveAdapter } from "./passive/species-trait-passive-adapter.js";
import { PublishedRulePassiveAdapter } from "./passive/published-rule-passive-adapter.js";
import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";

export class AbilityExecutionCoordinator {

  static _actorAbilityRegistrationSignature(actor) {
    if (!actor) return null;
    const abilities = Array.from(actor?.items ?? [])
      .filter(item => ["talent", "feat", "species", "force-power"].includes(item?.type))
      .map(item => [
        item?.id ?? item?._id ?? 'no-id',
        item?.type ?? 'unknown',
        item?._stats?.modifiedTime ?? item?._source?._stats?.modifiedTime ?? item?.system?._version ?? '',
        item?.system?.executionModel ?? '',
        item?.system?.subType ?? '',
        item?.system?.abilityMeta?.version ?? ''
      ].join(':'))
      .sort()
      .join('|');

    // The species passive adapter's output depends on the selected publication as well as the species
    // name (snapshot-resolved actors skip the name-keyed sidecar), so the variant must be part of the key.
    const speciesState = JSON.stringify({
      race: actor?.system?.race ?? null,
      species: actor?.system?.species ?? null,
      variant: actor?.system?.speciesVariant?.id ?? actor?.flags?.['foundryvtt-swse']?.speciesVariant?.id ?? null,
      snapshot: actorUsesResolvedSnapshot(actor),
      publishedRules: actor?.flags?.['foundryvtt-swse']?.publishedRules ?? null
    });

    return [actor?.id ?? 'no-actor-id', actor?.type ?? 'actor', speciesState, abilities].join('|');
  }

  static _hasUsableRegistration(actor) {
    return !!actor
      && actor._passiveModifiers && typeof actor._passiveModifiers === 'object'
      && actor._passiveStateNotes && typeof actor._passiveStateNotes === 'object'
      && Array.isArray(actor._ruleTokens)
      && actor._unlockGrants && typeof actor._unlockGrants === 'object';
  }


  /**
   * Register all abilities on an actor at boot time.
   * Handles PASSIVE, ACTIVE, ATTACK_OPTION, UNLOCK, PROGRESSION, and FORCE_POWER execution models.
   *
   * CRITICAL LIFECYCLE SAFETY:
   * This method is called repeatedly (on updateActor, createItem, deleteItem, sheet open, etc.).
   * We MUST reset collections before rebuilding, not accumulate across cycles.
   *
   * If we don't reset:
   * - Open sheet: +1 modifier
   * - Close sheet: still +1
   * - Open again: +2 (WRONG - should still be +1)
   * - This cascades: every prepare cycle adds a layer
   *
   * Solution: Clear collections at start of each registration cycle.
   * This ensures deterministic state - we rebuild from scratch every time.
   *
   * @param {Object} actor - The actor document
   */
  static registerActorAbilities(actor) {
    const registrationSignature = this._actorAbilityRegistrationSignature(actor);
    if (registrationSignature
      && actor?._swseAbilityRegistrationSignature === registrationSignature
      && this._hasUsableRegistration(actor)) {
      return;
    }

    // ========================================
    // CRITICAL: Reset all ability collections
    // Ensures we rebuild from scratch, not accumulate
    // ========================================
    actor._passiveModifiers = {};
    actor._passiveStateNotes = {};
    actor._ruleTokens = [];
    actor._unlockGrants = { systemAccess: new Set(), proficiencies: { weapon: new Set(), armor: new Set(), exotic: new Set(), shield: new Set() }, skills: { training: new Set(), classSkills: new Set() } };
    // (Other execution models will add their resets here in future phases)

    // PHASE 4E: Create RuleCollector for this prepare cycle
    // Will aggregate all RULE entries and finalize into frozen snapshot
    const ruleCollector = new RuleCollector();

    const abilities = actor.items.filter(i =>
      ["talent", "feat", "species", "force-power"].includes(i.type)
    );

    for (const ability of abilities) {
      try {
        if (ability.system.executionModel === "PASSIVE") {
          PassiveAdapter.register(actor, ability, ruleCollector);
        } else if (ability.system.executionModel === "ACTIVE") {
          ActiveAdapter.register(actor, ability);
        } else if (ability.system.executionModel === "ATTACK_OPTION") {
          AttackOptionAdapter.register(actor, ability);
        } else if (ability.system.executionModel === "UNLOCK") {
          UnlockAdapter.register(actor, ability);
        } else if (ability.system.executionModel === "PROGRESSION") {
          ProgressionAdapter.register(actor, ability);
        } else if (ability.system.executionModel === "FORCE_POWER") {
          ForceAdapter.register(actor, ability);
        }
      } catch (err) {
        SWSELogger.warn(
          `[AbilityExecutionCoordinator] Skipping invalid ability ${ability?.name || ability?.id || 'unknown'} ` +
          `on ${actor?.name || 'actor'}: ${err?.message || err}`
        );
      }
    }

    // Also register PASSIVE abilities derived from the Species Ability Registry (data/species-traits.json).
    // This allows racial abilities to participate in the PASSIVE engine even when the actor stores race as a string
    // (system.race) rather than embedding a species item.
    SpeciesTraitPassiveAdapter.registerFromActor(actor, ruleCollector);
    // Published stock-creature rules carried as data (flags.foundryvtt-swse.publishedRules), e.g. "cannot be Flanked".
    PublishedRulePassiveAdapter.registerFromActor(actor, ruleCollector);

    // PHASE 4E: Finalize rule collection into frozen snapshots
    ruleCollector.finalize(actor);
    if (registrationSignature) actor._swseAbilityRegistrationSignature = registrationSignature;
  }
}
