/**
 * ForceRegistry
 *
 * Canonical enumeration authority for all Force-related items in the system.
 *
 * Covers four force domains:
 * - Force Powers (combat abilities)
 * - Force Regimens (training routines)
 * - Force Techniques (advanced methods)
 * - Force Secrets (restricted knowledge)
 *
 * Responsibilities:
 * - Load all force domains from compendiums at startup
 * - Normalize force data into stable schema
 * - Index by id, name, type, tags
 * - Provide clean read-only API
 *
 * Does NOT:
 * - Evaluate prerequisites (AbilityEngine responsibility)
 * - Check legality (AbilityEngine responsibility)
 * - Filter by actor state
 * - Perform selection logic
 * - Contain UI code
 *
 * Architecture:
 * - Single registry handles all force domains via type field
 * - Pure enumeration, no rule logic
 * - Acts as SSOT for force item inventory
 * - Compatible with AbilityEngine, SuggestionEngine, UI layers
 */

import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";

function normalizeForcePowerAssetSlug(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function toSystemAssetPath(value) {
  const path = String(value || '').trim();
  if (!path) return '';
  if (/^(?:https?:|data:|blob:)/i.test(path)) return path;
  if (path.startsWith('/systems/foundryvtt-swse/')) return path.slice(1);
  if (path.startsWith('systems/foundryvtt-swse/')) return path;
  if (path.startsWith('assets/')) return `systems/foundryvtt-swse/${path}`;
  if (path.startsWith('icons/svg/')) return `systems/foundryvtt-swse/assets/icons/force-powers/force-power-31.png`;
  return path;
}

const FORCE_POWER_ASSET_BY_SLUG = Object.freeze({
  'art-of-the-small': 'assets/icons/force-powers/art-of-the-small.png',
  'battle-meditation': 'assets/icons/force-powers/Battle Meditation.png',
  'battle-strike': 'assets/icons/force-powers/Battle-Strike.png',
  'battlemind': 'assets/icons/force-powers/Battlemind.png',
  'beam-of-light': 'assets/icons/force-powers/beam-of-light.png',
  'cleanse-mind': 'assets/icons/force-powers/cleanse-mind.png',
  'cloak': 'assets/icons/force-powers/Force-Cloak.png',
  'cryokinesis': 'assets/icons/force-powers/force-power-58.png',
  'drain-energy': 'assets/icons/force-powers/Drain-energy.png',
  'drain-life': 'assets/icons/force-powers/Drain-life.png',
  'farseeing': 'assets/icons/force-powers/Farseeing.png',
  'flashburn': 'assets/icons/force-powers/flashburn.png',
  'force-blinding': 'assets/icons/force-powers/force-blinding.png',
  'force-body': 'assets/icons/force-powers/Force-Body.png',
  'force-cloak': 'assets/icons/force-powers/Force-Cloak.png',
  'force-defense': 'assets/icons/force-powers/Force-defense.png',
  'force-disarm': 'assets/icons/force-powers/Force Disarm.png',
  'force-enlightenment': 'assets/icons/force-powers/force-enlightenment.png',
  'force-grip': 'assets/icons/force-powers/Force-grip.png',
  'force-harmony': 'assets/icons/force-powers/force-harmony.png',
  'force-light': 'assets/icons/force-powers/force-light.png',
  'force-meld': 'assets/icons/force-powers/force-meld.png',
  'force-scream': 'assets/icons/force-powers/Force Scream.png',
  'force-sense': 'assets/icons/force-powers/Force Sense.png',
  'force-stasis': 'assets/icons/force-powers/force-stasis.png',
  'force-storm': 'assets/icons/force-powers/Force-Storm.png',
  'force-storm-fucg': 'assets/icons/force-powers/Force-Storm.png',
  'force-strike': 'assets/icons/force-powers/Force Strike.png',
  'force-thrust': 'assets/icons/force-powers/Force-Thrust.png',
  'force-track': 'assets/icons/force-powers/Force Track.png',
  'force-valor': 'assets/icons/force-powers/force-valor.png',
  'force-weapon': 'assets/icons/force-powers/Force Weapon.png',
  'move-object': 'assets/icons/force-powers/Move-object.png',
  'negate-energy': 'assets/icons/force-powers/Negate-Energy.png',
  'plant-surge': 'assets/icons/force-powers/plant-surge.png',
  'rebuke': 'assets/icons/force-powers/Rebuke.png',
  'sever-force': 'assets/icons/force-powers/sever-force.png',
  'surge': 'assets/icons/force-powers/Surge.png',
  'vital-transfer': 'assets/icons/force-powers/Vital-Transfer.png',
  'force-lightning': 'assets/icons/force-powers/force-power-31.png',
  'force-slam': 'assets/icons/force-powers/force-power-32.png',
  'malacia': 'assets/icons/force-powers/force-power-33.png',
  'force-stun': 'assets/icons/force-powers/force-power-34.png',
  'sever-force-lesser': 'assets/icons/force-powers/force-power-35.png',
  'ballistakinesis': 'assets/icons/force-powers/force-power-36.png',
  'blind': 'assets/icons/force-powers/force-power-38.png',
  'combustion': 'assets/icons/force-powers/force-power-40.png',
  'convection': 'assets/icons/force-powers/force-power-42.png',
  'corruption': 'assets/icons/force-powers/force-power-46.png',
  'crucitorn': 'assets/icons/force-powers/force-power-50.png',
  'dark-rage': 'assets/icons/force-powers/force-power-52.png',
  'dark-transfer': 'assets/icons/force-powers/force-power-54.png',
  'detonate': 'assets/icons/force-powers/force-power-55.png',
  'energy-resistance': 'assets/icons/force-powers/force-power-56.png',
  'enlighten': 'assets/icons/force-powers/force-power-58.png',
  'fear': 'assets/icons/force-powers/force-power-31.png',
  'fold-space': 'assets/icons/force-powers/force-power-32.png',
  'force-blast': 'assets/icons/force-powers/force-power-33.png',
  'force-shield': 'assets/icons/force-powers/force-power-34.png',
  'force-whirlwind': 'assets/icons/force-powers/force-power-35.png',
  'hatred': 'assets/icons/force-powers/force-power-36.png',
  'inertia': 'assets/icons/force-powers/force-power-38.png',
  'intercept': 'assets/icons/force-powers/force-power-40.png',
  'kinetic-combat': 'assets/icons/force-powers/force-power-42.png',
  'ionize': 'assets/icons/force-powers/ionize.png',
  'levitate': 'assets/icons/force-powers/force-power-46.png',
  'lightning-burst': 'assets/icons/force-powers/force-power-50.png',
  'memory-walk': 'assets/icons/force-powers/force-power-52.png',
  'morichro': 'assets/icons/force-powers/morichro.png',
  'mind-shard': 'assets/icons/force-powers/force-power-54.png',
  'obscure': 'assets/icons/force-powers/force-power-55.png',
  'phase': 'assets/icons/force-powers/force-power-56.png',
  'prescience': 'assets/icons/force-powers/force-power-58.png',
  'rend': 'assets/icons/force-powers/force-power-31.png',
  'repulse': 'assets/icons/force-powers/force-power-32.png',
  'resist-force': 'assets/icons/force-powers/force-power-33.png',
  'shatterpoint': 'assets/icons/force-powers/force-power-34.png',
  'slow': 'assets/icons/force-powers/force-power-35.png',
  'stagger': 'assets/icons/force-powers/force-power-36.png',
  'technometry': 'assets/icons/force-powers/force-power-38.png',
  'thought-bomb': 'assets/icons/force-powers/force-power-40.png',
  'valor': 'assets/icons/force-powers/force-power-42.png',
  'wound': 'assets/icons/force-powers/force-power-46.png'
});

function resolveForcePowerImage(doc, type) {
  const current = String(doc?.img || '').trim();
  if (type !== 'power') return toSystemAssetPath(current || 'assets/icons/force-powers/force-power-31.png');
  const slug = normalizeForcePowerAssetSlug(doc?.name);
  const mapped = FORCE_POWER_ASSET_BY_SLUG[slug];
  if (mapped) return toSystemAssetPath(mapped);
  if (current && current !== 'icons/svg/item-bag.svg' && !current.includes('/svg/')) return toSystemAssetPath(current);
  return toSystemAssetPath('assets/icons/force-powers/force-power-31.png');
}

/**
 * Internal normalized force entry
 * @typedef {Object} ForceRegistryEntry
 * @property {string} id - Stable content key (the compendium document's legacyId, else its _id)
 * @property {string} documentId - Compendium document id, used only to load the document
 * @property {string} uuid - Compendium UUID
 * @property {string} name - Human-readable name
 * @property {string} type - Type: "power", "regimen", "technique", or "secret"
 * @property {string|null} category - Force category (universal, jedi, sith, etc.)
 * @property {string[]} tags - Normalized tags array
 * @property {Object} prerequisites - Prerequisite metadata (NOT evaluated)
 * @property {*} prerequisites.raw - Raw prerequisite data from compendium
 * @property {string} [description] - Short description
 * @property {string} [source] - Content source (book, UA, etc.)
 * @property {string} pack - Compendium pack origin
 */

export class ForceRegistry {
  // Static state - all methods are class methods
  static _initialized = false;
  static _entries = [];                    // Flat array of all entries
  static _byId = new Map();                // id -> entry
  static _byName = new Map();              // lowercase name -> entry
  static _byType = new Map();              // type -> entry[]
  static _byCategory = new Map();          // category -> entry[]
  static _byTag = new Map();               // tag -> entry[]
  static _entryKeys = new Set();           // type/id/name keys already indexed
  static _initializing = null;             // concurrent initialize guard

  static _resetIndexes() {
    this._entries = [];
    this._byId = new Map();
    this._byName = new Map();
    this._byType = new Map();
    this._byCategory = new Map();
    this._byTag = new Map();
    this._entryKeys = new Set();
  }

  /**
   * Initialize ForceRegistry from compendiums
   * Call once during system ready hook
   */
  static async initialize() {
    if (this._initialized) {
      SWSELogger.log('[ForceRegistry] Already initialized, skipping');
      return;
    }
    if (this._initializing) return this._initializing;

    this._initializing = (async () => {
      try {
        const startTime = performance.now();
        this._resetIndexes();
        await this._loadFromCompendiums();
        const duration = (performance.now() - startTime).toFixed(2);

        this._initialized = true;
        const countByType = {};
        for (const entry of this._entries) {
          countByType[entry.type] = (countByType[entry.type] || 0) + 1;
        }

        SWSELogger.log(
          `[ForceRegistry] Initialized: ${this._entries.length} items ` +
          `(${countByType.power || 0} powers, ${countByType.technique || 0} techniques, ` +
          `${countByType.secret || 0} secrets) (${duration}ms)`
        );
      } catch (err) {
        SWSELogger.error('[ForceRegistry] Initialization failed:', err);
        this._initialized = false;
        this._resetIndexes();
        throw err;
      } finally {
        this._initializing = null;
      }
    })();

    return this._initializing;
  }


  /**
   * Load all force domains from compendiums and normalize
   * @private
   */
  static async _loadFromCompendiums() {
    const systemId = game?.system?.id || 'foundryvtt-swse';

    // Define all force domain packs
    const packs = [
      { key: `${systemId}.forcepowers`, type: 'power' },
      { key: `${systemId}.forceregimens`, type: 'regimen' },
      // Lightsaber form powers are selected through the same Force Power suite.
      // Keep them in the power domain so Force Training slots can spend on them.
      { key: `${systemId}.lightsaberformpowers`, type: 'power', category: 'lightsaber-form' },
      { key: `${systemId}.forcetechniques`, type: 'technique' },
      { key: `${systemId}.forcesecrets`, type: 'secret' }
    ];

    for (const { key, type, category } of packs) {
      await this._loadFromPack(key, type, { category });
    }
  }

  /**
   * Load a single force compendium pack
   * @private
   * @param {string} packKey - Compendium pack key
   * @param {string} type - Force item type (power, regimen, technique, secret)
   */
  static async _loadFromPack(packKey, type, options = {}) {
    const pack = game?.packs?.get(packKey);
    const normalizeOptions = { ...options, packKey };
    if (!pack) {
      if (String(packKey || '').includes('lightsaberformpowers')) {
        await this._loadLightsaberFormPowersFromData(packKey, type, normalizeOptions);
        return;
      }
      SWSELogger.warn(
        `[ForceRegistry] Compendium pack "${packKey}" not found. Skipping.`
      );
      return;
    }

    try {
      const docs = await pack.getDocuments();

      for (const doc of docs) {
        if (!doc || !doc.name) {
          continue;
        }

        const entry = this._normalizeEntry(doc, type, normalizeOptions);
        this._indexEntry(entry, type);
      }
    } catch (err) {
      SWSELogger.error(`[ForceRegistry] Failed to load from pack "${packKey}":`, err);
      throw err;
    }
  }

  /**
   * Normalize a compendium force document into registry entry
   * @private
   * @param {*} doc - Compendium document
   * @param {string} type - Force item type (power, regimen, technique, secret)
   * @returns {ForceRegistryEntry}
   */
  static _indexEntry(entry, type) {
    if (!entry?.id || !entry?.name) return;
    const normalizedType = String(entry.type || type || '').toLowerCase().trim() || String(type || '').toLowerCase().trim();
    const idKey = `${normalizedType}:id:${entry.id}`;
    const nameKey = `${normalizedType}:name:${String(entry.name || '').toLowerCase().trim()}`;
    if (this._entryKeys.has(idKey) || this._entryKeys.has(nameKey)) return;
    this._entryKeys.add(idKey);
    this._entryKeys.add(nameKey);
    entry.type = normalizedType;

    this._entries.push(entry);
    this._byId.set(entry.id, entry);
    if (entry.documentId) this._byId.set(entry.documentId, entry);
    this._byName.set(entry.name.toLowerCase(), entry);

    if (!this._byType.has(normalizedType)) {
      this._byType.set(normalizedType, []);
    }
    this._byType.get(normalizedType).push(entry);

    if (entry.category) {
      if (!this._byCategory.has(entry.category)) {
        this._byCategory.set(entry.category, []);
      }
      this._byCategory.get(entry.category).push(entry);
    }

    for (const tag of entry.tags || []) {
      if (!this._byTag.has(tag)) {
        this._byTag.set(tag, []);
      }
      this._byTag.get(tag).push(entry);
    }
  }

  static async _loadLightsaberFormPowersFromData(packKey, type, options = {}) {
    const path = 'systems/foundryvtt-swse/data/lightsaber-form-powers.json';
    try {
      const response = await fetch(path);
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
      const data = await response.json();
      const powers = Array.isArray(data?.powers) ? data.powers : [];
      for (const power of powers) {
        const slug = normalizeForcePowerAssetSlug(power.name);
        const tags = Array.from(new Set([
          ...(Array.isArray(power.tags) ? power.tags : []),
          'lightsaber-form',
          'form-power'
        ].map(tag => String(tag || '').toLowerCase().trim()).filter(Boolean)));
        const system = {
          ...power,
          category: options.category || 'lightsaber-form',
          tags,
          description: power.description || '',
          source: power.source || data.description || 'Jedi Academy Training Manual'
        };
        this._indexEntry({
          id: slug || foundry?.utils?.randomID?.() || `lightsaber-form-${powers.indexOf(power)}`,
          uuid: null,
          name: power.name,
          type,
          category: 'lightsaber-form',
          tags,
          prerequisites: { raw: power.prerequisites ?? null },
          description: power.description || '',
          source: system.source,
          img: toSystemAssetPath(FORCE_POWER_ASSET_BY_SLUG[slug] || 'assets/icons/force-powers/force-power-31.png'),
          pack: packKey || 'data:lightsaber-form-powers',
          system
        }, type);
      }
      SWSELogger.log(`[ForceRegistry] Compendium pack "${packKey}" not found. Loaded ${powers.length} lightsaber form powers from data fallback.`);
    } catch (err) {
      SWSELogger.warn(`[ForceRegistry] Compendium pack "${packKey}" not found and data fallback failed. Skipping.`, err);
    }
  }

  static _normalizeEntry(doc, type, options = {}) {
    const system = doc.system || {};

    // Extract and normalize category
    let category = system.category || system.forceCategory || options.category || null;
    if (category) {
      category = String(category).toLowerCase().trim() || null;
    }

    // Extract and normalize tags (ensure always array)
    let tags = system.tags || [];
    if (!Array.isArray(tags)) {
      tags = [];
    }
    tags = tags.map(t => String(t).toLowerCase().trim()).filter(t => t);
    if (String(options.packKey || '').includes('lightsaberformpowers')) {
      for (const tag of ['lightsaber-form', 'form-power']) {
        if (!tags.includes(tag)) tags.push(tag);
      }
    }

    // Normalize prerequisite block across force schemas
    const rawPrereqs = system.prerequisites ?? system.prerequisite ?? null;
    const prerequisites = {
      raw: rawPrereqs
    };

    const description =
      system.description?.value ||
      system.description ||
      system.effect ||
      system.benefit ||
      '';

    const source = system.source || system.sourcebook || null;

    // Create normalized entry
    return {
      // the content key names the power everywhere else (tags, definitions, saved picks); the document id only fetches
      id: doc.flags?.['foundryvtt-swse']?.legacyId ?? doc._id,
      documentId: doc._id,
      uuid: doc.uuid || null,
      name: doc.name,
      type: type, // power, technique, or secret
      category: category,
      tags: tags,
      prerequisites: prerequisites,
      description,
      source,
      img: resolveForcePowerImage(doc, type),
      pack: doc.pack || 'unknown',
      system
    };
  }


  static resolveEntry(ref, expectedType = null) {
    if (!ref) return null;
    const entry = typeof ref === 'string'
      ? (this.getById(ref) || this.getByName(ref))
      : (this.getById(ref.id || ref._id || ref.internalId) || this.getByName(ref.name || ref.label));
    if (!entry) return null;
    if (expectedType && entry.type !== expectedType) return null;
    return entry;
  }

  static ensureInitialized() {
    return this.initialize();
  }

  static async _getDocument(id, type = null) {
    const entry = type ? this.resolveEntry(id, type) : this.resolveEntry(id);
    const resolved = entry || this.getById(id);
    if (!resolved?.pack || !resolved?.id) return null;
    const pack = game?.packs?.get(resolved.pack);
    if (!pack) return null;
    try {
      return await pack.getDocument(resolved.documentId ?? resolved.id);
    } catch (err) {
      SWSELogger.warn(`[ForceRegistry] Failed to fetch document ${resolved.id} from ${resolved.pack}:`, err);
      return null;
    }
  }

  static async getDocumentById(id) {
    return this._getDocument(id);
  }

  static async getDocumentByRef(ref, expectedType = null) {
    const entry = this.resolveEntry(ref, expectedType);
    return entry ? this._getDocument(entry.id, expectedType) : null;
  }


  static async init() {
    return this.initialize();
  }

  static byType(type) {
    return this.getByType(type);
  }

  /**
   * Get all force entries
   * @returns {ForceRegistryEntry[]}
   */
  static getAll() {
    return [...this._entries];
  }

  /**
   * Get force entry by ID
   * @param {string} id - Force item ID (usually compendium _id)
   * @returns {ForceRegistryEntry|null}
   */
  static getById(id) {
    if (!id) {
      return null;
    }
    return this._byId.get(id) || null;
  }

  /**
   * Get force entry by name (case-insensitive)
   * @param {string} name - Force item name
   * @returns {ForceRegistryEntry|null}
   */
  static getByName(name) {
    if (!name) {
      return null;
    }
    return this._byName.get(String(name).toLowerCase()) || null;
  }


  static resolveEntry(ref, expectedType = null) {
    if (!ref) return null;
    const entry = typeof ref === 'string'
      ? (this.getById(ref) || this.getByName(ref))
      : (this.getById(ref.id || ref._id || ref.internalId) || this.getByName(ref.name || ref.label));
    if (!entry) return null;
    if (expectedType && entry.type !== expectedType) return null;
    return entry;
  }

  static ensureInitialized() {
    return this.initialize();
  }

  static async _getDocument(id, type = null) {
    const entry = type ? this.resolveEntry(id, type) : this.resolveEntry(id);
    const resolved = entry || this.getById(id);
    if (!resolved?.pack || !resolved?.id) return null;
    const pack = game?.packs?.get(resolved.pack);
    if (!pack) return null;
    try {
      return await pack.getDocument(resolved.documentId ?? resolved.id);
    } catch (err) {
      SWSELogger.warn(`[ForceRegistry] Failed to fetch document ${resolved.id} from ${resolved.pack}:`, err);
      return null;
    }
  }

  static async getDocumentById(id) {
    return this._getDocument(id);
  }

  static async getDocumentByRef(ref, expectedType = null) {
    const entry = this.resolveEntry(ref, expectedType);
    return entry ? this._getDocument(entry.id, expectedType) : null;
  }


  static async init() {
    return this.initialize();
  }

  static byType(type) {
    return this.getByType(type);
  }

  /**
   * Get all force entries of a specific type
   * @param {string} type - Type: "power", "technique", or "secret"
   * @returns {ForceRegistryEntry[]}
   */
  static getByType(type) {
    if (!type) {
      return [];
    }
    const normalized = String(type).toLowerCase().trim();
    return [...(this._byType.get(normalized) || [])];
  }


  static resolveEntry(ref, expectedType = null) {
    if (!ref) return null;
    const entry = typeof ref === 'string'
      ? (this.getById(ref) || this.getByName(ref))
      : (this.getById(ref.id || ref._id || ref.internalId) || this.getByName(ref.name || ref.label));
    if (!entry) return null;
    if (expectedType && entry.type !== expectedType) return null;
    return entry;
  }

  static ensureInitialized() {
    return this.initialize();
  }

  static async _getDocument(id, type = null) {
    const entry = type ? this.resolveEntry(id, type) : this.resolveEntry(id);
    const resolved = entry || this.getById(id);
    if (!resolved?.pack || !resolved?.id) return null;
    const pack = game?.packs?.get(resolved.pack);
    if (!pack) return null;
    try {
      return await pack.getDocument(resolved.documentId ?? resolved.id);
    } catch (err) {
      SWSELogger.warn(`[ForceRegistry] Failed to fetch document ${resolved.id} from ${resolved.pack}:`, err);
      return null;
    }
  }

  static async getDocumentById(id) {
    return this._getDocument(id);
  }

  static async getDocumentByRef(ref, expectedType = null) {
    const entry = this.resolveEntry(ref, expectedType);
    return entry ? this._getDocument(entry.id, expectedType) : null;
  }


  static async init() {
    return this.initialize();
  }

  static byType(type) {
    return this.getByType(type);
  }

  /**
   * Get all force entries in a category
   * @param {string} category - Category (e.g., "universal", "jedi", "sith")
   * @returns {ForceRegistryEntry[]}
   */
  static getByCategory(category) {
    if (!category) {
      return [];
    }
    const normalized = String(category).toLowerCase().trim();
    return [...(this._byCategory.get(normalized) || [])];
  }


  static resolveEntry(ref, expectedType = null) {
    if (!ref) return null;
    const entry = typeof ref === 'string'
      ? (this.getById(ref) || this.getByName(ref))
      : (this.getById(ref.id || ref._id || ref.internalId) || this.getByName(ref.name || ref.label));
    if (!entry) return null;
    if (expectedType && entry.type !== expectedType) return null;
    return entry;
  }

  static ensureInitialized() {
    return this.initialize();
  }

  static async _getDocument(id, type = null) {
    const entry = type ? this.resolveEntry(id, type) : this.resolveEntry(id);
    const resolved = entry || this.getById(id);
    if (!resolved?.pack || !resolved?.id) return null;
    const pack = game?.packs?.get(resolved.pack);
    if (!pack) return null;
    try {
      return await pack.getDocument(resolved.documentId ?? resolved.id);
    } catch (err) {
      SWSELogger.warn(`[ForceRegistry] Failed to fetch document ${resolved.id} from ${resolved.pack}:`, err);
      return null;
    }
  }

  static async getDocumentById(id) {
    return this._getDocument(id);
  }

  static async getDocumentByRef(ref, expectedType = null) {
    const entry = this.resolveEntry(ref, expectedType);
    return entry ? this._getDocument(entry.id, expectedType) : null;
  }


  static async init() {
    return this.initialize();
  }

  static byType(type) {
    return this.getByType(type);
  }

  /**
   * Get all force entries with a specific tag
   * @param {string} tag - Tag name
   * @returns {ForceRegistryEntry[]}
   */
  static getByTag(tag) {
    if (!tag) {
      return [];
    }
    const normalized = String(tag).toLowerCase().trim();
    return [...(this._byTag.get(normalized) || [])];
  }

  /**
   * Search force entries by custom predicate
   * @param {Function} predicate - Test function (entry) => boolean
   * @returns {ForceRegistryEntry[]}
   */
  static search(predicate) {
    if (typeof predicate !== 'function') {
      return [];
    }
    return this._entries.filter(predicate);
  }

  /**
   * Check if a force entry exists by ID
   * @param {string} id - Force item ID
   * @returns {boolean}
   */
  static hasId(id) {
    return this._byId.has(id);
  }

  /**
   * Check if a force entry exists by name
   * @param {string} name - Force item name
   * @returns {boolean}
   */
  static hasName(name) {
    if (!name) {
      return false;
    }
    return this._byName.has(String(name).toLowerCase());
  }

  /**
   * Get count of all registered force entries
   * @returns {number}
   */
  static count() {
    return this._entries.length;
  }

  /**
   * Get count by type
   * @returns {Object} { power, technique, secret }
   */
  static countByType() {
    const counts = { power: 0, technique: 0, secret: 0 };
    for (const entry of this._entries) {
      if (entry.type in counts) {
        counts[entry.type]++;
      }
    }
    return counts;
  }

  /**
   * Get all unique categories
   * @returns {string[]}
   */
  static getCategories() {
    return Array.from(this._byCategory.keys()).sort();
  }

  /**
   * Get all unique tags
   * @returns {string[]}
   */
  static getTags() {
    return Array.from(this._byTag.keys()).sort();
  }

  /**
   * Get all unique types
   * @returns {string[]}
   */
  static getTypes() {
    return Array.from(this._byType.keys()).sort();
  }

  /**
   * Check if registry is initialized
   * @returns {boolean}
   */
  static isInitialized() {
    return this._initialized;
  }

  /**
   * Get the full compendium document for a force entry (for mutations/applications)
   * Internal method - use to fetch actual item documents from compendium
   * @private
   * @param {string} id - Force item ID
   * @returns {Promise<*>} Full item document or null
   */
  static async _getDocument(id) {
    if (!id) {
      return null;
    }

    const entry = this._byId.get(id);
    if (!entry) {
      return null;
    }

    // Prefer the origin pack recorded during registry normalization.  This is
    // required for lightsaber form powers, which are type="power" but live in
    // foundryvtt-swse.lightsaberformpowers rather than foundryvtt-swse.forcepowers.
    const fallbackPackMap = {
      'power': 'forcepowers',
      'regimen': 'forceregimens',
      'technique': 'forcetechniques',
      'secret': 'forcesecrets'
    };
    const systemId = game?.system?.id || 'foundryvtt-swse';
    const fallbackSuffix = fallbackPackMap[entry.type];
    const packCandidates = [
      entry.pack,
      fallbackSuffix ? `${systemId}.${fallbackSuffix}` : null
    ].filter(Boolean);

    let pack = null;
    let selectedPackKey = null;
    for (const packKey of packCandidates) {
      pack = game?.packs?.get(packKey);
      if (pack) {
        selectedPackKey = packKey;
        break;
      }
    }

    if (!pack) {
      return null;
    }

    try {
      return await pack.getDocument(entry.documentId ?? id);
    } catch (err) {
      SWSELogger.warn(`[ForceRegistry] Failed to fetch document ${id} from ${selectedPackKey}:`, err);
      return null;
    }
  }
}

SWSELogger.log('[ForceRegistry] Module loaded');
