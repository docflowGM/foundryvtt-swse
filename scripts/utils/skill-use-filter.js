import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { halfLevel } from "/systems/foundryvtt-swse/scripts/utils/math-utils.js";
import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";
import { SkillFeatResolver } from "/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js";
import { resolveSaboteurSkillUse, planQuickSabotage, executeQuickSabotage } from "/systems/foundryvtt-swse/scripts/engine/progression/utils/saboteur-quick-sabotage.js";
import { ActionEconomyConsumption } from "/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-consumption.js";
import { HouseRuleService } from "/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js";
import { planSkillUseAcceleration, executeAcceleratedSkillUse } from "/systems/foundryvtt-swse/scripts/engine/skills/rules/skill-use-acceleration.js";
import { EncounterUseTracker } from "/systems/foundryvtt-swse/scripts/engine/feats/encounter-use-tracker.js";

const ATHLETICS_COMPONENT_KEYS = ['acrobatics', 'climb', 'jump', 'swim'];

function athleticsConsolidationActive() {
  return HouseRuleService.getBoolean('athleticsConsolidation', false);
}

function isAthleticsComponentKey(skillKey) {
  return ATHLETICS_COMPONENT_KEYS.includes(String(skillKey ?? '').toLowerCase());
}

function getAthleticsSkillForActor(actor) {
  if (!actor || !athleticsConsolidationActive()) return null;
  const skills = actor.system?.skills ?? {};
  const existing = skills.athletics ?? {};
  const trained = existing.trained === true || ATHLETICS_COMPONENT_KEYS.some((key) => skills[key]?.trained === true);
  const focused = existing.focused === true || ATHLETICS_COMPONENT_KEYS.some((key) => skills[key]?.focused === true);
  const miscMod = Number.isFinite(Number(existing.miscMod))
    ? Number(existing.miscMod)
    : ATHLETICS_COMPONENT_KEYS.reduce((sum, key) => sum + (Number(skills[key]?.miscMod) || 0), 0);
  return {
    ...existing,
    label: existing.label ?? 'Athletics',
    selectedAbility: existing.selectedAbility || 'dex',
    trained,
    focused,
    miscMod
  };
}

/**
 * Skill Use Application Filtering and Rolling Utility
 * Handles filtering skill use applications based on character capabilities
 * and automatic skill rolling for skill-specific applications
 */

export class SkillUseFilter {

  /**
   * Check if an actor can access a specific skill use application
   * @param {Actor} actor - The actor to check
   * @param {Object} skillUse - The skill use application object from extraskilluses
   * @returns {boolean} True if the actor can access this skill use
   */
  static canAccessSkillUse(actor, skillUse) {
    if (!actor || !skillUse) {return false;}

    // Structured requirement predicates apply regardless of which skill the
    // use belongs to -- checked before the UTF/generic-skill branches below
    // so a droid-only, shield-generator-only entry (e.g. the Endurance
    // shield-restoration check) is never handed to an ineligible actor to
    // begin with, not merely rejected after a roll.
    if (!this._meetsStructuredRequirements(actor, skillUse)) {
      return false;
    }

    // Prefer explicit structured metadata when present. Normalized registry
    // entries carry `system.skill` (and sometimes top-level `skill`) with the
    // authoritative skill key, which is far more reliable than sniffing the
    // application-name string.
    const structuredSkill = skillUse?.system?.skill ?? skillUse?.skill ?? null;
    if (structuredSkill === 'useTheForce') {
      return this.canUseTheForce(actor);
    }
    if (structuredSkill) {
      // Non-UTF skills have no further access gate at this layer.
      return true;
    }

    // Fallback: string-based detection for unstructured entries (legacy /
    // JSON fallback / entries missing explicit metadata).
    const applicationName = skillUse.application || '';
    if (this.isUseTheForceApplication(applicationName)) {
      return this.canUseTheForce(actor);
    }

    return true;
  }

  /**
   * Structured skill-use entitlement requirements, evaluated at the same
   * canonical access seam every accessible-uses list and roll dispatch
   * already goes through (getAllBySkill's filter, canAccessSkillUse's own
   * callers) -- not a sheet-only filter. Currently supports the two
   * requirements the droid Endurance shield-restoration record declares;
   * add more here if future content needs them, rather than duplicating
   * this check at each call site.
   * @private
   */
  static _meetsStructuredRequirements(actor, skillUse) {
    if (this._readSkillUseField(skillUse, 'requiresDroid') === true && !this._isDroidActor(actor)) {
      return false;
    }
    if (this._readSkillUseField(skillUse, 'requiresShieldGenerator') === true && !this._hasStoredShieldResource(actor)) {
      return false;
    }
    return true;
  }

  /** Same droid test DerivedCalculator itself uses (derived-calculator.js:507). */
  static _isDroidActor(actor) {
    return actor?.type === 'droid' || actor?.system?.isDroid === true;
  }

  /**
   * Whether an actor has a STORED personal shield resource -- the same
   * condition DerivedCalculator's own shield projection uses to decide
   * `stored: true` (derived-calculator.js's Shield Rating block: `shieldMax
   * > 0 || storedValue > 0 || legacyCurrent > 0`, where `shieldMax =
   * Math.max(storedMax, legacyMax)`). Deliberately does NOT read
   * `derived.shield.current`, which a transient Force Shield ActiveEffect
   * can override directly -- that would let a temporary Force power stand
   * in for "equipped with an onboard shield generator," which it is not.
   * Same authority as DerivedCalculator, not a second shield SSOT.
   */
  static _hasStoredShieldResource(actor) {
    const shields = actor?.system?.shields || {};
    const storedMax = Number(shields.max ?? shields.rating ?? 0) || 0;
    const storedValue = Number(shields.value ?? 0) || 0;
    const legacyMax = Number(actor?.system?.shieldRating ?? 0) || 0;
    const legacyCurrent = Number(actor?.system?.currentSR ?? 0) || 0;
    return storedMax > 0 || storedValue > 0 || legacyMax > 0 || legacyCurrent > 0;
  }

  /**
   * Check if a skill use application is for Use the Force
   * @param {string} applicationName - The name of the skill use application
   * @returns {boolean} True if this is a Use the Force application
   */
  static isUseTheForceApplication(applicationName) {
    if (!applicationName) {return false;}

    // Stable structural marker: canonical UTF entries carry a parenthetical
    // "(Use the Force...)" qualifier, e.g.
    //   "Move Light Object — Catch Thrown Weapon (Use the Force, Trained Only)"
    // Match this first — it is robust across dash variants and base-power
    // rewording, and it avoids false positives from unrelated applications
    // that happen to reference a Force power name in passing.
    if (/\(\s*use the force\b/i.test(applicationName)) {
      return true;
    }

    // Legacy base-power name list, kept for backwards compatibility with
    // entries that predate the parenthetical marker convention.
    const utfApplications = [
      'Force Trance',
      'Move Light Object',
      'Search Your Feelings',
      'Sense Force',
      'Sense Surroundings',
      'Telepathy',
      'Breath Control',
      'Place Other in Force Trance',
      'Place other in Force Trance'
    ];

    // Normalize the application name for comparison:
    // - Remove various dash/separator variants (en-dash, em-dash, hyphen, etc.)
    // - Lowercase for case-insensitive comparison
    const normalizedAppName = applicationName
      .toLowerCase()
      .replace(/[–—-]/g, ' '); // Replace en-dash, em-dash, hyphen with space

    // Check if application name includes any UTF application
    return utfApplications.some(name => {
      const normalizedName = name.toLowerCase().replace(/[–—-]/g, ' ');
      return normalizedAppName.includes(normalizedName);
    });
  }

  /**
   * Check if an actor can use the Force
   * @param {Actor} actor - The actor to check
   * @returns {boolean} True if the actor can use the Force
   */
  static canUseTheForce(actor) {
    // Droids can never use the Force
    if (actor.type === 'droid' || actor.system?.isDroid) {
      return false;
    }

    // Check for Force Sensitivity feat
    const hasForceSensitivityFeat = actor.items.some(i =>
      i.type === 'feat' && (
        i.name.toLowerCase().includes('force sensitivity') ||
        i.name.toLowerCase().includes('force sensitive')
      )
    );

    if (hasForceSensitivityFeat) {
      return true;
    }

    // Check for Force-sensitive class
    const hasForceSensitiveClass = actor.items.some(i =>
      i.type === 'class' && i.system?.forceSensitive === true
    );

    if (hasForceSensitiveClass) {
      return true;
    }

    // Check if Use the Force skill is trained (implies Force Sensitivity)
    const utfSkill = actor.system?.skills?.useTheForce;
    if (utfSkill?.trained) {
      return true;
    }

    return false;
  }

  /**
   * Filter a list of skill use applications for an actor
   * @param {Actor} actor - The actor
   * @param {Array} skillUses - Array of skill use applications
   * @returns {Array} Filtered array of skill uses the actor can access
   */
  static filterSkillUses(actor, skillUses) {
    if (!actor || !skillUses) {return [];}

    return skillUses.filter(skillUse => this.canAccessSkillUse(actor, skillUse));
  }

  /**
   * Get the appropriate skill key for a skill use application
   * @param {Object} skillUse - The skill use application
   * @returns {string} The skill key to use for rolling (e.g., 'useTheForce', 'mechanics')
   */
  static getSkillKeyForApplication(skillUse) {
    if (!skillUse) {return null;}

    const structuredSkill = SkillFeatResolver.resolveSkillUseSkillKey(skillUse);
    if (structuredSkill) {return structuredSkill;}

    const source = skillUse?._source ?? skillUse;
    const system = source?.system ?? skillUse?.system ?? {};
    const applicationName = skillUse.application || skillUse.label || skillUse.name || system.application || source?.name || '';
    if (!applicationName) {return null;}

    // Use the Force applications
    if (this.isUseTheForceApplication(applicationName)) {
      return 'useTheForce';
    }

    // Map other skill use applications to their skill keys
    const skillMap = {
      'climb': 'climb',
      'feint': 'deception',
      'deceptive': 'deception',
      'gather information': 'gatherInformation',
      'knowledge': 'knowledge',
      'jump': 'jump',
      'disable device': 'mechanics',
      'jury-rig': 'mechanics',
      'recharge shields': 'mechanics',
      'repair': 'mechanics',
      'modify droid': 'mechanics',
      'persuasion': 'persuasion',
      'haggle': 'persuasion',
      'bribery': 'persuasion',
      'intimidate': 'persuasion',
      'pilot': 'pilot',
      'increase vehicle speed': 'pilot',
      'avoid collision': 'pilot',
      'dogfight': 'pilot',
      'sneak': 'stealth',
      'conceal': 'stealth',
      'pick pocket': 'stealth',
      'snipe': 'stealth',
      'survival': 'survival',
      'track': 'survival',
      'first aid': 'treatInjury',
      'revivify': 'treatInjury',
      'heal damage': 'treatInjury',
      'long-term care': 'treatInjury',
      'access information': 'useComputer',
      'backtrail': 'useComputer',
      'astrogate': 'useComputer'
    };

    // Find matching skill
    const lowerAppName = applicationName.toLowerCase();
    for (const [key, skillKey] of Object.entries(skillMap)) {
      if (lowerAppName.includes(key)) {
        return skillKey;
      }
    }

    return null;
  }

  /**
   * Roll a skill check for a skill use application
   * @param {Actor} actor - The actor using the skill
   * @param {Object} skillUse - The skill use application
   * @param {Object} options - Additional options for the roll
   * @returns {Promise<Roll>} The resulting roll
   */
  /** Plain-language questions for declared context flags; any other flag is shown by name. */
  static DECLARED_CONTEXT_QUESTIONS = Object.freeze({
    pilotOfVehicle: 'Are you the pilot of a vehicle for this check?'
  });

  /**
   * Ask the player to declare the circumstances a skill-use substitution requires, using Foundry's own confirm dialog. Returns the options,
   * with the declared flags added to `contextFlags` (and listed in `declaredContextFlags`) when confirmed. Never prompts when the caller
   * supplies `promptDeclaredContext: false`, when no substitution is waiting on context, or when no dialog API exists (then nothing is applied).
   * @private
   */
  static async _collectDeclaredSubstitutionContext(actor, skillUse, skillKey, options = {}) {
    if (options?.promptDeclaredContext === false) return options;
    const pending = SkillFeatResolver.getUndeclaredSubstitutionContexts?.(actor, skillUse, skillKey, options) ?? [];
    const confirm = options?.confirmDeclaredContext
      ?? globalThis.foundry?.applications?.api?.DialogV2?.confirm?.bind(globalThis.foundry.applications.api.DialogV2);
    if (!pending.length || typeof confirm !== 'function') return options;
    const declared = [];
    for (const entry of pending) {
      const flags = entry.flags.filter((flag) => !declared.includes(flag));
      if (!flags.length) continue;
      const questions = flags.map((flag) => this.DECLARED_CONTEXT_QUESTIONS[flag] ?? `Declare: ${flag}?`);
      const toLabel = SkillFeatResolver.getSkillLabel?.(entry.toSkill) ?? entry.toSkill;
      const yes = await confirm({
        window: { title: `${entry.sourceName}: declare circumstances` },
        content: `<p>${questions.join('<br>')}</p><p>If yes, ${entry.sourceName} lets you use ${toLabel} for this check (player-declared; the GM may overrule).</p>`
      });
      if (yes === true) declared.push(...flags);
    }
    if (!declared.length) return options;
    const contextFlags = [...new Set([...(Array.isArray(options.contextFlags) ? options.contextFlags : []), ...declared])];
    return { ...options, contextFlags, declaredContextFlags: declared };
  }

  /** The accelerated plan for this use when a declared skill-use acceleration rule applies and its once-per-encounter use is available. Read-only. */
  static _planAcceleration(actor, skillUse, skillKey) {
    const inCombat = !!game?.combat?.started;
    // Outside an encounter nothing is recorded or blocked: the table tracks "once per encounter" (EncounterUseTracker is encounter-scoped).
    const plan = planSkillUseAcceleration(actor, skillUse, skillKey);
    if (!plan) return null;
    if (plan.oncePer === 'encounter' && inCombat && !EncounterUseTracker.canUse(actor, plan.featureKey, { oncePer: 'encounter' })) return null;
    return plan;
  }

  /**
   * Hybrid Tabletop Adjudication Policy: the player declares that they are using an accelerating feat (Gearhead) for this check. Honors an
   * explicit `options.accelerateSkillUse` (true/false); otherwise asks with Foundry's confirm dialog. Never prompts when
   * `promptDeclaredContext` is false or no dialog API exists (then nothing is accelerated).
   * @private
   */
  static async _collectDeclaredAcceleration(actor, skillUse, skillKey, options = {}) {
    if (typeof options?.accelerateSkillUse === 'boolean') return options;
    if (options?.promptDeclaredContext === false) return options;
    const plan = SkillUseFilter._planAcceleration(actor, skillUse, skillKey);
    const confirm = options?.confirmDeclaredContext
      ?? globalThis.foundry?.applications?.api?.DialogV2?.confirm?.bind(globalThis.foundry.applications.api.DialogV2);
    if (!plan || typeof confirm !== 'function') return options;
    const penalty = plan.checkPenalty ? ` The check takes ${plan.checkPenalty >= 0 ? '+' : ''}${plan.checkPenalty}.` : '';
    const yes = await confirm({
      window: { title: `${plan.sourceName}: use for this check?` },
      content: `<p>${plan.label}.${penalty} This can be used once per encounter.</p><p>Use ${plan.sourceName} for this check?</p>`
    });
    return { ...options, accelerateSkillUse: yes === true };
  }

  static async rollSkillUseApplication(actor, skillUse, options = {}) {
    if (!actor || !skillUse) {
      ui.notifications.warn('Invalid actor or skill use application');
      return null;
    }

    if (!this.canAccessSkillUse(actor, skillUse)) {
      ui.notifications.warn(`${actor.name} cannot use this skill application`);
      return null;
    }

    let skillKey = this.getSkillKeyForApplication(skillUse);
    if (!skillKey) {
      ui.notifications.warn('Could not determine skill for this application');
      return null;
    }

    if (athleticsConsolidationActive() && isAthleticsComponentKey(skillKey)) {
      skillKey = 'athletics';
    }

    // Declared context (Hybrid Tabletop Adjudication Policy): a substitution waiting on a circumstance no character data can verify (e.g.
    // Hyperspace Savant's pilotOfVehicle) is offered to the player to declare; the engine then applies the published substitution.
    options = await this._collectDeclaredSubstitutionContext(actor, skillUse, skillKey, options);
    const substitution = SkillFeatResolver.resolveSkillUseSubstitution(actor, skillUse, skillKey, options);
    if (substitution && options.declaredContextFlags?.length) substitution.contextSource = 'player-declared';
    if (substitution?.skillKey) {
      skillKey = athleticsConsolidationActive() && isAthleticsComponentKey(substitution.skillKey) ? 'athletics' : substitution.skillKey;
      ui?.notifications?.info?.(`${substitution.sourceName}: using ${SkillFeatResolver.getSkillLabel(skillKey)} for this skill use.`);
    }

    options = await this._collectDeclaredAcceleration(actor, skillUse, skillKey, options);
    const skill = actor.system.skills?.[skillKey]
      ?? actor.system.derived?.skills?.[skillKey]
      ?? (skillKey === 'athletics' ? getAthleticsSkillForActor(actor) : null);
    if (!skill) {
      ui.notifications.warn(`Skill ${skillKey} not found on ${actor.name}`);
      return null;
    }

    if (skillKey === 'useTheForce' && !skill.trained && actor.system?.derived?.skills?.useTheForce?.trained !== true) {
      ui.notifications.warn('Use the Force requires Force Sensitivity or training.');
      return null;
    }

    const saboteurApplication = skillKey === 'mechanics'
      ? resolveSaboteurSkillUse(skillUse) : null;
    const quickSabotage = saboteurApplication?.application === 'disable-device'
      ? planQuickSabotage(actor, saboteurApplication.complexity) : null;

    // The generic sheet path previously bypassed MechanicsUses entirely.
    // Validate the exact source application and charge its expedited action
    // before the normal RollCore skill check, instead of rolling a second,
    // incompatible skill total via the old MechanicsUses convenience service.
    if (saboteurApplication && skill?.trained !== true
      && actor.system?.derived?.skills?.mechanics?.trained !== true) {
      ui?.notifications?.warn?.('Mechanics requires training for this application.');
      return null;
    }
    if (quickSabotage && options?.hasSecurityKit === false
      && !quickSabotage.improvisedSecurityKitAllowed) {
      ui?.notifications?.warn?.('A Security Kit is required; this actor lacks Quick Sabotage.');
      return null;
    }

    // Accelerated use (Gearhead): declared by the player; Quick Sabotage keeps its own swift-action pricing when it applies.
    const acceleration = options?.accelerateSkillUse === true && !quickSabotage?.quick
      ? SkillUseFilter._planAcceleration(actor, skillUse, skillKey) : null;
    const dc = this._parseDc(skillUse.dc ?? skillUse.DC ?? skillUse.system?.dc ?? skillUse._source?.system?.dc);
    const { rollSkillCheck } = await import('/systems/foundryvtt-swse/scripts/rolls/skills.js');
    const perform = async () => {
      const roll = await rollSkillCheck(actor, skillKey, {
        ...options,
        // a shield-restoring use resolves with the returned result (_dispatchRestoreShieldRating), so its rerolls come first
        ...(SkillUseFilter.getRestoreShieldRatingAmount(skillUse) > 0 ? { resultConsumer: skillUse?.label ?? skillUse?.name ?? 'Restore shields' } : {}),
        dc,
        skillUse,
        substitution,
        useKey: skillUse?.useKey ?? skillUse?.key ?? skillUse?._source?._id ?? null,
        actionType: quickSabotage?.quick ? 'swift'
          : (acceleration && acceleration.to !== 'longer' ? acceleration.to
            : (options?.actionType ?? skillUse?.actionType ?? skillUse?.system?.actionType ?? null)),
        // the printed -10 for a half-time accelerated check rides the existing custom-modifier channel (one stacked contribution)
        ...(acceleration?.checkPenalty ? { customModifier: Number(options?.customModifier || 0) + acceleration.checkPenalty } : {})
      });
      if (!roll && quickSabotage?.quick)
        throw new Error('Quick Sabotage skill check did not complete; action refund required');
      await this._dispatchRestoreShieldRating(actor, skillUse, dc, roll, options);
      return roll;
    };

    if (quickSabotage?.quick) {
      return executeQuickSabotage({
        actor, plan: quickSabotage,
        spend: (owner, type, metadata) => ActionEconomyConsumption.spend(owner, type, metadata),
        perform,
      });
    }
    if (acceleration) {
      return executeAcceleratedSkillUse({
        actor, plan: acceleration, perform,
        spend: (owner, type, metadata) => ActionEconomyConsumption.spend(owner, type, metadata),
        tracker: EncounterUseTracker,
        inCombat: !!game?.combat?.started,
      });
    }
    return perform();
  }

  /**
   * Recharge Shields (Mechanics) / Restore Shields (Droid, Endurance) are
   * real skill-use records (packs/extraskilluses.db, sourced from
   * data/extraskilluses.json) carrying a `restoreShieldRating` field, with
   * no prior dispatch surface to ActorEngine.rechargeShields(). This is the
   * single seam every skill-use roll passes through, so it dispatches here
   * rather than adding sheet-specific mutation.
   *
   * The two are NOT the same shape: the droid Endurance check is a droid
   * restoring its own shields (roller === target, `selfTarget: true` +
   * `requiresDroid: true` on the record); Mechanics is an operator
   * recharging a vehicle/device's shields (roller !== target, never the
   * roller itself). The generic skill-use dialog this dispatches from
   * (character-like-sheet.js's _runCanonicalExtraSkillUse -> here) has no
   * established convention for threading a vehicle/device actor through it
   * today -- the only place a vehicle actor is known is
   * crew-skill-router.js's rollVehicleCrewSkill(), which now calls into
   * this same dispatch (via rollSkillUseApplication) supplying
   * `options.vehicleActor`. So rather than invent a second target picker,
   * this reads that convention (or the generic `targetActor` fallback) and
   * fails closed with no mutation to the roller when neither is present,
   * per the explicit RAW distinction that Mechanics never recharges the
   * operator's own shields.
   * @private
   */
  static async _dispatchRestoreShieldRating(actor, skillUse, dc, roll, options = {}) {
    const amount = SkillUseFilter.getRestoreShieldRatingAmount(skillUse);
    if (amount <= 0 || !roll) return;

    const total = Number(roll?.total ?? NaN);
    const success = !Number.isFinite(dc) || (Number.isFinite(total) && total >= dc);
    if (!success) return;

    const target = SkillUseFilter.resolveShieldRechargeTarget({ roller: actor, skillUse, options });
    if (!target) {
      ui?.notifications?.warn?.(`${skillUse?.name ?? skillUse?.label ?? 'Recharge Shields'}: no vehicle or device was specified to recharge.`);
      return;
    }

    const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
    const result = await ActorEngine.rechargeShields(target, { amount });

    if (result.max <= 0) {
      ui?.notifications?.warn?.(`${target.name} has no shield resource to recharge.`);
    } else if (result.restored > 0) {
      ui?.notifications?.info?.(`${target.name} restores ${result.restored} Shield Rating (${result.current}/${result.max}).`);
    }
  }

  /**
   * Read a semantic field off a skill-use record regardless of shape: a
   * plain test-constructed object with the field at top level, or a real
   * ExtraSkillUseRegistry-normalized object (scripts/utils/extra-skill-use-registry.js
   * #_normalize) that carries custom compendium/JSON fields under
   * `_source.system.*` (its `...system` spread preserves any field not
   * explicitly overridden by normalization).
   * @private
   */
  static _readSkillUseField(skillUse, key) {
    return skillUse?.[key]
      ?? skillUse?.system?.[key]
      ?? skillUse?._source?.system?.[key]
      ?? skillUse?._source?.[key];
  }

  /**
   * Pure lookup, exported for unit testing without a full skill-roll pipeline.
   */
  static getRestoreShieldRatingAmount(skillUse) {
    const amount = Number(SkillUseFilter._readSkillUseField(skillUse, 'restoreShieldRating'));
    return Number.isFinite(amount) && amount > 0 ? amount : 0;
  }

  /**
   * Pure target resolution, exported for unit testing. Returns the actor
   * whose system.shields should be mutated, or null when none can be
   * truthfully resolved (never guessed).
   *
   * Two invariants, added after independent review found the first wiring
   * pass safe but incomplete:
   *  - a `selfTarget` record defers to `_meetsStructuredRequirements()` --
   *    the SAME structured-requirement authority `canAccessSkillUse()` uses
   *    (requiresDroid, requiresShieldGenerator) -- rather than duplicating
   *    the droid predicate here. A second review round found the resolver
   *    still had its own narrower `roller?.type !== 'droid'` check even
   *    after `canAccessSkillUse()` was taught the broader
   *    `actor.type==='droid' || actor.system.isDroid` identity, so an
   *    actor eligible under the access gate (and certified eligible by
   *    that gate's own tests) could pass the roll and then be rejected
   *    here anyway. One authority now decides both, so availability and
   *    dispatch cannot drift apart again -- and a shieldless droid that
   *    somehow bypasses the pre-roll gate is rejected here too, rather
   *    than reaching ActorEngine.rechargeShields() to merely no-op at
   *    max 0.
   *  - a non-selfTarget record can NEVER resolve to the roller, even if a
   *    caller mistakenly passes `targetActor: actor` -- this is the
   *    original Mechanics-recharges-the-operator defect, closed at the
   *    resolver level so no future caller can silently reintroduce it.
   */
  static resolveShieldRechargeTarget({ roller, skillUse, options = {} }) {
    const selfTarget = SkillUseFilter._readSkillUseField(skillUse, 'selfTarget') === true;
    if (selfTarget) {
      if (!SkillUseFilter._meetsStructuredRequirements(roller, skillUse)) return null;
      return roller ?? null;
    }

    const target = options?.vehicleActor ?? options?.targetActor ?? null;
    if (!target || target === roller) return null;
    return target;
  }

  /**
   * Find the shield-recharge skill-use record matching a target shape
   * (self-target droid restoration vs. external vehicle/device recharge)
   * out of a skill's full extra-use list, without sniffing display labels.
   * Used by crew-skill-router.js to locate the canonical Mechanics record
   * for the vehicle crew "Recharge Shields" action.
   */
  static findShieldRechargeUse(uses, { selfTarget = false } = {}) {
    return (uses ?? []).find((use) =>
      SkillUseFilter.getRestoreShieldRatingAmount(use) > 0
      && (SkillUseFilter._readSkillUseField(use, 'selfTarget') === true) === selfTarget
    ) ?? null;
  }

  static _parseDc(value) {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    const match = String(value ?? '').match(/-?\d+/);
    return match ? Number(match[0]) : null;
  }

  /**
   * Get a human-readable label for a skill key
   * @param {string} skillKey - The skill key
   * @returns {string} Human-readable skill label
   */
  static _getSkillLabel(skillKey) {
    const labels = {
      'useTheForce': 'Use the Force',
      'gatherInformation': 'Gather Information',
      'treatInjury': 'Treat Injury',
      'useComputer': 'Use Computer',
      'acrobatics': 'Acrobatics',
      'climb': 'Climb',
      'deception': 'Deception',
      'endurance': 'Endurance',
      'initiative': 'Initiative',
      'jump': 'Jump',
      'knowledge': 'Knowledge',
      'mechanics': 'Mechanics',
      'perception': 'Perception',
      'persuasion': 'Persuasion',
      'pilot': 'Pilot',
      'ride': 'Ride',
      'stealth': 'Stealth',
      'survival': 'Survival',
      'swim': 'Swim'
    };

    return labels[skillKey] || skillKey;
  }
}

// Make available globally
Hooks.once('init', () => {
  if (!game.swse) {game.swse = {};}
  if (!game.swse.utils) {game.swse.utils = {};}
  game.swse.utils.SkillUseFilter = SkillUseFilter;
  // FC-087: protected custom-skill-roller.js reads game.swse.utils.math.halfLevel; merge, never replace.
  game.swse.utils.math = { ...(game.swse.utils.math || {}), halfLevel };
});

SWSELogger.log('SWSE | Skill Use Filter utility loaded');
