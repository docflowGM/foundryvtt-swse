/**
 * Published-rule passive adapter (stock creature traits).
 *
 * Some published creatures and droids state a boolean rule in their stat block
 * (for example "cannot be Flanked") but have no talent or species item to carry
 * it. Their records carry it as DATA:
 *
 *   flags['foundryvtt-swse'].publishedRules = [
 *     { type: 'CANNOT_BE_FLANKED', trait: 'Defensive Awareness', sourceText: '...' }
 *   ]
 *
 * This adapter registers each valid entry as a PASSIVE/RULE pseudo-ability through
 * the existing PassiveAdapter, so the existing RuleCollector / ResolutionContext
 * snapshot is the single reader (same path as Uncanny Dodge II). It never matches
 * on an actor name and never parses free text. An entry with an unknown rule type
 * or one that needs parameters is ignored, not guessed.
 */
import { PassiveAdapter } from "/systems/foundryvtt-swse/scripts/engine/abilities/passive/passive-adapter.js";
import { PASSIVE_SUBTYPES } from "/systems/foundryvtt-swse/scripts/engine/abilities/passive/passive-types.js";
import { isValidRule } from "/systems/foundryvtt-swse/scripts/engine/execution/rules/rule-enum.js";
import { getRuleDefinition } from "/systems/foundryvtt-swse/scripts/engine/execution/rules/rule-definitions.js";

export class PublishedRulePassiveAdapter {
  /** The declared entries on an actor (data only; never mutates). */
  static getPublishedRules(actor) {
    const list = actor?.flags?.['foundryvtt-swse']?.publishedRules;
    return Array.isArray(list) ? list.filter((e) => e && typeof e === 'object') : [];
  }

  static registerFromActor(actor, ruleCollector) {
    const entries = this.getPublishedRules(actor);
    for (const [index, entry] of entries.entries()) {
      const type = String(entry.type ?? '');
      if (!isValidRule(type) || getRuleDefinition(type)?.params !== null) continue;
      const trait = String(entry.trait ?? type);
      PassiveAdapter.register(actor, {
        id: `published-rule:${type}:${index}`,
        name: `Published trait: ${trait}`,
        type: 'species',
        system: {
          executionModel: 'PASSIVE',
          subType: PASSIVE_SUBTYPES.RULE,
          abilityMeta: { rules: [{ type }] }
        }
      }, ruleCollector);
    }
  }
}
