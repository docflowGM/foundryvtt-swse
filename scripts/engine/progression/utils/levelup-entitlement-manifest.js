/**
 * Level-Up Entitlement Manifest
 *
 * Receiving-dock authority for one level-up event. This helper is read-only:
 * it compiles what RAW says the selected level should grant before the
 * finalizer materializes anything onto the actor.
 */

import {
  BASE_CLASS_IDS,
  buildLevelUpEventContext,
  getClassLevelProgressionEntry,
  normalizeClassKey,
} from './levelup-event-context.js';
import { resolveClassModel } from './class-resolution.js';
import { ProgressionRules } from '../ProgressionRules.js';
import { ProgressionContentAuthority } from '../content/progression-content-authority.js';
import TalentCadenceEngine from '../talents/talent-cadence-engine.js';
import { AbilityEngine } from '../../abilities/AbilityEngine.js';
import { FeatEngine } from '../feats/feat-engine.js';
import { CANONICAL_WEAPON_PROFICIENCY_ID, ownedWeaponGroups, startingFeatWeaponGroup } from '../../feats/legacy-weapon-proficiency-alias.js';
import { SWSELogger } from '../../../utils/logger.js';
import { KNOWLEDGE_SKILL_KEYS, isKnowledgeWildcard, skillDisplayLabel } from '/systems/foundryvtt-swse/scripts/utils/skill-normalization.js';

const CHOICE_TYPES = Object.freeze({
  feat_choice: 'classFeatChoices',
  talent_choice: 'talentChoices',
  share_talent_choice: 'shareTalentChoices',
  force_power_choice: 'forcePowerChoices',
  force_secret_choice: 'forceSecretChoices',
  force_technique_choice: 'forceTechniqueChoices',
  medical_secret_choice: 'medicalSecretChoices',
  starship_maneuver_choice: 'starshipManeuverChoices',
});

const NON_MATERIALIZED_FEATURES = new Set([
  'defense bonuses',
  'defense bonus',
  'starting feats',
]);

const RAW_CORE_CLASS_STARTING_FEATS = Object.freeze({
  jedi: [
    'Force Sensitivity',
    'Weapon Proficiency (Lightsabers)',
    'Weapon Proficiency (Simple Weapons)',
  ],
  noble: [
    'Linguist',
    'Weapon Proficiency (Pistols)',
    'Weapon Proficiency (Simple Weapons)',
  ],
  scoundrel: [
    'Point-Blank Shot',
    'Weapon Proficiency (Pistols)',
    'Weapon Proficiency (Simple Weapons)',
  ],
  scout: [
    'Shake It Off',
    'Weapon Proficiency (Pistols)',
    'Weapon Proficiency (Rifles)',
    'Weapon Proficiency (Simple Weapons)',
  ],
  soldier: [
    'Armor Proficiency (Light)',
    'Armor Proficiency (Medium)',
    'Weapon Proficiency (Pistols)',
    'Weapon Proficiency (Rifles)',
    'Weapon Proficiency (Simple Weapons)',
  ],
});

function normalizeName(value) {
  return String(value?.name || value?.label || value || '')
    .trim()
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function featureType(feature) {
  return String(feature?.type || feature?.kind || '')
    .trim()
    .toLowerCase();
}

function featureQuantity(feature) {
  return Math.max(1, Number(feature?.value ?? feature?.quantity ?? feature?.count ?? 1) || 1);
}

function classSkillEntriesFromClass(model, source = 'class') {
  const className = model?.name || model?.className || model?.id || 'Class';
  const classId = normalizeClassKey(model);
  const skills = model?.classSkills || model?.system?.classSkills || model?.system?.class_skills || [];
  return (Array.isArray(skills) ? skills : [])
    // "Knowledge(all skills, taken individually)" is seven class skills, not one unknown skill.
    .flatMap(skill => (isKnowledgeWildcard(skill) ? KNOWLEDGE_SKILL_KEYS.map(key => ({ key, name: skillDisplayLabel(key) })) : [skill]))
    .map(skill => {
      const resolved = ProgressionContentAuthority.resolveSkill?.(skill) || null;
      const id = String(resolved?.id || resolved?._id || skill?.id || skill?._id || skill?.key || skill?.name || skill || '').trim();
      const key = String(resolved?.key || resolved?.id || resolved?._id || skill?.key || id || '').trim();
      if (!id || !key) return null;
      return {
        id,
        key,
        name: resolved?.name || resolved?.label || skill?.name || skill?.label || String(skill),
        classId,
        className,
        source,
      };
    })
    .filter(Boolean);
}

function actorClassItems(actor) {
  return actor?.items?.filter?.(item => item?.type === 'class') || [];
}

/** Class skills granted by the first class. Level-up reads them from the manifest instead. */
export function getStartingClassSkillEntries(selectedClass) {
  const model = resolveClassModel(selectedClass) || (selectedClass && typeof selectedClass === 'object' ? selectedClass : null);
  return model ? classSkillEntriesFromClass(model, 'selected-class') : [];
}

function getOwnedClassSkillEntries(actor, selectedClassModel = null) {
  const byKey = new Map();
  for (const item of actorClassItems(actor)) {
    const model = resolveClassModel(item) || item;
    for (const entry of classSkillEntriesFromClass(model, 'owned-class')) {
      if (!byKey.has(entry.id)) byKey.set(entry.id, entry);
    }
  }
  if (selectedClassModel) {
    for (const entry of classSkillEntriesFromClass(selectedClassModel, 'selected-class')) {
      if (!byKey.has(entry.id)) byKey.set(entry.id, entry);
    }
  }
  return Array.from(byKey.values());
}

function normalizeStartingFeature(feature, classModel) {
  // A trailing "*" marks a conditional grant; its prerequisites come from the feat record itself.
  const name = String(feature?.name || feature?.label || feature || '').trim().replace(/\*$/, '');
  if (!name) return null;
  // One canonical Weapon Proficiency feat; the starting option is that feat with a fixed group.
  const group = startingFeatWeaponGroup(name);
  return {
    id: group ? `${CANONICAL_WEAPON_PROFICIENCY_ID}::${group}` : (feature?.id || feature?._id || feature?.slug || name),
    name,
    weaponGroup: group,
    type: 'feat',
    sourceType: 'multiclass-starting-feat',
    classId: normalizeClassKey(classModel),
    className: classModel?.name || classModel?.className || null,
    system: {
      ...(feature?.system || {}),
      sourceType: 'class',
      grantedByClass: true,
      multiclassStartingFeat: true,
      locked: true,
      choiceEditable: false,
      ...(group ? {
        canonicalFeatId: CANONICAL_WEAPON_PROFICIENCY_ID,
        startingFeatLabel: name,
        selectedChoice: { group, value: group, label: name.replace(/^.*\((.*)\)$/, '$1') },
      } : {}),
    },
  };
}

function getRawCoreStartingFeatureFallbacks(classModel) {
  const classKey = normalizeClassKey(classModel);
  const nameKey = normalizeName(classModel).replace(/\s+/g, '_');
  const key = RAW_CORE_CLASS_STARTING_FEATS[classKey] ? classKey : nameKey;
  if (!BASE_CLASS_IDS.includes(key)) return [];
  return (RAW_CORE_CLASS_STARTING_FEATS[key] || []).map(name => ({
    id: name,
    name,
    type: 'starting_feat',
  }));
}

function getStartingFeatOptions(classModel) {
  const startingFeatures = classModel?.startingFeatures || classModel?.system?.starting_features || classModel?.system?.startingFeatures || [];
  const sourceFeatures = [
    ...(Array.isArray(startingFeatures) ? startingFeatures : []),
    ...getRawCoreStartingFeatureFallbacks(classModel),
  ];
  const byName = new Map();
  for (const feature of sourceFeatures) {
    const type = featureType(feature);
    const name = normalizeName(feature).replace(/\*$/, '');
    if (!name || NON_MATERIALIZED_FEATURES.has(name) || name === 'talent') continue;
    const isStartingFeatType = type === 'feat'
      || type === 'proficiency'
      || type === 'feat_grant'
      || type === 'starting_feat'
      || type === 'class_feature'
      || !type;
    if (!isStartingFeatType) continue;
    const normalized = normalizeStartingFeature(feature, classModel);
    if (normalized && !byName.has(name)) byName.set(name, normalized);
  }
  return Array.from(byName.values());
}

function isMaterializedAutomaticFeature(feature) {
  const type = featureType(feature);
  const name = normalizeName(feature);
  if (!name || NON_MATERIALIZED_FEATURES.has(name)) return false;
  if (type.endsWith('_choice') || type === 'feat_choice' || type === 'talent_choice') return false;
  if (type === 'feat_grant') return false;
  return ['class_feature', 'scaling_feature', 'special_ability', 'feature', 'grant'].includes(type);
}

function normalizeAutomaticFeature(feature, classModel, context) {
  const name = feature?.name || feature?.label || String(feature || '').trim();
  if (!name || !isMaterializedAutomaticFeature(feature)) return null;
  const type = featureType(feature) || 'class_feature';
  return {
    id: feature?.id || feature?._id || feature?.slug || `${normalizeClassKey(classModel)}-${context.selectedClassNextLevel}-${name}`,
    name,
    type: 'feat',
    featureType: type,
    classId: context.selectedClassId,
    className: context.selectedClassName || classModel?.name || null,
    classLevel: context.selectedClassNextLevel,
    characterLevel: context.enteringLevel,
    system: {
      ...(feature?.system || {}),
      description: feature?.description || feature?.details || feature?.text || '',
      sourceType: 'class-feature',
      classFeature: true,
      autoGranted: true,
      grantedByClass: true,
      grantedClassLevel: context.selectedClassNextLevel,
      progressionFeatureType: type,
      value: feature?.value ?? feature?.rank ?? null,
      featureKey: feature?.featureKey || null,
      unit: feature?.unit || null,
      locked: true,
      choiceEditable: false,
    },
  };
}

function countChoices(features = []) {
  const counts = {
    classFeatChoices: 0,
    talentChoices: 0,
    shareTalentChoices: 0,
    forcePowerChoices: 0,
    forceSecretChoices: 0,
    forceTechniqueChoices: 0,
    medicalSecretChoices: 0,
    starshipManeuverChoices: 0,
  };
  for (const feature of features || []) {
    const key = CHOICE_TYPES[featureType(feature)];
    if (!key) continue;
    counts[key] += featureQuantity(feature);
  }
  return counts;
}

function actorItems(actor) {
  const items = actor?.items?.contents || actor?.items || [];
  return Array.isArray(items) ? items : Array.from(items || []);
}

function isMulticlassStartingFeatSelection(entry) {
  const source = normalizeName(
    entry?.source
    || entry?.slotType
    || entry?.levelupGrantKind
    || entry?.system?.sourceType
    || ''
  );
  return entry?.system?.multiclassStartingFeat === true
    || entry?.multiclassStartingFeat === true
    || source.includes('multiclass')
    || source.includes('starting feat');
}

function isRepeatableFeat(candidate) {
  const system = candidate?.system || {};
  if (candidate?.repeatable === true || system.repeatable === true || system.canRepeat === true || system.allowDuplicates === true) return true;
  const key = normalizeName(candidate);
  return (Array.isArray(FeatEngine.repeatables) ? FeatEngine.repeatables : [])
    .some(name => normalizeName(name) === key);
}

function actorOwnsNonrepeatableFeat(actor, candidate) {
  if (isRepeatableFeat(candidate)) return false;
  const key = normalizeName(candidate);
  return actorItems(actor).some(item => item?.type === 'feat' && normalizeName(item) === key);
}

function buildStartingFeatPendingContext(progressionSession, startingFeatOptions = []) {
  const draft = progressionSession?.draftSelections || {};
  const poolNames = new Set(startingFeatOptions.map(option => normalizeName(option)).filter(Boolean));
  const selectedFeats = (Array.isArray(draft.feats) ? draft.feats : [])
    .filter(entry => !isMulticlassStartingFeatSelection(entry) && !poolNames.has(normalizeName(entry)));

  const rawSkills = draft.skills || {};
  const selectedSkills = Array.isArray(rawSkills)
    ? rawSkills
    : Array.isArray(rawSkills?.trained)
      ? rawSkills.trained.map(key => ({ key }))
      : Object.entries(rawSkills || {})
        .filter(([, value]) => value === true || value?.trained === true)
        .map(([key]) => ({ key }));

  return {
    ...draft,
    selectedClass: draft.class || progressionSession?.getSelection?.('class') || null,
    selectedFeats,
    selectedTalents: Array.isArray(draft.talents) ? draft.talents : [],
    selectedSkills,
    pendingSpeciesContext: draft.pendingSpeciesContext || null,
  };
}

function evaluateStartingFeatOptions(actor, progressionSession, startingFeatOptions = []) {
  const pending = buildStartingFeatPendingContext(progressionSession, startingFeatOptions);
  const available = [];
  const assessments = [];

  // Groups already held: the actor's own entitlements plus earlier picks in this session (never the offered pool itself).
  const heldGroups = ownedWeaponGroups(actor);
  for (const entry of pending.selectedFeats) {
    const choice = entry?.system?.selectedChoice ?? entry?.selectedChoice;
    const group = choice?.group || (typeof choice === 'string' ? choice : null) || startingFeatWeaponGroup(entry?.name);
    if (group) heldGroups.add(group);
  }

  for (const option of startingFeatOptions) {
    const resolved = ProgressionContentAuthority.resolveFeat?.(option.weaponGroup ? CANONICAL_WEAPON_PROFICIENCY_ID : (option?.id || option?.name))
      || ProgressionContentAuthority.resolveFeat?.(option?.name)
      || null;
    if (!resolved) {
      assessments.push({
        name: option?.name || option?.id || 'Unknown Feat',
        legal: false,
        reason: 'feat-catalog-entry-unavailable',
      });
      continue;
    }

    const candidate = {
      ...option,
      ...resolved,
      name: option.weaponGroup ? option.name : (resolved.name || option.name),
      type: 'feat',
      system: {
        ...(resolved?.system || {}),
        ...(option?.system || {}),
      },
    };

    if (option.weaponGroup ? heldGroups.has(option.weaponGroup) : actorOwnsNonrepeatableFeat(actor, candidate)) {
      assessments.push({
        name: candidate.name,
        legal: false,
        reason: 'already-owned',
      });
      continue;
    }

    const assessment = AbilityEngine.evaluateAcquisition(actor, candidate, pending) || {};
    const legal = assessment.legal === true;
    assessments.push({
      name: candidate.name,
      legal,
      reason: legal
        ? null
        : (assessment.blockingReasons?.[0] || assessment.missingPrereqs?.[0] || 'prerequisites-not-met'),
    });
    if (legal) available.push(option);
  }

  SWSELogger.debug('[MulticlassStartingFeat] options', { held: [...heldGroups], assessments });

  return { available, assessments };
}

export function buildLevelUpEntitlementManifest(actor, progressionSession = null, options = {}) {
  const selectedClass = options.selectedClass || progressionSession?.getSelection?.('class') || progressionSession?.draftSelections?.class || null;
  const classModel = resolveClassModel(selectedClass) || selectedClass || null;
  const context = buildLevelUpEventContext(actor, progressionSession, { selectedClass });
  const levelEntry = getClassLevelProgressionEntry(classModel, context.selectedClassNextLevel) || {};
  const features = Array.isArray(levelEntry.features) ? levelEntry.features : [];
  const choices = countChoices(features);
  const startingFeatOptions = getStartingFeatOptions(classModel);
  const baseMulticlassStartingFeatRequired = context.isNewBaseClass
    && startingFeatOptions.length > 0
    && ProgressionRules.multiclassFullStartingFeatsEnabled?.() !== true;
  const selectedStartingFeat = (Array.isArray(progressionSession?.draftSelections?.feats)
    ? progressionSession.draftSelections.feats
    : []).find(isMulticlassStartingFeatSelection) || null;
  const startingFeatEvaluation = baseMulticlassStartingFeatRequired
    ? evaluateStartingFeatOptions(actor, progressionSession, startingFeatOptions)
    : { available: [], assessments: [] };
  const multiclassStartingFeatWaived = baseMulticlassStartingFeatRequired
    && !selectedStartingFeat
    && startingFeatEvaluation.available.length === 0
    // Content that failed to resolve is a load problem, not an ineligible character: never waive on it.
    && !startingFeatEvaluation.assessments.some(entry => entry.reason === 'feat-catalog-entry-unavailable');
  const multiclassStartingFeatRequired = baseMulticlassStartingFeatRequired
    && !multiclassStartingFeatWaived;

  const automaticClassFeatures = features
    .map(feature => normalizeAutomaticFeature(feature, classModel, context))
    .filter(Boolean);

  const classSkills = getOwnedClassSkillEntries(actor, classModel);
  const enteringLevel = Number(context.enteringLevel || 0) || 0;
  const abilityIncreaseCount = enteringLevel > 1 && enteringLevel % 4 === 0 ? 2 : 0;
  const generalFeatCount = enteringLevel > 1 && enteringLevel % 3 === 0 ? 1 : 0;
  const heroicTalentCount = enteringLevel >= 1 && TalentCadenceEngine.grantsHeroicTalent(enteringLevel) ? 1 : 0;

  return {
    kind: 'swse-level-up-entitlement-manifest',
    version: 3,
    context,
    classId: context.selectedClassId,
    className: context.selectedClassName,
    classLevel: context.selectedClassNextLevel,
    characterLevel: context.enteringLevel,
    classType: context.selectedClassType,
    isNewBaseClass: !!context.isNewBaseClass,
    isNewPrestigeClass: !!context.isNewPrestigeClass,
    levelFeatures: features,
    choices,
    generalFeat: {
      required: generalFeatCount > 0,
      count: generalFeatCount,
    },
    heroicTalent: {
      required: heroicTalentCount > 0,
      count: heroicTalentCount,
      reason: heroicTalentCount > 0 ? `Heroic level ${enteringLevel}` : null,
    },
    abilityIncreases: {
      required: abilityIncreaseCount > 0,
      count: abilityIncreaseCount,
      distinct: true,
      reason: abilityIncreaseCount > 0 ? `Character level ${enteringLevel}` : null,
    },
    multiclassStartingFeat: {
      required: multiclassStartingFeatRequired,
      count: multiclassStartingFeatRequired ? 1 : 0,
      options: startingFeatOptions,
      availableOptions: startingFeatEvaluation.available,
      optionAssessments: startingFeatEvaluation.assessments,
      selected: selectedStartingFeat,
      waived: multiclassStartingFeatWaived,
      waiverReason: multiclassStartingFeatWaived ? 'no-legal-starting-feats' : null,
      source: startingFeatOptions.length ? 'raw-core-class-starting-feats' : null,
    },
    automaticClassFeatures,
    classSkills,
  };
}

export function getManifestStartingFeatNameSet(manifest) {
  return new Set((manifest?.multiclassStartingFeat?.options || [])
    .map(option => normalizeName(option?.name || option?.id))
    .filter(Boolean));
}

export function normalizeManifestName(value) {
  return normalizeName(value);
}

export default {
  buildLevelUpEntitlementManifest,
  getManifestStartingFeatNameSet,
  normalizeManifestName,
};