/**
 * Character Reset (FC-143 / WP-13 repair)
 *
 * Reset returns a character to an uncompleted, chargen-ready state. Foundry has no multi-document
 * transaction, so this service makes the operation SAFE rather than atomic:
 *
 *  1. The setting `characterResetEnabled` (world, default OFF) gates every entry. While OFF nothing is read or written.
 *  2. Everything Reset owns is captured in a durable journal (an actor flag written through ActorEngine) BEFORE the
 *     first deletion: the full data of every item, and the previous value of every owned field.
 *  3. Reset touches ONLY what it owns: the item ids in the journal and the leaf field paths in the plan. It never writes
 *     the whole actor back, and never touches identity (name, img, ownership, prototype token, folder, type).
 *  4. Every forward step and every restore step is STATE-BASED and drift-aware. A document that changed since the
 *     snapshot (a concurrent edit) is skipped and reported as a conflict, never overwritten.
 *  5. If any step fails the journal stays (state PREPARED or PENDING). A retry resumes from the journal; it never takes
 *     a second snapshot, so a retry cannot compound damage. A GM on the active GM client can then `resume` or `restore`
 *     (owners cannot: the lock is process-local, so owner + GM recovery would race; no compare-and-swap exists).
 *  6. Before every mutating batch and before every journal write the LIVE journal is re-read; if it is gone or its operationId
 *     changed (another client finished, restored or restarted), this pass aborts with SUPERSEDED and mutates nothing more.
 *
 * Deliberately NOT owned by Reset: system.credits and system.xp (WP-23 settlement authority owns them),
 * identity and ownership. Every write goes through ActorEngine (no direct document write here).
 * OFFLINE VERIFIED; LIVE VALIDATION PENDING.
 */

export const RESET_SCOPE = 'foundryvtt-swse';
export const RESET_JOURNAL_KEY = 'characterReset';
export const RESET_SETTING_KEY = 'characterResetEnabled';
export const RESET_JOURNAL_SCHEMA = 1;

export const RESET_STATE = Object.freeze({ PREPARED: 'PREPARED', PENDING: 'PENDING', COMPLETE: 'COMPLETE' });
export const RESET_STATUS = Object.freeze({
  DISABLED: 'DISABLED', FORBIDDEN: 'FORBIDDEN', CANCELLED: 'CANCELLED', IN_PROGRESS: 'IN_PROGRESS',
  PENDING_EXISTS: 'PENDING_EXISTS', COMPLETE: 'COMPLETE', PENDING: 'PENDING', RESTORED: 'RESTORED',
  NOTHING_PENDING: 'NOTHING_PENDING', UNAVAILABLE: 'UNAVAILABLE', INVALID: 'INVALID', SUPERSEDED: 'SUPERSEDED'
});
/** Options flag on restore createEmbeddedDocuments; follower, talent-effects, force-power and starship createItem handlers return early on it. */
export const RESET_RESTORE_GUARD_KEY = 'character-reset-restore';

/** Scalar/array fields Reset returns to a blank value (leaf paths only; strict-mode safe). Credits and XP are excluded on purpose. */
export const RESET_SCALAR_TARGETS = Object.freeze({
  'system.level': 1,
  'system.race': '',
  'system.class': '',
  'system.classes': [],
  'system.hp.value': 0,
  'system.forcePoints.value': 0,
  'system.forcePoints.max': 0,
  'system.languages': [],
  'system.languageIds': []
});
/** Object blocks reset leaf by leaf (a `{}` write is a no-op under Foundry's merge semantics and is refused by strict mode). */
export const RESET_BLOCK_TARGETS = Object.freeze(['system.progression', 'system.skills', 'system.attributes', 'system.abilities']);
export const RESET_FLAG_BLOCK = `flags.${RESET_SCOPE}`;

const ABSENT = { __absent: true };
const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const stable = (v) => {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (isPlain(v)) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`;
  return JSON.stringify(v === undefined ? null : v);
};
const same = (a, b) => stable(a) === stable(b);
const isAbsent = (v) => v === undefined || v === ABSENT || (isPlain(v) && v.__absent === true);

function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
function flattenLeaves(value, prefix, out = []) {
  if (isPlain(value)) {
    for (const [k, v] of Object.entries(value)) flattenLeaves(v, `${prefix}.${k}`, out);
  } else if (value !== undefined) out.push([prefix, value]);
  return out;
}
const sourceOf = (actor) => actor?._source ?? actor;
const itemSource = (item) => clone(typeof item?.toObject === 'function' ? item.toObject() : { ...item, _id: item?._id ?? item?.id });
const itemId = (data) => data?._id ?? data?.id;
const itemList = (actor) => Array.from(actor?.items ?? []);

/** Pure: the exact owned-field plan for this actor. Entries whose current value already equals the blank state are omitted. */
export function buildFieldPlan(actor, model = {}) {
  const src = sourceOf(actor);
  const plan = [];
  for (const [path, blank] of Object.entries(RESET_SCALAR_TARGETS)) {
    const prev = getPath(src, path);
    if (isAbsent(prev) ? false : same(prev, blank)) continue;
    plan.push({ path, kind: 'set', previous: isAbsent(prev) ? ABSENT : clone(prev), blank: clone(blank) });
  }
  for (const block of RESET_BLOCK_TARGETS) {
    for (const [path, prev] of flattenLeaves(getPath(src, block), block)) {
      const def = getPath(model, path);
      if (def === undefined) plan.push({ path, kind: 'unset', previous: clone(prev) });
      else if (!same(prev, def)) plan.push({ path, kind: 'set', previous: clone(prev), blank: clone(def) });
    }
  }
  const flagBlock = getPath(src, RESET_FLAG_BLOCK);
  if (isPlain(flagBlock)) {
    for (const [key, prev] of Object.entries(flagBlock)) {
      if (key === RESET_JOURNAL_KEY) continue; // never reset our own journal
      plan.push({ path: `${RESET_FLAG_BLOCK}.${key}`, kind: 'unset', previous: clone(prev) });
    }
  }
  return plan.map((e) => (e.previous === ABSENT ? { ...e, previous: { __absent: true } } : e));
}

const blankState = (e) => (e.kind === 'unset' ? { __absent: true } : e.blank);
const writeForward = (e) => {
  if (e.kind === 'set') return [e.path, e.blank];
  const i = e.path.lastIndexOf('.');
  return [`${e.path.slice(0, i)}.-=${e.path.slice(i + 1)}`, null];
};
const writeBack = (e) => {
  if (isAbsent(e.previous)) {
    const i = e.path.lastIndexOf('.');
    return [`${e.path.slice(0, i)}.-=${e.path.slice(i + 1)}`, null];
  }
  return [e.path, clone(e.previous)];
};
const matches = (current, target) => (isAbsent(target) ? isAbsent(current) : same(current, target));

const locks = new Set();

async function resolveDeps(deps = {}) {
  const out = { ...deps };
  if (!out.engine) {
    out.engine = (await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js')).ActorEngine;
  }
  out.isEnabled ??= () => globalThis.game?.settings?.get?.(RESET_SCOPE, RESET_SETTING_KEY) === true;
  out.getModel ??= (actor) => globalThis.game?.model?.Actor?.[actor.type] ?? null;
  out.newId ??= () => globalThis.foundry?.utils?.randomID?.(16) ?? `reset-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
  out.now ??= () => Date.now();
  out.canManage ??= (actor, user) => !!(user?.isGM || actor?.testUserPermission?.(user, 'OWNER'));
  if (!out.canRecover) {
    const { isResponsibleGM } = await import('/systems/foundryvtt-swse/scripts/utils/responsible-gm.js');
    out.canRecover = (_actor, user) => isResponsibleGM(user);
  }
  return out;
}

const readJournal = (actor) => {
  const j = getPath(sourceOf(actor), `${RESET_FLAG_BLOCK}.${RESET_JOURNAL_KEY}`) ?? actor?.flags?.[RESET_SCOPE]?.[RESET_JOURNAL_KEY];
  return j && typeof j === 'object' && j.schema === RESET_JOURNAL_SCHEMA ? j : null;
};

/** Read-only status for UI and tests. Never writes. */
export function getResetStatus(actor) {
  const j = readJournal(actor);
  if (!j) return { pending: false, state: null };
  return {
    pending: j.state !== RESET_STATE.COMPLETE, state: j.state, operationId: j.operationId, step: j.step ?? null,
    error: j.error ?? null, conflicts: j.conflicts ?? [], startedAt: j.startedAt, requestedBy: j.requestedBy
  };
}

class SupersededError extends Error {}

/** Re-read the LIVE journal: it must still exist with the same operationId, else another client has superseded this pass. */
function assertLive(actor, journal) {
  const live = readJournal(actor);
  if (!live || live.operationId !== journal.operationId) throw new SupersededError('journal superseded by another client');
  return live;
}
const supersededResult = (journal) => ({ status: RESET_STATUS.SUPERSEDED, operationId: journal.operationId });

async function journalWrite(engine, actor, journal) {
  await engine.updateActorFlags(actor, RESET_SCOPE, RESET_JOURNAL_KEY, journal, { recalc: false, source: 'character-reset-journal' });
}

/** One forward pass driven entirely by the journal. Idempotent: safe to run again after any failure. */
async function runForward(actor, journal, d) {
  const { engine } = d;
  const conflicts = [];
  const snapById = new Map(journal.items.map((it) => [itemId(it), it]));

  // Items: only ids that were in the snapshot, only if unchanged since the snapshot. The live journal is re-checked and the
  // present items re-read immediately before each batch (a stale resume must never delete inventory another client restored).
  // Locked Force powers refuse deletion while their granting feat still exists, so powers go in a second batch.
  const batch = (isPower) => {
    const present = new Map(itemList(actor).map((i) => [i.id, i]));
    const ids = [];
    for (const [id, snap] of snapById) {
      if ((snap.type === 'force-power') !== isPower) continue;
      const cur = present.get(id);
      if (!cur) continue;
      if (same(itemSource(cur), snap)) ids.push(id);
      else if (!conflicts.some((c) => c.id === id)) conflicts.push({ kind: 'item-changed', id, name: snap.name });
    }
    return ids;
  };
  journal.step = 'items';
  assertLive(actor, journal);
  const first = batch(false);
  if (first.length) await engine.deleteEmbeddedDocuments(actor, 'Item', first, { source: 'character-reset' });
  assertLive(actor, journal);
  const second = batch(true);
  if (second.length) await engine.deleteEmbeddedDocuments(actor, 'Item', second, { source: 'character-reset' });

  // Fields: only owned paths, only if still at the snapshot value (or already blank).
  const src = sourceOf(actor);
  const payload = {};
  for (const e of journal.fields) {
    const cur = getPath(src, e.path);
    if (matches(cur, blankState(e))) continue;
    if (same(isAbsent(cur) ? { __absent: true } : cur, e.previous)) { const [k, v] = writeForward(e); payload[k] = v; }
    else conflicts.push({ kind: 'field-changed', path: e.path });
  }
  journal.step = 'fields';
  assertLive(actor, journal);
  if (Object.keys(payload).length) await engine.updateActor(actor, payload, { source: 'character-reset' });
  journal.step = 'hp';
  assertLive(actor, journal);
  await engine.recomputeHP(actor, { source: 'character-reset-hp' });

  // Verify against the real document state, never the promise results.
  const left = itemList(actor).filter((i) => snapById.has(i.id)).map((i) => i.id);
  const srcNow = sourceOf(actor);
  const fieldsLeft = journal.fields.filter((e) => !matches(getPath(srcNow, e.path), blankState(e))).map((e) => e.path);
  const unresolved = [...left.map((id) => ({ kind: 'item-remains', id })), ...fieldsLeft.map((path) => ({ kind: 'field-remains', path }))];
  const all = [...conflicts, ...unresolved.filter((u) => !conflicts.some((c) => (c.id ?? c.path) === (u.id ?? u.path)))];
  return all;
}

/** One restore pass driven by the journal: per-document, drift-aware. Never restores the whole actor. */
async function runRestore(actor, journal, d) {
  const { engine } = d;
  const conflicts = [];
  const idsBefore = new Set(itemList(actor).map((i) => i.id));
  journal.step = 'restore-items';
  assertLive(actor, journal);
  const present = new Map(itemList(actor).map((i) => [i.id, i]));
  const toCreate = [];
  for (const snap of journal.items) {
    const cur = present.get(itemId(snap));
    if (!cur) toCreate.push(clone(snap));
    else if (!same(itemSource(cur), snap)) conflicts.push({ kind: 'item-changed', id: itemId(snap), name: snap.name });
  }
  const createOpts = { source: 'character-reset-restore', keepId: true, meta: { guardKey: RESET_RESTORE_GUARD_KEY } };
  if (toCreate.length) {
    try {
      await engine.createEmbeddedDocuments(actor, 'Item', toCreate, createOpts);
    } catch (error) {
      // Another client restored the same ids first: "already exists" for a journaled id is success. Create only what is still missing.
      if (!/already exist|duplicate/i.test(String(error?.message ?? error))) throw error;
      const have = new Set(itemList(actor).map((i) => i.id));
      const missingNow = toCreate.filter((x) => !have.has(itemId(x)));
      if (missingNow.length) {
        assertLive(actor, journal);
        await engine.createEmbeddedDocuments(actor, 'Item', missingNow, createOpts);
      }
    }
  }

  const src = sourceOf(actor);
  const payload = {};
  for (const e of journal.fields) {
    const cur = getPath(src, e.path);
    if (matches(cur, isAbsent(e.previous) ? { __absent: true } : e.previous)) continue;
    if (matches(cur, blankState(e))) { const [k, v] = writeBack(e); payload[k] = v; }
    else conflicts.push({ kind: 'field-changed', path: e.path });
  }
  journal.step = 'restore-fields';
  assertLive(actor, journal);
  if (Object.keys(payload).length) await engine.updateActor(actor, payload, { source: 'character-reset-restore' });
  journal.step = 'restore-hp';
  assertLive(actor, journal);
  await engine.recomputeHP(actor, { source: 'character-reset-restore-hp' });

  const nowIds = new Set(itemList(actor).map((i) => i.id));
  const srcNow = sourceOf(actor);
  const missing = journal.items.filter((s) => !nowIds.has(itemId(s))).map((s) => ({ kind: 'item-missing', id: itemId(s) }));
  const fieldsLeft = journal.fields
    .filter((e) => matches(getPath(srcNow, e.path), blankState(e)) && !matches(getPath(srcNow, e.path), isAbsent(e.previous) ? { __absent: true } : e.previous))
    .map((e) => ({ kind: 'field-not-restored', path: e.path }));
  // Post-restore check: items that exist now, are not in the journal and were not there before restore were created by a hook
  // (follower, talent-effects, force-power, starship) despite the restore guard. Reported, never deleted.
  const journaled = new Set(journal.items.map(itemId));
  journal.hookCreated = itemList(actor).filter((i) => !journaled.has(i.id) && !idsBefore.has(i.id)).map((i) => {
    const dup = journal.items.some((s) => s.type === i.type && s.name === i.name);
    return { id: i.id, name: i.name, type: i.type, duplicatesJournaledItem: dup };
  });
  return [...conflicts, ...missing, ...fieldsLeft];
}

async function recordFailure(engine, actor, journal, error) {
  try {
    assertLive(actor, journal); // never recreate a journal another client cleared or replaced
    await journalWrite(engine, actor, { ...journal, state: RESET_STATE.PENDING, error: String(error?.message ?? error), failedAt: Date.now() });
  } catch (_e) {
    // The journal written before the first deletion already marks the actor pending (any non-COMPLETE state is pending).
  }
}

async function withLock(actor, fn) {
  const key = actor?.id ?? actor?.uuid ?? 'actor';
  if (locks.has(key)) return { status: RESET_STATUS.IN_PROGRESS };
  locks.add(key);
  try { return await fn(); } finally { locks.delete(key); }
}

async function finishForward(actor, journal, d) {
  const { engine } = d;
  let unresolved;
  try {
    unresolved = await runForward(actor, journal, d);
  } catch (error) {
    if (error instanceof SupersededError) return supersededResult(journal);
    await recordFailure(engine, actor, journal, error);
    return { status: RESET_STATUS.PENDING, operationId: journal.operationId, step: journal.step, error: String(error?.message ?? error) };
  }
  try {
    assertLive(actor, journal);
    if (unresolved.length) {
      await journalWrite(engine, actor, { ...journal, state: RESET_STATE.PENDING, conflicts: unresolved, error: 'conflicts' });
      return { status: RESET_STATUS.PENDING, operationId: journal.operationId, conflicts: unresolved };
    }
    await journalWrite(engine, actor, { ...journal, state: RESET_STATE.COMPLETE, step: 'done', conflicts: [], error: null, completedAt: d.now() });
  } catch (error) {
    if (error instanceof SupersededError) return supersededResult(journal);
    await recordFailure(engine, actor, journal, error);
    return { status: RESET_STATUS.PENDING, operationId: journal.operationId, step: 'journal-complete', error: String(error?.message ?? error) };
  }
  return { status: RESET_STATUS.COMPLETE, operationId: journal.operationId };
}

/**
 * Request a reset. `confirmed` must be true (the UI owns the confirmation dialog); anything else is a cancel.
 * Never throws; returns a status. While the setting is OFF, nothing is read or written.
 */
export async function requestReset(actor, { user, confirmed = false, deps } = {}) {
  const d0 = deps ?? {};
  const isEnabled = d0.isEnabled ?? (() => globalThis.game?.settings?.get?.(RESET_SCOPE, RESET_SETTING_KEY) === true);
  if (!isEnabled()) return { status: RESET_STATUS.DISABLED };
  if (!actor) return { status: RESET_STATUS.INVALID };
  if (confirmed !== true) return { status: RESET_STATUS.CANCELLED };
  const d = await resolveDeps(d0);
  if (!d.canManage(actor, user)) return { status: RESET_STATUS.FORBIDDEN };
  return withLock(actor, async () => {
    const existing = readJournal(actor);
    if (existing && existing.state !== RESET_STATE.COMPLETE) {
      // A retry never takes a second snapshot. The pending operation is resumed through reconcile.
      return { status: RESET_STATUS.PENDING_EXISTS, operationId: existing.operationId, state: existing.state };
    }
    const model = d.getModel(actor);
    if (!model) return { status: RESET_STATUS.UNAVAILABLE, error: 'actor data model unavailable' };
    const journal = {
      schema: RESET_JOURNAL_SCHEMA, operationId: d.newId(), state: RESET_STATE.PREPARED, startedAt: d.now(), requestedBy: user?.id ?? null,
      actorId: actor.id ?? null, step: 'prepared', error: null, conflicts: [],
      items: itemList(actor).map(itemSource), fields: buildFieldPlan(actor, model)
    };
    try {
      if (existing) await d.engine.unsetActorFlag(actor, RESET_SCOPE, RESET_JOURNAL_KEY, { recalc: false }); // replace a COMPLETE record (no stale merge)
      await journalWrite(d.engine, actor, journal);
    } catch (error) {
      // Nothing owned by Reset has been touched yet.
      return { status: RESET_STATUS.PENDING, operationId: journal.operationId, step: 'journal', error: String(error?.message ?? error), untouched: true };
    }
    return finishForward(actor, journal, d);
  });
}

/**
 * Reconcile a pending reset. decision: 'resume' (finish the reset from the journal) or 'restore' (put back what Reset removed).
 * Allowed only for a GM on the active GM client (`canRecover`, default isResponsibleGM): owner + GM recovery races
 * without a real lock. Owners keep the Reset REQUEST (default OFF) but cannot resume or restore.
 */
export async function reconcileReset(actor, { decision, user, deps } = {}) {
  const d0 = deps ?? {};
  const isEnabled = d0.isEnabled ?? (() => globalThis.game?.settings?.get?.(RESET_SCOPE, RESET_SETTING_KEY) === true);
  // Recovery of an interrupted reset is allowed while the feature is OFF: it only completes or undoes recorded work.
  void isEnabled;
  if (!actor) return { status: RESET_STATUS.INVALID };
  const d = await resolveDeps(d0);
  if (!d.canRecover(actor, user)) return { status: RESET_STATUS.FORBIDDEN };
  return withLock(actor, async () => {
    const journal = clone(readJournal(actor));
    if (!journal || (journal.state === RESET_STATE.COMPLETE && decision === 'resume')) return { status: RESET_STATUS.NOTHING_PENDING };
    if (decision === 'resume') return finishForward(actor, journal, d);
    if (decision === 'restore') {
      let unresolved;
      try {
        unresolved = await runRestore(actor, journal, d);
      } catch (error) {
        if (error instanceof SupersededError) return supersededResult(journal);
        await recordFailure(d.engine, actor, journal, error);
        return { status: RESET_STATUS.PENDING, operationId: journal.operationId, step: journal.step, error: String(error?.message ?? error) };
      }
      const hookCreated = journal.hookCreated ?? [];
      try {
        assertLive(actor, journal);
        if (unresolved.length) {
          await journalWrite(d.engine, actor, { ...journal, state: RESET_STATE.PENDING, conflicts: unresolved, error: 'restore-conflicts' });
          return { status: RESET_STATUS.PENDING, operationId: journal.operationId, conflicts: unresolved, hookCreated };
        }
        // A clean restore ALWAYS clears the journal (a stale PENDING journal over restored inventory would make Resume delete it again).
        await d.engine.unsetActorFlag(actor, RESET_SCOPE, RESET_JOURNAL_KEY, { recalc: false });
      } catch (error) {
        if (error instanceof SupersededError) return supersededResult(journal);
        await recordFailure(d.engine, actor, journal, error);
        return { status: RESET_STATUS.PENDING, operationId: journal.operationId, step: 'journal-clear', error: String(error?.message ?? error) };
      }
      return { status: RESET_STATUS.RESTORED, operationId: journal.operationId, hookCreated };
    }
    return { status: RESET_STATUS.INVALID };
  });
}

export const CharacterResetService = Object.freeze({ requestReset, reconcileReset, getResetStatus, buildFieldPlan });
