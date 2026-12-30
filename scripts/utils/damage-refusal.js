/**
 * AMEND-28 owner correction (2026-12-30): a refused / blocked / adjudication-required damage result is never reported as landed damage.
 * One shared reader of the engine result so every message path says the same thing and none of them spends or settles anything.
 */
export const DAMAGE_REFUSED_TEXT = 'damage refused, GM adjudication required';

/** True when an engine / actor / damage-system result says the damage did NOT land and the GM must adjudicate. */
export function isDamageRefused(result) {
  if (!result || typeof result !== 'object') return false;
  if (result.adjudicationRequired === true || result.blocked === true || result.refused === true) return true;
  // DamageTimingRiderAdapter.applyDamage nests the engine result under .result
  if (result.result && typeof result.result === 'object' && result.result !== result) return isDamageRefused(result.result);
  return false;
}

/** Player-facing refusal sentence, optionally naming the target. */
export function damageRefusedMessage(name = null) {
  return `${name ? `${name}: ` : ''}${DAMAGE_REFUSED_TEXT}. Nothing was applied or recorded.`;
}
