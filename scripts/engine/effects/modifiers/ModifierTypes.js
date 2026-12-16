/**
 * ModifierTypes.js — Canonical Modifier Type System
 *
 * Defines:
 * - Canonical modifier object shape
 * - Modifier type enums (stacking categories)
 * - Stacking rules per type
 * - Target key patterns
 * - Modifier factory
 *
 * Single source of truth for all modifier system contracts.
 */

/**
 * Canonical modifier type constants
 * These are the only stacking categories allowed in the system
 */
export const ModifierType = Object.freeze({
  UNTYPED: 'untyped',
  COMPETENCE: 'competence',
  ENHANCEMENT: 'enhancement',
  MORALE: 'morale',
  INSIGHT: 'insight',
  ARMOR: 'armor',
  EQUIPMENT: 'equipment',
  RESTRICTION: 'restriction',
  CIRCUMSTANCE: 'circumstance',
  PENALTY: 'penalty',
  DODGE: 'dodge',
  // Math Integrity Freeze, Attack Bonus round: the SWSE flanking bonus has
  // no existing canonical type here, and is not a circumstance bonus in
  // the loose "unless same source" sense -- a target is flanked or it
  // isn't, from one geometric fact, so a second/third flanking-granting
  // source must not let it apply twice. highestOnly gives that "flanking
  // or not" semantics correctly without inventing a new stacking rule.
  FLANKING: 'flanking',
  // ECG-003 (owner-approved 2026-12-15, P5C-RATCHET-AMEND-16): the printed 'species' bonus descriptor (Thick Skin, Scion of Dorin). A named bonus type
  // distinct from ModifierSource.SPECIES (origin); it follows the named-bonus rule below (highestOnly).
  SPECIES: 'species',
  DEXTERITY_LOSS: 'dexterityLoss',  // Meta-modifier for special case
  // Math Integrity Freeze, Attack Bonus round 6: SWSE Core Rulebook p.241
  // "Stacking Bonuses" -- named/descriptor bonuses (Force included) do not
  // stack with themselves unless a rule says otherwise; only untyped,
  // circumstance, and dodge bonuses stack freely by default. A Force bonus
  // is a typed, nonstacking bonus like any other named bonus type; this is
  // restored (round 4 added it without a stacking rule, round 5 reverted
  // it entirely pending that RAW citation) with its own explicit
  // STACKING_RULES entry below rather than relying on getStackingRule()'s
  // '|| stack' fallback.
  FORCE: 'force'
});

/**
 * Stacking rules for each modifier type
 * Determines how multiples of same type are resolved
 */
export const STACKING_RULES = Object.freeze({
  // SWSE Core Rulebook p.241 "Stacking Bonuses" (owner-verified ruling AUD-RQ-SKL-004; register D-017 for equipment).
  // Duplicate application of one contribution is removed before these rules run (ModifierUtils.dedupeContributions).
  untyped: 'stack',                            // All untyped stack
  competence: 'highestOnly',                   // Named bonus: best applicable only
  enhancement: 'highestOnly',
  morale: 'highestOnly',
  insight: 'highestOnly',
  armor: 'highestOnly',
  equipment: 'highestOnly',                    // D-017: equipment bonuses do not stack
  circumstance: 'stackUnlessSameCircumstance', // Different circumstances stack; one circumstance counts once
  penalty: 'stack',                            // All independently applicable penalties stack regardless of source
  dodge: 'stack',                              // All dodge stack
  species: 'highestOnly',                      // ECG-003: named bonus (species); the greatest applicable species bonus to a calculation applies
  flanking: 'highestOnly',                     // You are either flanked or not; only the best applies
  restriction: 'lowestOnly',                   // Caps: the most restrictive applies; applied by the owning derived-stat authority
  dexterityLoss: 'meta',                       // Meta-modifier, special handling
  force: 'highestOnly'                         // Named bonus (Force)
});

/**
 * Valid target key patterns
 * Used for validation during modifier creation
 */
export const VALID_TARGET_PATTERNS = Object.freeze({
  skill: /^skill\.\w+$/,
  defense: /^defense\.(fort|reflex|will|damageThreshold|dexLimit)$/i,
  ability: /^ability\.(str|dex|con|int|wis|cha)$/i,
  hp: /^hp\.max$/,
  speed: /^speed\.(base|run)$/,
  initiative: /^initiative\.total$/,
  bab: /^bab\.total$/,
  global: /^global\.(attack|damage)$/
});

/**
 * Modifier source enum
 */
export const ModifierSource = Object.freeze({
  FEAT: 'feat',
  TALENT: 'talent',
  SPECIES: 'species',
  BACKGROUND: 'background',
  ENCUMBRANCE: 'encumbrance',
  CONDITION: 'condition',
  ITEM: 'item',
  EFFECT: 'effect',
  DROID_MOD: 'droidMod',
  VEHICLE_MOD: 'vehicleMod',
  CUSTOM: 'custom'
});

/**
 * Canonical Modifier object shape
 * @typedef {Object} Modifier
 * @property {string} id - Unique identifier (uuid or sourceId_index)
 * @property {string} source - Origin of modifier (feat, talent, species, etc.)
 * @property {string} sourceId - Item ID or hardcoded source identifier
 * @property {string} sourceName - Human-readable source name
 * @property {string} target - Canonical target key (skill.acrobatics, defense.reflex, etc.)
 * @property {string} type - Modifier type (controls stacking)
 * @property {number} value - Numeric modifier (signed)
 * @property {boolean} enabled - Whether modifier is currently active
 * @property {number} [priority] - Sort order (0-1000, lower = earlier)
 * @property {string[]} [conditions] - Optional conditional flags
 * @property {string} [description] - Human-readable description for UI
 * @property {string} [ruleId] - Published rule identity within the source; with sourceId, target, application and instance it forms
 *   the contribution identity used to drop duplicate application (never display names)
 * @property {string} [application] - Skill application / use the contribution is scoped to
 * @property {string} [instance] - Item or grant instance (two copies of one item are two instances)
 * @property {string} [circumstance] - Circumstance identity of a circumstance-type modifier (context fact id)
 */

/**
 * Validate that an object conforms to Modifier shape
 * @param {*} obj - Object to validate
 * @returns {boolean} True if valid Modifier
 */
export function isValidModifier(obj) {
  if (!obj || typeof obj !== 'object') return false;

  const required = ['id', 'source', 'sourceName', 'target', 'type', 'value', 'enabled'];
  for (const field of required) {
    if (!(field in obj)) return false;
  }

  // Type and source must be valid
  if (!Object.values(ModifierType).includes(obj.type)) return false;
  if (!Object.values(ModifierSource).includes(obj.source)) return false;

  // Value must be number
  if (typeof obj.value !== 'number') return false;

  // Enabled must be boolean
  if (typeof obj.enabled !== 'boolean') return false;

  return true;
}

/**
 * Create a valid Modifier object with defaults
 * @param {Object} data - Modifier data
 * @returns {Modifier} Valid modifier object
 */
export function createModifier(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('createModifier: data must be object');
  }

  const {
    source,
    sourceId,
    sourceName,
    target,
    type,
    value,
    enabled = true,
    priority = 500,
    conditions = [],
    description = ''
  } = data;

  // Validate required fields
  if (!source || !sourceName || !target || !type || value === undefined) {
    throw new Error(`createModifier: missing required fields: source=${source}, sourceName=${sourceName}, target=${target}, type=${type}, value=${value}`);
  }

  // Validate type
  if (!Object.values(ModifierType).includes(type)) {
    throw new Error(`createModifier: invalid type "${type}"`);
  }

  // Validate source
  if (!Object.values(ModifierSource).includes(source)) {
    throw new Error(`createModifier: invalid source "${source}"`);
  }

  // Validate value
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`createModifier: value must be finite number, got ${value}`);
  }

  // Generate ID if not provided
  const id = data.id || `${sourceId || source}_${sourceName}_${target}`.replace(/[^a-z0-9]/gi, '_');

  return {
    id,
    source,
    sourceId: sourceId || source,
    sourceName,
    target,
    type,
    value: Number(value),
    enabled: enabled === true,
    priority: Math.max(0, Math.min(1000, Number(priority) || 500)),
    conditions: Array.isArray(conditions) ? conditions : [],
    description: description || `${sourceName} ${value > 0 ? '+' : ''}${value}`,
    // Optional identity fields (contribution identity and circumstance identity); present only when the producer supplies them.
    ...Object.fromEntries(['ruleId', 'application', 'instance', 'circumstance']
      .filter((k) => typeof data[k] === 'string' && data[k]).map((k) => [k, data[k]]))
  };
}

/**
 * Get stacking rule for a modifier type
 * @param {string} type - Modifier type
 * @returns {string} Stacking rule name
 */
export function getStackingRule(type) {
  return STACKING_RULES[type] || 'stack';
}

/**
 * Check if target key is valid
 * @param {string} target - Target key to validate
 * @returns {boolean} True if valid target
 */
export function isValidTarget(target) {
  if (!target || typeof target !== 'string') return false;

  for (const pattern of Object.values(VALID_TARGET_PATTERNS)) {
    if (pattern.test(target)) return true;
  }

  return false;
}

/**
 * Compare two modifiers by priority (for sorting)
 * @param {Modifier} a
 * @param {Modifier} b
 * @returns {number} -1, 0, or 1 (for sort)
 */
export function compareModifierPriority(a, b) {
  const aPriority = Number(a?.priority ?? 500);
  const bPriority = Number(b?.priority ?? 500);

  if (aPriority !== bPriority) {
    return aPriority - bPriority;
  }

  // Tiebreaker: alphabetical by source
  return (a?.sourceName ?? '').localeCompare(b?.sourceName ?? '');
}

export default Object.freeze({
  ModifierType,
  ModifierSource,
  STACKING_RULES,
  VALID_TARGET_PATTERNS,
  isValidModifier,
  createModifier,
  getStackingRule,
  isValidTarget,
  compareModifierPriority
});
