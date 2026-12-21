import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// P0 Store: the live Foundry compendium index is a Collection (Map keyed by document id) whose entries are NOT guaranteed to repeat `_id`.
// The offline S1 tests fed source-record shapes; these use Foundry-shaped indexes. Real pack.getIndex() behaviour stays RUNTIME_UNVERIFIED.
registerFoundryPathLoader();
installFoundryShimGlobals({ game: { user: { isGM: true, id: 'gm' }, items: { contents: [] }, actors: { contents: [], get: () => null }, users: [],
  settings: { settings: { has: () => true }, get: () => 0, set: async () => {} } } });
globalThis.foundry = globalThis.foundry ?? {};
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationMixin: (Base) => class extends Base {} };
globalThis.foundry.applications.handlebars = globalThis.foundry.applications.handlebars ?? { renderTemplate: async () => '' };
globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.randomID = globalThis.foundry.utils.randomID ?? (() => `id-${Math.random().toString(36).slice(2)}`);
globalThis.window = globalThis.window ?? globalThis;
{ const mem = new Map(); globalThis.localStorage = globalThis.localStorage ?? { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) }; }
globalThis.document = globalThis.document ?? { createElement: () => ({ style: {}, classList: { add() {}, remove() {} }, addEventListener() {} }), addEventListener() {}, querySelector: () => null, body: {} };
globalThis.ui = globalThis.ui ?? { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll() {}, on() {}, once() {} };
const C = await import('/systems/foundryvtt-swse/scripts/engine/store/store-catalog.js');
const { buildStoreNavigationModel } = await import('/systems/foundryvtt-swse/scripts/apps/store/store-shared.js');

const PACK = 'foundryvtt-swse.weapons-simple';
const rows = pack => fs.readFileSync(new URL(`../packs/${pack}.db`, import.meta.url), 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
const asIndexEntry = (r, spec, withId) => ({ ...(withId ? { _id: r._id } : {}), name: r.name, img: r.img, type: r.type,
  system: Object.fromEntries(C.INDEX_SYSTEM_KEYS[spec].filter(k => k in (r.system ?? {})).map(k => [k, r.system[k]])) });

test('Collection index: identity comes from the Collection key when the entry omits _id', () => {
  const src = rows('weapons-simple');
  const index = new Map(src.map(r => [r._id, asIndexEntry(r, 'weapon', false)]));
  const out = C.indexEntriesWithIdentity(index, PACK);
  assert.equal(out.length, src.length);
  const listings = out.map(({ entry, rawId }) => C.buildIndexedListing(entry, { domain: 'weapon', pack: PACK, rawId }));
  assert.equal(new Set(listings.map(l => l.id)).size, src.length);
  for (const [i, l] of listings.entries()) {
    assert.equal(l.rawId, src[i]._id);
    assert.equal(l.sourceUuid, `Compendium.${PACK}.${src[i]._id}`);
  }
});

test('entries carrying _id (or id) still work, as an array or a Collection', () => {
  const src = rows('weapons-simple').slice(0, 5);
  assert.equal(C.indexEntriesWithIdentity(src.map(r => asIndexEntry(r, 'weapon', true)), PACK).length, 5);
  assert.deepEqual(C.indexEntriesWithIdentity(new Map(src.map(r => [r._id, asIndexEntry(r, 'weapon', true)])), PACK).map(x => x.rawId), src.map(r => r._id));
  assert.equal(C.indexEntriesWithIdentity([{ id: 'abc123', name: 'X' }], PACK)[0].rawId, 'abc123');
});

test('missing / malformed identities fail loudly with the original cause (no name fallback)', () => {
  assert.throws(() => C.indexEntriesWithIdentity([{ name: 'Blaster', type: 'weapon' }], PACK), /STORE_CATALOG_INDEX_ENTRY_WITHOUT_ID: foundryvtt-swse\.weapons-simple \(entry "Blaster"/);
  assert.throws(() => C.indexEntriesWithIdentity(new Map([['0', { name: 'Positional' }]]), PACK), /WITHOUT_ID/, 'a positional key is not an identity');
  assert.throws(() => C.indexEntriesWithIdentity(new Map([['has space', { name: 'Bad Key' }]]), PACK), /WITHOUT_ID/);
  assert.throws(() => C.indexEntriesWithIdentity([null], PACK), /ENTRY_MALFORMED/);
  assert.throws(() => C.indexEntriesWithIdentity(new Map([['weapon-axe', { _id: 'weapon-hammer', name: 'A' }]]), PACK), /IDENTITY_CONFLICT/);
  assert.throws(() => C.indexEntriesWithIdentity(new Map([['weapon-axe', { name: 'A', uuid: `Compendium.${PACK}.other` }]]), PACK), /IDENTITY_CONFLICT/);
  assert.equal(C.indexEntriesWithIdentity(new Map([['weapon-axe', { name: 'A', uuid: `Compendium.${PACK}.weapon-axe` }]]), PACK)[0].rawId, 'weapon-axe');
});

test('every canonical weapon/armor/equipment/droid pack builds listings from a Foundry-shaped Collection index', () => {
  let total = 0;
  for (const spec of C.STORE_ITEM_DOMAINS) for (const pack of spec.packs) {
    const src = rows(pack.replace('foundryvtt-swse.', ''));
    const index = new Map(src.map(r => [r._id, asIndexEntry(r, spec.domain, false)]));
    const built = C.indexEntriesWithIdentity(index, pack).map(({ entry, rawId }) => C.buildIndexedListing(entry, { domain: spec.domain, pack, rawId }));
    assert.equal(built.length, src.length, pack);
    for (const l of built) { assert.equal(l.id, `${pack}.${l.rawId}`); assert.equal(l.sourceUuid, `Compendium.${pack}.${l.rawId}`); }
    total += built.length;
  }
  assert.equal(total, 609);
});

test('buildStoreNavigationModel(null) reports the real cause, never an empty catalog', () => {
  assert.throws(() => buildStoreNavigationModel(null, {}), /STORE_INVENTORY_UNAVAILABLE/);
  assert.throws(() => buildStoreNavigationModel(undefined, {}), /STORE_INVENTORY_UNAVAILABLE/);
});

test('failed initialization is not cached as ready, preserves its cause, and a retry can succeed', async () => {
  const { SWSEStore } = await import('/systems/foundryvtt-swse/scripts/apps/store/store-main.js');
  const { StoreEngine } = await import('/systems/foundryvtt-swse/scripts/engine/store/store-engine.js');
  const { StoreSurfaceService } = await import('/systems/foundryvtt-swse/scripts/ui/shell/StoreSurfaceService.js');
  const original = StoreEngine.getInventory;
  const actor = { id: 'a1', name: 'Buyer', system: { credits: 100 }, flags: {}, getFlag: () => null };
  try {
    StoreEngine.getInventory = async () => ({ success: false, inventory: null, error: 'STORE_CATALOG_INDEX_ENTRY_WITHOUT_ID: foundryvtt-swse.weapons-simple' });
    const store = new SWSEStore(actor, {});
    await assert.rejects(() => store._initialize(), /STORE_INVENTORY_UNAVAILABLE: STORE_CATALOG_INDEX_ENTRY_WITHOUT_ID/);
    assert.equal(store._loaded, false, 'a failed load is never marked initialized');
    assert.equal(store.storeInventory, null);

    assert.equal(await StoreSurfaceService.getOrCreateInstance(actor), null);
    assert.match(StoreSurfaceService.getInitFailure('a1').cause, /WITHOUT_ID/);
    const vm = await StoreSurfaceService.buildViewModel(actor, {});
    assert.equal(vm.errorCanRetry, true);
    assert.ok(!/byCategory/.test(JSON.stringify(vm)), 'no cascading null-reference error');
    assert.equal(vm.storeContext, undefined, 'no catalog / prices are presented on failure');

    // retry after the cause is fixed
    StoreEngine.getInventory = async () => ({ success: true, inventory: { allItems: [], byCategory: new Map() }, error: null });
    const ok = await StoreSurfaceService.getOrCreateInstance(actor);
    assert.ok(ok?._loaded);
    assert.equal(StoreSurfaceService.getInitFailure('a1'), null);
  } finally {
    StoreEngine.getInventory = original;
    StoreSurfaceService.invalidate('a1');
  }
});

test('StoreSurfaceService shares an actor initialization across concurrent browse renders', async () => {
  const { StoreSurfaceService } = await import('/systems/foundryvtt-swse/scripts/ui/shell/StoreSurfaceService.js');
  const { StoreEngine } = await import('/systems/foundryvtt-swse/scripts/engine/store/store-engine.js');
  const original = StoreEngine.getInventory;
  const actor = { id: 'store-parallel-' + Math.random().toString(36).slice(2), name: 'Buyer', system: { credits: 100 }, flags: {}, getFlag: () => null };
  let count = 0;
  let finishLoad;
  try {
    StoreEngine.getInventory = () => { count++; return new Promise(resolve => { finishLoad = resolve; }); };
    const first = StoreSurfaceService.getOrCreateInstance(actor);
    const second = StoreSurfaceService.getOrCreateInstance(actor);
    // Wait for the (single) inventory request on a real deadline. Before StoreEngine.getInventory runs, the service awaits a
    // dynamic import of store-main.js; with Node's module-loader hooks that resolution happens off the main thread, so a fixed
    // number of setImmediate turns is not a bound on it (under CI load the old 100-turn budget expired first: count was 0).
    const deadline = Date.now() + 10000;
    while (!finishLoad && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5));
    assert.ok(finishLoad, 'the inventory load was requested');
    assert.equal(count, 1, 'only one StoreEngine initialization for the same actor');
    finishLoad({ success: true, inventory: { allItems: [], byCategory: new Map() } });
    const [a, b] = await Promise.all([first, second]);
    assert.ok(a, 'inventory initialized');
    assert.strictEqual(a, b, 'both callers receive the same Store instance');
    assert.equal(count, 1, 'still exactly one initialization after both callers settle');
  } finally {
    StoreEngine.getInventory = original;
    StoreSurfaceService.invalidate(actor.id);
  }
});

test('an invalidated in-flight Store instance cannot overwrite the retry cache', async () => {
  const { StoreSurfaceService } = await import('/systems/foundryvtt-swse/scripts/ui/shell/StoreSurfaceService.js');
  const { StoreEngine } = await import('/systems/foundryvtt-swse/scripts/engine/store/store-engine.js');
  const original = StoreEngine.getInventory;
  const actor = { id: 'store-retry-' + Math.random().toString(36).slice(2), name: 'Buyer', system: { credits: 100 }, flags: {}, getFlag: () => null };
  const loads = [];
  try {
    StoreEngine.getInventory = () => new Promise(resolve => loads.push(resolve));
    const stale = StoreSurfaceService.getOrCreateInstance(actor);
    // Store startup crosses an asynchronous module-import boundary. Wait for
    // its actual load request, not an arbitrary count of event-loop turns.
    const until = Date.now() + 5000;
    while (loads.length < 1 && Date.now() < until) await new Promise(resolve => setTimeout(resolve, 10));
    assert.equal(loads.length, 1, 'first load started');
    StoreSurfaceService.invalidate(actor.id);
    const fresh = StoreSurfaceService.getOrCreateInstance(actor);
    const retryUntil = Date.now() + 5000;
    while (loads.length < 2 && Date.now() < retryUntil) await new Promise(resolve => setTimeout(resolve, 10));
    assert.equal(loads.length, 2, 'replacement load started');
    loads[1]({ success: true, inventory: { allItems: [], byCategory: new Map() } });
    const newStore = await fresh;
    assert.ok(newStore);
    loads[0]({ success: false, inventory: null, error: 'outdated failure' });
    assert.equal(await stale, null);
    assert.strictEqual(await StoreSurfaceService.getOrCreateInstance(actor), newStore);
    assert.equal(StoreSurfaceService.getInitFailure(actor.id), null, 'obsolete failure cannot poison new instance');
  } finally {
    StoreEngine.getInventory = original;
    StoreSurfaceService.invalidate(actor.id);
  }
});

test('legacy standalone Store has a safe retryable error state when the same inventory load fails', async () => {
  const { SWSEStore } = await import('/systems/foundryvtt-swse/scripts/apps/store/store-main.js');
  const { StoreEngine } = await import('/systems/foundryvtt-swse/scripts/engine/store/store-engine.js');
  const original = StoreEngine.getInventory;
  const actor = { id: 'standalone-store-failure', name: 'Buyer', system: { credits: 100 }, flags: {}, getFlag: () => null };
  try {
    StoreEngine.getInventory = async () => ({ success: false, inventory: null, error: 'STORE_CATALOG_REQUIRED_PACKS_UNAVAILABLE' });
    const store = new SWSEStore(actor, {});
    const vm = await store._prepareContext({});
    assert.equal(vm.storeError, true);
    assert.match(vm.storeErrorMessage, /could not be loaded/);
    assert.equal(store._loaded, false);
    assert.equal(store.storeInventory, null);
    assert.match(vm.storeErrorDiagnostic ?? '', /REQUIRED_PACKS_UNAVAILABLE/);
  } finally {
    StoreEngine.getInventory = original;
  }
});

test('Store initialization failure after stock load does not cache a half-initialized instance', async () => {
  const { SWSEStore } = await import('/systems/foundryvtt-swse/scripts/apps/store/store-main.js');
  const actor = { id: 'store-late-initialization', name: 'Buyer', system: { credits: 100 }, flags: {}, getFlag: () => null };
  const store = new SWSEStore(actor, {});
  let inventories = 0;
  store._loadStoreInventory = async () => {
    inventories++;
    store.storeInventory = { allItems: [], byCategory: new Map() };
    store.itemsById.set('stale-item', {});
  };
  store._loadReviewsData = async () => { throw new Error('REVIEWS_UNAVAILABLE'); };
  store._generateSuggestionsForAllItems = async () => {};
  await assert.rejects(() => store._initialize(), /REVIEWS_UNAVAILABLE/);
  assert.equal(store._loaded, false, 'later errors cannot declare a ready store');
  assert.equal(store.storeInventory, null, 'partial inventory is removed on failure');
  assert.equal(store.itemsById.size, 0, 'incomplete catalog indexes are cleared');

  store._loadReviewsData = async () => {};
  await store._initialize();
  assert.equal(inventories, 2, 'retry reruns the actual inventory load');
  assert.equal(store._loaded, true);
  assert.ok(store.storeInventory, 'successful retry produces inventory');
});
