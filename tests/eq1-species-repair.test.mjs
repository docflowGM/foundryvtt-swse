// EQ-1 bounded species repair: 22 pack records (and their 11 raw-data twins) whose `race` held only the first word of a registered multi-word species.
// Asserts the manifest is applied exactly, every corrected name is a real species.db record, and the deferred / intentionally species-less records are untouched.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const rd = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const pack = (n) => rd(`packs/${n}.db`).split('\n').filter(Boolean).map((l) => JSON.parse(l));
const manifest = JSON.parse(rd('docs/audits/species-less-actor-repair/eq1-species-repair-manifest.json'));
const speciesNames = new Set(pack('species').map((d) => d.name));

assert.equal(manifest.length, 33, '22 pack records + 11 raw-data rows');
for (const m of manifest) assert.ok(speciesNames.has(m.after), `${m.name}: ${m.after} must be a species.db record`);

const byPack = Object.fromEntries(['heroic', 'nonheroic', 'npc'].map((n) => [n, pack(n)]));
for (const m of manifest.filter((x) => x.id)) {
  const r = byPack[m.pack].find((x) => x._id === m.id);
  assert.equal(r.system.race, m.after, `${m.pack}:${m.name} race corrected`);
  assert.ok(!String(r.system.species ?? '').trim(), 'only a blank species was repaired');
}
for (const f of ['data/heroic.json', 'data/nonheroic.json']) {
  const rows = JSON.parse(rd(f));
  for (const m of manifest.filter((x) => x.pack === f)) assert.equal(rows.find((x) => x.Name === m.name).Species, m.after);
}

// deferred records (incl. Yuuzhan Vong: multi-publication species, SPECIES-RD-001) stay exactly as imported (source not verifiable in the supplied books, or identity ambiguous)
const DEFERRED = { 'Choka Skell': 'Yuuzhan', 'Nei Rin': 'Yuuzhan', 'Liaan Lah': 'Yuuzhan', 'Shimrra Jamaane, Supreme Overlord': 'Yuuzhan', 'Yuuzhan Vong Shaper': 'Yuuzhan', 'Yuuzhan Vong Advance Agent': 'Yuuzhan', 'Praetorite Vong Priest': 'Yuuzhan', Blackhole: 'Sorcerer', Guri: 'Replica', 'Tusken Raider Scout': 'Raiders', 'Gamorrean Basher': 'and' };
for (const [name, tok] of Object.entries(DEFERRED)) {
  const hits = Object.values(byPack).flat().filter((r) => r.name === name);
  assert.ok(hits.length >= 2, name);
  for (const r of hits) assert.equal(r.system.race, tok, `${name} must remain deferred`);
}
// intentionally species-less records untouched
assert.ok(byPack.npc.filter((r) => r.flags?.['foundryvtt-swse']?.beastData).every((r) => !String(r.system.race ?? '').trim()));
console.log('ok - EQ-1 species repair manifest applied, deferred records untouched');
