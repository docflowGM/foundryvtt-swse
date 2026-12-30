/**
 * Transport adapters for the GM request route (FC-025). NOT INSTALLED BY THE SYSTEM: nothing imports this at startup.
 *
 * Two candidates, same route, same checks; the live identity probe decides which (if either) is used:
 *   chat  - player creates a ChatMessage whispered to the GMs. Sender = server-stored message.author, which must equal the createChatMessage hook user.
 *           Mechanism id is the one the equipment route already tracks (CHAT_AUTHOR_MECHANISM, probe P6 / Gate 1).
 *   flag  - player writes a keyed flag on THEIR OWN User document. Sender = the updateUser hook user, which must equal the updated user and not be a GM
 *           (a player can only edit themselves). Mechanism id 'user-flag-owner-write-v13' (probe P5). It must never carry GM-only data.
 * GM replies travel back the same way and are only believed when the author/hook user is a GM.
 * Each installer refuses unless the route is enabled AND its mechanism is in the verified list (EMPTY today).
 */
import { CHAT_AUTHOR_MECHANISM, VERIFIED_IDENTITY_MECHANISMS } from '/systems/foundryvtt-swse/scripts/engine/equipment/equipment-player-request-route.js';
import { senderFromCreatedMessage } from '/systems/foundryvtt-swse/scripts/engine/equipment/equipment-request-transport.js';
import { GM_REQUEST_KIND, handleGmRequest, buildGmRequestReply, REQUEST_STATE } from '/systems/foundryvtt-swse/scripts/engine/requests/gm-request-route.js';

export const USER_FLAG_MECHANISM = 'user-flag-owner-write-v13';
export const REQUEST_MESSAGE_FLAG = 'gmRequest';
export const REPLY_MESSAGE_FLAG = 'gmRequestReply';
export const USER_REQUEST_FLAG = 'gmRequests';
export const USER_REPLY_FLAG = 'gmRequestReplies';
const NS = 'foundryvtt-swse';
const HANDLED_MAX = 512;

/** GM side: the sender of a created user update, or null. The hook user must be the updated user, and a GM edit of someone else is never a request. */
export function senderFromUserUpdate(user, hookUserId) {
  if (!user?.id || !hookUserId || user.id !== hookUserId || user.isGM === true) return null;
  return { userId: user.id, mechanism: USER_FLAG_MECHANISM };
}

const reply = (r) => ({ requestId: r.requestId ?? null, state: r.state, message: r.message ?? '', code: r.status ?? null });

/** Chat adapter, player side. deps = { createMessage(data), gmUserIds(), onCreated(fn)->unsubscribe, isGmUser(id) } */
export function createChatAdapter(deps) {
  return {
    mechanism: CHAT_AUTHOR_MECHANISM,
    send: (envelope) => deps.createMessage({ content: '<p>GM request</p>', whisper: deps.gmUserIds(), flags: { [NS]: { [REQUEST_MESSAGE_FLAG]: envelope } } }),
    onReply: (fn) => deps.onCreated((message, hookUserId) => {
      const r = message?.flags?.[NS]?.[REPLY_MESSAGE_FLAG];
      const authorId = message?.author?.id ?? null;
      if (!r || !authorId || authorId !== hookUserId || deps.isGmUser?.(authorId) !== true) return;   // only a GM-authored reply is believed
      fn(r);
    })
  };
}

/** Chat adapter, GM side: a createChatMessage handler. deps = route deps + { createMessage(data) } */
export function createChatRequestHandler(deps) {
  const handled = new Set();
  return async (message, _options, hookUserId) => {
    const envelope = message?.flags?.[NS]?.[REQUEST_MESSAGE_FLAG];
    if (!envelope || envelope.kind !== GM_REQUEST_KIND) return null;
    if (handled.has(message.id)) return null;
    handled.add(message.id); while (handled.size > HANDLED_MAX) handled.delete(handled.values().next().value);
    const sender = senderFromCreatedMessage(message, hookUserId);
    const result = await handleGmRequest(envelope, sender, { ...deps, receivedAt: Number(message.timestamp) || undefined });
    if (sender) { try { await deps.createMessage({ content: '<p>GM request reply</p>', whisper: [sender.userId], flags: { [NS]: { [REPLY_MESSAGE_FLAG]: reply(result) } } }); } catch (_e) { /* the player sees "not confirmed", never a false success */ } }
    return result;
  };
}

/** Flag adapter, player side. deps = { setOwnFlag(key, value), onOwnUserUpdated(fn)->unsubscribe, isGmUser(id) } */
export function createUserFlagAdapter(deps) {
  return {
    mechanism: USER_FLAG_MECHANISM,
    send: (envelope) => deps.setOwnFlag(`${USER_REQUEST_FLAG}.${envelope.requestId}`, envelope),
    onReply: (fn) => deps.onOwnUserUpdated((changes, hookUserId) => {
      const replies = changes?.flags?.[NS]?.[USER_REPLY_FLAG];
      if (!replies || typeof replies !== 'object' || deps.isGmUser?.(hookUserId) !== true) return;      // replies are written by a GM; a self-written one is ignored
      for (const r of Object.values(replies)) if (r && typeof r === 'object') fn(r);
    })
  };
}

/** Flag adapter, GM side: an updateUser handler. deps = route deps + { writeReply(userId, requestId, reply), clearRequest(userId, requestId) } */
export function createUserFlagRequestHandler(deps) {
  const handled = new Set();
  return async (user, changes, _options, hookUserId) => {
    const sent = changes?.flags?.[NS]?.[USER_REQUEST_FLAG];
    if (!sent || typeof sent !== 'object') return [];
    const sender = senderFromUserUpdate(user, hookUserId);
    const out = [];
    for (const [key, envelope] of Object.entries(sent)) {
      if (!envelope || envelope.kind !== GM_REQUEST_KIND) continue;     // a "-=key" delete or foreign value
      const once = `${user?.id}:${key}`;
      if (handled.has(once)) continue;
      handled.add(once); while (handled.size > HANDLED_MAX) handled.delete(handled.values().next().value);
      const result = await handleGmRequest(envelope, sender, { ...deps, receivedAt: deps.now?.() });
      out.push(result);
      if (sender) { try { await deps.writeReply(sender.userId, envelope.requestId, reply(result)); await deps.clearRequest(sender.userId, key); } catch (_e) { /* best effort */ } }
    }
    return out;
  };
}

/** Install the GM-side listener for one adapter. Refuses unless enabled AND the adapter's mechanism is verified. Nothing calls this at startup. */
export function installGmRequestTransport({ kind, hooks = globalThis.Hooks, enabled = false, verifiedMechanisms = VERIFIED_IDENTITY_MECHANISMS, routeDeps } = {}) {
  if (enabled !== true) return { installed: false, reason: 'route-disabled' };
  const mechanism = kind === 'flag' ? USER_FLAG_MECHANISM : kind === 'chat' ? CHAT_AUTHOR_MECHANISM : null;
  if (!mechanism) return { installed: false, reason: 'unknown-transport' };
  if (!verifiedMechanisms.includes(mechanism)) return { installed: false, reason: 'identity-mechanism-unverified' };
  const deps = { ...routeDeps, verifiedMechanisms, routeEnabled: () => true };
  const hookId = kind === 'chat' ? hooks.on('createChatMessage', createChatRequestHandler(deps)) : hooks.on('updateUser', createUserFlagRequestHandler(deps));
  return { installed: true, kind, hookId };
}

export { REQUEST_STATE, buildGmRequestReply };
export default { createChatAdapter, createChatRequestHandler, createUserFlagAdapter, createUserFlagRequestHandler, installGmRequestTransport, senderFromUserUpdate, USER_FLAG_MECHANISM };
