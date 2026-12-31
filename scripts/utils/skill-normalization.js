import { HouseRuleService } from "/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js";
const ATHLETICS_COMPONENT_KEYS = ['acrobatics', 'climb', 'jump', 'swim'];
const ATHLETICS_COMPONENT_NAMES = ['Acrobatics', 'Climb', 'Jump', 'Swim'];

/**
 * Returns true when the Athletics Consolidation house rule is active.
 * Cached per call to avoid repeated setting reads in tight loops.
 */
function athleticsConsolidationActive() {
  return HouseRuleService.getBoolean('athleticsConsolidation', false);
}

// Knowledge disciplines are usable untrained: Common Knowledge (DC 10) has no training gate; Expert Knowledge is a trained-only Skill Use
// (Core Rulebook printed p.68; AUD-RQ-SKL-003; docs/audits/SWSE_Skill_Ecosystem_Canonical_Audit_Master.md). Skill Engine cutover, stage 6.
const CANONICAL_SKILL_DEFS = {
  acrobatics: { label: 'Acrobatics', defaultAbility: 'dex', untrained: true, armorPenalty: true },
  climb: { label: 'Climb', defaultAbility: 'str', untrained: true, armorPenalty: true },
  deception: { label: 'Deception', defaultAbility: 'cha', untrained: true, armorPenalty: false },
  endurance: { label: 'Endurance', defaultAbility: 'con', untrained: true, armorPenalty: true },
  gatherInformation: { label: 'Gather Information', defaultAbility: 'cha', untrained: true, armorPenalty: false },
  initiative: { label: 'Initiative', defaultAbility: 'dex', untrained: true, armorPenalty: true },
  jump: { label: 'Jump', defaultAbility: 'str', untrained: true, armorPenalty: true },
  knowledgeBureaucracy: { label: 'Knowledge (Bureaucracy)', defaultAbility: 'int', untrained: true, armorPenalty: false },
  knowledgeGalacticLore: { label: 'Knowledge (Galactic Lore)', defaultAbility: 'int', untrained: true, armorPenalty: false },
  knowledgeLifeSciences: { label: 'Knowledge (Life Sciences)', defaultAbility: 'int', untrained: true, armorPenalty: false },
  knowledgePhysicalSciences: { label: 'Knowledge (Physical Sciences)', defaultAbility: 'int', untrained: true, armorPenalty: false },
  knowledgeSocialSciences: { label: 'Knowledge (Social Sciences)', defaultAbility: 'int', untrained: true, armorPenalty: false },
  knowledgeTactics: { label: 'Knowledge (Tactics)', defaultAbility: 'int', untrained: true, armorPenalty: false },
  knowledgeTechnology: { label: 'Knowledge (Technology)', defaultAbility: 'int', untrained: true, armorPenalty: false },
  // Mechanics is trained-only; untrained Aid Another on a Mechanics check is permitted (Core p.62 Table 4-2, October 2008 errata; master audit
  // P0-143). Ride takes the armor check penalty (Table 4-2). Skill Engine cutover, stage 6.
  mechanics: { label: 'Mechanics', defaultAbility: 'int', untrained: false, untrainedAidAnother: true, armorPenalty: false },
  perception: { label: 'Perception', defaultAbility: 'wis', untrained: true, armorPenalty: false },
  persuasion: { label: 'Persuasion', defaultAbility: 'cha', untrained: true, armorPenalty: false },
  pilot: { label: 'Pilot', defaultAbility: 'dex', untrained: true, armorPenalty: false },
  ride: { label: 'Ride', defaultAbility: 'dex', untrained: true, armorPenalty: true },
  stealth: { label: 'Stealth', defaultAbility: 'dex', untrained: true, armorPenalty: true },
  survival: { label: 'Survival', defaultAbility: 'wis', untrained: true, armorPenalty: false },
  swim: { label: 'Swim', defaultAbility: 'str', untrained: true, armorPenalty: true },
  treatInjury: { label: 'Treat Injury', defaultAbility: 'wis', untrained: true, armorPenalty: false },
  useComputer: { label: 'Use Computer', defaultAbility: 'int', untrained: true, armorPenalty: false },
  useTheForce: { label: 'Use the Force', defaultAbility: 'cha', untrained: true, armorPenalty: false },
  // Athletics: consolidated skill (house rule). Always present so feat prereq data
  // that already references "Athletics" or "athletics" resolves correctly at all times.
  athletics: { label: 'Athletics', defaultAbility: 'dex', untrained: true, armorPenalty: true, _consolidated: true }
};

// Compact lowercase form of each canonical key ("usetheforce" -> "useTheForce"); see canonicalizeSkillKey.
const CANONICAL_SKILL_KEY_BY_COMPACT = Object.freeze(
  Object.fromEntries(Object.keys(CANONICAL_SKILL_DEFS).map((k) => [k.toLowerCase(), k]))
);

const SKILL_KEY_ALIASES = {
  'Acrobatics': 'acrobatics',
  'Climb': 'climb',
  'Deception': 'deception',
  'Endurance': 'endurance',
  'Gather Information': 'gatherInformation',
  gatherInfo: 'gatherInformation',
  gatherInformation: 'gatherInformation',
  'Initiative': 'initiative',
  'Jump': 'jump',
  'Knowledge (Bureaucracy)': 'knowledgeBureaucracy',
  'Knowledge Bureaucracy': 'knowledgeBureaucracy',
  knowledgeBureaucracy: 'knowledgeBureaucracy',
  'Knowledge (Galactic Lore)': 'knowledgeGalacticLore',
  'Knowledge Galactic Lore': 'knowledgeGalacticLore',
  knowledgeGalacticLore: 'knowledgeGalacticLore',
  'Knowledge (Life Sciences)': 'knowledgeLifeSciences',
  'Knowledge Life Sciences': 'knowledgeLifeSciences',
  knowledgeLifeSciences: 'knowledgeLifeSciences',
  'Knowledge (Physical Sciences)': 'knowledgePhysicalSciences',
  'Knowledge Physical Sciences': 'knowledgePhysicalSciences',
  knowledgePhysicalSciences: 'knowledgePhysicalSciences',
  'Knowledge (Social Sciences)': 'knowledgeSocialSciences',
  'Knowledge Social Sciences': 'knowledgeSocialSciences',
  knowledgeSocialSciences: 'knowledgeSocialSciences',
  'Knowledge (Tactics)': 'knowledgeTactics',
  'Knowledge Tactics': 'knowledgeTactics',
  knowledgeTactics: 'knowledgeTactics',
  'Knowledge (Technology)': 'knowledgeTechnology',
  'Knowledge Technology': 'knowledgeTechnology',
  knowledgeTechnology: 'knowledgeTechnology',
  'Mechanics': 'mechanics',
  'Perception': 'perception',
  'Persuasion': 'persuasion',
  'Pilot': 'pilot',
  pilot: 'pilot',
  'Piloting': 'pilot',
  piloting: 'pilot',
  'Ride': 'ride',
  'Stealth': 'stealth',
  'Survival': 'survival',
  'Swim': 'swim',
  'Treat Injury': 'treatInjury',
  treatInjury: 'treatInjury',
  'Use Computer': 'useComputer',
  useComputer: 'useComputer',
  'Use the Force': 'useTheForce',
  useTheForce: 'useTheForce',
  // Athletics consolidated skill aliases
  'Athletics': 'athletics',
  athletics: 'athletics'
};

function coerceBoolean(value) {
  return value === true || value === 'true' || value === 1 || value === '1';
}

function coerceNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function inferLegacyTotal(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

// Canonical skill document ids (packs/skills.db) -> runtime skill keys. Compiled prerequisite structures and some authored data reference
// skills by these ids; resolving them here keeps every consumer on one table and keeps raw ids out of player-facing text.
const CANONICAL_SKILL_ID_TO_KEY = Object.freeze({
  '2b9e43f710664b31': 'useTheForce',
  '34a9c3f170eb9f40': 'climb',
  '35df8faa4878f2c5': 'endurance',
  '426945d1fc765a5d': 'survival',
  '43c5941072ec78af': 'perception',
  '633a13c5fa6101d7': 'treatInjury',
  '6d2ac22d9fcf402f': 'stealth',
  '745a5686d6f21e8c': 'mechanics',
  '8f5e21f92d6d976b': 'useComputer',
  '9410ce2dfb6cefcb': 'deception',
  '97f68d85ad68b921': 'jump',
  'a3855d8f08016487': 'knowledge',
  'a6c5e98148aad9a9': 'acrobatics',
  'b554f3e5a55ad53f': 'persuasion',
  'b8dad0c963f046c6': 'pilot',
  'c9bf381579013b18': 'gatherInformation',
  'cb5493f65f0bdb62': 'initiative',
  'd0b0f5e45327b476': 'ride',
  'f77c3576d22552fe': 'swim',
});

/** Player-facing label for a skill key or canonical skill id ("6d2ac22d9fcf402f" -> "Stealth"). Null when unknown. */
export function skillDisplayLabel(keyOrId) {
  const raw = String(keyOrId ?? '').trim();
  if (!raw) return null;
  const key = CANONICAL_SKILL_ID_TO_KEY[raw] ?? canonicalizeSkillKey(raw);
  if (key === 'knowledge') return 'Knowledge';
  return CANONICAL_SKILL_DEFS[key]?.label ?? null;
}

export function canonicalizeSkillKey(rawKey) {
  if (!rawKey) {
    return null;
  }

  if (SKILL_KEY_ALIASES[rawKey]) {
    return SKILL_KEY_ALIASES[rawKey];
  }

  const key = String(rawKey).trim();
  if (!key || /^(null|undefined|nan)$/i.test(key)) {
    return null;
  }

  if (CANONICAL_SKILL_ID_TO_KEY[key]) {
    return CANONICAL_SKILL_ID_TO_KEY[key];
  }

  const knowledgeMatch = key.match(/^Knowledge\s*\((.+)\)$/i);
  if (knowledgeMatch) {
    const suffix = String(knowledgeMatch[1] || '')
      .replace(/[^a-zA-Z0-9]+(.)/g, (_, ch) => ch.toUpperCase())
      .replace(/[^a-zA-Z0-9]/g, '');
    return suffix ? `knowledge${suffix.charAt(0).toUpperCase()}${suffix.slice(1)}` : 'knowledge';
  }

  const normalized = key
    .replace(/[^a-zA-Z0-9]+(.)/g, (_, ch) => ch.toUpperCase())
    .replace(/[^a-zA-Z0-9]/g, '');

  // Compact lowercase slugs used by authored data ("usetheforce", "treatinjury") name canonical skills too.
  const compact = CANONICAL_SKILL_KEY_BY_COMPACT[normalized.toLowerCase()];
  if (compact) return compact;

  return normalized ? normalized.charAt(0).toLowerCase() + normalized.slice(1) : null;
}


function normalizeSkillEntry(skillKey, rawValue) {
  const defaultAbility = CANONICAL_SKILL_DEFS[skillKey]?.defaultAbility || '';
  const base = {
    trained: false,
    focused: false,
    miscMod: 0,
    selectedAbility: defaultAbility,
    total: 0
  };

  if (rawValue && typeof rawValue === 'object' && !Array.isArray(rawValue)) {
    const legacyTotal = inferLegacyTotal(rawValue.legacyTotal ?? rawValue.total);
    return {
      ...base,
      ...rawValue,
      trained: coerceBoolean(rawValue.trained),
      focused: coerceBoolean(rawValue.focused),
      miscMod: coerceNumber(rawValue.miscMod, 0),
      selectedAbility: typeof rawValue.selectedAbility === 'string' && rawValue.selectedAbility.trim()
        ? rawValue.selectedAbility
        : (typeof rawValue.ability === 'string' && rawValue.ability.trim() ? rawValue.ability : defaultAbility),
      total: coerceNumber(rawValue.total, legacyTotal ?? 0),
      legacyTotal,
      legacyStaticTotal: rawValue.legacyStaticTotal === true
    };
  }

  const legacyTotal = inferLegacyTotal(rawValue);
  return {
    ...base,
    total: legacyTotal ?? 0,
    legacyTotal,
    legacyStaticTotal: legacyTotal !== null
  };
}

export function normalizeSkillMap(rawSkills, options = {}) {
  const includeDefaults = options.includeDefaults !== false;
  const normalized = {};
  const input = rawSkills && typeof rawSkills === 'object' ? rawSkills : {};

  for (const [rawKey, rawValue] of Object.entries(input)) {
    const skillKey = canonicalizeSkillKey(rawKey);
    if (!skillKey || !CANONICAL_SKILL_DEFS[skillKey]) continue;
    normalized[skillKey] = normalizeSkillEntry(skillKey, rawValue);
  }

  if (includeDefaults) {
    for (const [skillKey, def] of Object.entries(CANONICAL_SKILL_DEFS)) {
      normalized[skillKey] ??= normalizeSkillEntry(skillKey, {
        selectedAbility: def.defaultAbility
      });
    }
  }

  return normalized;
}

/** The individual Knowledge skills. Each one is its own trainable skill (Core Rulebook printed p.68). */
export const KNOWLEDGE_SKILL_KEYS = Object.freeze(Object.keys(CANONICAL_SKILL_DEFS).filter((key) => key.startsWith('knowledge')));

/** "Knowledge(all skills, taken individually)", "Knowledge (All)" or "Knowledge (Any)": a class-skill entry that names no single skill. */
export function isKnowledgeWildcard(ref) {
  const raw = ref && typeof ref === 'object' ? (ref.name || ref.label || ref.key || ref.id || '') : ref;
  return /^knowledge(all|any)(skills(takenindividually)?)?$/.test(String(raw ?? '').toLowerCase().replace(/[^a-z0-9]/g, ''));
}

/** Class-skill entries as published -> canonical skill keys, with a Knowledge wildcard expanded. The published entry is never rewritten. */
export function expandClassSkillKeys(refs = []) {
  const keys = new Set();
  for (const ref of Array.isArray(refs) ? refs : [refs]) {
    if (isKnowledgeWildcard(ref)) { KNOWLEDGE_SKILL_KEYS.forEach((key) => keys.add(key)); continue; }
    const candidates = ref && typeof ref === 'object' ? [ref.key, ref.name, ref.label, ref.id, ref._id] : [ref];
    const key = candidates.map((candidate) => canonicalizeSkillKey(candidate)).find((candidate) => CANONICAL_SKILL_DEFS[candidate]);
    if (key) keys.add(key);
  }
  return Array.from(keys);
}

/**
 * Derived entry the sheet displays for the consolidated Athletics skill (house rule). The Skill Engine's own `athletics` entry is the
 * authority (ability, half level, typed contributions and total); the best component total is only a fallback when the engine has produced
 * no Athletics entry. Never clamped: a genuine negative total is shown as is.
 */
export function resolveConsolidatedAthleticsDerived(derivedSkills = {}, systemSkills = {}) {
  const engine = derivedSkills?.athletics;
  if (engine && typeof engine === 'object' && Number.isFinite(Number(engine.total))) return engine;
  const totals = ATHLETICS_COMPONENT_KEYS
    .map((key) => Number((derivedSkills?.[key] ?? systemSkills?.[key])?.total))
    .filter(Number.isFinite);
  return { total: totals.length ? Math.max(...totals) : 0 };
}

export { CANONICAL_SKILL_DEFS };
