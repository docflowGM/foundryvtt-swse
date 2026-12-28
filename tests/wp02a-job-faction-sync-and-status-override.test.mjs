import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {}, call: () => {} };

foundry.utils.randomID ??= (n = 16) => Math.random().toString(36).slice(2, 2 + n).padEnd(n, '0');
// WP-02A (FC-062, FC-140), split from the held FC-063 settlement work. Doc's rules: one authorized payment per reward entitlement (credits, XP),
// Paid only after a recorded settlement, no partial or repeated distribution of the same entitlement.
const { HolonetMessengerService: S } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-messenger-service.js');
const { HolonetStorage } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-storage.js');
const { HolonetSocketService } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-socket-service.js');
const { FactionRegistryService } = await import('/systems/foundryvtt-swse/scripts/allies/faction-registry-service.js');

const warnings = [];
globalThis.ui = { notifications: { warn: (m) => warnings.push(m), info() {}, error() {} } };

// ---- FC-062: the sync function exists and is notification-only.
assert.equal(typeof S._emitJobFactionSync, 'function', 'FC-062: _emitJobFactionSync is defined');
const emitted = [];
HolonetSocketService.emitSync = (d) => emitted.push(d);
await S._emitJobFactionSync({ thread: { id: 'T' }, factionName: 'Hutts', status: 'complete', delta: 2, results: [{ factionId: 'F1', actorId: 'A1' }], requesterId: 'u' });
assert.equal(emitted[0].type, 'state-updated');
assert.deepEqual(emitted[0].affectedActorIds, ['A1']);
// Every call site resolves to a defined function.
for (const m of [...(await (await import('node:fs')).promises.readFile('scripts/holonet/subsystems/holonet-messenger-service.js', 'utf8')).matchAll(/this\.(_emitJob\w+)\(/g)]) {
  assert.equal(typeof S[m[1]], 'function', `${m[1]} is defined`);
}
console.log('  [1] FC-062 sync defined OK');

// ---- shared stubs
S._isRequesterGm = () => true;
S._publishReceiptMessage = async () => {}; S._publishSystemMessage = async () => {};
S._executeAtomicJobRewardSettlement = async ({ operation }) => { try { return await operation(); } catch (e) { return { success: false, error: e.message }; } };
S._ensureGmObservers = () => {};
const stored = new Map();
HolonetStorage.getThread = async (id) => structuredClone(stored.get(id) ?? null); // every read is a fresh GM client
HolonetStorage.saveThread = async (t) => { stored.set(t.id, structuredClone(t)); };
const A1 = { id: 'A1', name: 'Pilot' };
globalThis.game = globalThis.game ?? {};
game.actors = { get: (id) => (id === 'A1' ? A1 : null) };
game.user = { id: 'gm', isGM: true };
S._recipientFromStableId = () => ({ actorId: 'A1' });
const mkThread = (id, job = {}) => ({ id, participants: [{ id: 'actor:A1', actorId: 'A1' }], metadata: { job: { status: 'complete', rewardCredits: 2500, rewardXp: 500, ...job } } });
const act = (threadId, action, extra = {}) => S._gmThreadAction({ actorId: null, threadId, action, requesterId: 'gm', payoutMode: 'single', recipientId: 'actor:A1', ...extra });

// ---- FC-140: the GM-side function receives the override flag.
const src = (await (await import('node:fs')).promises.readFile('scripts/holonet/subsystems/holonet-messenger-service.js', 'utf8'));
assert.match(src, /primaryActorId = '', requesterId = null, senderRecipientId = null, requestId = null, allowStatusOverride = false \} = \{\}\)/);
stored.set('J8', mkThread('J8', { status: 'posted' }));
await act('J8', 'set-job-status', { status: 'accepted' });
assert.equal(stored.get('J8').metadata.job.status, 'accepted', 'FC-140: GM can set a job status by hand');
await act('J8', 'override-job-status', { status: 'draft' });
assert.equal(stored.get('J8').metadata.job.status, 'draft', 'FC-140: GM override works');
console.log('  [7] FC-140 status override OK');
console.log('wp02a-job-faction-sync-and-status-override: ok');
