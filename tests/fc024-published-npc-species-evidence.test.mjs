// FC-024 (WP-04): published NPC records carry `system.species: ""` with the species name in `system.race`. The species evidence adapter must
// fall back to `race` on a blank species (as character-actor.js does) instead of reporting `actor-species-not-recorded` for every draw.
// Canary: every actor record in the shipped packs is run through the REAL adapter against the REAL species records; the test fails if a record
// that names a registered species (in species or race) is still withheld for lack of a recorded species.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();

const { installSpeciesRegistryFixture } = await import('./helpers/species-registry-fixture.mjs');
const { resolveActorSpeciesProfile } = await import('/systems/foundryvtt-swse/scripts/engine/equipment/species-evidence-adapter.js');
const readPack = (n) => readFileSync(new URL(`../packs/${n}.db`, import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

const speciesRecs = readPack('species');
const { SpeciesRegistry } = await installSpeciesRegistryFixture(speciesRecs.map((d) => d.name));

// unit behaviour
const A = (system) => ({ system, flags: {} });
assert.equal(resolveActorSpeciesProfile(A({ species: '', race: 'Human' })).status, 'resolved', 'blank species falls back to race');
assert.equal(resolveActorSpeciesProfile(A({ species: '   ', race: 'Human' })).evidence.speciesName, 'Human');
assert.equal(resolveActorSpeciesProfile(A({ species: 'Human', race: 'Wookiee' })).evidence.speciesName, 'Human', 'a recorded species wins over race');
assert.equal(resolveActorSpeciesProfile(A({ species: { name: 'Human' } })).status, 'resolved', 'object species form still works');
assert.equal(resolveActorSpeciesProfile(A({ species: '', race: '' })).reason, 'actor-species-not-recorded', 'nothing recorded stays withheld');
assert.equal(resolveActorSpeciesProfile(A({ species: '', race: 'Not A Species' })).reason, 'species-not-in-registry');

// canary over the packs
const tally = {};
let withheldNamed = [];
let total = 0;
for (const pack of ['heroic', 'nonheroic', 'npc', 'beasts', 'droids']) {
  for (const r of readPack(pack)) {
    if (!['npc', 'character', 'droid', 'beast'].includes(r.type)) continue;
    total++;
    const res = resolveActorSpeciesProfile({ system: r.system ?? {}, flags: r.flags ?? {} });
    const key = res.status === 'resolved' ? 'resolved' : res.reason;
    tally[`${pack}:${key}`] = (tally[`${pack}:${key}`] ?? 0) + 1;
    const named = [r.system?.species, r.system?.race].some((v) => typeof v === 'string' && v.trim());
    if (named && res.reason === 'actor-species-not-recorded') withheldNamed.push(`${pack}:${r.name}`);
  }
}
console.log('FC-024 canary (records:', total, ')'); console.table(tally);
assert.deepEqual(withheldNamed, [], 'no record that names a species may be withheld as species-not-recorded');
console.log('ok - FC-024 species evidence fallback and pack canary');
