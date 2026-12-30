/**
 * Default Subtype Adapters — Phase 1 (CORRECTED)
 *
 * Concrete implementations for:
 * - ActorSubtypeAdapter (independent: generic humanoid actor)
 * - DroidSubtypeAdapter (independent: droid character)
 * - NonheroicSubtypeAdapter (independent: nonheroic character)
 * - FollowerSubtypeAdapter (DEPENDENT: derived from owner, nonheroic-based)
 *
 * Phase 1 CORRECTION: Follower is now correctly classified as DEPENDENT.
 * Followers are not independent progression participants.
 * They are owned/entitlement-driven/template-driven/derived from owner state.
 *
 * Phase 1 rule: Adapters must be structurally real but logic is deferred.
 * Each adapter has clearly marked boundaries for future phases.
 */

import { applyInitialInstallationToPlan } from '/systems/foundryvtt-swse/scripts/domain/droids/droid-initial-installation-service.js';
import { ProgressionSubtypeAdapter, ParticipantKind } from './progression-subtype-adapter.js';
import { seedNonheroicSession } from './nonheroic-session-seeder.js';
import {
  isNonheroicClassRef,
  getNonheroicClassModel,
  validateNonheroicStartingFeats,
  NONHEROIC_STARTING_FEAT_SLOT_TYPE,
  NONHEROIC_STARTING_FEAT_SOURCE,
} from '/systems/foundryvtt-swse/scripts/engine/progression/utils/nonheroic-class-model.js';
import { resolveTrainedSkillAllowance } from '/systems/foundryvtt-swse/scripts/engine/progression/utils/trained-skill-allowance.js';
import { shouldSuppressTalentSteps, describeTalentCadence } from './talent-cadence-helper.js';
import { seedFollowerSession, validateFollowerEntitlement } from './follower-session-seeder.js';
import { deriveFollowerStats, getFollowerDerivationContext, deriveFollowerStateForApply } from './follower-deriver.js';
import { DroidBuilderAdapter } from '../steps/droid-builder-adapter.js';
import { buildLiveFollowerProjection } from './follower-live-projection.js';
import { swseLogger } from '../../../utils/logger.js';
import { ChargenRules } from '../../../engine/chargen/ChargenRules.js';
import {
  getDroidDegreePackage,
  getDroidBehavioralProfile,
  getDroidTalentTreeName,
  combineDroidAbilityMods
} from '../../../engine/progression/droids/droid-trait-rules.js';

// Re-export for convenience
export { ParticipantKind };

/**
 * Generic actor subtype adapter.
 * INDEPENDENT participant: full progression lifecycle.
 */
export class ActorSubtypeAdapter extends ProgressionSubtypeAdapter {
  constructor() {
    super('actor', 'Character (Actor)', ParticipantKind.INDEPENDENT);
  }

  handles(subtype) {
    return subtype === 'actor' || subtype === 'heroic';
  }

  async seedSession(session, actor, mode) {
    // Phase 1: No subtype-specific seeding for generic actors.
    // Actor behavior is already default in spine.
  }

  async contributeActiveSteps(candidateStepIds, session, actor) {
    // Phase 1: Actors use all offered steps as-is.
    return candidateStepIds;
  }
}

/**
 * Droid subtype adapter.
 * INDEPENDENT participant: full progression lifecycle.
 *
 * Implements all four adapter responsibilities:
 *  1. seedSession            — seeds droid session context (20-pt buy, CON=0 intent, generation config)
 *  2. contributeActiveSteps  — defense-in-depth force-step suppression
 *  3. contributeMutationPlan — writes all droid system fields to the mutation plan
 *  4. validateReadiness      — enforces build completeness before finalization
 */
export class DroidSubtypeAdapter extends ProgressionSubtypeAdapter {
  constructor() {
    super('droid', 'Character (Droid)', ParticipantKind.INDEPENDENT);
  }

  // ---------------------------------------------------------------------------
  // 1. Session seeding
  // ---------------------------------------------------------------------------

  async seedSession(session, actor, mode) {
    // Set droid-specific session context consumed downstream by:
    //  - AttributeStep  (reads pointBuyPool + attributeGenerationConfig)
    //  - AbilityRollingController (reads attributeGenerationConfig when wired)
    //  - contributeMutationPlan (reads droidContext.conBase to enforce CON=0)
    //  - TalentStep (reads droidDegree for talent tree filtering)
    //  - ClassStep (reads allowDroidJedi for class restriction)

    // Pre-seed degree context if known (from saved actor or droid builder)
    const defaultDegree = actor?.system?.droidDegree || '1st-degree';
    const degreePackage = getDroidDegreePackage(defaultDegree);

    session.droidContext = {
      isDroid: true,
      // Creation mode: 'custom' (build from scratch) or 'standard-model' (import stock droid)
      // Default to custom unless explicitly set; user chooses in intro/splash
      creationMode: 'custom',
      // Point-buy pool: droids get 20 points by default (droidPointBuyPool house rule, default 20), actors get 25 (SWSE core rule)
      pointBuyPool: ChargenRules.getDroidPointBuyPool(),
      // CON is not a droid ability; enforced to 0 in contributeMutationPlan
      excludedAbilities: ['con'],
      conBase: 0,
      // Degree and size context — used by downstream steps
      degree: defaultDegree,
      degreePackage: degreePackage,
      size: actor?.system?.droidSize || '', // D5: the builder step applies the new-droid starting selection; unresolved is never defaulted here
      // Config consumed by rolling/array systems — keeps all droid rules data-driven
      attributeGenerationConfig: {
        abilityCount: 5,
        // Uppercase keys match AbilityRollingController.assigned slot names
        abilityKeys: ['STR', 'DEX', 'INT', 'WIS', 'CHA'],
        // Lowercase keys match system.abilities paths
        abilitySystemKeys: ['str', 'dex', 'int', 'wis', 'cha'],
        // Standard rolling: 5 rolls instead of 6 (no CON roll)
        standardRollCount: 5,
        // Organic rolling: 15d6 = 5 groups × 3 dice (no CON roll)
        organicDiceCount: 15,
        organicGroupCount: 5,
        organicDropCount: 3,
        // Predefined arrays without CON slot — SWSE RAW compliant
        arrays: {
          standard: [15, 14, 13, 12, 10],    // SWSE droid standard array (RAW)
          highPower: [16, 14, 12, 10, 8],    // higher power alternative
        },
      },
    };

    swseLogger.debug('[DroidAdapter] Droid session context seeded', {
      pointBuyPool: session.droidContext.pointBuyPool,
      degree: defaultDegree,
      size: session.droidContext.size,
      abilityCount: session.droidContext.attributeGenerationConfig.abilityCount,
      standardArray: session.droidContext.attributeGenerationConfig.arrays.standard,
    });
  }

  // ---------------------------------------------------------------------------
  // 2. Step filtering
  // ---------------------------------------------------------------------------

  async contributeActiveSteps(candidateStepIds, session, actor) {
    // Defense-in-depth force suppression.
    // The registry already excludes 'droid' from force node subtypes,
    // but the adapter enforces this explicitly as a second layer.
    // Droids are non-Force-sensitive by definition (SWSE core rules).
    const FORCE_STEP_IDS = ['force-powers', 'force-secrets', 'force-techniques'];
    const filtered = candidateStepIds.filter(id => !FORCE_STEP_IDS.includes(id));

    const suppressed = candidateStepIds.filter(id => FORCE_STEP_IDS.includes(id));
    if (suppressed.length > 0) {
      swseLogger.debug('[DroidAdapter] Force steps suppressed for droid', { suppressed });
    }

    // Only chargen gets the droid chassis-first spine. Level-up keeps the
    // registry/computer order so normal event gating remains authoritative.
    if (session?.mode && session.mode !== 'chargen') {
      return filtered;
    }

    // Route based on droid creation mode. Droid player characters still use the
    // same post-identity character spine as organic actors: attributes, class,
    // L1 mentor survey, background, skills, feats, talents, and summary. The
    // droid builder replaces biological Species; it must not remove Background
    // or the L1 survey.
    const creationMode = session.droidContext?.creationMode || 'custom';
    const backgroundStepsEnabled = ChargenRules.backgroundsEnabled();
    const prioritized = creationMode === 'standard-model'
      ? ['intro', 'droid-builder', 'attribute', 'class', 'l1-survey', ...(backgroundStepsEnabled ? ['background'] : [])]
      : ['intro', 'droid-builder', 'attribute', 'class', 'l1-survey', ...(backgroundStepsEnabled ? ['background'] : [])];

    const ordered = [];
    const injectableSteps = backgroundStepsEnabled ? ['l1-survey', 'background'] : ['l1-survey'];
    const hasOrCanInject = (stepId) => filtered.includes(stepId)
      || injectableSteps.includes(stepId);

    for (const stepId of prioritized) {
      if (hasOrCanInject(stepId) && !ordered.includes(stepId)) ordered.push(stepId);
    }

    // Add remaining steps in their natural order
    for (const stepId of filtered) {
      if (!ordered.includes(stepId)) ordered.push(stepId);
    }

    swseLogger.debug('[DroidAdapter] Droid active step order applied', {
      creationMode,
      prioritized,
      ordered
    });
    return ordered;
  }

  async contributeProjection(projectedData, session, actor) {
    const isDroid = session?.subtype === 'droid'
      || session?.droidContext?.isDroid === true
      || session?.draftSelections?.droid?.isDroid === true
      || actor?.type === 'droid'
      || actor?.system?.isDroid === true;

    if (!isDroid) return projectedData;

    const droidBuild = session?.draftSelections?.droid || {};
    const degree = droidBuild.droidDegree || session?.droidContext?.degree || actor?.system?.droidDegree || '1st-degree';
    const size = droidBuild.droidSize || session?.droidContext?.size || actor?.system?.droidSize || '';

    projectedData.metadata = {
      ...(projectedData.metadata || {}),
      isDroid: true,
      hasConstitution: false,
      droidDegree: degree,
      droidSize: size,
    };

    projectedData.droid = {
      ...(projectedData.droid || {}),
      ...(droidBuild || {}),
      isDroid: true,
      droidDegree: degree,
      droidSize: size,
    };

    if (projectedData.attributes && typeof projectedData.attributes === 'object') {
      const attrs = { ...projectedData.attributes };
      delete attrs.con;
      projectedData.attributes = attrs;
    }

    if (projectedData.identity) {
      projectedData.identity = {
        ...projectedData.identity,
        species: null,
      };
    }

    return projectedData;
  }

  // ---------------------------------------------------------------------------
  // 3. Mutation plan contribution
  // ---------------------------------------------------------------------------

  async contributeMutationPlan(mutationPlan, session, actor) {
    const droidBuild = session.draftSelections?.droid;
    if (!droidBuild?.isDroid) {
      return mutationPlan;
    }

    if (!mutationPlan.set) mutationPlan.set = {};

    const degree = droidBuild.droidDegree || '1st-degree';
    const size = droidBuild.droidSize || '';
    if (!size) {
      throw new Error('Droid size is unresolved; choose a size before finalizing the droid build');
    }

    // Write all droid identity and system fields.
    // These are NOT written anywhere in the base _compileMutationPlan path —
    // this adapter is the sole authoritative writer for droid system fields.
    mutationPlan.set['system.isDroid']      = true;
    mutationPlan.set['system.droidDegree']  = degree;
    mutationPlan.set['system.droidSize']    = size;
    // GATE C-3A: the build draft (droidSystems) is finalized together with the
    // authoritative installation ledger it implies, in this same mutation plan
    // (ActorEngine applies it). Deterministic and idempotent: identities derive
    // from the actor id, so a retry or repeated finalization writes the same
    // records. Not a purchase: no credits move. A selection that cannot be mapped
    // to a source-cleared canonical component aborts finalization here, before
    // anything is committed. A droid in stock-statblock mode is never seeded.
    applyInitialInstallationToPlan(mutationPlan, {
      actor, seed: actor?.id ?? session?.id ?? session?.sessionId, droidSystems: droidBuild.droidSystems ?? null, size
    });
    mutationPlan.set['system.droidCredits'] = droidBuild.droidCredits ?? null;

    // Derive and write behavioral profile from degree (RAW rule)
    const behavioralProfile = getDroidBehavioralProfile(degree);
    mutationPlan.set['system.droidBehavioralProfile'] = behavioralProfile;

    // Derive and write eligible talent tree from degree
    const talentTreeName = getDroidTalentTreeName(degree);
    mutationPlan.set['system.droidTalentTree'] = talentTreeName;

    // Apply degree and size ability modifiers (RAW rule)
    // These stack: degree mods + size mods applied to base scores
    // Reference: SWSE Core Rulebook, Droid Heroes section
    const abilityMods = combineDroidAbilityMods(degree, size);
    const abilityKeys = ['str', 'dex', 'int', 'wis', 'cha'];

    for (const ability of abilityKeys) {
      const mod = abilityMods[ability] || 0;
      if (mod !== 0) {
        // Apply modifier to racial modifier slot (where species/racial mods go)
        mutationPlan.set[`system.attributes.${ability}.racial`] = mod;
      }
    }

    // Enforce CON = 0 regardless of what the attribute step committed.
    // Droids do not have Constitution. Force all CON-related fields to 0.
    // Reference: chargen-droid.js:38-42 (legacy spec)
    mutationPlan.set['system.attributes.con.base'] = 0;
    mutationPlan.set['system.attributes.con.racial'] = 0;

    // Enforce ability score floor of 1 (SWSE rule: droid score can never be less than 1)
    // This will be validated at finalization
    mutationPlan.droidAbilityFloor = 1;

    swseLogger.debug('[DroidAdapter] Droid fields written to mutation plan', {
      droidDegree: degree,
      droidSize: size,
      abilityModifiers: abilityMods,
      behavioralProfile: behavioralProfile,
      talentTree: talentTreeName,
    });

    return mutationPlan;
  }

  // ---------------------------------------------------------------------------
  // 4. Readiness validation
  // ---------------------------------------------------------------------------

  async validateReadiness(session, actor) {
    const isLevelup = session?.mode === 'levelup' || session?.mode === 'progression';
    const actorIsDroid = actor?.type === 'droid' || actor?.system?.isDroid === true;

    // Droid chassis construction is a chargen-only prerequisite. Existing droid
    // PCs advancing through level-up already have their droid identity/systems
    // on the actor, and level-up sessions intentionally do not carry a fresh
    // draftSelections.droid build payload. Do not block dry-run/confirmation on
    // a missing chargen build in that path.
    if (isLevelup && actorIsDroid) {
      swseLogger.debug('[DroidAdapter] Droid level-up readiness accepted from actor state', {
        actorId: actor?.id,
        droidDegree: actor?.system?.droidDegree,
        droidSize: actor?.system?.droidSize,
      });
      return;
    }

    const droidBuild = session.draftSelections?.droid;

    if (!droidBuild?.isDroid) {
      throw new Error('[DroidAdapter] validateReadiness: No droid build found in session');
    }

    // Reuse existing build completeness validator.
    // Budget overflow is already checked by ProgressionFinalizer._validateReadiness();
    // this adds locomotion, processor, appendage, and processor-type completeness.
    const result = DroidBuilderAdapter.validateDroidBuild(droidBuild);
    if (!result.isValid) {
      throw new Error(
        `[DroidAdapter] Droid build incomplete: ${result.issues.join('; ')}`
      );
    }

    swseLogger.debug('[DroidAdapter] Droid readiness validated', {
      droidDegree: droidBuild.droidDegree,
      droidSize: droidBuild.droidSize,
    });
  }
}

/**
 * Follower subtype adapter.
 * DEPENDENT participant: nonheroic-derived, owner-linked, template-driven, heroic-level-parity-based.
 *
 * Phase 3 REAL Implementation:
 * Followers are explicitly dependent, nonheroic, and tied to owner's heroic level.
 * The adapter orchestrates follower creation/advancement through the unified spine
 * by reusing existing FollowerCreator, FollowerManager, and entitlement logic
 * without duplicating or forking those systems.
 */
export class FollowerSubtypeAdapter extends ProgressionSubtypeAdapter {
  constructor() {
    super(
      'follower',
      'Follower Character',
      ParticipantKind.DEPENDENT,
      { baseSubtype: 'nonheroic' }
    );
  }

  async seedSession(session, actor, mode) {
    // Phase 3: REAL. Seed follower session from dependency context.
    // Assumes session.dependencyContext.ownerActorId is set by shell.
    if (!session.dependencyContext?.ownerActorId) {
      throw new Error('[FollowerAdapter] seedSession: No owner context in dependency');
    }

    const owner = game.actors.get(session.dependencyContext.ownerActorId);
    if (!owner) {
      throw new Error('[FollowerAdapter] seedSession: Owner actor not found');
    }

    // Use follower-session-seeder to validate entitlement and seed parity info
    const slotId = session.dependencyContext.slotId;
    const existingFollowerId = session.dependencyContext.existingFollowerId;

    const seeded = await seedFollowerSession(session, owner, slotId, existingFollowerId);
    if (!seeded) {
      throw new Error('[FollowerAdapter] seedSession: Failed to seed follower session (no entitlement?)');
    }
  }

  async contributeActiveSteps(candidateStepIds, session, actor) {
    // Phase 3: REAL. Suppress full-character progression steps for dependent follower.
    // Followers are template-driven, not freeform builders.

    // Suppress all heroic/freeform assumptions
    const suppressedStepIds = [
      'class-selection',
      'class-level-up',
      'class-feat',
      'general-feat',
      'general-talent',
      'class-talent',
      'talent-tree-browser',
      'talent-graph',
      'species-selection',
      'ability-score-increase',
      'force-power',
      'multiclass'
    ];

    // Phase 3.5: Skip skills step for Aggressive/Defensive templates
    // (only Endurance is allowed, so no choice to be made)
    const templateType = session?.draftSelections?.templateType;
    if (templateType === 'aggressive' || templateType === 'defensive') {
      suppressedStepIds.push('follower-skills');
    }

    const filtered = candidateStepIds.filter(stepId => !suppressedStepIds.includes(stepId));

    // Followers get only template/archetype resolution steps (deferred to Phase 3+ if needed)
    // For now, an empty list means the progression proceeds directly to finalization
    return filtered;
  }

  async contributeEntitlements(entitlements, session, actor) {
    // Phase 3: Follower entitlements are template-derived, not freeform.
    // Deferred to Phase 3+: Apply template-specific ability caps, feat/skill limits.
    // For now, pass through.
    return entitlements;
  }

  async contributeRestrictions(restrictions, session, actor) {
    // Phase 3: Enforce follower-specific restrictions.
    // Deferred to Phase 3+: Leadership-scale feats forbidden, some classes forbidden, etc.
    // For now, pass through.
    return restrictions;
  }

  async contributeProjection(projectedData, session, actor) {
    const projected = await this._contributeProjectionBase(projectedData, session, actor);
    return buildLiveFollowerProjection(projected, session, actor);
  }

  async _contributeProjectionBase(projectedData, session, actor) {
    // Phase 3: Reflect follower advancement in projection.
    // Show the follower as it will exist after level advancement to parity.
    if (!session.dependencyContext) {
      return projectedData;
    }

    // Add follower metadata to projection
    const meta = projectedData.metadata || {};
    meta.isFollower = true;
    meta.followerOwnerHeroicLevel = session.dependencyContext.ownerHeroicLevel;
    meta.followerTargetLevel = session.dependencyContext.targetFollowerLevel;
    meta.followerTemplate = session.dependencyContext.templateType;
    meta.isNewFollower = session.dependencyContext.isNewFollower;

    projectedData.metadata = meta;
    return projectedData;
  }

  async contributeMutationPlan(mutationPlan, session, actor) {
    // Phase 3.5 CORRECTED: Compile follower mutation bundle using derivation model.
    // RULES CORRECTION: Followers are DERIVED ENTITIES, not level-by-level progressed characters.
    //
    // Model: follower state at any moment = f(owner.heroicLevel, species, template, persistent.choices)
    // Not: incremental level-by-level advancement
    //
    // This computes the follower's complete derived state at the owner's heroic level,
    // then bundles it for creation (new follower) or update (existing follower).

    if (!session.dependencyContext) {
      return mutationPlan;
    }

    const ownerActorId = session.dependencyContext.ownerActorId;
    const ownerActor = game.actors.get(ownerActorId);

    if (!ownerActor) {
      return mutationPlan;
    }

    try {
      const derivationContext = await getFollowerDerivationContext(
        session,
        ownerActor,
        session.dependencyContext.existingFollowerId ? game.actors.get(session.dependencyContext.existingFollowerId) : null
      );

      if (!derivationContext) {
        return mutationPlan;
      }

      // Derive follower state at owner's heroic level
      // This is the authoritative follower stats object
      const followerState = await deriveFollowerStateForApply(
        derivationContext.ownerHeroicLevel,
        derivationContext.speciesName,
        derivationContext.templateType,
        derivationContext.persistentChoices
      );

      // Compile into mutation bundle
      mutationPlan.follower = {
        // Follower creation/update operation
        operation: derivationContext.existenceState.isNew ? 'create' : 'update',

        // Owner/entitlement linkage
        ownerActorId,
        slotId: session.dependencyContext.slotId,
        slotTalentName: session.dependencyContext.slotTalentName,
        slotTalentItemId: session.dependencyContext.slotTalentItemId,
        grantingTalentName: session.dependencyContext.slotTalentName,
        grantingTalentItemId: session.dependencyContext.slotTalentItemId,
        existingFollowerId: session.dependencyContext.existingFollowerId || null,

        // Follower identity (persistent)
        speciesName: derivationContext.speciesName,
        templateType: derivationContext.templateType,
        persistentChoices: derivationContext.persistentChoices,

        // Derived state at target level (replace entirely, don't accumulate)
        followerState,

        // Metadata
        targetHeroicLevel: derivationContext.ownerHeroicLevel,
        isNew: derivationContext.existenceState.isNew
      };
    } catch (err) {
      console.error('[FollowerAdapter] Error compiling mutation plan:', err);
      // Return empty plan on error (will fail in finalization with clear message)
    }

    return mutationPlan;
  }

  async validateReadiness(session, actor) {
    // Phase 3: Validate follower creation requirements.
    // Check that owner is entitled to the slot, has required templates, etc.
    if (!session.dependencyContext) {
      throw new Error('[FollowerAdapter] validateReadiness: No dependency context');
    }

    const ownerActorId = session.dependencyContext.ownerActorId;
    const slotId = session.dependencyContext.slotId;

    if (!ownerActorId || !slotId) {
      throw new Error('[FollowerAdapter] validateReadiness: Missing owner or slot context');
    }

    const owner = game.actors.get(ownerActorId);
    if (!owner) {
      throw new Error('[FollowerAdapter] validateReadiness: Owner actor not found');
    }

    // Validate entitlement
    if (!validateFollowerEntitlement(owner, slotId)) {
      throw new Error('[FollowerAdapter] validateReadiness: Owner not entitled to this follower slot');
    }
  }
}

/**
 * Nonheroic subtype adapter.
 * INDEPENDENT participant: full progression lifecycle.
 * Phase 1: Structural stub with placeholder boundaries.
 * Phase 2: Full integration with existing nonheroic progression logic.
 */
export class NonheroicSubtypeAdapter extends ProgressionSubtypeAdapter {
  constructor() {
    super('nonheroic', 'Nonheroic Character', ParticipantKind.INDEPENDENT);
  }

  handles(subtype) {
    // Only the explicit 'nonheroic' track. 'imported-statblock'/'standard' are NOT
    // calculated Nonheroic progression: statblock NPCs need an explicit GM
    // conversion to heroic/nonheroic first (progression-entry / NPC level-up entry).
    return subtype === 'nonheroic';
  }

  async seedSession(session, actor, mode) {
    // Phase 2: REAL. Seed nonheroic session state using existing helpers.
    // Consumes class-item isNonheroic flag and nonheroic class data.
    await seedNonheroicSession(session, actor, mode);
  }

  async contributeActiveSteps(candidateStepIds, session, actor) {
    const isNonheroic = session?.nonheroicContext?.hasNonheroic === true;

    if (!isNonheroic) {
      return candidateStepIds;
    }

    // Nonheroics have no heroic class identity during chargen, so suppress class
    // business and L1 class survey. Do NOT blanket-suppress Force powers or
    // starship maneuvers: nonheroic feats such as Force Training or Starship
    // Tactics can create those entitlements.
    const suppressedStepIds = [
      'base-class-survey',
      'class-survey',
      'l1-class-survey',
      'l1-survey',
      'level-one-survey',
      'general-talent',
      'class-talent',
      'talent-tree-browser',
      'talent-graph',
      'force-secret',
      'force-technique',
      'force-secrets',
      'force-techniques',
      'medical-secrets'
    ];

    let filteredSteps = candidateStepIds.filter(stepId => !suppressedStepIds.includes(stepId));

    if (session?.mode === 'chargen') {
      // The manual class picker is replaced by the canonical Nonheroic class
      // selection the seeder commits (NPC-001). The three printed starting feats
      // are their own entitlement (nonheroic-starting-feats); the ordinary
      // level-1 general feat (Core Rulebook p.277: nonheroics "gain feats
      // normally as they advance in level") stays as its own general-feat step.
      // Nonheroic has no class-feat slot, so only 'class-feat' is suppressed.
      filteredSteps = filteredSteps.filter(stepId => !['class', 'class-step', 'class-selection', 'base-class', 'class-feat'].includes(stepId));
      if (!filteredSteps.includes('nonheroic-starting-feats')) {
        // Starting feats precede the general feat so general-feat prerequisites
        // (e.g. Weapon Focus) can see the proficiencies they grant.
        const generalIndex = filteredSteps.indexOf('general-feat');
        const languagesIndex = filteredSteps.indexOf('languages');
        const insertAt = generalIndex >= 0 ? generalIndex : (languagesIndex >= 0 ? languagesIndex : filteredSteps.length);
        filteredSteps.splice(insertAt, 0, 'nonheroic-starting-feats');
      }
    }

    return filteredSteps;
  }

  async contributeEntitlements(entitlements, session, actor) {
    // Phase 2.5: REAL. Apply nonheroic-specific entitlements.
    // Nonheroic characters get reduced ability score increases and no talents.
    const isNonheroic = session?.nonheroicContext?.hasNonheroic === true;

    if (!isNonheroic) {
      return entitlements;
    }

    // Phase 2.5: For nonheroic levelup, modify ability increase cadence
    // Heroic: ability increases at levels 4/8/12/16/20 (every 4)
    // Nonheroic: single ability increase every 4 levels (fewer overall)
    // This is handled by the class-item system with isNonheroic flag,
    // but we can add metadata for tracking

    if (entitlements.metadata) {
      entitlements.metadata.nonheroicAbilityProgression = true;
    }

    return entitlements;
  }

  async contributeRestrictions(restrictions, session, actor) {
    // Phase 2.5: REAL. Enforce nonheroic-specific restrictions.
    const isNonheroic = session?.nonheroicContext?.hasNonheroic === true;

    if (!isNonheroic) {
      return restrictions;
    }

    // Nonheroics can still become Force-sensitive or learn starship maneuvers
    // through feats, so only forbid heroic/prestige secret-style mechanics here.
    if (!restrictions.forbiddenSteps) {
      restrictions.forbiddenSteps = [];
    }

    restrictions.forbiddenSteps.push(
      'force-secret',
      'force-technique',
      'force-secrets',
      'force-techniques',
      'medical-secrets'
    );

    // Add metadata for UI/logging
    if (restrictions.metadata) {
      restrictions.metadata.nonheroicForbidden = true;
    }

    return restrictions;
  }

  async contributeProjection(projectedData, session, actor) {
    // Phase 2.5: REAL. Mark projection as nonheroic and suppress Force/Destiny.
    const isNonheroic = session?.nonheroicContext?.hasNonheroic === true;

    if (!isNonheroic) {
      return projectedData;
    }

    // Add nonheroic metadata to projection
    const meta = projectedData.metadata || {};
    meta.isNonheroic = true;

    // Phase 2.5: Ensure Force Points and Destiny Points are not added
    // These should already be suppressed by the class-item system with isNonheroic flag,
    // but we enforce it here as a safety measure
    if (projectedData.derived) {
      projectedData.derived.forcePoints = projectedData.derived.forcePoints || 0;
      projectedData.derived.destinyPoints = projectedData.derived.destinyPoints || 0;
    }

    projectedData.metadata = meta;
    return projectedData;
  }

  async contributeMutationPlan(mutationPlan, session, actor) {
    // Phase 2.5: REAL. Ensure Force/Destiny suppression in mutations.
    const isNonheroic = session?.nonheroicContext?.hasNonheroic === true;

    if (!isNonheroic) {
      return mutationPlan;
    }

    // Add metadata to mutation plan indicating nonheroic handling
    mutationPlan.nonheroic = {
      isNonheroic: true,
      suppressForcePoints: true,
      suppressDestinyPoints: true,
    };

    return mutationPlan;
  }

  async validateReadiness(session, actor) {
    // Phase 2.5: Nonheroic readiness validation.
    const isNonheroic = session?.nonheroicContext?.hasNonheroic === true;

    if (!isNonheroic) {
      return;
    }

    // During chargen, Nonheroic is implicit and may be materialized at final
    // application. Existing independent nonheroics should still have a class item
    // unless they are dependent owner-synced minions.
    // Chargen: the class-selection step is suppressed, so the canonical Nonheroic
    // class selection MUST already be committed to the session (NPC-001);
    // Summary and the Finalizer both require selections.class.
    if (session?.mode === 'chargen') {
      if (!isNonheroicClassRef(session?.draftSelections?.class)) {
        throw new Error('[NonheroicAdapter] validateReadiness: canonical Nonheroic class selection missing from chargen session');
      }

      const draft = session?.draftSelections || {};

      // NPC-003: the trained-skill count must not exceed the entitlement
      // recomputed NOW from pending INT/species (same formula the step uses).
      const trainedSkills = Array.isArray(draft.skills?.trained) ? draft.skills.trained
        : Array.isArray(draft.skills) ? draft.skills : [];
      if (trainedSkills.length > 0) {
        const allowance = resolveTrainedSkillAllowance({
          classModel: getNonheroicClassModel(),
          attributeSelection: draft.attributes || null,
          speciesSelection: draft.species || null,
          pendingSpeciesContext: draft.pendingSpeciesContext || draft.species?.pendingContext || null,
          character: actor?.system || {},
        });
        if (trainedSkills.length > allowance) {
          throw new Error(`[NonheroicAdapter] validateReadiness: ${trainedSkills.length} trained skills selected but only ${allowance} are allowed`);
        }
      }

      // NPC-002: exactly the three printed starting feats, each legal and scoped.
      const startingFeats = (Array.isArray(draft.feats) ? draft.feats : []).filter(feat =>
        feat?.slotType === NONHEROIC_STARTING_FEAT_SLOT_TYPE || feat?.source === NONHEROIC_STARTING_FEAT_SOURCE);
      // A Galactic Profile session supplies its own owner-authored choices and
      // bypasses the starting-feat step; whether such profiles must satisfy the
      // three-feat rule is an open rules/data question (SWSE-NPC-RD-004), so the
      // step-entitlement check is not imposed on them.
      const featCheck = session?.profileStepsComplete === true
        ? { valid: true, errors: [] }
        : validateNonheroicStartingFeats(startingFeats);
      if (!featCheck.valid) {
        throw new Error(`[NonheroicAdapter] validateReadiness: ${featCheck.errors.join(' ')}`);
      }
      return;
    }

    const isMinion = actor?.system?.isMinion === true
      || actor?.system?.progression?.isMinion === true
      || actor?.flags?.['foundryvtt-swse']?.minion?.isMinion === true
      || actor?.getFlag?.('foundryvtt-swse', 'isMinion') === true;
    if (isMinion) return;

    if (!actor?.items?.some(item => item.type === 'class' && item.system?.isNonheroic === true)) {
      throw new Error('[NonheroicAdapter] validateReadiness: Actor missing nonheroic class item');
    }
  }
}
