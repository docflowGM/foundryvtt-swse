// The compendium document-id migration (source packs only): the frozen map is fully applied, every document loads by its new id, content keys
// did not move, and the systems that name content by key still find the right document. The pack shim drops ids Foundry would drop.
// Live Foundry behaviour is not exercised here.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import { installFetchShim, installPackShim } from './helpers/pack-shim.mjs';
import { loadMap, readPacks, referenceReport, staleReferences, verifyPacks, REPORT_PATH } from '../tools/compendium-identity-map.mjs';
import { contentKeyOf, documentIdFor, isFoundryId, nativeId, toPackDocument } from '../tools/lib/compendium-document-id.mjs';
import { invalidDocumentIds } from '../tools/release/build-packs.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals({ game: { user: { isGM: true, id: 'gm' }, items: { contents: [] }, actors: { contents: [], get: () => null }, users: [],
  settings: { settings: { has: () => true }, get: () => 0, set: async () => {} } } });
const shimPacks = installPackShim();
installFetchShim();
const fromPackUuid = async (uuid) => {
  const [, pack, id] = /^Compendium\.(foundryvtt-swse\.[\w-]+)\.(?:(?:Item|Actor)\.)?(\w+)$/.exec(uuid) ?? [];
  return pack ? (await shimPacks.get(pack)?.getDocument(id)) ?? null : null;
};
globalThis.fromUuid = fromPackUuid;

const map = loadMap();
const packs = readPacks();
const json = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));

test('ids are deterministic and pack-scoped; a valid id is never changed', () => {
  assert.equal(nativeId('species', 'species-cathar'), nativeId('species', 'species-cathar'));
  assert.notEqual(nativeId('weapons', 'weapon-axe'), nativeId('weapons-simple', 'weapon-axe'));
  const valid = { _id: 'abcdefghij012345', flags: {} };
  assert.equal(toPackDocument('feats', valid), valid);
  assert.equal(documentIdFor('feats', valid._id), valid._id);
});

test('all 1,229 documents have their mapped id once, keep their old id as provenance, and nothing was lost or duplicated', () => {
  assert.deepEqual([map.totals.documents, map.totals.invalid, map.totals.affectedPacks, map.mappings.length], [6290, 1229, 33, 1229]);
  assert.deepEqual(verifyPacks(map, packs), []);
  assert.equal(packs.reduce((n, p) => n + p.docs.length, 0), map.totals.documents);
});

test('verification notices an unmigrated, a missing, a duplicated and a swapped document', () => {
  const tamper = (edit) => { const copy = packs.map((p) => (p.name === 'species' ? { ...p, docs: [...p.docs] } : p)); edit(copy.find((p) => p.name === 'species').docs); return verifyPacks(map, copy); };
  assert.match(tamper((d) => { d[0] = { ...d[0], _id: contentKeyOf(d[0]) }; }).join('\n'), /not a valid Foundry document id/);
  assert.match(tamper((d) => { d.pop(); }).join('\n'), /is missing/);
  assert.match(tamper((d) => { d.push(d[0]); }).join('\n'), /duplicate document/);
  assert.match(tamper((d) => { d[0] = { ...d[0], _id: d[1]._id }; d.splice(1, 1); }).join('\n'), /is missing[\s\S]*is not|is not[\s\S]*is missing/);
});

test('no runtime reference names an old document id, and every unchanged use is classified', () => {
  assert.deepEqual(staleReferences(map), []);
  const report = referenceReport(map);
  assert.deepEqual(report, json(REPORT_PATH), 'run: node tools/compendium-identity-map.mjs --report');
});

test('the release build refuses an id Foundry would drop', () => {
  assert.deepEqual(invalidDocumentIds([{ _id: 'abcdefghij012345' }, { _id: 'weapon-axe' }]), ['weapon-axe']);
  assert.match(fs.readFileSync(new URL('../tools/release/build-packs.mjs', import.meta.url), 'utf8'), /const invalid=invalidDocumentIds\(replay\.docs\);\s*if\(invalid\.length\) throw/);
});

test('species: the key is unchanged, and Cathar and every other species load their real document', async () => {
  const { SpeciesRegistry } = await import('/systems/foundryvtt-swse/scripts/engine/registries/species-registry.js');
  await SpeciesRegistry.initialize();
  const cathar = SpeciesRegistry.getById('species-cathar');
  assert.equal(cathar.id, 'species-cathar');
  assert.equal(cathar.documentId, nativeId('species', 'species-cathar'));
  for (const ref of ['Cathar', 'species-cathar', cathar.documentId, { name: 'Cathar' }]) assert.equal((await SpeciesRegistry.getDocumentByRef(ref))?.name, 'Cathar');
  for (const entry of SpeciesRegistry.getAll()) assert.equal((await SpeciesRegistry.getDocumentById(entry.id))?.id, entry.documentId, entry.name);
  const profiles = await import('/systems/foundryvtt-swse/scripts/generation/data/location-population-profiles.js');
  const keys = new Set([...JSON.stringify(profiles).matchAll(/"speciesId":"([^"]+)"/g)].map((m) => m[1]));
  assert.ok(keys.size > 20);
  assert.deepEqual([...keys].filter((k) => !SpeciesRegistry.getById(k)), [], 'population tables name species by key');
  const { SpeciesGrantLedgerBuilder } = await import('/systems/foundryvtt-swse/scripts/species/species-grant-ledger-builder.js');
  assert.equal((await SpeciesGrantLedgerBuilder._resolveSpeciesDocument('species-cathar'))?.name, 'Cathar');
});

test('follower creation puts the real Cathar species Item on the new follower', async () => {
  globalThis.document ??= { createElement: () => ({ style: {}, classList: { add() {}, remove() {} } }), addEventListener() {}, body: {}, head: {}, querySelector: () => null, querySelectorAll: () => [] };
  globalThis.foundry.applications ??= { api: { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => B, DialogV2: class {} } };
  globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  globalThis.window ??= globalThis; globalThis.window.addEventListener ??= () => {};
  const { FollowerCreator } = await import('/systems/foundryvtt-swse/scripts/apps/follower-creator.js');
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const saved = { Actor: globalThis.Actor, create: ActorEngine.createEmbeddedDocuments, update: ActorEngine.updateActor, apply: FollowerCreator._applyFollowerProgressionMaterial, link: FollowerCreator._linkFollowerToOwner };
  const added = []; const linked = [];
  globalThis.Actor = { createDocuments: async ([data]) => [{ ...data, id: 'follower1' }] };
  ActorEngine.createEmbeddedDocuments = async (_actor, _kind, docs) => { added.push(...docs); return docs; };
  ActorEngine.updateActor = async () => {};
  FollowerCreator._applyFollowerProgressionMaterial = async () => {};
  FollowerCreator._linkFollowerToOwner = async (_owner, follower) => { linked.push(follower.id); };
  try {
    const owner = { id: 'owner1', name: 'Owner', system: { level: 1 }, items: [], getFlag: () => null };
    const follower = await FollowerCreator._createFollowerFromMutationInternal(owner, { speciesName: 'Cathar', templateType: 'defensive', targetHeroicLevel: 1,
      persistentChoices: { speciesName: 'Cathar', templateType: 'defensive' }, followerState: { level: 1, speciesName: 'Cathar', templateType: 'defensive' } }, null);
    assert.equal(follower?.id, 'follower1');
    assert.deepEqual(linked, ['follower1']);
    assert.deepEqual(added.map((i) => [i.name, i.type, i._id]), [['Cathar', 'species', nativeId('species', 'species-cathar')]]);
  } finally {
    globalThis.Actor = saved.Actor; ActorEngine.createEmbeddedDocuments = saved.create; ActorEngine.updateActor = saved.update;
    FollowerCreator._applyFollowerProgressionMaterial = saved.apply; FollowerCreator._linkFollowerToOwner = saved.link;
  }
});

test('force powers: the key is unchanged and the document loads; a copied item still finds its definition', async () => {
  const { ForceRegistry } = await import('/systems/foundryvtt-swse/scripts/engine/registries/force-registry.js');
  await ForceRegistry.initialize();
  const mapped = map.mappings.filter((m) => m.pack === 'forcepowers');
  assert.equal(mapped.length, 41);
  for (const m of mapped) {
    assert.equal(ForceRegistry.getById(m.oldId)?.name, m.name);
    assert.equal((await ForceRegistry.getDocumentById(m.oldId))?.id, m.newId);
  }
  const tags = json('data/metadata/force-power-tags.byId.json').powers;
  assert.deepEqual(mapped.filter((m) => !tags[m.oldId]).map((m) => m.oldId), []);
});

test('Store: every item listing hydrates to its own document, and the purchased copy names that source', async () => {
  const S = await import('/systems/foundryvtt-swse/scripts/engine/store/store-catalog.js');
  for (const spec of S.STORE_ITEM_DOMAINS.filter((d) => d.domain !== 'droid')) for (const packKey of spec.packs) {
    const index = await shimPacks.get(packKey).getIndex();
    const { accepted, quarantined } = S.partitionIndexEntries(index, packKey);
    assert.deepEqual(quarantined, [], packKey);
    for (const { entry, rawId } of accepted) {
      const listing = await S.hydrateStoreListing(S.buildIndexedListing(entry, { domain: spec.domain, pack: packKey, rawId }));
      assert.equal(listing.doc.name, entry.name);
      assert.equal(listing.doc._stats.compendiumSource, listing.sourceUuid);
      assert.equal((await fromPackUuid(listing.sourceUuid)).id, rawId);
      const bought = S.storeItemDocumentData(listing);
      assert.deepEqual([bought.name, bought.type, bought._stats.compendiumSource], [entry.name, entry.type, listing.sourceUuid]);
    }
  }
});

test('weapons: a source link to either pack copy, or to the pre-migration key, resolves the same canonical identity', () => {
  const { productionIdIndex, identities, counts } = json('data/weapons/canonical-weapon-registry.json');
  assert.equal(counts.productionIds, 203);
  const copies = packs.filter((p) => /^weapons(-|$)/.test(p.name)).flatMap((p) => p.docs).filter((d) => d.type === 'weapon');
  assert.equal(copies.length, 406);
  for (const d of copies) {
    const key = d.flags['foundryvtt-swse'].canonicalWeapon.identityKey;
    assert.equal(productionIdIndex[d._id], key);
    assert.equal(productionIdIndex[contentKeyOf(d)], key);
  }
  assert.equal(identities.length, 203);
});

test('starting equipment: every Galactic Profile item and the starter lightsaber load', async () => {
  const { profiles } = json('data/galactic-profiles/v3/galactic-profiles.json');
  let items = 0;
  for (const p of profiles) for (const e of p.choices.equipment ?? []) {
    if (!e.sourceId) continue;
    items += 1;
    assert.ok(await shimPacks.get(e.pack).getDocument(e.sourceId), `${p.id}: ${e.name}`);
  }
  assert.ok(items > 150);
  const { ProgressionFinalizer } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/progression-finalizer.js');
  const saber = await ProgressionFinalizer._loadStarterLightsaberItemData();
  assert.equal(saber._id, nativeId('weapons', 'weapon-lightsaber'));
  assert.ok(saber.system.damage);
});

test('NPC packs: every compendium source link of an embedded species, weapon or talent resolves', () => {
  const ids = new Map(packs.map((p) => [p.name, new Set(p.docs.map((d) => d._id))]));
  let links = 0;
  for (const name of ['npc', 'heroic', 'nonheroic']) for (const actor of packs.find((p) => p.name === name).docs) for (const item of actor.items ?? []) {
    const [, pack, id] = /^Compendium\.foundryvtt-swse\.(species|weapons)\.(?:Item\.)?(\w[\w-]*)$/.exec(item.flags?.core?.sourceId ?? '') ?? [];
    if (!pack) continue;
    links += 1;
    assert.ok(isFoundryId(id) && ids.get(pack).has(id), `${actor.name}: ${item.name} -> ${pack}.${id}`);
  }
  assert.equal(links, 5514); // 4,940 + 574 published-NPC placeholder weapons linked to the weapons compendium (FC-024, tools/npc-rebuild/link-npc-weapon-sources.mjs)
});
