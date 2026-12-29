import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
// FC-058: issueSecretNote stores the note under a system sender; the view model must still render it as a note card, not a divider line.
const { HolonetMessengerService: S } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-messenger-service.js');
const msg = (over = {}) => ({ id: 'M1', body: 'x', createdAt: new Date().toISOString(), sender: { type: 'system', systemLabel: 'GM Encrypted Note' }, metadata: {}, isUnreadBy: () => false, ...over });
const actor = { id: 'A1' };

const note = S._messageViewModel(msg({ metadata: { secretNote: { title: 'T', body: 'secret' } } }), actor, 'actor:A1');
assert.equal(note.hasSecretNote, true);
assert.equal(note.isSystem, false, 'a secret note is not a divider');
assert.equal(note.isOwn, false);

const divider = S._messageViewModel(msg({ metadata: { systemEvent: 'job-payout' } }), actor, 'actor:A1');
assert.equal(divider.isSystem, true, 'ordinary system events remain dividers');
const plain = S._messageViewModel(msg(), actor, 'actor:A1');
assert.equal(plain.isSystem, true);
console.log('holonet-secret-note-not-divider OK');
