/**
 * SWSE Archetype Registry
 *
 * Immutable, in-memory registry of archetype metadata.
 * Archetypes define character build directions, prerequisites, and prestige paths.
 *
 * This is a data-only layer — no scoring logic.
 * All archetype items are loaded on game ready and cached.
 *
 * Phase A & B: Registry and initialization
 * Phase 1.5: Used by SuggestionEngine for alignment scoring
 *
 * Phase 12A: also hosts the class-independent archetype SSOT (data/archetypes.json,
 * 297 records). Two lanes, deliberately kept apart during migration:
 *   - legacy lane  (get/getByClass/getAll/getStats.count): class-owned records from
 *     data/class-archetypes.json + world items, unchanged, still read by live
 *     Suggestion/Identity/Mentor consumers.
 *   - SSOT lane    (getArchetype/getAllArchetypes/getChildren/getByClassRoute/
 *     getExactRefs/resolveExactRefs/getCompatibilityView): class is a route into an
 *     archetype, never its identity. No scoring weights or biases live here.
 * The SSOT lane never feeds the legacy lane, so live scoring is unaffected.
 */

import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { FeatRegistry } from "/systems/foundryvtt-swse/scripts/registries/feat-registry.js";
import { TalentRegistry } from "/systems/foundryvtt-swse/scripts/registries/talent-registry.js";
import {
    ARCHETYPE_SSOT_PATH,
    collectExactRefs,
    validateArchetypeDataset
} from "/systems/foundryvtt-swse/scripts/engine/archetype/archetype-ssot-contract.js";

export class ArchetypeRegistry {
    // Immutable cache
    static #archetypes = new Map();
    static #initialized = false;

    // Phase 12A SSOT lane (class-independent). Independent of #archetypes.
    static #ssot = new Map();
    static #ssotMeta = null;
    static #ssotLoaded = false;

    // One load at a time; everyone who asks meanwhile waits for the same one.
    static #loading = null;
    static #lastError = null;
    static #failures = 0;
    static #retryAt = 0;
    static #warnedNotReady = false;
    static #RETRY_DELAY_MS = 30000;

    /**
     * Load whatever is not loaded yet. Called at system ready; safe to call again, and concurrent calls share one load.
     * Never throws: read the returned readiness (or getReadiness()).
     * @returns {Promise<{status:string, legacy:boolean, ssot:boolean, error:string|null}>}
     */
    static async initialize() {
        if (this.#initialized && this.#ssotLoaded) return this.getReadiness();
        this.#loading ??= this._load().finally(() => { this.#loading = null; });
        await this.#loading;
        return this.getReadiness();
    }

    /**
     * What a suggestion request awaits: the running load, or nothing when ready. After a failed load the next request retries, but
     * not more often than every 30 seconds, so a missing file does not cause a reload per request.
     * @returns {Promise<{status:string, legacy:boolean, ssot:boolean, error:string|null}>}
     */
    static async ensureReady() {
        if (!this.#loading && this.#failures > 0 && Date.now() < this.#retryAt) return this.getReadiness();
        return this.initialize();
    }

    /**
     * ready: both datasets loaded. degraded: only the scoring (legacy) dataset loaded. failed: a load ran and scoring data is missing.
     * uninitialized: no load has finished yet.
     */
    static getReadiness() {
        const status = this.#initialized ? (this.#ssotLoaded ? 'ready' : 'degraded') : (this.#failures > 0 ? 'failed' : 'uninitialized');
        return { status, legacy: this.#initialized, ssot: this.#ssotLoaded, error: this.#lastError };
    }

    /** @private */
    static async _load() {
        this.#lastError = null;
        if (!this.#initialized) {
            try {
                const loaded = await this._loadFromJSON();
                const archetypeItems = game.items?.filter?.(item => item.type === 'archetype') ?? [];
                for (const item of archetypeItems) {
                    const archetype = this._parseArchetypeItem(item);
                    if (archetype) loaded.set(item.id, archetype);
                }
                this.#archetypes = loaded;
                this.#initialized = true;
            } catch (err) {
                this.#lastError = `class-archetypes.json: ${err?.message ?? err}`;
                SWSELogger.error('[ArchetypeRegistry] Initialization failed; suggestions run without archetype evidence:', err);
            }
        }
        // Phase 12A: the class-independent lane loads on its own; its failure never breaks the legacy lane, or the reverse.
        if (!this.#ssotLoaded && !(await this._loadSSOT())) this.#lastError ??= `${ARCHETYPE_SSOT_PATH} not loaded`;

        if (this.#initialized && this.#ssotLoaded) {
            this.#failures = 0;
            SWSELogger.log(`[ArchetypeRegistry] Ready: ${this.#archetypes.size} class archetypes, ${this.#ssot.size} class-independent archetypes`);
        } else {
            this.#failures += 1;
            this.#retryAt = Date.now() + this.#RETRY_DELAY_MS;
        }
        this.#warnedNotReady = false;
    }

    /**
     * Validate all registered archetypes for referential integrity
     * Checks that bias keys are canonical and data is complete
     * Called after initialization to ensure data quality
     * @returns {Promise<Object>} Validation report {valid: boolean, errors: [], warnings: []}
     */
    static async validateArchetypeReferences() {
        const report = {
            valid: true,
            errors: [],
            warnings: []
        };

        if (!this.#initialized) {
            report.errors.push('Registry not initialized');
            report.valid = false;
            return report;
        }

        try {
            // Load canonical bias keys
            const response = await fetch('/systems/foundryvtt-swse/data/bias-keys-canonical.json');
            if (!response.ok) {
                report.warnings.push('Could not load canonical bias keys for validation');
                return report;
            }

            const canonical = await response.json();
            const canonicalMech = new Set(Object.keys(canonical.mechanicalBias || {}));
            const canonicalRole = new Set(Object.keys(canonical.roleBias || {}));
            const canonicalAttr = new Set(Object.keys(canonical.attributeBias || {}));

            // Validate each archetype
            for (const [key, archetype] of this.#archetypes) {
                // Check bias keys are canonical
                if (archetype.mechanicalBias) {
                    for (const biasKey of Object.keys(archetype.mechanicalBias)) {
                        if (!canonicalMech.has(biasKey)) {
                            report.warnings.push(
                                `Archetype "${archetype.name}" has non-canonical mechanicalBias key: "${biasKey}"`
                            );
                        }
                    }
                }

                if (archetype.roleBias) {
                    for (const biasKey of Object.keys(archetype.roleBias)) {
                        if (!canonicalRole.has(biasKey)) {
                            report.warnings.push(
                                `Archetype "${archetype.name}" has non-canonical roleBias key: "${biasKey}"`
                            );
                        }
                    }
                }

                if (archetype.attributeBias) {
                    for (const biasKey of Object.keys(archetype.attributeBias)) {
                        if (!canonicalAttr.has(biasKey)) {
                            report.warnings.push(
                                `Archetype "${archetype.name}" has non-canonical attributeBias key: "${biasKey}"`
                            );
                        }
                    }
                }

                // Check required fields
                if (!archetype.name) {
                    report.errors.push(`Archetype with key "${key}" missing name`);
                    report.valid = false;
                }

                if (!archetype.baseClassId) {
                    report.errors.push(`Archetype "${archetype.name || key}" missing baseClassId`);
                    report.valid = false;
                }
            }

            if (report.errors.length > 0) {
                SWSELogger.error('[ArchetypeRegistry] Validation failed with errors:', report.errors);
            }

            if (report.warnings.length > 0) {
                SWSELogger.warn('[ArchetypeRegistry] Validation warnings:', report.warnings);
            }

            if (report.errors.length === 0 && report.warnings.length === 0) {
                SWSELogger.log('[ArchetypeRegistry] Validation passed with no errors or warnings');
            }

        } catch (err) {
            report.warnings.push(`Validation error: ${err.message}`);
            SWSELogger.error('[ArchetypeRegistry] Validation error:', err);
        }

        return report;
    }

    /**
     * Load archetypes from class-archetypes.json. Throws when the file cannot be read or holds no archetypes.
     * @private
     * @returns {Promise<Map<string, Object>>}
     */
    static async _loadFromJSON() {
        const response = await fetch('/systems/foundryvtt-swse/data/class-archetypes.json');
        if (!response?.ok) throw new Error(`HTTP ${response?.status}`);
        const data = await response.json();
        const loaded = new Map();
        for (const [className, classData] of Object.entries(data.classes || {})) {
            for (const [archId, archData] of Object.entries(classData.archetypes || {})) {
                const archetype = this._parseJSONArchetype(className, archId, archData);
                // Use class-id format as key to avoid conflicts with world items
                if (archetype) loaded.set(`${className}-${archId}`, archetype);
            }
        }
        if (!loaded.size) throw new Error('no archetypes in the file');
        return loaded;
    }

    /**
     * Parse archetype from class-archetypes.json format
     * @private
     * @param {string} className - Class ID (e.g., 'jedi')
     * @param {string} archetypeId - Archetype ID (e.g., 'guardian_defender')
     * @param {Object} archData - Archetype data from JSON
     * @returns {Object|null} Parsed archetype or null if invalid
     */
    static _parseJSONArchetype(className, archetypeId, archData) {
        try {
            if (!archData.name) {
                SWSELogger.warn(`[ArchetypeRegistry] Archetype "${archetypeId}" missing name`);
                return null;
            }

            // Extract roles from roleBias (keys with value > 1.0 indicate primary roles)
            const roleBias = archData.roleBias || {};
            const roles = Object.entries(roleBias)
                .filter(([_, value]) => value > 1.0)
                .map(([role, _]) => role);

            // Extract attribute priority from attributeBias (sorted by weight, descending)
            const attributeBias = archData.attributeBias || {};
            const attributePriority = Object.entries(attributeBias)
                .sort(([_, a], [__, b]) => b - a)
                .map(([attr, _]) => attr);

            // Read canonical ID arrays, with fallback to legacy keyword format
            const talents = archData.talents ?? archData.talentKeywords ?? [];
            const feats = archData.feats ?? archData.featKeywords ?? [];

            return {
                id: `${className}-${archetypeId}`,
                name: archData.name,
                baseClassId: className,
                roles: roles.length > 0 ? roles : ['generalist'],
                prestigeTargets: [], // Not defined in JSON, can be added later
                attributePriority: attributePriority.length > 0 ? attributePriority : [],
                recommended: {
                    feats: feats,
                    talents: talents,
                    skills: []
                },
                weights: {
                    feat: 1,
                    talent: 1,
                    prestige: 1,
                    skill: 1
                },
                mechanicalBias: archData.mechanicalBias || {},
                roleBias: roleBias,
                attributeBias: attributeBias,
                tagBias: archData.tagBias || {},
                notes: archData.notes || '',
                status: archData.status || 'active'
            };
        } catch (err) {
            SWSELogger.error(`[ArchetypeRegistry] Error parsing JSON archetype "${archetypeId}":`, err);
            return null;
        }
    }

    /**
     * Get an archetype by ID
     * @param {string} archetypeId - Archetype item ID
     * @returns {Object|null} Archetype data or null if not found
     */
    static get(archetypeId) {
        if (!archetypeId) return null;
        if (!this.#initialized) {
            if (!this.#warnedNotReady) {
                this.#warnedNotReady = true;
                SWSELogger.warn(`[ArchetypeRegistry] Looked up "${archetypeId}" before the archetypes were loaded (${this.getReadiness().status})`);
            }
            return null;
        }

        return this.#archetypes.get(archetypeId) || null;
    }

    /**
     * Get all archetypes for a given base class
     * @param {string} baseClassId - Class ID (e.g., 'jedi', 'soldier')
     * @returns {Array} Array of archetype objects
     */
    static getByClass(baseClassId) {
        if (!this.#initialized) {
            return [];
        }

        const result = [];
        for (const archetype of this.#archetypes.values()) {
            if (archetype.baseClassId === baseClassId) {
                result.push(archetype);
            }
        }

        return result;
    }

    /**
     * Get all registered archetypes
     * @returns {Array} Array of all archetype objects
     */
    static getAll() {
        if (!this.#initialized) {
            return [];
        }

        return Array.from(this.#archetypes.values());
    }

    /**
     * Check if registry is initialized
     * @returns {boolean}
     */
    static isInitialized() {
        return this.#initialized;
    }

    /**
     * Get registry statistics
     * @returns {Object} {initialized, count, classes}
     */
    static getStats() {
        const classes = new Set();
        for (const archetype of this.#archetypes.values()) {
            classes.add(archetype.baseClassId);
        }

        return {
            initialized: this.#initialized,
            count: this.#archetypes.size,
            classes: Array.from(classes),
            ssot: { loaded: this.#ssotLoaded, count: this.#ssot.size }
        };
    }

    // ═══════════════════════════════════════════════════════════════
    // Phase 12A — class-independent archetype SSOT lane
    // ═══════════════════════════════════════════════════════════════

    /**
     * Load and validate data/archetypes.json. Fail-closed: an invalid or
     * unreachable dataset leaves the SSOT lane empty and logs an error; the
     * legacy lane is unaffected.
     * @private
     * @returns {Promise<boolean>} true if the SSOT lane is loaded
     */
    static async _loadSSOT() {
        this.#ssot = new Map();
        this.#ssotMeta = null;
        this.#ssotLoaded = false;
        try {
            const response = await fetch(`/systems/foundryvtt-swse/${ARCHETYPE_SSOT_PATH}`);
            if (!response?.ok) {
                SWSELogger.error(`[ArchetypeRegistry] ${ARCHETYPE_SSOT_PATH} unavailable (HTTP ${response?.status})`);
                return false;
            }
            const dataset = await response.json();
            // Structural/semantic invariants only; exact-ref resolution is a tooling gate.
            const report = validateArchetypeDataset(dataset);
            if (!report.valid) {
                SWSELogger.error(
                    `[ArchetypeRegistry] ${ARCHETYPE_SSOT_PATH} failed validation (${report.errors.length}); SSOT lane disabled`,
                    report.errors.slice(0, 10)
                );
                return false;
            }
            for (const [id, record] of Object.entries(dataset.archetypes)) {
                this.#ssot.set(id, this._deepFreeze(record));
            }
            this.#ssotMeta = this._deepFreeze({
                schemaVersion: dataset._meta.schemaVersion,
                name: dataset._meta.name,
                runtimePhase: dataset._meta.runtimePhase,
                recordCount: this.#ssot.size
            });
            this.#ssotLoaded = true;
            SWSELogger.log(`[ArchetypeRegistry] Loaded ${this.#ssot.size} class-independent archetypes (SSOT)`);
            return true;
        } catch (err) {
            this.#ssot = new Map();
            this.#ssotLoaded = false;
            SWSELogger.error(`[ArchetypeRegistry] Failed to load ${ARCHETYPE_SSOT_PATH}:`, err);
            return false;
        }
    }

    /** @private */
    static _deepFreeze(value) {
        if (value && typeof value === 'object' && !Object.isFrozen(value)) {
            Object.freeze(value);
            for (const v of Object.values(value)) this._deepFreeze(v);
        }
        return value;
    }

    /** @returns {boolean} whether the class-independent SSOT lane is loaded */
    static isSSOTLoaded() {
        return this.#ssotLoaded;
    }

    /** @returns {Object|null} frozen SSOT descriptor {schemaVersion,name,runtimePhase,recordCount} */
    static getSSOTMeta() {
        return this.#ssotMeta;
    }

    /**
     * Class-independent lookup by stable archetype id (e.g. 'jedi_shadow').
     * @param {string} id
     * @returns {Object|null} frozen SSOT record
     */
    static getArchetype(id) {
        return this.#ssot.get(id) || null;
    }

    /** @returns {Object[]} all SSOT records in dataset order (deterministic) */
    static getAllArchetypes() {
        return Array.from(this.#ssot.values());
    }

    /** @returns {Object[]} SSOT parent (organizational) records */
    static getParents() {
        return this.getAllArchetypes().filter((r) => r.kind === 'parent');
    }

    /** @returns {Object[]} SSOT specialization records */
    static getSpecializations() {
        return this.getAllArchetypes().filter((r) => r.kind === 'specialization');
    }

    /**
     * Organizational parent of a specialization. Parentage never implies
     * mechanical inheritance.
     * @returns {Object|null}
     */
    static getParent(id) {
        const record = this.#ssot.get(id);
        return record?.parentId ? this.#ssot.get(record.parentId) || null : null;
    }

    /** @returns {Object[]} specializations whose organizational parent is `parentId` */
    static getChildren(parentId) {
        return this.getAllArchetypes().filter((r) => r.parentId === parentId);
    }

    /**
     * Archetypes reachable through a class route. Class is a route, not identity.
     * @param {string} classId - exact class ref (e.g. 'jedi', 'jedi_knight')
     * @param {'foundation'|'prestige'|'apex'|null} [tier] - restrict to one route tier; null = any
     * @returns {Object[]}
     */
    static getByClassRoute(classId, tier = null) {
        if (!classId) return [];
        const tiers = tier ? [tier] : ['foundation', 'prestige', 'apex'];
        return this.getAllArchetypes().filter((r) =>
            tiers.some((t) => (r.mechanics?.classes?.[t] || []).includes(classId))
        );
    }

    /**
     * Every exact canonical reference of an archetype, by domain.
     * @returns {Object|null} { foundationClasses, prestigeAndApexClasses, skills, talentTrees, talents, feats, species, backgrounds, forcePowers }
     */
    static getExactRefs(id) {
        const record = this.#ssot.get(id);
        return record ? collectExactRefs(record) : null;
    }

    /**
     * Resolve an archetype's exact references through existing canonical
     * registries. Exact matching only; no fuzzy resolution. A domain with no
     * adapter is reported `checked: false` (never silently "resolved").
     *
     * Default adapters cover Force powers, species, classes, feats (exact
     * normalized-name identity) and backgrounds. Skills, talent trees and
     * talents are verified offline against the canonical Phase 3 manifests
     * (tools/build-archetype-phase-12a-runtime-ssot.mjs) because the live
     * registries do not carry canonical identity keys.
     *
     * @param {string} id - archetype id
     * @param {Object} [adapters] - { [domain]: (ref) => boolean|Promise<boolean> } overrides
     * @returns {Promise<Object|null>} { [domain]: { checked, resolved: [], unresolved: [] } }
     */
    static async resolveExactRefs(id, adapters = null) {
        const refs = this.getExactRefs(id);
        if (!refs) return null;
        adapters ??= await this._defaultExactRefAdapters();
        const out = {};
        for (const [domain, list] of Object.entries(refs)) {
            const adapter = adapters[domain];
            if (typeof adapter !== 'function') {
                out[domain] = { checked: false, resolved: [], unresolved: [] };
                continue;
            }
            const resolved = [];
            const unresolved = [];
            for (const ref of list) {
                let ok = false;
                try { ok = !!(await adapter(ref)); } catch { ok = false; }
                (ok ? resolved : unresolved).push(ref);
            }
            out[domain] = { checked: true, resolved, unresolved };
        }
        return out;
    }

    /**
     * @private Default exact-ref adapters built on existing registries. Loaded
     * lazily so the SSOT lane adds no import-time coupling to the engine layer.
     */
    static async _defaultExactRefAdapters() {
        const base = '/systems/foundryvtt-swse/scripts';
        const [{ ForceRegistry }, { SpeciesRegistry }, { ClassesRegistry }, { BackgroundRegistry }] = await Promise.all([
            import(`${base}/engine/registries/force-registry.js`),
            import(`${base}/engine/registries/species-registry.js`),
            import(`${base}/engine/registries/classes-registry.js`),
            import(`${base}/registries/background-registry.js`)
        ]);
        const slug = (s) => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
        const hasClass = (ref) => !!ClassesRegistry.getById?.(String(ref).replace(/_/g, '-')) || !!ClassesRegistry.getById?.(ref);
        let feats = null;
        return {
            forcePowers: (ref) => ForceRegistry.hasId?.(ref) === true,
            species: (ref) => SpeciesRegistry.getById?.(ref)?.id === ref,
            foundationClasses: hasClass,
            prestigeAndApexClasses: hasClass,
            feats: (ref) => (feats ??= new Set((FeatRegistry.getAll?.() || []).map((f) => slug(f.name)))).has(ref),
            backgrounds: async (ref) => !!(await BackgroundRegistry.getById?.(ref))
        };
    }

    /**
     * Read-only legacy-shaped view of an SSOT record for callers mid-migration.
     * Carries only typed/exact data (class routes, ability order, exact skills).
     * Bias maps are intentionally EMPTY: no numeric bias is fabricated for SSOT
     * records, and nothing here is a second semantic authority.
     * @returns {Object|null}
     */
    static getCompatibilityView(id) {
        const r = this.#ssot.get(id);
        if (!r) return null;
        const m = r.mechanics;
        return {
            id: r.id,
            name: r.name,
            baseClassId: null,
            routeClassIds: [...m.classes.foundation],
            roles: [],
            prestigeTargets: [...m.classes.prestige, ...m.classes.apex],
            attributePriority: [...m.abilities.primary, ...m.abilities.secondary, ...m.abilities.tertiary],
            recommended: { feats: [], talents: [], skills: [...m.skills.signature, ...m.skills.supporting] },
            weights: { feat: 1, talent: 1, prestige: 1, skill: 1 },
            mechanicalBias: {},
            roleBias: {},
            attributeBias: {},
            tagBias: {},
            notes: '',
            status: r.status || 'active',
            ssot: true
        };
    }

    /**
     * Parse archetype item into registry format
     * Validates schema and extracts data
     * @private
     * @param {Object} item - Archetype item document
     * @returns {Object|null} Parsed archetype or null if invalid
     */
    static _parseArchetypeItem(item) {
        try {
            const system = item.system || {};

            // Required fields
            if (!system.baseClassId) {
                SWSELogger.warn(`[ArchetypeRegistry] Archetype "${item.name}" missing baseClassId`);
                return null;
            }

            // Parse recommended items (ensure arrays)
            const recommended = system.recommended || {};
            const feats = Array.isArray(recommended.feats) ? recommended.feats : [];
            const talents = Array.isArray(recommended.talents) ? recommended.talents : [];
            const skills = Array.isArray(recommended.skills) ? recommended.skills : [];

            // Parse prestige targets (ensure array)
            const prestigeTargets = Array.isArray(system.prestigeTargets)
                ? system.prestigeTargets
                : (system.prestigeTargets ? [system.prestigeTargets] : []);

            // Parse attribute priority (ensure array)
            const attributePriority = Array.isArray(system.attributePriority)
                ? system.attributePriority
                : (system.attributePriority ? [system.attributePriority] : []);

            // Parse roles (ensure array)
            const roles = Array.isArray(system.roles)
                ? system.roles
                : (system.roles ? [system.roles] : []);

            // Parse weights (defaults to 1 if missing)
            const weights = system.weights || {};
            const parsedWeights = {
                feat: weights.feat || 1,
                talent: weights.talent || 1,
                prestige: weights.prestige || 1,
                skill: weights.skill || 1
            };

            return {
                id: item.id,
                name: item.name,
                baseClassId: system.baseClassId,
                roles,
                prestigeTargets,
                attributePriority,
                recommended: {
                    feats,
                    talents,
                    skills
                },
                weights: parsedWeights
            };
        } catch (err) {
            SWSELogger.error(`[ArchetypeRegistry] Error parsing archetype "${item.name}":`, err);
            return null;
        }
    }

    /**
     * Check if an item ID is in archetype's recommended feats
     * @param {string} itemId - Item ID
     * @param {Object} archetype - Archetype object
     * @returns {boolean}
     */
    static isRecommendedFeat(itemId, archetype) {
        return archetype?.recommended?.feats?.includes(itemId) || false;
    }

    /**
     * Check if an item ID is in archetype's recommended talents
     * @param {string} itemId - Item ID
     * @param {Object} archetype - Archetype object
     * @returns {boolean}
     */
    static isRecommendedTalent(itemId, archetype) {
        return archetype?.recommended?.talents?.includes(itemId) || false;
    }

    /**
     * Check if a skill is in archetype's recommended skills
     * @param {string} skillKey - Skill key (e.g., 'useTheForce')
     * @param {Object} archetype - Archetype object
     * @returns {boolean}
     */
    static isRecommendedSkill(skillKey, archetype) {
        return archetype?.recommended?.skills?.includes(skillKey) || false;
    }

    /**
     * Check if archetype targets a prestige class
     * @param {string} prestigeClassId - Prestige class ID
     * @param {Object} archetype - Archetype object
     * @returns {boolean}
     */
    static targetsPrestige(prestigeClassId, archetype) {
        return archetype?.prestigeTargets?.includes(prestigeClassId) || false;
    }

    /**
     * Get weight multiplier for item type in archetype
     * @param {string} itemType - 'feat', 'talent', 'skill', 'prestige'
     * @param {Object} archetype - Archetype object
     * @returns {number} Weight (1.0 default)
     */
    static getWeight(itemType, archetype) {
        if (!archetype?.weights) return 1.0;
        return archetype.weights[itemType] || 1.0;
    }

    /**
     * Get prestige signals for a prestige class
     * Looks up which archetypes target this prestige and returns their recommended items
     * This replaces hardcoded PRESTIGE_SIGNALS lookups
     *
     * @param {string} prestigeId - Prestige class item ID (or name as fallback)
     * @returns {Object|null} Signals object {feats, skills, talents, talentTrees, abilities, weight} or null if not found
     */
    static getPrestigeSignals(prestigeId) {
        if (!this.#initialized || !prestigeId) {
            return null;
        }

        // Search through all archetypes for those targeting this prestige
        for (const archetype of this.#archetypes.values()) {
            if (archetype.prestigeTargets && archetype.prestigeTargets.includes(prestigeId)) {
                // Return signals in standard format (compatible with PRESTIGE_SIGNALS schema)
                return {
                    feats: archetype.recommended?.feats || [],
                    skills: archetype.recommended?.skills || [],
                    talents: archetype.recommended?.talents || [],
                    talentTrees: [], // Note: archetype registry doesn't store talent trees separately
                    abilities: archetype.attributePriority || [],
                    weight: {
                        feats: archetype.weights?.feat || 1,
                        skills: archetype.weights?.skill || 1,
                        talents: archetype.weights?.talent || 1,
                        abilities: 1 // Default weight for abilities
                    }
                };
            }
        }

        return null;
    }

    /**
     * Resolve feat keywords to item IDs by searching compendiums
     * Matches feat names against keyword list with fuzzy matching
     * @param {Array<string>} keywords - Feat keywords (e.g., ['Weapon Focus (Lightsabers)'])
     * @returns {Promise<Array<string>>} Array of feat item IDs
     */
    static async resolveFeatKeywords(items) {
        try {
            if (!Array.isArray(items) || items.length === 0) {
                return [];
            }

            const results = [];
            const seenIds = new Set();
            const index = (FeatRegistry.getAll?.() || []).map((entry) => ({ _id: entry.id, name: entry.name }));

            for (const item of items) {
                // Skip falsy entries
                if (!item) continue;

                // If it's already a Foundry ID (16-char alphanumeric), use as-is
                const isId = typeof item === 'string' && /^[A-Za-z0-9]{16}$/.test(item);

                if (isId) {
                    if (!seenIds.has(item)) {
                        results.push(item);
                        seenIds.add(item);
                    }
                    continue;
                }

                // Otherwise treat as keyword and fuzzy-match
                if (typeof item === 'string' && item.trim().length > 0 && index.length > 0) {
                    const match = this._findBestMatch(item, index);
                    if (match && !seenIds.has(match._id)) {
                        results.push(match._id);
                        seenIds.add(match._id);
                        SWSELogger.debug(
                            `[ArchetypeRegistry] Resolved feat keyword "${item}" to "${match.name}"`
                        );
                    } else if (!match) {
                        SWSELogger.debug(`[ArchetypeRegistry] Feat keyword not resolved: "${item}"`);
                    }
                }
            }

            return results;
        } catch (err) {
            SWSELogger.error('[ArchetypeRegistry] Error resolving feat keywords:', err);
            return [];
        }
    }

    /**
     * Resolve talent keywords to item IDs by searching compendiums
     * Matches talent names against keyword list with fuzzy matching
     * @param {Array<string>} keywords - Talent keywords (e.g., ['Block', 'Deflect'])
     * @returns {Promise<Array<string>>} Array of talent item IDs
     */
    static async resolveTalentKeywords(items) {
        try {
            if (!Array.isArray(items) || items.length === 0) {
                return [];
            }

            const results = [];
            const seenIds = new Set();
            const index = (TalentRegistry.getAll?.() || []).map((entry) => ({ _id: entry.id, name: entry.name }));

            for (const item of items) {
                // Skip falsy entries
                if (!item) continue;

                // If it's already a Foundry ID (16-char alphanumeric), use as-is
                const isId = typeof item === 'string' && /^[A-Za-z0-9]{16}$/.test(item);

                if (isId) {
                    if (!seenIds.has(item)) {
                        results.push(item);
                        seenIds.add(item);
                    }
                    continue;
                }

                // Otherwise treat as keyword and fuzzy-match
                if (typeof item === 'string' && item.trim().length > 0 && index.length > 0) {
                    const match = this._findBestMatch(item, index);
                    if (match && !seenIds.has(match._id)) {
                        results.push(match._id);
                        seenIds.add(match._id);
                        SWSELogger.debug(
                            `[ArchetypeRegistry] Resolved talent keyword "${item}" to "${match.name}"`
                        );
                    } else if (!match) {
                        SWSELogger.debug(`[ArchetypeRegistry] Talent keyword not resolved: "${item}"`);
                    }
                }
            }

            return results;
        } catch (err) {
            SWSELogger.error('[ArchetypeRegistry] Error resolving talent keywords:', err);
            return [];
        }
    }

    /**
     * Get resolved recommendations (item IDs) for an archetype
     * Converts talentKeywords and featKeywords to actual item IDs
     * @param {string} archetypeId - Archetype ID
     * @returns {Promise<Object|null>} { feats: [ids], talents: [ids], skills: [] } or null
     */
    static async getResolvedRecommendations(archetypeId) {
        try {
            const archetype = this.get(archetypeId);
            if (!archetype) {
                return null;
            }

            const [resolvedFeats, resolvedTalents] = await Promise.all([
                this.resolveFeatKeywords(archetype.recommended?.feats || []),
                this.resolveTalentKeywords(archetype.recommended?.talents || [])
            ]);

            return {
                feats: resolvedFeats,
                talents: resolvedTalents,
                skills: archetype.recommended?.skills || []
            };
        } catch (err) {
            SWSELogger.error('[ArchetypeRegistry] Error getting resolved recommendations:', err);
            return null;
        }
    }

    /**
     * Get all archetypes for a class with resolved recommendations
     * @param {string} baseClassId - Class ID (e.g., 'jedi')
     * @returns {Promise<Array>} Archetypes with resolved recommendations
     */
    static async getByClassResolved(baseClassId) {
        try {
            const archetypes = this.getByClass(baseClassId);
            const results = [];

            for (const archetype of archetypes) {
                const resolved = await this.getResolvedRecommendations(archetype.id);
                if (resolved) {
                    results.push({
                        ...archetype,
                        recommendedIds: resolved
                    });
                }
            }

            return results;
        } catch (err) {
            SWSELogger.error('[ArchetypeRegistry] Error getting class archetypes resolved:', err);
            return [];
        }
    }

    /**
     * Find best matching item for a keyword using fuzzy matching
     * Strategy:
     * 1. Exact match (normalized)
     * 2. Substring match (keyword contains item name or vice versa)
     * 3. Levenshtein distance (most similar)
     * @private
     * @param {string} keyword - The keyword to find
     * @param {Array} indexItems - Compendium index items
     * @returns {Object|null} Best matching item or null
     */
    static _findBestMatch(keyword, indexItems) {
        const normalized = this._normalizeKeyword(keyword);

        // Strategy 1: Exact match
        const exactMatch = indexItems.find(item =>
            this._normalizeKeyword(item.name) === normalized
        );
        if (exactMatch) return exactMatch;

        // Strategy 2: Substring match (either direction)
        const substringMatches = indexItems.filter(item => {
            const itemNorm = this._normalizeKeyword(item.name);
            return itemNorm.includes(normalized) || normalized.includes(itemNorm);
        });

        if (substringMatches.length > 0) {
            // Return the shortest matching name (most specific)
            return substringMatches.reduce((best, current) =>
                current.name.length < best.name.length ? current : best
            );
        }

        // Strategy 3: Levenshtein distance (fuzzy match)
        let bestMatch = null;
        let bestDistance = Infinity;
        const threshold = 0.6; // 60% similarity

        for (const item of indexItems) {
            const distance = this._levenshteinDistance(normalized, this._normalizeKeyword(item.name));
            const maxLen = Math.max(normalized.length, item.name.length);
            const similarity = 1 - (distance / maxLen);

            if (similarity >= threshold && distance < bestDistance) {
                bestDistance = distance;
                bestMatch = item;
            }
        }

        return bestMatch;
    }

    /**
     * Calculate Levenshtein distance between two strings
     * Used for fuzzy matching
     * @private
     * @param {string} a - First string
     * @param {string} b - Second string
     * @returns {number} Edit distance
     */
    static _levenshteinDistance(a, b) {
        if (a.length === 0) return b.length;
        if (b.length === 0) return a.length;

        const matrix = Array(b.length + 1)
            .fill(null)
            .map(() => Array(a.length + 1).fill(0));

        for (let i = 0; i <= a.length; i++) matrix[0][i] = i;
        for (let j = 0; j <= b.length; j++) matrix[j][0] = j;

        for (let j = 1; j <= b.length; j++) {
            for (let i = 1; i <= a.length; i++) {
                const indicator = a[i - 1] === b[j - 1] ? 0 : 1;
                matrix[j][i] = Math.min(
                    matrix[j][i - 1] + 1,      // deletion
                    matrix[j - 1][i] + 1,      // insertion
                    matrix[j - 1][i - 1] + indicator // substitution
                );
            }
        }

        return matrix[b.length][a.length];
    }

    /**
     * Normalize keyword for comparison (case-insensitive, trim)
     * @private
     * @param {string} keyword
     * @returns {string} Normalized keyword
     */
    static _normalizeKeyword(keyword) {
        return (keyword || '').toLowerCase().trim();
    }
}
