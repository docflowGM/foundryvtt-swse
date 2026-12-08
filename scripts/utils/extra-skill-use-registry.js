import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { SkillUseFilter } from "/systems/foundryvtt-swse/scripts/utils/skill-use-filter.js";
import { TreatInjuryMedicalSecretResolver } from "/systems/foundryvtt-swse/scripts/engine/progression/medical/treat-injury-medical-secret-resolver.js";
import { planQuickSabotage, resolveSaboteurSkillUse } from "/systems/foundryvtt-swse/scripts/engine/progression/utils/saboteur-quick-sabotage.js";
import { HouseRuleService } from "/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js";



const ATHLETICS_COMPONENT_KEYS = ['acrobatics', 'climb', 'jump', 'swim'];
const KNOWLEDGE_SKILL_KEYS = [
  'knowledgeBureaucracy',
  'knowledgeGalacticLore',
  'knowledgeLifeSciences',
  'knowledgePhysicalSciences',
  'knowledgeSocialSciences',
  'knowledgeTactics',
  'knowledgeTechnology',
];

function athleticsConsolidationActive() {
  return HouseRuleService.getBoolean('athleticsConsolidation', false);
}

function isAthleticsComponentKey(skillKey) {
  return ATHLETICS_COMPONENT_KEYS.includes(String(skillKey ?? '').toLowerCase());
}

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

function appendSentence(text, sentence) {
  const base = String(text ?? '').trim();
  const note = String(sentence ?? '').trim();
  if (!note) return base;
  if (base.includes(note)) return base;
  return `${base}${base ? ' ' : ''}${note}`.trim();
}

/**
 * ExtraSkillUseRegistry
 *
 * Loads and normalizes extra skill use compendium data for UI consumers.
 * This is the authoritative hydration seam for character sheets and other
 * non-combat surfaces that need extra skill uses grouped by skill.
 */
export class ExtraSkillUseRegistry {
  static _initialized = false;
  static _items = [];
  static _bySkill = new Map();
  static _initPromise = null;

  static async initialize() {
    if (this._initialized) return;
    if (this._initPromise) return this._initPromise;

    this._initPromise = (async () => {
      try {
        let docs = await this._loadCompendiumItems("foundryvtt-swse.extraskilluses");
        if (!docs.length) {
          docs = await this._loadJsonFallback("data/extraskilluses.json");
          SWSELogger.log("SWSE | ExtraSkillUseRegistry loaded JSON fallback extraskilluses");
        }

        const normalized = docs
          .map((doc) => this._normalize(doc))
          .filter((item) => !!item?.skillKey);

        this._items = normalized;
        this._bySkill = this._groupBySkill(normalized);
        this._initialized = true;

        SWSELogger.log(`SWSE | ExtraSkillUseRegistry initialized: ${normalized.length} extra skill uses across ${this._bySkill.size} skills`);
      } catch (err) {
        SWSELogger.error("SWSE | ExtraSkillUseRegistry initialization failed", err);
        this._items = [];
        this._bySkill = new Map();
        this._initialized = true;
      } finally {
        this._initPromise = null;
      }
    })();

    return this._initPromise;
  }

  static async getForSkill(skillKey, { actor = null, includeInaccessible = false } = {}) {
    await this.initialize();

    const requestedSkillKey = String(skillKey ?? '').trim();
    const athleticsOn = athleticsConsolidationActive();
    const effectiveSkillKey = athleticsOn && isAthleticsComponentKey(requestedSkillKey) ? 'athletics' : requestedSkillKey;
    const lookupKeys = athleticsOn && effectiveSkillKey === 'athletics'
      ? ['athletics', ...ATHLETICS_COMPONENT_KEYS]
      : [effectiveSkillKey];

    const seenKeys = new Set();
    const items = lookupKeys.flatMap((lookupKey) => this._bySkill.get(lookupKey) ?? [])
      .map((item) => effectiveSkillKey === 'athletics' ? this._retargetAthleticsUse(item) : item)
      .filter((item) => {
        const uniqueKey = item?.key ?? item?._source?._id ?? `${item?.skillKey}:${item?.label}`;
        if (seenKeys.has(uniqueKey)) return false;
        seenKeys.add(uniqueKey);
        return true;
      });

    let hydrated = items.map((item) => {
      const accessSource = item?._source ?? item;
      const accessible = actor ? SkillUseFilter.canAccessSkillUse(actor, accessSource) : true;
      const withAccess = {
        ...item,
        accessible,
        hidden: !accessible,
      };
      return this._applyQuickSabotage(this._applyMedicalSecretEnhancements(withAccess, actor), actor);
    });

    if (effectiveSkillKey === 'treatInjury') {
      hydrated = this._appendMedicalSecretVirtualUses(hydrated, actor);
    }

    if (effectiveSkillKey === 'survival') {
      hydrated = this._applySurvivalFeatEnhancements(hydrated, actor);
    }

    if (this._isKnowledgeSkillKey(effectiveSkillKey)) {
      hydrated = this._appendKnowledgeCoreUses(hydrated, effectiveSkillKey, actor);
    }

    if (effectiveSkillKey === 'mechanics') {
      hydrated = this._appendMechanicsAidAnotherUse(hydrated, actor);
    }

    return includeInaccessible ? hydrated : hydrated.filter((item) => item.accessible !== false);
  }

  /**
   * Reflect the shared Quick Sabotage planner in the ACTUAL extra-skill-use
   * catalog. The dispatcher separately consumes this same planner.
   * Do not mutate the published _source record or label a cost committed here.
   */
  static _applyQuickSabotage(item, actor) {
    if (!actor) return item;
    const match = resolveSaboteurSkillUse(item);
    if (match?.application !== 'disable-device') return item;
    const plan = planQuickSabotage(actor, match.complexity);
    if (!plan.improvisedSecurityKitAllowed) return item;

    const time = plan.swiftActions === 2 ? '2 swift actions'
      : plan.swiftActions === 1 ? '1 swift action' : 'full-round';
    const note = `Quick Sabotage: ${time}. If a Security Kit is unavailable, improvised tools may be used.`;
    return {
      ...item,
      time,
      description: appendSentence(item.description, note),
      effect: appendSentence(item.effect, note),
      quickSabotage: { ...plan, actionCostCommitted: false },
      classFeatureSource: 'Saboteur — Quick Sabotage',
    };
  }

  static _retargetAthleticsUse(item) {
    if (!item || item.skillKey === 'athletics') return item;
    const source = item._source ?? {};
    const sourceSystem = source.system ?? {};
    return {
      ...item,
      sourceSkillKey: item.skillKey,
      skillKey: 'athletics',
      sourceType: item.sourceType ?? 'athletics-consolidation',
      sourceLabel: item.sourceLabel ?? `Athletics (${sourceSystem.skillLabel || item.skillKey || 'component'})`,
      _source: {
        ...source,
        system: {
          ...sourceSystem,
          sourceSkill: sourceSystem.skill ?? item.skillKey,
          sourceSkillLabel: sourceSystem.skillLabel ?? item.skillKey,
          skill: 'athletics',
          skillLabel: 'Athletics'
        }
      }
    };
  }

  static async getAllBySkill({ actor = null, includeInaccessible = false } = {}) {
    await this.initialize();

    const result = {};
    for (const skillKey of this._bySkill.keys()) {
      result[skillKey] = await this.getForSkill(skillKey, { actor, includeInaccessible });
    }
    return result;
  }

  static _getActorMedicalSecretHooks(actor) {
    return TreatInjuryMedicalSecretResolver.resolve(actor);
  }

  static _getMedicClassLevel(actor) {
    return TreatInjuryMedicalSecretResolver.getMedicClassLevel(actor);
  }

  static _applicationMatchesMedicalHook(application, hook) {
    return TreatInjuryMedicalSecretResolver.applicationMatches(application, hook);
  }

  static _medicalSecretNote(secret) {
    return TreatInjuryMedicalSecretResolver.noteFor(secret);
  }

  static _applyMedicalSecretEnhancements(item, actor) {
    if (!actor || item?.skillKey !== 'treatInjury') return item;
    const hooks = this._getActorMedicalSecretHooks(actor);
    if (!hooks.size) return item;

    const enhancements = [];
    for (const secret of hooks.values()) {
      if (secret.hook === 'selfTreatment' || this._applicationMatchesMedicalHook(item.label || item.name, secret.hook)) {
        enhancements.push({
          hook: secret.hook,
          name: secret.name,
          note: this._medicalSecretNote(secret),
          modifiers: secret.modifiers || {},
        });
      }
    }

    if (!enhancements.length) return item;
    const notes = enhancements.map((entry) => entry.note);
    const appended = `${item.description || item.effect || ''}${item.description || item.effect ? ' ' : ''}Medical Secret: ${notes.join(' ')}`;
    return {
      ...item,
      description: appended,
      effect: appended,
      medicalSecretEnhanced: true,
      medicalSecretEnhancements: enhancements,
      sourceType: 'medical-secret',
      sourceLabel: enhancements.map((entry) => entry.name).join(', '),
    };
  }

  static _appendMedicalSecretVirtualUses(items, actor) {
    const hooks = this._getActorMedicalSecretHooks(actor);
    if (!hooks.has('treatment')) return items;
    const secret = hooks.get('treatment');
    const hasTreatmentUse = items.some((item) => this._applicationMatchesMedicalHook(item.label || item.name, 'treatment'));
    if (hasTreatmentUse) return items;

    return [
      ...items,
      {
        key: 'medical-secret-improved-treatment',
        label: 'Treat Disease or Radiation',
        name: 'Treat Disease or Radiation',
        skillKey: 'treatInjury',
        dc: null,
        time: '1 hour',
        description: this._medicalSecretNote(secret),
        effect: this._medicalSecretNote(secret),
        trainedOnly: true,
        accessible: true,
        hidden: false,
        medicalSecretEnhanced: true,
        medicalSecretEnhancements: [{ hook: secret.hook, name: secret.name, note: this._medicalSecretNote(secret), modifiers: secret.modifiers || {} }],
        sourceType: 'medical-secret',
        sourceLabel: secret.name,
        _source: {
          name: 'Treat Disease or Radiation',
          system: {
            application: 'Treat Disease or Radiation',
            skill: 'treatInjury',
            trainedOnly: true,
            description: this._medicalSecretNote(secret),
            effect: this._medicalSecretNote(secret),
          },
        },
      },
    ];
  }

  static _isKnowledgeSkillKey(skillKey) {
    return KNOWLEDGE_SKILL_KEYS.includes(String(skillKey || ''));
  }

  static _knowledgeFieldLabel(skillKey) {
    const labels = {
      knowledgeBureaucracy: 'Bureaucracy',
      knowledgeGalacticLore: 'Galactic Lore',
      knowledgeLifeSciences: 'Life Sciences',
      knowledgePhysicalSciences: 'Physical Sciences',
      knowledgeSocialSciences: 'Social Sciences',
      knowledgeTactics: 'Tactics',
      knowledgeTechnology: 'Technology',
    };
    return labels[skillKey] || 'Knowledge';
  }

  static _buildVirtualSkillUse({ key, label, skillKey, dc: rawDc, time, description, trainedOnly = false, sourceLabel = 'Core Rulebook', category = 'knowledge-skill-use', extra = {} }) {
    // a range or formula ('15-25', "target's Will Defense or 10 + target CL") is shown, never sent to the check as a fixed DC
    const { dc, dcText } = this._dcFields(rawDc);
    return {
      key,
      label,
      name: label,
      skillKey,
      dc,
      dcText,
      time,
      description,
      effect: description,
      trainedOnly,
      accessible: true,
      hidden: false,
      sourceType: 'virtual-core-skill-use',
      sourceLabel,
      _source: {
        _id: key,
        name: label,
        type: 'extra-skill-use',
        system: {
          key,
          application: label,
          skill: skillKey,
          dc,
          dcText,
          time,
          description,
          effect: description,
          trainedOnly,
          category,
          source: sourceLabel,
          ...extra,
        },
      },
      ...extra,
    };
  }

  /**
   * Mechanics is trained-only (Core Table 4-2), but the October 2008 errata lets
   * an untrained character use it to Aid Another. The Aid Another (Skill)
   * combat action (aid-another-action-adapter.js) only renders a guided card,
   * so this is the roll surface for that exception: it carries aidAnother:true,
   * which training-rule.js honors for skills flagged untrainedAidAnother.
   * Values mirror the existing Aid Another (Skill) rule data: DC 10, standard
   * action, ally +2 on success, no Take 10 (table-enforced, not automated).
   */
  static _appendMechanicsAidAnotherUse(items, actor = null) {
    const hydrated = Array.isArray(items) ? [...items] : [];
    const existing = new Set(hydrated.map(item => compactKey(item?.key || item?.label || item?.name)).filter(Boolean));
    const entry = this._buildVirtualSkillUse({
      key: 'mechanics-aid-another',
      label: 'Aid Another (Mechanics)',
      skillKey: 'mechanics',
      dc: 10,
      time: 'standard action',
      trainedOnly: false,
      category: 'aid-another-skill-use',
      extra: { aidAnother: true },
      description: 'Help an ally with a Mechanics check. On a result of 10 or higher, the ally gains +2 on that check. Mechanics is trained-only, but untrained characters may use it to Aid Another (errata). You cannot Take 10 on this check; the table applies the ally\'s +2.',
    });
    if ([entry.key, entry.label].map(compactKey).some(k => existing.has(k))) return hydrated;
    const accessible = actor ? SkillUseFilter.canAccessSkillUse(actor, entry._source) : true;
    hydrated.push({ ...entry, accessible, hidden: !accessible });
    return hydrated;
  }

  static _appendKnowledgeCoreUses(items, skillKey, actor = null) {
    const hydrated = Array.isArray(items) ? [...items] : [];
    const existingKeys = new Set(hydrated.map(item => compactKey(item?.key || item?.label || item?.name)).filter(Boolean));
    const fieldLabel = this._knowledgeFieldLabel(skillKey);

    const addIfMissing = (entry) => {
      const keys = [entry.key, entry.label, entry.name].map(compactKey).filter(Boolean);
      if (keys.some(key => existingKeys.has(key))) return;
      const accessSource = entry?._source ?? entry;
      const accessible = actor ? SkillUseFilter.canAccessSkillUse(actor, accessSource) : true;
      const withAccess = { ...entry, accessible, hidden: !accessible };
      hydrated.push(withAccess);
      keys.forEach(key => existingKeys.add(key));
    };

    addIfMissing(this._buildVirtualSkillUse({
      key: `${skillKey}-common-knowledge`,
      label: 'Common Knowledge',
      skillKey,
      dc: 10,
      time: 'no action / GM adjudicated',
      trainedOnly: false,
      description: `Answer a basic question about ${fieldLabel}. Common Knowledge is not trained-only; a DC 10 check covers basic facts related to the field of study.`,
    }));

    addIfMissing(this._buildVirtualSkillUse({
      key: `${skillKey}-expert-knowledge`,
      label: 'Expert Knowledge (Trained Only)',
      skillKey,
      dc: '15-25',
      time: 'swift action',
      trainedOnly: true,
      description: `Answer a question about ${fieldLabel} requiring expertise. The DC is typically 15 for simple questions, 20 for moderate questions, or 25 for tough questions, adjusted by the GM for personal experience.`,
    }));

    if (skillKey === 'knowledgeTactics') {
      addIfMissing(this._buildVirtualSkillUse({
        key: 'knowledge-tactics-anticipate-enemy-strategy',
        label: 'Anticipate Enemy Strategy (Trained Only)',
        skillKey,
        dc: "target's Will Defense or 10 + target CL",
        time: 'move action',
        trainedOnly: true,
        sourceLabel: 'Clone Wars Campaign Guide',
        description: "Designate a target in line of sight and make a Knowledge (Tactics) check to anticipate its likely next action. Success reveals likely movement, attack target, attack intent, or special strategy at the GM's discretion; changed circumstances can change the target's plan.",
      }));

      addIfMissing(this._buildVirtualSkillUse({
        key: 'knowledge-tactics-battlefield-tactics',
        label: 'Battlefield Tactics (Trained Only)',
        skillKey,
        dc: 20,
        time: '3 swift actions on consecutive rounds',
        trainedOnly: true,
        sourceLabel: 'Clone Wars Campaign Guide',
        description: 'If you are the Commander in a Unit during Mass Combat, use Knowledge (Tactics) to grant extra Standard Actions to other characters in your Unit. Requires three Swift Actions made on consecutive rounds to activate.',
      }));
    }

    return hydrated;
  }

  static _actorHasFeat(actor, featName) {
    if (!actor || !featName) return false;
    const wanted = normalizeText(featName);
    const items = typeof actor.items?.filter === 'function'
      ? actor.items.filter(item => item?.type === 'feat')
      : Array.from(actor.items ?? []).filter(item => item?.type === 'feat');
    return items.some(item => normalizeText(item?.name) === wanted && item?.system?.disabled !== true);
  }

  static _applySurvivalFeatEnhancements(items, actor) {
    if (!actor) return items;
    let hydrated = Array.isArray(items) ? [...items] : [];

    if (this._actorHasFeat(actor, 'Ample Foraging')) {
      hydrated = hydrated.map((item) => {
        const labelKey = compactKey(item?.label ?? item?.name ?? item?.key ?? '');
        if (!labelKey.includes('basicsurvival')) return item;
        const note = 'Ample Foraging: if creatures consume the food found by this Basic Survival check, they gain a +2 morale bonus to Fortitude Defense until the start of the next day; the GM adjudicates who consumed the food and when the benefit expires.';
        const description = appendSentence(item.description || item.effect || '', note);
        return {
          ...item,
          description,
          effect: appendSentence(item.effect || item.description || '', note),
          featEnhanced: true,
          featEnhancements: [
            ...(Array.isArray(item.featEnhancements) ? item.featEnhancements : []),
            {
              feat: 'Ample Foraging',
              type: 'basic-survival-food-fortitude-bonus',
              note,
              bonus: { defense: 'fortitude', type: 'morale', value: 2, duration: 'untilStartOfNextDay' }
            }
          ],
          sourceType: item.sourceType ?? 'feat-enhanced',
          sourceLabel: [item.sourceLabel, 'Ample Foraging'].filter(Boolean).join(', ')
        };
      });
    }

    if (this._actorHasFeat(actor, 'Survivor of Ryloth')) {
      const exists = hydrated.some(item => compactKey(item?.key ?? item?.label ?? item?.name ?? '') === 'survivorofryloth');
      if (!exists) {
        const note = 'Once per hour in extreme heat or extreme cold, make a Survival check. You and up to 10 allies can use the result in place of Fortitude Defense against the hourly Extreme Heat or Extreme Cold attack; GM adjudicates environment timing and affected allies.';
        hydrated.push({
          key: 'survivor-of-ryloth',
          label: 'Survivor of Ryloth',
          name: 'Survivor of Ryloth',
          skillKey: 'survival',
          dc: 'Use result as Fortitude Defense',
          time: 'once per hour',
          description: note,
          effect: note,
          trainedOnly: false,
          accessible: true,
          hidden: false,
          featEnhanced: true,
          featEnhancements: [{ feat: 'Survivor of Ryloth', type: 'extreme-temperature-fortitude-substitution', note }],
          sourceType: 'feat',
          sourceLabel: 'Survivor of Ryloth',
          _source: {
            name: 'Survivor of Ryloth',
            type: 'extra-skill-use',
            system: {
              application: 'Survivor of Ryloth',
              skill: 'survival',
              trainedOnly: false,
              dc: 'Use result as Fortitude Defense',
              time: 'once per hour',
              description: note,
              effect: note,
              featRequired: 'Survivor of Ryloth',
              category: 'feat-skill-use'
            }
          }
        });
      }
    }

    return hydrated;
  }

  static _groupBySkill(items) {
    const bySkill = new Map();
    for (const item of items) {
      const bucket = bySkill.get(item.skillKey) ?? [];
      bucket.push(item);
      bySkill.set(item.skillKey, bucket);
    }

    for (const [skillKey, bucket] of bySkill.entries()) {
      bucket.sort((a, b) => {
        const aDc = this._sortableDc(a.dc);
        const bDc = this._sortableDc(b.dc);
        if (aDc !== bDc) return aDc - bDc;
        return String(a.label).localeCompare(String(b.label));
      });
      bySkill.set(skillKey, bucket);
    }

    return bySkill;
  }

  static _sortableDc(dc) {
    if (typeof dc === "number") return dc;
    if (typeof dc === "string") {
      const match = dc.match(/-?\d+/);
      if (match) return Number(match[0]);
    }
    return Number.POSITIVE_INFINITY;
  }

  static _normalize(raw) {
    const system = raw?.system ?? {};
    const application = system.application ?? raw?.name ?? "Unknown Skill Use";

    // Routing priority for skill key:
    // 1. system.skill (authoritative for regenerated entries with explicit metadata)
    // 2. system.skillKey (legacy fallback)
    // 3. fuzzy name matching (last resort for unclassified entries)
    //
    // When we fall back to inference, emit a debug warning so silent
    // misroutes are at least visible in console — explicit metadata is
    // always preferable to name-sniffing.
    let skillInput;
    if (system.skill) {
      skillInput = system.skill;
    } else if (system.skillKey) {
      skillInput = system.skillKey;
    } else {
      skillInput = SkillUseFilter.getSkillKeyForApplication({ application });
      SWSELogger.debug("SWSE | ExtraSkillUseRegistry falling back to inferred skill key", {
        application,
        inferredSkillKey: skillInput,
        sourcePack: raw?.pack ?? null,
        docId: raw?._id ?? null
      });
    }
    const skillKey = this._normalizeSkillKey(skillInput);

    const description = this._firstNonEmpty(
      system.description?.value,
      system.description,
      system.effect,
      system.notes,
      raw?.description,
      ""
    );

    const trainedOnly = Boolean(system.trainedOnly) || /\(trained\)/i.test(application) || /trained only/i.test(description);

    return {
      key: system.key ?? raw?._id ?? foundry.utils.randomID(),
      label: application,
      name: application,
      skillKey,
      // `dc` is a fixed DC only (it decides the check's verdict); a source DC that is not a single number travels as `dcText` and is shown to
      // the table, never parsed into a number (tools/skill-engine/reconcile-extra-skill-uses.mjs).
      ...ExtraSkillUseRegistry._dcFields(system.dc ?? system.DC ?? null, system.dcText),
      time: system.time ?? system.actionTypeRaw ?? null,
      description,
      effect: system.effect ?? description,
      trainedOnly,
      sourcePack: raw?.pack ?? null,
      _source: {
        application,
        ...raw,
        system: {
          ...system,
          application,
          skill: skillKey,
          trainedOnly,
          description,
          effect: system.effect ?? description
        }
      }
    };
  }

  static _normalizeSkillKey(value) {
    if (!value) return null;

    const normalized = String(value)
      .trim()
      .replace(/[()]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, " ")
      .toLowerCase();

    const directMap = {
      "acrobatics": "acrobatics",
      "balance": "acrobatics",
      "tumble": "acrobatics",
      "escape": "acrobatics",
      "fall": "acrobatics",
      "prone": "acrobatics",
      "catch": "acrobatics",
      "gravity": "acrobatics",
      "nimble": "acrobatics",
      "climb": "climb",
      "handholds": "climb",
      "footholds": "climb",
      "surface": "climb",
      "rock": "climb",
      "tree": "climb",
      "falling": "climb",
      "deception": "deception",
      "feint": "deception",
      "deceptive": "deception",
      "alternate story": "deception",
      "cheat": "deception",
      "innuendo": "deception",
      "endurance": "endurance",
      "forced march": "endurance",
      "hold breath": "endurance",
      "ignore hunger": "endurance",
      "ignore thirst": "endurance",
      "run": "endurance",
      "sleep": "endurance",
      "extreme temperatures": "endurance",
      "gather information": "gatherInformation",
      "gatherinformation": "gatherInformation",
      "analysis": "gatherInformation",
      "black market": "gatherInformation",
      "intel": "gatherInformation",
      "initiative": "initiative",
      "start battle": "initiative",
      "jump": "jump",
      "knowledge": "knowledge",
      "identify": "knowledge",
      "knowledge bureaucracy": "knowledgeBureaucracy",
      "knowledge galactic lore": "knowledgeGalacticLore",
      "knowledge life sciences": "knowledgeLifeSciences",
      "knowledge physical sciences": "knowledgePhysicalSciences",
      "knowledge social sciences": "knowledgeSocialSciences",
      "knowledge tactics": "knowledgeTactics",
      "knowledge technology": "knowledgeTechnology",
      "mechanics": "mechanics",
      "disable device": "mechanics",
      "jury rig": "mechanics",
      "recharge shields": "mechanics",
      "repair": "mechanics",
      "modify droid": "mechanics",
      "reprogram": "mechanics",
      "regulate power": "mechanics",
      "refit": "mechanics",
      "improve access": "mechanics",
      "tampering": "mechanics",
      "shut down": "mechanics",
      "perception": "perception",
      "avoid surprise": "perception",
      "eavesdrop": "perception",
      "listen": "perception",
      "notice": "perception",
      "search": "perception",
      "sense deception": "perception",
      "sense influence": "perception",
      "spotter": "perception",
      "persuasion": "persuasion",
      "haggle": "persuasion",
      "bribery": "persuasion",
      "intimidate": "persuasion",
      "pilot": "pilot",
      "ride": "ride",
      "stealth": "stealth",
      "hide": "stealth",
      "sleight": "stealth",
      "drop": "stealth",
      "survival": "survival",
      "terrain": "survival",
      "swim": "swim",
      "treat injury": "treatInjury",
      "treatinjury": "treatInjury",
      "surgery": "treatInjury",
      "critical care": "treatInjury",
      "first aid": "treatInjury",
      "use computer": "useComputer",
      "usecomputer": "useComputer",
      "erase program": "useComputer",
      "use the force": "useTheForce",
      "usetheforce": "useTheForce"
    };

    if (directMap[normalized]) return directMap[normalized];

    const squashed = normalized.replace(/\s+/g, "");
    if (directMap[squashed]) return directMap[squashed];

    return value;
  }

  static _firstNonEmpty(...values) {
    return values.find((value) => value !== undefined && value !== null && String(value).trim() !== "") ?? "";
  }

  static async _loadCompendiumItems(packId) {
    const pack = game?.packs?.get(packId);
    if (!pack) {
      SWSELogger.warn(`SWSE | Missing compendium: ${packId}`);
      return [];
    }

    try {
      const docs = await pack.getDocuments();
      return docs.map((doc) => doc.toObject());
    } catch (err) {
      SWSELogger.error(`SWSE | Failed to load compendium ${packId}`, err);
      return [];
    }
  }

  /** A number (or an all-digit string) is a fixed DC; any other wording is `dcText` with no fixed DC. */
  static _dcFields(dc, dcText = null) {
    if (typeof dc === "number" && Number.isFinite(dc)) return { dc, dcText: dcText || null };
    const text = String(dc ?? "").trim();
    if (/^\d+$/.test(text)) return { dc: Number(text), dcText: dcText || null };
    return { dc: null, dcText: dcText || text || null };
  }

  static async _loadJsonFallback(path) {
    try {
      const response = await fetch(`systems/foundryvtt-swse/${path}`);
      if (!response.ok) return [];
      const data = await response.json();
      return Array.isArray(data) ? data.map((item, idx) => ({
        _id: `json-extra-skill-use-${idx}`,
        name: item.name || item.application,
        system: {
          ...item,
          application: item.application || item.name,
          ...ExtraSkillUseRegistry._dcFields(item.dc ?? item.DC ?? null, item.dcText),
          effect: item.effect ?? "",
          time: item.time ?? null,
          description: item.description ?? item.effect ?? "",
          skill: item.skill ?? SkillUseFilter.getSkillKeyForApplication({ application: item.application || item.name })
        }
      })) : [];
    } catch (err) {
      SWSELogger.error(`SWSE | Failed to load JSON fallback ${path}`, err);
      return [];
    }
  }
}
