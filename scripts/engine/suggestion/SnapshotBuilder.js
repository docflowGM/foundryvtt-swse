/**
 * SnapshotBuilder
 *
 * Constructs a canonical snapshot of rule-relevant character state
 * for suggestion calculation and cache invalidation.
 *
 * The snapshot answers one question:
 * "Given this character state and focus, what suggestions apply?"
 *
 * Key properties:
 * - Flat, boring structure (no nested objects except where necessary)
 * - Deterministic serialization (sorted arrays, stable keys)
 * - Single source of truth for "what affects suggestions?"
 * - Testable in isolation
 * - Never includes UI state, mentor data, or ephemeral fields
 *
 * Snapshot shape:
 * {
 *   charLevel: number,
 *   speciesId: string,
 *   classIds: string[],
 *   attributes: { str, dex, con, int, wis, cha },
 *   trainedSkills: string[],
 *   selectedFeats: string[],
 *   selectedTalents: string[],
 *   selectedPowers: string[],
 *   proficiencies: string[],
 *   focus: string | null,
 *   pending: {
 *     selectedClass: string | null,
 *     selectedFeats: string[],
 *     selectedTalents: string[],
 *     selectedSkills: string[],
 *     selectedPowers: string[]
 *   }
 * }
 */

import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { buildEquipmentLoadoutProfile } from "/systems/foundryvtt-swse/scripts/engine/suggestion/equipment-loadout-profile.js";
import { SchemaAdapters } from "/systems/foundryvtt-swse/scripts/utils/schema-adapters.js";

export class SnapshotBuilder {
  /**
   * Build a canonical snapshot from an actor and focus
   * @param {Actor} actor - Foundry Actor document
   * @param {string|null} focus - Current progression focus (feats, talents, classes, etc.)
   * @param {Object} pendingData - Pending selections during chargen/levelup
   * @returns {Object} Canonical snapshot object
   */
  static build(actor, focus = null, pendingData = null) {
    if (!actor || typeof actor !== 'object') {
      return this._emptySnapshot(focus);
    }

    return {
      // ─ Structural Identity
      charLevel: actor.system?.level ?? 1,
      speciesId: this._extractSpeciesId(actor),
      classIds: this._extractClassIds(actor),

      // ─ Attributes (final values, alphabetically ordered)
      attributes: {
        cha: this._extractAbilityScore(actor, 'cha'),
        con: this._extractAbilityScore(actor, 'con'),
        dex: this._extractAbilityScore(actor, 'dex'),
        int: this._extractAbilityScore(actor, 'int'),
        str: this._extractAbilityScore(actor, 'str'),
        wis: this._extractAbilityScore(actor, 'wis')
      },

      // ─ Loadout / inventory identity. Equipped items are weighted higher
      // inside the profile; the snapshot only needs stable identity-relevant
      // counts/tags for cache invalidation.
      equipment: this._extractEquipmentSnapshot(actor),

      // ─ Trained / Selected Choices (always sorted)
      trainedSkills: this._extractTrainedSkills(actor).sort(),
      selectedFeats: this._extractFeats(actor).sort(),
      selectedTalents: this._extractTalents(actor).sort(),
      selectedPowers: this._extractPowers(actor).sort(),

      // ─ Permanent Flags
      proficiencies: this._extractProficiencies(actor).sort(),

      // ─ Progression Context
      focus: focus ?? null,

      // ─ Pending Selections (in-progress chargen/levelup)
      pending: this._buildPendingSnapshot(pendingData)
    };
  }

  /**
   * Serialize snapshot to deterministic JSON string
   * Keys are sorted alphabetically at each level
   * @param {Object} snapshot - Snapshot object
   * @returns {string} Stable JSON representation
   */
  static serialize(snapshot) {
    return JSON.stringify(snapshot, this._stableKeyOrder);
  }

  /**
   * Compute a hash from a snapshot
   * Uses simple but stable hash function (no crypto needed)
   * @param {Object} snapshot - Snapshot object
   * @returns {string} Hash string (hex)
   */
  static hash(snapshot) {
    const serialized = this.serialize(snapshot);
    return this._hashString(serialized);
  }

  /**
   * Compute hash directly from actor + focus (convenience)
   * @param {Actor} actor
   * @param {string|null} focus
   * @param {Object} pendingData
   * @returns {string} Hash string
   */
  static hashFromActor(actor, focus = null, pendingData = null) {
    const snapshot = this.build(actor, focus, pendingData);
    return this.hash(snapshot);
  }

  /**
   * Compare two snapshots (for debugging)
   * @param {Object} snap1
   * @param {Object} snap2
   * @returns {Object} Diff report
   */
  static diff(snap1, snap2) {
    const diffs = {};

    for (const key of Object.keys(snap1)) {
      const v1 = snap1[key];
      const v2 = snap2[key];

      if (JSON.stringify(v1) !== JSON.stringify(v2)) {
        diffs[key] = { before: v1, after: v2 };
      }
    }

    return diffs;
  }

  // ─────────────────────────────────────────────────────────────
  // PRIVATE: EXTRACTION HELPERS
  // ─────────────────────────────────────────────────────────────

  static _extractAbilityScore(actor, ability) {
    // The canonical schema is system.attributes.<key> = {base, racial,
    // enhancement, temp} -- there is no .total/.value/.score field on that
    // object, so checking for one and falling through to the legacy
    // system.abilities mirror (which a modern, canonical-schema-only actor
    // never populates) silently collapsed every real score to 0.
    // SchemaAdapters.getAbilityScore() is the same canonical authority
    // PrerequisiteChecker and DefenseCalculator already use: derived
    // total, then canonical-component reconstruction, then the legacy
    // mirror only as a last resort.
    return SchemaAdapters.getAbilityScore(actor, ability);
  }

  static _extractEquipmentSnapshot(actor) {
    const profile = buildEquipmentLoadoutProfile(actor);
    const compactGroups = (groups) => Object.fromEntries(
      Object.entries(groups || {})
        .map(([key, data]) => [key, {
          e: Number(data.equippedCount || 0),
          i: Number(data.inventoryCount || 0),
        }])
        .sort(([a], [b]) => a.localeCompare(b))
    );
    return {
      weaponGroups: compactGroups(profile.weaponGroups),
      armorCategories: compactGroups(profile.armorCategories),
      equippedTags: profile.equippedTags,
      inventoryTags: profile.inventoryTags,
      dualWield: profile.dualWield,
      dualLightsabers: profile.dualLightsabers,
      primaryWeaponGroup: profile.primaryWeaponGroup,
      signatureWeaponGroup: profile.signatureWeaponGroup,
    };
  }

  /**
   * Extract species ID from actor
   * @private
   */
  static _extractSpeciesId(actor) {
    const speciesItem = actor.items?.find(i => i.type === 'species');
    return speciesItem?.id ?? null;
  }

  /**
   * Extract class IDs from actor (base + prestige)
   * @private
   */
  static _extractClassIds(actor) {
    return actor.items
      ?.filter(i => i.type === 'class')
      .map(c => c.id) ?? [];
  }

  /**
   * Extract trained skill IDs from actor
   * @private
   */
  static _extractTrainedSkills(actor) {
    const skillsObj = actor.system?.skills ?? {};
    return Object.entries(skillsObj)
      .filter(([_key, skill]) => skill?.trained === true)
      .map(([key, _skill]) => key);
  }

  /**
   * Extract feat IDs from actor
   * @private
   */
  static _extractFeats(actor) {
    return actor.items
      ?.filter(i => i.type === 'feat')
      .map(f => f.id) ?? [];
  }

  /**
   * Extract talent IDs from actor
   * @private
   */
  static _extractTalents(actor) {
    return actor.items
      ?.filter(i => i.type === 'talent')
      .map(t => t.id) ?? [];
  }

  /**
   * Extract force power IDs from actor
   * @private
   */
  static _extractPowers(actor) {
    return actor.items
      ?.filter(i => i.type === 'power' || i.type === 'forcePower')
      .map(p => p.id) ?? [];
  }

  /**
   * Extract proficiency IDs from actor
   * @private
   */
  static _extractProficiencies(actor) {
    const profs = actor.system?.proficiencies ?? [];
    return Array.isArray(profs) ? profs : [];
  }

  /**
   * Build pending selections snapshot
   * @private
   */
  /**
   * Merge every alias for one pending collection into a single sorted list.
   *
   * Quantities are preserved as `id×n` so changing Move Object from one copy to
   * two changes the hash — selecting the same power again is a real change to
   * the advice inputs.
   *
   * @param {...*} sources
   * @returns {string[]}
   * @private
   */
  static _mergePendingIds(...sources) {
    // Aliases are alternate views of the same collection, not additive lists:
    // take the highest count any single alias reports for an id, so a duplicated
    // alias cannot inflate a quantity while a genuine second copy still counts.
    const counts = new Map();
    for (const source of sources) {
      const perSource = new Map();
      for (const id of this._pendingIds(source)) {
        perSource.set(id, (perSource.get(id) || 0) + 1);
      }
      for (const [id, count] of perSource) {
        counts.set(id, Math.max(counts.get(id) || 0, count));
      }
    }
    return [...counts.entries()]
      .map(([id, count]) => (count > 1 ? `${id}\u00d7${count}` : id))
      .sort();
  }

  static _pendingClassKey(value) {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'string') return value;
    return value.id ?? value.classId ?? value._id ?? value.name ?? null;
  }

  static _buildPendingSnapshot(pendingData) {
    if (!pendingData || typeof pendingData !== 'object') {
      return {
        selectedClass: null,
        selectedFeats: [],
        selectedTalents: [],
        selectedSkills: [],
        selectedPowers: [],
        selectedForceSecrets: [],
        selectedForceTechniques: [],
        selectedSpecies: null,
        selectedBackground: null,
        selectedAttributes: {},
        activeSlotContext: {}
      };
    }

    // Two namings reach this method. Chargen passes `selectedFeats`-style keys;
    // the progression framework passes ProgressionSession.draftSelections, whose
    // keys are `feats`, `talents`, `skills`, `forcePowers`, `class`. Only the
    // first was read, so every progression selection was invisible to the hash —
    // which meant the suggestion cache revision did not change as the player
    // made selections, and cached advice went stale within a step. Accept both.
    return {
      // Class selections carry `classId` (progression) or `id`/`name`; a string is a class key. Reading only `.id` made the hash blind to
      // the pending class, so cached suggestions survived a class change (shakedown 2026-12-22).
      selectedClass: this._pendingClassKey(pendingData.selectedClass ?? pendingData.class),
      // Aliases are merged, not chosen with `||`. An empty legacy array is
      // truthy, so `pendingData.feats || pendingData.selectedFeats` returned []
      // and hid a populated canonical array — the snapshot hash then failed to
      // change when the player's selections did.
      selectedFeats: this._mergePendingIds(pendingData.selectedFeats, pendingData.feats),
      selectedTalents: this._mergePendingIds(pendingData.selectedTalents, pendingData.talents),
      selectedSkills: this._mergePendingIds(pendingData.selectedSkills, pendingData.skills),
      selectedPowers: this._mergePendingIds(
        pendingData.selectedPowers, pendingData.selectedForcePowers, pendingData.forcePowers
      ),
      selectedForceSecrets: this._pendingIds(pendingData.selectedForceSecrets || pendingData.forceSecrets).sort(),
      selectedForceTechniques: this._pendingIds(pendingData.selectedForceTechniques || pendingData.forceTechniques).sort(),
      selectedSpecies: pendingData.selectedSpecies?.id ?? pendingData.species?.id ?? pendingData.species ?? null,
      selectedBackground: pendingData.selectedBackground?.id ?? pendingData.background?.id ?? pendingData.background ?? null,
      // `abilityIncreases` is the key SuggestionContextBuilder.buildPendingData sends (the attribute step's selection, incl. finalValues).
      selectedAttributes: this._stablePlainObject(pendingData.abilityIncreases || pendingData.attributeIncreases || pendingData.selectedAttributes || pendingData.attributeChoices || pendingData.attributes || {}),
      activeSlotContext: this._stablePlainObject(pendingData.activeSlotContext || pendingData.slotContext || {})
    };
  }

  static _stablePlainObject(value) {
    if (!value || typeof value !== 'object') return {};
    try {
      return JSON.parse(JSON.stringify(value, this._stableKeyOrder));
    } catch (_err) {
      return {};
    }
  }

  /**
   * Extract IDs from pending array (handles mixed object/string formats)
   * @private
   */
  static _pendingIds(items) {
    if (!Array.isArray(items)) {return [];}

    return items
      .map(item => {
        if (!item) {return null;}
        if (typeof item === 'string') {return item;}
        if (typeof item === 'object') {return item.id || item.name || null;}
        return null;
      })
      .filter(Boolean);
  }

  /**
   * Return empty snapshot for null/invalid actor
   * @private
   */
  static _emptySnapshot(focus) {
    return {
      charLevel: 1,
      speciesId: null,
      classIds: [],
      attributes: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 },
      trainedSkills: [],
      selectedFeats: [],
      selectedTalents: [],
      selectedPowers: [],
      proficiencies: [],
      equipment: {
        weaponGroups: {},
        armorCategories: {},
        equippedTags: [],
        inventoryTags: [],
        dualWield: false,
        dualLightsabers: false,
        primaryWeaponGroup: null,
        signatureWeaponGroup: null,
      },
      focus: focus ?? null,
      pending: {
        selectedClass: null,
        selectedFeats: [],
        selectedTalents: [],
        selectedSkills: [],
        selectedPowers: [],
        selectedForceSecrets: [],
        selectedForceTechniques: [],
        selectedAttributes: {},
        activeSlotContext: {}
      }
    };
  }

  /**
   * Replacer function for JSON.stringify to sort keys
   * @private
   */
  static _stableKeyOrder(key, value) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const sorted = {};
      const keys = Object.keys(value).sort();
      for (const k of keys) {
        sorted[k] = value[k];
      }
      return sorted;
    }
    return value;
  }

  /**
   * Simple stable hash function (FNV-1a style)
   * Not cryptographic, but stable and uniform
   * @private
   */
  static _hashString(str) {
    let hash = 0x811c9dc5; // FNV offset basis
    for (let i = 0; i < str.length; i++) {
      hash = hash ^ str.charCodeAt(i);
      hash = (hash + (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24)) >>> 0;
    }
    return ('0000000' + hash.toString(16)).slice(-8);
  }
}

// ─────────────────────────────────────────────────────────────
// EXPORTS FOR CONVENIENCE
// ─────────────────────────────────────────────────────────────

export function buildSuggestionSnapshot(actor, focus = null, pendingData = null) {
  return SnapshotBuilder.build(actor, focus, pendingData);
}

export function hashSuggestionSnapshot(actor, focus = null, pendingData = null) {
  return SnapshotBuilder.hashFromActor(actor, focus, pendingData);
}
