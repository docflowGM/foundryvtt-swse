/**
 * Apply a COMPILED Galactic Profile to the canonical ProgressionSession — atomic, idempotent, ownership-aware.
 *
 * This is the only function that moves profile intent into the session. It never touches an actor, never
 * calls a finalizer, and writes every choice through `session.commitSelection` into the normal draft keys
 * (the profile keeps only bookkeeping in `draftSelections.profileApplication`, never a second copy of the character).
 *
 *   - Preconditions: compile.ok, exact subtype match (Apply never changes the session subtype).
 *   - Idempotent: same (profileId, revision, digest) is a no-op.
 *   - Atomic: any rejected commit restores the previous draft exactly.
 *   - Switching: keys the previous profile wrote and the player has NOT edited (fingerprint unchanged) are
 *     replaced or cleared; keys the player edited are kept and reported (`kept`); the optional `revalidate`
 *     callback lets V2 drop a kept value that is no longer legal.
 *   - Values that were not profile-owned but are replaced by this Apply are reported (`replaced`), never silent.
 */
import { getDroidDegreePackage } from '../droids/droid-trait-rules.js';

const STEP_ID = 'galactic-profile';
/** Step id -> the draft key that satisfies it (a lock is released when that key holds a player edit). */
export const LOCK_KEYS = { species: 'species', class: 'class', attribute: 'attributes', background: 'background', skills: 'skills', 'class-talent': 'talents', 'droid-builder': 'droid' };
export const PROFILE_APPLICATION_SCHEMA = 'swse-profile-application-v1';

export function fingerprint(value) {
  const text = JSON.stringify(value ?? null);
  let h = 5381;
  for (let i = 0; i < text.length; i += 1) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(16).padStart(8, '0');
}

const ARRAY_KEYS = new Set(['feats', 'talents', 'languages', 'forcePowers']);
const emptyFor = key => (ARRAY_KEYS.has(key) ? [] : null);
const isEmptyValue = v => v === null || v === undefined || (Array.isArray(v) && v.length === 0) || (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0);
const clone = v => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

export function getProfileApplication(session) {
  return session?.draftSelections?.profileApplication ?? null;
}

/** True when the player changed what the profile wrote for `key`. */
export function isOverridden(session, key) {
  const app = getProfileApplication(session);
  return !!app?.owned && key in app.owned && fingerprint(session.draftSelections[key]) !== app.owned[key];
}

/**
 * @param {object} session   ProgressionSession
 * @param {object} compiled  compileProfile() result
 * @param {{now?:()=>number, revalidate?:(key:string,value:any)=>boolean}} [opts]
 */
export function applyCompiledProfile(session, compiled, { now = Date.now, revalidate = null } = {}) {
  if (!session?.draftSelections || typeof session.commitSelection !== 'function') return { ok: false, code: 'INVALID_SESSION' };
  if (!compiled?.ok) return { ok: false, code: 'COMPILE_BLOCKED', blocked: compiled?.blocked ?? [] };
  if (session.subtype !== compiled.subtype) return { ok: false, code: 'SUBTYPE_MISMATCH', detail: `${session.subtype} vs ${compiled.subtype}` };

  const prev = getProfileApplication(session);
  if (prev && prev.profileId === compiled.profileId && prev.revision === compiled.revision && prev.digest === compiled.digest) {
    return { ok: true, changed: false, profileApplication: prev };
  }

  // Selection transaction (ProgressionSession): no observer or save sees an intermediate state, and a failure restores
  // the previous draft exactly. Joins an outer transaction when the caller (GalacticProfileService) opened one.
  const txn = typeof session.beginSelectionTransaction === 'function' ? session.beginSelectionTransaction() : null;
  const before = txn ? null : clone(session.draftSelections);
  const beforeModified = session.lastModifiedAt;
  const writes = new Map(Object.entries(compiled.draft));
  const kept = []; const replaced = []; const cleared = [];

  // Ownership resolution against the previous application.
  for (const [key, fp] of Object.entries(prev?.owned ?? {})) {
    const current = session.draftSelections[key];
    const edited = fingerprint(current) !== fp;
    if (edited) {
      if (writes.has(key) || !isEmptyValue(current)) {
        const stillLegal = revalidate ? revalidate(key, current) !== false : true;
        if (stillLegal) { writes.delete(key); kept.push(key); }
        else { writes.set(key, writes.get(key) ?? emptyFor(key)); replaced.push({ key, reason: 'EDITED_VALUE_NO_LONGER_LEGAL' }); }
      }
    } else if (!writes.has(key)) {
      writes.set(key, emptyFor(key)); cleared.push(key);
    }
  }
  for (const key of writes.keys()) {
    if (!(prev?.owned && key in prev.owned) && !isEmptyValue(session.draftSelections[key])) replaced.push({ key, reason: 'PLAYER_VALUE_REPLACED' });
  }

  try {
    for (const [key, value] of writes) {
      if (!session.commitSelection(STEP_ID, key, clone(value), { replace: true })) throw new Error(`commit rejected: ${key}`);
    }
    const owned = {};
    for (const key of Object.keys(compiled.draft)) if (!kept.includes(key)) owned[key] = fingerprint(session.draftSelections[key]);
    // A retained player edit is never hidden behind the new profile's completion lock: its step stays visible.
    const keptSet = new Set(kept);
    const locks = [...compiled.locks].filter(stepId => !(LOCK_KEYS[stepId] && keptSet.has(LOCK_KEYS[stepId])));
    const record = {
      schema: PROFILE_APPLICATION_SCHEMA,
      profileId: compiled.profileId,
      revision: compiled.revision,
      subtype: compiled.subtype,
      digest: compiled.digest,
      appliedAt: now(),
      owned,
      economy: clone(compiled.economy),
      deferred: clone(compiled.deferred),
      pending: clone(compiled.pending ?? []),
      verdict: compiled.verdict ?? null,
      open: clone(compiled.open),
      locks,
      overrides: [...kept]
    };
    if (!session.commitSelection(STEP_ID, 'profileApplication', record, { replace: true })) throw new Error('commit rejected: profileApplication');

    if (compiled.draft.droid && session.droidContext) {
      session.droidContext.creationMode = 'custom';
      session.droidContext.degree = compiled.draft.droid.droidDegree;
      session.droidContext.size = compiled.draft.droid.droidSize;
      session.droidContext.degreePackage = getDroidDegreePackage(compiled.draft.droid.droidDegree);
    }
    if (txn) session.commitSelectionTransaction(txn);
    return { ok: true, changed: true, applied: [...writes.keys()].filter(k => !kept.includes(k)), kept, replaced, cleared, profileApplication: record };
  } catch (err) {
    if (txn) session.rollbackSelectionTransaction(txn);   // atomic: exact previous draft, no observer/save side effects
    else { session.draftSelections = before; session.lastModifiedAt = beforeModified; }
    return { ok: false, code: 'COMMIT_REJECTED', detail: err.message };
  }
}

/**
 * The single traversal filter for profile sessions (replaces TemplateTraversalPolicy for profiles).
 * Drops only steps the profile fully satisfied. A lock is released the moment the player overrides the key that
 * satisfied it, so an edited selection is never hidden from the player.
 */
export function filterActiveStepsForProfile(activeNodeIds, session) {
  const app = getProfileApplication(session);
  if (!app) return activeNodeIds;
  const locks = new Set(app.locks || []);
  return activeNodeIds.filter(id => {
    if (id === 'l1-survey') return false;
    if (!locks.has(id)) return true;
    const key = LOCK_KEYS[id];
    // Applications recorded before the lock-release fix may still list a lock for a retained edit (`overrides`).
    return key ? (isOverridden(session, key) || (app.overrides || []).includes(key)) : false;
  });
}

/** Keys that define WHICH canned character this is. A player edit to one of them never survives a switch to another preset. */
const IDENTITY_KEYS = new Set(['class', 'species', 'droid']);

/**
 * Revalidate the player's edited selections against the NEW profile before a switch, using the same V2 authorities
 * the compiler uses (resolvers: class model, talent tree access, AbilityEngine prerequisites, skill registry and
 * allowance). Adds no rule of its own. Returns Map<key, {legal, reasons}> for every edited, previously profile-owned key.
 *   - class / species / droid: the new preset's identity replaces the edit (mixing two presets is never kept).
 *   - feats / talents: every entry must pass V2 acquisition (talents also class tree access) for the new character.
 *   - skills: every key must exist and the count must fit V2's allowance for the new class (when computable).
 *   - other keys (attributes, background, languages, …) carry no class-dependent legality here; they are kept and
 *     their step stays visible, and the finalizer's legality gates re-check the final draft.
 * A failed evaluation is illegal (fail closed): the new profile's value is used.
 */
export async function revalidateRetainedSelections(session, compiled, R) {
  const verdicts = new Map();
  const prev = getProfileApplication(session);
  if (!prev?.owned || !compiled?.ok) return verdicts;
  const classModel = compiled.draft?.class ? await R?.class?.(compiled.draft.class.id ?? compiled.draft.class) : null;
  const speciesCtx = compiled.draft?.pendingSpeciesContext ? { identity: compiled.draft.pendingSpeciesContext.identity, pendingContext: compiled.draft.pendingSpeciesContext } : null;
  for (const [key, fp] of Object.entries(prev.owned)) {
    const value = session.draftSelections[key];
    if (fingerprint(value) === fp) continue;
    const draft = { ...compiled.draft, [key]: value };
    try {
      if (IDENTITY_KEYS.has(key)) { verdicts.set(key, { legal: false, reasons: ['PROFILE_IDENTITY_KEY'] }); continue; }
      if (key === 'feats' || key === 'talents') {
        const reasons = [];
        const list = Array.isArray(value) ? value : [];
        for (const entry of list) {
          const kind = key === 'feats' ? 'feat' : 'talent';
          if (kind === 'talent') {
            const t = await R.talent({ name: entry.name, sourceIds: [entry.id].filter(Boolean) }, classModel);
            if (t?.status !== 'resolved' || t.access?.allowed !== true) { reasons.push(`${entry.name}: not available to ${classModel?.name ?? 'the class'}`); continue; }
          }
          if (typeof R.prerequisites !== 'function') { reasons.push(`${entry.name}: no acquisition authority`); continue; }
          const others = list.filter(x => x !== entry);
          const verdict = await R.prerequisites({ kind, id: entry.id, system: entry.system ?? {}, draft, classModel, speciesCtx,
            acceptedFeats: kind === 'feat' ? others : (Array.isArray(draft.feats) ? draft.feats : []),
            acceptedTalents: kind === 'talent' ? others : [], subtype: compiled.subtype });
          if (verdict?.legal !== true) reasons.push(`${entry.name}: ${(verdict?.missing || []).join('; ') || 'prerequisites not met'}`);
        }
        verdicts.set(key, { legal: reasons.length === 0, reasons });
        continue;
      }
      if (key === 'skills') {
        const trained = Array.isArray(value?.trained) ? value.trained : [];
        const reasons = trained.filter(k => !R.skill(k)).map(k => `${k}: unknown skill`);
        const base = draft.attributes?.values;
        if (!reasons.length && classModel && base && typeof R.skillAllowance === 'function') {
          const allowance = Number(R.skillAllowance(classModel, base, { draft, speciesCtx }));
          if (Number.isFinite(allowance) && trained.length > allowance) reasons.push(`${trained.length} trained skills exceed ${classModel.name}'s allowance of ${allowance}`);
        }
        verdicts.set(key, { legal: reasons.length === 0, reasons });
        continue;
      }
      verdicts.set(key, { legal: true, reasons: [] });
    } catch (err) {
      verdicts.set(key, { legal: false, reasons: [`revalidation failed: ${err?.message || err}`] });
    }
  }
  return verdicts;
}
