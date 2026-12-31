/**
 * TransactionEngine recovery helpers (3N-TE.5, extracted verbatim from transaction-engine.js).
 *
 * Establishing a verified recovery snapshot, restoring it with an honest outcome, and the targeted (read-compare-restore) compensation of an
 * unverified committed charge. They persist only through ActorEngine / SnapshotManager exactly as before; TransactionEngine remains the single
 * economic-settlement coordinator and passes itself as `engine` where the in-flight lock and reconciliation sets are needed.
 */
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { LedgerService } from "/systems/foundryvtt-swse/scripts/engine/store/ledger-service.js";
import { swseLogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";


/**
 * TI-2 (review TI2-R1): the caller's own proof that the change landed ran and FAILED after the charge was committed. Compensation is targeted, never a
 * whole-actor restore: the credits are put back with ONE write only if the live balance is still exactly the post-charge value (read-compare-restore),
 * and the audit record is marked Compensated in the same write. Anything else — the balance moved, the write failed, the write did not take — is
 * `indeterminate` with evidence and is never retried.
 */
export async function compensateUnverified(engine, actor, { transactionId, source, normalizedCost, creditsBefore, creditsAfter, reason, ownLockKey }) {
  const base = { success: false, verificationFailed: true, transactionId };
  const what = `the change could not be verified (${reason})`;
  if (!(normalizedCost > 0)) {return { ...base, compensated: true, error: `Transaction failed: ${what}; nothing was charged.` };}
  // TI2-R4: the read, the comparison and the write below are one decision. Another TransactionEngine operation for this actor that is ALREADY running may be
  // mid-write, so the refund is not attempted (unresolved, with evidence); one that STARTS meanwhile is refused by the reconciliation guard. Writers outside
  // the commerce authority (a sheet edit, a talent) cannot be coordinated here: the final balance is verified instead, and a mismatch is unresolved.
  const inFlight = [...engine._mutationLocks].filter((key) => key.startsWith(`${actor.id}:`) && key !== ownLockKey);
  const evidence = { creditsBefore, expectedCredits: creditsAfter, observedCredits: LedgerService.getCurrentCredits(actor), inFlight };
  if (inFlight.length > 0) {
    swseLogger.error('TransactionEngine: unverified change not compensated; another operation on this actor is in flight', { transactionId, ...evidence });
    return { ...base, indeterminate: true, error: `Transaction unresolved: ${what}, and another credit operation for this actor is in flight, so the refund was NOT attempted. Reconcile transaction ${transactionId}.`, evidence };
  }
  engine._creditReconciliations.add(actor.id);
  try {
    const observed = LedgerService.getCurrentCredits(actor);
    evidence.observedCredits = observed;
    if (observed !== creditsAfter) {
      swseLogger.error('TransactionEngine: unverified change could not be compensated; the balance changed after the charge', { transactionId, ...evidence });
      return { ...base, indeterminate: true, error: `Transaction unresolved: ${what}, and the balance changed after the charge, so it was NOT refunded automatically. Reconcile transaction ${transactionId}.`, evidence };
    }
    try {
      await ActorEngine.applyMutationPlan(actor, { set: {
        'system.credits': creditsBefore,
        [`flags.foundryvtt-swse.transactions.${transactionId}.status`]: 'Compensated',
        [`flags.foundryvtt-swse.transactions.${transactionId}.compensatedReason`]: reason
      } }, { validate: true, rederive: false, source: `${source}.compensation` });
    } catch (error) {
      swseLogger.error('TransactionEngine: compensation write failed', { transactionId, error: error?.message });
      return { ...base, indeterminate: true, error: `Transaction unresolved: ${what}, and the refund write failed (${error?.message}). Reconcile transaction ${transactionId}.`, evidence: { ...evidence, compensationError: error?.message ?? String(error) } };
    }
    const afterRefund = LedgerService.getCurrentCredits(actor);
    if (afterRefund !== creditsBefore) {
      return { ...base, indeterminate: true, error: `Transaction unresolved: ${what}, and the refund could not be confirmed (balance ${afterRefund}). Reconcile transaction ${transactionId}.`, evidence: { ...evidence, observedAfterRefund: afterRefund } };
    }
    return { ...base, compensated: true, rolledBack: true, error: `Transaction failed: ${what}; the charge of ${normalizedCost} credits was refunded.` };
  } finally {
    engine._creditReconciliations.delete(actor.id);
  }
}


/**
 * TI-2 (TX-08): recovery must be ESTABLISHED, not assumed. A snapshot counts only when it was created AND is retrievable from the actor afterwards
 * (createSnapshot resolving is not proof that anything was stored) AND is a full-actor v2 snapshot, the only kind the exact restore can verify.
 * Resolves { ok:true, snapshot } or { ok:false, error }. It never mutates anything but the snapshot history (the existing SnapshotManager write).
 */
export async function establishRecovery(actor, label) {
  try {
    const { SnapshotManager } = await import('/systems/foundryvtt-swse/scripts/engine/progression/utils/snapshot-manager.js');
    const snapshot = await SnapshotManager.createSnapshot(actor, label);
    const stored = snapshot?.timestamp !== undefined ? SnapshotManager.getSnapshot(actor, snapshot.timestamp) : null;
    if (!stored || stored.schemaVersion !== 2 || stored.scope !== 'full-actor') {
      return { ok: false, error: new Error('the recovery snapshot was not found in the actor after it was created') };
    }
    return { ok: true, snapshot };
  } catch (error) {
    return { ok: false, error };
  }
}


/**
 * TI-2 (TX-08): a restore is reported as done ONLY when SnapshotManager.restoreSnapshot returned true (exact and identity-verified). The wrapper's
 * documented failure is a non-throwing `false`, which callers previously ignored while logging "rollback successful". Whole-actor restore is the
 * EXISTING mechanism and is not extended here (it can revert unrelated concurrent changes — TX-07b); this only makes its outcome honest.
 */
export async function restoreVerified(actor, snapshot) {
  try {
    const { SnapshotManager } = await import('/systems/foundryvtt-swse/scripts/engine/progression/utils/snapshot-manager.js');
    const restored = await SnapshotManager.restoreSnapshot(actor, snapshot?.timestamp ?? snapshot);
    return restored === true ? { restored: true } : { restored: false, error: new Error('the snapshot restore reported failure (not restored, or not identity-exact)') };
  } catch (error) {
    return { restored: false, error };
  }
}


/* ------------------------------------------------------------------------------------------------------------------------------------------
 * WP-23 phase 1 (FC-037/070/100): TARGETED compensation.
 *
 * A whole-actor snapshot restore can never verify as exact on a strict-mode (localhost) host, and when it does run it can revert unrelated
 * concurrent changes (TX-07b). Targeted compensation instead remembers ONLY what one plan was about to change, and afterwards puts back only those
 * values, only where the live value is still what the plan wrote (read-compare-restore). A value another writer changed is left alone and reported.
 * Persistence is ActorEngine only; there is no second ledger and no whole-actor restore here.
 * ------------------------------------------------------------------------------------------------------------------------------------------ */

const stableJson = (value) => {
  const norm = (v) => (Array.isArray(v) ? v.map(norm) : (v && typeof v === 'object')
    ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, norm(v[k])])) : v);
  return JSON.stringify(norm(value) ?? null);
};
const sameValue = (a, b) => stableJson(a) === stableJson(b);
const readPath = (actor, path) => {
  const src = actor?._source ?? actor;
  const getter = globalThis.foundry?.utils?.getProperty;
  const value = getter ? getter(src, path) : path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), src);
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
};
const itemSource = (item) => (typeof item?.toObject === 'function' ? item.toObject() : JSON.parse(JSON.stringify(item)));
const itemList = (actor) => [...(actor?.items?.contents ?? actor?.items ?? [])];

/** Read-only. Records the prior value of every path / item the plans are about to change. Resolves null when a plan uses a shape this cannot undo. */
export function captureTargetedRecovery(actor, plans) {
  const list = (Array.isArray(plans) ? plans : [plans]).filter(Boolean);
  const capture = { actorId: actor?.id ?? null, sets: [], deletedItems: [], addedItems: [], updatedItems: [], itemIdsBefore: itemList(actor).map((i) => i.id), unsupported: [] };
  const seen = new Set();
  for (const plan of list) {
    for (const [path, planned] of Object.entries(plan.set ?? {})) {
      if (path.includes('-=') || path.includes('==')) { capture.unsupported.push(`set:${path}`); continue; }
      if (seen.has(path)) { capture.unsupported.push(`set-twice:${path}`); continue; }
      seen.add(path);
      capture.sets.push({ path, planned: JSON.parse(JSON.stringify(planned ?? null)), prior: readPath(actor, path) });
    }
    for (const [collection, ids] of Object.entries(plan.delete ?? {})) {
      if (collection !== 'items') { if (Array.isArray(ids) && ids.length) capture.unsupported.push(`delete:${collection}`); continue; }
      for (const id of ids ?? []) {
        const item = actor?.items?.get?.(id);
        if (item) capture.deletedItems.push({ id, source: itemSource(item) });
      }
    }
    for (const [collection, docs] of Object.entries(plan.add ?? {})) {
      if (collection !== 'items') { if (Array.isArray(docs) && docs.length) capture.unsupported.push(`add:${collection}`); continue; }
      for (const doc of docs ?? []) capture.addedItems.push({ name: doc?.name ?? null, type: doc?.type ?? null });
    }
    for (const [collection, updates] of Object.entries(plan.update ?? {})) {
      if (collection !== 'items') { if (Array.isArray(updates) && updates.length) capture.unsupported.push(`update:${collection}`); continue; }
      for (const update of updates ?? []) {
        const id = update?._id ?? update?.id;
        const item = id ? actor?.items?.get?.(id) : null;
        if (!item) { capture.unsupported.push(`update-item:${id}`); continue; }
        const flat = globalThis.foundry?.utils?.flattenObject ? foundry.utils.flattenObject(Object.fromEntries(Object.entries(update).filter(([k]) => k !== '_id' && k !== 'id'))) : {};
        const src = itemSource(item);
        capture.updatedItems.push({ id, fields: Object.entries(flat).map(([path, planned]) => ({ path, planned, prior: readPath({ _source: src }, path) })) });
      }
    }
  }
  return capture;
}

/**
 * Puts back what `captureTargetedRecovery` recorded. Resolves { restored, conflicts[], error? }. `restored` is true only when every recorded change was
 * undone and read back; a value that no longer equals what the plan wrote is a CONFLICT (another writer): it is never overwritten.
 */
export async function compensateTargeted(actor, capture, { source = 'TransactionEngine.compensation' } = {}) {
  if (!capture) return { restored: false, conflicts: [], error: new Error('no targeted recovery was captured') };
  if (capture.unsupported.length) return { restored: false, conflicts: [], error: new Error(`a plan shape cannot be undone by targeted compensation (${capture.unsupported.join(', ')})`) };
  const conflicts = [];
  try {
    const set = {};
    const touchedSets = [];
    for (const s of capture.sets) {
      const live = readPath(actor, s.path);
      if (sameValue(live, s.prior)) continue;                       // never changed, or already put back
      if (!sameValue(live, s.planned)) { conflicts.push({ kind: 'set', path: s.path }); continue; }
      touchedSets.push(s);
      if (s.prior === undefined) {
        const cut = s.path.lastIndexOf('.');
        set[`${s.path.slice(0, cut)}.-=${s.path.slice(cut + 1)}`] = null;
      } else set[s.path] = s.prior;
    }
    const nowItems = itemList(actor);
    const before = new Set(capture.itemIdsBefore);
    const fresh = nowItems.filter((i) => !before.has(i.id));
    const removeIds = [];
    for (const wanted of capture.addedItems) {
      const idx = fresh.findIndex((i) => i.name === wanted.name && (wanted.type == null || i.type === wanted.type));
      if (idx >= 0) removeIds.push(fresh.splice(idx, 1)[0].id);
    }
    const itemUpdates = [];
    for (const u of capture.updatedItems) {
      const item = actor?.items?.get?.(u.id);
      if (!item) { conflicts.push({ kind: 'item-missing', id: u.id }); continue; }
      const src = itemSource(item);
      const back = { _id: u.id };
      for (const f of u.fields) {
        const live = readPath({ _source: src }, f.path);
        if (sameValue(live, f.prior)) continue;
        if (!sameValue(live, f.planned)) { conflicts.push({ kind: 'item-field', id: u.id, path: f.path }); continue; }
        back[f.path] = f.prior;
      }
      if (Object.keys(back).length > 1) itemUpdates.push(back);
    }
    const recreate = capture.deletedItems.filter((d) => !actor?.items?.get?.(d.id));
    if (Object.keys(set).length || removeIds.length || itemUpdates.length) {
      await ActorEngine.applyMutationPlan(actor, {
        ...(Object.keys(set).length ? { set } : {}),
        ...(removeIds.length ? { delete: { items: removeIds } } : {}),
        ...(itemUpdates.length ? { update: { items: itemUpdates } } : {})
      }, { validate: true, rederive: false, source });
    }
    if (recreate.length) await ActorEngine.createEmbeddedDocuments(actor, 'Item', recreate.map((d) => d.source), { source, keepId: true });
    // read-back: everything put back must now read as the prior value
    const problems = [];
    for (const s of touchedSets) if (!sameValue(readPath(actor, s.path), s.prior)) problems.push(`set:${s.path}`);
    for (const id of removeIds) if (actor?.items?.get?.(id)) problems.push(`item-still-present:${id}`);
    for (const d of recreate) if (!actor?.items?.get?.(d.id)) problems.push(`item-not-restored:${d.id}`);
    if (problems.length) return { restored: false, conflicts, error: new Error(`compensation could not be confirmed (${problems.join(', ')})`) };
    return conflicts.length
      ? { restored: false, conflicts, error: new Error(`${conflicts.length} value(s) changed after the plan and were left untouched`) }
      : { restored: true, conflicts };
  } catch (error) {
    return { restored: false, conflicts, error };
  }
}


/* ------------------------------------------------------------------------------------------------------------------------------------------
 * WP-23 phase 1 (FC-102/106): durable PENDING-SETTLEMENT marker.
 *
 * A multi-step settlement is several separate saves from one client. The marker is written before the first save and cleared after the last, so a
 * client that is lost in between leaves a visible record instead of silence. It is a report-only record on the actor (flags), not a ledger and not an
 * automatic repair: the GM reads it and decides. Written through ActorEngine only.
 * ------------------------------------------------------------------------------------------------------------------------------------------ */
/** WP-23 phase 1 is opt-in behind the same world setting as the settlement chain (default OFF): off = the existing behavior, unchanged. */
export function targetedRecoveryEnabled() {
  try { return game?.settings?.get?.('foundryvtt-swse', 'wp23-settlement-chain') === true; } catch { return false; }
}

const PENDING_ROOT = 'flags.foundryvtt-swse.pendingSettlements';

export async function markSettlementPending(actor, { transactionId, context, source, creditsBefore = null, creditsAfter = null, steps = [] }) {
  try {
    await ActorEngine.applyMutationPlan(actor, { set: { [`${PENDING_ROOT}.${transactionId}`]: {
      transactionId, context: context ?? null, startedAt: Date.now(), userId: game?.user?.id ?? null, userName: game?.user?.name ?? null,
      creditsBefore, creditsAfter, steps
    } } }, { validate: true, rederive: false, source: `${source ?? 'TransactionEngine'}.pending-marker` });
    return { ok: true };
  } catch (error) { return { ok: false, error }; }
}

export async function clearSettlementPending(actor, transactionId, source) {
  try {
    await ActorEngine.applyMutationPlan(actor, { set: { [`${PENDING_ROOT}.-=${transactionId}`]: null } },
      { validate: true, rederive: false, source: `${source ?? 'TransactionEngine'}.pending-marker-clear` });
    return { ok: true };
  } catch (error) { return { ok: false, error }; }
}

/** Read-only: the unfinished settlements recorded on an actor, oldest first. */
export function listPendingSettlements(actor) {
  const root = readPath(actor, PENDING_ROOT) ?? {};
  return Object.values(root).filter((r) => r && typeof r === 'object').sort((a, b) => (a.startedAt ?? 0) - (b.startedAt ?? 0));
}
