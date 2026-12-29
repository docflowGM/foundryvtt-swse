/**
 * CombatWorkflowResult
 *
 * The single outcome-status contract for combat workflow actions (P5C-RATCHET-AMEND-29). Every workflow result carries exactly one status:
 *
 *   resolved     the action was performed through a canonical authority (the only status that claims an applied effect)
 *   adjudicated  the deterministic part was performed from declared context; the listed GM decisions were NOT applied
 *   manual       the action cost was spent (when the record says so) and the published text was posted; NO effect was applied
 *   refused      nothing happened (no effect, no cost); `reason` says why
 *   cancelled    the player or GM backed out; nothing happened
 *
 * `success` is true only for a handled outcome (resolved, adjudicated, manual). `effectApplied` is true only for `resolved`, so a consumer
 * can never mistake a manual or adjudicated card for an applied benefit. A null result is never a success envelope.
 * The goal is still to keep routing explicit without replacing the engines that perform rolls, action economy, damage, healing and mutation.
 */
export const COMBAT_OUTCOME_STATUS = Object.freeze({
  RESOLVED: 'resolved',
  ADJUDICATED: 'adjudicated',
  MANUAL: 'manual',
  REFUSED: 'refused',
  CANCELLED: 'cancelled'
});

const STATUS_VALUES = new Set(Object.values(COMBAT_OUTCOME_STATUS));
const HANDLED = new Set(['resolved', 'adjudicated', 'manual']);

function envelope(status, payload, reason, meta) {
  return {
    workflowOutcome: true,
    status,
    success: HANDLED.has(status),
    cancelled: status === 'cancelled',
    effectApplied: status === 'resolved',
    payload,
    ...(reason !== undefined ? { reason } : {}),
    ...meta
  };
}

export class CombatWorkflowResult {
  static resolved(payload = null, meta = {}) {
    return envelope('resolved', payload, undefined, meta);
  }

  /** Alias of `resolved`, kept for existing callers: `ok` means the effect was performed. */
  static ok(payload = null, meta = {}) {
    return CombatWorkflowResult.resolved(payload, meta);
  }

  static adjudicated(payload = null, meta = {}) {
    return envelope('adjudicated', payload, undefined, { gmDecides: [], ...meta });
  }

  static manual(payload = null, meta = {}) {
    return envelope('manual', payload, undefined, meta);
  }

  static refused(reason = 'refused', meta = {}) {
    return envelope('refused', null, reason, meta);
  }

  static cancelled(reason = 'cancelled', meta = {}) {
    return envelope('cancelled', meta?.payload ?? null, reason, meta);
  }

  /** A handler threw or no handler exists. Status is `refused` (nothing was performed); `failed` marks the technical cause. */
  static failed(reason = 'failed', meta = {}) {
    return envelope('refused', null, reason, { failed: true, ...meta });
  }

  static isOutcome(value) {
    return !!value && typeof value === 'object' && value.workflowOutcome === true && STATUS_VALUES.has(value.status);
  }
}

export default CombatWorkflowResult;
