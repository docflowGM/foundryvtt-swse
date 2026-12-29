/**
 * Droid size rules (FC-028 / FC-144): the ONE place that decides whether a droid size is known.
 *
 * Owner rulings (Doc, 2026-12-29): an unknown size is never Medium and never any other size. Only a NEW player-created droid
 * may start at Medium with walking locomotion (an editable starting selection, see DROID_NEW_PLAYER_DEFAULT_SIZE); stock droids,
 * NPCs, imported characters and records with unresolved source data must not inherit it.
 *
 * Pure module: no Foundry globals, no mutation.
 */

export const DROID_PUBLISHED_SIZES = Object.freeze(['fine', 'diminutive', 'tiny', 'small', 'medium', 'large', 'huge', 'gargantuan', 'colossal']);

/** The only legitimate default: the starting selection of a NEW player-created droid in the builder. */
export const DROID_NEW_PLAYER_DEFAULT_SIZE = 'medium';

/** Lower-cased published size, or null when the value is not one of the nine SWSE sizes (blank, undefined, "tall", ...). */
export function normalizeDroidSizeOrNull(value) {
  const key = String(value ?? '').trim().toLowerCase();
  return DROID_PUBLISHED_SIZES.includes(key) ? key : null;
}

/**
 * First known size among the candidates, in order; null when none is known. Never substitutes a default.
 * Use for reading a size off an actor (system.size, droidSystems.size, droidSize).
 */
export function firstKnownDroidSize(...candidates) {
  for (const candidate of candidates) {
    const size = normalizeDroidSizeOrNull(candidate);
    if (size) return size;
  }
  return null;
}

/**
 * Core Rulebook droid speed table: "Up to Small" is ONE column covering Fine, Diminutive, Tiny and Small.
 * The locomotion tables key that column as 'tiny'/'small' (equal values); Fine and Diminutive read the same column.
 */
export function droidLocomotionSpeedKey(size) {
  const key = normalizeDroidSizeOrNull(size);
  if (!key) return null;
  return (key === 'fine' || key === 'diminutive') ? 'tiny' : key;
}

/** Printed locomotion speed (squares) for a size, or null. Stationary (0) is a valid printed value; nothing is invented. */
export function getPublishedLocomotionSpeed(definition, size) {
  const key = droidLocomotionSpeedKey(size);
  if (!key || !definition) return null;
  const printed = definition.speeds?.[key] ?? definition.baseSpeed?.[key];
  return Number.isFinite(printed) && printed >= 0 ? printed : null;
}
