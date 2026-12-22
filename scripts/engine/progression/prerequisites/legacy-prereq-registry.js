import { canonicalizeSkillKey } from "/systems/foundryvtt-swse/scripts/utils/skill-normalization.js";
import { FeatRegistry as CanonicalFeatRegistry } from "/systems/foundryvtt-swse/scripts/registries/feat-registry.js";
import { TalentRegistry as CanonicalTalentRegistry } from "/systems/foundryvtt-swse/scripts/registries/talent-registry.js";
import { SpeciesRegistry } from "/systems/foundryvtt-swse/scripts/engine/registries/species-registry.js";
import { HouseRuleService } from "/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js";
import { isDroidProgressionActor } from "/systems/foundryvtt-swse/scripts/engine/progression/droids/droid-progression-guards.js";
import { resolveCanonicalForcePowerName } from "/systems/foundryvtt-swse/scripts/utils/force-knowledge.js";

const SIZE_ORDER = ['Fine', 'Diminutive', 'Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan', 'Colossal'];

function normalizeLookupKey(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u2018\u2019\u201B\u2032']/g, '')
    .replace(/[\u2010-\u2015]/g, '-')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function toTitleCase(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function getCanonicalFeatEntries() {
  const entries = CanonicalFeatRegistry.getAll?.() || [];
  return Array.isArray(entries) ? entries : [];
}

function getCanonicalTalentEntries() {
  const entries = CanonicalTalentRegistry.getAll?.() || [];
  return Array.isArray(entries) ? entries : [];
}

function getCanonicalSpeciesEntries() {
  const entries = SpeciesRegistry.getAll?.() || [];
  return Array.isArray(entries) ? entries : [];
}

/** True once the canonical feat registry is loaded and non-empty (prerequisite text can then be resolved against it). */
export function isCanonicalFeatRegistryReady() {
  try {
    return CanonicalFeatRegistry.isInitialized?.() === true && (CanonicalFeatRegistry.getAll?.() || []).length > 0;
  } catch (_err) {
    return false;
  }
}

/** True once the species registry is loaded and non-empty (a clause that names a species can then be recognized). */
export function isCanonicalSpeciesRegistryReady() {
  return SpeciesRegistry.isInitialized?.() === true && getCanonicalSpeciesEntries().length > 0;
}

export function resolveCanonicalFeatName(rawName) {
  const input = String(rawName ?? '').trim();
  if (!input) return '';

  let direct = null;
  try { direct = CanonicalFeatRegistry.getByName?.(input); } catch (err) { if (err?.code !== 'AMBIGUOUS_CANONICAL_FEAT_NAME') throw err; return input; } // same-name distinct feats share one display name
  if (direct?.name) return direct.name;

  const normalized = normalizeLookupKey(input);
  if (!normalized) return input;

  const match = getCanonicalFeatEntries().find((entry) => normalizeLookupKey(entry?.name) === normalized);
  return match?.name || input.replace(/\s+/g, ' ').trim();
}

export function resolveCanonicalTalentName(rawName) {
  const input = String(rawName ?? '').trim();
  if (!input) return '';

  const direct = CanonicalTalentRegistry.getByName?.(input);
  if (direct?.name) return direct.name;

  const normalized = normalizeLookupKey(input);
  if (!normalized) return input;

  const match = getCanonicalTalentEntries().find((entry) => normalizeLookupKey(entry?.name) === normalized);
  return match?.name || input.replace(/\s+/g, ' ').trim();
}

export function resolveCanonicalSpeciesName(rawName) {
  const input = String(rawName ?? '').trim();
  if (!input) return '';

  const direct = SpeciesRegistry.getByName?.(input);
  if (direct?.name) return direct.name;

  const normalized = normalizeLookupKey(input);
  if (!normalized) return input;

  const match = getCanonicalSpeciesEntries().find((entry) => normalizeLookupKey(entry?.name) === normalized);
  return match?.name || toTitleCase(input);
}

const _ATHLETICS_COMPONENT_KEYS = new Set(['acrobatics', 'climb', 'jump', 'swim']);
function _athleticsOn() {
  return HouseRuleService.getBoolean('athleticsConsolidation', false);
}

export function resolveCanonicalSkillKey(rawName) {
  const input = String(rawName ?? '').trim();
  if (!input) return null;

  const canonical = canonicalizeSkillKey(input);
  if (canonical) {
    // Athletics consolidation: redirect component skill keys → 'athletics' when house rule on.
    if (_athleticsOn() && _ATHLETICS_COMPONENT_KEYS.has(canonical)) return 'athletics';
    return canonical;
  }

  const compact = input.replace(/\s+/g, ' ').trim();
  if (/^knowledge\s*\(/i.test(compact)) {
    const k = canonicalizeSkillKey(compact);
    if (_athleticsOn() && _ATHLETICS_COMPONENT_KEYS.has(k)) return 'athletics';
    return k;
  }

  const k = canonicalizeSkillKey(toTitleCase(compact));
  if (_athleticsOn() && _ATHLETICS_COMPONENT_KEYS.has(k)) return 'athletics';
  return k;
}

export function normalizePendingSkillKeys(selectedSkills) {
  if (!selectedSkills) return [];

  if (Array.isArray(selectedSkills)) {
    return selectedSkills
      .map((entry) => {
        if (typeof entry === 'string') return resolveCanonicalSkillKey(entry);
        if (entry && typeof entry === 'object') return resolveCanonicalSkillKey(entry.key || entry.name || entry.label || '');
        return null;
      })
      .filter(Boolean);
  }

  if (typeof selectedSkills === 'object') {
    return Object.entries(selectedSkills)
      .filter(([, value]) => {
        if (value === true) return true;
        if (value && typeof value === 'object') return value.trained === true;
        return false;
      })
      .map(([key]) => resolveCanonicalSkillKey(key))
      .filter(Boolean);
  }

  return [];
}

/** The species chosen in the current progression draft (chargen), or null when the actor's own species applies. */
export function getPendingSpeciesContext(pending = {}) {
  const context = pending?.pendingSpeciesContext || pending?.speciesContext || null;
  return context && (context.identity?.name || Array.isArray(context.traits)) ? context : null;
}

const speciesTraitKey = (value) => String(value ?? '')
  .toLowerCase()
  .replace(/\s+species\s+trait$/, '')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

/** A metadata record counts as ownership unless it is empty, revoked or suppressed. An inactive (not activated) trait is still owned. */
const isLiveTraitRecord = (record) => !!record && record.revoked !== true && record.suppressed !== true;

/**
 * Does the character possess a species trait ("Rage", "Shapeshift")?
 *
 * Evidence is the species entitlement written by apply-canonical-species-to-actor (speciesTraitIds / speciesTraits), or the pending species
 * context while a species is being chosen. The pending species replaces the actor's previous one. An actor that predates those records is
 * read from the canonical species record for its species. The mere presence of a metadata key is not ownership.
 */
export function actorHasSpeciesTrait(actor, trait, pending = {}) {
  const wanted = speciesTraitKey(trait);
  if (!wanted) return false;
  const flags = actor?.flags?.['foundryvtt-swse'] ?? {};
  const context = getPendingSpeciesContext(pending);
  const listHas = (list) => (Array.isArray(list) ? list : []).some((entry) => (typeof entry === 'object'
    ? isLiveTraitRecord(entry) && [entry?.id, entry?.name].some((value) => speciesTraitKey(value) === wanted)
    : speciesTraitKey(entry) === wanted));

  if (context) {
    if (listHas(context.traits)) return true;
  } else {
    const records = Object.entries(flags.speciesTraits ?? {})
      .filter(([name, record]) => speciesTraitKey(name) === wanted || speciesTraitKey(record?.id) === wanted)
      .map(([, record]) => record);
    if (records.length) return records.some(isLiveTraitRecord);
    if (listHas(flags.speciesTraitIds) || listHas(actor?.system?.speciesTraits)) return true;
    const hasEntitlementRecord = Array.isArray(flags.speciesTraitIds) || !!flags.speciesTraits || !!flags.speciesGrantManifest;
    if (!hasEntitlementRecord && getActorSpeciesNames(actor).some((name) => listHas(SpeciesRegistry.getByName?.(name)?.canonicalTraits))) return true;
  }

  // Rage also has an actor-level unlock (RageEngine). Unless the species grant wrote it, it is an independent grant and survives a species change.
  if (wanted === 'rage') {
    const written = flags.speciesGrantManifest?.written ?? {};
    return ['hasRage', 'rageUnlocked'].some((key) => flags[key] === true && !(`flags.foundryvtt-swse.${key}` in written));
  }
  return false;
}

export function getActorSpeciesNames(actor, pending = {}) {
  const names = new Set();

  const pushName = (value) => {
    if (!value) return;
    if (typeof value === 'string') {
      const canonical = resolveCanonicalSpeciesName(value);
      if (canonical) names.add(canonical);
      return;
    }
    if (typeof value === 'object') {
      const candidate = value.name || value.label || value.id || value.value || '';
      const canonical = resolveCanonicalSpeciesName(candidate);
      if (canonical) names.add(canonical);
    }
  };

  // A species being chosen now replaces the one the actor had.
  const pendingContext = getPendingSpeciesContext(pending);
  if (pendingContext?.identity?.name) {
    pushName(pendingContext.identity.name);
  } else {
    pushName(actor?.system?.species);
    pushName(actor?.system?.species?.name);
    pushName(actor?.system?.race);
    pushName(actor?.system?.details?.species);
  }
  pushName(pending?.selectedSpecies);
  pushName(pending?.species);

  return Array.from(names);
}

export function actorIsDroidLike(actor, pending = {}) {
  if (isDroidProgressionActor(actor, pending)) return true;
  if (actor?.system?.isDroid === true) return true;
  if (actor?.flags?.['foundryvtt-swse']?.isDroid === true || actor?.flags?.foundryvttSwse?.isDroid === true) return true;
  if (actor?.getFlag?.('foundryvtt-swse', 'isDroid') === true || actor?.getFlag?.('foundryvtt-swse', 'isDroid') === true) return true;
  if (actor?.system?.type === 'droid' || actor?.type === 'droid') return true;
  if (actor?.system?.noConstitution === true || actor?.system?.droidSystems) return true;
  if (actor?.system?.droidDegree || actor?.system?.degree) return true;
  if (pending?.isDroid === true || pending?.droidConfig?.isDroid === true || pending?.droid?.isDroid === true) return true;
  if (pending?.subtype === 'droid' || pending?.progressionSubtype === 'droid') return true;
  if (pending?.droidContext?.isDroid === true || pending?.followerKind === 'droid') return true;

  const pendingSpecies = getActorSpeciesNames(actor, pending);
  return pendingSpecies.some((name) => normalizeLookupKey(name) === 'droid');
}

export function actorMeetsMinimumSize(actor, minimumSize, pending = {}) {
  const desiredIndex = SIZE_ORDER.findIndex((entry) => entry.toLowerCase() === String(minimumSize ?? '').toLowerCase());
  if (desiredIndex < 0) return true;

  const candidates = [
    getPendingSpeciesContext(pending)?.physical?.size,
    actor?.system?.traits?.size,
    actor?.system?.size,
    actor?.system?.details?.size,
    pending?.size,
    pending?.selectedSize,
  ].filter(Boolean);

  const current = candidates.find(Boolean);
  const currentIndex = SIZE_ORDER.findIndex((entry) => entry.toLowerCase() === String(current ?? '').toLowerCase());
  if (currentIndex < 0) return false;
  return currentIndex >= desiredIndex;
}

export function parseRegistryBackedLegacyPrerequisite(part) {
  const text = String(part ?? '').trim();
  if (!text) return null;

  if (/^non[-\s]?droid$/i.test(text)) {
    return { type: 'non_droid' };
  }

  const sizeMatch = text.match(/^(fine|diminutive|tiny|small|medium|large|huge|gargantuan|colossal)\s+or\s+larger(?:\s+sized?)?$/i);
  if (sizeMatch) {
    return {
      type: 'size_at_least',
      minimum: toTitleCase(sizeMatch[1]),
      label: text,
    };
  }

  const speciesName = resolveCanonicalSpeciesName(text);
  if (speciesName && getCanonicalSpeciesEntries().some((entry) => normalizeLookupKey(entry?.name) === normalizeLookupKey(speciesName))) {
    return { type: 'species', species: [speciesName], name: speciesName };
  }

  const explicitForcePower = text.match(/^(?:must\s+(?:know|have)\s+|knows?\s+|requires\s+)?(.+?)\s+(?:force\s+power|in\s+(?:your\s+)?force\s+power\s+suite)$/i);
  if (explicitForcePower) {
    const powerName = resolveCanonicalForcePowerName(explicitForcePower[1]) || explicitForcePower[1].trim();
    if (/^(?:any|one|a)$/i.test(powerName)) return { type: 'forcePower' };
    return { type: 'forcePower', name: powerName, power: powerName };
  }

  const forcePowerName = resolveCanonicalForcePowerName(text);
  if (forcePowerName) {
    return { type: 'forcePower', name: forcePowerName, power: forcePowerName };
  }

  const featName = resolveCanonicalFeatName(text);
  if (featName && getCanonicalFeatEntries().some((entry) => normalizeLookupKey(entry?.name) === normalizeLookupKey(featName))) {
    return { type: 'feat', featName: featName, name: featName };
  }

  const talentName = resolveCanonicalTalentName(text);
  if (talentName && getCanonicalTalentEntries().some((entry) => normalizeLookupKey(entry?.name) === normalizeLookupKey(talentName))) {
    return { type: 'talent', talentName, name: talentName };
  }

  return null;
}

export function namesMatchLoosely(left, right) {
  return normalizeLookupKey(left) !== '' && normalizeLookupKey(left) === normalizeLookupKey(right);
}

export function normalizeLooseLookupKey(value) {
  return normalizeLookupKey(value);
}
