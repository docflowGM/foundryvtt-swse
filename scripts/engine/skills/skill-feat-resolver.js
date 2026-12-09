/**
 * SkillFeatResolver
 *
 * Central skill-roll support for feat-driven skill bonuses, skill-use
 * substitutions, and post-roll reroll rights. This does not replace the
 * ModifierEngine; it handles roll-context-specific rules that need access to
 * the skill use being attempted or to the roll that was just produced.
 */

import { resolveSkillCheckLedger } from "/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-ledger.js";
import { applySkillCheckReroll, finalSkillCheckTotal, postSkillChallengeReviewForResult } from "/systems/foundryvtt-swse/scripts/engine/skills/skill-check-result.js";
import { EncounterUseTracker } from "/systems/foundryvtt-swse/scripts/engine/feats/encounter-use-tracker.js";
import { isConsideredTrained } from "/systems/foundryvtt-swse/scripts/engine/skills/rules/training-rule.js";
import { DSPEngine } from "/systems/foundryvtt-swse/scripts/engine/darkside/dsp-engine.js";
import { SchemaAdapters } from "/systems/foundryvtt-swse/scripts/utils/schema-adapters.js";
import { canonicalFeatIdentity, canonicalFeatSlug } from "/systems/foundryvtt-swse/scripts/utils/canonical-ability-identity.js";

const SKILL_ALIASES = Object.freeze({
  acrobatics: 'acrobatics',
  climb: 'climb',
  deception: 'deception',
  endurance: 'endurance',
  gatherinformation: 'gatherInformation',
  gather_information: 'gatherInformation',
  gatherInformation: 'gatherInformation',
  initiative: 'initiative',
  jump: 'jump',
  knowledge: 'knowledge',
  knowledgebureaucracy: 'knowledgeBureaucracy',
  knowledge_bureaucracy: 'knowledgeBureaucracy',
  knowledgeBureaucracy: 'knowledgeBureaucracy',
  knowledgegalacticlore: 'knowledgeGalacticLore',
  knowledge_galactic_lore: 'knowledgeGalacticLore',
  knowledgeGalacticLore: 'knowledgeGalacticLore',
  knowledgelifesciences: 'knowledgeLifeSciences',
  knowledge_life_sciences: 'knowledgeLifeSciences',
  knowledgeLifeSciences: 'knowledgeLifeSciences',
  knowledgephysicalsciences: 'knowledgePhysicalSciences',
  knowledge_physical_sciences: 'knowledgePhysicalSciences',
  knowledgePhysicalSciences: 'knowledgePhysicalSciences',
  knowledgesocialsciences: 'knowledgeSocialSciences',
  knowledge_social_sciences: 'knowledgeSocialSciences',
  knowledgeSocialSciences: 'knowledgeSocialSciences',
  knowledgetactics: 'knowledgeTactics',
  knowledge_tactics: 'knowledgeTactics',
  knowledgeTactics: 'knowledgeTactics',
  knowledgetechnology: 'knowledgeTechnology',
  knowledge_technology: 'knowledgeTechnology',
  knowledgeTechnology: 'knowledgeTechnology',
  mechanics: 'mechanics',
  perception: 'perception',
  persuasion: 'persuasion',
  pilot: 'pilot',
  ride: 'ride',
  stealth: 'stealth',
  survival: 'survival',
  swim: 'swim',
  athletics: 'athletics',
  treatinjury: 'treatInjury',
  treat_injury: 'treatInjury',
  treatInjury: 'treatInjury',
  usecomputer: 'useComputer',
  use_computer: 'useComputer',
  useComputer: 'useComputer',
  usetheforce: 'useTheForce',
  use_the_force: 'useTheForce',
  useTheForce: 'useTheForce'
});

const KNOWLEDGE_KEYS = new Set([
  'knowledge',
  'knowledgeBureaucracy',
  'knowledgeGalacticLore',
  'knowledgeLifeSciences',
  'knowledgePhysicalSciences',
  'knowledgeSocialSciences',
  'knowledgeTactics',
  'knowledgeTechnology'
]);

const SKILL_LABELS = Object.freeze({
  acrobatics: 'Acrobatics',
  climb: 'Climb',
  deception: 'Deception',
  endurance: 'Endurance',
  gatherInformation: 'Gather Information',
  initiative: 'Initiative',
  jump: 'Jump',
  knowledge: 'Knowledge',
  knowledgeBureaucracy: 'Knowledge (Bureaucracy)',
  knowledgeGalacticLore: 'Knowledge (Galactic Lore)',
  knowledgeLifeSciences: 'Knowledge (Life Sciences)',
  knowledgePhysicalSciences: 'Knowledge (Physical Sciences)',
  knowledgeSocialSciences: 'Knowledge (Social Sciences)',
  knowledgeTactics: 'Knowledge (Tactics)',
  knowledgeTechnology: 'Knowledge (Technology)',
  mechanics: 'Mechanics',
  perception: 'Perception',
  persuasion: 'Persuasion',
  pilot: 'Pilot',
  ride: 'Ride',
  stealth: 'Stealth',
  survival: 'Survival',
  swim: 'Swim',
  athletics: 'Athletics',
  treatInjury: 'Treat Injury',
  useComputer: 'Use Computer',
  useTheForce: 'Use the Force'
});

function normalizeText(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactKey(value) {
  return normalizeText(value).replace(/\s+/g, '');
}

function flattenChoiceValues(value, results = []) {
  if (!value) return results;
  if (Array.isArray(value)) {
    value.forEach(entry => flattenChoiceValues(entry, results));
    return results;
  }
  if (typeof value === 'object') {
    for (const key of ['value', 'id', 'label', 'name', 'choice', 'selected']) flattenChoiceValues(value[key], results);
    if (Array.isArray(value.targets)) flattenChoiceValues(value.targets, results);
    return results;
  }
  const text = String(value).trim();
  if (text) results.push(text);
  return results;
}

function getSelectedChoiceValues(sourceItem = null, context = {}) {
  const values = [];
  flattenChoiceValues(context?.selectedChoice, values);
  flattenChoiceValues(context?.selectedChoices, values);
  flattenChoiceValues(sourceItem?.system?.selectedChoice, values);
  flattenChoiceValues(sourceItem?.system?.selectedChoices, values);
  flattenChoiceValues(sourceItem?.system?.choiceMeta?.selectedChoice, values);
  return [...new Set(values.map(normalizeText).filter(Boolean))];
}

function targetText(context = {}) {
  const target = context?.target ?? context?.targetActor ?? context?.subject ?? null;
  const system = target?.system ?? {};
  const fields = [
    target?.type,
    target?.name,
    system.actorType,
    system.creatureType,
    system.droidDegree,
    system.degree,
    system.details?.droidDegree,
    system.details?.creatureType,
    system.details?.species,
    system.species,
    system.species?.name,
    system.species?.value,
    ...(Array.isArray(system.traits) ? system.traits : [])
  ];
  return fields.map(normalizeText).filter(Boolean).join(' ');
}

function textIncludesAny(haystack, values = []) {
  const wanted = (Array.isArray(values) ? values : [values]).map(normalizeText).filter(Boolean);
  if (!wanted.length) return false;
  const text = normalizeText(haystack);
  return wanted.some(value => text.includes(value));
}

function getPropertySafe(object, path, fallback = undefined) {
  if (!object || !path) return fallback;
  try {
    if (typeof foundry?.utils?.getProperty === 'function') {
      const value = foundry.utils.getProperty(object, path);
      return value === undefined ? fallback : value;
    }
  } catch (_err) {}

  const parts = String(path).split('.');
  let current = object;
  for (const part of parts) {
    if (!current || typeof current !== 'object' || !(part in current)) return fallback;
    current = current[part];
  }
  return current === undefined ? fallback : current;
}

export class SkillFeatResolver {
  static normalizeSkillKey(value) {
    if (!value) return null;
    const direct = SKILL_ALIASES[value];
    if (direct) return direct;

    const compact = compactKey(value);
    return SKILL_ALIASES[compact] ?? SKILL_ALIASES[compact.replace(/skill$/i, '')] ?? null;
  }

  static getSkillLabel(skillKey) {
    return SKILL_LABELS[skillKey] ?? skillKey ?? 'Skill';
  }

  static getActorSkillTotal(actor, skillKey) {
    const normalized = this.normalizeSkillKey(skillKey) ?? skillKey;
    const derived = actor?.system?.derived?.skills?.[normalized]?.total;
    if (Number.isFinite(Number(derived))) return Number(derived);
    const raw = actor?.system?.skills?.[normalized]?.total;
    if (Number.isFinite(Number(raw))) return Number(raw);
    return 0;
  }

  static getSkillUseIdentity(skillUse = {}) {
    const source = skillUse?._source ?? skillUse;
    const system = source?.system ?? skillUse?.system ?? {};
    const application = skillUse?.application
      ?? skillUse?.label
      ?? skillUse?.name
      ?? system?.application
      ?? source?.name
      ?? '';

    const labels = [
      application,
      skillUse?.label,
      skillUse?.name,
      skillUse?.key,
      skillUse?.useKey,
      skillUse?.id,
      system?.application,
      system?.key,
      source?._id
    ].filter(Boolean).map(String);

    return {
      application,
      key: skillUse?.useKey ?? skillUse?.key ?? system?.key ?? source?._id ?? null,
      labels,
      normalizedLabels: labels.map(normalizeText),
      compactLabels: labels.map(compactKey)
    };
  }

  static resolveSkillUseSkillKey(skillUse = {}) {
    const source = skillUse?._source ?? skillUse;
    const system = source?.system ?? skillUse?.system ?? {};
    return this.normalizeSkillKey(
      skillUse?.skillKey
      ?? skillUse?.skill
      ?? system?.skill
      ?? system?.skillKey
      ?? null
    );
  }

  static getSkillItems(actor) {
    if (!actor?.items) return [];
    const collection = typeof actor.items.filter === 'function'
      ? actor.items.filter(item => item?.type === 'feat' || item?.type === 'talent')
      : Array.from(actor.items).filter(item => item?.type === 'feat' || item?.type === 'talent');
    return collection.filter(item => item?.system?.disabled !== true);
  }

  static getSkillCheckBonuses(actor, skillKey, context = {}) {
    const normalizedSkill = this.normalizeSkillKey(skillKey) ?? skillKey;
    const bonuses = [];
    // Lifecycle (Phase 5C): a feat identity that carries a TEAM_FEAT_SKILL_BONUS rule for this skill already includes the printed base +3, so a
    // legacy embedded copy of the same feat (static +3 competence, pre-scaling shape) must not add it a second time.
    const scaledTeam = this.collectTeamFeatSkillRules(actor, normalizedSkill);
    const scaledTeamIdentities = new Set(scaledTeam.map(r => r.featIdentity));
    const scaledTeamSlugs = new Set(scaledTeam.map(r => r.featSlug));

    for (const item of this.getSkillItems(actor)) {
      const rules = item?.system?.abilityMeta?.skillCheckBonuses;
      if (!Array.isArray(rules)) continue;
      // An item without a canonical identity (pre-canonical legacy copy) is the same feat as a canonical instance with the same slug.
      const supersededByTeamRule = item?.type === 'feat' && (scaledTeamIdentities.has(this.featIdentity(item))
        || (!canonicalFeatIdentity(item) && scaledTeamSlugs.has(this.featSlug(item))));

      for (const rule of rules) {
        if (!this._ruleMatchesSkill(rule, normalizedSkill)) continue;
        if (supersededByTeamRule && rule.type === 'competence') continue;
        if (!this._ruleMatchesContext(rule, context, item)) continue;

        const value = this._resolveRuleValue(actor, rule);
        if (!Number.isFinite(value) || value === 0) continue;

        bonuses.push({
          id: rule.id ?? `${item.id}-${bonuses.length}`,
          sourceId: item.id,
          sourceName: item.name,
          type: rule.type ?? 'untyped',
          value,
          description: rule.description ?? `${item.name}: ${value >= 0 ? '+' : ''}${value}`,
          rule
        });
      }
    }

    // Galaxy at War Team Feats (TEAM_FEAT_SKILL_BONUS rules): +baseValue, +perMatchingAllyWithinRange per other ally within rangeSquares who
    // has the same feat, capped at maxValue. The ally count is player-declared through the skill roll's prompt (TeamFeatRuntime); it is not
    // positionally verified.
    for (const bonus of this.buildTeamFeatBonuses(actor, normalizedSkill, context)) bonuses.push(bonus);

    // Aid Another (declared input, ECG-011 narrowed by the owner): the table declares the check was aided by an ally.
    for (const bonus of this.buildAidAnotherBonuses(actor, normalizedSkill, context)) bonuses.push(bonus);

    // `bonuses` are candidates: the skill check stacks them ONCE with every other contribution (resolveSkillCheckLedger in rollSkill).
    // `total` is the same authority's view of these candidates alone (typed stacking, Core p.241), never added to a check by itself.
    return {
      total: resolveSkillCheckLedger({ target: `skill.${normalizedSkill}`, staticContributions: [], rollTime: bonuses.map((b) => ({
        sourceId: String(b.sourceId ?? b.id), ruleId: b.rule?.id ?? b.id ?? null, sourceName: b.sourceName, type: b.type, value: Number(b.value) })) }).total,
      bonuses
    };
  }

  /** Feat identity for duplicate-grant control: the canonical identityKey, else the item name (legacy/homebrew copies). */
  static featIdentity(item) {
    return canonicalFeatIdentity(item) ?? `slug:${this.featSlug(item)}`;
  }

  static featSlug(item) {
    return String(canonicalFeatSlug(item) ?? String(item?.name ?? '').replace(/\([^)]*\)/g, '')).toLowerCase().replace(/[^a-z0-9]+/g, '');
  }

  static collectTeamFeatSkillRules(actor, skillKey = null) {
    const rules = [];
    const seen = new Set();
    for (const item of this.getSkillItems(actor)) {
      if (item?.type !== 'feat') continue;
      const featIdentity = this.featIdentity(item);
      for (const rule of Array.isArray(item?.system?.abilityMeta?.rules) ? item.system.abilityMeta.rules : []) {
        if (rule?.type !== 'TEAM_FEAT_SKILL_BONUS') continue;
        if (skillKey && !this._ruleMatchesSkill(rule, skillKey)) continue;
        // A non-repeatable feat counts once: duplicate embedded copies of the same identity grant the scaling bonus once.
        const featSlug = this.featSlug(item);
        const key = `${canonicalFeatIdentity(item) ? featIdentity : `slug:${featSlug}`}|${rule.id ?? ''}`;
        if (seen.has(key)) continue;
        seen.add(key);
        rules.push({ ...rule, sourceId: item.id, sourceName: item.name, featIdentity, featSlug });
      }
    }
    return rules;
  }

  /** Keys under which a team rule's declared ally count is stored; the roll prompt writes with these same keys. */
  static teamFeatCountKeys(rule) {
    return [rule.id, rule.sourceId, rule.sourceName, rule.label].map(compactKey).filter(Boolean);
  }

  static teamFeatAllyCount(rule, context = {}) {
    const counts = context.teamFeatAllyCounts ?? {};
    for (const key of this.teamFeatCountKeys(rule)) {
      if (Object.prototype.hasOwnProperty.call(counts, key)) return Math.max(0, Math.floor(Number(counts[key]) || 0));
    }
    return Math.max(0, Math.floor(Number(context.teamFeatAllyCount) || 0));
  }

  static buildTeamFeatBonuses(actor, skillKey, context = {}) {
    return this.collectTeamFeatSkillRules(actor, skillKey).map(rule => {
      const allyCount = this.teamFeatAllyCount(rule, context);
      const value = Math.min(Number(rule.maxValue), Number(rule.baseValue) + allyCount * Number(rule.perMatchingAllyWithinRange));
      return {
        id: rule.id,
        sourceId: rule.sourceId,
        sourceName: rule.sourceName,
        type: rule.bonusType,
        value,
        allyCount,
        allyCountSource: 'player-declared',
        description: `${rule.sourceName}: +${value} ${rule.bonusType} (${allyCount} matching allies within ${rule.rangeSquares} squares, declared)`,
        rule
      };
    });
  }

  /** Core Rulebook, Aid Another: a successful aid check grants the aided ally a +2 bonus on her check (no bonus type is printed). */
  static AID_ANOTHER_BASE_BONUS = 2;

  /** The table declared that this check was aided by an ally (`aidedByAlly`). Player-declared; the GM may overrule. One aid only. */
  static isAidedByAllyDeclared(context = {}) {
    const v = context?.aidedByAlly ?? context?.workflowContext?.aidedByAlly;
    return v === true || v === 'true' || v === 1 || v === '1';
  }

  /**
   * Aid Another bonus for a declared aided check: +2, or the largest AID_ANOTHER_BONUS_OVERRIDE (teamworkRules, Galaxy at War team feats:
   * "+4 instead of +2" when the aided ally, this actor, has the feat) for the skill. One entry, untyped; the skill ledger stacks it with
   * the other contributions. Several simultaneous aiders are not modeled (the printed rules do not say whether they stack).
   */
  static buildAidAnotherBonuses(actor, skillKey, context = {}) {
    if (!this.isAidedByAllyDeclared(context)) return [];
    const normalizedSkill = this.normalizeSkillKey(skillKey) ?? skillKey;
    let best = { value: this.AID_ANOTHER_BASE_BONUS, sourceName: 'Aid Another', sourceId: 'aid-another', ruleId: null };
    for (const item of this.getSkillItems(actor)) {
      const rules = item?.system?.abilityMeta?.teamworkRules;
      if (!Array.isArray(rules)) continue;
      for (const rule of rules) {
        if (compactKey(rule?.type) !== 'aidanotherbonusoverride') continue;
        if (!this._ruleMatchesSkill(rule, normalizedSkill)) continue;
        const value = Number(rule.bonus);
        if (Number.isFinite(value) && value > best.value) best = { value, sourceName: item.name, sourceId: item.id ?? 'aid-another', ruleId: rule.id ?? null };
      }
    }
    return [{
      id: 'aid-another',
      sourceId: best.sourceId,
      sourceName: best.sourceName,
      type: 'untyped',
      value: best.value,
      aidSource: 'player-declared',
      description: `Aid Another: +${best.value} (declared: the check was aided by an ally; the GM may overrule)`,
      rule: { id: best.ruleId ?? 'aid-another', type: 'AID_ANOTHER' }
    }];
  }

  /** Plain-language form of a declarable circumstance (`requiresContextFlags`) shown on a declared reroll option. */
  static DECLARED_REROLL_CONTEXT_TEXT = Object.freeze({
    nativeEnvironment: 'operating in an environment advantageous to your native subspecies'
  });

  /**
   * Reroll options valid for this check right now. With `includeUndeclared` (the posted-check buttons), a rule whose ONLY unmet gate is a
   * declarable circumstance (`requiresContextFlags`; Hybrid Tabletop Adjudication Policy) is also returned, carrying `declarationRequired`
   * so the card says the player is declaring it. Character-data gates (`requiresTrained`, skill, other context) are never declarable.
   */
  static getSkillRerollOptions(actor, skillKey, context = {}, { includeUndeclared = false } = {}) {
    const normalizedSkill = this.normalizeSkillKey(skillKey) ?? skillKey;
    const options = [];
    const declared = new Set([
      ...(Array.isArray(context?.flags) ? context.flags : []),
      ...(Array.isArray(context?.contextFlags) ? context.contextFlags : [])
    ].map(String));

    for (const item of this.getSkillItems(actor)) {
      const rules = item?.system?.abilityMeta?.skillRerolls;
      if (!Array.isArray(rules)) continue;

      for (const rule of rules) {
        if (!this._ruleMatchesSkill(rule, normalizedSkill)) continue;
        const required = Array.isArray(rule.requiresContextFlags) ? rule.requiresContextFlags.map(String) : [];
        const missing = required.filter(flag => !declared.has(flag));
        // only circumstances listed in DECLARED_REROLL_CONTEXT_TEXT are player-declarable; any other missing flag stays a hard requirement
        const declarable = includeUndeclared && missing.length > 0 && missing.every(flag => Object.hasOwn(this.DECLARED_REROLL_CONTEXT_TEXT, flag));
        const matchContext = declarable ? { ...context, contextFlags: [...declared, ...missing] } : context;
        if (!this._ruleMatchesContext(rule, matchContext, item)) continue;
        // "a check in which you are trained" (e.g. Recall): the one training authority decides
        if (rule.requiresTrained === true && !isConsideredTrained(actor, normalizedSkill)) continue;

        options.push({
          id: rule.id ?? `${item.id}-${options.length}`,
          sourceId: item.id,
          sourceName: item.name,
          label: rule.label ?? item.name,
          outcome: this._normalizeOutcome(rule.outcome),
          skillKey: normalizedSkill,
          description: rule.description ?? item.system?.description?.value ?? '',
          oncePer: rule.oncePer ?? null,
          ...(declarable ? { declarationRequired: missing } : {})
        });
      }
    }

    // "Whenever you reroll <skill>, always keep the better result" (skillRerollOutcomeUpgrades): upgrades a reroll the actor already has;
    // it never grants one. Applies to the reroll options offered here.
    const upgrade = this._rerollOutcomeUpgrade(actor, normalizedSkill);
    if (upgrade) for (const option of options) if (option.outcome !== 'keepBetter') { option.outcome = 'keepBetter'; option.outcomeUpgradedBy = upgrade; }

    return options;
  }

  /**
   * A feat rule of type SKILL_FORCE_POINT_DIE_UPGRADE for this skill: the largest `dieUpgradeSteps` applies to a Force Point spent on the
   * check (RollCore reads `context.forcePointDieUpgrade`). Moved unchanged from the retired rebellion-species-skill-feat-runtime-patches.js.
   */
  static getForcePointDieUpgrade(actor, skillKey, context = {}) {
    const normalizedSkill = this.normalizeSkillKey(skillKey) ?? skillKey;
    const rules = [];
    for (const item of this.getSkillItems(actor)) {
      if (item?.type !== 'feat') continue;
      for (const rule of Array.isArray(item?.system?.abilityMeta?.rules) ? item.system.abilityMeta.rules : []) {
        if (compactKey(rule?.type) !== 'skillforcepointdieupgrade') continue;
        if (!this._ruleMatchesSkill(rule, normalizedSkill)) continue;
        if (!this._ruleContextGatesMatch(rule, context)) continue;
        rules.push({ ...rule, sourceName: item.name, sourceId: item.id });
      }
    }
    if (!rules.length) return null;
    const best = rules.reduce((winner, rule) => Number(rule.dieUpgradeSteps ?? 0) > Number(winner.dieUpgradeSteps ?? 0) ? rule : winner, rules[0]);
    return { steps: Number(best.dieUpgradeSteps ?? 0) || 0, source: best.sourceName ?? best.label, sourceId: best.sourceId, rule: best };
  }

  /** `requiresContext` gates ({ key: expected }): a boolean gate must be affirmed; any other value must match the context value. */
  static _ruleContextGatesMatch(rule, context = {}) {
    const gates = rule?.requiresContext ?? (rule?.context && typeof rule.context === 'object' && !Array.isArray(rule.context) ? rule.context : {});
    for (const [key, expected] of Object.entries(gates)) {
      const actual = context[key] ?? context.workflowContext?.[key] ?? context.skillUse?.[key] ?? context.skillUse?.system?.[key];
      if (typeof expected === 'boolean') {
        const affirmed = actual === true || actual === 'true' || actual === 1 || actual === '1';
        if (affirmed !== expected) return false;
        continue;
      }
      if (compactKey(actual) !== compactKey(expected)) return false;
    }
    return true;
  }

  /** Name of the feat that upgrades every reroll of this skill to keep-the-better-result, or null. Public read for reroll providers outside this resolver. */
  static getRerollOutcomeUpgradeSource(actor, skillKey) {
    return this._rerollOutcomeUpgrade(actor, this.normalizeSkillKey(skillKey) ?? skillKey);
  }

  static _rerollOutcomeUpgrade(actor, skillKey) {
    for (const item of this.getSkillItems(actor)) {
      const rules = item?.system?.abilityMeta?.skillRerollOutcomeUpgrades;
      if (!Array.isArray(rules)) continue;
      if (rules.some(rule => this._ruleMatchesSkill(rule, skillKey) && this._normalizeOutcome(rule.outcome) === 'keepBetter')) return item.name;
    }
    return null;
  }

  static resolveSkillUseSubstitution(actor, skillUse = {}, currentSkillKey = null, context = {}) {
    const normalizedCurrent = this.normalizeSkillKey(currentSkillKey) ?? this.resolveSkillUseSkillKey(skillUse);
    const sourceUse = this.getSkillUseIdentity(skillUse);

    for (const item of this.getSkillItems(actor)) {
      const rules = item?.system?.abilityMeta?.skillUseSubstitutions;
      if (!Array.isArray(rules)) continue;

      for (const rule of rules) {
        if (rule.fromSkill && normalizedCurrent && !this._skillMatchesAny(normalizedCurrent, [rule.fromSkill])) continue;
        if (!this._ruleMatchesContext(rule, { ...context, skillUse }, item)) continue;

        const toSkill = this.normalizeSkillKey(rule.toSkill);
        if (!toSkill) continue;

        return {
          skillKey: toSkill,
          sourceName: item.name,
          sourceId: item.id,
          description: rule.description ?? `${item.name}: use ${this.getSkillLabel(toSkill)} for ${sourceUse.application || 'this skill use'}`,
          originalSkillKey: normalizedCurrent
        };
      }
    }

    return null;
  }

  /**
   * Substitutions that would apply to this skill use if the player or GM declared their required context (Hybrid Tabletop Adjudication
   * Policy: situational facts are declared, the engine executes the consequence). Example: Hyperspace Savant needs `pilotOfVehicle`, which
   * no character data can verify. Returns [] when a substitution already applies or none is waiting on context. Read-only.
   */
  static getUndeclaredSubstitutionContexts(actor, skillUse = {}, currentSkillKey = null, context = {}) {
    if (this.resolveSkillUseSubstitution(actor, skillUse, currentSkillKey, context)) return [];
    const normalizedCurrent = this.normalizeSkillKey(currentSkillKey) ?? this.resolveSkillUseSkillKey(skillUse);
    const declared = new Set([
      ...(Array.isArray(context?.flags) ? context.flags : []),
      ...(Array.isArray(context?.contextFlags) ? context.contextFlags : [])
    ].map(String));
    const pending = [];
    for (const item of this.getSkillItems(actor)) {
      const rules = item?.system?.abilityMeta?.skillUseSubstitutions;
      if (!Array.isArray(rules)) continue;
      for (const rule of rules) {
        const required = Array.isArray(rule.requiresContextFlags) ? rule.requiresContextFlags.map(String) : [];
        const missing = required.filter(flag => !declared.has(flag));
        if (!missing.length) continue;
        if (rule.fromSkill && normalizedCurrent && !this._skillMatchesAny(normalizedCurrent, [rule.fromSkill])) continue;
        const withFlags = { ...context, skillUse, contextFlags: [...declared, ...missing] };
        if (!this._ruleMatchesContext(rule, withFlags, item)) continue;
        const toSkill = this.normalizeSkillKey(rule.toSkill);
        if (!toSkill) continue;
        pending.push({ sourceName: item.name, sourceId: item.id, flags: missing, toSkill, description: rule.description ?? null });
      }
    }
    return pending;
  }

  static buildRerollChatOptions(actor, skillKey, roll, context = {}) {
    return this.toRerollChatOptions(actor, this.getSkillRerollOptions(actor, skillKey, context, { includeUndeclared: true }), roll);
  }

  /** Map reroll options (feat, talent or implant grants) onto chat reroll buttons, dropping encounter grants already used. */
  static toRerollChatOptions(actor, options, roll) {
    if (!Array.isArray(options) || !options.length || !roll) return [];

    // Filter: exclude encounter-limited rerolls that have already been used. Only the encounter limit is enforced (EncounterUseTracker);
    // any other printed frequency (e.g. once per day) has no in-game clock authority, so it is labelled for the table to track and never
    // claimed as enforced (owner direction 2026-12-07: once-per-use limits players can track need no dedicated automation).
    const availableOptions = options.filter(option => {
      if (option.oncePer !== 'encounter') return true;

      // Sync check: is it used this encounter?
      const activeCombatId = game.combat?.started ? game.combat.id : null;
      const usageFlag = actor?.getFlag?.('foundryvtt-swse', 'featureUsesThisEncounter') || {};
      const lastUsedId = usageFlag[`reroll-skill-${option.id}`];

      if (lastUsedId === activeCombatId) return false; // Already used this encounter
      return true; // Available
    });

    const labelOf = (option) => {
      let label = option.label;
      if (option.oncePer && option.oncePer !== 'encounter') label = `${option.label ?? option.sourceName ?? 'Reroll'} (once per ${option.oncePer}: track at the table)`;
      if (Array.isArray(option.declarationRequired) && option.declarationRequired.length) {
        const conditions = option.declarationRequired.map(flag => this.DECLARED_REROLL_CONTEXT_TEXT[flag] ?? flag).join('; ');
        label = `${label ?? option.sourceName ?? 'Reroll'} (declare: ${conditions}; player-declared, GM may overrule)`;
      }
      return label;
    };

    return availableOptions.map(option => ({
      ...option,
      label: labelOf(option),
      actorId: actor?.id ?? '',
      originalTotal: roll.total,
      formula: roll.formula ?? '1d20',
      outcomeLabel: option.outcome === 'keepBetter' ? 'Keep better result' : 'Must accept reroll',
      ruleId: option.id,
      oncePer: option.oncePer ?? null
    }));
  }

  static async resolveChatRerollButton(button, { message = null } = {}) {
    if (!(button instanceof HTMLElement)) return null;

    const actor = game.actors?.get?.(button.dataset.actorId);
    if (!actor) {
      ui?.notifications?.warn?.('Skill reroll actor could not be resolved.');
      return null;
    }
    if (!actor.isOwner) {
      ui?.notifications?.warn?.('You do not control this actor.');
      return null;
    }

    const option = {
      ruleId: button.dataset.ruleId,
      sourceId: button.dataset.sourceId,
      sourceName: button.dataset.sourceName || 'Reroll',
      skillKey: button.dataset.skillKey || '',
      outcome: button.dataset.outcome,
      oncePer: button.dataset.oncePer,
      formula: button.dataset.formula || null
    };
    const result = await this.applyRerollOption(actor, option, { message });
    if (!result) return null;

    button.disabled = true;
    button.innerHTML = '<i class="fa-solid fa-check"></i> Reroll used';
    await postSkillChallengeReviewForResult({ actor, message: result.newMessage, skillKey: option.skillKey, skillLabel: this.getSkillLabel(option.skillKey) });

    return { actor, message, newMessage: result.newMessage, skillKey: option.skillKey, sourceName: option.sourceName,
      originalTotal: result.currentTotal ?? Number(button.dataset.originalTotal || 0),
      newRoll: result.newRoll, finalTotal: result.finalTotal, outcome: result.outcome };
  }

  /**
   * Apply one reroll grant (a chat reroll option: feat, talent or implant) to a posted skill check. Spends an encounter-limited grant,
   * then rerolls through the final-result authority (skill-check-result.js), which compares against the check's CURRENT result.
   */
  static async applyRerollOption(actor, option = {}, { message = null } = {}) {
    const sourceName = option.sourceName || 'Reroll';
    const ruleId = option.ruleId ?? option.id;
    if (option.oncePer === 'encounter') {
      const allowed = await EncounterUseTracker.checkAndMarkUsed(actor, `reroll-skill-${ruleId}`, { oncePer: option.oncePer });
      if (!allowed.allowed) {
        ui?.notifications?.warn?.(`${sourceName}: ${allowed.reason}`);
        return null;
      }
    }
    return applySkillCheckReroll({
      actor, message, skillKey: option.skillKey, skillLabel: this.getSkillLabel(option.skillKey), sourceName,
      outcome: this._normalizeOutcome(option.outcome),
      formula: option.formula || null, rerollKey: `feat:${ruleId || option.sourceId || sourceName}`
    });
  }

  /**
   * Immediate-result consumers (rollSkill `resultConsumer`): an action that resolves with the check's result as soon as rollSkill
   * returns gets the actor's reroll grants offered BEFORE it resolves, one confirmation per grant. Returns the applied reroll results.
   */
  static async offerRerollsBeforeResolution(actor, options = [], { message = null, consumer = 'This action', confirm = null } = {}) {
    const applied = [];
    if (!actor || !message || !Array.isArray(options) || !options.length) return applied;
    // Foundry's own confirmation dialog (no engine -> UI module import); without one, nothing is offered.
    const ask = confirm ?? globalThis.foundry?.applications?.api?.DialogV2?.confirm?.bind(globalThis.foundry.applications.api.DialogV2);
    if (typeof ask !== 'function') return applied;
    for (const option of options) {
      const current = finalSkillCheckTotal(message);
      const keepBetter = this._normalizeOutcome(option.outcome) === 'keepBetter';
      const title = `${option.label ?? option.sourceName ?? 'Reroll'}: reroll?`;
      const use = await ask({
        title,
        window: { title },
        content: `<div class="swse-skill-reroll-offer"><p>${escapeOfferText(consumer)} resolves with this check's result: <strong>${current ?? '?'}</strong>.</p>`
          + `<p>Reroll with <strong>${escapeOfferText(option.sourceName ?? option.label ?? 'Reroll')}</strong> first? `
          + `${keepBetter ? 'You keep the better result.' : 'You must accept the new result, even if it is worse.'}</p></div>`,
        no: { default: true },
        rejectClose: false,
        modal: true
      });
      if (use !== true) continue;
      const result = await this.applyRerollOption(actor, option, { message });
      if (result) applied.push(result);
    }
    return applied;
  }

  static _ruleMatchesSkill(rule, skillKey) {
    if (!rule) return false;
    const keys = [];
    if (rule.skillKey) keys.push(rule.skillKey);
    if (rule.skill) keys.push(rule.skill);
    if (Array.isArray(rule.skillKeys)) keys.push(...rule.skillKeys);
    if (Array.isArray(rule.skills)) keys.push(...rule.skills);
    if (!keys.length || keys.includes('any')) return true;
    return this._skillMatchesAny(skillKey, keys);
  }

  static _skillMatchesAny(skillKey, values = []) {
    const normalized = this.normalizeSkillKey(skillKey) ?? skillKey;
    for (const value of values) {
      if (value === 'any') return true;
      const candidate = this.normalizeSkillKey(value) ?? value;
      if (candidate === normalized) return true;
      if (candidate === 'knowledge' && KNOWLEDGE_KEYS.has(normalized)) return true;
      if (normalized === 'knowledge' && KNOWLEDGE_KEYS.has(candidate)) return true;
    }
    return false;
  }

  static _ruleMatchesContext(rule, context = {}, sourceItem = null) {
    const skillUse = context?.skillUse ?? context?.use ?? null;
    const identity = this.getSkillUseIdentity(skillUse ?? {});

    const applications = [
      ...(Array.isArray(rule.applications) ? rule.applications : []),
      ...(Array.isArray(rule.applicationIncludes) ? rule.applicationIncludes : [])
    ];
    if (applications.length) {
      const matched = applications.some(fragment => {
        const normalized = normalizeText(fragment);
        const compact = compactKey(fragment);
        return identity.normalizedLabels.some(label => label.includes(normalized))
          || identity.compactLabels.some(label => label.includes(compact));
      });
      if (!matched) return false;
    }

    if (rule.applicationFromSelectedChoice === true) {
      const selected = [];
      const visit = (value) => {
        if (!value) return;
        if (Array.isArray(value)) return value.forEach(visit);
        if (typeof value === 'object') {
          for (const key of ['value', 'id', 'label', 'name', 'choice', 'selected', 'power', 'forcePower']) visit(value[key]);
          if (Array.isArray(value.targets)) visit(value.targets);
          return;
        }
        const text = String(value).trim();
        if (text) selected.push(text);
      };
      visit(context?.selectedChoice);
      visit(context?.selectedChoices);
      visit(sourceItem?.system?.selectedChoice);
      visit(sourceItem?.system?.selectedChoices);
      visit(sourceItem?.system?.choiceMeta?.selectedChoice);
      const selectedNormalized = [...new Set(selected)].map(normalizeText).filter(Boolean);
      const selectedCompact = [...new Set(selected)].map(compactKey).filter(Boolean);
      if (!selectedNormalized.length && !selectedCompact.length) return false;
      const matchedSelected = selectedNormalized.some(fragment => identity.normalizedLabels.some(label => fragment && label.includes(fragment)))
        || selectedCompact.some(fragment => identity.compactLabels.some(label => fragment && label.includes(fragment)));
      if (!matchedSelected) return false;
    }

    const useKeys = Array.isArray(rule.useKeys) ? rule.useKeys : [];
    if (useKeys.length) {
      const key = compactKey(identity.key ?? '');
      const matched = useKeys.some(useKey => key && key === compactKey(useKey));
      if (!matched) return false;
    }

    const requiredFlags = Array.isArray(rule.requiresContextFlags) ? rule.requiresContextFlags : [];
    if (requiredFlags.length) {
      const flags = new Set([
        ...(Array.isArray(context?.flags) ? context.flags : []),
        ...(Array.isArray(context?.contextFlags) ? context.contextFlags : [])
      ].map(String));
      if (!requiredFlags.every(flag => flags.has(String(flag)))) return false;
    }

    if (rule.requiresTargetType && !textIncludesAny(targetText(context), rule.requiresTargetType)) return false;

    if (rule.requiresTargetSelectedChoice === true || rule.targetTypeFromSelectedChoice === true) {
      const choices = getSelectedChoiceValues(sourceItem, context);
      if (!choices.length) return false;
      const text = targetText(context);
      if (!choices.some(choice => text.includes(choice))) return false;
    }

    return true;
  }

  static _resolveRuleValue(actor, rule = {}) {
    if (Number.isFinite(Number(rule.value))) return Number(rule.value);

    const clamp = (value) => {
      const minimum = Number(rule.minimum ?? rule.min ?? Number.NEGATIVE_INFINITY);
      const maximum = Number(rule.maximum ?? rule.maxValue ?? rule.max ?? Number.POSITIVE_INFINITY);
      let result = Number(value) || 0;
      if (Number.isFinite(minimum)) result = Math.max(minimum, result);
      if (Number.isFinite(maximum)) result = Math.min(maximum, result);
      return result;
    };

    switch (rule.valueFormula) {
      case 'halfDarkSideScore': {
        const dsp = DSPEngine.getValue(actor);
        return clamp(Math.floor(Math.max(0, dsp) / 2));
      }
      case 'abilityModifier': {
        const ability = String(rule.ability ?? '').toLowerCase().slice(0, 3);
        if (!ability) return 0;
        // SchemaAdapters.getAbilityMod() is the canonical ability-modifier
        // authority (docs/systems/ABILITY_SCHEMA_AUTHORITY.md). The
        // previous inline lookup checked system.abilities before
        // system.attributes/system.derived.attributes.
        return clamp(SchemaAdapters.getAbilityMod(actor, ability));
      }
      case 'abilityDelta': {
        const from = String(rule.fromAbility ?? '').toLowerCase().slice(0, 3);
        const to = String(rule.toAbility ?? '').toLowerCase().slice(0, 3);
        if (!from || !to) return 0;
        const fromValue = SchemaAdapters.getAbilityMod(actor, from);
        const toValue = SchemaAdapters.getAbilityMod(actor, to);
        const delta = rule.useBetter === false ? (toValue - fromValue) : Math.max(0, toValue - fromValue);
        return clamp(delta);
      }
      default:
        return 0;
    }
  }

  static _normalizeOutcome(value) {
    const normalized = compactKey(value);
    if (normalized === 'keepbetter' || normalized === 'better' || normalized === 'best') return 'keepBetter';
    return 'keepSecond';
  }
}

export default SkillFeatResolver;

function escapeOfferText(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
