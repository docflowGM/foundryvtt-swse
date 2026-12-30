/**
 * DerivedCalculator — Derived Layer Orchestrator
 *
 * PHASE 2 COMPLETION: The ONLY place in the system where ANY derived values are computed.
 * This is the SOLE authority for all derived calculations.
 *
 * Computes:
 * - Ability modifiers (from base attributes)
 * - HP max, base, and totals
 * - BAB (base attack bonus)
 * - Defense totals (fortitude, reflex, will)
 * - Initiative derived
 * - Force/Destiny points derived
 * - Modifier breakdown for UI
 *
 * Called from actor.prepareDerivedData() after all mutations complete.
 *
 * Contract:
 * - Reads from: actor.system.* (base actor fields) + actor.system.progression.*
 * - Writes ONLY to: actor.system.derived.* (derived outputs, V2 authority)
 * - No mutations, no side effects beyond setting derived values
 * - Pure input → output transformer
 */

import { projectPersonalShield } from "/systems/foundryvtt-swse/scripts/engine/effects/armor-usage-resolver.js";
import { HouseRuleService } from "/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js";
import { BABCalculator } from "/systems/foundryvtt-swse/scripts/actors/derived/bab-calculator.js";
import { DefenseCalculator } from "/systems/foundryvtt-swse/scripts/actors/derived/defense-calculator.js";
import { ModifierEngine } from "/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js";
import { createLedgerEntry, ledgerEntryFromModifier, resolveSkillLedger } from "/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-ledger.js";
import { DerivedOverrideEngine } from "/systems/foundryvtt-swse/scripts/engine/abilities/passive/derived-override-engine.js";
import { swseLogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { evaluateStatePredicates } from "/systems/foundryvtt-swse/scripts/engine/abilities/passive/passive-state.js";
import { MutationIntegrityLayer } from "/systems/foundryvtt-swse/scripts/governance/sentinel/mutation-integrity-layer.js";
import { actorHasSkillFocusForSkill } from "/systems/foundryvtt-swse/scripts/actors/derived/skill-focus-identity.js";
import { getHalfCharacterLevel, getLevelSplit } from "/systems/foundryvtt-swse/scripts/actors/derived/level-split.js";
import { CANONICAL_SKILL_DEFS, canonicalizeSkillKey, normalizeSkillMap } from "/systems/foundryvtt-swse/scripts/utils/skill-normalization.js";
import { SkillRules } from "/systems/foundryvtt-swse/scripts/engine/skills/SkillRules.js";
import { isRankedModeEnabled, deriveTrainedFromRanks } from "/systems/foundryvtt-swse/scripts/engine/skills/ranked-skills-engine.js";
import { getDamageThresholdSizeBonus, getGrappleSizeModifier, computeGrappleBonus, isActorSizeUnresolved } from "/systems/foundryvtt-swse/scripts/engine/combat/combat-stat-rules.js";
import { DamageTypeRules } from "/systems/foundryvtt-swse/scripts/engine/combat/damage-type-rules.js";
import { MetaResourceFeatResolver } from "/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js";
import { ActorPerfDiagnostics } from "/systems/foundryvtt-swse/scripts/utils/actor-perf-diagnostics.js";
import { isPerformanceDiagnosticsEnabled } from "/systems/foundryvtt-swse/scripts/utils/performance-utils.js";

export class DerivedCalculator {
  static _computeCache = new Map();
  static _computeCacheOrder = [];
  static _computeCacheMax = 120;
  static _computeInFlight = new Map();

  static _cloneUpdates(value) {
    if (value == null || typeof value !== 'object') return value;
    try {
      if (typeof structuredClone === 'function') return structuredClone(value);
    } catch (_err) {
      // Fall through to Foundry/JSON clone.
    }
    try {
      return foundry?.utils?.deepClone?.(value) ?? JSON.parse(JSON.stringify(value));
    } catch (_err) {
      return JSON.parse(JSON.stringify(value));
    }
  }

  static _rememberComputeResult(key, updates) {
    if (!key) return;
    this._computeCache.set(key, this._cloneUpdates(updates));
    const existing = this._computeCacheOrder.indexOf(key);
    if (existing >= 0) this._computeCacheOrder.splice(existing, 1);
    this._computeCacheOrder.push(key);
    while (this._computeCacheOrder.length > this._computeCacheMax) {
      const stale = this._computeCacheOrder.shift();
      if (stale) this._computeCache.delete(stale);
    }
  }

  static clearCaches(actorId = null) {
    if (!actorId) {
      this._computeCache.clear();
      this._computeCacheOrder.length = 0;
      this._computeInFlight.clear();
      try { ModifierEngine.clearCaches?.(); } catch (_err) { /* best-effort cache clear */ }
      try { DefenseCalculator.clearCaches?.(); } catch (_err) { /* best-effort cache clear */ }
      try { BABCalculator.clearCaches?.(); } catch (_err) { /* best-effort cache clear */ }
      return;
    }

    const prefix = `${actorId}|`;
    for (const key of Array.from(this._computeCache.keys())) {
      if (key.startsWith(prefix)) this._computeCache.delete(key);
    }
    for (const key of Array.from(this._computeInFlight.keys())) {
      if (key.startsWith(prefix)) this._computeInFlight.delete(key);
    }
    this._computeCacheOrder = this._computeCacheOrder.filter(key => !key.startsWith(prefix));
    try { ModifierEngine.clearCaches?.(actorId); } catch (_err) { /* best-effort cache clear */ }
    try { DefenseCalculator.clearCaches?.(actorId); } catch (_err) { /* best-effort cache clear */ }
  }

  static getActorComputeSignature(actor) {
    const perfEnabled = isPerformanceDiagnosticsEnabled();
    const start = perfEnabled ? performance.now() : 0;
    try {
      return this._getActorComputeSignatureImpl(actor);
    } finally {
      if (perfEnabled) ActorPerfDiagnostics.recordDerivedSignatureCost(performance.now() - start);
    }
  }

  static _getActorComputeSignatureImpl(actor) {
    if (!actor?.id) return null;
    const actorRevision = actor?._stats?.modifiedTime
      ?? actor?._source?._stats?.modifiedTime
      ?? actor?.system?._version
      ?? actor?.system?.modifiedTime
      ?? null;
    if (!actorRevision) return null;

    const items = Array.from(actor?.items ?? [])
      .map(item => [
        item?.id ?? item?._id ?? 'no-id',
        item?.type ?? 'unknown',
        item?._stats?.modifiedTime ?? item?._source?._stats?.modifiedTime ?? item?.system?._version ?? '',
        item?.system?.quantity ?? '',
        item?.system?.equipped ?? item?.system?.isEquipped ?? '',
        item?.system?.weaponPosture ?? '',
        JSON.stringify(item?.system?.weaponOccupancy ?? ''),
        JSON.stringify(item?.flags?.['foundryvtt-swse']?.fireState?.wielded ?? ''),
        item?.system?.uses?.value ?? item?.system?.ammo?.value ?? ''
      ].join(':'))
      .sort()
      .join('|');

    const effects = Array.from(actor?.effects ?? [])
      .map(effect => [
        effect?.id ?? effect?._id ?? 'no-id',
        effect?._stats?.modifiedTime ?? effect?._source?._stats?.modifiedTime ?? '',
        effect?.disabled === true ? 'disabled' : 'enabled'
      ].join(':'))
      .sort()
      .join('|');

    return [actor.id, actor.type ?? 'actor', actorRevision, items, effects].join('|');
  }

  /**
   * Resolve class levels from the canonical progression ledger when present,
   * with an embedded class-item fallback for newly-created/migrating actors.
   *
   * Several V2 chargen paths now materialize class items before the older
   * system.progression.classLevels ledger is populated.  BAB and defense class
   * bonuses must not show as zero during that window; class items are already
   * the sheet-visible source for class/level identity, so use them as the
   * authoritative fallback for derived calculations.
   *
   * @param {Actor} actor
   * @param {Array} classLevels
   * @returns {Array<{class:string, level:number}>}
   */
  static _resolveClassLevels(actor, classLevels = []) {
    const normalizeEntry = (entry = {}) => {
      const className = entry.class
        ?? entry.name
        ?? entry.className
        ?? entry.classId
        ?? entry.id
        ?? null;
      const level = Number(entry.level ?? entry.value ?? entry.levels ?? 0) || 0;
      if (!className || level <= 0) return null;
      return { class: String(className), level };
    };

    const fromProgression = Array.isArray(classLevels)
      ? classLevels.map(normalizeEntry).filter(Boolean)
      : [];
    if (fromProgression.length > 0) return fromProgression;

    const classItems = Array.from(actor?.items ?? []).filter((item) => item?.type === 'class');
    const fromItems = classItems.map((item) => {
      const system = item?.system ?? {};
      const className = system.className
        ?? system.class_name
        ?? system.name
        ?? system.classId
        ?? item?.name
        ?? null;
      const level = Number(system.level ?? system.levels ?? system.value ?? 0) || 0;
      if (!className || level <= 0) return null;
      return { class: String(className), level };
    }).filter(Boolean);

    return fromItems;
  }

  /**
   * Compute all derived values for an actor.
   * Called from prepareDerivedData() during recalculation pass.
   *
   * @param {Actor} actor - the actor being recalculated
   * @param {Object} [options={}]
   * @param {string|null} [options.signature] - Pre-computed cache signature from
   *   a caller that already ran getActorComputeSignature(actor) this tick (e.g.
   *   SWSEV2BaseActor._computeDerivedAsync's own coalescing check), so the
   *   items/effects scan-sort-join isn't repeated for the same actor state.
   * @returns {Promise<Object>} update object to apply to derived system fields
   */
  static async computeAll(actor, options = {}) {
    const cacheKey = options.signature !== undefined ? options.signature : this.getActorComputeSignature(actor);
    if (cacheKey && this._computeCache.has(cacheKey)) {
      ActorPerfDiagnostics.recordDerivedCacheEvent('hit');
      return this._cloneUpdates(this._computeCache.get(cacheKey));
    }
    if (cacheKey && this._computeInFlight.has(cacheKey)) {
      ActorPerfDiagnostics.recordDerivedCacheEvent('inflight');
      const updates = await this._computeInFlight.get(cacheKey);
      return this._cloneUpdates(updates);
    }
    ActorPerfDiagnostics.recordDerivedCacheEvent('miss');

    const computePromise = (async () => {
      try {
        // PHASE 3 AUDITING: Record derived recalculation
        MutationIntegrityLayer.recordDerivedRecalc();

      const prog = actor.system.progression || {};
      const classLevels = this._resolveClassLevels(actor, prog.classLevels || []);

      // ========================================
      // PHASE 0: Modifier Pipeline Integration
      // ========================================
      // Compute the modifier-source signature once so the three ModifierEngine
      // entry points below (getAllModifiers/aggregateAll/buildModifierBreakdown)
      // don't each independently re-scan/sort/join actor.items+effects for the
      // same unchanged actor state within this single computeAll() cycle.
      const modifierSignature = ModifierEngine.getActorModifierSourceSignature(actor);

      // Collect all modifiers from every source
      const allModifiers = await ModifierEngine.getAllModifiers(actor, { signature: modifierSignature });

      // Aggregate modifiers: group by target, apply stacking rules
      const modifierMap = await ModifierEngine.aggregateAll(actor, { signature: modifierSignature });

      // Extract specific adjustments for calculators
      const hpAdjustment = modifierMap['hp.max'] || 0;
      const defenseAdjustments = {
        fort: modifierMap['defense.fortitude'] || 0,
        ref: modifierMap['defense.reflex'] || 0,
        will: modifierMap['defense.will'] || 0
      };
      const babAdjustment = modifierMap['bab.total'] || 0;

      swseLogger.debug(`[DerivedCalculator] Modifier adjustments: HP=${hpAdjustment}, Fort=${defenseAdjustments.fort}, Ref=${defenseAdjustments.ref}, Will=${defenseAdjustments.will}, BAB=${babAdjustment}`);

      // ========================================
      // Compute all derived values (base only)
      // ========================================
      // PHASE 4: HP is now mirror-only (ActorEngine.recomputeHP is sole writer of system.hp.max)
      // Do NOT call HPCalculator.calculate() - that is now owned by ActorEngine
      const hp = {
        base: actor.system.hp?.max || 1,
        max: actor.system.hp?.max || 1,
        // 3N-DC P0: a CURRENT HP of 0 is a real value (a downed actor), not "missing". The truthy fallback (`value || max`) mirrored full HP for an
        // actor at 0 HP. Only a missing/non-numeric value falls back to max.
        value: Number.isFinite(Number(actor.system.hp?.value)) && actor.system.hp?.value !== null && actor.system.hp?.value !== ''
          ? Number(actor.system.hp.value)
          : (actor.system.hp?.max || 1),
        total: actor.system.hp?.max || 1,
        adjustment: 0 // Adjustments are part of ActorEngine.recomputeHP, not derived
      };
      const babDetail = await BABCalculator.calculateDetailed(classLevels, { adjustment: babAdjustment });
      const bab = babDetail.total;
      const defenses = await DefenseCalculator.calculate(actor, classLevels, { adjustments: defenseAdjustments });

      // Build update object (all writes go to system.derived.*)
      const updates = {};

      // ========================================
      // Level Split (Heroic vs Nonheroic)
      // ========================================
      const { heroicLevel, nonheroicLevel } = getLevelSplit(actor);
      updates['system.derived.heroicLevel'] = heroicLevel;
      updates['system.derived.nonheroicLevel'] = nonheroicLevel;

      // ========================================
      // Ability Modifiers (Phase 2: moved from DataModel)
      // ========================================
      // Canonical stored abilities path is system.attributes.<key>.{base, racial, temp, enhancement}
      // system.attributes is canonical; system.abilities is a read-only compatibility mirror.
      // Derived computes totals and modifiers, written to system.derived.attributes.<key>
      updates['system.derived.attributes'] = {};
      const attributes = actor.system.attributes || actor.system.abilities || {};
      const coerceAbilityNumber = (value, fallback = 0) => {
        const number = Number(value);
        return Number.isFinite(number) ? number : fallback;
      };
      for (const [key, ability] of Object.entries(attributes)) {
        const base = coerceAbilityNumber(ability.base, 10);
        const racial = coerceAbilityNumber(ability.racial ?? ability.species, 0);
        const enhancement = coerceAbilityNumber(ability.enhancement ?? ability.misc, 0);
        const temp = coerceAbilityNumber(ability.temp, 0);
        const total = base + racial + enhancement + temp;
        const mod = Math.floor((total - 10) / 2);
        updates['system.derived.attributes'][key] = {
          base,
          racial,
          enhancement,
          temp,
          total,
          mod
        };
      }

      // ========================================
      // Initiative Derived (Phase 2: moved from DataModel)
      // ========================================
      const dexMod = (updates['system.derived.attributes']?.dex?.mod) || 0;
      const initiativeAdjustment = modifierMap['initiative.total'] || 0;
      updates['system.derived.initiative'] = {
        dexModifier: dexMod,
        adjustment: initiativeAdjustment,
        total: dexMod + initiativeAdjustment
      };

      // ========================================
      // Force/Destiny Points (PHASE 10+: REMOVED from derived)
      // ========================================
      // DECISION: Force Points and Destiny Points are stored-authoritative, not derived.
      // - system.forcePoints.value = current FP (user-managed via spend/gain)
      // - system.forcePoints.max = max FP (calculated and stored at chargen/levelup/class-change)
      //
      // Dead fields removed:
      // - system.forcePoints.classBonus (read but never written; no rule or data backing it)
      // - derived.forcePoints (was echoing stale classBonus logic)
      // - derived.destinyPoints (similar dead logic)
      //
      // Sheet reads directly from system.forcePoints.{value,max} (canonical contract).
      // See scripts/data/force-points.js for max FP calculation and lifecycle triggers.

      // HP: Mirror-only pattern (Phase 4)
      // ActorEngine.recomputeHP() is the sole writer of system.hp.max
      // DerivedCalculator mirrors system.hp.max → system.derived.hp for UI compatibility
      updates['system.derived.hp'] = {
        base: hp.base,
        max: hp.max,
        total: hp.max,
        value: hp.value,
        adjustment: 0 // No independent adjustments (all in ActorEngine.recomputeHP)
      };

      // BAB
      if (bab >= 0) {
        updates['system.derived.bab'] = bab;
        updates['system.derived.babAdjustment'] = babAdjustment;
        // 3N-DC: say whether this BAB is certified (exact class progression) or an estimate / startup-deferred value. Additive; `bab` stays numeric.
        updates['system.derived.babProvenance'] = babDetail.provenance;
      }

      // ========================================
      // Grapple Bonus Derived (BAB + max(STR, DEX) + Size + Species bonuses)
      // SWSE: use whichever of STR or DEX modifier is higher
      // ========================================
      // The actual arithmetic lives in combat-stat-rules.js#computeGrappleBonus()
      // -- the single grapple formula in the codebase, shared with
      // resolveGrappleBonus()'s actor-reading fallback used by
      // houserule-grapple.js. This pass supplies its own freshly computed
      // current-pass inputs directly (deliberately NOT calling
      // resolveGrappleBonus(actor), since some of these values --
      // `bab`, `updates['system.derived.attributes']` -- may not yet be
      // written onto `actor` itself mid-pass, and re-reading them off
      // `actor` via SchemaAdapters here could see stale prior-cycle data).
      // Previously this block also hand-copied its own size table (now
      // removed -- see getGrappleSizeModifier()) and had an independent
      // bug: `bab` here is a plain number (BABCalculator.calculate()'s
      // return type), so the old `bab.total` read undefined, making
      // system.derived.grappleBonus always NaN. That was silently masked
      // on the sheet by PanelContextBuilder.js's Number.isFinite() guard
      // falling back to its own duplicate formula -- see the ledger's
      // Grapple domain for the live proof.
      const strMod = (updates['system.derived.attributes']?.str?.mod) || 0;
      const speciesGrapple = actor.system?.speciesCombatBonuses?.grapple || actor.system?.speciesTraitBonuses?.combat?.grapple || 0;
      const coreGrappleBonus = computeGrappleBonus({
        bab,
        strMod,
        dexMod,
        sizeMod: getGrappleSizeModifier(actor),
        speciesBonus: speciesGrapple
      });
      // Static, always-on Grapple contributions beyond the core formula --
      // e.g. a background's permanent competence bonus (Enslaved's "Grapple
      // Survivor", +2) -- are layered on exactly once, here, using the same
      // modifierMap already built above for HP/defenses/BAB/skills/DT.
      // Mode-gated bonuses (Expert Grappler's GRAPPLE_BONUS rule, Grapple
      // Resistance) are deliberately NOT included: those are genuinely
      // contextual (they apply only during a specific kind of grapple
      // check, per their own authored `mode`/`modes` metadata) and are
      // added on top of this static total, once, at roll time by
      // SWSEGrappling._rollGrappleBonus() -- see the Grapple domain
      // section's static/contextual boundary audit.
      const grappleStaticModifier = Number(modifierMap['grapple']) || 0;
      const grappleBonus = coreGrappleBonus + grappleStaticModifier;
      updates['system.derived.grappleBonus'] = grappleBonus;
      updates['system.derived.grappleBonusParts'] = {
        core: coreGrappleBonus,
        staticModifiers: grappleStaticModifier,
        // P5C-RATCHET-AMEND-36: with no recorded size the core's size term is ABSENT (0), so this bonus is INCOMPLETE, not a finished total.
        sizeUnresolved: isActorSizeUnresolved(actor),
        total: grappleBonus
      };

      // Defenses
      if (defenses.fortitude) {
        updates['system.derived.defenses'] = updates['system.derived.defenses'] || {};
        updates['system.derived.defenses'].fortitude = {
          base: defenses.fortitude.base,
          total: defenses.fortitude.total,
          adjustment: defenseAdjustments.fort,
          stateBonus: defenses.fortitude.stateBonus ?? 0,
          classBonus: defenses.fortitude.classBonus ?? 0,
          heroicLevel: defenses.fortitude.heroicLevel ?? 0,
          levelContribution: defenses.fortitude.levelContribution ?? defenses.fortitude.heroicLevel ?? 0,
          speciesBonus: defenses.fortitude.speciesBonus ?? 0,
          speciesSource: defenses.fortitude.speciesSource ?? null,
          miscBonus: defenses.fortitude.miscBonus ?? 0,
          armorBonus: defenses.fortitude.armorBonus ?? 0,
          abilityKey: defenses.fortitude.abilityKey ?? 'con',
          abilityMod: defenses.fortitude.abilityMod ?? 0,
          conditionPenalty: defenses.fortitude.conditionPenalty ?? 0
        };
      }
      if (defenses.reflex) {
        updates['system.derived.defenses'] = updates['system.derived.defenses'] || {};
        updates['system.derived.defenses'].reflex = {
          base: defenses.reflex.base,
          total: defenses.reflex.total,
          adjustment: defenseAdjustments.ref,
          stateBonus: defenses.reflex.stateBonus ?? 0,
          classBonus: defenses.reflex.classBonus ?? 0,
          heroicLevel: defenses.reflex.heroicLevel ?? 0,
          levelContribution: defenses.reflex.levelContribution ?? defenses.reflex.armorContribution ?? defenses.reflex.heroicLevel ?? 0,
          speciesBonus: defenses.reflex.speciesBonus ?? 0,
          speciesSource: defenses.reflex.speciesSource ?? null,
          miscBonus: defenses.reflex.miscBonus ?? 0,
          armorBonus: defenses.reflex.armorBonus ?? 0,
          armorContribution: defenses.reflex.armorContribution ?? 0,
          sizeModifier: defenses.reflex.sizeModifier ?? 0,
          abilityKey: defenses.reflex.abilityKey ?? 'dex',
          abilityMod: defenses.reflex.abilityMod ?? 0,
          conditionPenalty: defenses.reflex.conditionPenalty ?? 0,
          // P5C-RATCHET-AMEND-36/39: the incomplete markers DefenseCalculator sets travel with the derived Reflex (readers use
          // isReflexDefenseIncomplete: sizeUnresolved || incomplete). Recomputed every pass; never stored.
          sizeUnresolved: defenses.reflex.sizeUnresolved === true,
          incomplete: defenses.reflex.incomplete === true,
          incompleteReasons: Array.isArray(defenses.reflex.incompleteReasons) ? [...defenses.reflex.incompleteReasons] : []
        };
      }
      if (defenses.will) {
        updates['system.derived.defenses'] = updates['system.derived.defenses'] || {};
        updates['system.derived.defenses'].will = {
          base: defenses.will.base,
          total: defenses.will.total,
          adjustment: defenseAdjustments.will,
          stateBonus: defenses.will.stateBonus ?? 0,
          classBonus: defenses.will.classBonus ?? 0,
          heroicLevel: defenses.will.heroicLevel ?? 0,
          levelContribution: defenses.will.levelContribution ?? defenses.will.heroicLevel ?? 0,
          speciesBonus: defenses.will.speciesBonus ?? 0,
          speciesSource: defenses.will.speciesSource ?? null,
          miscBonus: defenses.will.miscBonus ?? 0,
          armorBonus: defenses.will.armorBonus ?? 0,
          abilityKey: defenses.will.abilityKey ?? 'wis',
          abilityMod: defenses.will.abilityMod ?? 0,
          conditionPenalty: defenses.will.conditionPenalty ?? 0
        };
      }
      if (defenses.flatFooted) {
        updates['system.derived.defenses'] = updates['system.derived.defenses'] || {};
        updates['system.derived.defenses'].flatFooted = {
          base: defenses.flatFooted.base,
          total: defenses.flatFooted.total,
          adjustment: defenseAdjustments.ref,
          stateBonus: defenses.flatFooted.stateBonus ?? 0,
          classBonus: defenses.flatFooted.classBonus ?? 0,
          heroicLevel: defenses.flatFooted.heroicLevel ?? 0,
          levelContribution: defenses.flatFooted.levelContribution ?? defenses.flatFooted.armorContribution ?? defenses.flatFooted.heroicLevel ?? 0,
          speciesBonus: defenses.flatFooted.speciesBonus ?? 0,
          speciesSource: defenses.flatFooted.speciesSource ?? null,
          miscBonus: defenses.flatFooted.miscBonus ?? 0,
          armorBonus: defenses.flatFooted.armorBonus ?? 0,
          armorContribution: defenses.flatFooted.armorContribution ?? 0,
          sizeModifier: defenses.flatFooted.sizeModifier ?? 0,
          abilityKey: defenses.flatFooted.abilityKey ?? 'dex',
          abilityMod: defenses.flatFooted.abilityMod ?? 0,
          conditionPenalty: defenses.flatFooted.conditionPenalty ?? 0
        };
      }

      // ========================================
      // Skills Derived (Phase 4: moved from DataModel._prepareSkills)
      // SSOT: system.derived.skills[skillKey].total is the CANONICAL skill modifier
      // ========================================
      // IMPORTANT: This is the SINGLE SOURCE OF TRUTH for skill rolls.
      // system.derived.skills[skillKey].total includes:
      //   - Ability modifier (from derived.attributes[abilityKey].mod)
      //   - Training bonus (+5 if trained)
      //   - Skill focus bonus (+5 if focused)
      //   - Half-level bonus
      //   - Miscellaneous user modifier
      //   - Species skill bonuses
      //   - Feat/talent bonuses (from ModifierEngine)
      //   - PASSIVE/STATE conditional bonuses
      //   - Armor check penalties (if applicable)
      //   - Condition track penalties (from derived.damage.conditionPenalty)
      //
      // Skills rolls call RollCore.execute() with:
      //   baseBonus = derived.skills[skillKey].total
      //   modifierTotal = ModifierEngine.aggregateTarget() (situational mods only)
      //   formula = 1d20 + baseBonus + modifierTotal
      //
      // If derived.skills is missing/uninitialized, rollSkill() logs a warning
      // and returns null (graceful fallback, no recompute).
      updates['system.derived.skills'] = {};
      const skillData = CANONICAL_SKILL_DEFS;

      const normalizedSkills = normalizeSkillMap(actor.system.skills);
      // Half-level is derived from the level-split authority, not a persisted system field.
      // system.halfLevel can be absent/stale during Foundry prepareData/update cycles,
      // which caused trained skills to miss the +1 at level 2 and similar level-up flows.
      const halfLevel = getHalfCharacterLevel(actor); // skills: one-half CHARACTER level (3N-DC)
      const isDroid = actor?.type === 'droid' || actor.system.isDroid || false;
      const droidUntrainedSkills = ['acrobatics', 'climb', 'jump', 'perception'];
      const talentNames = this._getTalentNameSet(actor);
      const hasTalentNamed = (name) => talentNames.has(this._normalizeNameKey(name));
      const hasForceIntuition = hasTalentNamed('Force Intuition');
      const hasForceDeception = hasTalentNamed('Force Deception');
      const hasForceTreatment = hasTalentNamed('Force Treatment');
      const hasForcePersuasion = hasTalentNamed('Force Persuasion');
      const hasInsightOfTheForce = hasTalentNamed('Insight of the Force');
      const logicUpgradeSkillSwapTargets = this._getLogicUpgradeSkillSwapTargetSet(actor);
      const passiveStateSkillModifiers = this._getPassiveStateSkillModifiers(actor);

      // Get occupation bonus from actor flags
      let occupationBonus = null;
      if (actor.flags?.['foundryvtt-swse']?.occupationBonus) {
        occupationBonus = actor.flags['foundryvtt-swse'].occupationBonus;
      }

      // PHASE 4: Get species skill bonuses from canonical Phase 3 actor state
      // Phase 3 stores passive bonuses in flags.foundryvtt-swse.speciesPassiveBonuses as {target: [{value, type, trait, conditions}]}
      // Extract skill bonuses and sum them by skill key
      const speciesPassiveBonuses = actor.flags?.['foundryvtt-swse']?.speciesPassiveBonuses || {};
      const speciesSkillContributions = {};
      const addSpeciesContribution = (target, bonus, sourceId) => {
        if (!target) return;
        (speciesSkillContributions[target] ??= []).push({ ...bonus, sourceId: bonus?.sourceId || sourceId, sourceName: bonus?.trait || bonus?.label || sourceId });
      };
      for (const [target, bonuses] of Object.entries(speciesPassiveBonuses)) {
        if (Array.isArray(bonuses)) for (const bonus of bonuses) addSpeciesContribution(target, bonus, `species:${bonus?.trait || 'trait'}`);
      }

      // GM/compendium-granted special ability items can carry the same passive skill
      // bonus shape as species flags. This lets a GM drag a reusable ability such as
      // "Empathy" or "Soothing Pheromones" onto any actor without changing species.
      for (const item of actor.items || []) {
        const itemBonuses = item?.flags?.['foundryvtt-swse']?.passiveSkillBonuses || item?.system?.specialAbility?.passiveSkillBonuses || [];
        if (!Array.isArray(itemBonuses)) continue;
        for (const bonus of itemBonuses) addSpeciesContribution(bonus?.target, bonus, `item:${item?.id || item?.name}`);
      }
      // Static modifiers per target BEFORE stacking: the skill ledger resolves stacking once over every contribution.
      const staticModifiersByTarget = await ModifierEngine.getStaticModifiersByTarget(actor, { signature: modifierSignature });
      // Occupation untrained-competence modifiers target skill.<display name>.untrained_competence; index them by canonical skill key.
      const untrainedCompetenceBySkill = new Map();
      for (const [target, mods] of staticModifiersByTarget) {
        const m = /^skill\.(.+)\.untrained_competence$/.exec(String(target));
        const key = m ? canonicalizeSkillKey(m[1]) : null;
        if (key) untrainedCompetenceBySkill.set(key, [...(untrainedCompetenceBySkill.get(key) || []), ...mods]);
      }
      const isSkillFocusModifier = (mod) => /skill\s*focus|skill[_-]?focus/i.test(`${mod?.sourceName || ''} ${mod?.description || ''} ${mod?.id || ''} ${mod?.sourceId || ''}`);

      for (const [skillKey, skillDef] of Object.entries(skillData)) {
        const skill = normalizedSkills[skillKey];

        // Phase 3C: Canonical skill schema = {trained, miscMod, focused, selectedAbility}.
        // Legacy compendium droids may contribute static numeric totals; honor those instead
        // of re-deriving from partial schema to avoid crashes and noisy warnings.
        if (skill.legacyStaticTotal === true && Number.isFinite(Number(skill.legacyTotal))) {
          const legacyTotal = Number(skill.legacyTotal);
          updates['system.derived.skills'][skillKey] = {
            label: skillKey,
            ability: skill.selectedAbility || skillDef.defaultAbility,
            selectedAbility: skill.selectedAbility || skillDef.defaultAbility,
            total: legacyTotal,
            trained: skill.trained || false,
            focused: skill.focused || false,
            miscMod: Number.isFinite(Number(skill.miscMod)) ? Number(skill.miscMod) : 0,
            armorPenalty: 0,
            conditionPenalty: 0,
            featBonus: 0,
            speciesBonus: 0,
            stateBonus: 0,
            halfLevel: 0,
            trainedBonus: 0,
            focusBonus: 0,
            occupationBonus: 0,
            breakdown: [{ key: 'imported', label: 'Imported/static total', value: legacyTotal, source: 'legacy-static-total' }],
            math: { total: legacyTotal, parts: [{ key: 'imported', label: 'Imported/static total', value: legacyTotal, source: 'legacy-static-total' }], verified: true },
            untrained: skillDef.untrained !== false
          };
          continue;
        }

        // Phase 3C: Canonical skill schema = {trained, miscMod, focused, selectedAbility}
        // Derived uses these to compute skill totals. Schema is initialized by progression.
        // Get ability modifier
        const abilityKey = skill.selectedAbility || skillDef.defaultAbility;
        const abilityMod = (isDroid && abilityKey === 'con')
          ? 0
          : ((updates['system.derived.attributes']?.[abilityKey]?.mod) || 0);

        // Skill Engine V2 (hard cutover): the skill total is ONE typed contribution list resolved once by the skill ledger over the shared
        // stacking authority (ModifierUtils, Core p.241). No bucket is pre-summed outside it.
        const skillMiscMod = Number.isFinite(Number(skill.miscMod)) ? Number(skill.miscMod) : 0;
        const ledgerTarget = `skill.${skillKey}`;
        const contributions = [];
        const add = (data) => { if (data && Number(data.value) !== 0) contributions.push(createLedgerEntry({ target: ledgerTarget, type: 'untyped', ...data })); };
        const addModifier = (mod, origin) => { const e = ledgerEntryFromModifier(mod, { target: ledgerTarget, origin }); if (e) contributions.push(e); };

        add({ sourceId: 'ability', sourceName: `${String(abilityKey).toUpperCase()} modifier`, value: abilityMod, origin: 'ability', component: `ability.${abilityKey}` });
        add({ sourceId: 'misc', sourceName: 'Misc', value: skillMiscMod, origin: 'misc' });
        for (const bonus of speciesSkillContributions[skillKey] || []) addModifier(bonus, 'species');

        // Training / ranks. Under ranked mode: ranks directly; under standard mode: trained +5.
        const logicUpgradeSkillSwap = logicUpgradeSkillSwapTargets.has(this._normalizeChoiceKey(skillKey));
        const rankedMode = isRankedModeEnabled();
        let isTrained = Boolean(
          skill.trained ||
          logicUpgradeSkillSwap ||
          (hasForceIntuition && skillKey === 'initiative') ||
          (hasForceDeception && skillKey === 'deception') ||
          (hasForceTreatment && skillKey === 'treatInjury') ||
          (hasForcePersuasion && skillKey === 'persuasion')
        );
        const ranks = Number(skill.ranks || 0) || 0;
        let trainedBonus = 0;
        let rankBonus = 0;
        if (rankedMode) {
          rankBonus = ranks;
          isTrained = Boolean(
            deriveTrainedFromRanks(ranks) ||
            logicUpgradeSkillSwap ||
            (hasForceIntuition && skillKey === 'initiative') ||
            (hasForceDeception && skillKey === 'deception') ||
            (hasForceTreatment && skillKey === 'treatInjury') ||
            (hasForcePersuasion && skillKey === 'persuasion')
          );
          add({ sourceId: 'ranks', sourceName: 'Ranks', value: rankBonus, origin: 'training' });
        } else if (isTrained) {
          trainedBonus = 5;
          add({ sourceId: 'training', sourceName: 'Trained', value: trainedBonus, origin: 'training' });
        }

        const halfLevelBonus = SkillRules.isHalfLevelSkillBonusEnabled() ? halfLevel : 0;
        add({ sourceId: 'half-level', sourceName: '1/2 character level', value: halfLevelBonus, origin: 'level' });

        // Skill Focus is one contribution per skill, by identity: the sheet checkbox and the Skill Focus feat's modifier are the same
        // contribution, and further Skill Focus copies for the same skill are duplicates (never a second +5).
        const focusBonus = skill.focused ? 5 : 0;
        // Printed type (Core p.88): a +5 COMPETENCE bonus, so it does not stack with another competence bonus to the same skill (team feats,
        // equipment); only the highest applies (ECG-008, owner-approved acceptance requirement of the V2 Skill Engine).
        add({ sourceId: 'skill-focus', ruleId: 'skill-focus', sourceName: 'Skill Focus', type: 'competence', value: focusBonus, origin: 'focus' });

        // Occupation bonus (only to untrained checks). Canonical source: the background's typed competence modifier from ModifierEngine
        // (target skill.<key>.untrained_competence, materialized flags.foundryvtt-swse.occupationUntrainedBonuses). The legacy
        // flags.foundryvtt-swse.occupationBonus shape is honoured only when no canonical modifier exists for this skill (never both).
        let hasOccupationBonus = false;
        const occupationModifiers = untrainedCompetenceBySkill.get(skillKey) || [];
        if (!isTrained) {
          if (occupationModifiers.length) {
            for (const mod of occupationModifiers) addModifier(mod, 'occupation');
            hasOccupationBonus = true;
          } else if (occupationBonus?.skills?.includes(skillKey)) {
            add({ sourceId: 'occupation', sourceName: 'Occupation', type: 'competence', value: Number(occupationBonus.value || 2) || 0, origin: 'occupation' });
            hasOccupationBonus = true;
          }
        }

        // Feat / equipment / effect modifiers from ModifierEngine, unstacked (the ledger stacks them with everything else).
        let skillFocusModifierSeen = skill.focused === true;
        for (const mod of staticModifiersByTarget.get(ledgerTarget) || []) {
          if (isSkillFocusModifier(mod)) {
            if (skillFocusModifierSeen) continue;
            skillFocusModifierSeen = true;
          }
          addModifier(mod, 'modifierEngine');
        }

        // Passive STATE modifiers whose predicates hold for this skill.
        try {
          const skillContext = { skillName: skillKey };
          for (const entry of passiveStateSkillModifiers) {
            if (!entry.targets.has('skill') && !entry.targets.has(ledgerTarget) && !entry.targets.has('skill.bonus')) continue;
            if (!ModifierEngine.isModifierAllowedInContext(actor, entry.modifier, skillContext, { staticSheet: true })) continue;
            if (!evaluateStatePredicates(actor, entry.predicates, skillContext)) continue;
            addModifier({ ...entry.modifier, value: entry.value, sourceId: entry.modifier.sourceId || entry.sourceId }, 'passiveState');
          }
        } catch (err) {
          swseLogger.error(`Error evaluating PASSIVE/STATE for skill ${skillKey}:`, err);
        }

        // The armor check penalty is a typed ModifierEngine modifier (armor-usage-resolver); the breakdown keeps its row at 0.
        const armorPenalty = 0;
        const conditionPenalty = Number(actor.system.derived?.damage?.conditionPenalty || 0) || 0;
        if (conditionPenalty < 0) add({ sourceId: 'condition-track', sourceName: 'Condition track', type: 'penalty', value: conditionPenalty, origin: 'condition' });

        const resolvedLedger = resolveSkillLedger(contributions);
        const total = resolvedLedger.total;
        const sumOrigin = (...origins) => resolvedLedger.entries.filter((e) => origins.includes(e.origin)).reduce((n, e) => n + e.effectiveValue, 0);
        const speciesBonus = sumOrigin('species');
        const featBonus = sumOrigin('modifierEngine');
        const stateBonus = sumOrigin('passiveState');
        const occupationBonusValue = sumOrigin('occupation');

        // Determine if skill can be used untrained
        let canUseUntrained = skillDef.untrained;
        if (isDroid && !skill.trained) {
          canUseUntrained = droidUntrainedSkills.includes(skillKey);
        }

        const skillBreakdown = [
          { key: 'ability', label: `${String(abilityKey).toUpperCase()} modifier`, value: sumOrigin('ability'), source: 'ability' },
          { key: 'misc', label: 'Misc', value: sumOrigin('misc'), source: 'actor.system.skills' },
          { key: 'species', label: 'Species / special ability', value: speciesBonus, source: 'species' },
          { key: 'trained', label: rankedMode ? 'Ranks' : 'Trained', value: sumOrigin('training'), source: rankedMode ? 'ranks' : 'training' },
          { key: 'halfLevel', label: '1/2 character level', value: sumOrigin('level'), source: 'level' },
          { key: 'focus', label: 'Skill Focus', value: sumOrigin('focus'), source: 'focus' },
          { key: 'occupation', label: 'Occupation', value: sumOrigin('occupation'), source: 'occupation' },
          { key: 'modifiers', label: 'Feat / equipment / effects', value: featBonus, source: 'modifier-engine' },
          { key: 'state', label: 'Passive state', value: stateBonus, source: 'passive-state' },
          { key: 'armor', label: 'Armor check penalty', value: armorPenalty, source: 'armor' },
          { key: 'condition', label: 'Condition track', value: sumOrigin('condition'), source: 'condition-track' }
        ];
        // Plain-data receipts (applied and suppressed) for the sheet and for roll-time resolution, which adds its own entries to these.
        const skillContributions = resolvedLedger.entries.map((e) => ({
          sourceId: e.sourceId, ruleId: e.ruleId, sourceName: e.sourceName, type: e.type, value: e.value, origin: e.origin,
          circumstance: e.circumstance, application: e.application, instance: e.instance, component: e.component, constrains: e.constrains,
          note: e.note, applied: e.applied, suppressedBy: e.suppressedBy, effectiveValue: e.effectiveValue, cappedBy: e.cappedBy
        }));
        const duplicateSkillFocusSuppressed = 0;
        const breakdownTotal = skillBreakdown.reduce((sum, part) => sum + (Number(part.value) || 0), 0);

        updates['system.derived.skills'][skillKey] = {
          total: total,
          abilityMod: abilityMod,
          selectedAbility: abilityKey,
          trained: isTrained || false,
          baseTrained: skill.trained || false,
          logicUpgradeSkillSwap: logicUpgradeSkillSwap || false,
          focused: skill.focused || false,
          miscMod: skillMiscMod,
          speciesBonus: speciesBonus,
          hasOccupationBonus: hasOccupationBonus,
          occupationBonus: occupationBonusValue,
          featBonus: featBonus,
          canUseUntrained: canUseUntrained,
          defaultAbility: skillDef.defaultAbility,
          halfLevel: halfLevelBonus,
          trainedBonus,
          rankBonus,
          focusBonus,
          ...(duplicateSkillFocusSuppressed ? { skillFocusNonStacking: true, duplicateSkillFocusSuppressed } : {}),
          stateBonus: stateBonus,
          armorPenalty: armorPenalty,
          conditionPenalty: conditionPenalty,
          breakdown: skillBreakdown,
          contributions: skillContributions,
          math: {
            total,
            parts: skillBreakdown,
            verified: Math.abs(breakdownTotal - total) <= 0.001,
            ...(duplicateSkillFocusSuppressed ? { skillFocusNonStacking: true, duplicateSkillFocusSuppressed } : {})
          }
        };
      }

      const applyUseTheForceSkillSubstitution = (targetKey, markerKey) => {
        const targetSkill = updates['system.derived.skills']?.[targetKey];
        const useTheForceSkill = updates['system.derived.skills']?.useTheForce;
        const targetTotal = Number(targetSkill?.total);
        const useTheForceTotal = Number(useTheForceSkill?.total);
        if (!targetSkill || !Number.isFinite(targetTotal) || !Number.isFinite(useTheForceTotal)) return false;
        if (useTheForceTotal <= targetTotal) return false;

        const sourceBreakdown = Array.isArray(useTheForceSkill.breakdown) ? useTheForceSkill.breakdown : [];
        updates['system.derived.skills'][targetKey] = {
          ...targetSkill,
          total: useTheForceTotal,
          [markerKey]: true,
          substitutedFromSkill: 'useTheForce',
          substitutedBaseTotal: targetTotal,
          breakdown: sourceBreakdown.length ? sourceBreakdown.map(part => ({ ...part })) : targetSkill.breakdown,
          substitutionNote: `Uses Use the Force total (${useTheForceTotal}) instead of ${targetKey} (${targetTotal}).`,
          math: {
            total: useTheForceTotal,
            parts: sourceBreakdown.length ? sourceBreakdown.map(part => ({ ...part })) : targetSkill.breakdown,
            verified: true,
            substitutedFromSkill: 'useTheForce',
            substitutedBaseTotal: targetTotal
          }
        };
        return true;
      };

      if (hasForceDeception) {
        applyUseTheForceSkillSubstitution('deception', 'forceDeceptionSubstitution');
      }
      if (hasForceTreatment) {
        applyUseTheForceSkillSubstitution('treatInjury', 'forceTreatmentSubstitution');
      }
      if (hasForcePersuasion) {
        applyUseTheForceSkillSubstitution('persuasion', 'forcePersuasionSubstitution');
      }
      if (hasInsightOfTheForce) {
        for (const [knowledgeKey, targetSkill] of Object.entries(updates['system.derived.skills'] ?? {})) {
          if (!String(knowledgeKey).startsWith('knowledge')) continue;
          const sourceSkill = normalizedSkills?.[knowledgeKey] ?? actor?.system?.skills?.[knowledgeKey] ?? {};
          const rankedMode = isRankedModeEnabled();
          const trainedByRanks = rankedMode ? deriveTrainedFromRanks(Number(sourceSkill?.ranks ?? 0) || 0) : false;
          const isActuallyTrained = Boolean(sourceSkill?.trained || trainedByRanks);
          if (isActuallyTrained) continue;
          const useTheForceSkill = updates['system.derived.skills']?.useTheForce;
          const useTheForceTotal = Number(useTheForceSkill?.total);
          const targetTotal = Number(targetSkill?.total);
          if (!Number.isFinite(useTheForceTotal) || !Number.isFinite(targetTotal)) continue;
          const sourceBreakdown = Array.isArray(useTheForceSkill.breakdown) ? useTheForceSkill.breakdown : [];
          updates['system.derived.skills'][knowledgeKey] = {
            ...targetSkill,
            total: useTheForceTotal,
            trained: true,
            insightOfTheForceSubstitution: true,
            substitutedFromSkill: 'useTheForce',
            substitutedBaseTotal: targetTotal,
            breakdown: sourceBreakdown.length ? sourceBreakdown.map(part => ({ ...part })) : targetSkill.breakdown,
            substitutionNote: `Insight of the Force uses Use the Force total (${useTheForceTotal}) instead of ${knowledgeKey} (${targetTotal}).`,
            math: {
              total: useTheForceTotal,
              parts: sourceBreakdown.length ? sourceBreakdown.map(part => ({ ...part })) : targetSkill.breakdown,
              verified: true,
              substitutedFromSkill: 'useTheForce',
              substitutedBaseTotal: targetTotal
            }
          };
        }
      }

      // Initiative is a skill in SWSE.  The early derived.initiative seed keeps
      // legacy consumers alive during this compute pass, but the final canonical
      // value must mirror the fully computed Initiative skill total so quick
      // stats, sheet rolls, and the Skills tab agree.
      const initiativeSkill = updates['system.derived.skills']?.initiative;
      if (initiativeSkill && Number.isFinite(Number(initiativeSkill.total))) {
        let initiativeTotal = Number(initiativeSkill.total);
        let substitutedFromUseTheForce = false;
        const useTheForceSkill = updates['system.derived.skills']?.useTheForce;
        const useTheForceTotal = Number(useTheForceSkill?.total);
        if (hasForceIntuition && Number.isFinite(useTheForceTotal) && useTheForceTotal > initiativeTotal) {
          initiativeTotal = useTheForceTotal;
          substitutedFromUseTheForce = true;
          updates['system.derived.skills'].initiative = {
            ...initiativeSkill,
            total: initiativeTotal,
            forceIntuitionSubstitution: true,
            substitutedFromSkill: 'useTheForce',
            substitutedBaseTotal: Number(initiativeSkill.total)
          };
        }

        updates['system.derived.initiative'] = {
          dexModifier: dexMod,
          adjustment: initiativeAdjustment,
          skillTotal: initiativeTotal,
          total: initiativeTotal,
          forceIntuitionSubstitution: substitutedFromUseTheForce
        };
      }

      
      // ========================================
      // Damage Threshold (Hardened Safe Setting Access)
      // ========================================
      // Phase 2 authority normalization fix: this formula (Fortitude/Will
      // total + generic size bonus) is a character-scale formula and was
      // never designed for vehicles. Vehicle DT is a genuinely different,
      // vehicle-specific computation already owned by
      // vehicle-derived-builder.js's buildVehicleDerived() (reads the
      // vehicle's own stored damageThreshold/threshold stat, not
      // Fortitude+size). Because this async pass previously ran
      // unconditionally for every actor type and its result gets merged
      // into system.derived.damageThreshold whenever it differs (see
      // SWSEV2BaseActor._computeDerivedAsync's per-field merge), it was
      // silently overwriting the correct vehicle-specific value moments
      // after computeVehicleDerived()'s synchronous pass set it — the same
      // class of bug Phase 1 documented for droid statblock overrides
      // (see docs/audits/v2-actor-authority-performance-phase-1.md §2,
      // "Damage Threshold"). Skip this block for vehicles entirely so the
      // vehicle-specific derived value is left alone.
      if (actor.type !== 'vehicle') {
      try {

        const safeGet = (key, fallback) => HouseRuleService.getSafe(key, fallback);

        const enableEnhanced = safeGet('enableEnhancedMassiveDamage', false);
        const modifyFormula = safeGet('modifyDamageThresholdFormula', false);

        const fortitudeTotal = (updates['system.derived.defenses']?.fortitude?.total) ?? 10;
        const willTotal = (updates['system.derived.defenses']?.will?.total) ?? actor?.system?.derived?.defenses?.will?.total ?? 10;
        const thresholdFeatRules = MetaResourceFeatResolver.getDamageThresholdRules(actor);
        const thresholdDefenseBase = thresholdFeatRules.useWillAsBase
          ? (thresholdFeatRules.useBestFortitudeOrWill ? Math.max(fortitudeTotal, willTotal) : willTotal)
          : fortitudeTotal;
        const damageThresholdAdjustment = (modifierMap['defense.damageThreshold'] || 0) + (thresholdFeatRules.flatBonus || 0);
        const damageThresholdSize = getDamageThresholdSizeBonus(actor);
        let damageThreshold = thresholdDefenseBase + damageThresholdSize + damageThresholdAdjustment;
        let damageThresholdHouseRule = 0;

        // OPTIONAL house rule (enableEnhancedMassiveDamage + modifyDamageThresholdFormula; not published RAW). Owner ruling F-CMB-003: add the selected level
        // modifier ONCE to the correctly calculated RAW threshold above (which already holds Fortitude/substituted defense, the size bonus and published
        // feat/talent modifiers): fullLevel -> + heroic level, halfLevel -> + floor(heroic level / 2). The size bonus is never added a second time and
        // a zero heroic level is never silently replaced by total character level (a Nonheroic-only actor has no heroic level to add).
        if (enableEnhanced && modifyFormula) {
          const formulaType = safeGet('damageThresholdFormulaType', 'fullLevel');
          const enhancedHeroicLevel = Math.max(0, Number(heroicLevel) || 0);
          damageThresholdHouseRule = formulaType === 'halfLevel' ? Math.floor(enhancedHeroicLevel / 2) : enhancedHeroicLevel;
          damageThreshold += damageThresholdHouseRule;
        }

        updates['system.derived.damageThreshold'] = damageThreshold;
        // Display provenance only (unified Misc, P5C-RATCHET-AMEND-23): the exact terms summed above.
        updates['system.derived.damageThresholdParts'] = {
          basisLabel: thresholdFeatRules.useWillAsBase ? (thresholdFeatRules.useBestFortitudeOrWill && fortitudeTotal >= willTotal ? 'Fortitude' : 'Will') : 'Fortitude',
          basis: thresholdDefenseBase,
          size: damageThresholdSize,
          // P5C-RATCHET-AMEND-36: no recorded size => the size term above is absent (0), so this threshold is INCOMPLETE, not a finished total.
          sizeUnresolved: isActorSizeUnresolved(actor),
          modifiers: modifierMap['defense.damageThreshold'] || 0,
          featFlat: thresholdFeatRules.flatBonus || 0,
          houseRuleLevel: damageThresholdHouseRule,
          total: damageThreshold
        };

      } catch (err) {
        swseLogger.error(
          'DerivedCalculator: Error computing damage threshold',
          err
        );
        updates['system.derived.damageThreshold'] = 10;
      }
      }

      // ========================================
      // Shield Rating (Phase 3B): project stored system.shields → derived.shield.
      // system.shields is the canonical stored authority — a depleting combat
      // resource (CRB p.161). derived.shield is a read-only projection consumed by
      // ShieldMitigationResolver. Legacy system.shieldRating / system.currentSR are
      // fallback/migration reads only, not coequal authorities. Vehicles keep their
      // own shield handling and are not projected here.
      // ========================================
      // FC-083 (P5C-RATCHET-AMEND-28): a worn, active personal energy shield ITEM is the SR authority; derived.shield is its read-only
      // projection. Several SR sources, or an unresolved interrupted shield operation, project an adjudication flag instead (never a silent SR).
      const personalShield = projectPersonalShield(actor);
      if (personalShield.status !== 'none') {
        updates['system.derived.shield'] = personalShield.shield;
      } else if (actor.type !== 'vehicle') {
        const shields = actor.system?.shields || {};
        const storedValue = Number(shields.value ?? 0) || 0;
        const storedMax = Number(shields.max ?? shields.rating ?? 0) || 0;
        const legacyMax = Number(actor.system?.shieldRating ?? 0) || 0;
        const legacyCurrent = Number(actor.system?.currentSR ?? 0) || 0;
        const shieldMax = Math.max(storedMax, legacyMax);

        if (shieldMax > 0 || storedValue > 0 || legacyCurrent > 0) {
          let shieldCurrent;
          if (storedMax > 0 || storedValue > 0) {
            // system.shields is authoritative and reflects persisted depletion.
            shieldCurrent = storedValue;
          } else {
            // Back-compat: a legacy shield with no stored resource yet reads as full.
            shieldCurrent = legacyCurrent > 0 ? legacyCurrent : shieldMax;
          }
          shieldCurrent = Math.max(0, shieldMax > 0 ? Math.min(shieldCurrent, shieldMax) : shieldCurrent);
          updates['system.derived.shield'] = {
            current: shieldCurrent,
            max: shieldMax,
            source: shields.source || (shieldMax > 0 ? 'Shield' : ''),
            // Marks this projection as backed by the stored resource, so
            // ActorEngine only persists SR depletion for stored shields (never for
            // transient force-shield effects that write derived.shield directly).
            stored: true,
            // FC-083: a droid shield generator uses its own (equal-or-greater) degradation threshold.
            ...(actor.type === 'droid' ? { kind: 'droid-generator' } : {})
          };
        }
      }

      // ========================================
      // Damage-type immunities (D4A): canonical projection for UI + mitigation.
      // Damage-type immunities only (energy/kinetic/ion/…); effect/condition
      // immunities (poison/disease/mind-affecting) are excluded by the collector.
      // ========================================
      try {
        updates['system.derived.damageImmunities'] = DamageTypeRules.collectDamageTypeImmunities(actor);
      } catch (_err) {
        updates['system.derived.damageImmunities'] = { types: [], sources: [] };
      }

      // ========================================
      // Damage-type resistances (D4): canonical applies-to projection for UI +
      // mitigation. Highest-only per damage type; effect/condition resistances are
      // filtered out by the collector (same isDamageType gate as immunity).
      // ========================================
      try {
        updates['system.derived.damageResistances'] = DamageTypeRules.collectDamageTypeResistances(actor);
      } catch (_err) {
        updates['system.derived.damageResistances'] = { types: [], byType: {}, sources: [] };
      }

      // ========================================
      // Store modifier breakdown for UI
      // ========================================
      const skillTargets = Object.keys(actor?.system?.skills || {})
        .map(key => `skill.${key}`);
      const allTargets = [
        ...skillTargets,
        'defense.fortitude', 'defense.reflex', 'defense.will',
        'hp.max', 'bab.total', 'initiative.total', 'grapple',
        // Unified Misc display (P5C-RATCHET-AMEND-23): per-source ledgers for Damage Threshold and speed.
        'defense.damageThreshold', 'speed.base'
      ];
      const modifierBreakdown = await ModifierEngine.buildModifierBreakdown(actor, allTargets, { signature: modifierSignature });

      updates['system.derived.modifiers'] = {
        all: allModifiers,
        breakdown: modifierBreakdown
      };

      // ========================================
      // PHASE 3: Apply DERIVED_OVERRIDE
      // ========================================
      // Collect and apply derived overrides from PASSIVE DERIVED_OVERRIDE abilities
      // Overrides augment calculated values (ADD-only in Phase 3)
      const derivedOverrides = DerivedOverrideEngine.collectOverrides(actor);
      // Display provenance only (unified Misc, P5C-RATCHET-AMEND-23): reset on EVERY computation, so a removed speed-granting ability
      // leaves no stale contribution behind.
      const speedContributions = [];
      updates['system.derived.speedContributions'] = speedContributions;

      // Movement (owner ruling SPD-RD-001; P5C-RATCHET-AMEND-24): armor and carried load restrict movement ONCE, through the single
      // movement resolver, before DERIVED_OVERRIDE abilities add to it (they previously added to an unseeded total). A species with no
      // printed land speed is left alone (no walk speed to restrict).
      if (actor?.system?.speciesLandSpeedUnspecified !== true) {
        try {
          const sys = actor.system ?? {};
          const baseSpeed = Number(sys.speed?.base ?? sys.speed?.value ?? (typeof sys.speed === 'number' ? sys.speed : undefined) ?? sys.movement?.walk ?? sys.movement?.speed ?? 6) || 0;
          const movement = ModifierEngine.resolveMovement(actor, { baseSpeed });
          updates['system.derived.speed'] = {
            ...(actor.system?.derived?.speed && typeof actor.system.derived.speed === 'object' ? actor.system.derived.speed : {}),
            base: movement.base, total: movement.total, walk: movement.walk, adjustment: movement.total - movement.base, mode: 'walk',
            runMultiplier: movement.runMultiplier, canRun: movement.canRun, canFly: movement.canFly, overloaded: movement.overloaded,
            exceedsCapacity: movement.exceedsCapacity, restriction: movement.mode,
            // other printed modes, reduced by the same rule (a heavy load blocks flying); land-speed actors only, see the resolver
            altModes: movement.modes, altModesBase: movement.modesBase, blockedModes: movement.blockedModes
          };
          speedContributions.push(...movement.contributions);
        } catch (err) {
          swseLogger.warn('DerivedCalculator: movement resolution failed; speed left as prepared', err);
        }
      }
      if (derivedOverrides.length > 0) {
        DerivedOverrideEngine.apply(actor, derivedOverrides, updates, {
          onApplied: ({ target, value, label }) => { if (['speed.base', 'speed', 'speed.total'].includes(target)) speedContributions.push({ label, value }); }
        });
        swseLogger.debug(
          `[DerivedCalculator] Applied ${derivedOverrides.length} derived overrides to ${actor.name}`
        );
      }
      // Keep walk in step with the final total (overrides adjust total).
      if (updates['system.derived.speed'] && typeof updates['system.derived.speed'] === 'object') {
        updates['system.derived.speed'].walk = updates['system.derived.speed'].total;
        updates['system.derived.speed'].adjustment = updates['system.derived.speed'].total - updates['system.derived.speed'].base;
      }

        swseLogger.debug(`DerivedCalculator computed for ${actor.name}`, { updates });

        return updates;
      } catch (err) {
        swseLogger.error(`DerivedCalculator.computeAll failed for ${actor?.name ?? 'unknown'}`, err);
        throw err;
      }
    })();

    if (cacheKey) this._computeInFlight.set(cacheKey, computePromise);

    try {
      const updates = await computePromise;
      if (cacheKey) this._rememberComputeResult(cacheKey, updates);
      return this._cloneUpdates(updates);
    } finally {
      if (cacheKey) this._computeInFlight.delete(cacheKey);
    }
  }

  static _normalizeNameKey(value) {
    return String(value || '').trim().toLowerCase();
  }

  static _normalizeChoiceKey(value) {
    return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  static _getTalentNameSet(actor) {
    const names = new Set();
    if (!actor?.items) return names;
    for (const item of actor.items) {
      if (item?.type !== 'talent') continue;
      const name = this._normalizeNameKey(item?.name);
      if (name) names.add(name);
    }
    return names;
  }

  static _collectChoiceCandidates(value, candidates = []) {
    if (value === undefined || value === null) return candidates;
    if (Array.isArray(value)) {
      for (const entry of value) this._collectChoiceCandidates(entry, candidates);
      return candidates;
    }
    if (typeof value === 'object') {
      for (const key of ['id', 'value', 'key', 'slug', 'skill', 'skillKey', 'selectedSkill', 'label', 'name']) {
        this._collectChoiceCandidates(value[key], candidates);
      }
      return candidates;
    }
    candidates.push(value);
    return candidates;
  }

  static _getLogicUpgradeSkillSwapTargetSet(actor) {
    const targets = new Set();
    if (!actor?.items) return targets;

    for (const item of actor.items) {
      if (this._normalizeNameKey(item?.name) !== 'logic upgrade: skill swap') continue;
      const candidates = [];
      this._collectChoiceCandidates(item?.system?.selectedChoice, candidates);
      this._collectChoiceCandidates(item?.system?.selectedChoices, candidates);
      for (const candidate of candidates) {
        const normalized = this._normalizeChoiceKey(candidate);
        if (normalized && normalized !== 'usetheforce') targets.add(normalized);
      }
    }

    return targets;
  }

  static _getPassiveStateSkillModifiers(actor) {
    const entries = [];
    if (!actor?.items) return entries;

    for (const item of actor.items) {
      if (item?.system?.executionModel !== 'PASSIVE' || item?.system?.subType !== 'STATE') continue;

      const meta = item?.system?.abilityMeta;
      if (!meta?.modifiers || !Array.isArray(meta.modifiers)) continue;

      for (const modifier of meta.modifiers) {
        const targetValues = Array.isArray(modifier?.target) ? modifier.target : [modifier?.target];
        const targets = new Set(targetValues.map(target => String(target || '')).filter(Boolean));
        if (!targets.has('skill') && !targets.has('skill.bonus') && !Array.from(targets).some(target => target.startsWith('skill.'))) continue;

        const scopedModifier = {
          ...modifier,
          mechanicsMode: modifier.mechanicsMode || meta.mechanicsMode,
          applicationScope: modifier.applicationScope || meta.applicationScope,
          staticSheetPolicy: modifier.staticSheetPolicy || meta.staticSheetPolicy,
          requiresRuntimeContext: modifier.requiresRuntimeContext ?? meta.requiresRuntimeContext,
          requiresSelectedChoice: modifier.requiresSelectedChoice ?? meta.requiresSelectedChoice,
          predicateRequirements: modifier.predicateRequirements || meta.predicateRequirements || []
        };

        entries.push({
          modifier: scopedModifier,
          targets,
          predicates: Array.isArray(modifier.predicates) ? modifier.predicates : [],
          value: Number(modifier.value || 0) || 0
        });
      }
    }

    return entries;
  }

  static _hasTalentNamed(actor, talentName) {
    const target = this._normalizeNameKey(talentName);
    return !!target && this._getTalentNameSet(actor).has(target);
  }


  static _hasLogicUpgradeSkillSwapForSkill(actor, skillKey) {
    const target = this._normalizeChoiceKey(skillKey);
    if (!target || target === 'usetheforce') return false;
    return this._getLogicUpgradeSkillSwapTargetSet(actor).has(target);
  }


  static _getSkillFocusModifierBonusesBySkill(modifiers = []) {
    const normalize = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const totals = {};
    if (!Array.isArray(modifiers)) return totals;

    for (const mod of modifiers) {
      if (!mod || mod.enabled === false) continue;
      const modTarget = String(mod.target || '').replace(/^skill\./i, '');
      const normalizedTarget = normalize(modTarget);
      if (!normalizedTarget) continue;

      const sourceText = `${mod.sourceName || ''} ${mod.description || ''} ${mod.id || ''} ${mod.sourceId || ''}`;
      if (!/skill\s*focus|skill[_-]?focus/i.test(sourceText)) continue;
      const value = Number(mod.value || 0) || 0;
      if (value > 0) totals[normalizedTarget] = (totals[normalizedTarget] || 0) + value;
    }

    return totals;
  }

  static _getSkillFocusModifierBonusForSkill(modifiers = [], skillKey) {
    const normalize = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return this._getSkillFocusModifierBonusesBySkill(modifiers)[normalize(skillKey)] || 0;
  }

  static _hasSkillFocusModifierForSkill(actor, skillKey) {
    const normalize = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const target = normalize(skillKey);
    if (!target || !actor?.items) return false;

    const visitChoice = (value, candidates) => {
      if (value === undefined || value === null) return;
      if (Array.isArray(value)) {
        for (const entry of value) visitChoice(entry, candidates);
        return;
      }
      if (typeof value === 'object') {
        for (const key of ['id', 'value', 'key', 'slug', 'skill', 'skillKey', 'selectedSkill', 'label', 'name']) {
          visitChoice(value[key], candidates);
        }
        return;
      }
      candidates.push(value);
    };

    for (const item of actor.items) {
      const name = String(item?.name || '').toLowerCase();
      const slug = String(item?.system?.slug || item?.flags?.['foundryvtt-swse']?.id || '').toLowerCase();
      if (!name.includes('skill focus') && !slug.includes('skill_focus') && !slug.includes('skill-focus')) continue;

      const candidates = [];
      for (const value of [
        item.system?.skill,
        item.system?.skillKey,
        item.system?.selectedSkill,
        item.system?.choice,
        item.system?.selectedChoice,
        item.system?.selectedChoices,
        item.flags?.['foundryvtt-swse']?.skill,
        item.flags?.['foundryvtt-swse']?.selectedSkill,
        item.flags?.foundryvttSwse?.skill,
      ]) {
        visitChoice(value, candidates);
      }

      const meta = item.system?.abilityMeta || {};
      if (Array.isArray(meta.modifiers)) {
        for (const mod of meta.modifiers) {
          const targets = Array.isArray(mod.target) ? mod.target : [mod.target];
          candidates.push(...targets.map(t => String(t || '').replace(/^skill\./i, '')));
          visitChoice(mod.selectedChoice, candidates);
          visitChoice(mod.selectedChoices, candidates);
        }
      }

      if (candidates.some(candidate => normalize(candidate) === target)) return true;
      const paren = name.match(/skill focus\s*\(([^)]+)\)/i);
      if (paren && normalize(paren[1]) === target) return true;
    }
    return false;
  }

}
