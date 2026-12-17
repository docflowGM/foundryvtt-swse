import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const DIR = 'docs/audits/npc-reconstruction/aggregation';
const census = JSON.parse(fs.readFileSync(`${DIR}/ALL_NPC_SOURCE_TO_PACK_CENSUS.json`, 'utf8'));
const packLines = (p) => fs.readFileSync(`packs/${p}.db`, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

test('source keys are unique and order-independent identities', () => {
  const keys = census.sources.map((s) => s.sourceKey);
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(keys.every((k) => /^swse-[a-z0-9-]+\|p\d+\|/.test(k)));
});

test('559 historical identities are all accounted for; homonym variants stay distinct', () => {
  assert.equal(census.sources.length, 559);
  const vigos = census.sources.filter((s) => s.printedName === 'Black Sun Vigo');
  assert.equal(vigos.length, 3);
});

test('every current heroic/nonheroic pack record has exactly one fate (no silent loss)', () => {
  const live = new Set([...packLines('heroic'), ...packLines('nonheroic')].map((r) => `${r._id}`));
  const fated = census.packRecordFates.map((f) => f.id);
  assert.equal(fated.length, live.size);
  assert.deepEqual(new Set(fated), live);
  assert.ok(census.packRecordFates.every((f) => ['matched', 'excluded-droid', 'orphan-unmatched'].includes(f.fate)));
});

test('npc.db is the union of heroic, nonheroic and beast records', () => {
  const rel = census.summary.packs.npcPackRelation;
  assert.equal(rel.neither, 0);
  assert.equal(rel.inHeroic + rel.inNonheroic + rel.beastIds, rel.total);
});

test('no certification is claimed in Phase A', () => {
  assert.ok(census.sources.every((s) => Object.values(s.certification).every((v) => v === 'pending')));
});

test('alias candidates are never auto-applied', () => {
  for (const s of census.sources) {
    if (s.aliasCandidates.length) assert.equal(s.packMatch, 'none');
  }
});

test('migration map covers every pack record and assigns no new IDs yet', () => {
  const m = JSON.parse(fs.readFileSync(`${DIR}/NPC_PACK_ID_UUID_MIGRATION_MAP.json`, 'utf8'));
  assert.equal(m.entries.length, census.packRecordFates.length);
  assert.ok(m.entries.every((e) => e.newId === null));
});
