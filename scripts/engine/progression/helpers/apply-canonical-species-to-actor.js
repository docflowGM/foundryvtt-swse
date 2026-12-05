/**
 * Canonical Species Materialization Helper
 *
 * PHASE 3: Apply Species Grant Ledger and pending species context to durable actor state.
 *
 * PURPOSE:
 * - Single seam for species application (no split-brain authority)
 * - Materialize pending species context into durable actor gameplay state
 * - Create natural weapons as real actor items
 * - Store structured movement data
 * - Register passive bonuses, feats, rerolls, flags
 * - Ensure idempotence (safe to call repeatedly)
 *
 * CONTRACT:
 * Input: Actor + PendingSpeciesContext (from Phase 2)
 * Output: Durable actor state ready for sheet rendering and gameplay
 * No re-derivation of species mechanics - uses ledger/context as single authority
 *
 * ACTOR SCHEMA CHANGES (from Phase 3):
 * - system.species: string - canonical species name
 * - system.speciesMovement: object - structured movement modes {walk, swim, fly, hover, glide, burrow, climb}
 * - flags.foundryvtt-swse.speciesUuid: string - compendium UUID for re-resolution
 * - flags.foundryvtt-swse.speciesSource: string - content source for audit
 * - flags.foundryvtt-swse.speciesFeatsRequired: number - entitlements ref
 * - flags.foundryvtt-swse.speciesBonusSpeed: number - movement bonus
 * - flags.foundryvtt-swse.speciesTraitIds: array - trait IDs for prerequisites
 * - flags.foundryvtt-swse.speciesTraits: object - trait metadata for visibility
 * - flags.foundryvtt-swse.speciesLanguages: array - species-granted languages
 * - flags.foundryvtt-swse.speciesPassiveBonuses: object - passive bonus registry
 * - flags.foundryvtt-swse.speciesRerolls: array - reroll rights registration
 * - flags.foundryvtt-swse.speciesImmunities: array - immunity metadata { key, label, sourceTrait, notes }
 * - flags.foundryvtt-swse.speciesResistances: array - resistance metadata { key, label, sourceTrait, value, notes }
 *
 * NATURAL WEAPON ITEM FLAGS (identification):
 * - flags.foundryvtt-swse.isNaturalWeapon: true - marks as natural weapon
 * - flags.foundryvtt-swse.speciesGranted: true - species-managed item
 * - flags.foundryvtt-swse.sourceSpecies: string - which species granted it
 * - flags.foundryvtt-swse.alwaysArmed: true - always counts as armed
 * - flags.foundryvtt-swse.autoEquipped: true - auto-equip on materialization
 *
 * ARCHITECTURE:
 * applyCanonicalSpeciesToActor(actor, pendingContext)
 *   ├─ _materializeSpeciesIdentity()
 *   ├─ _materializeAbilities()
 *   ├─ _materializePhysical()
 *   ├─ _materializeMovement()
 *   ├─ _materializeLanguages()
 *   ├─ _materializeEntitlements()
 *   ├─ _materializeNaturalWeapons()
 *   ├─ _materializePassiveBonuses()
 *   ├─ _materializeTraitFlags()
 *   ├─ _materializeRerolls()
 *   ├─ _materializeImmunities()
 *   └─ reconcileSpeciesGrant()   (species-grant-reconciliation.js)
 */

import { SWSELogger } from '/systems/foundryvtt-swse/scripts/utils/logger.js';
import { planSpeciesMovement } from '/systems/foundryvtt-swse/scripts/species/species-movement.js';
import { MANIFEST_FLAG, computeSpeciesGrantKey, reconcileSpeciesGrant } from '/systems/foundryvtt-swse/scripts/species/species-grant-reconciliation.js';
import { swseLogger } from '/systems/foundryvtt-swse/scripts/utils/logger.js';

/**
 * Apply canonical species to actor durably.
 *
 * This is the primary entry point for species materialization.
 * Called from ProgressionFinalizer after species is selected/confirmed.
 *
 * @param {Actor} actor - The actor to materialize species on
 * @param {Object} pendingContext - PendingSpeciesContext from Phase 2
 * @returns {Promise<{success: boolean, mutations: Object, error?: string}>}
 */
export async function applyCanonicalSpeciesToActor(actor, pendingContext) {
  if (!actor) {
    SWSELogger.error('[CanonicalSpecies] applyCanonicalSpeciesToActor called with no actor');
    return { success: false, error: 'No actor provided' };
  }

  if (!pendingContext || !pendingContext.identity?.name) {
    SWSELogger.error('[CanonicalSpecies] applyCanonicalSpeciesToActor called with invalid context');
    return { success: false, error: 'Invalid pending species context' };
  }

  try {
    const mutations = {};

    // PHASE 1: Identity
    const identityMutations = _materializeSpeciesIdentity(actor, pendingContext);
    Object.assign(mutations, identityMutations);

    // PHASE 2: Abilities (racial modifiers)
    const abilityMutations = _materializeAbilities(actor, pendingContext);
    Object.assign(mutations, abilityMutations);

    // PHASE 3: Physical (size, base speed)
    const physicalMutations = _materializePhysical(actor, pendingContext);
    Object.assign(mutations, physicalMutations);

    // PHASE 4: Movement (structured multi-mode)
    const movementMutations = _materializeMovement(actor, pendingContext);
    Object.assign(mutations, movementMutations);

    // PHASE 5: Languages
    const languageMutations = _materializeLanguages(actor, pendingContext);
    Object.assign(mutations, languageMutations);

    // PHASE 5B: Senses (vision, blindsense, scent, etc.)
    const senseMutations = _materializeSenses(actor, pendingContext);
    Object.assign(mutations, senseMutations);

    // PHASE 5C: Environment/Breathing (aquatic, vacuum-adapted, etc.)
    const environmentMutations = _materializeEnvironment(actor, pendingContext);
    Object.assign(mutations, environmentMutations);

    // PHASE 6: Entitlements (feats, bonuses)
    const entitlementMutations = _materializeEntitlements(actor, pendingContext);
    Object.assign(mutations, entitlementMutations);

    // PHASE 7: Trait flags (for prerequisites)
    const flagMutations = _materializeTraitFlags(actor, pendingContext);
    Object.assign(mutations, flagMutations);

    // PHASE 8: Passive bonuses (skill, defense, etc.)
    const passiveMutations = _materializePassiveBonuses(actor, pendingContext);
    Object.assign(mutations, passiveMutations);

    // PHASE 9: Rerolls (durable registration)
    const rerollMutations = _materializeRerolls(actor, pendingContext);
    Object.assign(mutations, rerollMutations);

    // PHASE 9B: Immunities and resistances (metadata-only, no mechanic enforcement)
    const immunityMutations = _materializeImmunities(actor, pendingContext);
    Object.assign(mutations, immunityMutations);

    // PHASE 10: Items (natural weapons + activated species abilities) - async
    const naturalWeaponMutations = await _materializeNaturalWeapons(actor, pendingContext);
    const abilityItemMutations = await _materializeActivatedSpeciesAbilities(actor, pendingContext);
    const itemsToCreate = [
      ...(naturalWeaponMutations.items || []),
      ...(abilityItemMutations.items || [])
    ];
    if (itemsToCreate.length) {
      mutations.itemsToCreate = itemsToCreate;
    }
    if (abilityItemMutations.flags) {
      Object.assign(mutations, abilityItemMutations.flags);
    }

    // PHASE 10B: Conditional species bonus feats with structured requirements are recorded against this grant and
    // granted by SpeciesConditionalGrantResolver once the requirement holds (never unconditionally).
    {
      const grantKeyForFeats = computeSpeciesGrantKey(pendingContext.identity);
      const deferredFeats = (pendingContext.traits || [])
        .filter(t => t.classification === 'grant' && t.source === 'bonusFeat')
        .flatMap(t => t.grants || [])
        .filter(g => g.grantType === 'feat' && g.target && Array.isArray(g.requirements) && g.requirements.length)
        .map(g => ({ name: g.target, requirements: g.requirements.map(r => ({ ...r })), frequency: g.frequency, species: pendingContext.identity.name, grantKey: grantKeyForFeats }));
      mutations['flags.foundryvtt-swse.deferredSpeciesBonusFeats'] = deferredFeats;
    }

    // PHASE 11: Source-aware reconciliation (revoke the previous species/variant grant,
    // never duplicate this one). See species-grant-reconciliation.js.
    const grantKey = computeSpeciesGrantKey(pendingContext.identity);
    const reconciliation = reconcileSpeciesGrant({
      grantKey,
      plan: mutations,
      manifest: actor.flags?.['foundryvtt-swse']?.speciesGrantManifest ?? null,
      actorState: { skills: actor.system?.skills, conBase: actor.system?.attributes?.con?.base },
      items: Array.from(actor.items || []),
      speciesName: pendingContext.identity.name,
      readCurrent: key => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), actor),
    });
    Object.assign(mutations, reconciliation.resets, reconciliation.rewrites);
    if (reconciliation.itemsToCreate.length) mutations.itemsToCreate = reconciliation.itemsToCreate;
    else delete mutations.itemsToCreate;
    if (reconciliation.itemsToDelete.length) mutations.itemsToDelete = reconciliation.itemsToDelete;
    mutations[MANIFEST_FLAG] = reconciliation.manifest;
    if (reconciliation.ambiguousItemIds.length) {
      SWSELogger.warn('[CanonicalSpecies] Kept species-flagged items with ambiguous provenance (not deleted):', reconciliation.ambiguousItemIds);
    }

    SWSELogger.log('[CanonicalSpecies] Species materialization complete:', {
      species: pendingContext.identity.name,
      actorId: actor.id,
      mutationCount: Object.keys(mutations).length,
      itemsToCreate: mutations.itemsToCreate?.length ?? 0,
    });

    return {
      success: true,
      mutations,
    };
  } catch (err) {
    SWSELogger.error('[CanonicalSpecies] Error applying species to actor:', err);
    return {
      success: false,
      error: err.message,
    };
  }
}

/**
 * Materialize species identity (name, source, UUID).
 * PHASE 5: Support custom Near-Human species naming
 * @private
 */
function _materializeSpeciesIdentity(actor, pendingContext) {
  const mutations = {};

  const speciesName = pendingContext.identity.name;
  const speciesSource = pendingContext.identity.source || 'Unknown';
  const selectedVariant = pendingContext.identity.variant || pendingContext.metadata?.selectedVariant || null;

  // Set system.species to canonical name
  mutations['system.species'] = speciesName;

  // Set system.race for backward compatibility
  mutations['system.race'] = speciesName;

  // PHASE 5: Persist custom species name (e.g., Near-Human variants)
  // customName stored in pending context when builder creates package
  if (pendingContext.metadata?.nearHumanCustomization?.customName) {
    mutations['system.speciesCustomName'] = pendingContext.metadata.nearHumanCustomization.customName;
  }

  // Store variant profile, if selected.
  if (selectedVariant?.id) {
    mutations['flags.foundryvtt-swse.speciesVariant'] = selectedVariant;
    mutations['system.speciesVariant'] = selectedVariant;
  }

  // Record which published within-profile option was chosen (restoration / reopening); the racial scores hold its modifiers.
  if (pendingContext.identity?.abilityChoice?.id) {
    mutations['flags.foundryvtt-swse.speciesAbilityChoice'] = { id: pendingContext.identity.abilityChoice.id, label: pendingContext.identity.abilityChoice.label ?? null };
  }

  // Store UUID if available (for later re-resolution)
  if (pendingContext.identity.doc?.uuid) {
    mutations['flags.foundryvtt-swse.speciesUuid'] = pendingContext.identity.doc.uuid;
  }

  // Store full species source for audit/tracing
  mutations['flags.foundryvtt-swse.speciesSource'] = speciesSource;

  const speciesRules = pendingContext.metadata?.speciesRules || pendingContext.ledger?.rules || {};
  const droidBuilder = speciesRules.droidBuilder || pendingContext.metadata?.droidBuilder || null;
  mutations['system.speciesRules'] = {
    primitive: !!speciesRules.primitive,
    suppressedClassProficiencies: speciesRules.suppressedClassProficiencies || [],
    noConstitution: !!speciesRules.noConstitution,
    retainsConstitution: !!speciesRules.retainsConstitution,
    speciesActsAsDroid: !!droidBuilder?.speciesActsAsDroid,
    droidBuilder: droidBuilder || null,
  };

  // Mark droid/cybernetic status if applicable. Shards are droid-shell/cybernetic
  // instead of normal no-CON droids, so keep CON unless the species explicitly says noConstitution.
  if (speciesName.toLowerCase() === 'droid' || speciesName.toLowerCase().includes('droid') || droidBuilder?.speciesActsAsDroid) {
    mutations['system.isDroid'] = !!speciesRules.noConstitution || droidBuilder?.mode === 'replica-droid' || speciesName.toLowerCase() === 'droid';
    mutations['flags.foundryvtt-swse.speciesActsAsDroid'] = true;
  }
  if (speciesRules.noConstitution) {
    mutations['system.attributes.con.base'] = 0;
    mutations['system.attributes.con.racial'] = 0;
    mutations['flags.foundryvtt-swse.noConstitutionFromSpecies'] = true;
  }
  if (speciesRules.retainsConstitution) {
    mutations['flags.foundryvtt-swse.retainsConstitutionInDroidShell'] = true;
  }

  return mutations;
}

/**
 * Materialize ability score modifiers from species.
 * @private
 */
function _materializeAbilities(actor, pendingContext) {
  const mutations = {};

  const abilities = pendingContext.abilities || {};
  for (const [key, value] of Object.entries(abilities)) {
    if (value !== 0) {
      // Store as racial modifier in system.attributes.<key>.racial
      mutations[`system.attributes.${key}.racial`] = value;
    }
  }

  return mutations;
}

/**
 * Materialize physical characteristics (size, base speed).
 * @private
 */
function _materializePhysical(actor, pendingContext) {
  const mutations = {};

  const physical = pendingContext.physical || {};

  // Size
  if (physical.size) {
    mutations['system.size'] = physical.size.toLowerCase();
  }

  // Base speed (walk speed in squares). A species with printed alternate modes but NO printed land speed records that state
  // explicitly (speed null + speciesLandSpeedUnspecified), never 0 and never a default.
  const movementPlan = planSpeciesMovement(physical.movements);
  if (movementPlan.walk) {
    mutations['system.speed'] = movementPlan.walk;
    mutations['system.speciesLandSpeedUnspecified'] = false;
  } else if (movementPlan.landSpeedUnspecified) {
    mutations['system.speed'] = null;
    mutations['system.speciesLandSpeedUnspecified'] = true;
  }

  return mutations;
}

/**
 * Materialize structured movement modes into actor state.
 * Preserves multi-mode movement data beyond flat speed field.
 * @private
 */
function _materializeMovement(actor, pendingContext) {
  const mutations = {};

  const movements = pendingContext.physical?.movements || {};

  // Store structured movement data in system.speciesMovement
  // This preserves walk, swim, fly, hover, glide, burrow, climb separately
  const speciesMovement = {};
  for (const [mode, speed] of Object.entries(movements)) {
    if (speed !== null && speed !== undefined) {
      speciesMovement[mode] = speed;
    }
  }

  if (Object.keys(speciesMovement).length > 0) {
    mutations['system.speciesMovement'] = speciesMovement;
  }

  return mutations;
}

/**
 * Materialize languages granted by species.
 * @private
 */
function _materializeLanguages(actor, pendingContext) {
  const mutations = {};

  const languages = pendingContext.entitlements?.languages || [];
  if (languages.length > 0) {
    // Store in flags for now - sheet integration handles system.languages
    // This marks them as species-granted for later differentiation
    mutations['flags.foundryvtt-swse.speciesLanguages'] = languages;
  }
  const understandOnly = pendingContext.ledger?.languages?.understands || [];
  if (understandOnly.length > 0) {
    mutations['flags.foundryvtt-swse.speciesLanguageRestrictions'] = Object.fromEntries(understandOnly.map(name => [name, 'understand-only']));
  }

  return mutations;
}

/**
 * Materialize senses (darkvision, blindsense, scent, etc.) from species.
 * PHASE 10B: Materialize structured sense rules to durable actor flags.
 * @private
 */
function _materializeSenses(actor, pendingContext) {
  const mutations = {};

  const ledger = pendingContext.ledger || {};
  const senses = ledger.senses || {};

  // Collect all senses (vision and other) and deduplicate
  const allSenses = [];
  const seenKeys = new Set();

  // Process vision senses (darkvision, low-light, etc.)
  for (const sense of senses.vision || []) {
    const key = `${sense.type}|${sense.range}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    allSenses.push({
      type: sense.type,
      range: sense.range ?? null,
      description: sense.description || '',
      sourceTraitId: sense.sourceTraitId || null,
      sourceTraitName: sense.sourceTraitName || null
    });
  }

  // Process other senses (blindsense, scent, tremorsense, etc.)
  for (const sense of senses.other || []) {
    const key = `${sense.type}|${sense.range}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    allSenses.push({
      type: sense.type,
      range: sense.range ?? null,
      description: sense.description || '',
      sourceTraitId: sense.sourceTraitId || null,
      sourceTraitName: sense.sourceTraitName || null
    });
  }

  // Store in flags if any senses exist
  if (allSenses.length > 0) {
    mutations['flags.foundryvtt-swse.speciesSenses'] = allSenses;
  }

  return mutations;
}

/**
 * Materialize environment/breathing traits (aquatic, vacuum-adapted, etc.) from species.
 * PHASE 10C: Materialize structured breathing rules to durable actor flags.
 * @private
 */
function _materializeEnvironment(actor, pendingContext) {
  const mutations = {};

  const ledger = pendingContext.ledger || {};
  const environment = ledger.environment || [];

  if (environment.length > 0) {
    // Normalize entries and deduplicate by breathType
    const deduped = [];
    const seenTypes = new Set();

    for (const env of environment) {
      const breathType = env.type;
      if (seenTypes.has(breathType)) continue;
      seenTypes.add(breathType);

      deduped.push({
        type: env.type,
        immune: env.immune ?? false,
        description: env.description || '',
        sourceTraitId: env.sourceTraitId || null,
        sourceTraitName: env.sourceTraitName || null
      });
    }

    if (deduped.length > 0) {
      mutations['flags.foundryvtt-swse.speciesEnvironment'] = deduped;
    }
  }

  return mutations;
}

/**
 * Materialize entitlements (feats required, bonuses).
 * Phase 10A: also materializes species bonus trained skills (specific grants)
 * and species bonus class skills into durable actor state.
 * @private
 */
function _materializeEntitlements(actor, pendingContext) {
  const mutations = {};

  const entitlements = pendingContext.entitlements || {};

  // featsRequired is computed per RAW (Human gets 2, others get 1, NPC+1, Droid 0)
  // Store this for reference but let progression handle actual feat selection
  if (entitlements.featsRequired !== undefined) {
    mutations['flags.foundryvtt-swse.speciesFeatsRequired'] = entitlements.featsRequired;
  }

  // Bonus speed (if any - movement modes beyond standard 6)
  if (entitlements.bonusSpeed && entitlements.bonusSpeed !== 0) {
    mutations['flags.foundryvtt-swse.speciesBonusSpeed'] = entitlements.bonusSpeed;
  }

  // Phase 10A: Bonus trained skills (specific/always grants).
  // Only wire skills with an explicit target (choice grants are deferred to the UI).
  const traits = pendingContext.traits || [];
  const specificTrainedSkills = traits
    .filter(t => t.classification === 'grant' && t.source === 'bonusTrainedSkill')
    .flatMap(t => t.grants || [])
    .filter(g => g.grantType === 'trainedSkill' && g.frequency === 'always' && g.target);

  for (const grant of specificTrainedSkills) {
    mutations[`system.skills.${grant.target}.trained`] = true;
  }

  // Phase 10A: Bonus class skills (specific/always grants).
  // Store as flags.foundryvtt-swse.speciesBonusClassSkills for downstream consumption
  // and also set system.skills.<key>.classSkill = true on each named skill.
  const bonusClassSkillGrants = traits
    .filter(t => t.classification === 'grant' && t.source === 'bonusClassSkill')
    .flatMap(t => t.grants || [])
    .filter(g => g.grantType === 'classSkill' && g.frequency === 'always' && g.target);

  if (bonusClassSkillGrants.length > 0) {
    const classSkillTargets = bonusClassSkillGrants.map(g => g.target);
    mutations['flags.foundryvtt-swse.speciesBonusClassSkills'] = classSkillTargets;
    for (const skillKey of classSkillTargets) {
      mutations[`system.skills.${skillKey}.classSkill`] = true;
    }
  }

  return mutations;
}

/**
 * Materialize trait flags for prerequisite visibility.
 * Stores species-relevant trait tags as actor flags for prerequisite checks.
 * @private
 */
function _materializeTraitFlags(actor, pendingContext) {
  const mutations = {};

  const traits = pendingContext.traits || [];
  const traitIds = new Set();
  const traitFlags = {};

  // Collect trait identifiers for prerequisite checks
  for (const trait of traits) {
    if (trait.id) {
      traitIds.add(trait.id);
    }
    if (trait.name) {
      // Store trait name for backward compat lookups
      traitFlags[trait.name] = {
        classification: trait.classification,
        id: trait.id,
        type: trait.type,
      };
    }
  }

  const speciesRules = pendingContext.metadata?.speciesRules || pendingContext.ledger?.rules || {};
  if (speciesRules.primitive) {
    traitIds.add('primitive');
    traitFlags.Primitive = {
      classification: 'restriction',
      id: 'primitive',
      type: 'special',
    };
    mutations['flags.foundryvtt-swse.primitiveSpecies'] = true;
    mutations['flags.foundryvtt-swse.suppressedClassProficiencies'] = speciesRules.suppressedClassProficiencies || [];
  }
  if (speciesRules.droidBuilder) {
    traitIds.add('droid-builder-required');
    mutations['flags.foundryvtt-swse.droidBuilderSpecies'] = speciesRules.droidBuilder;
  }

  // Store all trait IDs for prerequisite visibility
  if (traitIds.size > 0) {
    mutations['flags.foundryvtt-swse.speciesTraitIds'] = Array.from(traitIds);
  }

  // Store trait metadata
  if (Object.keys(traitFlags).length > 0) {
    mutations['flags.foundryvtt-swse.speciesTraits'] = traitFlags;
  }

  return mutations;
}

/**
 * Materialize passive bonuses from species traits.
 * Skill bonuses, defense bonuses, etc.
 * @private
 */
function _materializePassiveBonuses(actor, pendingContext) {
  const mutations = {};

  const traits = pendingContext.traits || [];
  const passiveBonuses = {};

  // Extract passive bonuses from trait classifications.
  // trait.passive is an array of bonus entries (one trait may grant multiple bonuses).
  for (const trait of traits) {
    if (trait.classification === 'bonus' && Array.isArray(trait.passive)) {
      for (const passive of trait.passive) {
        const bonusKey = `${passive.target}`;
        if (!passiveBonuses[bonusKey]) {
          passiveBonuses[bonusKey] = [];
        }
        passiveBonuses[bonusKey].push({
          value: passive.value,
          type: passive.bonusType,
          trait: trait.name,
          conditions: passive.conditions,
        });
      }
    }
  }

  // Store passive bonuses for sheet/calculators to consume
  if (Object.keys(passiveBonuses).length > 0) {
    mutations['flags.foundryvtt-swse.speciesPassiveBonuses'] = passiveBonuses;
  }

  return mutations;
}

/**
 * Materialize reroll rights as durable actor metadata.
 * @private
 */
function _materializeRerolls(actor, pendingContext) {
  const mutations = {};

  const traits = pendingContext.traits || [];
  const rerolls = [];

  // Extract reroll mechanics from traits
  for (const trait of traits) {
    if (trait.classification === 'reroll' && trait.rerolls) {
      for (const reroll of trait.rerolls) {
        rerolls.push({
          scope: reroll.scope,
          target: reroll.target,
          frequency: reroll.frequency,
          outcome: reroll.outcome,
          sourceTraitName: trait.name,
          sourceTraitId: trait.id,
        });
      }
    }
  }

  // Store reroll registry for roll hooks to consume
  if (rerolls.length > 0) {
    mutations['flags.foundryvtt-swse.speciesRerolls'] = rerolls;
  }

  return mutations;
}

/**
 * Materialize species immunities and resistances as durable actor flags.
 *
 * Phase 10G: Metadata-only. Writes flags.foundryvtt-swse.speciesImmunities and
 * flags.foundryvtt-swse.speciesResistances. No mechanic enforcement — these flags
 * exist for GM visibility, sheet display, and future consumer integration.
 *
 * Normalized entry schema:
 *   immune:    { key, label, sourceTrait, notes }
 *   resistant: { key, label, sourceTrait, value, notes }
 *
 * Balosar "Toxic Resistance" stays as a passive bonus (+5 Fortitude vs Poisons/
 * Toxic Atmospheres) handled by the passive bonus pipeline — NOT an immunity here.
 * @private
 */
function _materializeImmunities(actor, pendingContext) {
  const mutations = {};
  const ledger = pendingContext.ledger || {};
  const ledgerImmunities = ledger.immunities || {};

  const immune = Array.isArray(ledgerImmunities.immune) ? ledgerImmunities.immune : [];
  const resistant = Array.isArray(ledgerImmunities.resistant) ? ledgerImmunities.resistant : [];

  // Deduplicate by key, keeping first occurrence
  const dedupedImmune = [];
  const seenImmuneKeys = new Set();
  for (const entry of immune) {
    if (!entry?.key || seenImmuneKeys.has(entry.key)) continue;
    seenImmuneKeys.add(entry.key);
    dedupedImmune.push({
      key: entry.key,
      label: entry.label || entry.key,
      sourceTrait: entry.sourceTrait || null,
      notes: entry.notes || ''
    });
  }

  const dedupedResistant = [];
  const seenResistantKeys = new Set();
  for (const entry of resistant) {
    const dedupeKey = `${entry?.key}|${entry?.sourceTrait}`;
    if (!entry?.key || seenResistantKeys.has(dedupeKey)) continue;
    seenResistantKeys.add(dedupeKey);
    dedupedResistant.push({
      key: entry.key,
      label: entry.label || entry.key,
      sourceTrait: entry.sourceTrait || null,
      value: entry.value ?? null,
      notes: entry.notes || ''
    });
  }

  if (dedupedImmune.length > 0) {
    mutations['flags.foundryvtt-swse.speciesImmunities'] = dedupedImmune;
  }
  if (dedupedResistant.length > 0) {
    mutations['flags.foundryvtt-swse.speciesResistances'] = dedupedResistant;
  }

  return mutations;
}

/**
 * Create natural weapons from species as real actor items.
 * These are materialized as weapon items marked with species-granted flag.
 * @private
 */
async function _materializeNaturalWeapons(actor, pendingContext) {
  const itemsToCreate = [];
  const ledger = pendingContext.ledger || {};
  const naturalWeapons = ledger.naturalWeapons || [];

  for (const nw of naturalWeapons) {
    const itemData = {
      name: nw.name || 'Natural Weapon',
      type: 'weapon',
      system: {
        category: nw.category || 'melee',
        type: nw.type || 'simple melee weapon',
        damage: {
          formula: nw.damage?.formula || '1d4',
          type: nw.damage?.type || 'bludgeoning',
        },
        attackAbility: nw.attackAbility || 'str',
        properties: nw.properties || {},
        // Printed riders, expressed in the weapon item's existing vocabulary (same fields the unarmed strike uses).
        ...(nw.properties?.noProvokeOpportunity ? {
          provokesOpportunityAttack: false,
          noProvokeOpportunity: true,
          attackOptions: { noProvokeOpportunity: true },
        } : {}),
        ...(nw.properties?.proficiencyGroup ? { proficiency: nw.properties.proficiencyGroup, weaponGroup: nw.properties.proficiencyGroup } : {}),
        // Mark as species-granted
        source: 'species-natural-weapon',
      },
      flags: {
        'foundryvtt-swse': {
          isNaturalWeapon: true,
          speciesGranted: true,
          sourceSpecies: pendingContext.identity.name,
          alwaysArmed: nw.properties?.alwaysArmed ?? true,
          autoEquipped: true,
        },
      },
    };

    itemsToCreate.push(itemData);
  }

  return { items: itemsToCreate };
}


/**
 * Create activated species abilities as actor-owned combat-action items.
 * These items are the sheet/runtime bridge for Bellow, Confusion, Shapeshift,
 * Energy Surge, Force Blast, Pacifism, Pheromones, Startle, and future
 * case-by-case species abilities.
 * @private
 */
async function _materializeActivatedSpeciesAbilities(actor, pendingContext) {
  const ledger = pendingContext.ledger || {};
  const abilities = Array.isArray(ledger.activeSpeciesAbilities) ? ledger.activeSpeciesAbilities : [];
  const itemsToCreate = [];
  const reactionKeys = [];
  const flags = {};

  for (const ability of abilities) {
    if (!ability?.id) continue;
    const abilityId = _slugifySpeciesAbility(ability.id);
    if (abilityId === 'rage') {
      flags['flags.foundryvtt-swse.hasRage'] = true;
      flags['flags.foundryvtt-swse.rageUnlocked'] = true;
    }
    const actionType = String(ability.actionType || 'standard').toLowerCase().replace(/_/g, '-');
    const itemData = {
      name: ability.name || abilityId,
      type: 'combat-action',
      system: {
        description: ability.description || '',
        source: `Species: ${pendingContext.identity?.name || ability.sourceSpecies || 'Unknown'}`,
        actionType,
        actionCost: _actionCostForSpeciesAbility(actionType),
        executionModel: 'species-activated-ability',
        uses: ability.uses || null,
        speciesAbility: {
          ...ability,
          id: abilityId,
          actionType,
          sourceSpecies: ability.sourceSpecies || pendingContext.identity?.name || ''
        },
        specialAbility: {
          id: abilityId,
          name: ability.name || abilityId,
          sourceType: 'species',
          sourceName: ability.sourceSpecies || pendingContext.identity?.name || '',
          grantType: 'species',
          category: ability.category || 'species-utility',
          automation: 'species-activated-ability',
          description: ability.description || ''
        }
      },
      flags: {
        'foundryvtt-swse': {
          isSpeciesAbility: true,
          speciesGranted: true,
          sourceSpecies: ability.sourceSpecies || pendingContext.identity?.name || '',
          sourceTrait: ability.sourceTrait || ability.name || ability.id,
          speciesAbilityId: abilityId,
          speciesAbilityCategory: ability.category || 'species-utility',
          speciesAbilityTrigger: ability.trigger || null,
          autoEquipped: true
        }
      }
    };

    if (actionType === 'reaction') {
      reactionKeys.push(`species:${abilityId}`);
    }

    itemsToCreate.push(itemData);
  }

  if (abilities.length) flags['flags.foundryvtt-swse.activeSpeciesAbilities'] = abilities;
  if (reactionKeys.length) flags['flags.foundryvtt-swse.speciesReactionKeys'] = reactionKeys;
  return { items: itemsToCreate, flags };
}

function _actionCostForSpeciesAbility(actionType) {
  const cost = { standard: 0, move: 0, swift: 0 };
  switch (actionType) {
    case 'full-round':
      cost.standard = 1;
      cost.move = 1;
      cost.swift = 1;
      break;
    case 'standard':
      cost.standard = 1;
      break;
    case 'move':
      cost.move = 1;
      break;
    case 'swift':
      cost.swift = 1;
      break;
    case 'reaction':
    case 'free':
    default:
      break;
  }
  return cost;
}

function _slugifySpeciesAbility(value) {
  return String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/**
 * Export for testing/audit: get all species mutations that would be applied
 */
export async function getSpeciesMutationPlan(actor, pendingContext) {
  const result = await applyCanonicalSpeciesToActor(actor, pendingContext);
  if (result.success) {
    return result.mutations;
  }
  throw new Error(result.error);
}
