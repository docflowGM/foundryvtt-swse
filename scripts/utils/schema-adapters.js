/**
 * SchemaAdapters – Canonical Read/Write Accessors
 *
 * PURPOSE:
 * Provides a single source of truth for accessing actor schema fields across multiple
 * deprecated/competing paths. Eliminates guessing about which path to use where.
 *
 * CANONICAL PATHS (source of truth):
 * - HP:                      system.hp.value (max: system.hp.max) — ONLY ActorEngine.recomputeHP() writes .max
 * - Damage Threshold:        system.derived.damageThreshold
 * - Force Points:            system.forcePoints.value
 * - Ability Score (Persistent): system.attributes[ABILITY].{base,racial,enhancement,temp} — writable by
 *                            progression/ActorEngine. system.abilities is a legacy, read-only compatibility
 *                            mirror only (see docs/systems/ABILITY_SCHEMA_AUTHORITY.md) — NOT a persistent
 *                            source of truth, contrary to what an earlier version of this comment claimed.
 * - Ability Score (Computed): system.derived.attributes[ABILITY].total (read-only, computed by DerivedCalculator)
 * - Ability Modifier:        system.derived.attributes[ABILITY].mod (read-only, computed by DerivedCalculator)
 * - Defense Total:           system.derived.defenses[DEFENSE].total
 * - BAB:                     system.derived.bab
 * - Skill Total:             system.derived.skills[SKILL].total
 * - Initiative Total:        system.derived.initiative.total (NOT skills.initiative)
 * - Condition Penalty:       system.derived.modifiers.conditionPenalty (fallback: system.conditionTrack.current → -1 to -4)
 *
 * FALLBACK PATHS (legacy, read-only, deprecated):
 * - HP (OLD):                system.health.current / system.health.max
 * - Archetype Affinity:      actor.flags.foundryvtt-swse.archetypeAffinity (NOT system.flags.foundryvtt-swse)
 * - Force Points (OLD):      system.resources.forcePoints.value
 *
 * USAGE:
 * Read: const hp = SchemaAdapters.getHP(actor);
 * Write: await SchemaAdapters.setHP(actor, newHP);  // Routes through ActorEngine
 *
 * DEPRECATION:
 * All reads from legacy paths log a warning with dev context info.
 * Callers should migrate to canonical paths when possible.
 */

import { conditionTrackPenaltyForStep } from '/systems/foundryvtt-swse/scripts/utils/condition-track-penalty.js';
import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";

const ABILITY_KEYS = new Set(['str', 'dex', 'con', 'int', 'wis', 'cha']);

function numeric(value, fallback = null) {
  // Number(null) === 0, which is finite -- so without this guard, an
  // explicit `null` (as opposed to `undefined`) silently resolved to the
  // real score 0 instead of "no value, use the fallback." This is exactly
  // the sentinel firstFinite()/scoreToMod() pass around for "not found,"
  // so scoreToMod(firstFinite([...])) on an all-missing candidate list
  // returned Math.floor((0-10)/2) = -5 instead of null. Found via
  // tests/phase-2b-closure-fixes.test.mjs while fixing an unrelated
  // caller (talent-ability-helpers.js).
  if (value === null || value === undefined) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function scoreToMod(value) {
  const score = numeric(value, null);
  return score === null ? null : Math.floor((score - 10) / 2);
}

// Mirrors scripts/actors/derived/derived-calculator.js's own ability-score
// formula (base + racial/species + enhancement/misc + temp), so this
// reconstruction agrees with both DerivedCalculator's live output and
// scripts/rolls/roll-config.js's independent reconstruction for the same
// raw ability block.
function reconstructScoreFromComponents(block = {}) {
  const base = numeric(block.base, 10);
  const racial = numeric(block.racial ?? block.species, 0);
  const enhancement = numeric(block.enhancement ?? block.misc, 0);
  const temp = numeric(block.temp, 0);
  return base + racial + enhancement + temp;
}

function normalizeAbilityKey(ability = '') {
  const raw = String(ability || '').toLowerCase().replace(/[^a-z]/g, '');
  const aliases = {
    strength: 'str',
    dexterity: 'dex',
    constitution: 'con',
    intelligence: 'int',
    wisdom: 'wis',
    charisma: 'cha'
  };
  const key = aliases[raw] ?? raw.slice(0, 3);
  return ABILITY_KEYS.has(key) ? key : '';
}

function firstFinite(values = []) {
  for (const value of values) {
    const n = numeric(value, null);
    if (n !== null) return n;
  }
  return null;
}

function normalizeClassKey(value = '') {
  return String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function estimateBabForClass(className, level) {
  const key = normalizeClassKey(className);
  const lvl = Math.max(0, Number(level) || 0);
  if (!lvl) return 0;
  if (key === 'nonheroic') {
    const table = [0, 1, 2, 3, 3, 4, 5, 6, 6, 7, 8, 9, 9, 10, 11, 12, 12, 13, 14, 15];
    return table[Math.min(table.length, lvl) - 1] ?? 0;
  }
  if (/soldier|jedi|elite|gunslinger|weaponmaster|duelist|martialarts|brawler|enforcer|bodyguard|knight|master|ace|officer|vanguard/.test(key)) return lvl;
  return Math.floor(lvl * 0.75);
}

function classLevelsFromActor(actor) {
  const out = [];
  const push = (name, level) => {
    const className = String(name ?? '').trim();
    const lvl = Number(level ?? 0) || 0;
    if (className && lvl > 0) out.push({ className, level: lvl });
  };

  const progression = actor?.system?.progression?.classLevels;
  if (Array.isArray(progression)) {
    for (const entry of progression) push(entry?.className ?? entry?.name ?? entry?.class ?? entry?.id ?? entry?.classId, entry?.level ?? entry?.levels ?? entry?.value);
  } else if (progression && typeof progression === 'object') {
    for (const [key, entry] of Object.entries(progression)) {
      if (entry && typeof entry === 'object') push(entry.className ?? entry.name ?? entry.class ?? key, entry.level ?? entry.levels ?? entry.value);
      else push(key, entry);
    }
  }

  try {
    for (const item of Array.from(actor?.items ?? [])) {
      if (item?.type !== 'class') continue;
      const system = item.system ?? {};
      push(system.className ?? system.name ?? system.classId ?? item.name, system.level ?? system.levels ?? system.classLevel ?? system.value);
    }
  } catch (_err) {
    // Ignore collection failures; schema accessors must be fail-safe.
  }

  const merged = new Map();
  for (const entry of out) {
    const key = normalizeClassKey(entry.className);
    if (!key) continue;
    merged.set(key, { className: entry.className, level: Math.max(merged.get(key)?.level ?? 0, entry.level) });
  }
  return [...merged.values()];
}

function estimatedBabFromClasses(actor) {
  const rows = classLevelsFromActor(actor);
  return rows.reduce((sum, row) => sum + estimateBabForClass(row.className, row.level), 0);
}

export class SchemaAdapters {
  /**
   * ========================
   * HP ACCESSORS
   * ========================
   */

  /**
   * Get current HP value
   * Canonical: system.hp.value
   * Fallback: system.health.current (deprecated)
   *
   * @param {Actor} actor
   * @returns {number} Current HP
   */
  static getHP(actor) {
    if (!actor?.system) return 0;

    const canonical = actor.system?.hp?.value;
    if (canonical !== undefined) {
      return canonical;
    }

    // Fallback: legacy path (should not happen in v13+)
    const legacy = actor.system?.health?.current;
    if (legacy !== undefined) {
      this._logDeprecatedRead('system.health.current', 'system.hp.value', actor);
      return legacy;
    }

    return 0;
  }

  /**
   * Get max HP
   * Canonical: system.hp.max
   *
   * @param {Actor} actor
   * @returns {number} Max HP
   */
  static getMaxHP(actor) {
    if (!actor?.system) return 1;
    return actor.system?.hp?.max ?? 1;
  }

  /**
   * Set HP (returns update object; caller must apply via ActorEngine)
   *
   * @param {number} newHP
   * @returns {Object} { 'system.hp.value': newHP }
   */
  static setHPUpdate(newHP) {
    if (typeof newHP !== 'number') {
      throw new Error(`setHPUpdate: expected number, got ${typeof newHP}`);
    }
    return { 'system.hp.value': newHP };
  }

  /**
   * ========================
   * DAMAGE THRESHOLD ACCESSORS
   * ========================
   */

  /**
   * Get Damage Threshold
   * Canonical: system.derived.damageThreshold
   * Fallback: system.traits.damageThreshold (legacy)
   *
   * @param {Actor} actor
   * @returns {number} Damage threshold
   */
  static getDamageThreshold(actor) {
    if (!actor?.system) return 10;

    const canonical = actor.system?.derived?.damageThreshold;
    if (canonical !== undefined) {
      return canonical;
    }

    // Fallback: legacy path (should not happen)
    const legacy = actor.system?.traits?.damageThreshold;
    if (legacy !== undefined) {
      this._logDeprecatedRead('system.traits.damageThreshold', 'system.derived.damageThreshold', actor);
      return legacy;
    }

    return 10; // Default per RAW
  }

  /**
   * ========================
   * FORCE POINTS ACCESSORS
   * ========================
   */

  /**
   * Get current Force Points
   * Canonical: system.forcePoints.value
   * Fallback: system.resources.forcePoints.value (legacy)
   *
   * @param {Actor} actor
   * @returns {number} Current Force Points
   */
  static getForcePoints(actor) {
    if (!actor?.system) return 0;

    const canonical = actor.system?.forcePoints?.value;
    if (canonical !== undefined) {
      return canonical;
    }

    // Fallback: legacy path
    const legacy = actor.system?.resources?.forcePoints?.value;
    if (legacy !== undefined) {
      this._logDeprecatedRead('system.resources.forcePoints.value', 'system.forcePoints.value', actor);
      return legacy;
    }

    return 0;
  }

  /**
   * Get max Force Points
   * Canonical: system.forcePoints.max
   *
   * @param {Actor} actor
   * @returns {number} Max Force Points
   */
  static getMaxForcePoints(actor) {
    if (!actor?.system) return 0;
    return actor.system?.forcePoints?.max ?? 0;
  }

  /**
   * Set Force Points (returns update object)
   *
   * @param {number} newValue
   * @returns {Object} { 'system.forcePoints.value': newValue }
   */
  static setForcePointsUpdate(newValue) {
    if (typeof newValue !== 'number') {
      throw new Error(`setForcePointsUpdate: expected number, got ${typeof newValue}`);
    }
    return { 'system.forcePoints.value': newValue };
  }

  /**
   * ========================
   * ABILITY ACCESSORS (Modifiers)
   * ========================
   */

  /**
   * Get ability modifier.
   *
   * Authority order (docs/systems/ABILITY_SCHEMA_AUTHORITY.md):
   *   1. system.derived.attributes[ability].mod — computed V2 authority, wins
   *      whenever present (may reflect effects beyond the raw score).
   *   2. system.attributes[ability] — persistent V2 authority. An explicit
   *      .mod/.modifier wins if present; otherwise reconstructed from
   *      base/racial/enhancement/temp using the same formula
   *      DerivedCalculator uses.
   *   3. system.abilities[ability] — legacy compatibility mirror, consulted
   *      ONLY when the actor has no system.attributes block at all (a
   *      whole-block check, matching DerivedCalculator's own
   *      `attributes || abilities` fallback — never a per-key competitor to
   *      system.attributes).
   * Previously this checked system.abilities[ability].mod in the same tier
   * as system.attributes[ability].mod (merely ordered after it), and — more
   * consequentially — checked the legacy abilityData.base *before*
   * attrs.base in the score-reconstruction fallback. Since system.attributes
   * never has .mod/.total/.score/.value on the real schema (only .base),
   * that let the legacy mirror's stale default (e.g. Dex mod +0 for an
   * actor with a real Dex 20) win over the real score. See
   * docs/audits/skill-roll-dialog-base-authority.md for the actor export
   * that exposed this exact defect in the equivalent scripts/rolls/roll-config.js
   * resolver.
   *
   * @param {Actor} actor
   * @param {string} ability - 'str', 'dex', 'con', 'int', 'wis', 'cha'
   * @returns {number} Modifier
   */
  static getAbilityMod(actor, ability) {
    if (!actor?.system || !ability) return 0;
    const normalized = normalizeAbilityKey(ability);
    if (!normalized) return 0;

    const derivedAttr = actor.system?.derived?.attributes?.[normalized];
    if (derivedAttr) {
      const n = firstFinite([derivedAttr.mod, derivedAttr.modifier]);
      if (n !== null) return n;
    }

    const hasCanonicalAttributes = actor.system?.attributes && typeof actor.system.attributes === 'object';
    if (hasCanonicalAttributes) {
      const attrs = actor.system.attributes[normalized] ?? {};
      const explicit = firstFinite([attrs.mod, attrs.modifier]);
      if (explicit !== null) return explicit;
      return scoreToMod(reconstructScoreFromComponents(attrs)) ?? 0;
    }

    // Compatibility fallback only — reached solely for an actor with no
    // system.attributes block at all.
    const abilityData = actor.system?.abilities?.[normalized] ?? {};
    const legacyExplicit = firstFinite([abilityData.mod, abilityData.modifier]);
    if (legacyExplicit !== null) return legacyExplicit;
    const legacyScore = firstFinite([abilityData.total, abilityData.score, abilityData.value]);
    const fromLegacyScore = scoreToMod(legacyScore);
    if (fromLegacyScore !== null) return fromLegacyScore;
    return scoreToMod(reconstructScoreFromComponents(abilityData)) ?? 0;
  }

  /**
   * Get ability score total (with all bonuses).
   * Same authority order as getAbilityMod() above.
   * Canonical: system.derived.attributes[ABILITY].total (computed, read-only);
   * falls back to reconstructing from system.attributes, then — only if
   * system.attributes is entirely absent — system.abilities.
   *
   * @param {Actor} actor
   * @param {string} ability - 'str', 'dex', 'con', 'int', 'wis', 'cha'
   * @returns {number} Ability score
   */
  static getAbilityScore(actor, ability) {
    if (!actor?.system || !ability) return 10;
    const normalized = normalizeAbilityKey(ability);
    if (!normalized) return 10;

    const derivedAttr = actor.system?.derived?.attributes?.[normalized];
    if (derivedAttr) {
      const n = firstFinite([derivedAttr.total]);
      if (n !== null) return n;
    }

    const hasCanonicalAttributes = actor.system?.attributes && typeof actor.system.attributes === 'object';
    if (hasCanonicalAttributes) {
      return reconstructScoreFromComponents(actor.system.attributes[normalized] ?? {});
    }

    const abilityData = actor.system?.abilities?.[normalized] ?? {};
    const legacyScore = firstFinite([abilityData.total, abilityData.score, abilityData.value]);
    if (legacyScore !== null) return legacyScore;
    return reconstructScoreFromComponents(abilityData);
  }

  /**
   * ========================
   * DEFENSE ACCESSORS
   * ========================
   */

  /**
   * Get the canonical defense total ONLY if this actor has actually run the
   * V2 derived pipeline for it -- i.e. system.derived.defenses[defense].total
   * is a real, finite, already-computed number. Returns null (never a
   * default) when it is not, so a caller can tell "genuinely 0/low value"
   * apart from "this actor never prepared derived defenses at all" and
   * decide its own compatibility-fallback contract for the latter (see
   * attacks.js#getTargetReflex()/getTargetDefense(), the Grapple domain's
   * Math Integrity Freeze round 8 -- a legacy/statblock actor type that
   * never runs DerivedCalculator is expected to fall back to a different,
   * explicitly-scoped legacy field, not silently receive this function's
   * own default).
   *
   * getDefenseTotal() below is the "just give me a number for display"
   * convenience wrapper over this; new callers that need to distinguish
   * "prepared" from "not prepared" should call this directly instead of
   * re-deriving that distinction from getDefenseTotal()'s defaulted return.
   *
   * @param {Actor} actor
   * @param {string} defense - 'reflex', 'fortitude', 'will'
   * @returns {number|null}
   */
  static getDefenseTotalIfPrepared(actor, defense) {
    if (!actor?.system || !defense) return null;
    const normalized = defense.toLowerCase();
    const value = actor.system?.derived?.defenses?.[normalized]?.total;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  /**
   * Get defense total (canonical)
   * Canonical: system.derived.defenses[defense].total (phase 1B reconciliation)
   * NOT .value — use .total for derived defenses
   *
   * @param {Actor} actor
   * @param {string} defense - 'reflex', 'fortitude', 'will'
   * @returns {number} Defense total
   */
  static getDefenseTotal(actor, defense) {
    return this.getDefenseTotalIfPrepared(actor, defense) ?? 10;
  }

  /**
   * Alias for getDefenseTotal (backward compatibility)
   * @deprecated Use getDefenseTotal() instead
   */
  static getDefense(actor, defense) {
    if (globalThis.SWSE?.DEBUG_MODE) {
      SWSELogger.warn('[DEPRECATED] SchemaAdapters.getDefense() → use getDefenseTotal() instead');
    }
    return this.getDefenseTotal(actor, defense);
  }

  /**
   * Get Base Attack Bonus
   * Canonical: system.derived.bab
   *
   * @param {Actor} actor
   * @returns {number} BAB value
   */
  static getBAB(actor) {
    if (!actor?.system) return 0;
    const system = actor.system;
    const direct = firstFinite([
      system.derived?.bab,
      system.derived?.bab?.total,
      system.derived?.bab?.value,
      system.derived?.combat?.bab,
      system.bab,
      system.bab?.total,
      system.bab?.value,
      system.baseAttackBonus,
      system.baseAttack,
      system.attributes?.bab?.value,
      system.combat?.bab
    ]);
    if (direct !== null) return direct;
    return estimatedBabFromClasses(actor);
  }

  /**
   * Get skill total
   * Canonical: system.derived.skills[skillKey].total
   *
   * @param {Actor} actor
   * @param {string} skillKey - e.g., 'acrobatics', 'perception'
   * @returns {number} Skill total
   */
  static getSkillTotal(actor, skillKey) {
    if (!actor?.system || !skillKey) return 0;
    return actor.system?.derived?.skills?.[skillKey]?.total ?? 0;
  }

  /**
   * Get initiative total (combat canonical)
   * Canonical: system.derived.initiative.total (NOT skills.initiative)
   *
   * @param {Actor} actor
   * @returns {number} Initiative total
   */
  static getInitiativeTotal(actor) {
    if (!actor?.system) return 0;
    return actor.system?.derived?.initiative?.total ?? 0;
  }

  /**
   * ========================
   * CONDITION & PENALTIES
   * ========================
   */

  /**
   * Get condition track current value and convert to penalty
   * Canonical: system.conditionTrack.current (0-4 scale)
   * Returns penalty: 0 = no penalty, 1 = -1, 2 = -2, 3 = -3, 4 = -4
   *
   * @param {Actor} actor
   * @returns {number} Condition penalty
   */
  static getConditionPenalty(actor) {
    if (!actor?.system) return 0;
    const derivedPenalty = actor.system?.derived?.damage?.conditionPenalty;
    if (typeof derivedPenalty === 'number') return derivedPenalty;
    const currentCT = Number(actor.system?.conditionTrack?.current ?? 0);
    return conditionTrackPenaltyForStep(currentCT);
  }

  /**
   * ========================
   * FLAG ACCESSORS
   * ========================
   */

  /**
   * Get actor flags safely
   * Note: Flags are on actor.flags, NOT actor.system.flags
   *
   * @param {Actor} actor
   * @param {string} scope - namespace (e.g., 'swse')
   * @param {string} key - flag key
   * @param {any} defaultValue
   * @returns {any}
   */
  static getFlag(actor, scope, key, defaultValue = undefined) {
    if (!actor) return defaultValue;
    return actor.getFlag?.(scope, key) ?? defaultValue;
  }

  /**
   * Get archetype affinity snapshot
   * Canonical: actor.flags.foundryvtt-swse.archetypeAffinity
   *
   * @param {Actor} actor
   * @returns {Object|null}
   */
  static getArchetypeAffinity(actor) {
    if (!actor?.flags) return null;
    return actor.flags?.['foundryvtt-swse']?.archetypeAffinity ?? null;
  }

  /**
   * ========================
   * DEBUG UTILITIES
   * ========================
   */

  /**
   * Log deprecated read with context
   * @private
   */
  static _logDeprecatedRead(legacyPath, canonicalPath, actor) {
    if (globalThis.SWSE?.DEBUG_MODE) {
      SWSELogger.warn(
        `[SchemaAdapters] Deprecated read from ${legacyPath}. ` +
        `Canonical path is ${canonicalPath}. Actor: ${actor?.name ?? 'unknown'}`,
        { actorId: actor?.id, legacyPath, canonicalPath }
      );
    }
  }
}
