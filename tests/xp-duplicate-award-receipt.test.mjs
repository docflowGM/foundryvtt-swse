import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
foundry.utils.randomID ??= (n = 16) => Math.random().toString(36).slice(2, 2 + n).padEnd(n, '0');
foundry.applications = foundry.applications ?? {};
foundry.applications.api = foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll() {}, on() {}, call() {} };
const warnings = [];
globalThis.ui = { notifications: { warn: (m) => warnings.push(m), info() {}, error() {} } };

// A duplicate job XP award stopped by the actor's idempotency marker must be reported as "duplicate, not applied":
// applyXP says applied:false, and the job XP payout issues no award record, receipt or "awarded" message for it.
const { applyXP } = await import('/systems/foundryvtt-swse/scripts/engine/progression/xp-engine.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { HolonetMessengerService: S } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-messenger-service.js');
const { HolonetStorage } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-storage.js');

const writes = [];
const mkActor = (id) => ({ id, name: id, system: { xp: { total: 0 } }, flags: {} });
ActorEngine.updateActor = async (a, patch) => {
  writes.push({ id: a.id, patch });
  a.system.xp.total = patch['system.xp.total'];
  for (const [k, v] of Object.entries(patch)) {
    const m = k.match(/^flags\.foundryvtt-swse\.xpSettlements\.(.+)$/);
    if (m) { a.flags['foundryvtt-swse'] ??= { xpSettlements: {} }; a.flags['foundryvtt-swse'].xpSettlements[m[1]] = v; }
  }
  return true;
};

const a = mkActor('A1');
const first = await applyXP(a, 100, { idempotencyKey: 'k.1' });
assert.equal(first.applied, true, 'first award is applied');
const dup = await applyXP(a, 100, { idempotencyKey: 'k.1' });
assert.equal(dup.applied, false, 'duplicate is reported as not applied');
assert.equal(dup.duplicate, true);
assert.equal(writes.length, 1, 'duplicate writes nothing');
assert.equal(a.system.xp.total, 100, 'XP total unchanged by the duplicate');
assert.equal((await applyXP(mkActor('A9'), 50)).applied, true, 'ordinary awards without a key still report applied');

// Job payout: one recipient already carries the marker (e.g. a second GM client paid first), one does not.
const actors = { A1: mkActor('A1'), A2: mkActor('A2') };
game.actors = { get: (id) => actors[id] ?? null };
game.user = { id: 'gm', isGM: true };
S._isRequesterGm = () => true; S._ensureGmObservers = () => {};
S._executeAtomicJobRewardSettlement = async ({ operation }) => { try { return await operation(); } catch (e) { return { success: false, error: e.message }; } };
const receipts = []; const messages = []; const recorded = [];
S._publishReceiptMessage = async (t, r) => { receipts.push(r); };
S._publishSystemMessage = async (t, body) => { messages.push(body); };
S._recordJobRewardSettlement = async (t, e) => { recorded.push(e); };
let stored;
HolonetStorage.saveThread = async (t) => { stored = structuredClone(t); };
const mkThread = () => ({ id: 'T', participants: [{ id: 'actor:A1', actorId: 'A1' }, { id: 'actor:A2', actorId: 'A2' }], metadata: { job: { status: 'complete' } } });
const thread = mkThread();
const key = (id) => S._payoutIdempotencyKey(thread, 'entitlement:xp', `actor:${id}`);
actors.A1.flags['foundryvtt-swse'] = { xpSettlements: { [key('A1').replace(/[.\s]/g, '_')]: { at: 1, amount: 100 } } };

writes.length = 0;
assert.equal(await S._gmDistributeJobXp({ thread, amount: 100, payoutMode: 'eachFull', requesterId: 'gm', payoutOccurrenceId: 'entitlement:xp' }), true);
assert.equal(writes.length, 1, 'only the recipient without a marker is written');
assert.equal(writes[0].id, 'A2');
assert.deepEqual(recorded[0].recipientActorIds, ['A2'], 'award record lists only the applied recipient');
assert.match(receipts[0].lines.join(' '), /A2/); assert.doesNotMatch(receipts[0].lines.join(' '), /A1/, 'receipt does not list the duplicate recipient');
assert.match(messages[0], /1 recipient\(s\)/, 'message counts only applied recipients');

// Every recipient already marked: no receipt, no message, no award record, and the GM is told.
receipts.length = 0; messages.length = 0; recorded.length = 0; writes.length = 0;
// A stale thread copy (the other client's save has not reached this one) with every recipient already marked.
assert.equal(await S._gmDistributeJobXp({ thread: mkThread(), amount: 100, payoutMode: 'eachFull', requesterId: 'gm', payoutOccurrenceId: 'entitlement:xp' }), true);
assert.equal(writes.length, 0);
assert.equal(receipts.length + messages.length + recorded.length, 0, 'no false "XP awarded" receipt for a duplicate');
assert.ok(warnings.some((w) => /Duplicate XP award not applied/.test(w)), 'GM is told it was a duplicate');
console.log('xp-duplicate-award-receipt: ok');
