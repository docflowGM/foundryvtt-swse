/**
 * GM-authorized chargen reconciliation.
 *
 * The ONLY supported way to record chargen completion for a character that has no finalizer marker (legacy/imported, or
 * finalized before markers existed). It writes ONE flag through ActorEngine and nothing else: it never changes level,
 * class items, feats, talents, HP or resources, and it refuses actors whose class-level ledger is inconsistent
 * (those need a data repair first — see docs/audits/chargen-completion-guard.md).
 */
import { ActorEngine } from '/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js';
import { resolveChargenCompletion, CHARGEN_STATES } from './chargen-completion.js';

export async function attestChargenComplete(actor, { reason, user = globalThis.game?.user } = {}) {
  if (!user?.isGM) return { ok: false, code: 'GM_REQUIRED', message: 'Only a GM can attest chargen completion.' };
  const text = String(reason ?? '').trim();
  if (text.length < 8) return { ok: false, code: 'REASON_REQUIRED', message: 'Record why this character is known to have completed chargen.' };
  const before = resolveChargenCompletion(actor);
  if (before.state === CHARGEN_STATES.COMPLETE) return { ok: true, changed: false, resolution: before };
  if (before.state === CHARGEN_STATES.CONFLICT || before.state === CHARGEN_STATES.EXEMPT) {
    return { ok: false, code: 'LEDGER_REPAIR_REQUIRED', message: 'This record is inconsistent (or not governed by chargen). Repair the class-level ledger first.', resolution: before };
  }
  await ActorEngine.updateActor(actor, {
    'flags.foundryvtt-swse.progression.chargenReconciliation': {
      attested: true, by: user.id ?? null, at: new Date().toISOString(), reason: text, priorState: before.state, priorProblems: before.problems
    }
  });
  return { ok: true, changed: true, resolution: resolveChargenCompletion(actor) };
}
