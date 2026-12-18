import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals({game: {
  packs: new Map(),
  user: {isGM: true, id: 'gm'},
  settings: {settings: {has: () => true}, get: () => 0, set: async () => {}}
}});
const catalog = await import('/systems/foundryvtt-swse/scripts/engine/store/store-catalog.js');

// These are REQUIRED data sources; the vehicle loader is an independently reported optional domain.
test('missing canonical packs fail before any partial inventory is returned', async () => {
  const original = game.packs;
  try {
    game.packs = new Map();
    await assert.rejects(() => catalog.loadStoreCatalog({refresh: true}),
      err => err?.code === 'STORE_CATALOG_REQUIRED_PACKS_UNAVAILABLE'
        && catalog.STORE_ITEM_DOMAINS.every(domain => domain.packs.every(pack => err.missingPacks.includes(pack))));
    await assert.rejects(() => catalog.loadStoreCatalog(), /STORE_CATALOG_REQUIRED_PACKS_UNAVAILABLE/);
  } finally {
    game.packs = original;
  }
});

test('wrong compendium document type also fails closed', async () => {
  const original = game.packs;
  try {
    game.packs = {get: () => ({ documentName: 'Macro' })};
    await assert.rejects(() => catalog.loadStoreCatalog({refresh: true}), /STORE_CATALOG_REQUIRED_PACKS_UNAVAILABLE/);
  } finally {
    game.packs = original;
  }
});

test('refresh cannot let stale in-flight catalog replace newer loaded data', async () => {
  const source = fs.readFileSync(new URL('../scripts/engine/store/store-catalog.js', import.meta.url), 'utf8');
  assert.match(source, /const stagedVehicles = vehicles\.map\(entry => buildVehicleListing\(entry\)\)/);
  // Execute only the actual source's catalog-cache function in an isolated sandbox.
  // The rest of the catalog is deliberately stubbed so we can control promise completion order.
  const begin = source.indexOf('export async function loadStoreCatalog(');
  const end = source.indexOf('/* Hydration', begin);
  assert.ok(begin > 0 && end > begin, 'find real catalog loader boundaries');
  const loader = source.slice(begin, end).replace('export async function', 'async function');
  const pending = [];
  const sandbox = { buildCatalog: () => new Promise((resolve, reject) => pending.push({resolve, reject})) };
  vm.createContext(sandbox);
  vm.runInContext(`let _catalog = null, _catalogPromise = null, _catalogVersion = 0; ${loader}; globalThis.load = loadStoreCatalog;`, sandbox);

  const old = sandbox.load();
  const oldDuplicate = sandbox.load();
  assert.equal(pending.length, 1, 'concurrent reads share one load');
  const current = sandbox.load({refresh: true});
  assert.equal(pending.length, 2, 'retry starts a new load');
  const fresh = {items: ['new']};
  pending[1].resolve(fresh);
  assert.equal(await current, fresh);
  const oldErrors = Promise.all([
    assert.rejects(old, /STORE_CATALOG_LOAD_SUPERSEDED/),
    assert.rejects(oldDuplicate, /STORE_CATALOG_LOAD_SUPERSEDED/)
  ]);
  pending[0].resolve({items: ['old']});
  await oldErrors;
  assert.equal(await sandbox.load(), fresh, 'old result never replaces fresh cache');
  assert.equal(pending.length, 2, 'no third inventory build needed');
});
