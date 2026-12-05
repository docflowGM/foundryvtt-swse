// ============================================
// Shared utilities and constants for CharGen
// ============================================

import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { getTalentTrees } from "/systems/foundryvtt-swse/scripts/engine/progression/utils/chargen-property-accessor.js";
import { normalizeTalentData } from "/systems/foundryvtt-swse/scripts/engine/progression/utils/item-normalizer.js";
import { normalizeClassData } from "/systems/foundryvtt-swse/scripts/engine/progression/utils/class-normalizer.js";
import { HouseRuleService } from "/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js";

/**
 * Assert that a required pack is loaded and non-empty
 * Fail-fast on missing or empty packs to prevent silent chargen failures
 *
 * Invariant: Blank chargen screens indicate missing data, not UI bugs.
 * This function makes that invariant explicit and actionable.
 *
 * @private
 * @param {string} packName - Pack identifier (e.g., 'species')
 * @param {Array} packData - Pack contents from cache
 * @throws {Error} if pack is missing or empty
 */
function _assertPackLoaded(packName, packData) {
  if (!Array.isArray(packData) || packData.length === 0) {
    throw new Error(
      `[CHARGEN] Required pack "${packName}" is missing or empty. ` +
      `This indicates a compendium load failure or missing data. ` +
      `Check browser console for [CACHE-LOAD] diagnostics.`
    );
  }
}


function _speciesNameKey(name, { collapseVariant = false } = {}) {
  let value = String(name ?? '').toLowerCase().trim();
  if (collapseVariant) {
    value = value.replace(/\s*\((?:variant)\)\s*$/i, '');
  }
  return value
    .replace(/[’]/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/[^a-z0-9']+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function _speciesSourcePriority(source) {
  const order = [
    'Core', 'Core Rulebook',
    'Clone Wars', 'KOTOR', 'Knights of the Old Republic',
    'Rebellion', 'Rebellion Era', 'Legacy', 'Legacy Era',
    'Galaxy at War', 'Scum & Villainy', 'Scum and Villainy',
    'Unknown Regions', 'Threats', 'Threats of the Galaxy',
    'FU', 'The Force Unleashed', 'Multiple'
  ];
  const idx = order.findIndex(item => String(item).toLowerCase() === String(source ?? '').toLowerCase());
  return idx === -1 ? 999 : idx;
}

function _speciesQualityScore(species) {
  const system = species?.system ?? {};
  const sourceScore = 1000 - _speciesSourcePriority(system.source);
  const nonVariantScore = /\(variant\)/i.test(species?.name ?? '') ? 0 : 50;
  const specialScore = (Array.isArray(system.special) ? system.special.length : 0) * 2;
  const languageScore = Array.isArray(system.languages) ? system.languages.length : 0;
  const textScore = String(system.description?.value ?? system.description ?? '').trim().length > 0 ? 10 : 0;
  return sourceScore + nonVariantScore + specialScore + languageScore + textScore;
}

function _speciesMechanicsSignature(species) {
  const system = species?.system ?? {};
  const normalizedList = values => [...(Array.isArray(values) ? values : (values ? [values] : []))]
    .map(value => String(value).toLowerCase().trim())
    .filter(Boolean)
    .sort();

  return JSON.stringify({
    size: String(system.size ?? '').toLowerCase().trim(),
    speed: Number(system.speed ?? 0),
    abilities: String(system.abilities ?? system.abilityMods ?? '').toLowerCase().replace(/\s+/g, ' ').trim(),
    special: normalizedList(system.special),
    languages: normalizedList(system.languages),
  });
}

function _chooseSpeciesCanonical(a, b) {
  if (!a) return b;
  if (!b) return a;
  return _speciesQualityScore(b) > _speciesQualityScore(a) ? b : a;
}

function _dedupeSpeciesGroup(species, keyFn, reason) {
  const groups = new Map();
  for (const entry of species) {
    const key = keyFn(entry);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  }

  const droppedIds = new Set();
  const removed = [];
  for (const entries of groups.values()) {
    if (entries.length < 2) continue;
    let kept = entries[0];
    for (const entry of entries.slice(1)) {
      kept = _chooseSpeciesCanonical(kept, entry);
    }
    for (const entry of entries) {
      if (entry === kept) continue;
      droppedIds.add(entry._id ?? entry.id ?? entry.name);
      removed.push({ kept, dropped: entry, reason });
    }
  }

  return {
    species: species.filter(entry => !droppedIds.has(entry._id ?? entry.id ?? entry.name)),
    removed,
  };
}

function _dedupeSpeciesForChargen(species) {
  if (!Array.isArray(species) || species.length < 2) {
    return species;
  }

  const exact = _dedupeSpeciesGroup(
    species,
    entry => _speciesNameKey(entry?.name),
    'duplicate-name'
  );

  const variant = _dedupeSpeciesGroup(
    exact.species,
    entry => {
      const name = String(entry?.name ?? '');
      if (!/\(variant\)/i.test(name)) {
        const variantPeerName = `${name} (Variant)`;
        const hasVariantPeer = exact.species.some(peer => (
          _speciesNameKey(peer?.name) === _speciesNameKey(variantPeerName)
        ));
        if (!hasVariantPeer) return null;
      }
      return `${_speciesNameKey(name, { collapseVariant: true })}|${_speciesMechanicsSignature(entry)}`;
    },
    'mechanically-identical-variant'
  );

  const removed = [...exact.removed, ...variant.removed];
  if (removed.length > 0) {
    SWSELogger.warn('ChargenDataCache | Deduplicated species entries before chargen browse render', {
      removedCount: removed.length,
      removed: removed.map(item => ({
        dropped: item.dropped?.name,
        droppedId: item.dropped?._id ?? item.dropped?.id,
        kept: item.kept?.name,
        keptId: item.kept?._id ?? item.kept?.id,
        reason: item.reason,
      })),
    });
  }

  return variant.species;
}

/**
 * Singleton cache for compendium data
 * Prevents reloading compendia for each new chargen instance
 */
export class ChargenDataCache {
  static _instance = null;
  static _data = null;
  static _loadPromise = null;

  /**
   * Get cached compendium data or load it
   * @returns {Promise<Object>} Cached compendium data
   */
  static async getData() {
    // Return cached data if available
    if (this._data) {
      SWSELogger.log('ChargenDataCache | Using cached data');
      return this._data;
    }

    // If already loading, wait for that promise
    if (this._loadPromise) {
      SWSELogger.log('ChargenDataCache | Waiting for existing load...');
      return this._loadPromise;
    }

    // Start loading
    SWSELogger.log('ChargenDataCache | Loading compendium data...');
    this._loadPromise = this._loadCompendia();

    try {
      this._data = await this._loadPromise;
      return this._data;
    } finally {
      this._loadPromise = null;
    }
  }

  /**
   * Load compendium data
   * @private
   */
  static async _loadCompendia() {
    SWSELogger.log(`[CACHE-LOAD] ======== COMPENDIUM LOAD START ========`);
    SWSELogger.log(`[CACHE-LOAD] Checking available packs in game.packs...`);
    SWSELogger.log(`[CACHE-LOAD] Total packs available: ${game.packs.size}`);
    SWSELogger.log(`[CACHE-LOAD] SWSE packs:`, Array.from(game.packs.keys()).filter(k => k.includes('swse') || k.includes('SWSE')));

    const packNames = {
      species: 'foundryvtt-swse.species',
      feats: 'foundryvtt-swse.feats',
      talents: 'foundryvtt-swse.talents',
      classes: 'foundryvtt-swse.classes',
      droids: 'foundryvtt-swse.droids',
      forcePowers: 'foundryvtt-swse.forcepowers',
      lightsaberFormPowers: 'foundryvtt-swse.lightsaberformpowers'
    };

    const packs = {};
    const errors = [];
    const criticalPacks = ['species', 'classes', 'feats']; // Required for basic chargen
    const missingCritical = [];

    for (const [key, packName] of Object.entries(packNames)) {
      try {
        SWSELogger.log(`[CACHE-LOAD] Loading pack: ${key} = ${packName}`);
        const pack = game.packs.get(packName);

        if (!pack) {
          SWSELogger.error(`[CACHE-LOAD] CRITICAL: Pack not found: ${packName}`);
          SWSELogger.error(`[CACHE-LOAD] Is critical: ${criticalPacks.includes(key)}`);
          packs[key] = [];
          errors.push(key);
          if (criticalPacks.includes(key)) {
            missingCritical.push(packName);
          }
          continue;
        }

        SWSELogger.log(`[CACHE-LOAD] Pack found successfully: ${packName}`);

        // For droids pack (contains actors that may have validation issues), use index-based loading
        if (key === 'droids') {
          SWSELogger.log(`[CACHE-LOAD] Loading droids pack (index-based)...`);
          const index = await pack.getIndex();
          packs[key] = index;
          SWSELogger.log(`[CACHE-LOAD] Loaded ${index.length} droids (index-based) from ${packName}`);
          continue;
        }

        // For all other packs (items), load full documents
        SWSELogger.log(`[CACHE-LOAD] Loading documents from ${packName}...`);
        let docs;
        try {
          docs = await pack.getDocuments();
          SWSELogger.log(`[CACHE-LOAD] Document loading succeeded: ${docs.length} documents found`);
        } catch (docErr) {
          SWSELogger.error(`[CACHE-LOAD] Document loading error for ${packName}:`, docErr);
          SWSELogger.error(`[CACHE-LOAD] Error message: ${docErr.message}`);
          SWSELogger.error(`[CACHE-LOAD] Retrying with index-based loading...`);
          // Retry with index as fallback
          const index = await pack.getIndex();
          packs[key] = index;
          SWSELogger.log(`[CACHE-LOAD] Loaded ${index.length} items (index, fallback) from ${packName}`);
          continue;
        }

        // Convert documents to plain objects for safer data handling
        // CRITICAL: Use toObject() on system data to get plain JS object from DataModel proxy
        SWSELogger.log(`[CACHE-LOAD] Converting ${docs.length} documents to plain objects...`);
        packs[key] = docs.map((d, idx) => {
          try {
            // Convert system DataModel proxy to plain object
            // This ensures properties like hitDie are properly accessible
            const systemData = d.system?.toObject?.() ?? (d.system ? { ...d.system } : {});

            // Create plain object from document, preserving all properties
            const obj = {
              _id: d._id,
              // Stable UUID for "Read" actions (opens compendium sheet)
              uuid: `Compendium.${packName}.${d._id}`,
              name: d.name,
              type: d.type,
              system: systemData,
              flags: d.flags || {},
              img: d.img,
              data: d.data
            };
            if (idx < 3) { // Log first 3 items for debugging
              SWSELogger.log(`[CACHE-LOAD] Item ${idx + 1}: ${d.name}`, {
                hasSystem: !!systemData,
                systemKeys: Object.keys(systemData),
                hitDie: systemData.hitDie || systemData.hit_die,
                trainedSkills: systemData.trainedSkills,
                classSkills: systemData.classSkills,
                class_skills: systemData.class_skills,
                classSkillsLength: (systemData.classSkills || systemData.class_skills)?.length ?? 'N/A'
              });
            }
            return obj;
          } catch (e) {
            SWSELogger.warn(`[CACHE-LOAD] Error serializing ${d?.name}:`, e);
            // Last resort: create minimal object with spread to copy properties
            const fallbackSystem = d.system?.toObject?.() ?? (d.system ? { ...d.system } : {});
            return {
              _id: d._id,
              uuid: `Compendium.${packName}.${d._id}`,
              name: d.name,
              type: d.type,
              system: fallbackSystem
            };
          }
        });
        SWSELogger.log(`[CACHE-LOAD] Successfully converted ${packs[key].length} items from ${packName}`);

        if (key === 'species') {
          packs[key] = _dedupeSpeciesForChargen(packs[key]);
          SWSELogger.log(`[CACHE-LOAD] Species count after dedupe: ${packs[key].length}`);
        }

        // Normalize talents to ensure tree property is properly set
        if (key === 'talents') {
          SWSELogger.log(`[CACHE-LOAD] Normalizing ${packs[key].length} talents...`);
          packs[key] = packs[key].map(talent => {
            try {
              return normalizeTalentData(talent);
            } catch (e) {
              SWSELogger.warn(`[CACHE-LOAD] Error normalizing talent "${talent.name}":`, e);
              return talent; // Return unnormalized if normalization fails
            }
          });
          SWSELogger.log(`[CACHE-LOAD] Normalized all talents. Now checking tree property...`);
          // Log first few talents to verify tree property is set
          for (let i = 0; i < Math.min(3, packs[key].length); i++) {
            const t = packs[key][i];
            SWSELogger.log(`[CACHE-LOAD] Talent ${i + 1}: "${t.name}" -> tree="${t.system?.tree || t.system?.talent_tree || 'MISSING'}"`);
          }
        }

        // Normalize classes to ensure classSkills and other properties are properly set
        if (key === 'classes') {
          SWSELogger.log(`[CACHE-LOAD] Normalizing ${packs[key].length} classes...`);
          packs[key] = packs[key].map(classDoc => {
            try {
              return normalizeClassData(classDoc);
            } catch (e) {
              SWSELogger.warn(`[CACHE-LOAD] Error normalizing class "${classDoc.name}":`, e);
              return classDoc; // Return unnormalized if normalization fails
            }
          });
          SWSELogger.log(`[CACHE-LOAD] Normalized all classes. Now checking classSkills property...`);
          // Log first few classes to verify classSkills are properly set
          for (let i = 0; i < Math.min(3, packs[key].length); i++) {
            const c = packs[key][i];
            SWSELogger.log(`[CACHE-LOAD] Class ${i + 1}: "${c.name}" -> classSkills="${c.system?.classSkills?.length || 0} skills"`);
          }
        }
      } catch (err) {
        SWSELogger.error(`ChargenDataCache | Failed to load ${packName}:`, err);
        packs[key] = [];
        errors.push(key);
        if (criticalPacks.includes(key)) {
          missingCritical.push(packName);
        }
      }
    }

    if (errors.length > 0) {
      SWSELogger.warn(`[CACHE-LOAD] Failed to load: ${errors.join(', ')}`);
    }

    // Lightsaber form powers are Force Power Suite options.  The legacy
    // chargen picker historically only loaded foundryvtt-swse.forcepowers,
    // which made form powers invisible even though the v2 ForceRegistry treats
    // foundryvtt-swse.lightsaberformpowers as the same selectable domain.
    if (Array.isArray(packs.lightsaberFormPowers) && packs.lightsaberFormPowers.length > 0) {
      const seen = new Set((packs.forcePowers || []).map(p => String(p._id || p.id || p.name || '').toLowerCase()));
      const formPowers = packs.lightsaberFormPowers
        .map(power => ({
          ...power,
          system: {
            ...(power.system || {}),
            category: power.system?.category || 'lightsaber-form',
            tags: Array.from(new Set([...(Array.isArray(power.system?.tags) ? power.system.tags : []), 'lightsaber-form', 'form-power']))
          }
        }))
        .filter(power => {
          const key = String(power._id || power.id || power.name || '').toLowerCase();
          if (!key || seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      packs.forcePowers = [...(packs.forcePowers || []), ...formPowers];
      SWSELogger.log(`[CACHE-LOAD] Force powers merged with ${formPowers.length} lightsaber form powers; total=${packs.forcePowers.length}`);
    }

    // Summary of loaded packs
    SWSELogger.log(`[CACHE-LOAD] ======== LOAD SUMMARY ========`);
    for (const [key, packData] of Object.entries(packs)) {
      const count = Array.isArray(packData) ? packData.length : 0;
      SWSELogger.log(`[CACHE-LOAD] ${key}: ${count} items`);
      if (key === 'classes' && count > 0) {
        const classNames = packData.slice(0, 5).map(c => c.name).join(', ');
        SWSELogger.log(`[CACHE-LOAD]   Classes (first 5): ${classNames}${count > 5 ? '...' : ''}`);
      }
    }

    // Block chargen if critical packs are missing
    if (missingCritical.length > 0) {
      const errorMsg = `Character generation cannot continue. Missing critical compendium packs: ${missingCritical.join(', ')}`;
      SWSELogger.error(`[CACHE-LOAD] FATAL: ${errorMsg}`);
      ui.notifications.error(errorMsg);
      throw new Error(errorMsg);
    }

    // Fail-fast assertions: Ensure critical packs are non-empty
    // Invariant: Blank chargen screens indicate missing data, not UI bugs.
    try {
      _assertPackLoaded('species', packs.species);
      _assertPackLoaded('classes', packs.classes);
      _assertPackLoaded('feats', packs.feats);
    } catch (err) {
      SWSELogger.error(`[CACHE-LOAD] Pack assertion failed:`, err);
      ui.notifications.error(`${err.message}`);
      throw err;
    }

    SWSELogger.log(`[CACHE-LOAD] ======== COMPENDIUM LOAD COMPLETE ========`);
    return packs;
  }

  /**
   * Invalidate cache (force reload on next access)
   */
  static invalidate() {
    SWSELogger.log('ChargenDataCache | Cache invalidated');
    this._data = null;
    this._loadPromise = null;
  }

  /**
   * Check if cache is populated
   * @returns {boolean}
   */
  static isCached() {
    return this._data !== null;
  }
}

/**
 * Get default skills list
 * @returns {Array} Array of skill objects
 */
export function _getDefaultSkills() {
  const athleticsOn = HouseRuleService.getBoolean('athleticsConsolidation', false);
  const base = [
    ...(!athleticsOn ? [{ key: 'acrobatics', name: 'Acrobatics', ability: 'dex', trained: false }] : []),
    ...(!athleticsOn ? [{ key: 'climb', name: 'Climb', ability: 'str', trained: false }] : []),
    { key: 'deception', name: 'Deception', ability: 'cha', trained: false },
    { key: 'endurance', name: 'Endurance', ability: 'con', trained: false },
    { key: 'gatherInfo', name: 'Gather Information', ability: 'cha', trained: false },
    { key: 'initiative', name: 'Initiative', ability: 'dex', trained: false },
    ...(!athleticsOn ? [{ key: 'jump', name: 'Jump', ability: 'str', trained: false }] : []),
    ...(athleticsOn ? [{ key: 'athletics', name: 'Athletics', ability: 'dex', trained: false }] : []),
    { key: 'mechanics', name: 'Mechanics', ability: 'int', trained: false },
    { key: 'perception', name: 'Perception', ability: 'wis', trained: false },
    { key: 'persuasion', name: 'Persuasion', ability: 'cha', trained: false },
    { key: 'pilot', name: 'Pilot', ability: 'dex', trained: false },
    { key: 'stealth', name: 'Stealth', ability: 'dex', trained: false },
    { key: 'survival', name: 'Survival', ability: 'wis', trained: false },
    ...(!athleticsOn ? [{ key: 'swim', name: 'Swim', ability: 'str', trained: false }] : []),
    { key: 'treatInjury', name: 'Treat Injury', ability: 'wis', trained: false },
    { key: 'useComputer', name: 'Use Computer', ability: 'int', trained: false },
    { key: 'useTheForce', name: 'Use the Force', ability: 'cha', trained: false }
  ];
  return base;
}

/**
 * Get available skills from cache or default
 * @returns {Array} Array of skill objects
 */
export function _getAvailableSkills() {
  return this._skillsJson || this._getDefaultSkills();
}

/**
 * Defensive lookup helper for finding items from a pack array
 * Tries ID first (v2 standard), falls back to name (v1 compat)
 * @param {Array} packArray - Array of items from cache
 * @param {string|number} idOrName - 16-char ID or name string
 * @returns {Object|null} Item object or null if not found
 */
export function _findItemByIdOrName(packArray, idOrName) {
  if (!packArray || !idOrName) return null;

  // Try ID first (16-character hex ID)
  if (typeof idOrName === 'string' && idOrName.length === 16) {
    const byId = packArray.find(item => item._id === idOrName);
    if (byId) return byId;
  }

  // Fall back to name (v1 compat)
  return packArray.find(item => item.name === idOrName);
}

/**
 * Defensive lookup for classes from cache
 * @param {Array} classArray - Classes from cache
 * @param {string|Object} classIdOrNameOrData - Class ID, name, or object with _id/name
 * @returns {Object|null} Class object or null if not found
 */
export function _findClassItem(classArray, classIdOrNameOrData) {
  if (!classArray || !classIdOrNameOrData) return null;

  // Handle object input (extract ID first, then name)
  if (typeof classIdOrNameOrData === 'object') {
    const id = classIdOrNameOrData._id || classIdOrNameOrData.id;
    const name = classIdOrNameOrData.name;

    // Try ID first
    if (id && typeof id === 'string' && id.length === 16) {
      const byId = classArray.find(c => c._id === id);
      if (byId) return byId;
    }

    // Try name
    if (name) {
      return classArray.find(c => c.name === name);
    }

    return null;
  }

  // Handle string input (ID or name)
  return _findItemByIdOrName(classArray, classIdOrNameOrData);
}

/**
 * Defensive lookup for talents from cache
 * @param {Array} talentArray - Talents from cache
 * @param {string} talentNameOrId - Talent name or 16-char ID
 * @returns {Object|null} Talent object or null if not found
 */
export function _findTalentItem(talentArray, talentNameOrId) {
  return _findItemByIdOrName(talentArray, talentNameOrId);
}

/**
 * Get available talent trees based on character's selected classes
 * @returns {Array} Array of talent tree names
 */
export function _getAvailableTalentTrees() {
  // If no classes selected, return empty array
  if (!this.characterData.classes || this.characterData.classes.length === 0) {
    return [];
  }

  // If classes compendium isn't loaded, return empty array
  if (!this._packs.classes || this._packs.classes.length === 0) {
    return [];
  }

  // Collect talent trees from all selected classes
  const talentTreesSet = new Set();

  for (const charClass of this.characterData.classes) {
    // Defensive lookup: try ID first, fall back to name
    const classData = _findClassItem(this._packs.classes, charClass);

    if (classData) {
      // Use property accessor to get talent trees
      const trees = getTalentTrees(classData);
      for (const tree of trees) {
        talentTreesSet.add(tree);
      }
    }
  }

  // Convert Set to Array and return sorted
  return Array.from(talentTreesSet).sort();
}

const RANDOM_NAME_DATA_PATH = '/systems/foundryvtt-swse/data/chargen/random-names.json';
const DEFAULT_DROID_DESIGNATION_RULES = Object.freeze({
  segmentLength: { min: 1, max: 3 },
  pattern: 'LNL',
  separator: '-',
  totalLength: { min: 4, max: 6 },
  letters: 'ABCDEFGHJKLMNPQRSTUVWXYZ',
  digits: '0123456789'
});

let _randomNameDataPromise = null;
let _randomNameDataCache = null;

function _asCleanStringArray(values) {
  return Array.isArray(values)
    ? values.map(value => String(value ?? '').trim()).filter(Boolean)
    : [];
}

function _randomIntInclusive(min, max) {
  const low = Math.ceil(Number(min));
  const high = Math.floor(Number(max));
  if (!Number.isFinite(low) || !Number.isFinite(high) || high < low) return low || 0;
  return low + Math.floor(Math.random() * (high - low + 1));
}

function _pickRandom(values) {
  const list = _asCleanStringArray(values);
  if (!list.length) return '';
  return list[Math.floor(Math.random() * list.length)];
}

function _pickWeightedSource(weightedSources, fallback = 'surnames') {
  const entries = Array.isArray(weightedSources)
    ? weightedSources
      .map(entry => ({
        source: String(entry?.source ?? '').trim(),
        weight: Math.max(0, Number(entry?.weight ?? 0) || 0)
      }))
      .filter(entry => entry.source && entry.weight > 0)
    : [];
  if (!entries.length) return fallback;
  const total = entries.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = Math.random() * total;
  for (const entry of entries) {
    roll -= entry.weight;
    if (roll <= 0) return entry.source;
  }
  return entries[entries.length - 1]?.source || fallback;
}

function _normalizeRandomNameData(raw) {
  const living = raw?.living ?? {};
  const droids = raw?.droids ?? {};
  const designation = droids?.designation ?? {};

  const firstNames = _asCleanStringArray(living.firstNames);
  const surnames = _asCleanStringArray(living.surnames);
  if (!firstNames.length) {
    throw new Error('random-names.json is missing living.firstNames entries.');
  }

  const minNames = Math.max(1, Number(living.nameCount?.min ?? 1) || 1);
  const maxNames = Math.max(minNames, Number(living.nameCount?.max ?? 4) || 4);

  return {
    version: Number(raw?.version ?? 1) || 1,
    living: {
      firstNames,
      surnames,
      nameCount: {
        min: Math.min(4, minNames),
        max: Math.min(4, maxNames)
      },
      additionalNameSources: Array.isArray(living.additionalNameSources)
        ? living.additionalNameSources
        : [{ source: 'surnames', weight: 3 }, { source: 'firstNames', weight: 1 }]
    },
    droids: {
      designation: {
        segmentLength: {
          min: Math.max(1, Number(designation.segmentLength?.min ?? DEFAULT_DROID_DESIGNATION_RULES.segmentLength.min) || 1),
          max: Math.min(3, Math.max(1, Number(designation.segmentLength?.max ?? DEFAULT_DROID_DESIGNATION_RULES.segmentLength.max) || 3))
        },
        pattern: String(designation.pattern || DEFAULT_DROID_DESIGNATION_RULES.pattern).toUpperCase(),
        separator: String(designation.separator || DEFAULT_DROID_DESIGNATION_RULES.separator),
        totalLength: {
          min: Math.min(6, Math.max(2, Number(designation.totalLength?.min ?? DEFAULT_DROID_DESIGNATION_RULES.totalLength.min) || 4)),
          max: Math.min(6, Math.max(
            Math.min(6, Math.max(2, Number(designation.totalLength?.min ?? DEFAULT_DROID_DESIGNATION_RULES.totalLength.min) || 4)),
            Number(designation.totalLength?.max ?? DEFAULT_DROID_DESIGNATION_RULES.totalLength.max) || 6
          ))
        },
        letters: String(designation.letters || DEFAULT_DROID_DESIGNATION_RULES.letters).toUpperCase(),
        digits: String(designation.digits || DEFAULT_DROID_DESIGNATION_RULES.digits)
      }
    }
  };
}

async function _loadRandomNameData() {
  if (_randomNameDataCache) return _randomNameDataCache;
  if (_randomNameDataPromise) return _randomNameDataPromise;

  _randomNameDataPromise = (async () => {
    try {
      const response = await fetch(RANDOM_NAME_DATA_PATH, { cache: 'no-cache' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} while loading ${RANDOM_NAME_DATA_PATH}`);
      }
      const raw = await response.json();
      _randomNameDataCache = _normalizeRandomNameData(raw);
      return _randomNameDataCache;
    } catch (err) {
      SWSELogger.error('[CHARGEN] Failed to load random name data JSON.', err);
      throw err;
    } finally {
      _randomNameDataPromise = null;
    }
  })();

  return _randomNameDataPromise;
}

function _buildLivingName(data) {
  const living = data?.living ?? {};
  const firstNames = _asCleanStringArray(living.firstNames);
  const surnames = _asCleanStringArray(living.surnames);
  if (!firstNames.length) return '';

  const min = Math.max(1, Number(living.nameCount?.min ?? 1) || 1);
  const max = Math.max(min, Number(living.nameCount?.max ?? 4) || 4);
  const count = _randomIntInclusive(min, max);
  const parts = [_pickRandom(firstNames)];

  for (let i = 1; i < count; i += 1) {
    const source = _pickWeightedSource(living.additionalNameSources, 'surnames');
    const pool = source === 'firstNames' ? firstNames : surnames;
    const value = _pickRandom(pool.length ? pool : firstNames);
    if (value) parts.push(value);
  }

  return parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

function _generateDroidSegment(rules) {
  const segmentLength = rules?.segmentLength ?? DEFAULT_DROID_DESIGNATION_RULES.segmentLength;
  const length = _randomIntInclusive(segmentLength.min, segmentLength.max);
  const pattern = String(rules?.pattern || DEFAULT_DROID_DESIGNATION_RULES.pattern).toUpperCase();
  const letters = String(rules?.letters || DEFAULT_DROID_DESIGNATION_RULES.letters).toUpperCase();
  const digits = String(rules?.digits || DEFAULT_DROID_DESIGNATION_RULES.digits);
  let output = '';

  for (let index = 0; index < length; index += 1) {
    const token = pattern[index % pattern.length] || 'L';
    output += token === 'N'
      ? digits[Math.floor(Math.random() * digits.length)]
      : letters[Math.floor(Math.random() * letters.length)];
  }

  return output;
}

function _buildDroidDesignation(data) {
  const rules = data?.droids?.designation ?? DEFAULT_DROID_DESIGNATION_RULES;
  const separator = String(rules.separator || DEFAULT_DROID_DESIGNATION_RULES.separator);
  const totalLength = rules.totalLength ?? DEFAULT_DROID_DESIGNATION_RULES.totalLength;
  const minTotal = Math.max(2, Number(totalLength.min ?? 4) || 4);
  const maxTotal = Math.min(6, Math.max(minTotal, Number(totalLength.max ?? 6) || 6));

  for (let attempt = 0; attempt < 12; attempt += 1) {
    const left = _generateDroidSegment(rules);
    const right = _generateDroidSegment(rules);
    const total = left.length + right.length;
    if (total >= minTotal && total <= maxTotal) {
      return `${left}${separator}${right}`;
    }
  }

  // Fallback to the common four-part Star Wars-style designation shape.
  return `${_generateDroidSegment({ ...rules, segmentLength: { min: 2, max: 2 } })}${separator}${_generateDroidSegment({ ...rules, segmentLength: { min: 2, max: 2 } })}`;
}

/**
 * Shared living-being random name generator used by chargen/progression and game opponents.
 * Names are generated from data/chargen/random-names.json, not embedded JavaScript arrays.
 *
 * @returns {Promise<string>} Random living-being name.
 */
export async function getRandomName() {
  try {
    const data = await _loadRandomNameData();
    return _buildLivingName(data) || 'Unnamed Spacer';
  } catch (err) {
    globalThis.ui?.notifications?.warn?.('Random name data could not be loaded. Using a placeholder name.');
    return 'Unnamed Spacer';
  }
}

/**
 * Shared droid designation generator used by chargen/progression and game opponents.
 * Droid names are generated from data/chargen/random-names.json designation rules.
 *
 * @returns {Promise<string>} Random droid designation.
 */
export async function getRandomDroidName() {
  try {
    const data = await _loadRandomNameData();
    return _buildDroidDesignation(data) || 'RX-44';
  } catch (err) {
    SWSELogger.warn('[CHARGEN] Using emergency droid designation generator after random name JSON failure.', err);
    return _buildDroidDesignation({ droids: { designation: DEFAULT_DROID_DESIGNATION_RULES } });
  }
}

