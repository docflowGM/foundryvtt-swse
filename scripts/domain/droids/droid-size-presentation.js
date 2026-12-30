/**
 * Droid size presentation (FC-028 / FC-144 follow-up).
 *
 * Owner ruling (Doc, Store rule): 23 stock droids have no published chassis size. They stay purchasable but are labelled
 * "Size Unresolved"; unknown is NEVER shown as Medium and no default is applied. This module is presentation-only: it classifies a
 * raw size value for display and preserves the unresolved state in UI models. It changes no mechanic and grants no size.
 *
 * A GM-assigned size (droidSizeOverride record, see engine/droids/droid-size-override.js) is labelled as a GM determination and is
 * never presented as a published sourcebook value.
 */
import { normalizeDroidSizeOrNull } from './droid-size-rules.js';

export const DROID_SIZE_UNRESOLVED_LABEL = 'Size Unresolved';
export const DROID_SIZE_UNRESOLVED_NOTICE = 'Size Unresolved — GM verification required for size-dependent mechanics.';
export const SHIELD_CLASS_UNRESOLVED_NOTICE = 'Shield class unresolved: GM must reconcile.';

/** P5C-RATCHET-AMEND-39: the notice for an incomplete Reflex Defense names every reason ('size-unresolved', 'shield-class-unresolved'). */
export function reflexIncompleteNotice(reasons = []) {
  const parts = [];
  if (reasons.includes('size-unresolved')) parts.push(DROID_SIZE_UNRESOLVED_NOTICE);
  if (reasons.includes('shield-class-unresolved')) parts.push(SHIELD_CLASS_UNRESOLVED_NOTICE);
  return parts.length ? parts.join(' ') : DROID_SIZE_UNRESOLVED_NOTICE;
}

/**
 * @param {*} raw  size value
 * @param {{override?: {size?:string}|null}} [options] droidSizeOverride record, when the actor carries one
 * @returns {{status:'RESOLVED'|'GM_OVERRIDE'|'UNRESOLVED', key:string, label:string, unresolved:boolean, source:'PUBLISHED'|'GM_OVERRIDE'|null}}
 */
export function resolveDroidSizePresentation(raw, { override = null } = {}) {
  const key = normalizeDroidSizeOrNull(raw);
  if (!key) return { status: 'UNRESOLVED', key: '', label: DROID_SIZE_UNRESOLVED_LABEL, unresolved: true, source: null };
  const label = key.charAt(0).toUpperCase() + key.slice(1);
  if (override && normalizeDroidSizeOrNull(override.size) === key) {
    return { status: 'GM_OVERRIDE', key, label: `${label} (GM override)`, unresolved: false, source: 'GM_OVERRIDE' };
  }
  return { status: 'RESOLVED', key, label, unresolved: false, source: 'PUBLISHED' };
}
