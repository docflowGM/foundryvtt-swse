/**
 * Droid size presentation (FC-028 / FC-144 follow-up).
 *
 * Owner ruling (Doc, Store rule): 23 stock droids have no published chassis size. They stay purchasable but are labelled
 * "Size Unresolved"; unknown is NEVER shown as Medium and no default is applied. This module is presentation-only: it classifies a
 * raw size value for display and preserves the unresolved state in UI models. It changes no mechanic and grants no size.
 */
export const DROID_SIZE_UNRESOLVED_LABEL = 'Size Unresolved';
const PUBLISHED_SIZES = ['fine', 'diminutive', 'tiny', 'small', 'medium', 'large', 'huge', 'gargantuan', 'colossal'];

/** @returns {{status:'RESOLVED'|'UNRESOLVED', key:string, label:string, unresolved:boolean}} */
export function resolveDroidSizePresentation(raw) {
  const key = String(raw ?? '').trim().toLowerCase();
  if (!PUBLISHED_SIZES.includes(key)) {
    return { status: 'UNRESOLVED', key: '', label: DROID_SIZE_UNRESOLVED_LABEL, unresolved: true };
  }
  return { status: 'RESOLVED', key, label: key.charAt(0).toUpperCase() + key.slice(1), unresolved: false };
}
