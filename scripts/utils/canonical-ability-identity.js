/**
 * Canonical ability identity (pure). One authority for "which ability is this owned item":
 *   feats   -> canonical identityKey (`feat::<book>::p<page>::<slug>`)
 *   talents -> the registry id the pack stamps (`flags.foundryvtt-swse.id` = `swse.talent.<slug_with_underscores>`)
 * Display names are NOT identity for canonical content; the (base) name is a fallback ONLY for an item
 * that carries no canonical identity (legacy/homebrew).
 */
const norm = (value) => String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export function canonicalFeatSlug(item) {
  const key = item?.flags?.['foundryvtt-swse']?.canonicalFeat?.identityKey ?? item?.system?.canonicalFeat?.identityKey ?? null;
  if (typeof key === 'string' && key.startsWith('feat::')) return key.split('::').pop() || null;
  const id = item?.flags?.['foundryvtt-swse']?.id;
  const m = typeof id === 'string' ? /^swse\.(?:feat|talent)\.(.+)$/.exec(id) : null;
  return m ? m[1].replace(/_/g, '-') : null;
}

/** Owned, enabled instance of the ability `slug` (identity first, base name only for non-canonical items). Returns the Item or null. */
export function ownedAbilityInstance(actor, { type, slug }) {
  const wanted = norm(slug);
  for (const item of Array.from(actor?.items ?? [])) {
    if (item?.type !== type || item?.system?.disabled === true) continue;
    const canonical = canonicalFeatSlug(item);
    const base = norm(String(item?.name ?? '').replace(/\([^)]*\)/g, ''));
    if (canonical !== null ? canonical === wanted : base === wanted) return item;
  }
  return null;
}

/** Full canonical feat identity (`feat::<book>::p<page>::<slug>`) or null for an item without one (legacy/homebrew). */
export function canonicalFeatIdentity(item) {
  const key = item?.flags?.['foundryvtt-swse']?.canonicalFeat?.identityKey ?? item?.system?.canonicalFeat?.identityKey ?? null;
  return typeof key === 'string' && key.startsWith('feat::') ? key : null;
}

/**
 * One instance per feat identity, in item order (for non-repeatable feats whose benefit must count once). Identity is the canonical
 * identityKey, so same-name feats from different publications stay distinct. An item with no canonical identity falls back to its base
 * name and is dropped when a canonical instance with the same slug is already present (a legacy copy of a canonical feat is the same feat).
 */
export function distinctFeatInstances(items) {
  const list = Array.from(items ?? []);
  const canonicalSlugs = new Set(list.filter((i) => canonicalFeatIdentity(i)).map(canonicalFeatSlug));
  const seenIdentities = new Set();
  const seenLegacy = new Set();
  return list.filter((item) => {
    const identity = canonicalFeatIdentity(item);
    if (identity) {
      if (seenIdentities.has(identity)) return false;
      seenIdentities.add(identity);
      return true;
    }
    const base = norm(String(item?.name ?? '').replace(/\([^)]*\)/g, ''));
    if (canonicalSlugs.has(base) || seenLegacy.has(base)) return false;
    seenLegacy.add(base);
    return true;
  });
}
