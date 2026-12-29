// FC-049: checkout without an actor / unauthorized / lock contention are distinct outcomes. Executes the production checkout().
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
globalThis.foundry ??= {}; globalThis.foundry.utils ??= {};
globalThis.foundry.utils.deepClone ??= v => JSON.parse(JSON.stringify(v));
globalThis.foundry.utils.randomID ??= () => Math.random().toString(36).slice(2, 10);
globalThis.foundry.applications ??= {};
globalThis.foundry.applications.api ??= { ApplicationV2: class {}, HandlebarsApplicationMixin: B => class extends B {}, DialogV2: class {} };
const warnings = [];
globalThis.ui = { notifications: { warn: m => warnings.push(m), info() {}, error() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll() {}, on() {} };
globalThis.game = { ...(globalThis.game ?? {}), user: { isGM: true, id: 'gm' }, items: { get: () => null, contents: [] }, actors: { contents: [], get: () => null }, settings: { get: () => true } };
const { checkout } = await import('/systems/foundryvtt-swse/scripts/apps/store/store-checkout.js');

for (const store of [{ actor: null }, { actor: undefined }, {}, null]) {
  warnings.length = 0;
  const r = await checkout(store);
  assert.equal(r.reason, 'NO_ACTOR'); assert.equal(r.success, false);
  assert.doesNotMatch(warnings.join(), /in progress/i, 'missing actor is never reported as busy');
  assert.match(warnings.join(), /character/i);
}
warnings.length = 0;
const un = await checkout({ actor: { id: 'a1', name: 'Zed', isOwner: false } });
assert.equal(un.reason, 'UNAUTHORIZED'); assert.doesNotMatch(warnings.join(), /in progress/i);

// Lock contention still reports busy: a second concurrent checkout for the same actor.
warnings.length = 0;
const store = { actor: { id: 'a2', name: 'Bo', isOwner: true }, cart: { items: [], droids: [], vehicles: [] }, _persistCart: async () => {} };
const first = checkout(store);
const second = await checkout(store);
assert.equal(second.reason, 'PURCHASE_IN_PROGRESS');
assert.match(warnings.join(), /already in progress/);
await first.catch(() => {});
console.log('store-checkout-no-actor-fc049: ok');
