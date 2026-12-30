/**
 * Canonical armor/shield data resolver and writer.
 *
 * The repo still contains several same-meaning legacy armor fields from older
 * sheets, store views, and customization tools. This module is the SSOT for new
 * armor consumers: read any supported legacy alias, expose one canonical shape,
 * and write through one compatibility-aware helper without migrating the raw
 * document schema yet.
 */

export const ARMOR_TYPE_OPTIONS = Object.freeze([
  { value: 'light', label: 'Light Armor' },
  { value: 'medium', label: 'Medium Armor' },
  { value: 'heavy', label: 'Heavy Armor' },
  { value: 'shield', label: 'Energy Shield' }
]);

export const ARMOR_SIZE_OPTIONS = Object.freeze([
  'Fine', 'Diminutive', 'Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan', 'Colossal'
].map((value) => ({ value, label: value })));

export const ARMOR_AVAILABILITY_OPTIONS = Object.freeze([
  { value: 'common', label: 'Common' },
  { value: 'licensed', label: 'Licensed' },
  { value: 'restricted', label: 'Restricted' },
  { value: 'military', label: 'Military' },
  { value: 'illegal', label: 'Illegal' }
]);

export const ARMOR_STORAGE_CONTRACT = Object.freeze({
  canonical: Object.freeze({
    armorType: 'system.armorType',
    reflexBonus: 'system.defenseBonus',
    fortitudeBonus: 'system.fortitudeBonus',
    maxDexBonus: 'system.maxDexBonus',
    armorCheckPenalty: 'system.armorCheckPenalty',
    speedPenalty: 'system.speedPenalty',
    shieldRating: 'system.shieldRating',
    currentSR: 'system.currentSR',
    chargesCurrent: 'system.charges.current',
    chargesMax: 'system.charges.max'
  }),
  compatibilityAliases: Object.freeze({
    reflexBonus: Object.freeze(['system.reflexBonus', 'system.armorBonus']),
    fortitudeBonus: Object.freeze(['system.fortBonus']),
    maxDexBonus: Object.freeze(['system.maxDex'])
  }),
  deprecatedAmbiguous: Object.freeze({
    equipmentBonus: 'system.equipmentBonus'
  })
});

const BASE_ARMOR_SYSTEM = Object.freeze({
  armorType: 'light',
  defenseBonus: 0,
  reflexBonus: 0,
  armorBonus: 0,
  fortitudeBonus: 0,
  fortBonus: 0,
  equipmentBonus: 0,
  maxDexBonus: null,
  maxDex: 999,
  armorCheckPenalty: 0,
  speedPenalty: 0,
  equipmentPerceptionBonus: 0,
  shieldRating: 0,
  currentSR: 0,
  charges: { current: 0, max: 0 },
  activated: false,
  armorProficiencyRequired: '',
  armorProficiency: false,
  features: '',
  weight: 1,
  cost: 0,
  value: 0,
  equipped: false,
  integrated: false,
  upgradeSlots: 1,
  installedUpgrades: [],
  restriction: 'common',
  size: 'Medium',
  gearTemplate: '',
  gearTemplateSecondary: '',
  templateCost: 0
});

function clonePlain(value) {
  if (globalThis.foundry?.utils?.deepClone) return foundry.utils.deepClone(value ?? {});
  return JSON.parse(JSON.stringify(value ?? {}));
}

function mergePlain(base = {}, overlay = {}) {
  const target = clonePlain(base ?? {});
  const source = clonePlain(overlay ?? {});

  const merge = (into, from) => {
    for (const [key, value] of Object.entries(from ?? {})) {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        into[key] = merge(into[key] && typeof into[key] === 'object' && !Array.isArray(into[key]) ? into[key] : {}, value);
      } else {
        into[key] = value;
      }
    }
    return into;
  };

  return merge(target, source);
}

function unwrapDocument(value) {
  if (!value) return {};
  if (value.system && typeof value.system === 'object') return value.system;
  return value;
}

function sourceName(value) {
  if (!value) return '';
  return String(value.name ?? value.label ?? value.title ?? '').trim();
}

function getPath(object, path) {
  const parts = String(path || '').split('.').filter(Boolean);
  let current = object;
  for (const part of parts) {
    if (current == null || typeof current !== 'object') return undefined;
    current = current[part];
  }
  return current;
}

function hasValue(value) {
  return value !== undefined && value !== null && value !== '';
}

function firstValue(object, paths, fallback = undefined) {
  for (const path of paths) {
    const value = getPath(object, path);
    if (hasValue(value)) return value;
  }
  return fallback;
}

function toNumber(value, fallback = 0) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const key of ['value', 'current', 'total', 'amount', 'base']) {
      if (hasValue(value[key])) return toNumber(value[key], fallback);
    }
  }
  if (!hasValue(value)) return fallback;
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function toNullableNumber(value, fallback = null) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const key of ['value', 'current', 'total', 'amount', 'base']) {
      if (hasValue(value[key])) return toNullableNumber(value[key], fallback);
    }
  }
  if (!hasValue(value)) return fallback;
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  // Several older blank armor records used 999 as an "uncapped" max dex proxy.
  return number >= 99 ? null : number;
}

function clampNumber(value, fallback = 0, { min = Number.NEGATIVE_INFINITY, max = Number.POSITIVE_INFINITY } = {}) {
  const number = toNumber(value, fallback);
  return Math.max(min, Math.min(max, number));
}

function getSubmittedOrCurrent(submittedSystem = {}, currentSystem = {}, path, fallback = undefined) {
  const submittedValue = getPath(submittedSystem, path);
  if (hasValue(submittedValue)) return submittedValue;
  const currentValue = getPath(currentSystem, path);
  if (hasValue(currentValue)) return currentValue;
  return fallback;
}

export function normalizeArmorType(value, fallback = 'light') {
  const raw = String(value || '').trim().toLowerCase();
  if (!raw) return fallback;
  if (raw.includes('shield')) return 'shield';
  if (raw.includes('heavy')) return 'heavy';
  if (raw.includes('medium')) return 'medium';
  if (raw.includes('light')) return 'light';
  return fallback;
}

export function isEnergyShieldItem(itemOrSystem = {}) {
  const system = unwrapDocument(itemOrSystem);
  const name = sourceName(itemOrSystem);
  const armorType = normalizeArmorType(firstValue(system, ['armorType', 'armor.type', 'type', 'category', 'subtype'], ''), '');
  if (armorType === 'shield') return true;

  const shieldRating = firstValue(system, ['shieldRating', 'sr', 'shield.rating'], undefined);
  const tokens = [
    name,
    system?.armorType,
    system?.category,
    system?.subtype,
    system?.equipmentType,
    Array.isArray(system?.traits) ? system.traits.join(' ') : ''
  ].filter(Boolean).join(' ').toLowerCase();

  return /energy[\s_-]*shield/.test(tokens) || (tokens.includes('shield') && hasValue(shieldRating));
}

function isTruthyEquipState(value) {
  if (value === true || Number(value) === 1) return true;
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return isTruthyEquipState(value.value ?? value.current ?? value.active ?? value.equipped ?? value.state);
  }
  return ['true', '1', 'yes', 'equipped', 'worn', 'held', 'readied', 'ready', 'on', 'active'].includes(String(value || '').toLowerCase());
}

/**
 * The single canonical "is this armor/shield item equipped" check.
 *
 * Math Integrity Freeze Batch 2A correction: this used to be duplicated as
 * a narrow `item.system?.equipped` read in armor-usage-resolver.js,
 * ModifierEngine._getItemModifiers(), and defense-calculator.js's own
 * equippedArmor lookup -- none of which recognized the legacy/alternate
 * equip-flag shapes (system.isEquipped, system.readied,
 * system.equippable.equipped, flags.foundryvtt-swse.equipped) a separate hotfix
 * (armor-hydration-defense-hotfix.js) used to paper over by mutating
 * system.equipped in memory before DefenseCalculator.calculate() ran.
 * That mutation created a real ordering bug: DerivedCalculator.computeAll()
 * runs ModifierEngine's modifier collection BEFORE DefenseCalculator, so a
 * legacy-equipped item's ACP/skill modifiers were silently omitted on that
 * pass even though Defense math (which ran after the mutation) came out
 * correct. Every consumer now calls this function directly instead, so
 * there is no "whoever runs first" dependency at all.
 *
 * @param {Item} item
 * @returns {boolean}
 */
export function isArmorItemEquipped(item = {}) {
  return isTruthyEquipState(item?.system?.equipped)
    || isTruthyEquipState(item?.system?.isEquipped)
    || isTruthyEquipState(item?.system?.readied)
    || isTruthyEquipState(item?.system?.equippable?.equipped)
    || isTruthyEquipState(item?.flags?.['foundryvtt-swse']?.equipped);
}



export function armorProficiencyRank(value) {
  const raw = String(value ?? '').trim().toLowerCase();
  if (!raw) return 0;
  if (raw.includes('heavy')) return 3;
  if (raw.includes('medium')) return 2;
  if (raw.includes('light')) return 1;
  return 0;
}

export function armorProficiencyCovers(candidate, required) {
  const candidateRank = armorProficiencyRank(candidate);
  const requiredRank = armorProficiencyRank(required);
  if (!requiredRank) return true;
  return candidateRank >= requiredRank;
}

export function getArmorProficiencyPenalty(armorType) {
  const rank = armorProficiencyRank(armorType);
  if (rank >= 3) return -10;
  if (rank === 2) return -5;
  if (rank === 1) return -2;
  return 0;
}

function collectTruthyKeys(object, target) {
  if (!object || typeof object !== 'object') return;
  if (object instanceof Set) {
    for (const value of object) target.add(String(value ?? '').trim());
    return;
  }
  if (Array.isArray(object)) {
    for (const value of object) target.add(String(value ?? '').trim());
    return;
  }
  for (const [key, value] of Object.entries(object)) {
    if (value === true || value === 1 || value === 'true') target.add(String(key ?? '').trim());
    else if (typeof value === 'string' && armorProficiencyRank(value)) target.add(value);
  }
}

export function collectActorArmorProficiencies(actor) {
  const candidates = new Set();
  collectTruthyKeys(actor?.system?.armorProficiency, candidates);
  collectTruthyKeys(actor?.system?.proficiencies?.armor, candidates);
  collectTruthyKeys(actor?.system?.armorProficiencies, candidates);
  collectTruthyKeys(actor?._unlockGrants?.proficiencies?.armor, candidates);

  for (const item of actor?.items ?? []) {
    if (!['feat', 'talent', 'feature'].includes(item?.type)) continue;
    const haystack = [
      item?.name,
      item?.system?.name,
      item?.system?.slug,
      item?.system?.selectedChoice,
      item?.system?.choice,
      item?.system?.specialization,
      item?.flags?.['foundryvtt-swse']?.slug
    ].filter(Boolean).join(' ').toLowerCase();
    if (!haystack.includes('armor proficiency')) continue;
    if (haystack.includes('heavy')) candidates.add('heavy');
    else if (haystack.includes('medium')) candidates.add('medium');
    else if (haystack.includes('light')) candidates.add('light');
  }

  return Array.from(candidates).filter(Boolean);
}

export function actorHasArmorProficiencyForType(actor, armorType) {
  const required = normalizeArmorType(armorType, '');
  if (!required || required === 'shield') return true;
  const candidates = collectActorArmorProficiencies(actor);
  return candidates.some((candidate) => armorProficiencyCovers(candidate, required));
}

export function actorHasArmorProficiencyForArmor(actor, armorOrSystem) {
  if (!armorOrSystem) return false;
  const armor = resolveArmorData(armorOrSystem);
  // An energy shield whose class is unresolved (nonstandard rating or a stated class contradicting its band) is never treated as covered.
  if (armor.armorType === 'shield' && !armor.proficiencyRequired) return false;
  const required = armor.proficiencyRequired || armor.armorType;
  return actorHasArmorProficiencyForType(actor, required);
}

/** Published energy shield classes by Shield Rating (KOTOR Campaign Guide). Any other rating is not established. */
function shieldClassFromRating(rating) {
  const sr = Number(rating);
  if (sr === 5 || sr === 10) return 'light';
  if (sr === 15 || sr === 20) return 'medium';
  if (sr >= 25) return 'heavy';
  return '';
}

/** The GM's recorded class for a shield, only while it still matches the rating it was made for. */
function shieldClassDeterminationOf(itemOrSystem, shieldRating) {
  const det = itemOrSystem?.flags?.['foundryvtt-swse']?.shieldClassDetermination
    ?? itemOrSystem?.getFlag?.('foundryvtt-swse', 'shieldClassDetermination');
  const cls = String(det?.class || '').toLowerCase();
  if (!['light', 'medium', 'heavy'].includes(cls)) return '';
  return Number(det?.shieldRating) === Number(shieldRating) ? cls : '';
}

export function resolveArmorData(itemOrSystem = {}) {
  const system = unwrapDocument(itemOrSystem);
  const name = sourceName(itemOrSystem);
  const isShield = isEnergyShieldItem(itemOrSystem);
  const armorType = isShield
    ? 'shield'
    : normalizeArmorType(firstValue(system, ['armorType', 'armor.type', 'type', 'category', 'subtype'], 'light'));

  const reflexBonus = toNumber(firstValue(system, [
    // Canonical storage target for armor Reflex contribution.
    'defenseBonus',
    // Legacy aliases still found in sheets, imports, and customization code.
    'reflexBonus',
    'armorBonus',
    'armor.reflexBonus',
    'armor.defenseBonus'
  ], 0), 0);

  const fortitudeBonus = toNumber(firstValue(system, [
    // Canonical storage target exposed by the entity dialog.
    'fortitudeBonus',
    // Legacy aliases.
    'fortBonus',
    'armor.fortitudeBonus',
    'armor.fortBonus',
    // Ambiguous old model field. Read last as a compatibility fallback only.
    'equipmentBonus'
  ], 0), 0);

  const maxDexBonus = toNullableNumber(firstValue(system, [
    // Canonical storage target for max dex cap.
    'maxDexBonus',
    // Legacy aliases.
    'maxDex',
    'limits.maxDex',
    'armor.maxDexBonus',
    'armor.maxDex'
  ], null), null);

  const armorCheckPenalty = toNumber(firstValue(system, ['armorCheckPenalty', 'checkPenalty', 'armor.checkPenalty'], 0), 0);
  // Energy Shields never reduce speed (SWSE RAW) -- some shield records have
  // carried a stale nonzero speedPenalty despite their own description
  // saying otherwise. Zero it here, at the SSOT, the same way reflexBonus/
  // fortitudeBonus are zeroed for shields below, so every consumer (store,
  // entity dialog, suggestion engine, ModifierEngine) is protected even if
  // a future import reintroduces bad data.
  const speedPenalty = isShield ? 0 : toNumber(firstValue(system, ['speedPenalty', 'armor.speedPenalty'], 0), 0);
  const perceptionBonus = toNumber(firstValue(system, ['equipmentPerceptionBonus', 'perceptionBonus'], 0), 0);
  const shieldRating = clampNumber(firstValue(system, ['shieldRating', 'sr', 'shield.rating'], 0), 0, { min: 0 });
  const currentSR = clampNumber(firstValue(system, ['currentSR', 'currentSr', 'shield.current'], 0), 0, { min: 0, max: shieldRating || Number.MAX_SAFE_INTEGER });
  const chargesCurrent = clampNumber(firstValue(system, ['charges.current', 'charge.current'], 0), 0, { min: 0 });
  const chargesMax = clampNumber(firstValue(system, ['charges.max', 'charge.max'], 0), 0, { min: 0 });

  return {
    name,
    armorType,
    armorTypeLabel: armorType === 'shield' ? 'Energy Shield' : `${armorType.charAt(0).toUpperCase()}${armorType.slice(1)} Armor`,
    isEnergyShield: isShield,
    reflexBonus: isShield ? 0 : reflexBonus,
    fortitudeBonus: isShield ? 0 : fortitudeBonus,
    maxDexBonus,
    maxDexInput: maxDexBonus === null ? '' : maxDexBonus,
    maxDexLabel: maxDexBonus === null ? 'Uncapped' : `+${maxDexBonus}`,
    armorCheckPenalty,
    speedPenalty,
    perceptionBonus,
    shieldRating,
    currentSR,
    chargesCurrent,
    chargesMax,
    activated: !!(system?.activated || system?.active || currentSR > 0),
    // FC-083 (SH-4, owner ruling 2026-12-30): published SR bands decide the class (5-10 light, 15-20 medium, 25+ heavy). A stated class that
    // agrees with the band is fine. A stated class that CONTRADICTS the band is never honored silently ('conflict'), and a nonstandard rating
    // gets no inferred class ('unestablished'): in both cases activation is blocked until a GM records an explicit determination, kept in a
    // separate flag bound to the rating it was made for ('gm-override'). The item's own class and rating are never rewritten. No source-verified
    // exception data exists in the shipped shields, so none is honored.
    ...(() => {
      if (armorType !== 'shield') return { proficiencyRequired: String(system?.armorProficiencyRequired || armorType || '').toLowerCase(), classSource: 'armor-type' };
      const stated = String(system?.armorProficiencyRequired || '').toLowerCase();
      const published = shieldClassFromRating(shieldRating);
      const det = shieldClassDeterminationOf(itemOrSystem, shieldRating);
      if (det) return { proficiencyRequired: det, classSource: 'gm-override' };
      if (!published) return { proficiencyRequired: '', classSource: 'unestablished', statedClass: stated };
      if (stated && stated !== published) return { proficiencyRequired: '', classSource: 'conflict', statedClass: stated, publishedClass: published };
      return { proficiencyRequired: published, classSource: 'published-band' };
    })(),
    hasRequiredProficiency: system?.armorProficiency === true,
    features: system?.features ?? '',
    cost: toNumber(system?.cost ?? system?.value, 0),
    value: toNumber(system?.value ?? system?.cost, 0),
    weight: toNumber(system?.weight, 0),
    size: system?.size ?? 'Medium',
    restriction: system?.restriction ?? 'common',
    equipped: !!system?.equipped,
    integrated: !!system?.integrated,
    upgradeSlots: toNumber(system?.upgradeSlots, 0),
    templateCost: toNumber(system?.templateCost, 0),
    gearTemplate: system?.gearTemplate ?? '',
    gearTemplateSecondary: system?.gearTemplateSecondary ?? '',
    sizeIncreaseApplied: !!system?.sizeIncreaseApplied,
    isPoweredArmor: !!system?.isPoweredArmor,
    legacyEquipmentBonus: toNumber(system?.equipmentBonus, 0),
    shieldColorHex: String((itemOrSystem ?? {}).flags?.['foundryvtt-swse']?.shieldColor ?? '#00aaff').trim() || '#00aaff',
    armorTypeOptions: ARMOR_TYPE_OPTIONS,
    sizeOptions: ARMOR_SIZE_OPTIONS,
    availabilityOptions: ARMOR_AVAILABILITY_OPTIONS
  };
}

/**
 * Build the canonical armor system payload used by sheets/factories.
 *
 * This is the write-side companion to resolveArmorData(). It preserves the
 * current schema, writes canonical fields once, and mirrors only the legacy
 * aliases that are safe aliases. The ambiguous old equipmentBonus field is
 * preserved instead of being treated as a same-meaning alias for Reflex or Fort.
 */
export function buildArmorSystemUpdateData(currentSystem = {}, submittedSystem = {}, options = {}) {
  const preserveUnknown = options.preserveUnknown !== false;
  const merged = mergePlain(currentSystem ?? {}, submittedSystem ?? {});
  const armor = resolveArmorData(merged);
  const next = preserveUnknown ? clonePlain(merged) : {};
  const isShield = armor.isEnergyShield || armor.armorType === 'shield';

  const legacyEquipmentBonus = toNumber(
    getSubmittedOrCurrent(submittedSystem, currentSystem, 'equipmentBonus', next.equipmentBonus ?? 0),
    0
  );

  next.armorType = isShield ? 'shield' : armor.armorType;

  // Canonical + safe aliases for Reflex armor contribution.
  next.defenseBonus = isShield ? 0 : armor.reflexBonus;
  next.reflexBonus = next.defenseBonus;
  next.armorBonus = next.defenseBonus;

  // Canonical + safe alias for Fortitude equipment contribution.
  next.fortitudeBonus = isShield ? 0 : armor.fortitudeBonus;
  next.fortBonus = next.fortitudeBonus;

  // Ambiguous legacy field. Keep it stable until every old consumer has moved
  // to resolveArmorData(); do not mirror Fort/Ref into it and create new drift.
  next.equipmentBonus = legacyEquipmentBonus;

  next.maxDexBonus = armor.maxDexBonus;
  next.maxDex = armor.maxDexBonus === null ? 999 : armor.maxDexBonus;

  next.armorCheckPenalty = armor.armorCheckPenalty;
  next.speedPenalty = armor.speedPenalty;
  next.equipmentPerceptionBonus = armor.perceptionBonus;

  next.shieldRating = isShield ? armor.shieldRating : 0;
  next.currentSR = isShield ? Math.min(armor.currentSR, next.shieldRating || Number.MAX_SAFE_INTEGER) : 0;
  next.charges = {
    ...(next.charges ?? {}),
    current: isShield ? Math.min(armor.chargesCurrent, armor.chargesMax || Number.MAX_SAFE_INTEGER) : armor.chargesCurrent,
    max: isShield ? armor.chargesMax : armor.chargesMax
  };
  next.activated = isShield ? !!armor.activated && next.currentSR > 0 : false;

  if (!isShield && !['light', 'medium', 'heavy'].includes(next.armorType)) next.armorType = 'light';
  if (isShield) next.armorProficiencyRequired = String(next.armorProficiencyRequired || '').toLowerCase();

  return next;
}

export function buildArmorSystemData(overrides = {}, options = {}) {
  const base = mergePlain(BASE_ARMOR_SYSTEM, options.shieldMode ? {
    armorType: 'shield',
    shieldRating: 0,
    currentSR: 0,
    charges: { current: 0, max: 0 },
    maxDexBonus: null,
    maxDex: 999,
    armorCheckPenalty: 0
  } : {});
  return buildArmorSystemUpdateData(base, overrides, { preserveUnknown: true });
}

/**
 * Normalize same-meaning armor aliases after form submission.
 *
 * Kept as the existing public function name for older callers, but now delegates
 * to the canonical write helper above.
 */
export function normalizeArmorSystemAliases(system = {}) {
  return buildArmorSystemUpdateData(system, {}, { preserveUnknown: true });
}

export default {
  ARMOR_STORAGE_CONTRACT,
  normalizeArmorType,
  isEnergyShieldItem,
  isArmorItemEquipped,
  resolveArmorData,
  buildArmorSystemUpdateData,
  buildArmorSystemData,
  normalizeArmorSystemAliases
};
