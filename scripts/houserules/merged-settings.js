/**
 * Merged house-rule settings (consolidation, owner direction 2026-12-31).
 *
 * Several independent on/off settings that were different options of one idea are stored in ONE world setting.
 * The old keys stay registered (hidden, never deleted) so saved values survive: they are the one-time migration
 * source and the rollback copy. HouseRuleService stays the single reader: a read or write of an old key is
 * answered from / routed to its merged target, so engine callers and rule names are unchanged.
 *
 * Pure module (no Foundry access) so the mapping is unit-testable.
 */

export const MERGE_MARKER_KEY = 'houseRuleMergeVersion';
export const MERGE_VERSION = 1;

/** Set-type merges: each old boolean key is one member of the merged set. */
const SET_MERGES = [
  {
    target: 'freeDefaultFeats',
    name: 'Free Feats for Everyone',
    hint: 'Feats every character automatically gains (house rule). Replaces the five separate Default Feat toggles.',
    category: 'combat',
    members: {
      weaponFinesseDefault: { id: 'weaponFinesse', label: 'Weapon Finesse' },
      pointBlankShotDefault: { id: 'pointBlankShot', label: 'Point Blank Shot' },
      powerAttackDefault: { id: 'powerAttack', label: 'Power Attack' },
      preciseShotDefault: { id: 'preciseShot', label: 'Precise Shot' },
      dodgeDefault: { id: 'dodge', label: 'Dodge' }
    }
  },
  {
    target: 'enhancedStarshipRoles',
    name: 'Enhanced Starship Roles',
    hint: 'Enhanced crew-role rules for starship combat. Replaces the four separate Enhanced Commander / Engineer / Pilot / Shields toggles.',
    category: 'vehicles',
    members: {
      enableEnhancedCommander: { id: 'commander', label: 'Enhanced Commander' },
      enableEnhancedEngineer: { id: 'engineer', label: 'Enhanced Engineer' },
      enableEnhancedPilot: { id: 'pilot', label: 'Enhanced Pilot' },
      enableEnhancedShields: { id: 'shields', label: 'Enhanced Shields' }
    }
  },
  {
    target: 'secondWindOptions',
    name: 'Second Wind Variants',
    hint: 'Optional Second Wind rules. Second Wind Recovery Timing stays its own setting. Replaces Improved Second Wind and the Web Enhancement toggle.',
    category: 'combat',
    members: {
      secondWindImproved: { id: 'improved', label: 'Improved Second Wind (also moves up the Condition Track)' },
      secondWindWebEnhancement: { id: 'webEnhancement', label: 'Web Enhancement formula' }
    }
  }
];

export const DT_FORMULA_TARGET = 'damageThresholdFormula';
export const DT_FORMULA_CHOICES = Object.freeze({
  raw: 'Standard (Fortitude Defense)',
  fullLevel: 'Fort + Full Heroic Level + size',
  halfLevel: 'Fort + Half Heroic Level (rounded down) + size'
});
const DT_LEGACY_BOOL = 'modifyDamageThresholdFormula';
const DT_LEGACY_TYPE = 'damageThresholdFormulaType';

export const SET_MERGE_DEFS = Object.freeze(SET_MERGES.map((d) => Object.freeze(d)));

/** old key -> { kind, target, ... } for every merged old key. */
export const MERGED_KEYS = (() => {
  const map = new Map();
  for (const def of SET_MERGES) {
    for (const [oldKey, member] of Object.entries(def.members)) {
      map.set(oldKey, { kind: 'set', target: def.target, memberId: member.id });
    }
  }
  map.set(DT_LEGACY_BOOL, { kind: 'dt', target: DT_FORMULA_TARGET, part: 'enabled' });
  map.set(DT_LEGACY_TYPE, { kind: 'dt', target: DT_FORMULA_TARGET, part: 'type' });
  return map;
})();

export const MERGED_TARGETS = Object.freeze([...SET_MERGES.map((d) => d.target), DT_FORMULA_TARGET]);

export function getMergedInfo(key) {
  return MERGED_KEYS.get(String(key)) ?? null;
}

function normalizeSet(value) {
  if (value instanceof Set) return [...value].map(String);
  if (Array.isArray(value)) return value.map(String);
  return [];
}

/** Value of one old key derived from the merged target value. */
export function deriveLegacyValue(oldKey, targetValue, legacyTypeFallback = 'fullLevel') {
  const info = getMergedInfo(oldKey);
  if (!info) return undefined;
  if (info.kind === 'set') return normalizeSet(targetValue).includes(info.memberId);
  const v = String(targetValue ?? 'raw');
  if (info.part === 'enabled') return v === 'fullLevel' || v === 'halfLevel';
  return v === 'halfLevel' || v === 'fullLevel' ? v : (legacyTypeFallback === 'halfLevel' ? 'halfLevel' : 'fullLevel');
}

/**
 * New target value after writing one old key (preset import, macro, legacy caller).
 * @param {string} oldKey
 * @param {*} value new value of the old key
 * @param {*} currentTarget current merged value
 * @param {string} legacyType stored value of the legacy DT type key (order-independent preset application)
 */
export function applyLegacyWrite(oldKey, value, currentTarget, legacyType = 'fullLevel') {
  const info = getMergedInfo(oldKey);
  if (!info) return currentTarget;
  if (info.kind === 'set') {
    const next = new Set(normalizeSet(currentTarget));
    if (value === true) next.add(info.memberId); else next.delete(info.memberId);
    return orderSet(info.target, next);
  }
  const current = String(currentTarget ?? 'raw');
  if (info.part === 'enabled') {
    if (value !== true) return 'raw';
    return legacyType === 'halfLevel' ? 'halfLevel' : 'fullLevel';
  }
  if (current === 'raw') return 'raw'; // type only matters while the formula is enabled
  return value === 'halfLevel' ? 'halfLevel' : 'fullLevel';
}

function orderSet(target, set) {
  const def = SET_MERGES.find((d) => d.target === target);
  const order = Object.values(def.members).map((m) => m.id);
  return order.filter((id) => set.has(id));
}

/**
 * One-time migration: merged target values from the legacy per-key values.
 * @param {(key:string)=>*} readLegacy returns the stored (or default) value of an old key
 * @returns {Record<string,*>} target -> value
 */
export function computeMergedFromLegacy(readLegacy) {
  const out = {};
  for (const def of SET_MERGES) {
    out[def.target] = Object.entries(def.members)
      .filter(([oldKey]) => readLegacy(oldKey) === true)
      .map(([, m]) => m.id);
  }
  const enabled = readLegacy(DT_LEGACY_BOOL) === true;
  const type = readLegacy(DT_LEGACY_TYPE) === 'halfLevel' ? 'halfLevel' : 'fullLevel';
  out[DT_FORMULA_TARGET] = enabled ? type : 'raw';
  return out;
}
