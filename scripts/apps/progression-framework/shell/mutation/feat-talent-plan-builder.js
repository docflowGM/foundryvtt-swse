/**
 * FeatTalentPlanBuilder
 *
 * Domain compiler for progression feat/talent item grants.
 *
 * This module is side-effect free except for reading compendium documents through
 * ProgressionContentAuthority. It does not mutate actors, create owned items, or
 * call ActorEngine. It returns item specs for ProgressionFinalizer to merge into
 * the final mutation plan.
 */

import { getFeatSelectionScopeKey } from '/systems/foundryvtt-swse/scripts/engine/progression/feats/feat-shape.js';
import { ProgressionContentAuthority } from '/systems/foundryvtt-swse/scripts/engine/progression/content/progression-content-authority.js';
import { getFollowerTalentConfig } from '/systems/foundryvtt-swse/scripts/engine/crew/follower-talent-config.js';
import { stampSourceLink, canonicalTalentUuid } from '/systems/foundryvtt-swse/scripts/data/talent-source-identity.js';

function normalizeNameKey(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '');
}

function clonePlainObject(value) {
  if (globalThis.foundry?.utils?.deepClone) return foundry.utils.deepClone(value);
  return JSON.parse(JSON.stringify(value ?? {}));
}

function mergeObject(target, source, options = {}) {
  if (globalThis.foundry?.utils?.mergeObject) return foundry.utils.mergeObject(target, source, options);
  return { ...(target || {}), ...(source || {}) };
}

function getBlockDeflectGrantNames(entry = {}) {
  const names = [];
  const add = (value) => {
    const text = String(value ?? '').trim();
    if (text && !names.some(name => normalizeNameKey(name) === normalizeNameKey(text))) names.push(text);
  };
  const sources = [
    entry?._data?.actualTalentsToGrant,
    entry?._data?.grants,
    entry?.system?.actualTalentsToGrant,
    entry?.system?.grantsTalents,
    entry?.system?.equivalentTalents,
    entry?.flags?.['foundryvtt-swse']?.actualTalentsToGrant,
    entry?.flags?.['foundryvtt-swse']?.grantsTalents,
  ];
  for (const source of sources) {
    for (const value of Array.isArray(source) ? source : []) add(value);
  }
  const normalizedName = normalizeNameKey(entry?.name || entry?.label || entry);
  const normalizedGrants = names.map(name => normalizeNameKey(name));
  const isCombined = normalizedName === normalizeNameKey('Block & Deflect')
    || entry?.system?.isBlockDeflectCombined === true
    || entry?.system?.flags?.isBlockDeflectCombined === true
    || entry?._data?.isBlockDeflectCombined === true
    || entry?.flags?.['foundryvtt-swse']?.isBlockDeflectCombined === true
    || (normalizedGrants.includes(normalizeNameKey('Block')) && normalizedGrants.includes(normalizeNameKey('Deflect')));
  return isCombined ? ['Block', 'Deflect'] : [];
}

function expandCombinedTalentGrantEntries(entry) {
  const grantNames = getBlockDeflectGrantNames(entry);
  if (!grantNames.length) return [entry];
  return grantNames.map((name) => {
    const cloneSource = entry && typeof entry === 'object' ? entry : { name: String(entry || 'Block & Deflect'), type: 'talent' };
    const clone = clonePlainObject(cloneSource);
    clone.id = name;
    clone._id = null;
    clone.name = name;
    clone.label = name;
    clone.type = clone.type || 'talent';
    clone.system = {
      ...(clone.system || {}),
      isBlockDeflectCombined: false,
      combinedHouseRuleSource: 'Block & Deflect',
    };
    delete clone.system.actualTalentsToGrant;
    delete clone.system.grantsTalents;
    delete clone.system.equivalentTalents;
    if (clone.system.flags) clone.system.flags.isBlockDeflectCombined = false;
    clone.flags = mergeObject(clone.flags || {}, {
      'foundryvtt-swse': {
        combinedHouseRuleSource: 'Block & Deflect',
        combinedHouseRuleComponent: name,
      },
    }, { inplace: false, recursive: true });
    return clone;
  });
}

function isRepeatableTalentEntry(entry = {}, resolvedData = null) {
  const system = entry?.system || resolvedData?.system || {};
  const resolvedName = resolvedData?.name || entry?.name || entry?.label || '';
  const followerConfig = getFollowerTalentConfig(resolvedName, entry)
    || getFollowerTalentConfig(resolvedName, resolvedData)
    || null;

  if (followerConfig?.repeatable === true || Number(followerConfig?.maxCount ?? 0) > 1) return true;
  if (entry?.repeatable === true || resolvedData?.repeatable === true || system.repeatable === true || system.canRepeat === true || system.allowDuplicates === true) return true;

  const companionRules = [
    ...(Array.isArray(entry?.system?.abilityMeta?.companionRules) ? entry.system.abilityMeta.companionRules : []),
    ...(Array.isArray(resolvedData?.system?.abilityMeta?.companionRules) ? resolvedData.system.abilityMeta.companionRules : []),
  ];
  if (companionRules.some(rule => Number(rule?.repeatableMax ?? 0) > 1 || rule?.repeatable === true)) return true;

  const text = [
    entry?.name, entry?.description, entry?.benefit, entry?.special,
    resolvedData?.name, resolvedData?.description, resolvedData?.benefit, resolvedData?.special,
    system.description, system.benefit, system.special, system.details, system.summary,
  ].map(value => {
    if (value == null) return '';
    if (typeof value === 'object') return value.value || value.text || value.raw || value.label || value.name || '';
    return String(value);
  }).join(' ').toLowerCase();

  return /(?:can|may)\s+(?:select|take|choose)\s+this\s+talent\s+multiple\s+times/.test(text)
    || /may\s+be\s+taken\s+multiple\s+times/.test(text)
    || /can\s+be\s+taken\s+multiple\s+times/.test(text)
    || /may\s+be\s+selected\s+multiple\s+times/.test(text)
    || /taken\s+multiple\s+times/.test(text)
    || /(?:can|may)\s+(?:select|take|choose)\s+this\s+talent\s+up\s+to\s+(?:\d+|one|two|three|four|five)\s+times/.test(text)
    || /(?:can|may)\s+be\s+(?:selected|taken|chosen)\s+up\s+to\s+(?:\d+|one|two|three|four|five)\s+times/.test(text);
}

function existingKeySet(actor) {
  return new Set((actor?.items || []).map((item) => `${String(item.type || '').toLowerCase()}::${String(item.name || '').toLowerCase()}`));
}

function existingSessionMarkerSets(actor) {
  const exact = new Set();
  const legacy = new Set();
  for (const item of actor?.items || []) {
    const meta = item.flags?.['foundryvtt-swse']?.progression;
    if (!meta?.sourceSession || !meta?.selectionKey || !meta?.selectionId) continue;
    const legacyMarker = `${meta.sourceSession}::${meta.selectionKey}::${meta.selectionId}::${meta.countIndex || 0}`;
    legacy.add(legacyMarker);
    if (meta.selectionInstanceKey) {
      exact.add(`${meta.sourceSession}::${meta.selectionKey}::${meta.selectionId}::${meta.selectionInstanceKey}::${meta.countIndex || 0}`);
    }
  }
  return { exact, legacy };
}

function countExistingTalentCopies(actor, name) {
  const wanted = normalizeNameKey(name);
  return Array.from(actor?.items || []).filter(item => item?.type === 'talent' && normalizeNameKey(item?.name) === wanted).length;
}

async function resolveDomainDocument(domainKey, rawEntry) {
  if (domainKey === 'feats') return ProgressionContentAuthority.getFeatDocument(rawEntry);
  if (domainKey === 'talents') return ProgressionContentAuthority.getTalentDocument(rawEntry);
  return null;
}

function acquisitionMetaFor(rawEntry, domainKey, sessionId, selectionIdentity, selectionInstanceKey) {
  return {
    source: rawEntry?.source || rawEntry?.slotType || domainKey,
    slotType: rawEntry?.slotType || rawEntry?.source || null,
    slotKey: rawEntry?.slotKey || null,
    stepId: rawEntry?.stepId || null,
    classId: rawEntry?.classId || rawEntry?.sourceClassId || null,
    className: rawEntry?.className || rawEntry?.sourceClass || null,
    classLevel: rawEntry?.classLevel || rawEntry?.sourceClassLevel || rawEntry?.grantedClassLevel || null,
    characterLevel: rawEntry?.characterLevel || rawEntry?.sourceCharacterLevel || null,
    sourceSession: sessionId,
    selectionKey: domainKey,
    selectionId: selectionIdentity,
    selectionInstanceKey,
    // Provenance: class grants (e.g. 'class:nonheroic') stay distinguishable
    // from character-level selections.
    grantSource: rawEntry?.grantSource || null,
  };
}

/**
 * Choice-bearing feats (Skill Focus, Skill Training, Weapon Proficiency...) are
 * distinct per chosen scope; a name-only dedupe would silently drop the second
 * Skill Focus. Returns the scope key of a feat entry ('' when unscoped).
 */
function featScopeKeyFor(domainKey, rawEntry) {
  if (domainKey !== 'feats') return '';
  return getFeatSelectionScopeKey(rawEntry?.system?.selectedChoice ?? rawEntry?.selectedChoice ?? null);
}

function ownedScopedFeatKeys(actor) {
  const keys = new Set();
  for (const item of actor?.items || []) {
    if (item?.type !== 'feat') continue;
    const scope = getFeatSelectionScopeKey(item.system?.selectedChoice ?? null);
    if (scope) keys.add(`feat::${String(item.name || '').toLowerCase()}::${scope}`);
  }
  return keys;
}

function progressionFlagsFor(domainKey, rawEntry, sessionId, selectionIdentity, selectionInstanceKey, idx, repeatableRank = null) {
  return {
    'foundryvtt-swse': {
      progression: {
        sourceSession: sessionId,
        selectionKey: domainKey,
        selectionId: selectionIdentity,
        selectionInstanceKey,
        countIndex: idx,
        source: rawEntry?.source || rawEntry?.slotType || domainKey,
        slotType: rawEntry?.slotType || rawEntry?.source || null,
        slotKey: rawEntry?.slotKey || null,
        stepId: rawEntry?.stepId || null,
        classId: rawEntry?.classId || rawEntry?.sourceClassId || null,
        className: rawEntry?.className || rawEntry?.sourceClass || null,
        classLevel: rawEntry?.classLevel || rawEntry?.sourceClassLevel || rawEntry?.grantedClassLevel || null,
        characterLevel: rawEntry?.characterLevel || rawEntry?.sourceCharacterLevel || null,
        repeatableRank,
      },
    },
  };
}

function selectionInstanceKeyFor(rawEntry, domainKey, valueIndex) {
  const explicit = rawEntry?.selectionInstanceKey
    || rawEntry?.slotInstanceKey
    || rawEntry?.slotKey
    || rawEntry?.sourceStep
    || rawEntry?.stepId
    || rawEntry?.characterLevel
    || rawEntry?.sourceCharacterLevel
    || rawEntry?.classLevel
    || rawEntry?.sourceClassLevel
    || domainKey;
  const normalized = normalizeNameKey(explicit) || domainKey;
  return `${normalized}-${valueIndex}`;
}

export class FeatTalentPlanBuilder {
  static expandCombinedTalentGrantEntries(entry) {
    return expandCombinedTalentGrantEntries(entry);
  }

  static isRepeatableTalentEntry(entry = {}, resolvedData = null) {
    return isRepeatableTalentEntry(entry, resolvedData);
  }

  static async build({ actor, selections = {}, sessionState = {} } = {}) {
    await ProgressionContentAuthority.initialize?.();
    const sessionId = sessionState.sessionId || 'unknown';
    const items = [];
    const existingByTypeAndName = existingKeySet(actor);
    const existingMarkers = existingSessionMarkerSets(actor);
    const generatedRepeatableCounts = new Map();
    const seenScopedFeats = ownedScopedFeatKeys(actor);

    const domainConfig = [
      { key: 'feats', type: 'feat', allowDuplicates: false },
      { key: 'talents', type: 'talent', allowDuplicates: false },
    ];

    for (const domain of domainConfig) {
      const rawValues = Array.isArray(selections[domain.key]) ? selections[domain.key] : [];
      const valuesToProcess = domain.key === 'talents'
        ? rawValues.flatMap((entry) => expandCombinedTalentGrantEntries(entry))
        : rawValues;

      for (const [valueIndex, rawEntry] of valuesToProcess.entries()) {
        const count = Math.max(0, Number(rawEntry?.count ?? 1) || 0);
        if (count <= 0) continue;

        const resolvedDoc = await resolveDomainDocument(domain.key, rawEntry);
        const resolvedData = resolvedDoc?.toObject ? resolvedDoc.toObject() : null;
        const resolvedName = rawEntry?.system?.startingFeatLabel || resolvedData?.name || rawEntry?.name || rawEntry?.id || String(rawEntry);
        const entryScope = featScopeKeyFor(domain.key, rawEntry);
        const baseSelectionIdentity = rawEntry?.selectionId || rawEntry?.id || resolvedName;
        const selectionIdentity = entryScope && !rawEntry?.selectionId ? `${baseSelectionIdentity}::${entryScope}` : baseSelectionIdentity;
        const selectionInstanceKey = selectionInstanceKeyFor(rawEntry, domain.key, valueIndex);

        for (let idx = 0; idx < count; idx += 1) {
          const sessionMarker = `${sessionId}::${domain.key}::${selectionIdentity}::${selectionInstanceKey}::${idx}`;
          const legacyMarker = `${sessionId}::${domain.key}::${selectionIdentity}::${idx}`;
          const dedupeKey = `${domain.type}::${String(resolvedName || '').toLowerCase()}`;
          const allowDuplicateForEntry = domain.allowDuplicates
            || (domain.key === 'talents' && isRepeatableTalentEntry(rawEntry, resolvedData))
            || (domain.key === 'feats' && Boolean(entryScope));
          if (existingMarkers.exact.has(sessionMarker)) continue;
          // Legacy acquisitions did not record a slot-instance key. Treat the first
          // rank as already materialized while still allowing later repeatable ranks.
          if (valueIndex === 0 && idx === 0 && existingMarkers.legacy.has(legacyMarker)) continue;
          if (!allowDuplicateForEntry && existingByTypeAndName.has(dedupeKey)) continue;
          if (entryScope) {
            // Only an exact repeat of an owned/planned (feat, scope) is a duplicate.
            const scopedKey = `feat::${String(resolvedName || '').toLowerCase()}::${entryScope}`;
            if (seenScopedFeats.has(scopedKey)) continue;
            seenScopedFeats.add(scopedKey);
          }

          const baseItem = resolvedData ? clonePlainObject(resolvedData) : {
            name: resolvedName,
            type: domain.type,
            system: clonePlainObject(rawEntry?.system || {}),
            img: rawEntry?.img || undefined,
          };

          baseItem.name = resolvedName || baseItem.name;
          baseItem.type = baseItem.type || domain.type;
          baseItem.system = mergeObject(baseItem.system || {}, rawEntry?.system || {}, {
            inplace: false,
            recursive: true,
            overwrite: true,
          });

          const rawSlotType = String(rawEntry?.slotType || rawEntry?.source || '').trim().toLowerCase();
          baseItem.system.acquisition = mergeObject(baseItem.system.acquisition || {}, acquisitionMetaFor(rawEntry, domain.key, sessionId, selectionIdentity, selectionInstanceKey), {
            inplace: false,
            recursive: true,
            overwrite: false,
          });
          if (rawSlotType) baseItem.system.slotType = baseItem.system.slotType || rawSlotType;

          if ((domain.key === 'feats' || domain.key === 'talents') && rawSlotType.includes('class')) {
            baseItem.system.sourceType = baseItem.system.sourceType || 'class';
            baseItem.system.grantedByClass = true;
            if (domain.key === 'feats') {
              baseItem.system.locked = true;
              baseItem.system.choiceEditable = false;
            }
          }

          let repeatableRank = null;
          if (allowDuplicateForEntry && domain.key === 'talents') {
            const rankKey = normalizeNameKey(resolvedName);
            const generated = generatedRepeatableCounts.get(rankKey) || 0;
            repeatableRank = countExistingTalentCopies(actor, resolvedName) + generated + 1;
            generatedRepeatableCounts.set(rankKey, generated + 1);
            const followerConfig = getFollowerTalentConfig(resolvedName, rawEntry)
              || getFollowerTalentConfig(resolvedName, resolvedData)
              || null;
            baseItem.system.repeatable = true;
            baseItem.system.repeatableRank = repeatableRank;
            if (Number(followerConfig?.maxCount || 0) > 0) {
              baseItem.system.repeatableMax = Number(followerConfig.maxCount);
            }
          }

          baseItem.flags = mergeObject(baseItem.flags || {}, progressionFlagsFor(
            domain.key,
            rawEntry,
            sessionId,
            selectionIdentity,
            selectionInstanceKey,
            idx,
            repeatableRank,
          ), {
            inplace: false,
            recursive: true,
          });

          // The attack-proficiency resolver reads the chosen weapon group from this flag, not from system.selectedChoice.
          const weaponGroup = domain.key === 'feats' && resolvedData?.name === 'Weapon Proficiency' ? baseItem.system.selectedChoice?.group : null;
          if (weaponGroup) {
            baseItem.flags = mergeObject(baseItem.flags || {}, { 'foundryvtt-swse': { choices: { weaponProficiency: { group: weaponGroup } } } }, { inplace: false, recursive: true });
          }

          // Phase 3G: record where the embedded talent came from. The embedded copy keeps a NEW Foundry _id; its origin is the canonical
          // compendium UUID (v13 form) in flags.core.sourceId, written by the central helper so prerequisites can identify it by identity.
          if (domain.key === 'talents') {
            const origin = resolvedData?._id ?? rawEntry?.sourceUuid ?? rawEntry?.uuid ?? rawEntry?.flags?.core?.sourceId ?? rawEntry?.id;
            if (canonicalTalentUuid(origin)) stampSourceLink(baseItem, origin);
          }

          items.push(baseItem);
          existingMarkers.exact.add(sessionMarker);
          if (!allowDuplicateForEntry) existingByTypeAndName.add(dedupeKey);
        }
      }
    }

    return { items, deleteItems: [], postApply: {} };
  }
}
