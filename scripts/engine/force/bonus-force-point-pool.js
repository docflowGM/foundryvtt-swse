/**
 * Bonus Force Point pool — single read/write location (findings F-TAL-007, F-FRC-003; flag namespace per owner ruling D-4 / AD-014).
 *
 * CONTRACT
 *  - The pool is persisted at exactly one location: `flags.foundryvtt-swse.bonusForcePoints` (the canonical SWSE flag namespace, the
 *    same scope that holds `forcePointLedger`).
 *  - Every write goes through {@link bonusPoolUpdate}; every read goes through {@link readBonusPool}. Reads never write.
 *  - There is no second stored copy and no merge logic: the clean V2 cutover (D-22) retired the historical dual-scope data the earlier
 *    reconciliation existed for.
 *
 * This module is a pure leaf (no engine imports) so any layer can use it without creating a dependency cycle.
 */
const KEY = 'bonusForcePoints';
export const BONUS_POOL_CANONICAL_SCOPE = 'foundryvtt-swse';
/** The single persisted location. */
export const BONUS_POOL_PATH = `flags.${BONUS_POOL_CANONICAL_SCOPE}.${KEY}`;

const isPool = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * The bonus Force Point pool for an actor ({} when none). Read-only.
 * @param {Actor} actor
 */
export function readBonusPool(actor) {
  const stored = actor?.flags?.[BONUS_POOL_CANONICAL_SCOPE]?.[KEY];
  if (isPool(stored)) return stored;
  // Fixtures / non-document actors that expose only getFlag:
  const viaGetFlag = (() => { try { return actor?.getFlag?.(BONUS_POOL_CANONICAL_SCOPE, KEY); } catch { return undefined; } })();
  return isPool(viaGetFlag) ? viaGetFlag : {};
}

/**
 * The update fragment that persists `pool` to the single location.
 * Merge it into the caller's ActorEngine update: `Object.assign(update, bonusPoolUpdate(actor, pool))`.
 */
export function bonusPoolUpdate(_actor, pool) {
  return { [BONUS_POOL_PATH]: pool };
}

/**
 * Normalize a stored pool into spendable entries (a legacy aggregate `value` becomes one entry).
 * Single implementation: previously duplicated verbatim in ForceExecutor and GuardianSpiritActions.
 */
export function normalizeBonusEntries(pool = {}) {
  const entries = Array.isArray(pool.entries) ? pool.entries.map((entry, index) => ({
    id: String(entry?.id ?? `bonus-${index}`),
    source: String(entry?.source ?? 'Bonus Force Point'),
    value: Math.max(0, Number(entry?.value ?? 0) || 0),
    max: Math.max(0, Number(entry?.max ?? entry?.value ?? 0) || 0),
    restrictions: entry?.restrictions ?? entry?.restriction ?? '',
    expires: entry?.expires ?? '',
    encounterId: entry?.encounterId ?? null,
    createdAt: entry?.createdAt ?? null
  })).filter(entry => entry.value > 0) : [];
  const legacyValue = Math.max(0, Number(pool.value ?? 0) || 0);
  const entryTotal = entries.reduce((sum, entry) => sum + entry.value, 0);
  if (!entries.length && legacyValue > 0) {
    entries.push({ id: 'legacy-bonus-force-points', source: Array.isArray(pool.sources) && pool.sources.length ? pool.sources.join(', ') : 'Bonus Force Point', value: legacyValue, max: Math.max(legacyValue, Number(pool.max ?? legacyValue) || legacyValue), restrictions: pool.note ?? '', expires: '', encounterId: null, createdAt: null });
  } else if (legacyValue > entryTotal) {
    entries.push({ id: 'legacy-bonus-force-points', source: 'Bonus Force Point', value: legacyValue - entryTotal, max: legacyValue - entryTotal, restrictions: pool.note ?? '', expires: '', encounterId: null, createdAt: null });
  }
  return entries;
}

/**
 * Build a persisted pool object from entries. Single implementation: previously duplicated verbatim in ForceExecutor and
 * the Force Point feat actions.
 */
export function buildBonusPool(entries = [], existing = {}) {
  const clean = entries.filter(entry => Math.max(0, Number(entry.value) || 0) > 0);
  const value = clean.reduce((sum, entry) => sum + Math.max(0, Number(entry.value) || 0), 0);
  const max = clean.reduce((sum, entry) => sum + Math.max(0, Number(entry.max ?? entry.value) || 0), 0);
  return {
    ...existing,
    value,
    max: Math.max(value, max),
    sources: [...new Set(clean.map(entry => entry.source).filter(Boolean))],
    entries: clean,
    note: existing.note || 'Bonus Force Points are spent before normal Force Points and may have source-specific restrictions.'
  };
}
