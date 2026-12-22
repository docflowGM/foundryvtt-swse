// Store catalog fault isolation (owner direction, shakedown 2026-12-21). One unverifiable index entry is quarantined and the rest of its
// pack loads; a pack that cannot provide reliable identities is reported unavailable at the source level (never shown healthy); purchase
// hydration still verifies identity. Live symptom: STORE_CATALOG_INDEX_ENTRY_WITHOUT_ID for "War Sword" (key n/a, `_id` present but
// unusable) aborted the whole Store. Foundry-shaped Collection indexes built from the shipped packs; real getIndex() stays runtime-unverified.
import assert from 'node:assert/strict';
import { nativeId } from '../tools/lib/compendium-document-id.mjs';
import fs from 'node:fs';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals({ game: { packs: new Map(), user: { isGM: true, id: 'gm' }, settings: { settings: { has: () => true }, get: () => 0, set: async () => {} } } });
const warnings = [];
globalThis.ui = { notifications: { warn: (m) => warnings.push(m), info() {}, error() {} } };
for (const l of ['log', 'info', 'debug']) console[l] = () => {};
const C = await import('/systems/foundryvtt-swse/scripts/engine/store/store-catalog.js');
const { buildCatalogHealthView, buildStoreDepartments } = await import('/systems/foundryvtt-swse/scripts/ui/shell/StoreSurfaceService.js');

const PACK = 'foundryvtt-swse.weapons-simple';
const rows = (pack) => fs.readFileSync(new URL(`../packs/${pack.replace('foundryvtt-swse.', '')}.db`, import.meta.url), 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
const entryOf = (r, domain) => ({ _id: r._id, name: r.name, img: r.img, type: r.type,
  system: Object.fromEntries(C.INDEX_SYSTEM_KEYS[domain].filter((k) => k in (r.system ?? {})).map((k) => [k, r.system[k]])) });
const collection = (pack, domain, mutate = (m) => m) => mutate(new Map(rows(pack).map((r) => [r._id, entryOf(r, domain)])));
const nullWarSword = (m) => { const k = nativeId('weapons-simple', 'weapon-war-sword'); const e = m.get(k); m.delete(k); m.set(null, { ...e, _id: null }); return m; };

const domainOf = (pack) => C.STORE_ITEM_DOMAINS.find((d) => d.packs.includes(pack));
const installPacks = (overrides = {}) => {
  const packs = new Map();
  for (const spec of C.STORE_ITEM_DOMAINS) for (const pack of spec.packs) {
    packs.set(pack, { documentName: spec.documentName, getIndex: async () => (overrides[pack] ? overrides[pack]() : collection(pack, spec.domain)) });
  }
  game.packs = packs;
};
globalThis.fetch = async (url) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(new URL(`../${String(url).replace('systems/foundryvtt-swse/', '')}`, import.meta.url), 'utf8')) });

test('one unverifiable entry is quarantined; the other 59 entries of the pack are accepted', () => {
  const p = C.partitionIndexEntries(collection(PACK, 'weapon', nullWarSword), PACK);
  assert.equal(p.total, 60); assert.equal(p.accepted.length, 59); assert.equal(p.quarantined.length, 1);
  assert.equal(p.quarantined[0].name, 'War Sword'); assert.equal(p.quarantined[0].code, 'STORE_CATALOG_INDEX_ENTRY_WITHOUT_ID');
  assert.equal(C.isSystemicIndexFailure(p), false);
  assert.ok(!p.accepted.some((a) => a.entry.name === 'War Sword'), 'never renamed or re-identified');
});

test('several malformed entries are each quarantined; duplicates of one identity are both excluded', () => {
  const m = collection(PACK, 'weapon');
  const [a, b] = [...m.keys()];
  m.set(a, { ...m.get(a), _id: 'weapon-mismatch' });             // identity conflict with its key
  m.set(b, { ...m.get(b), uuid: `Compendium.${PACK}.Item.other` }); // uuid disagrees with the id
  const dupes = [...m.entries()].slice(2, 4).map(([k, e]) => [k, e]);
  m.delete(dupes[1][0]); m.set('dupe-key', { ...dupes[1][1], _id: dupes[0][0] }); // conflict with key 'dupe-key'
  const p = C.partitionIndexEntries(m, PACK);
  assert.equal(p.quarantined.length, 3);
  assert.equal(p.accepted.length, 57);
  const arr = [{ _id: 'weapon-one', name: 'A' }, { _id: 'weapon-one', name: 'B' }, { _id: 'weapon-two', name: 'C' }];
  const d = C.partitionIndexEntries(arr, PACK);
  assert.deepEqual(d.accepted.map((x) => x.rawId), ['weapon-two']);
  assert.equal(d.quarantined.filter((q) => q.code === 'STORE_CATALOG_INDEX_DUPLICATE_IDENTITY').length, 2);
});

test('systemic failure: a collapsed index (every id unusable) or a mostly-unidentifiable pack is a source failure', () => {
  const collapsed = new Map([[null, { _id: null, name: 'War Sword', type: 'weapon', system: {} }]]); // all entries collapsed onto one null key
  assert.equal(C.isSystemicIndexFailure(C.partitionIndexEntries(collapsed, PACK)), true);
  const half = rows(PACK).map((r, i) => ({ ...entryOf(r, 'weapon'), _id: i % 2 ? null : r._id }));
  assert.equal(C.isSystemicIndexFailure(C.partitionIndexEntries(half, PACK)), true);
});

test('catalog: an isolated bad entry leaves the Store open with every other item; health and diagnostics are exposed', async () => {
  installPacks({ [PACK]: () => collection(PACK, 'weapon', nullWarSword) });
  warnings.length = 0;
  const cat = await C.loadStoreCatalog({ refresh: true });
  const src = cat.metadata.sources.find((s) => s.pack === PACK);
  assert.deepEqual({ status: src.status, available: src.available, excluded: src.excluded }, { status: 'partial', available: 59, excluded: 1 });
  assert.equal(cat.metadata.health, 'partial');
  assert.ok(cat.items.some((i) => i.name === 'Vibrosword') && !cat.items.some((i) => i.name === 'War Sword'));
  assert.ok(cat.items.filter((i) => i.sourcePack !== PACK).length > 400, 'other packs fully loaded');
  assert.equal(cat.metadata.quarantined[0].name, 'War Sword');
  assert.ok(warnings.some((w) => /1 item\(s\) excluded/.test(w)), 'GM is told');
  const gm = buildCatalogHealthView(cat.metadata, true), player = buildCatalogHealthView(cat.metadata, false);
  assert.match(player.summary, /1 item could not be verified/); assert.deepEqual(player.excluded, []);
  assert.equal(gm.excluded[0].name, 'War Sword');
});

test('catalog: a systemic pack is unavailable (none of it offered), the rest of the Store loads, and retry recovers', async () => {
  installPacks({ [PACK]: () => new Map([[null, { _id: null, name: 'War Sword', type: 'weapon', system: {} }]]) });
  const cat = await C.loadStoreCatalog({ refresh: true });
  const src = cat.metadata.sources.find((s) => s.pack === PACK);
  assert.equal(src.status, 'unavailable'); assert.match(src.reason, /STORE_CATALOG_SOURCE_IDENTITIES_UNRELIABLE/);
  assert.equal(cat.items.filter((i) => i.sourcePack === PACK).length, 0);
  assert.equal(cat.metadata.health, 'degraded');
  assert.ok(cat.items.length > 400);
  installPacks();
  const fixed = await C.loadStoreCatalog({ refresh: true });
  assert.equal(fixed.metadata.health, 'ok'); assert.equal(fixed.metadata.quarantined.length, 0);
  // This harness installs no vehicle packs, so the vehicle catalog's own failure is reported; with it loaded there is nothing to say.
  assert.match(buildCatalogHealthView(fixed.metadata, true).summary, /vehicle catalog could not be loaded/);
  assert.equal(buildCatalogHealthView({ ...fixed.metadata, vehicleCatalog: { complete: true, error: null } }, true), null);
  assert.equal(fixed.items.filter((i) => i.sourcePack === PACK).length, 60);
});

test('purchase identity stays strict: an unaffected record hydrates; a mismatched source record is refused', async () => {
  installPacks({ [PACK]: () => collection(PACK, 'weapon', nullWarSword) });
  const cat = await C.loadStoreCatalog({ refresh: true });
  const listing = cat.items.find((i) => i.name === 'Vibrosword');
  const record = rows(PACK).find((r) => r._id === listing.rawId);
  globalThis.fromUuid = async (uuid) => (uuid === listing.sourceUuid ? { id: record._id, type: record.type, name: record.name, toObject: () => structuredClone(record) } : null);
  await C.hydrateStoreListing({ ...listing });
  const other = cat.items.find((i) => i.name === 'Vibrorapier');
  globalThis.fromUuid = async () => ({ id: 'weapon-impostor', type: 'weapon', name: other.name, toObject: () => ({}) });
  await assert.rejects(() => C.hydrateStoreListing({ ...other }), /STORE_SOURCE_IDENTITY_MISMATCH/);
});

test('live symptom "18 excluded": every item pack collapsed to one unidentifiable entry, so 18 is a count of packs, not of items', async () => {
  const specs = C.STORE_ITEM_DOMAINS.filter((d) => d.domain !== 'droid').flatMap((d) => d.packs.map((pack) => [pack, d.domain]));
  // Foundry blanks an id that is not 16 alphanumeric characters; the index is keyed by id, so all of a pack's entries share one null key.
  const blanked = (pack, domain) => { const m = new Map(); for (const [k, e] of collection(pack, domain)) { const id = /^[A-Za-z0-9]{16}$/.test(k) ? k : null; m.set(id, { ...e, _id: id }); } return m; };
  installPacks(Object.fromEntries(specs.map(([pack, domain]) => [pack, () => blanked(pack, domain)])));
  const cat = await C.loadStoreCatalog({ refresh: true });
  const sources = cat.metadata.sources.filter((s) => s.domain !== 'droid');
  const lost = specs.filter(([pack]) => rows(pack).some((r) => !/^[A-Za-z0-9]{16}$/.test(r._id)));
  assert.equal(specs.length, 18);
  assert.equal(cat.metadata.quarantined.length, lost.length, 'one collapsed entry per pack with invalid ids; none once every source id is valid');
  if (lost.length === 18) assert.ok(sources.every((s) => s.status === 'unavailable' && s.available === 0));
  else assert.equal(lost.length, 0, 'the packs are migrated together');
  installPacks();
});

test('a failed vehicle catalog keeps a disabled Vehicles department in view, offers nothing, and tells the GM why', () => {
  const top = [{ key: 'weapons', label: 'Weapons', count: 3, children: [] }, { key: 'droids', label: 'Droids', count: 2, children: [] }];
  const failed = { sources: [], quarantined: [], health: 'ok', vehicleCatalog: { complete: false, error: 'UNIVERSAL_VEHICLE_INDEX_MISSING_SOURCE_KEY' } };
  const shown = buildStoreDepartments(top, failed);
  assert.deepEqual(shown.map((d) => d.key), ['weapons', 'vehicles', 'droids']);
  assert.equal(shown[1].unavailable, true); assert.equal(shown[1].count, 0);
  const gm = buildCatalogHealthView(failed, true), player = buildCatalogHealthView(failed, false);
  assert.match(gm.vehicleError, /MISSING_SOURCE_KEY/); assert.equal(player.vehicleError, null); assert.match(player.summary, /no vehicles are for sale/);
  const ok = { ...failed, vehicleCatalog: { complete: true, error: null } };
  assert.deepEqual(buildStoreDepartments([...top, { key: 'vehicles', label: 'Vehicles', count: 429 }], ok).filter((d) => d.unavailable), []);
  assert.equal(buildStoreDepartments(top, ok).length, 2);
});

test('the disabled department button has no action to dispatch', () => {
  const t = fs.readFileSync(new URL('../templates/shell/partials/surface-store.hbs', import.meta.url), 'utf8');
  const button = t.slice(t.indexOf('is-unavailable') - 120, t.indexOf('</button>', t.indexOf('is-unavailable')));
  assert.match(button, / disabled /); assert.doesNotMatch(button, /data-action/);
});
