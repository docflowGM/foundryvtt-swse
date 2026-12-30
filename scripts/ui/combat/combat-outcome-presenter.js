/**
 * Combat outcome presenter (P5C-RATCHET-AMEND-29). Unprotected consumer helper: turns the workflow outcome status
 * (resolved | adjudicated | manual | refused | cancelled) into honest user-facing text. Used by the character sheet runner, the Token HUD
 * combat action browser and the manual/adjudicated chat card, so no surface can describe a manual or refused action as applied.
 */
import { CombatWorkflowResult } from "/systems/foundryvtt-swse/scripts/engine/combat/workflow/combat-workflow-result.js";

const REASON_TEXT = Object.freeze({
  'no-effect': 'nothing was performed and no action was spent',
  'combat-action-not-executable': 'this action has no automated resolution',
  'action-economy-denied': 'the action could not be spent',
  'user-cancelled': 'cancelled'
});

export const MANUAL_NO_EFFECT_TEXT = 'Manual resolution: no effect, damage, healing or item change was applied automatically. Apply the result at the table.';

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function reasonText(reason) {
  const key = String(reason ?? '');
  return REASON_TEXT[key] ?? key.replace(/-/g, ' ');
}

/** { level: 'info'|'warn'|null, message } for an outcome; null level means nothing needs saying. */
export function describeCombatOutcome(outcome, action = {}) {
  if (!CombatWorkflowResult.isOutcome(outcome)) return { level: null, message: '' };
  const name = action?.name ?? outcome.action?.name ?? 'Combat action';
  switch (outcome.status) {
    case 'resolved': return { level: null, message: '' };
    case 'adjudicated': {
      // AMEND-32: a GM-confirmed droid helplessness is applied on the GM's confirmation; say so instead of "not applied".
      if (outcome.appliedOnGmConfirmation === true && !(Array.isArray(outcome.gmDecides) && outcome.gmDecides.length)) {
        return { level: 'info', message: `${name}: applied on the GM's confirmation.` };
      }
      const decides = Array.isArray(outcome.gmDecides) && outcome.gmDecides.length ? ` GM decides: ${outcome.gmDecides.join('; ')}.` : '';
      return { level: 'info', message: `${name}: adjudicated. The calculation was performed; the effect was not applied automatically.${decides}` };
    }
    case 'manual': return { level: 'info', message: `${name}: resolve at the table. ${MANUAL_NO_EFFECT_TEXT}` };
    case 'cancelled': return { level: 'info', message: `${name}: cancelled. Nothing was performed.` };
    default: return { level: 'warn', message: `${name}: not performed (${reasonText(outcome.reason)}).` };
  }
}

/** Notify once. An outcome whose refusal was already announced (`notified`) or already presented is not repeated. Idempotent. */
export function presentCombatOutcome(outcome, action = {}, notifications = globalThis.ui?.notifications) {
  if (!CombatWorkflowResult.isOutcome(outcome) || outcome.presented === true) return outcome;
  const { level, message } = describeCombatOutcome(outcome, action);
  const alreadyTold = outcome.notified === true && (outcome.status === 'refused' || outcome.status === 'cancelled');
  if (level && !alreadyTold) notifications?.[level]?.(message);
  outcome.presented = true;
  return outcome;
}

/** Chat-card block for a manual or adjudicated outcome; empty for the other statuses. */
export function outcomeCardHtml(status, gmDecides = []) {
  if (status === 'manual') return `<p class="swse-outcome swse-outcome--manual"><strong>Manual resolution.</strong> ${esc(MANUAL_NO_EFFECT_TEXT.replace(/^Manual resolution: /, ''))}</p>`;
  if (status === 'adjudicated') {
    const items = (gmDecides ?? []).filter(Boolean).map((d) => `<li>${esc(d)}</li>`).join('');
    return `<p class="swse-outcome swse-outcome--adjudicated"><strong>Adjudicated.</strong> The calculation was performed; the effect was not applied automatically.</p>${items ? `<p><strong>GM decides:</strong></p><ul>${items}</ul>` : ''}`;
  }
  return '';
}
