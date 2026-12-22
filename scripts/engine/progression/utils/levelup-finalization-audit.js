/**
 * Level-Up Finalization Audit
 *
 * Validation companion for the receiving-dock manifest.  The manifest says
 * what RAW says this level-up event owes.  This helper verifies two things:
 *
 * 1. Required choices were actually selected before finalization.
 * 2. The actor/plan contains the materialized receipts after finalization.
 *
 * It is intentionally future-actor oriented.  It does not preserve legacy
 * malformed data; it fails loudly when the level-up pipeline would produce an
 * incomplete character.
 */

import { chosenSkillsForFeat, skillIdentity } from '../feats/feat-shape.js';

const FORCE_ARRAY_KEYS = Object.freeze([
  ['forcePowers', 'Force power'],
  ['forceSecrets', 'Force secret'],
  ['forceTechniques', 'Force technique'],
  ['medicalSecrets', 'Medical secret'],
  ['starshipManeuvers', 'Starship maneuver'],
]);

function normalizeText(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function compactKey(value) {
  return normalizeText(value).replace(/\s+/g, '');
}

function asArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function entryName(entry) {
  return String(
    entry?.name
    || entry?.label
    || entry?.title
    || entry?.id
    || entry?._id
    || entry?.slug
    || entry?.system?.name
    || entry?.system?.canonicalName
    || (typeof entry === 'string' ? entry : '')
  ).trim();
}

function selectionArray(progressionSession, key) {
  const value = progressionSession?.draftSelections?.[key];
  return Array.isArray(value) ? value : [];
}

function countSelectionEntries(entries) {
  return entries.reduce((sum, entry) => sum + Math.max(1, Number(entry?.count || entry?.quantity || 1) || 1), 0);
}

function isGeneralFeatSelection(entry) {
  const slot = normalizeText(entry?.slotType || entry?.source || entry?.selectionKey || entry?.system?.sourceType);
  const kind = normalizeText(entry?.levelupGrantKind || entry?.system?.levelupGrantKind);
  if (kind.includes('multiclass')) return false;
  return !slot || slot === 'heroic' || slot === 'general' || slot.includes('general');
}

function isClassFeatSelection(entry) {
  const slot = normalizeText(entry?.slotType || entry?.source || entry?.selectionKey || entry?.system?.sourceType);
  const kind = normalizeText(entry?.levelupGrantKind || entry?.system?.levelupGrantKind);
  if (kind.includes('multiclass')) return false;
  return slot === 'class' || slot.includes('class feat') || slot === 'bonus feat';
}

function isMulticlassStartingFeatSelection(entry) {
  const source = normalizeText(entry?.source || entry?.slotType || entry?.levelupGrantKind || entry?.system?.sourceType);
  return entry?.system?.multiclassStartingFeat === true
    || entry?.multiclassStartingFeat === true
    || source.includes('multiclass')
    || source.includes('starting feat');
}

function selectionNames(entries) {
  return asArray(entries).map(entryName).filter(Boolean);
}

function identityCandidates(entry) {
  if (!entry) return [];
  const values = [
    entry?.id,
    entry?._id,
    entry?.uuid,
    entry?.slug,
    entry?.internalId,
    entry?.selectionId,
    entry?.techniqueId,
    entry?.secretId,
    entry?.powerId,
    entry?.baseTechniqueId,
    entry?.baseSecretId,
    entry?.sourceId,
    entry?.system?.id,
    entry?.system?._id,
    entry?.system?.slug,
    entry?.system?.selectionId,
    entry?.system?.sourceId,
    entry?.system?.acquisition?.selectionId,
    entry?.flags?.['foundryvtt-swse']?.progression?.selectionId,
    entry?.flags?.core?.sourceId,
  ];
  const name = entryName(entry);
  if (name) values.push(name);
  return Array.from(new Set(values.map(compactKey).filter(Boolean)));
}

function itemNames(actor, extraItems = []) {
  const actorItems = Array.from(actor?.items || []);
  const plannedItems = asArray(extraItems);
  return [...actorItems, ...plannedItems].map(item => {
    const identities = identityCandidates(item);
    const nameKey = compactKey(entryName(item));
    if (nameKey && !identities.includes(nameKey)) identities.push(nameKey);
    return {
      item,
      name: entryName(item),
      key: nameKey,
      identities,
      type: normalizeText(item?.type).replace(/\s+/g, ''),
      systemType: normalizeText(item?.system?.sourceType || item?.system?.progressionType || item?.system?.executionModel),
    };
  });
}

function plannedItemCandidates(mutationPlan) {
  return [
    ...asArray(mutationPlan?.add?.items),
    ...asArray(mutationPlan?.create?.items),
    ...asArray(mutationPlan?.itemGrants),
  ];
}

function hasActorItemNamed(actor, expectedName, expectedKinds = [], expectedRefs = [], mutationPlan = null) {
  const expectedKeys = Array.from(new Set([
    compactKey(expectedName),
    ...asArray(expectedRefs).map(compactKey),
  ].filter(Boolean)));
  if (!expectedKeys.length) return true;
  const kinds = expectedKinds.map(kind => normalizeText(kind).replace(/\s+/g, '')).filter(Boolean);
  const extraItems = plannedItemCandidates(mutationPlan);
  return itemNames(actor, extraItems).some(entry => {
    if (kinds.length && !(kinds.includes(entry.type) || kinds.some(kind => entry.systemType.includes(kind)))) return false;
    return expectedKeys.some(key => entry.identities.includes(key));
  });
}

function hasClassLevel(actor, manifest) {
  const expectedId = compactKey(manifest?.classId || manifest?.className);
  const expectedLevel = Number(manifest?.classLevel || 0) || 0;
  const classLevels = actor?.system?.progression?.classLevels || [];
  if (Array.isArray(classLevels)) {
    return classLevels.some(entry => {
      const entryKey = compactKey(entry?.classId || entry?.class || entry?.name);
      return entryKey === expectedId && Number(entry?.level || 0) >= expectedLevel;
    });
  }
  if (classLevels && typeof classLevels === 'object') {
    const direct = classLevels[manifest?.classId] || classLevels[manifest?.className];
    if (Number(direct?.level || direct || 0) >= expectedLevel) return true;
    return Object.entries(classLevels).some(([key, value]) => compactKey(key) === expectedId && Number(value?.level || value || 0) >= expectedLevel);
  }
  return false;
}

function hasClassSkill(actor, entry) {
  const raw = entry?.key || entry?.id || entry?.name;
  const compact = compactKey(raw);
  if (!compact) return true;
  const skills = actor?.system?.skills || {};
  return Object.entries(skills).some(([key, value]) => compactKey(key) === compact && value?.classSkill === true);
}

function expectedItemChecks(manifest, progressionSession) {
  const checks = [];
  for (const feat of selectionArray(progressionSession, 'feats')) {
    const name = entryName(feat);
    if (name) checks.push({ kind: 'feat', name, itemKinds: ['feat'] });
  }
  for (const talent of selectionArray(progressionSession, 'talents')) {
    const name = entryName(talent);
    if (name) checks.push({ kind: 'talent', name, itemKinds: ['talent'] });
  }
  for (const power of selectionArray(progressionSession, 'forcePowers')) {
    const name = entryName(power);
    if (name) checks.push({ kind: 'force power', name, itemKinds: ['forcepower', 'force-power'] });
  }
  for (const technique of selectionArray(progressionSession, 'forceTechniques')) {
    const name = entryName(technique);
    const refs = identityCandidates(technique);
    if (name || refs.length) checks.push({ kind: 'force technique', name, itemKinds: ['forcetechnique', 'force-technique'], refs });
  }
  for (const secret of selectionArray(progressionSession, 'forceSecrets')) {
    const name = entryName(secret);
    const refs = identityCandidates(secret);
    if (name || refs.length) checks.push({ kind: 'force secret', name, itemKinds: ['forcesecret', 'force-secret'], refs });
  }
  for (const secret of selectionArray(progressionSession, 'medicalSecrets')) {
    const name = entryName(secret);
    if (name) checks.push({ kind: 'medical secret', name, itemKinds: ['feat'] });
  }
  for (const maneuver of selectionArray(progressionSession, 'starshipManeuvers')) {
    const name = entryName(maneuver);
    if (name) checks.push({ kind: 'starship maneuver', name, itemKinds: ['maneuver'] });
  }
  for (const feature of manifest?.automaticClassFeatures || []) {
    const name = entryName(feature);
    if (name) checks.push({ kind: 'automatic class feature', name, itemKinds: ['feat', 'talent'] });
  }
  return checks;
}

export function validateLevelUpRequiredSelections(manifest, progressionSession) {
  const errors = [];
  if (!manifest) return errors;
  const feats = selectionArray(progressionSession, 'feats');
  const talents = selectionArray(progressionSession, 'talents');

  if (manifest.generalFeat?.required === true) {
    const required = Math.max(1, Number(manifest.generalFeat.count || 1) || 1);
    const selected = countSelectionEntries(feats.filter(isGeneralFeatSelection));
    if (selected < required) errors.push(`Choose ${required} general feat${required === 1 ? '' : 's'} for character level ${manifest.characterLevel}`);
  }

  if (manifest.multiclassStartingFeat?.required === true) {
    const required = Math.max(1, Number(manifest.multiclassStartingFeat.count || 1) || 1);
    const selected = countSelectionEntries(feats.filter(isMulticlassStartingFeatSelection));
    if (selected < required) errors.push(`Choose ${required} starting feat${required === 1 ? '' : 's'} from ${manifest.className || 'the new class'}`);
  } else if (Number(manifest.choices?.classFeatChoices || 0) > 0) {
    const required = Number(manifest.choices.classFeatChoices) || 0;
    const selected = countSelectionEntries(feats.filter(isClassFeatSelection));
    if (selected < required) errors.push(`Choose ${required} class bonus feat${required === 1 ? '' : 's'} from ${manifest.className || 'the leveled class'}`);
  }

  // Share Talent is a separate persistent Officer feature, never a talent grant.
  // Exact owned identity and eligible tree are rechecked at finalization.
  const shareCount = Number(manifest.choices?.shareTalentChoices || 0);
  if (shareCount > 0) {
    const shares = selectionArray(progressionSession, 'shareTalentSelections');
    if (manifest.className !== 'Officer' || shareCount !== 1 || shares.length !== 1
        || !shares[0]?.talentId || shares[0]?.officerLevel !== manifest.classLevel) {
      errors.push('Officer Share Talent requires exactly one previously-owned canonical talent selection for this class level');
    }
  }

  if (Number(manifest.choices?.talentChoices || 0) > 0) {
    const required = Number(manifest.choices.talentChoices) || 0;
    const selected = countSelectionEntries(talents);
    if (selected < required) errors.push(`Choose ${required} talent${required === 1 ? '' : 's'} for ${manifest.className || 'the leveled class'}`);
  }

  const keyMap = {
    forcePowerChoices: 'forcePowers',
    forceSecretChoices: 'forceSecrets',
    forceTechniqueChoices: 'forceTechniques',
    medicalSecretChoices: 'medicalSecrets',
    starshipManeuverChoices: 'starshipManeuvers',
  };
  const labelMap = {
    forcePowerChoices: 'Force power',
    forceSecretChoices: 'Force secret',
    forceTechniqueChoices: 'Force technique',
    medicalSecretChoices: 'Medical secret',
    starshipManeuverChoices: 'starship maneuver',
  };
  for (const [choiceKey, selectionKey] of Object.entries(keyMap)) {
    const required = Number(manifest.choices?.[choiceKey] || 0) || 0;
    if (required <= 0) continue;
    const selected = countSelectionEntries(selectionArray(progressionSession, selectionKey));
    if (selected < required) errors.push(`Choose ${required} ${labelMap[choiceKey]}${required === 1 ? '' : 's'}`);
  }

  return errors;
}

export function buildLevelUpFinalizationReceipt(manifest, progressionSession) {
  return {
    kind: 'swse-level-up-finalization-receipt',
    version: 1,
    characterLevel: manifest?.characterLevel || null,
    classId: manifest?.classId || null,
    className: manifest?.className || null,
    classLevel: manifest?.classLevel || null,
    requiredChoices: {
      generalFeat: manifest?.generalFeat || null,
      multiclassStartingFeat: manifest?.multiclassStartingFeat
        ? { required: manifest.multiclassStartingFeat.required, count: manifest.multiclassStartingFeat.count }
        : null,
      choices: manifest?.choices || {},
      abilityIncreases: manifest?.abilityIncreases || null,
    },
    selections: {
      feats: selectionNames(selectionArray(progressionSession, 'feats')),
      talents: selectionNames(selectionArray(progressionSession, 'talents')),
      forcePowers: selectionNames(selectionArray(progressionSession, 'forcePowers')),
      forceSecrets: selectionNames(selectionArray(progressionSession, 'forceSecrets')),
      forceTechniques: selectionNames(selectionArray(progressionSession, 'forceTechniques')),
      medicalSecrets: selectionNames(selectionArray(progressionSession, 'medicalSecrets')),
      shareTalentSelections: selectionArray(progressionSession, 'shareTalentSelections').map(s => ({officerLevel:s.officerLevel,talentId:s.talentId,treeId:s.treeId})),
      enforcerResources: manifest?.className === 'Enforcer' ? {classLevel: manifest.classLevel, kind:'equipment-entitlement-not-currency'} : null,
      starshipManeuvers: selectionNames(selectionArray(progressionSession, 'starshipManeuvers')),
    },
    automaticClassFeatures: selectionNames(manifest?.automaticClassFeatures || []),
    classSkills: (manifest?.classSkills || []).map(entry => ({
      key: entry?.key || entry?.id || entry?.name || null,
      name: entry?.name || entry?.label || entry?.id || null,
      classId: entry?.classId || null,
      className: entry?.className || null,
    })),
    createdAt: new Date().toISOString(),
  };
}

export function auditLevelUpActorAfterFinalization(actor, manifest, progressionSession, mutationPlan = null) {
  const errors = [];
  const warnings = [];
  // No manifest means nothing was actually verified: report it as vacuous so no caller can mistake it for a passed audit.
  if (!manifest) return { ok: true, vacuous: true, errors, warnings };

  const actorLevel = Number(actor?.system?.level ?? actor?.system?.details?.level ?? 0) || 0;
  if (actorLevel < Number(manifest.characterLevel || 0)) {
    errors.push(`Actor level ${actorLevel || 'missing'} is below expected level ${manifest.characterLevel}`);
  }

  if (!hasClassLevel(actor, manifest)) {
    errors.push(`Class level ledger is missing ${manifest.className || manifest.classId} ${manifest.classLevel}`);
  }

  const fpMax = Number(actor?.system?.forcePoints?.max ?? 0) || 0;
  const fpValue = Number(actor?.system?.forcePoints?.value ?? 0) || 0;
  if (fpMax <= 0) errors.push('Force Point maximum was not materialized');
  if (fpValue !== fpMax) errors.push(`Force Points did not refill to max (${fpValue}/${fpMax})`);

  for (const check of expectedItemChecks(manifest, progressionSession)) {
    if (!hasActorItemNamed(actor, check.name, check.itemKinds, check.refs, mutationPlan)) {
      const label = check.name || asArray(check.refs).find(Boolean) || 'unknown selection';
      errors.push(`Missing ${check.kind}: ${label}`);
    }
  }

  // The Officer Share Talent entitlement materializes to a permanent feature
  // choice flag, not a Talent Item. Include it in post-apply certification.
  if (Number(manifest.choices?.shareTalentChoices || 0) > 0) {
    const wanted = selectionArray(progressionSession, 'shareTalentSelections')[0];
    const stored = actor?.flags?.['foundryvtt-swse']?.classFeatures?.officer?.sharedTalents || [];
    if (!wanted || !Array.isArray(stored)
      || !stored.some(entry => entry.officerLevel === manifest.classLevel
          && entry.talentId === wanted.talentId && entry.treeId === wanted.treeId)) {
      errors.push('Officer Share Talent permanent selection was not materialized');
    }
  }

  if (manifest.className === 'Enforcer') {
    const entries = actor?.flags?.['foundryvtt-swse']?.classFeatures?.enforcer?.resources || [];
    const expected = Array.isArray(entries) ? entries.filter(x =>
      x.enforcerClassLevel === manifest.classLevel) : [];
    if (expected.length !== 1 || !Number.isInteger(expected[0]?.heroicLevel)
      || expected[0].heroicLevel < manifest.classLevel
      || !Number.isInteger(expected[0]?.newValueCredits)
      || expected[0].newValueCredits !== 2000 * expected[0].heroicLevel
      || !['awaiting-equipment-selection', 'delivered', 'deferred-to-next-level'].includes(expected[0]?.status)) {
      errors.push('Enforcer Resources recurring equipment entitlement was not materialized');
    }
  }

  for (const entry of manifest.classSkills || []) {
    if (!hasClassSkill(actor, entry)) {
      warnings.push(`Class skill access not marked for ${entry.name || entry.key || entry.id}`);
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}

/**
 * Post-apply check of the free class starting feats: exactly the grants this transaction planned must exist as persisted items carrying its
 * stamp. A missing one was lost; an extra one was awarded without being earned (owner invariant RULING-CLASS-START-FREE).
 * `vacuous` when nothing was planned and nothing was found.
 */
export function auditClassStartingGrants(actor, plannedItems = [], sessionId = null) {
  const progressionOf = item => item?.flags?.['foundryvtt-swse']?.progression || {};
  const isClassGrant = item => progressionOf(item).selectionKey === 'class-auto-grants' && progressionOf(item).sourceSession === sessionId;
  const names = items => Array.from(items || []).filter(isClassGrant).map(item => String(progressionOf(item).selectionId || item.name)).sort();
  const planned = names(plannedItems);
  const found = names(actor?.items);
  const errors = [];
  const rest = [...found];
  for (const name of planned) {
    const at = rest.indexOf(name);
    if (at < 0) errors.push(`Class starting feat was not materialized: ${name}`);
    else rest.splice(at, 1);
  }
  for (const name of rest) errors.push(`Class starting feat was granted without being awarded: ${name}`);
  return { ok: errors.length === 0, vacuous: !planned.length && !found.length, kind: 'class-starting-grants', planned, found, errors, warnings: [] };
}

/**
 * Transaction-specific materialization audit (the verification behind progression CERTIFICATION).
 *
 * Proves that the feats/talents this transaction selected exist as CURRENT, PERSISTED embedded items
 * that carry THIS transaction's acquisition stamp (`sourceSession`). It deliberately does not accept:
 *   - an older item that merely has the same name (the new grant may never have materialized),
 *   - an item in a planned mutation (planned is not persisted).
 * Each selected rank must be matched by its own distinct item (one-to-one), so one stamped item cannot
 * vouch for two selections. `vacuous` when the transaction selected no feat/talent (nothing to prove;
 * callers must not treat that as a passed audit).
 *
 * @param {Actor} actor
 * @param {{feats?:Array, talents?:Array}} selections raw session selections (the same input FeatTalentPlanBuilder consumes)
 * @param {string} sessionId the transaction id stamped on created items
 * @param {{expand?:Function}} [options] expand: combined-talent-grant expander (FeatTalentPlanBuilder's), so the expected set matches what the builder creates
 */
export function auditTransactionMaterialization(actor, selections = {}, sessionId = null, { expand = null } = {}) {
  const errors = [];
  let checked = 0;
  if (!sessionId || sessionId === 'unknown') {
    return { ok: false, vacuous: false, kind: 'transaction-materialization', checked: 0, errors: ['No transaction identity to verify against'], warnings: [] };
  }
  const owned = Array.from(actor?.items || []);
  const claimed = new Set();
  const stampOf = item => item?.flags?.['foundryvtt-swse']?.progression?.sourceSession ?? item?.system?.acquisition?.sourceSession ?? null;
  for (const [key, type] of [['feats', 'feat'], ['talents', 'talent']]) {
    const raw = asArray(selections?.[key]);
    const entries = key === 'talents' && typeof expand === 'function' ? raw.flatMap(entry => asArray(expand(entry))) : raw;
    for (const entry of entries) {
      const name = entryName(entry);
      if (!name) continue;
      const count = Math.max(0, Number(entry?.count ?? 1) || 0);
      const wanted = identityCandidates(entry);
      for (let i = 0; i < count; i += 1) {
        checked += 1;
        const hit = owned.find(item => !claimed.has(item)
          && item?.type === type
          && stampOf(item) === sessionId
          && identityCandidates(item).some(candidate => wanted.includes(candidate)));
        if (hit) claimed.add(hit);
        else errors.push(`This transaction's ${type} did not materialize as a persisted item: ${name}`);
      }
    }
  }
  // A Skill Training / Skill Focus item is only half the grant: the chosen skill must show the benefit.
  for (const [featName, flag] of [['skill training', 'trained'], ['skill focus', 'focused']]) {
    for (const choice of chosenSkillsForFeat(selections?.feats, featName)) {
      const hit = Object.entries(actor?.system?.skills || {}).find(([key]) => skillIdentity(key) === skillIdentity(choice));
      if (hit?.[1]?.[flag] !== true) errors.push(`This transaction's ${featName} did not leave ${choice} ${flag}.`);
    }
  }
  return { ok: errors.length === 0 && checked > 0, vacuous: checked === 0, kind: 'transaction-materialization', checked, errors, warnings: [] };
}

export default {
  auditTransactionMaterialization,
  validateLevelUpRequiredSelections,
  buildLevelUpFinalizationReceipt,
  auditLevelUpActorAfterFinalization,
};
