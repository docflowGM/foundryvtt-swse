/**
 * Aid Another (attack roll) binding: P5C-RATCHET-AMEND-44 (draft).
 *
 * Printed rule (Core Rulebook, Combat > Standard Actions > Aid Another; the Core index lists the action on page 151): "you can aid an ally's
 * next skill check or attack roll"; for an attack roll "Select an opponent and make an attack against a Reflex Defense of 10. If you succeed,
 * you grant a +2 bonus on a single ally's attack roll against that opponent."
 *
 * One record per successful aid attack, stored on the RECIPIENT through ActorEngine (flag `aidAnother`):
 *   { id (operation id), type: 'attack', aiderId, recipientId, opponentId|null, bonus, check: { total, naturalD20, defense: 10, success: true },
 *     createdAt, consumedAt: null, consumedBy: null }
 * - A failed aid check records NOTHING (no record, no bonus).
 * - The record is bound to its recipient and its opponent. Only the recipient's attack against that opponent can use it.
 * - The first qualifying attack roll consumes it, once (idempotent). The Skill Engine side (`aidedByAlly` on skill checks) is not touched.
 * - Expiry is NOT modelled: the printed text names "next" but no duration and no rule for an attack against a different opponent
 *   (register: AID-ATTACK-RQ-002, DEFERRED_RULES_REVIEW). A record stays until consumed or a GM discards it.
 * No authority is created here: the write goes through ActorEngine, the hit test through the existing resolveAttackOutcome.
 */
import { resolveAttackOutcome } from '/systems/foundryvtt-swse/scripts/engine/combat/attack-outcome-resolver.js';
import { AID_ANOTHER_FLAG_SCOPE, AID_ANOTHER_FLAG_KEY, AID_ANOTHER_ATTACK_DEFENSE, AID_ANOTHER_ATTACK_BONUS, idOf, readAidRecords, findAidForAttack } from '/systems/foundryvtt-swse/scripts/engine/actions/aid-another/aid-another-records.js';
import { ActorEngine } from '/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js';

export { readAidRecords, findAidForAttack };

let opCounter = 0;
const newOperationId = () => `aid-${globalThis.foundry?.utils?.randomID?.() ?? `${Date.now()}-${++opCounter}`}`;

async function writeRecords(actor, recordsById) {
  await ActorEngine.updateActorFlags(actor, AID_ANOTHER_FLAG_SCOPE, AID_ANOTHER_FLAG_KEY, { records: recordsById }, { recalc: false });
}
const asMap = (list) => Object.fromEntries(list.map((r) => [r.id, r]));

/** The aid attack's own check against Reflex Defense 10, from the actual roll. */
export function evaluateAidAttackCheck(roll) {
  const naturalD20 = roll?.dice?.[0]?.results?.[0]?.result ?? roll?.terms?.[0]?.results?.[0]?.result ?? null;
  const total = Number(roll?.total);
  if (!Number.isFinite(total) || naturalD20 == null) return { evaluable: false, success: false, total: Number.isFinite(total) ? total : null, naturalD20: null };
  const outcome = resolveAttackOutcome({ naturalD20, total, targetDefense: AID_ANOTHER_ATTACK_DEFENSE });
  return { evaluable: true, success: outcome.hit === true, total, naturalD20, defense: AID_ANOTHER_ATTACK_DEFENSE };
}

/**
 * Record an aid attack. `roll` is the aider's actual attack roll. Success is read from it; failure (or an unreadable roll) records nothing.
 * `gmConfirmed: true` (a real GM only) records without a roll for tables that resolved the aid by hand; the record says so.
 */
export async function recordAidAnotherAttack({ aider, recipient, opponent = null, roll = null, operationId = null, gmConfirmed = false } = {}) {
  if (!recipient || !aider) return { recorded: false, reason: 'aider-and-recipient-required' };
  if (idOf(aider) != null && idOf(aider) === idOf(recipient)) return { recorded: false, reason: 'cannot-aid-self' };
  const id = operationId ?? newOperationId();
  const existing = readAidRecords(recipient);
  if (existing.some((r) => r.id === id)) return { recorded: false, reason: 'duplicate-operation', operationId: id };
  let check;
  if (gmConfirmed === true) {
    if (globalThis.game?.user?.isGM !== true) return { recorded: false, reason: 'gm-confirmation-requires-gm', operationId: id };
    check = { total: null, naturalD20: null, defense: AID_ANOTHER_ATTACK_DEFENSE, success: true, source: 'gm-confirmed' };
  } else {
    const c = evaluateAidAttackCheck(roll);
    if (!c.success) return { recorded: false, reason: c.evaluable ? 'aid-check-failed' : 'aid-check-unreadable', check: c, operationId: id };
    check = { total: c.total, naturalD20: c.naturalD20, defense: c.defense, success: true, source: 'roll' };
  }
  const record = {
    id, type: 'attack', aiderId: idOf(aider), recipientId: idOf(recipient), opponentId: idOf(opponent), bonus: AID_ANOTHER_ATTACK_BONUS,
    check, createdAt: Date.now(), consumedAt: null, consumedBy: null
  };
  await writeRecords(recipient, asMap([...existing, record]));
  return { recorded: true, record, operationId: id };
}

/** Consume exactly once. A second call for the same record (or an unknown record) changes nothing. */
export async function consumeAidAnother(recipient, operationId, { attackOperationId = null } = {}) {
  const records = readAidRecords(recipient);
  const rec = records.find((r) => r.id === operationId);
  if (!rec) return { consumed: false, reason: 'no-such-aid' };
  if (rec.consumedAt != null) return { consumed: false, reason: 'already-consumed', record: rec };
  const next = records.map((r) => (r.id === operationId ? { ...r, consumedAt: Date.now(), consumedBy: attackOperationId ?? true } : r));
  await writeRecords(recipient, asMap(next));
  return { consumed: true, record: next.find((r) => r.id === operationId) };
}

/** GM-only removal (no expiry is modelled, so a stale record is cleared by hand). */
export async function discardAidAnother(recipient, operationId) {
  if (globalThis.game?.user?.isGM !== true) return { discarded: false, reason: 'gm-only' };
  const records = readAidRecords(recipient);
  if (!records.some((r) => r.id === operationId)) return { discarded: false, reason: 'no-such-aid' };
  await writeRecords(recipient, asMap(records.filter((r) => r.id !== operationId)));
  return { discarded: true };
}

/**
 * Called by the attack roll once, after the dice are rolled:
 *  - the recipient's roll consumes the bound aid its ledger applied (`attackBonusResolution.declaredAid[].aidOperationId`), once;
 *  - an aid attack (`rollOptions.aidAnotherAttack = { recipient }`) records its result from the actual roll against Reflex Defense 10.
 */
export async function settleAidAnotherForAttack({ actor, target = null, roll, attackBonusResolution = null, rollOptions = {}, attackOperationId = null } = {}) {
  const out = { consumed: null, recorded: null };
  try {
    const applied = (attackBonusResolution?.declaredAid ?? []).find((e) => e?.aidOperationId);
    if (applied && actor) out.consumed = await consumeAidAnother(actor, applied.aidOperationId, { attackOperationId });
    const aidReq = rollOptions?.aidAnotherAttack ?? null;
    if (aidReq?.recipient && actor) out.recorded = await recordAidAnotherAttack({ aider: actor, recipient: aidReq.recipient, opponent: target ?? aidReq.opponent ?? null, roll, operationId: aidReq.operationId ?? null });
  } catch (err) {
    console.warn('[SWSE] Aid Another settlement failed; nothing further was changed', err);
    out.error = String(err?.message ?? err);
  }
  return out;
}
