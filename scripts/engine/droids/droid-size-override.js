/**
 * GM droid-size override (FC-028 / FC-144).
 *
 * A stock droid record with no published chassis size stays "Size Unresolved". A GM may DETERMINE a size for it. That is a GM
 * determination, never a printed sourcebook value, and is stored as provenance next to the value:
 *
 *   flags.foundryvtt-swse.droidSizeOverride = {
 *     schema, source: 'GM_OVERRIDE', size, previousSize: null (unresolved), setBy: {id,name}, setAt, reason,
 *     history: [ earlier overrides, oldest first ]
 *   }
 *
 * Rules:
 *  - GM only, checked against the authenticated user (never a caller-supplied flag).
 *  - Only for droids whose size is unresolved, or whose size is already a GM override (re-determination keeps the history).
 *    A published (source-backed) size is never overridable here.
 *  - The size must be one of the nine SWSE sizes and a reason or supporting source is required.
 *  - The write goes through ActorEngine.updateActor (the mutation authority), which triggers the canonical recalculation.
 */
import { ActorEngine } from '/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js';
import { normalizeDroidSizeOrNull } from '/systems/foundryvtt-swse/scripts/domain/droids/droid-size-rules.js';

export const DROID_SIZE_OVERRIDE_SCHEMA = 'swse-droid-size-override-v1';
export const DROID_SIZE_OVERRIDE_FLAG = 'flags.foundryvtt-swse.droidSizeOverride';

const FLAG_SCOPE = 'foundryvtt-swse';

/** Current published/determined size of a droid actor, or null when unresolved. */
export function readDroidActorSize(actor) {
  return normalizeDroidSizeOrNull(actor?.system?.size) ?? normalizeDroidSizeOrNull(actor?.system?.droidSystems?.size);
}

export function readDroidSizeOverride(actor) {
  const record = actor?.flags?.[FLAG_SCOPE]?.droidSizeOverride;
  return record && record.source === 'GM_OVERRIDE' ? record : null;
}

/** @returns {{ok:true, size:string, reason:string}|{ok:false, code:string, message:string}} */
export function validateDroidSizeOverride(actor, { size, reason } = {}, { user = globalThis.game?.user } = {}) {
  const fail = (code, message) => ({ ok: false, code, message });
  if (user?.isGM !== true) return fail('NOT_GM', 'Only a GM can determine a droid size.');
  if (!actor || actor.type !== 'droid') return fail('NOT_A_DROID', 'A size can only be determined for a droid actor.');
  const chosen = normalizeDroidSizeOrNull(size);
  if (!chosen) return fail('INVALID_SIZE', 'Choose one of the nine published sizes.');
  const why = String(reason ?? '').trim();
  if (!why) return fail('REASON_REQUIRED', 'Enter the reason or supporting source for this size.');
  if (readDroidActorSize(actor) && !readDroidSizeOverride(actor)) {
    return fail('SIZE_ALREADY_PUBLISHED', 'This droid already has a published size; it cannot be overridden here.');
  }
  return { ok: true, size: chosen, reason: why };
}

/** Pure: the provenance record. The first override records the unresolved original; later ones append the earlier record to history. */
export function buildDroidSizeOverrideRecord({ size, reason, user, previous = null, now = Date.now() }) {
  const { history: earlier = [], ...prior } = previous ?? {};
  const history = previous ? [...(Array.isArray(earlier) ? earlier : []), prior] : [];
  return {
    schema: DROID_SIZE_OVERRIDE_SCHEMA,
    source: 'GM_OVERRIDE',
    size,
    previousSize: previous ? previous.size : null,
    originalStatus: 'UNRESOLVED',
    setBy: { id: user?.id ?? null, name: user?.name ?? null },
    setAt: now,
    reason,
    history
  };
}

/**
 * Apply a GM size determination. Returns {ok:true, record} or {ok:false, code, message}; nothing is written on failure.
 */
export async function applyDroidSizeOverride(actor, input = {}, { user = globalThis.game?.user, now = Date.now(), actorEngine = ActorEngine } = {}) {
  const check = validateDroidSizeOverride(actor, input, { user });
  if (!check.ok) return check;
  const record = buildDroidSizeOverrideRecord({ size: check.size, reason: check.reason, user, previous: readDroidSizeOverride(actor), now });
  await actorEngine.updateActor(actor, {
    'system.size': check.size,
    'system.droidSystems.size': check.size,
    [DROID_SIZE_OVERRIDE_FLAG]: record
  }, { source: 'droid-size-override', meta: { guardKey: 'droid-size-override' } });
  return { ok: true, record };
}
