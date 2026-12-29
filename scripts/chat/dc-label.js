/**
 * Presentation-only DC label formatter for chat/roll cards (FC-053).
 *
 * Distinguishes three states and never changes a roll result or a success decision:
 *  - numeric : a legitimate finite DC (0 is legitimate)  -> "DC 15"
 *  - unknown : a DC applies but its value is not known   -> "DC unknown"
 *  - absent  : no DC applies / was supplied              -> "" (no label at all)
 * Unknown is signalled by the caller via { applies: true }; otherwise a missing value is treated as absent.
 */
export function classifyDc(value, { applies = false } = {}) {
  if (value === null || value === undefined || typeof value === 'boolean') return applies ? 'unknown' : 'absent';
  if (typeof value === 'string') {
    const t = value.trim();
    if (!t || /^(null|undefined|nan|\?)$/i.test(t)) return applies ? 'unknown' : 'absent';
    return Number.isFinite(Number(t)) ? 'numeric' : 'unknown';
  }
  return Number.isFinite(Number(value)) ? 'numeric' : (applies ? 'unknown' : 'absent');
}

/** @returns {{state:'numeric'|'unknown'|'absent', value:number|null, text:string}} */
export function describeDc(value, opts = {}) {
  const state = classifyDc(value, opts);
  if (state === 'numeric') return { state, value: Number(value), text: `DC ${Number(value)}` };
  if (state === 'unknown') return { state, value: null, text: 'DC unknown' };
  return { state, value: null, text: '' };
}

export function formatDcLabel(value, opts = {}) {
  return describeDc(value, opts).text;
}

/** " vs DC 15" / " vs DC unknown" / "" -- for appending after a roll total. */
export function formatVsDc(value, opts = {}) {
  const text = formatDcLabel(value, opts);
  return text ? ` vs ${text}` : '';
}

/** Decode stray entity/line-break markup in text that will be HTML-escaped, so it never shows literally. */
export function plainChatText(value) {
  return String(value ?? '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
