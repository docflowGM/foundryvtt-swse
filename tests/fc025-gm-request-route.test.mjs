import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
registerFoundryPathLoader();
// FC-025 player->GM request route: OFF by default, transport-independent. Offline: fake adapter and fake queue; not Foundry-tested (LIVE_PENDING).
const R = await import('/systems/foundryvtt-swse/scripts/engine/store/requests/gm-request-route.js');
const { REQUEST_STATE: S, ROUTE_STATUS: T } = R;
const VERIFIED = ['test-verified-mechanism'];
const sender = { userId: 'p1', mechanism: 'test-verified-mechanism' };
const actor = { id: 'a1', name: 'Hero', testUserPermission: (u, lvl) => u.id === 'p1' && lvl === 'OWNER' };
const users = { p1: { id: 'p1', name: 'Player One' }, p2: { id: 'p2', name: 'Player Two' }, gm1: { id: 'gm1', name: 'GM', isGM: true } };
const mkRecord = (over = {}) => ({ id: 'req-1', type: 'sale', status: 'Pending', actorId: 'a1', item: 'Blaster', playerId: 'gm1', requestedBy: 'gm1', ...over });
function mkDeps(over = {}) {
  const queue = { pendingSales: [], pendingCustomPurchases: [] }; const ledger = new Set();
  return { queue, ledgerSet: ledger, deps: { routeEnabled: () => true, verifiedMechanisms: VERIFIED, isGm: () => true, getUser: id => users[id] ?? null, getActor: id => (id === 'a1' ? actor : null), now: () => 1_000_000, receivedAt: 1_000_000,
    ledger: { has: id => ledger.has(id), add: async id => { ledger.add(id); } }, queue: { read: k => queue[k], append: async (k, rec) => { queue[k].push(rec); } }, ...over } };
}
const env = (record = mkRecord(), queueKey = 'pendingSales', actorId = 'a1') => R.buildGmRequestEnvelope({ queueKey, record, actorId });
let n = 0; const ok = m => console.log(`  [${++n}] ${m} OK`);

{ // delivery: sender stamped from the transport, client identity overwritten, GM replies received
  const { queue, deps } = mkDeps();
  const r = await R.handleGmRequest(env(), sender, deps);
  assert.deepEqual([r.status, r.state], [T.QUEUED, S.RECEIVED]);
  assert.equal(queue.pendingSales.length, 1);
  const q = queue.pendingSales[0];
  assert.deepEqual([q.playerId, q.requestedBy, q.ownerPlayerId, q.playerName], ['p1', 'p1', 'p1', 'Player One'], 'a forged playerId/requestedBy (the GM id) is replaced by the authenticated sender');
  assert.equal(q.status, 'Pending'); assert.equal(q.deliveredBy.mechanism, 'test-verified-mechanism');
  ok('authenticated delivery appends a pending request stamped with the transport-verified sender, not the payload identity');
}
{ // fail closed: disabled, unverified mechanism (default list is EMPTY), not GM
  for (const [label, d, sd, want] of [
    ['route off', { routeEnabled: () => false }, sender, T.ROUTE_DISABLED],
    ['default mechanism list is empty', { verifiedMechanisms: undefined }, sender, T.IDENTITY_UNVERIFIED],
    ['unverified mechanism', {}, { userId: 'p1', mechanism: 'something-else' }, T.IDENTITY_UNVERIFIED],
    ['no sender (author != hook user)', {}, null, T.IDENTITY_UNVERIFIED],
    ['not a GM client', { isGm: () => false }, sender, T.NOT_GM],
    ['unknown sender', {}, { userId: 'ghost', mechanism: 'test-verified-mechanism' }, T.SENDER_UNKNOWN],
  ]) { const { queue, deps } = mkDeps(d); const r = await R.handleGmRequest(env(), sd, deps); assert.equal(r.status, want, label); assert.equal(queue.pendingSales.length, 0, `${label}: nothing queued`); assert.equal(r.state, S.FAILED); }
  ok('route off, empty verified list, unverified or missing sender, non-GM client and unknown user all refuse and queue nothing');
}
{ // spoofing and tampering
  const { queue, deps } = mkDeps();
  assert.equal((await R.handleGmRequest(env(), { userId: 'p2', mechanism: 'test-verified-mechanism' }, deps)).status, T.SENDER_NOT_PERMITTED, 'a player who does not own the actor cannot file for it');
  assert.equal((await R.handleGmRequest({ ...env(), actorId: 'zzz' }, sender, deps)).status, T.ACTOR_NOT_FOUND);
  const tampered = env(); tampered.record = { ...tampered.record, item: 'Death Star' };
  assert.equal((await R.handleGmRequest(tampered, sender, deps)).status, T.DIGEST_MISMATCH);
  assert.equal((await R.handleGmRequest({ ...env(), playerId: 'gm1' }, sender, deps)).status, T.INVALID_ENVELOPE, 'identity is never accepted at envelope level');
  const bad = { ...env(), queueKey: 'worldSecrets' };
  assert.equal((await R.handleGmRequest(bad, sender, deps)).status, T.KIND_NOT_ALLOWED);
  assert.equal((await R.handleGmRequest(env(mkRecord({ status: 'Approved' })), sender, deps)).status, T.INVALID_RECORD, 'a client cannot submit a decided request');
  assert.equal((await R.handleGmRequest(env(mkRecord({ actorId: 'a9' }), 'pendingSales', 'a1'), sender, deps)).status, T.INVALID_RECORD, 'record about another actor');
  assert.equal(queue.pendingSales.length, 0);
  ok('non-owner, unknown actor, tampered record, identity in envelope, disallowed queue, decided record and mismatched actor are all refused with nothing queued');
}
{ // duplicate and replay
  const { queue, deps } = mkDeps();
  const e = env();
  assert.equal((await R.handleGmRequest(e, sender, deps)).status, T.QUEUED);
  const again = await R.handleGmRequest(e, sender, deps);
  assert.deepEqual([again.status, again.state], [T.DUPLICATE, S.RECEIVED]);
  assert.equal(queue.pendingSales.length, 1, 'a replayed or double-sent request is queued once');
  const second = mkDeps(); second.queue.pendingSales.push({ id: 'req-1' });    // another GM already queued it (ledger on this client is empty)
  assert.equal((await R.handleGmRequest(e, sender, second.deps)).status, T.DUPLICATE);
  assert.equal(second.queue.pendingSales.length, 1);
  ok('duplicate delivery (same client, or already present in the queue) queues exactly once');
}
{ // expiry uses the server-stamped receive time passed by the transport, never a payload time
  const { queue, deps } = mkDeps({ now: () => 1_000_000 + 13 * 60 * 60 * 1000 });
  const r = await R.handleGmRequest(env(), sender, deps);
  assert.deepEqual([r.status, r.state], [T.EXPIRED, S.EXPIRED]); assert.equal(queue.pendingSales.length, 0);
  ok('a request received after its time-to-live is EXPIRED and queued nowhere');
}
{ // queue write failure is reported, not hidden
  const { deps } = mkDeps(); deps.queue.append = async () => { throw new Error('disk'); };
  const r = await R.handleGmRequest(env(), sender, deps);
  assert.deepEqual([r.status, r.state], [T.QUEUE_WRITE_FAILED, S.FAILED]);
  ok('a GM-side queue write failure is a FAILED result, never a received one');
}
{ // player side
  const store = R.createRequestStatusStore();
  const base = { statusStore: store, ackTimeoutMs: 20 };
  const rec = mkRecord({ playerId: undefined, requestedBy: undefined });
  let r = await R.submitGmRequest({ queueKey: 'pendingSales', record: rec }, { ...base, enabled: () => false, adapter: {}, gmOnline: () => true });
  assert.deepEqual([r.success, r.state, r.code], [false, S.FAILED, 'ROUTE_UNAVAILABLE']); assert.match(r.message, /nothing was sent/); assert.match(r.message, /ask your GM/i);
  let sent = 0; const adapter = (over = {}) => ({ send: async () => { sent += 1; }, onReply: fn => { adapter.fn = fn; return () => {}; }, ...over });
  r = await R.submitGmRequest({ queueKey: 'pendingSales', record: rec }, { ...base, enabled: () => true, adapter: adapter(), gmOnline: () => false });
  assert.deepEqual([r.state, r.code, sent], [S.FAILED, 'NO_GM_ONLINE', 0]); assert.match(r.message, /No GM is connected/);
  r = await R.submitGmRequest({ queueKey: 'pendingSales', record: { ...rec, id: 'r2' } }, { ...base, enabled: () => true, adapter: adapter({ send: async () => { throw new Error('boom'); } }), gmOnline: () => true });
  assert.deepEqual([r.state, r.code], [S.FAILED, 'SEND_FAILED']);
  r = await R.submitGmRequest({ queueKey: 'pendingSales', record: { ...rec, id: 'r3' } }, { ...base, enabled: () => true, adapter: adapter(), gmOnline: () => true });
  assert.deepEqual([r.success, r.state, r.confirmed, r.code], [false, S.SUBMITTED, false, 'NO_CONFIRMATION']); assert.match(r.message, /no GM confirmed/);
  assert.notEqual(store.get('r3').state, S.RECEIVED, 'an unconfirmed send is never reported as received');
  const a = adapter(); const p = R.submitGmRequest({ queueKey: 'pendingSales', record: { ...rec, id: 'r4' } }, { ...base, ackTimeoutMs: 500, enabled: () => true, adapter: a, gmOnline: () => true });
  await new Promise(res => setTimeout(res, 10)); adapter.fn(R.buildGmRequestReply({ requestId: 'r4', state: S.RECEIVED, message: 'got it' }));
  r = await p; assert.deepEqual([r.success, r.state, r.confirmed], [true, S.RECEIVED, true]);
  adapter.fn(R.buildGmRequestReply({ requestId: 'r4', state: S.REJECTED, message: 'no' }));
  assert.equal(store.get('r4').state, S.REJECTED);
  adapter.fn(R.buildGmRequestReply({ requestId: 'r4', state: S.ACCEPTED, message: 'late' }));
  assert.equal(store.get('r4').state, S.REJECTED, 'a terminal state is never overwritten');
  ok('player side: route off, no GM online and send failure are FAILED and say nothing was sent; no ack is SUBMITTED-unconfirmed; ack is RECEIVED; terminal states stick');
}
{ // production invariants
  assert.deepEqual(Object.keys(R.ALLOWED_QUEUES).sort(), ['pendingCustomPurchases', 'pendingSales']);
  const { VERIFIED_GM_REQUEST_MECHANISMS } = await import('/systems/foundryvtt-swse/scripts/engine/store/requests/gm-request-route.js');
  const { VERIFIED_IDENTITY_MECHANISMS } = await import('/systems/foundryvtt-swse/scripts/engine/equipment/equipment-player-request-route.js');
  assert.deepEqual([...VERIFIED_GM_REQUEST_MECHANISMS], [], 'no identity mechanism is verified until the live probe passes; the route therefore refuses everything');
  assert.deepEqual([...VERIFIED_IDENTITY_MECHANISMS], [...VERIFIED_GM_REQUEST_MECHANISMS], 'the equipment route and this route share one evidence state and must be updated together');
  ok('only the two approval queues are addressable; the shared verified-mechanism list is still empty, so the route cannot deliver in production');
}
console.log(`fc025-gm-request-route: ${n} checks ok`);
