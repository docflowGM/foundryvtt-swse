import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// FC-028 / FC-144: published droid sizes come from the printed books; an unsourced size stays unresolved and is never Medium.
registerFoundryPathLoader();
installFoundryShimGlobals({ game: { user: { isGM: true, id: 'gm' }, actors: { get: () => null }, users: [] } });
const { StockDroidNormalizer } = await import('../scripts/domain/droids/stock-droid-normalizer.js');
const { StockDroidImporterEngine } = await import('../scripts/engine/import/stock-droid-importer-engine.js');

const rows = fs.readFileSync(new URL('../packs/droids.db', import.meta.url), 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
const ledger = JSON.parse(fs.readFileSync(new URL('../data/audits/droids/stock-droid-size-sourcing.json', import.meta.url), 'utf8'));
const byName = Object.fromEntries(rows.map(r => [r.name, r]));
const build = rec => StockDroidImporterEngine.buildActorDataFromNormalized(StockDroidNormalizer.normalizeStockDroidRecord(JSON.parse(JSON.stringify(rec))), { name: rec.name });

// 1. Ledger and pack agree, and every size matches the printed census (tool exits non-zero otherwise).
execFileSync(process.execPath, ['tools/generate-stock-droid-sizes.mjs', '--check'], { cwd: new URL('..', import.meta.url).pathname });

// 2. Known printed sizes flow through the stock pipeline (Core p198 R2 Small, Core p202 Viper Large, Core p197 2-1B Medium).
for (const [name, size] of [['R2-Series_Astromech_Droid', 'small'], ['Viper-Series_Probe_Droid', 'large'], ['2-1B_Medical_Droid', 'medium']]) {
  const actor = build(byName[name]);
  assert.equal(actor.system.size, size, `${name} sourced size`);
  assert.equal(actor.system.droidSystems.size, size, `${name} droidSystems.size`);
  const n = StockDroidNormalizer.normalizeStockDroidRecord(byName[name]);
  assert.equal(n.identity.sizeStatus, 'PUBLISHED');
  assert.ok(!n.warnings.some(w => w.code === 'DROID_SIZE_UNRESOLVED'));
}

// 3. Every unresolved record imports with NO size (never Medium) and an explicit warning.
const unresolved = ledger.rows.filter(r => r.status === 'UNRESOLVED');
assert.ok(unresolved.length > 0);
for (const row of unresolved) {
  const rec = byName[row.name];
  assert.equal(rec.system.size, undefined, `${row.name} pack record carries no size`);
  const n = StockDroidNormalizer.normalizeStockDroidRecord(JSON.parse(JSON.stringify(rec)));
  assert.equal(n.identity.size, '');
  assert.equal(n.identity.sizeStatus, 'UNRESOLVED');
  assert.ok(n.warnings.some(w => w.code === 'DROID_SIZE_UNRESOLVED'), `${row.name} warns`);
  const actor = build(rec);
  assert.equal(actor.system.size, '', `${row.name} is not silently Medium`);
  assert.equal(actor.system.droidSystems.size, '', `${row.name} droidSystems.size not Medium`);
  assert.ok(actor.flags['foundryvtt-swse'].stockDroidImport.warnings.some(w => w.code === 'DROID_SIZE_UNRESOLVED'));
}

// 4. Non-size strings are not accepted as a published size.
const odd = JSON.parse(JSON.stringify(byName['R2-Series_Astromech_Droid'])); odd.system.size = 'tall';
assert.equal(StockDroidNormalizer.normalizeStockDroidRecord(odd).identity.size, '');

// 5. No-record fallback is unresolved too.
assert.equal(StockDroidNormalizer.normalizeStockDroidRecord(null).identity.size, '');

console.log(`Stock droid size sourcing passed (${ledger.counts.sourced} sourced, ${ledger.counts.unresolved} unresolved).`);
