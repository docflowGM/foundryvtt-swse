// Holopad Store browse-only state (decision 6/9): actor-less catalog, checkout impossible, no purchaser inferred.
// Executes the production StoreSurfaceService, StoreSurfaceController guard and checkout().
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
globalThis.window = globalThis.window || {};
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
registerFoundryPathLoader();
globalThis.foundry ??= {}; globalThis.foundry.utils ??= {};
globalThis.foundry.utils.deepClone ??= v => JSON.parse(JSON.stringify(v));
globalThis.foundry.utils.mergeObject ??= (a, b) => ({ ...a, ...b });
globalThis.foundry.utils.randomID ??= () => Math.random().toString(36).slice(2, 10);
globalThis.foundry.applications ??= {};
globalThis.foundry.applications.api ??= { ApplicationV2: class {}, HandlebarsApplicationMixin: B => class extends B {}, DialogV2: class {} };
const warnings = [];
globalThis.ui = { notifications: { warn: m => warnings.push(m), info() {}, error: m => warnings.push(m) } };
globalThis.Hooks = globalThis.Hooks ?? { callAll() {}, on() {}, once() {} };
globalThis.game = { ...(globalThis.game ?? {}), user: { isGM: true, id: 'gm' }, items: { get: () => null, contents: [] }, actors: { contents: [], get: () => null }, packs: { get: () => null, contents: [] }, settings: { get: () => true } };

const C = await import('/systems/foundryvtt-swse/scripts/engine/store/store-catalog.js');
{
  const rows = pack => fs.readFileSync(new URL(`../packs/${pack.replace('foundryvtt-swse.', '')}.db`, import.meta.url), 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
  const packs = new Map();
  for (const spec of C.STORE_ITEM_DOMAINS) for (const pack of spec.packs) {
    packs.set(pack, { documentName: spec.documentName, getIndex: async () => new Map(rows(pack).map(r => [r._id, { _id: r._id, name: r.name, img: r.img, type: r.type,
      system: Object.fromEntries(C.INDEX_SYSTEM_KEYS[spec.domain].filter(k => k in (r.system ?? {})).map(k => [k, r.system[k]])) }])) });
  }
  game.packs = packs;
  globalThis.fetch = async url => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(new URL(`../${String(url).replace('systems/foundryvtt-swse/', '')}`, import.meta.url), 'utf8')) });
}
const { StoreSurfaceService } = await import('/systems/foundryvtt-swse/scripts/ui/shell/StoreSurfaceService.js');
const { StoreSurfaceController } = await import('/systems/foundryvtt-swse/scripts/ui/shell/StoreSurfaceController.js');
const { checkout } = await import('/systems/foundryvtt-swse/scripts/apps/store/store-checkout.js');

// 1. Without the explicit browse flag an actor-less request is still the existing refusal.
const refused = await StoreSurfaceService.buildViewModel(null);
assert.equal(refused.error, 'No actor selected');

// 2. Browse flag: the view model is flagged browse-only, has no purchaser and checkout is blocked, whatever the cart state.
const vm = await StoreSurfaceService.buildViewModel(null, { browseOnly: true });
assert.equal(vm.browseOnly, true);
assert.equal(vm.actorName ?? null, null, 'no purchaser inferred');
assert.equal(vm.error, undefined, JSON.stringify(vm.error));
assert.equal(vm.storeContext.canCheckout, false);
assert.equal(vm.storeContext.checkoutBlocked, true);
assert.match(vm.storeContext.checkoutBlockedReason, /purchas/i);
assert.equal(vm.storeContext.credits, 0, 'no credits (and never Party Fund) shown without a purchaser');

// 3. Controller: add/checkout from the browse state are refused and never reach checkout().
const ctl = new StoreSurfaceController({ actor: null }, null);
warnings.length = 0;
await ctl._addToCart({ id: 'x', itemType: 'item' });
assert.match(warnings.join(), /purchas/i);
assert.equal(ctl.isBrowseOnly(), true);

// 4. Production checkout stays refused with no actor.
const r = await checkout({ actor: null });
assert.equal(r.reason, 'NO_ACTOR'); assert.equal(r.success, false);

// 5. Template exposes the explicit control; controller wires it to the launcher (no inferred purchaser).
const tpl = fs.readFileSync('templates/shell/partials/surface-store.hbs', 'utf8');
assert.match(tpl, /data-action="choose-purchaser"/);
assert.match(fs.readFileSync('scripts/ui/shell/StoreSurfaceController.js', 'utf8'), /choose-purchaser[\s\S]*openStoreForActor\(null/);
console.log('store-browse-only-no-purchaser: ok');
