/**
 * GM approval-queue write guard (FC-025).
 *
 * The approval queues (pendingSales, pendingCustomPurchases) are world-scoped settings. A default player cannot write a world setting, so the
 * player-side "request GM approval" writers are refused by Foundry. This guard turns that refusal into one plain, truthful result so no caller
 * closes silently, throws uncaught, or claims a request the GM never received. It does NOT deliver the request: delivery for players needs the
 * authenticated request route (scripts/engine/requests/, off until the live identity probes pass).
 */
export const GM_REQUEST_NOT_DELIVERED = 'GM_REQUEST_NOT_DELIVERED';

export function gmRequestNotDeliveredMessage(what = 'request') {
  return `Your ${what} could not reach the GM, so nothing was sent. Nothing was spent or changed. Please ask your GM directly.`;
}

/**
 * Run a queue write. Returns { ok: true } on success, or { ok: false, error, message } when the write is refused or fails.
 * @param {() => Promise<any>} write the write to attempt
 * @param {string} what player-facing noun, e.g. 'sale request'
 * @param {{ notify?: boolean }} [opts] notify=false when the caller already shows the returned message
 */
export async function guardGmQueueWrite(write, what, { notify = true } = {}) {
  try {
    await write();
    return { ok: true };
  } catch (err) {
    const message = gmRequestNotDeliveredMessage(what);
    try { console.warn('[SWSE] GM request not delivered:', err?.message ?? err); } catch (_e) { /* logging is best effort */ }
    if (notify) { try { globalThis.ui?.notifications?.error?.(message); } catch (_e) { /* UI is best effort */ } }
    return { ok: false, error: GM_REQUEST_NOT_DELIVERED, message };
  }
}

export default { guardGmQueueWrite, gmRequestNotDeliveredMessage, GM_REQUEST_NOT_DELIVERED };
