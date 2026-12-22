// The proposed (not applied) compendium id migration manifest: current, deterministic, complete, unique and Foundry-valid.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MANIFEST_PATH, buildManifest, isFoundryId, nativeId, readPacks } from '../tools/compendium-identity-map.mjs';

const committed = JSON.parse(fs.readFileSync(new URL(`../${MANIFEST_PATH}`, import.meta.url), 'utf8'));
const packs = readPacks();

test('native ids are deterministic, pack-scoped and valid', () => {
  const a = nativeId('species', 'species-cathar');
  assert.ok(isFoundryId(a));
  assert.equal(a, nativeId('species', 'species-cathar'));
  assert.notEqual(a, nativeId('weapons', 'species-cathar'));
  assert.equal(isFoundryId('species-cathar'), false);
});

test('the committed manifest matches the sources, covers every invalid id once and collides with nothing', () => {
  assert.deepEqual(committed, buildManifest(packs), 'run: node tools/compendium-identity-map.mjs --write');
  assert.equal(committed.status, 'PROPOSED_NOT_APPLIED');
  const invalid = packs.flatMap((p) => p.docs.filter((d) => !isFoundryId(d._id)).map((d) => `${p.name}:${d._id}`));
  assert.deepEqual(committed.mappings.map((m) => `${m.pack}:${m.oldId}`).sort(), invalid.sort());
  const all = packs.flatMap((p) => p.docs.map((d) => d._id));
  const added = committed.mappings.map((m) => m.newId);
  assert.equal(new Set(added).size, added.length);
  assert.ok(added.every((id) => isFoundryId(id) && !all.includes(id)));
});
