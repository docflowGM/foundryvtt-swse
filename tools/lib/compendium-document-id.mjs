/**
 * Foundry document ids versus content keys, for every tool that writes or reads a compendium source.
 *
 * A compendium document's `_id` must be 16 alphanumeric characters; Foundry drops any other value when it builds the document. The content
 * key (`weapon-axe`, `species-cathar`, `fp_ballistakinesis`) is a different identity: rules, archetypes and canonical data name content by it,
 * and it never changes. A document whose content key is not a valid document id carries it in `flags.foundryvtt-swse.legacyId`.
 */
import { createHash } from 'node:crypto';

const NS = 'foundryvtt-swse';
const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
export const isFoundryId = (id) => typeof id === 'string' && /^[A-Za-z0-9]{16}$/.test(id);

/** Deterministic, pack-scoped document id for a content key: base62 of SHA-256("foundryvtt-swse:<pack>:<key>"), 16 characters. */
export function nativeId(pack, contentKey) {
  let n = BigInt(`0x${createHash('sha256').update(`${NS}:${pack}:${contentKey}`).digest('hex')}`);
  let out = '';
  for (let i = 0; i < 16; i += 1) { out += ALPHABET[Number(n % 62n)]; n /= 62n; }
  return out;
}

/** The document id a content key has in `pack`; a key that already is a valid document id is its own id. */
export const documentIdFor = (pack, contentKey) => (isFoundryId(contentKey) ? contentKey : nativeId(pack, contentKey));

/** The stable content key of a compendium document (its pre-migration id), whichever form the document is in. */
export const contentKeyOf = (doc) => doc?.flags?.[NS]?.legacyId ?? doc?._id ?? null;

/** The document as it is written to `pack`: a valid `_id`, with the content key kept as provenance. Valid documents are returned unchanged. */
export function toPackDocument(pack, doc) {
  if (isFoundryId(doc._id)) return doc;
  return { ...doc, _id: nativeId(pack, doc._id), flags: { ...(doc.flags ?? {}), [NS]: { ...(doc.flags?.[NS] ?? {}), legacyId: doc._id } } };
}
