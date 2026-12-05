/**
 * TalentRegistry
 *
 * Canonical enumeration authority for all talents in the system.
 *
 * Responsibilities:
 * - Load talents from compendium at startup
 * - Normalize talent data into stable schema
 * - Index by id, name, category, tags
 * - Provide clean read-only API
 *
 * Does NOT:
 * - Evaluate prerequisites (AbilityEngine responsibility)
 * - Check legality (AbilityEngine responsibility)
 * - Apply mutations (ActorEngine responsibility)
 * - Filter based on actor state
 *
 * V2 Governance:
 * - Pure enumeration, no rule logic
 * - Registry-only mode safe (no compendium fallback needed)
 * - Acts as SSOT for talent inventory
 * - Compatible with SuggestionEngine, AbilityEngine, UI layers
 */

import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { getCanonicalBenefitText, getCanonicalDescriptionText, getCanonicalPrerequisiteText } from "/systems/foundryvtt-swse/scripts/data/authority/prerequisite-text-helpers.js";

/**
 * Internal normalized talent entry
 * @typedef {Object} TalentRegistryEntry
 * @property {string} id - Stable identifier (usually _id from compendium)
 * @property {string} uuid - Compendium UUID
 * @property {string} name - Human-readable name
 * @property {string} type - Always "talent"
 * @property {string|null} category - Talent category (talent tree, dark side, light side, etc.)
 * @property {string[]} tags - Normalized tags array
 * @property {Object} prerequisites - Prerequisite metadata (NOT evaluated)
 * @property {*} prerequisites.raw - Raw prerequisite data from compendium
 * @property {string} [description] - Short description
 * @property {string} [talentTree] - Associated talent tree (if applicable)
 * @property {string} [source] - Content source (book, UA, etc.)
 * @property {string} pack - Compendium pack origin
 */

export class TalentRegistry {
    // Static state - all methods are class methods
    static _initialized = false;
    static _entries = [];                    // Flat array of all entries
    static _byId = new Map();               // id -> entry
    static _byName = new Map();             // lowercase name -> entry
    static _byCategory = new Map();         // category -> entry[]
    static _byTag = new Map();              // tag -> entry[]
    static _byTree = new Map();             // normalized tree identity -> entry[]

    /**
     * Initialize TalentRegistry from compendium
     * Call once during system ready hook
     */
    static async initialize() {
        if (this._initialized) {
            SWSELogger.log('[TalentRegistry] Already initialized, skipping');
            return;
        }

        try {
            const startTime = performance.now();
            await this._loadFromCompendium();
            const duration = (performance.now() - startTime).toFixed(2);

            this._initialized = true;
            SWSELogger.log(
                `[TalentRegistry] Initialized: ${this._entries.length} talents loaded (${duration}ms)`
            );
        } catch (err) {
            SWSELogger.error('[TalentRegistry] Initialization failed:', err);
            this._initialized = false;
            throw err;
        }
    }

    /**
     * Load all talents from compendium and normalize
     * @private
     */
    static async _loadFromCompendium() {
        const systemId = game?.system?.id || 'foundryvtt-swse';
        const packKey = `${systemId}.talents`;

        const pack = game?.packs?.get(packKey);
        if (!pack) {
            SWSELogger.warn(
                `[TalentRegistry] Compendium pack "${packKey}" not found. Registry will be empty.`
            );
            return;
        }

        try {
            const docs = await pack.getDocuments();

            for (const doc of docs) {
                if (!doc || !doc.name) {
                    continue;
                }

                const entry = this._decorateEntry(this._normalizeEntry(doc));
                this._entries.push(entry);

                // Index by id
                this._byId.set(entry.id, entry);

                // Index by name (lowercase for case-insensitive lookup)
                this._byName.set(entry.name.toLowerCase(), entry);

                // Index by category
                if (entry.category) {
                    if (!this._byCategory.has(entry.category)) {
                        this._byCategory.set(entry.category, []);
                    }
                    this._byCategory.get(entry.category).push(entry);
                }

                // Index by talent-side tree membership. This is the canonical
                // direction for talent membership: talents declare their tree;
                // talent-tree documents/registries are only fallback hints.
                for (const treeKey of entry.treeKeys || []) {
                    if (!this._byTree.has(treeKey)) {
                        this._byTree.set(treeKey, []);
                    }
                    this._byTree.get(treeKey).push(entry);
                }

                // Index by tags
                for (const tag of entry.tags) {
                    if (!this._byTag.has(tag)) {
                        this._byTag.set(tag, []);
                    }
                    this._byTag.get(tag).push(entry);
                }
            }
        } catch (err) {
            SWSELogger.error(`[TalentRegistry] Failed to load from pack "${packKey}":`, err);
            throw err;
        }
    }

    /**
     * Normalize a compendium talent document into registry entry
     * @private
     * @param {*} doc - Compendium document
     * @returns {TalentRegistryEntry}
     */
    static _normalizeTreeKey(value) {
        return String(value ?? '')
            .toLowerCase()
            .trim()
            .replace(/&/g, ' and ')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '');
    }

    /**
     * PKG-E1: named extension point replacing runtime wrapping of _normalizeEntry. A decorator receives each normalized entry (and every entry already built when it
     * registers) and returns it, possibly annotated. Registration is idempotent per function.
     */
    static _entryDecorators = [];

    static registerEntryDecorator(decorator) {
        if (typeof decorator !== 'function' || this._entryDecorators.includes(decorator)) return;
        this._entryDecorators.push(decorator);
        for (const entry of this._entries || []) decorator(entry);
    }

    static _decorateEntry(entry) {
        let result = entry;
        for (const decorator of this._entryDecorators) result = decorator(result) ?? result;
        return result;
    }

    static _normalizeEntry(doc) {
        const system = doc.system || {};
        const canonicalPrerequisite = getCanonicalPrerequisiteText('talent', doc.name);
        const canonicalDescription = getCanonicalDescriptionText('talent', doc.name);
        const canonicalBenefit = getCanonicalBenefitText('talent', doc.name);

        const treeId = system.treeId || system.talentTreeId || system.talent_tree_id || null;
        const treeName = system.talent_tree || system.talentTree || system.tree || null;
        const treeKeys = [...new Set([treeId, treeName]
            .map(value => this._normalizeTreeKey(value))
            .filter(Boolean))];

        // Extract and normalize category. Legacy data often stores class name in
        // system.category, so do not treat category as tree membership.
        let category = system.talentCategory || system.category || null;
        if (category) {
            category = String(category).toLowerCase().trim() || null;
        }

        // Extract and normalize tags (ensure always array)
        let tags = system.tags || [];
        if (!Array.isArray(tags)) {
            tags = [];
        }
        tags = tags.map(t => String(t).toLowerCase().trim()).filter(t => t);

        // Normalize prerequisite block
        const prerequisites = {
            raw: canonicalPrerequisite || system.prerequisites || system.prerequisite || null
        };

        // Create normalized entry
        return {
            id: doc._id,
            uuid: doc.uuid || null,
            name: doc.name,
            type: 'talent',
            category: category,
            tags: tags,
            prerequisites: prerequisites,
            description: canonicalDescription || system.description?.value || system.description || canonicalBenefit || '',
            treeId: treeId || null,
            treeName: treeName || null,
            treeKeys,
            talentTree: treeId || treeName || null,
            source: system.source || null,
            pack: doc.pack || 'unknown',
            system
        };
    }

    /**
     * Get all talent entries
     * @returns {TalentRegistryEntry[]}
     */
    static getAll() {
        return [...this._entries];
    }

    /**
     * Get talent entry by ID
     * HARDENED: Fail-closed if registry not initialized
     * @param {string} id - Talent ID (usually compendium _id)
     * @returns {TalentRegistryEntry|null}
     */
    static getById(id) {
        if (!id) {
            return null;
        }
        if (!this._initialized) {
            SWSELogger.warn('[TalentRegistry] getById called before initialization. Registry will be empty.');
            return null;
        }
        return this._byId.get(id) || null;
    }

    /**
     * Get talent entry by name (case-insensitive)
     * HARDENED: Fail-closed if registry not initialized
     * @param {string} name - Talent name
     * @returns {TalentRegistryEntry|null}
     */
    static getByName(name) {
        if (!name) {
            return null;
        }
        if (!this._initialized) {
            SWSELogger.warn('[TalentRegistry] getByName called before initialization. Registry will be empty.');
            return null;
        }
        return this._byName.get(String(name).toLowerCase()) || null;
    }

    /**
     * Get all talents in a category
     * @param {string} category - Category (e.g., talent tree name, "dark side", "light side")
     * @returns {TalentRegistryEntry[]}
     */
    static getByCategory(category) {
        if (!category) {
            return [];
        }
        const normalized = String(category).toLowerCase().trim();
        return [...(this._byCategory.get(normalized) || [])];
    }

    /**
     * Get all talents with a specific tag
     * @param {string} tag - Tag name
     * @returns {TalentRegistryEntry[]}
     */
    static getByTag(tag) {
        if (!tag) {
            return [];
        }
        const normalized = String(tag).toLowerCase().trim();
        return [...(this._byTag.get(normalized) || [])];
    }

    /**
     * Get all talents that declare membership in a given talent tree.
     * This is talent-side membership and should be preferred over tree-side
     * talent-name lists.
     * @param {string} treeRef - Tree id, stable key, or display name
     * @returns {TalentRegistryEntry[]}
     */
    static getByTree(treeRef) {
        const normalized = this._normalizeTreeKey(treeRef);
        if (!normalized) {
            return [];
        }
        return [...(this._byTree.get(normalized) || [])];
    }

    /**
     * Search talents by custom predicate
     * @param {Function} predicate - Test function (entry) => boolean
     * @returns {TalentRegistryEntry[]}
     */
    static search(predicate) {
        if (typeof predicate !== 'function') {
            return [];
        }
        return this._entries.filter(predicate);
    }

    /**
     * Check if a talent exists by ID
     * @param {string} id - Talent ID
     * @returns {boolean}
     */
    static hasId(id) {
        return this._byId.has(id);
    }

    /**
     * Check if a talent exists by name
     * @param {string} name - Talent name
     * @returns {boolean}
     */
    static hasName(name) {
        if (!name) {
            return false;
        }
        return this._byName.has(String(name).toLowerCase());
    }

    /**
     * Get count of registered talents
     * @returns {number}
     */
    static count() {
        return this._entries.length;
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


    static async _getDocument(id) {
        if (!id) return null;
        const systemId = game?.system?.id || 'foundryvtt-swse';
        const packKey = `${systemId}.talents`;
        const pack = game?.packs?.get(packKey);
        if (!pack) return null;
        try {
            return await pack.getDocument(id);
        } catch (err) {
            SWSELogger.warn(`[TalentRegistry] Failed to fetch document ${id} from ${packKey}:`, err);
            return null;
        }
    }

    static resolveEntry(ref) {
        if (!ref) return null;
        if (typeof ref === 'string') {
            return this.getById(ref) || this.getByName(ref);
        }
        return this.getById(ref.id || ref._id || ref.internalId) || this.getByName(ref.name || ref.label);
    }

    static async getDocumentById(id) {
        return this._getDocument(id);
    }

    static async getDocumentByName(name) {
        const entry = this.getByName(name);
        return entry ? this._getDocument(entry.id) : null;
    }

    /**
     * Check if registry is initialized
     * @returns {boolean}
     */
    static isInitialized() {
        return this._initialized;
    }
}
