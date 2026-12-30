import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
registerFoundryPathLoader();
// FC-025 adapters (chat message, own-User flag) driven through an in-memory "server" that stamps the real author. Offline; LIVE_PENDING.
const R = await import('/systems/foundryvtt-swse/scripts/engine/requests/gm-request-route.js');
const A = await import('/systems/foundryvtt-swse/scripts/engine/requests/gm-request-adapters.js');
const { CHAT_AUTHOR_MECHANISM } = await import('/systems/foundryvtt-swse/scripts/engine/equipment/equipment-player-request-route.js');
const { REQUEST_STATE: S } = R;
const users = { p1: { id: 'p1', name: 'P1' }, p2: { id: 'p2', name: 'P2' }, gm1: { id: 'gm1', name: 'GM', isGM: true } };
const actor = { id: 'a1', testUserPermission: (u) => u.id === 'p1' };
const record = (id = 'req-1') => ({ id, type: 'sale', status: 'Pending', actorId: 'a1', item: 'Blaster' });
let n = 0; const ok = m => console.log(`  [${++n}] ${m} OK`);
function gmDeps(verified) {
  const queue = { pendingSales: [], pendingCustomPurchases: [] }; const ledger = new Set();
  return { queue, deps: { routeEnabled: () => true, verifiedMechanisms: verified, isGm: () => true, getUser: id => users[id] ?? null, getActor: id => (id === 'a1' ? actor : null), now: () => 5000,
    ledger: { has: id => ledger.has(id), add: async id => { ledger.add(id); } }, queue: { read: k => queue[k], append: async (k, r) => { queue[k].push(r); } } } };
}
const flush = () => new Promise(r => setTimeout(r, 5));

{ // chat transport end to end
  const { queue, deps } = gmDeps([CHAT_AUTHOR_MECHANISM]);
  const listeners = []; let seq = 0;
  const server = { create: async (data, asUser) => { const m = { id: 'm' + (++seq), author: users[asUser], flags: data.flags, timestamp: 5000 }; for (const l of [...listeners]) await l(m, {}, asUser); return m; } };
  const gmHandler = A.createChatRequestHandler({ ...deps, createMessage: d => server.create(d, 'gm1') });
  listeners.push(gmHandler);
  const playerAdapter = (asUser) => A.createChatAdapter({ createMessage: d => server.create(d, asUser), gmUserIds: () => ['gm1'], isGmUser: id => users[id]?.isGM === true,
    onCreated: fn => { const l = (m, o, h) => fn(m, h); listeners.push(l); return () => listeners.splice(listeners.indexOf(l), 1); } });
  const store = R.createRequestStatusStore();
  const out = await R.submitGmRequest({ queueKey: 'pendingSales', record: record() }, { enabled: () => true, adapter: playerAdapter('p1'), gmOnline: () => true, statusStore: store, ackTimeoutMs: 200 });
  assert.deepEqual([out.success, out.state, out.confirmed], [true, S.RECEIVED, true]);
  assert.equal(queue.pendingSales.length, 1); assert.equal(queue.pendingSales[0].playerId, 'p1');
  // a different player who does not own the actor cannot file for it
  const other = await R.submitGmRequest({ queueKey: 'pendingSales', record: record('req-2') }, { enabled: () => true, adapter: playerAdapter('p2'), gmOnline: () => true, statusStore: R.createRequestStatusStore(), ackTimeoutMs: 100 });
  assert.equal(queue.pendingSales.length, 1, 'p2 does not own a1: nothing queued'); assert.equal(other.state, S.FAILED);
  // a self-forged GM "accepted" reply by a player is not believed
  const fake = playerAdapter('p1'); let got = null; fake.onReply(r => { got = r; });
  await server.create({ flags: { 'foundryvtt-swse': { gmRequestReply: { requestId: 'req-1', state: 'accepted' } } } }, 'p1');
  assert.equal(got, null, 'a reply authored by a non-GM is ignored');
  ok('chat adapter: authenticated author delivers and is acknowledged; a non-owner is refused; a player-authored fake GM reply is ignored');
}
{ // a message whose stored author differs from the hook user yields no sender -> refused, nothing queued
  const { queue, deps } = gmDeps([CHAT_AUTHOR_MECHANISM]);
  const h = A.createChatRequestHandler({ ...deps, createMessage: async () => {} });
  const env = R.buildGmRequestEnvelope({ queueKey: 'pendingSales', record: record() });
  const r = await h({ id: 'x', author: users.p1, flags: { 'foundryvtt-swse': { gmRequest: env } }, timestamp: 5000 }, {}, 'p2');
  assert.equal(r.status, 'IDENTITY_UNVERIFIED'); assert.equal(queue.pendingSales.length, 0);
  ok('stored author != hook user => no sender => refused, nothing queued');
}
{ // user-flag transport
  const { queue, deps } = gmDeps(['user-flag-owner-write-v13']);
  const replies = []; const cleared = [];
  const h = A.createUserFlagRequestHandler({ ...deps, writeReply: async (u, id, r) => replies.push([u, id, r]), clearRequest: async (u, k) => cleared.push([u, k]) });
  const env = R.buildGmRequestEnvelope({ queueKey: 'pendingSales', record: record() });
  const res = await h(users.p1, { flags: { 'foundryvtt-swse': { gmRequests: { 'req-1': env } } } }, {}, 'p1');
  assert.equal(res[0].status, 'QUEUED'); assert.equal(queue.pendingSales[0].playerId, 'p1'); assert.equal(replies[0][0], 'p1'); assert.equal(cleared.length, 1);
  const spoof = await h(users.p1, { flags: { 'foundryvtt-swse': { gmRequests: { 'req-9': R.buildGmRequestEnvelope({ queueKey: 'pendingSales', record: record('req-9') }) } } } }, {}, 'gm1');
  assert.equal(spoof[0].status, 'IDENTITY_UNVERIFIED', 'a GM-made update of a player document is never a request');
  assert.equal(A.senderFromUserUpdate(users.gm1, 'gm1'), null, 'a GM editing their own flags is not a player request');
  const del = await h(users.p1, { flags: { 'foundryvtt-swse': { gmRequests: { '-=req-1': null } } } }, {}, 'p1');
  assert.deepEqual(del, [], 'a key deletion is ignored');
  ok('user-flag adapter: own-user write by the hook user delivers; a GM-made update, a GM self-edit and a key deletion are not requests');
}
{ // install refuses unless enabled and verified (the shared list is empty in production)
  const fakeHooks = { on: () => 7 };
  assert.deepEqual(A.installGmRequestTransport({ kind: 'chat', hooks: fakeHooks }), { installed: false, reason: 'route-disabled' });
  assert.equal(A.installGmRequestTransport({ kind: 'chat', hooks: fakeHooks, enabled: true, routeDeps: {} }).reason, 'identity-mechanism-unverified');
  assert.equal(A.installGmRequestTransport({ kind: 'flag', hooks: fakeHooks, enabled: true, routeDeps: {} }).reason, 'identity-mechanism-unverified');
  assert.equal(A.installGmRequestTransport({ kind: 'bogus', hooks: fakeHooks, enabled: true }).reason, 'unknown-transport');
  assert.equal(A.installGmRequestTransport({ kind: 'chat', hooks: fakeHooks, enabled: true, verifiedMechanisms: [CHAT_AUTHOR_MECHANISM], routeDeps: {} }).installed, true);
  ok('installer refuses when off, when the mechanism is unverified (production default) and for unknown transports');
}
console.log(`fc025-gm-request-adapters: ${n} checks ok`);
