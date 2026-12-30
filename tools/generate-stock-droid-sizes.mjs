// Applies the sourced droid chassis sizes (FC-028 / FC-144) from data/audits/droids/stock-droid-size-sourcing.json to
// packs/droids.db. Only SOURCED rows get system.size; UNRESOLVED rows must carry none (no Medium guess, ever).
// --check verifies (a) the pack matches the ledger, (b) every SOURCED size equals the printed listing sizes in
// data/audits/droids/droid-publication-census.json, (c) ids/names/degrees line up. Usage: node tools/generate-stock-droid-sizes.mjs [--check]
import fs from 'node:fs';

const SIZES = new Set(['fine', 'diminutive', 'tiny', 'small', 'medium', 'large', 'huge', 'gargantuan', 'colossal']);
const PACK = new URL('../packs/droids.db', import.meta.url);
const LEDGER = new URL('../data/audits/droids/stock-droid-size-sourcing.json', import.meta.url);
const CENSUS = new URL('../data/audits/droids/droid-publication-census.json', import.meta.url);
const check = process.argv.includes('--check');

const ledger = JSON.parse(fs.readFileSync(LEDGER, 'utf8'));
const census = JSON.parse(fs.readFileSync(CENSUS, 'utf8'));
const listings = new Map(census.listings.map(l => [l.listingId, l]));
const rows = fs.readFileSync(PACK, 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
const byId = new Map(ledger.rows.map(r => [r.id, r]));
const problems = [];

if (ledger.rows.length !== rows.length) problems.push(`ledger has ${ledger.rows.length} rows, pack has ${rows.length}`);
for (const rec of rows) {
  const row = byId.get(rec._id);
  if (!row) { problems.push(`${rec.name}: not in ledger`); continue; }
  if (row.name !== rec.name || row.degree !== rec.system?.droidDegreeKey) problems.push(`${rec.name}: ledger identity differs (${row.name}/${row.degree})`);
  if (row.status === 'SOURCED') {
    if (!SIZES.has(row.size)) problems.push(`${rec.name}: invalid size ${row.size}`);
    if (!row.sources?.length) problems.push(`${rec.name}: SOURCED without a source`);
    for (const s of row.sources || []) {
      const l = listings.get(s.listingId);
      if (!l) problems.push(`${rec.name}: census listing ${s.listingId} not found`);
      else if (String(l.identity?.size).toLowerCase() !== row.size) problems.push(`${rec.name}: census ${s.listingId} says ${l.identity?.size}, ledger ${row.size}`);
    }
    if (!check) rec.system.size = row.size;
  } else {
    if (row.size !== null) problems.push(`${rec.name}: UNRESOLVED row must not carry a size`);
    if (!check) delete rec.system.size;
  }
  if (check) {
    const want = row.status === 'SOURCED' ? row.size : undefined;
    if (rec.system?.size !== want) problems.push(`${rec.name}: pack system.size=${rec.system?.size ?? '(none)'} expected ${want ?? '(none)'}`);
  }
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
if (!check) fs.writeFileSync(PACK, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
const sourced = ledger.rows.filter(r => r.status === 'SOURCED').length;
console.log(`${check ? 'OK' : 'Applied'}: ${sourced} sourced, ${ledger.rows.length - sourced} unresolved of ${rows.length} stock droids`);
