/**
 * PKG-E1 (F-PRG-001 / AD-007): canonical ability-score authority for ability prerequisites.
 * Folded verbatim from the former runtime patch scripts/patches/canonical-ability-prerequisite-hotfix.js, which wrapped PrerequisiteChecker._checkAbilityRequirement
 * at load time. PrerequisiteChecker now calls applyCanonicalAbilityAuthority() itself, so the result no longer depends on import/registration order.
 * V2 sheets and progression write system.attributes as the canonical ability ledger; system.abilities is a compatibility mirror that can be stale.
 */

const ABILITY_ALIASES = Object.freeze({
  str: 'str',
  strength: 'str',
  dex: 'dex',
  dexterity: 'dex',
  con: 'con',
  constitution: 'con',
  int: 'int',
  intelligence: 'int',
  wis: 'wis',
  wisdom: 'wis',
  cha: 'cha',
  charisma: 'cha',
});

const ABILITY_LABELS = Object.freeze({
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Wisdom',
  cha: 'Charisma',
});

function finiteNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function resolveAbilityKey(prerequisite = {}) {
  const raw = prerequisite?.ability
    ?? prerequisite?.attribute
    ?? prerequisite?.abilityKey
    ?? prerequisite?.attributeKey
    ?? prerequisite?.key
    ?? prerequisite?.name
    ?? '';
  return ABILITY_ALIASES[String(raw).trim().toLowerCase()] || null;
}

function resolveRequiredScore(prerequisite = {}, fallback = 10) {
  for (const value of [
    prerequisite?.minimum,
    prerequisite?.min,
    prerequisite?.value,
    prerequisite?.score,
    prerequisite?.required,
    fallback,
  ]) {
    const numeric = finiteNumber(value);
    if (numeric !== null) return numeric;
  }
  return 10;
}

function scoreFromCanonicalAttribute(actor, key) {
  const attribute = actor?.system?.attributes?.[key];
  if (!attribute || typeof attribute !== 'object') return null;

  const direct = finiteNumber(attribute.total ?? attribute.score);
  if (direct !== null) return direct;

  const base = finiteNumber(attribute.base ?? attribute.value);
  if (base === null) return null;

  return base + [
    attribute.racial,
    attribute.species,
    attribute.enhancement,
    attribute.misc,
    attribute.untyped,
    attribute.temp,
    attribute.temporary,
  ].reduce((sum, value) => sum + (finiteNumber(value) ?? 0), 0);
}

function scoreFromLegacyAbility(actor, key) {
  const ability = actor?.system?.abilities?.[key];
  if (ability === null || ability === undefined) return null;
  if (typeof ability !== 'object') return finiteNumber(ability);

  const direct = finiteNumber(ability.total ?? ability.score ?? ability.value);
  if (direct !== null) return direct;

  const base = finiteNumber(ability.base);
  if (base === null) return null;
  return base + [
    ability.racial,
    ability.species,
    ability.enhancement,
    ability.misc,
    ability.temp,
    ability.temporary,
  ].reduce((sum, value) => sum + (finiteNumber(value) ?? 0), 0);
}

function pendingAbilityIncrease(pending = {}, key) {
  const candidates = [
    pending?.attributes?.increases?.[key],
    pending?.abilityIncreases?.[key],
    pending?.selectedAttributes?.increases?.[key],
    pending?.pendingAttributes?.increases?.[key],
  ];
  for (const candidate of candidates) {
    const numeric = finiteNumber(candidate);
    if (numeric !== null) return numeric;
  }
  return 0;
}

function pendingDraftStatesScore(pending, key) {
  const draft = pending?.attributes || pending?.abilityIncreases || null;
  if (!draft || typeof draft !== 'object') return false;
  return finiteNumber(draft.finalValues?.[key]) !== null || finiteNumber(draft.values?.[key]) !== null;
}

function resolveCanonicalAbilityScore(actor, pending = {}, key) {
  if (!key) return null;
  const canonical = scoreFromCanonicalAttribute(actor, key);
  const legacy = scoreFromLegacyAbility(actor, key);

  // V2 character sheets and progression write system.attributes as the actor's
  // canonical ability ledger. system.abilities remains on many migrated actors
  // as a compatibility mirror and can be stale. Prefer the canonical ledger.
  const score = canonical ?? legacy;
  if (score === null) return null;
  return score + pendingAbilityIncrease(pending, key);
}

/**
 * Overlay the canonical-ledger result on the base interpreter's result. Returns the base result unchanged when the prerequisite names no ability or the actor has
 * no readable score in either ledger.
 */
export function applyCanonicalAbilityAuthority(originalResult, prerequisite, actor, fallbackMinimum = 10, pending = {}) {
  const key = resolveAbilityKey(prerequisite);
  // A pending draft that states the score outright (attributes.finalValues / attributes.values) is authoritative: the base reader's documented contract, pinned by
  // prerequisite-ability-score-authority.test.mjs. The former runtime patch ignored it; this is the one deliberate divergence from that patch's behavior.
  if (key && pendingDraftStatesScore(pending, key)) return originalResult;
  const actual = resolveCanonicalAbilityScore(actor, pending, key);
  if (!key || actual === null) return originalResult;

  const required = resolveRequiredScore(prerequisite, fallbackMinimum);
  const met = actual >= required;
  const label = ABILITY_LABELS[key] || key.toUpperCase();

  return {
    ...(originalResult || {}),
    met,
    actual,
    required,
    ability: key,
    canonicalAbilitySource: actor?.system?.attributes?.[key] ? 'system.attributes' : 'system.abilities',
    message: met
      ? ''
      : `Requires ${label} ${required} (you have ${actual})`,
  };
}
