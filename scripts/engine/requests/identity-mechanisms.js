/**
 * Sender-identity mechanisms for the GM request route (FC-025).
 *
 * VERIFIED_GM_REQUEST_MECHANISMS lists mechanisms verified in a live Foundry V13 world. It is EMPTY: until the live probes (P5 for the own-User flag, P6 for the
 * chat message author) pass and the owner approves, no request can be delivered. The equipment request route keeps its own list under the same evidence
 * (a guard test keeps that route unimported by runtime modules), so when P6 passes both lists are updated together in one reviewed change.
 */
export const CHAT_AUTHOR_MECHANISM = 'chat-message-author-v13';
export const USER_FLAG_MECHANISM = 'user-flag-owner-write-v13';
export const VERIFIED_GM_REQUEST_MECHANISMS = Object.freeze([]);

/** GM side: the sender of a created chat message, or null when the server-stored author and the creation hook's user disagree. */
export function senderFromCreatedMessage(message, hookUserId) {
  const authorId = message?.author?.id ?? null;
  if (!authorId || !hookUserId || authorId !== hookUserId) return null;
  return { userId: authorId, mechanism: CHAT_AUTHOR_MECHANISM };
}

export default { CHAT_AUTHOR_MECHANISM, USER_FLAG_MECHANISM, VERIFIED_GM_REQUEST_MECHANISMS, senderFromCreatedMessage };
