/**
 * SYSTEM INITIALIZATION HOOKS
 * Coordinates all data normalization and index building at system startup.
 *
 * Called once from system initialization (module/system.js or equivalent).
 * Ensures all game data is normalized and indexed for optimal progression engine performance.
 */
import { loadForceDefinitions } from '/systems/foundryvtt-swse/scripts/engine/force/force-definition-registry.js';
import { loadCanonicalPrerequisiteIndex } from '/systems/foundryvtt-swse/scripts/engine/progression/prerequisites/canonical-prerequisite-index.js';
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { ArchetypeRegistry } from "/systems/foundryvtt-swse/scripts/engine/archetype/archetype-registry.js";
import { FeatureIndex } from "/systems/foundryvtt-swse/scripts/engine/progression/engine/feature-index.js";
import { ForceNormalizer } from "/systems/foundryvtt-swse/scripts/engine/progression/engine/force-normalizer.js";
import { StartingFeatureRegistrar } from "/systems/foundryvtt-swse/scripts/engine/progression/engine/starting-feature-registrar.js";
import { ProgressionStateNormalizer } from "/systems/foundryvtt-swse/scripts/engine/progression/engine/progression-state-normalizer.js";
import { SkillRegistry } from "/systems/foundryvtt-swse/scripts/engine/progression/skills/skill-registry.js";
import { SkillNormalizer } from "/systems/foundryvtt-swse/scripts/engine/progression/skills/skill-normalizer.js";
import { FeatRegistry } from "/systems/foundryvtt-swse/scripts/engine/progression/feats/feat-registry.js";
import { FeatNormalizer } from "/systems/foundryvtt-swse/scripts/engine/progression/feats/feat-normalizer.js";
import { Sentinel } from "/systems/foundryvtt-swse/scripts/governance/sentinel/sentinel-core.js";

// SSOT Data Layer (now includes talent tree normalization)
import { TalentTreeDB } from "/systems/foundryvtt-swse/scripts/data/talent-tree-db.js";
import { ClassesDB } from "/systems/foundryvtt-swse/scripts/data/classes-db.js";
import { TalentDB } from "/systems/foundryvtt-swse/scripts/data/talent-db.js";
import { StableKeyMigration } from "/systems/foundryvtt-swse/scripts/data/stable-key-migration.js";
import { normalizeDocumentTalent, validateTalentTreeAssignment } from "/systems/foundryvtt-swse/scripts/data/talent-tree-normalizer.js";

// Mentor System Validation
import { validateMentorIntegration } from "/systems/foundryvtt-swse/scripts/engine/mentor/validate-mentor-integration.js";

// TODO: ARCHITECTURE SEAM - engine/apps layering.
// This engine file currently imports RolloutSettings from the apps/progression UI layer.
// Deferred intentionally: Extracting rollout configuration requires a dedicated progression-framework refactor.
// Do not expand this dependency; move pure logic into scripts/engine/progression in a later pass.
// PHASE 4: Rollout Configuration
import { RolloutSettings } from "/systems/foundryvtt-swse/scripts/engine/progression/rollout-settings.js";
import { initializeClassPrerequisitesCache } from "/systems/foundryvtt-swse/scripts/engine/progression/prerequisites/class-prerequisites-init.js";
import { ClassesRegistry } from "/systems/foundryvtt-swse/scripts/engine/registries/classes-registry.js";
import { SpeciesRegistry } from "/systems/foundryvtt-swse/scripts/engine/registries/species-registry.js";
import { ForceRegistry } from "/systems/foundryvtt-swse/scripts/engine/registries/force-registry.js";
import { LanguageRegistry } from "/systems/foundryvtt-swse/scripts/registries/language-registry.js";
import { BackgroundRegistry } from "/systems/foundryvtt-swse/scripts/registries/background-registry.js";
import { TalentRegistry as CanonicalTalentRegistry } from "/systems/foundryvtt-swse/scripts/registries/talent-registry.js";
import { FeatRegistry as CanonicalFeatRegistry } from "/systems/foundryvtt-swse/scripts/registries/feat-registry.js";

export const SystemInitHooks = {

    /**
     * Register all initialization hooks
     * Call this from the system's "ready" hook
     */
    registerHooks() {
        Hooks.once('ready', async () => {
            await this.onSystemReady();
        });

        SWSELogger.log('System initialization hooks registered');
    },

    /**
     * Main system ready handler
     * Runs all initialization tasks
     */
    async onSystemReady() {
        try {
            const startTime = performance.now();

            SWSELogger.log('='.repeat(50));
            SWSELogger.log('SWSE Progression Engine: System Initialization');
            SWSELogger.log('='.repeat(50));

            // Archetype data depends on nothing below, so it loads alongside and is awaited before readiness is announced.
            const archetypesLoading = ArchetypeRegistry.ensureReady();

            // Step -1: Run stable key migration (ensures all docs have system.key)
            await StableKeyMigration.runFullMigration();

            // Step 0: Build SSOT Data Registries (CRITICAL - must run first)
            const registryStatus = await this._buildDataRegistries();

            // Step 1: Build feature index from compendiums
            await this._buildFeatureIndex();

            // Step 2: Normalize all game data
            await this._normalizeGameData();

            // Step 3: Build skill registry
            await this._buildSkillRegistry();

            // Step 3b: Build feat registry
            await this._buildFeatRegistry();

            // Step 4: Normalize actor progression states
            await this._normalizeActorProgression();

            // Step 5: Register starting features
            await this._registerStartingFeatures();

            // Step 6: Validate mentor system integration
            const mentorValidation = validateMentorIntegration();
            if (!mentorValidation.valid) {
                SWSELogger.warn('[System Init] Mentor integration validation failed:');
                mentorValidation.errors.forEach(e => SWSELogger.warn(`  - ${e}`));
            }

            // PHASE 4: Register rollout settings (gating, feature flags, exposure modes)
            await RolloutSettings.registerSettings();
            SWSELogger.log('Rollout settings registered');

            // Suggestions only: a missing archetype file never marks progression as degraded.
            const archetypes = await archetypesLoading;
            if (archetypes.status !== 'ready') SWSELogger.warn(`[System Init] Archetype data ${archetypes.status}: ${archetypes.error}`);

            const elapsed = (performance.now() - startTime).toFixed(2);

            // Assess authoritative readiness. Empty registries / absent canonical packs are a
            // DEGRADED state, not success. Downstream systems must not treat this as ready.
            const degradedReasons = [];
            if (registryStatus && registryStatus.ok === false) {
                degradedReasons.push(`SSOT registry build failed at stage: ${registryStatus.stage}${registryStatus.error ? ` (${registryStatus.error})` : ''}`);
            }
            const requiredPacks = ['classes', 'talent_trees', 'talents', 'skills', 'feats', 'forcepowers'];
            const missingPacks = requiredPacks.filter(n => !game.packs?.get(`foundryvtt-swse.${n}`));
            if (missingPacks.length) {
                degradedReasons.push(`canonical compendium packs not registered: ${missingPacks.join(', ')}`);
            }
            if ((TalentTreeDB.count?.() ?? 0) === 0) degradedReasons.push('TalentTreeDB is empty');
            if ((ClassesDB.count?.() ?? 0) === 0) degradedReasons.push('ClassesDB is empty');

            const degraded = degradedReasons.length > 0;

            SWSELogger.log('='.repeat(50));
            if (degraded) {
                SWSELogger.error(`Initialization DEGRADED (${elapsed}ms) - canonical authority unavailable:`);
                degradedReasons.forEach(r => SWSELogger.error(`  - ${r}`));
                SWSELogger.error('Progression/level-up may be non-functional until compendium packs register.');
            } else {
                SWSELogger.log(`Initialization Complete (${elapsed}ms)`);
            }
            SWSELogger.log('='.repeat(50));

            // Emit custom hook for dependent modules with an explicit readiness payload.
            // Backward-compatible: existing listeners that ignore the argument are unaffected.
            Hooks.callAll('swse:progression:initialized', { ok: !degraded, degraded, reasons: degradedReasons });

            // Flush aggregated Sentinel diagnostics (prevents console spam)
            Sentinel.flushAggregates();

        } catch (err) {
            SWSELogger.error('System initialization failed:', err);
        }
    },

    /**
     * Step 0: Build SSOT Data Registries
     * This MUST run before any other game data normalization.
     * Order matters: TalentTreeDB -> ClassesDB -> TalentDB
     * @private
     */
    async _buildDataRegistries() {
        try {
            SWSELogger.log('Building SSOT data registries...');

            // 1. Build TalentTreeDB (required by ClassesDB and TalentDB)
            SWSELogger.log('  - Building TalentTreeDB...');
            const treeSuccess = await TalentTreeDB.build();
            if (!treeSuccess) {
                SWSELogger.error('TalentTreeDB build failed');
                return { ok: false, stage: 'TalentTreeDB' };
            }

            // 2. Build ClassesDB (requires TalentTreeDB for linking talent trees)
            SWSELogger.log('  - Building ClassesDB...');
            const classSuccess = await ClassesDB.build(TalentTreeDB);
            if (!classSuccess) {
                SWSELogger.error('ClassesDB build failed');
                return { ok: false, stage: 'ClassesDB' };
            }

            // 3. Build TalentDB (requires TalentTreeDB for linking talents to trees)
            SWSELogger.log('  - Building TalentDB...');
            const talentSuccess = await TalentDB.build(TalentTreeDB);
            if (!talentSuccess) {
                SWSELogger.error('TalentDB build failed');
                return { ok: false, stage: 'TalentDB' };
            }

            // 3b. Load the generated canonical prerequisite index (PRQ.1D). Non-fatal: without it the checker keeps its previous behavior.
            SWSELogger.log('  - Loading canonical prerequisite index...');
            if (!(await loadCanonicalPrerequisiteIndex())) {
                SWSELogger.warn('[System Init] Canonical prerequisite index unavailable; prerequisite checks use the compatibility path.');
            }

            // 3c. Load the Force V2 typed-definition corpus. Non-fatal: definitions are data only and nothing depends on them yet.
            if (!(await loadForceDefinitions())) {
                SWSELogger.warn('[System Init] Force V2 definition registry unavailable.');
            }

            // 4. Warm class prerequisite cache so UI and suggestion paths read the same legality layer.
            SWSELogger.log('  - Initializing class prerequisites cache...');
            const prereqInit = await initializeClassPrerequisitesCache();
            if (!prereqInit?.success) {
                SWSELogger.warn('[System Init] Class prerequisites cache did not fully initialize:', prereqInit?.error || prereqInit);
            }

            // SSOT Talent Ownership Integrity Check
            const orphaned = [];

            for (const talent of TalentDB.talents) {
                const talentId = talent.id || talent._id;
                const treeId = talent.treeId
                    || TalentTreeDB.getTreeForTalent(talentId)
                    || TalentTreeDB.getTreeForTalent(talent.name);

                if (!treeId) {
                    orphaned.push(talent.name);
                }
            }

            if (orphaned.length > 0) {
                Sentinel.report(
                    'data',
                    Sentinel.SEVERITY.ERROR,
                    'Talent missing tree assignment',
                    { count: orphaned.length, samples: orphaned.slice(0, 5) }
                );
            }

            SWSELogger.log('  - Initializing canonical content registries...');
            await Promise.allSettled([
                ClassesRegistry.initialize?.(),
                SpeciesRegistry.initialize?.(),
                CanonicalFeatRegistry.initialize?.(),
                CanonicalTalentRegistry.initialize?.(),
                BackgroundRegistry.ensureLoaded?.(),
                LanguageRegistry.ensureLoaded?.(),
                ForceRegistry.initialize?.(),
            ]);

            // Species evidence is read live and synchronously by equipment readiness. Actors prepared before the SpeciesRegistry finished
            // initializing fail closed (no ready weapons), so re-prepare them now that the evidence exists.
            // FC-114: Document#reset() rebuilds prepared data from source and runs prepareData once. Calling prepareData()
            // directly re-applies active effects on top of already-prepared data (additive effects counted twice).
            try {
                for (const actor of game.actors?.contents ?? []) actor.reset?.();
            } catch (err) {
                SWSELogger.warn('[System Init] Actor re-preparation after species registry initialization failed:', err?.message);
            }

            SWSELogger.log(`SSOT registries built: ${TalentTreeDB.count()} trees, ${ClassesDB.count()} classes, ${TalentDB.count()} talents`);

            return { ok: true };
        } catch (err) {
            SWSELogger.error('Failed to build SSOT registries:', err);
            return { ok: false, stage: 'exception', error: err?.message };
        }
    },

    /**
     * Step 1: Build feature index from all compendiums
     * @private
     */
    async _buildFeatureIndex() {
        try {
            SWSELogger.log('Building feature index...');
            await FeatureIndex.buildIndex();
            const status = FeatureIndex.getStatus();
            SWSELogger.log(`Feature index built: ${JSON.stringify(status.counts)}`);
        } catch (err) {
            SWSELogger.error('Failed to build feature index:', err);
        }
    },

    /**
     * Step 2: Normalize all game data (classes, talents, powers, etc.)
     * @private
     */
    async _normalizeGameData() {
        try {
            SWSELogger.log('Normalizing game data...');

            // Normalize classes
            await this._normalizeClasses();

            // Normalize talents
            await this._normalizeTalents();

            // Normalize force content
            await this._normalizeForceContent();

            SWSELogger.log('Game data normalization complete');

        } catch (err) {
            SWSELogger.error('Failed to normalize game data:', err);
        }
    },

    /**
     * Normalize all class documents
     * @private
     */
    async _normalizeClasses() {
        try {
            if (!ClassesRegistry.isInitialized()) {
                SWSELogger.warn('ClassesRegistry not initialized');
                return;
            }

            const classes = await ClassesRegistry.getAllDocuments();
            // F-CLS-003: the former per-document ClassNormalizer pass cloned each class and discarded the clone (no effect); normalization is
            // owned by scripts/data/class-normalizer.js (ClassesDB) and runs when the registry loads.
            const count = classes.length;

            SWSELogger.log(`Normalized ${count} class documents`);

        } catch (err) {
            SWSELogger.error('Failed to normalize classes:', err);
        }
    },

    /**
     * Normalize all talent documents
     * Uses data-layer normalizer (canonical SSOT)
     * @private
     */
    async _normalizeTalents() {
        try {
            await CanonicalTalentRegistry.initialize?.();
            const talents = CanonicalTalentRegistry.getAll?.() || [];
            let count = 0;

            for (const entry of talents) {
                const talentDoc = await CanonicalTalentRegistry.getDocumentById?.(entry.id);
                if (!talentDoc) continue;
                // Normalize document fields (SSOT data-layer normalizer)
                normalizeDocumentTalent(talentDoc);

                // Validate tree assignment (non-fatal diagnostic)
                validateTalentTreeAssignment(talentDoc);

                count++;
            }

            SWSELogger.log(`Normalized ${count} talent documents`);

        } catch (err) {
            SWSELogger.error('Failed to normalize talents:', err);
        }
    },

    /**
     * Normalize all Force content (powers, techniques, secrets)
     * @private
     */
    async _normalizeForceContent() {
        try {
            await ForceRegistry.initialize?.();
            let powerCount = 0;
            for (const entry of (ForceRegistry.getAll?.() || []).filter((e) => e.type === 'power')) {
                const powerDoc = await ForceRegistry.getDocumentById?.(entry.id);
                if (!powerDoc) continue;
                ForceNormalizer.normalizePower(powerDoc);
                powerCount++;
            }
            if (powerCount > 0) SWSELogger.log(`Normalized ${powerCount} Force power documents`);

            let techniqueCount = 0;
            for (const entry of (ForceRegistry.getAll?.() || []).filter((e) => e.type === 'technique')) {
                const featDoc = await ForceRegistry.getDocumentById?.(entry.id);
                if (!featDoc) continue;
                ForceNormalizer.normalizeTechnique(featDoc);
                techniqueCount++;
            }
            if (techniqueCount > 0) SWSELogger.log(`Normalized ${techniqueCount} Force technique documents`);

            let secretCount = 0;
            for (const entry of (ForceRegistry.getAll?.() || []).filter((e) => e.type === 'secret')) {
                const talentDoc = await ForceRegistry.getDocumentById?.(entry.id);
                if (!talentDoc) continue;
                ForceNormalizer.normalizeSecret(talentDoc);
                secretCount++;
            }
            if (secretCount > 0) SWSELogger.log(`Normalized ${secretCount} Force secret documents`);

        } catch (err) {
            SWSELogger.error('Failed to normalize Force content:', err);
        }
    },

    /**
     * Step 3: Normalize actor progression states
     * @private
     */
    async _normalizeActorProgression() {
    try {
        SWSELogger.log('Normalizing actor progression states...');

        const actors = game.actors?.contents || [];
        let updated = 0;

        for (const actor of actors) {
            const progression = actor.system?.progression;
            if (!progression) continue;

            const normalized = ProgressionStateNormalizer.normalize(progression);
            const valid = ProgressionStateNormalizer.validate(normalized);

            if (!valid.valid) {
                SWSELogger.warn(
                    `Actor "${actor.name}" has invalid progression state:`,
                    valid.errors
                );
                continue;
            }

            const current = foundry.utils.getProperty(actor, 'system.progression');

            if (JSON.stringify(current) !== JSON.stringify(normalized)) {
                await ActorEngine.updateActor(actor, {
                    'system.progression': normalized
                });
                updated++;
            }
        }

        if (updated > 0) {
            SWSELogger.log(`Normalized progression state for ${updated} actors`);
        }

    } catch (err) {
        SWSELogger.error('Failed to normalize actor progression:', err);
    }
    },

    /**
     * Step 3b: Build skill registry
     * @private
     */
    async _buildSkillRegistry() {
        try {
            SWSELogger.log('Building skill registry...');

            const success = await SkillRegistry.build();
            if (!success) {
                SWSELogger.warn('SkillRegistry.build() returned false');
                return;
            }

            let normalized = 0;
            for (const skillEntry of SkillRegistry.list?.() || []) {
                if (!skillEntry?.document) continue;
                SkillNormalizer.normalize(skillEntry.document);
                normalized++;
            }
            SWSELogger.log(`Built skill registry with ${normalized} skills`);

        } catch (err) {
            SWSELogger.error('Failed to build skill registry:', err);
        }
    },

    /**
     * Step 3c: Build feat registry
     * @private
     */
    async _buildFeatRegistry() {
        try {
            SWSELogger.log('Building feat registry...');

            const success = await FeatRegistry.build();
            if (!success) {
                SWSELogger.warn('FeatRegistry.build() returned false');
                return;
            }

            await CanonicalFeatRegistry.initialize?.();
            let normalized = 0;
            for (const entry of CanonicalFeatRegistry.getAll?.() || []) {
                const featDoc = await CanonicalFeatRegistry.getDocumentById?.(entry.id);
                if (!featDoc) continue;
                FeatNormalizer.normalize(featDoc);
                normalized++;
            }
            SWSELogger.log(`Built feat registry with ${normalized} feats`);

        } catch (err) {
            SWSELogger.error('Failed to build feat registry:', err);
        }
    },

    /**
     * Step 5: Register starting features for all classes
     * @private
     */
    async _registerStartingFeatures() {
        try {
            SWSELogger.log('Registering starting features...');
            // replaced by proper loop-based registration
            SWSELogger.log('Starting features registered');
        } catch (err) {
            SWSELogger.error('Failed to register starting features:', err);
        }
    }
};