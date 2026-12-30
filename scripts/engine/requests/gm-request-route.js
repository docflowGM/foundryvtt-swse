/**
 * Player -> GM approval-request route (FC-025) — OFF BY DEFAULT, FAILS CLOSED, TRANSPORT-INDEPENDENT.
 *
 * What it carries: a REQUEST for GM approval (a sale to appraise, a purchase to approve, an attribute override). It never executes anything and
 * never touches credits, items or actors. Delivery means one thing: the GM's client appends the request to the existing approval queue
 * (pendingSales / pendingCustomPurchases) with the sender stamped from the authenticated transport. The GM's existing approval flow then
 * accepts or rejects it with GM authority, and TransactionEngine / the owning service settle it as they do today.
 *
 * Identity: the player's envelope carries NO identity. The sender is whatever the TRANSPORT authenticated ({ userId, mechanism }); only mechanisms
 * in the SAME verified list the equipment route uses are accepted (that list is EMPTY until the live identity probe passes). Identity-looking fields
 * inside the request record (playerId, requestedBy, ...) are overwritten with the authenticated sender, never trusted.
 *
 * GM-side check order (each refusal queues nothing): envelope shape -> route enabled -> verified sender -> this client is a GM -> sender exists ->
 * queue key allowed -> actor exists -> sender owns the actor -> record shape and digest -> not expired (server-stamped receive time) -> not a
 * duplicate (durable ledger + the queue itself) -> append + record in the ledger -> reply "received".
 *
 * Player-side states: SUBMITTED, RECEIVED, ACCEPTED, REJECTED, EXPIRED, FAILED. A request that cannot be delivered is FAILED and says nothing was
 * sent; an unconfirmed send stays SUBMITTED with confirmed:false and is never reported as received. Replies are advisory and only taken from a
 * GM-authenticated message.
 */
import { fingerprintIntent } from '/systems/foundryvtt-swse/scripts/engine/equipment/intent-fingerprint.js';
import { VERIFIED_IDENTITY_MECHANISMS } from '/systems/foundryvtt-swse/scripts/engine/equipment/equipment-player-request-route.js';

export const GM_REQUEST_KIND = 'swse-gm-request';
export const GM_REQUEST_SCHEMA = 1;
export const DEFAULT_REQUEST_TTL_MS = 12 * 60 * 60 * 1000;
export const DEFAULT_ACK_TIMEOUT_MS = 10_000;

export const REQUEST_STATE = Object.freeze({ SUBMITTED: 'submitted', RECEIVED: 'received', ACCEPTED: 'accepted', REJECTED: 'rejected', EXPIRED: 'expired', FAILED: 'failed' });
export const ROUTE_STATUS = Object.freeze({
  INVALID_ENVELOPE: 'INVALID_ENVELOPE', ROUTE_DISABLED: 'ROUTE_DISABLED', IDENTITY_UNVERIFIED: 'IDENTITY_UNVERIFIED', NOT_GM: 'NOT_GM',
  SENDER_UNKNOWN: 'SENDER_UNKNOWN', KIND_NOT_ALLOWED: 'KIND_NOT_ALLOWED', ACTOR_NOT_FOUND: 'ACTOR_NOT_FOUND', SENDER_NOT_PERMITTED: 'SENDER_NOT_PERMITTED',
  INVALID_RECORD: 'INVALID_RECORD', DIGEST_MISMATCH: 'DIGEST_MISMATCH', EXPIRED: 'EXPIRED', DUPLICATE: 'DUPLICATE', QUEUED: 'QUEUED', QUEUE_WRITE_FAILED: 'QUEUE_WRITE_FAILED'
});

/** Queues a player may ask to append to, and the record field that names the actor the request is about. */
export const ALLOWED_QUEUES = Object.freeze({
  pendingSales: Object.freeze({ actorField: 'actorId' }),
  pendingCustomPurchases: Object.freeze({ actorField: 'ownerActorId' })
});
/** Identity fields a record may carry from the client; the GM overwrites every one with the authenticated sender. */
const IDENTITY_FIELDS = Object.freeze(['playerId', 'playerName', 'requestedBy', 'requestedByName', 'ownerPlayerId', 'userId']);
const ENVELOPE_KEYS = ['kind', 'schema', 'requestId', 'queueKey', 'actorId', 'record', 'recordDigest'];
const isPlain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const nonEmpty = v => typeof v === 'string' && v.length > 0;
const HEX64 = /^[0-9a-f]{64}$/;
const digestOf = (envelopeLike) => fingerprintIntent({ schema: GM_REQUEST_SCHEMA, queueKey: envelopeLike.queueKey, actorId: envelopeLike.actorId, requestId: envelopeLike.requestId, record: envelopeLike.record });

/** Player side: the request id is the record's own id (the id the queue and the GM list already use). */
export function buildGmRequestEnvelope({ queueKey, record, actorId = null }) {
  if (!ALLOWED_QUEUES[queueKey]) throw new Error(`queue not allowed: ${queueKey}`);
  if (!isPlain(record) || !nonEmpty(record.id)) throw new Error('record with an id is required');
  const owner = actorId ?? record[ALLOWED_QUEUES[queueKey].actorField];
  const body = { requestId: record.id, queueKey, actorId: owner, record: JSON.parse(JSON.stringify(record)) };
  return { kind: GM_REQUEST_KIND, schema: GM_REQUEST_SCHEMA, ...body, recordDigest: digestOf(body) };
}

export function envelopeProblem(env) {
  if (!isPlain(env)) return 'envelope must be an object';
  const extra = Object.keys(env).filter(k => !ENVELOPE_KEYS.includes(k));
  if (extra.length) return `unsupported envelope field(s): ${extra.sort().join(', ')} (identity is never accepted from a payload)`;
  if (env.kind !== GM_REQUEST_KIND || env.schema !== GM_REQUEST_SCHEMA) return 'not a GM request envelope';
  if (!nonEmpty(env.requestId) || env.requestId.length > 128) return 'requestId must be a non-empty string of at most 128 characters';
  if (!nonEmpty(env.queueKey)) return 'queueKey is required';
  if (!nonEmpty(env.actorId)) return 'actorId is required';
  if (!isPlain(env.record)) return 'record must be an object';
  if (typeof env.recordDigest !== 'string' || !HEX64.test(env.recordDigest)) return 'recordDigest must be a sha-256 hex digest';
  return null;
}

function ownsActor(actor, user) {
  try { if (typeof actor.testUserPermission === 'function') return actor.testUserPermission(user, 'OWNER') === true; } catch { return false; }
  return Number(actor.ownership?.[user.id] ?? actor.ownership?.default) >= 3;
}

/**
 * GM side: handle one delivered envelope.
 * @param {{userId:string, mechanism:string}|null} sender authenticated by the TRANSPORT, never read from the envelope
 * @param {object} deps { routeEnabled(), verifiedMechanisms?, isGm(), getUser(id), getActor(id), now(), receivedAt, ttlMs?,
 *                        ledger:{has(id), add(id)}, queue:{read(key)->[], append(key, record)->Promise} }
 */
export async function handleGmRequest(envelope, sender, deps = {}) {
  const requestId = isPlain(envelope) ? envelope.requestId ?? null : null;
  const refuse = (status, message) => Object.freeze({ status, requestId, state: REQUEST_STATE.FAILED, message });
  const problem = envelopeProblem(envelope);
  if (problem) return refuse(ROUTE_STATUS.INVALID_ENVELOPE, problem);
  const enabled = (() => { try { return deps.routeEnabled?.() === true; } catch { return false; } })();
  if (!enabled) return refuse(ROUTE_STATUS.ROUTE_DISABLED, 'The GM request route is disabled; nothing was queued.');
  const verified = Array.isArray(deps.verifiedMechanisms) ? deps.verifiedMechanisms : VERIFIED_IDENTITY_MECHANISMS;
  if (!isPlain(sender) || !nonEmpty(sender.userId) || !verified.includes(sender.mechanism)) return refuse(ROUTE_STATUS.IDENTITY_UNVERIFIED, 'The sender is not established by a verified identity mechanism; nothing was queued.');
  if ((() => { try { return deps.isGm?.() !== true; } catch { return true; } })()) return refuse(ROUTE_STATUS.NOT_GM, 'Only a GM client can receive requests.');
  const user = deps.getUser?.(sender.userId) ?? null;
  if (!user) return refuse(ROUTE_STATUS.SENDER_UNKNOWN, 'The sender is not a user of this world.');
  const rule = ALLOWED_QUEUES[envelope.queueKey];
  if (!rule) return refuse(ROUTE_STATUS.KIND_NOT_ALLOWED, 'That kind of request is not accepted.');
  const actor = deps.getActor?.(envelope.actorId) ?? null;
  if (!actor) return refuse(ROUTE_STATUS.ACTOR_NOT_FOUND, 'The actor does not exist.');
  if (!ownsActor(actor, user)) return refuse(ROUTE_STATUS.SENDER_NOT_PERMITTED, 'The sender does not own this actor.');
  const rec = envelope.record;
  if (rec.id !== envelope.requestId) return refuse(ROUTE_STATUS.INVALID_RECORD, 'The record id does not match the request id.');
  if (rec[rule.actorField] !== envelope.actorId) return refuse(ROUTE_STATUS.INVALID_RECORD, 'The record is about a different actor than the request.');
  if ((rec.status !== undefined && rec.status !== 'Pending') || (rec.state !== undefined && rec.state !== 'pending')) return refuse(ROUTE_STATUS.INVALID_RECORD, 'A new request must be pending; a client cannot submit a decided request.');
  if (digestOf(envelope) !== envelope.recordDigest) return refuse(ROUTE_STATUS.DIGEST_MISMATCH, 'The request does not match its digest.');
  const now = typeof deps.now === 'function' ? deps.now() : Date.now();
  const received = Number.isFinite(deps.receivedAt) ? deps.receivedAt : now;
  if (now - received > (deps.ttlMs ?? DEFAULT_REQUEST_TTL_MS)) return Object.freeze({ status: ROUTE_STATUS.EXPIRED, requestId, state: REQUEST_STATE.EXPIRED, message: 'The request waited too long to be received; nothing was queued. Please submit it again.' });
  if (deps.ledger?.has?.(requestId) || (deps.queue.read(envelope.queueKey) ?? []).some(e => e?.id === requestId)) return Object.freeze({ status: ROUTE_STATUS.DUPLICATE, requestId, state: REQUEST_STATE.RECEIVED, message: 'This request was already received; it was not queued twice.' });

  // The client's identity-looking fields are replaced by the authenticated sender; the record is a REQUEST, its figures are shown to the GM and re-derived at settlement.
  const stamped = { ...rec };
  for (const f of IDENTITY_FIELDS) delete stamped[f];
  Object.assign(stamped, { playerId: user.id, playerName: user.name ?? 'Player', requestedBy: user.id, requestedByName: user.name ?? 'Player', ownerPlayerId: user.id,
    deliveredBy: { mechanism: sender.mechanism, at: now }, requestedAt: stamped.requestedAt ?? received });
  try {
    await deps.ledger.add(requestId);                 // record first: a crash between the two never queues twice (the queue read above also guards)
    await deps.queue.append(envelope.queueKey, stamped);
  } catch (err) {
    return Object.freeze({ status: ROUTE_STATUS.QUEUE_WRITE_FAILED, requestId, state: REQUEST_STATE.FAILED, message: `The GM client could not save the request (${err?.message ?? err}); it was not queued.` });
  }
  return Object.freeze({ status: ROUTE_STATUS.QUEUED, requestId, state: REQUEST_STATE.RECEIVED, message: 'The GM client received your request. The GM still has to approve it.' });
}

const TERMINAL = new Set([REQUEST_STATE.ACCEPTED, REQUEST_STATE.REJECTED, REQUEST_STATE.EXPIRED, REQUEST_STATE.FAILED]);
const RANK = { [REQUEST_STATE.SUBMITTED]: 0, [REQUEST_STATE.RECEIVED]: 1 };
const STATUS_MAX = 100;

/** Player-side status of this client's requests (bounded, in memory). A terminal state is never overwritten; received never moves back to submitted. */
export function createRequestStatusStore() {
  const map = new Map();
  const set = (id, patch) => {
    const cur = map.get(id) ?? { requestId: id, state: REQUEST_STATE.SUBMITTED, confirmed: false };
    if (TERMINAL.has(cur.state)) return cur;
    if (!TERMINAL.has(patch.state) && (RANK[patch.state] ?? 0) < (RANK[cur.state] ?? 0)) return cur;
    const next = { ...cur, ...patch, requestId: id };
    map.delete(id); map.set(id, next);
    while (map.size > STATUS_MAX) map.delete(map.keys().next().value);
    return next;
  };
  return { set, get: id => map.get(id) ?? null, list: () => [...map.values()] };
}

/** Build the advisory reply a GM sends back. */
export function buildGmRequestReply({ requestId, state, message, code = null }) {
  if (!Object.values(REQUEST_STATE).includes(state)) throw new Error(`unknown state: ${state}`);
  return { requestId, state, message: String(message ?? ''), code };
}

/**
 * Player side: submit through a transport adapter.
 * deps = { enabled(), adapter:{ send(envelope)->Promise, onReply(fn)->unsubscribe }, gmOnline(), statusStore, ackTimeoutMs? }
 * onReply must feed only replies the adapter has authenticated as sent by a GM.
 */
export async function submitGmRequest({ queueKey, record, actorId = null }, deps) {
  const store = deps.statusStore;
  const requestId = record?.id ?? null;
  const fail = (code, message) => { if (requestId) store?.set(requestId, { state: REQUEST_STATE.FAILED, code, message, confirmed: true }); return { success: false, state: REQUEST_STATE.FAILED, code, requestId, message }; };
  const enabled = (() => { try { return deps.enabled?.() === true; } catch { return false; } })();
  if (!enabled || !deps.adapter) return fail('ROUTE_UNAVAILABLE', 'Your request could not reach the GM, so nothing was sent. Nothing was spent or changed. Please ask your GM directly.');
  let online = false; try { online = deps.gmOnline?.() === true; } catch { online = false; }
  if (!online) return fail('NO_GM_ONLINE', 'No GM is connected right now, so your request was not sent. Nothing was spent or changed. Ask your GM to be online, then submit it again.');
  let envelope;
  try { envelope = buildGmRequestEnvelope({ queueKey, record, actorId }); } catch (err) { return fail('INVALID_REQUEST', `Your request is not valid: ${err.message}. Nothing was sent.`); }
  store?.set(requestId, { state: REQUEST_STATE.SUBMITTED, confirmed: false, message: 'Sending to the GM.' });
  let unsubscribe = () => {};
  const reply = new Promise(resolve => { unsubscribe = deps.adapter.onReply?.(r => { if (r?.requestId === requestId) { store?.set(requestId, { state: r.state, code: r.code ?? null, message: r.message, confirmed: true }); resolve(r); } }) ?? (() => {}); });
  try { await deps.adapter.send(envelope); } catch (err) { unsubscribe(); return fail('SEND_FAILED', `Your request could not be sent (${err?.message ?? err}). Nothing was spent or changed. Please ask your GM directly.`); }
  let timer; const timeout = new Promise(resolve => { timer = setTimeout(() => resolve(null), deps.ackTimeoutMs ?? DEFAULT_ACK_TIMEOUT_MS); });
  const got = await Promise.race([reply, timeout]); clearTimeout(timer);
  if (!got) { unsubscribe(); return { success: false, state: REQUEST_STATE.SUBMITTED, confirmed: false, code: 'NO_CONFIRMATION', requestId, message: 'Your request was sent, but no GM confirmed receiving it. Do not send it again; ask your GM to check the approvals list.' }; }
  // keep listening for the later accept / reject, which updates the status store
  return { success: got.state === REQUEST_STATE.RECEIVED || got.state === REQUEST_STATE.ACCEPTED, state: got.state, confirmed: true, requestId, message: got.message, unsubscribe };
}

export default { buildGmRequestEnvelope, envelopeProblem, handleGmRequest, submitGmRequest, buildGmRequestReply, createRequestStatusStore, REQUEST_STATE, ROUTE_STATUS, ALLOWED_QUEUES, GM_REQUEST_KIND };
