/**
 * Canonical flag helpers for SWSE documents.
 *
 * Canonical (and only) namespace: 'foundryvtt-swse' (owner ruling D-4 / AD-014). There is no legacy-scope fallback and no
 * Document.prototype bridge: callers pass the canonical scope to getFlag/setFlag/unsetFlag directly.
 */

export const SWSE_FLAG_SCOPE = 'foundryvtt-swse';

/**
 * Read a flag from the canonical namespace.
 *
 * @param {foundry.abstract.Document} doc
 * @param {string} key
 * @param {*} [fallback=null]
 * @returns {*}
 */
export function getSwseFlag(doc, key, fallback = null) {
  const value = doc?.getFlag?.(SWSE_FLAG_SCOPE, key);
  return value !== undefined ? value : fallback;
}

/**
 * Write a flag to the canonical namespace.
 *
 * @param {foundry.abstract.Document} doc
 * @param {string} key
 * @param {*} value
 * @returns {Promise}
 */
export function setSwseFlag(doc, key, value) {
  return doc.setFlag?.(SWSE_FLAG_SCOPE, key, value);
}

/**
 * Remove a flag from the canonical namespace.
 *
 * @param {foundry.abstract.Document} doc
 * @param {string} key
 * @returns {Promise}
 */
export function unsetSwseFlag(doc, key) {
  return doc.unsetFlag?.(SWSE_FLAG_SCOPE, key);
}

/**
 * Read multiple flags at once from a document.
 *
 * @param {foundry.abstract.Document} doc
 * @param {string[]} keys
 * @returns {Object}
 */
export function getSwseFlags(doc, keys) {
  return Object.fromEntries(keys.map(k => [k, getSwseFlag(doc, k)]));
}
