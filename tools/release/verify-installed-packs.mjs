#!/usr/bin/env node
/**
 * Verify that an INSTALLED system folder contains every compendium store its system.json declares.
 *
 *   node tools/release/verify-installed-packs.mjs <path-to-installed-system-folder>
 *
 * system.json declares V13 LevelDB directories (packs/<name>). A plain `git checkout` only contains the NeDB sources
 * (packs/<name>.db), so Foundry reports missing packs ("foundryvtt-swse.feats" absent from game.packs) and progression runs
 * degraded. Exit code 0 only when every declared pack directory is a LevelDB store (has CURRENT + a MANIFEST file).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export function verifyInstalledPacks(systemDir) {
  const manifestPath = path.join(systemDir, 'system.json');
  if (!fs.existsSync(manifestPath)) return { ok: false, error: `no system.json in ${systemDir}`, missing: [], total: 0 };
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const missing = [];
  for (const pack of manifest.packs ?? []) {
    const dir = path.join(systemDir, pack.path);
    const isStore = fs.existsSync(dir) && fs.statSync(dir).isDirectory() && fs.existsSync(path.join(dir, 'CURRENT'))
      && fs.readdirSync(dir).some((f) => f.startsWith('MANIFEST-'));
    if (!isStore) missing.push({ name: pack.name, path: pack.path, hasSource: fs.existsSync(`${dir}.db`) });
  }
  return { ok: missing.length === 0, missing, total: (manifest.packs ?? []).length };
}

/**
 * A store can exist and still be stale (the legacy 85-record vehicle pack instead of the canonical 132). Compare each installed vehicle
 * pack's Actor count with the canonical source build. `countActors(dir)` and `expected` (pack name -> count) are injectable for tests.
 * @returns {Promise<Array<{name, expected, installed}>>} packs whose count differs
 */
export async function verifyVehiclePackCounts(systemDir, { expected, countActors = countStoreActors } = {}) {
  const manifest = JSON.parse(fs.readFileSync(path.join(systemDir, 'system.json'), 'utf8'));
  const counts = expected ?? await canonicalVehicleCounts();
  const wrong = [];
  for (const pack of manifest.packs ?? []) {
    const want = counts.get(pack.name);
    const dir = path.join(systemDir, pack.path);
    if (want === undefined || !fs.existsSync(path.join(dir, 'CURRENT'))) continue;
    const installed = await countActors(dir);
    if (installed !== want) wrong.push({ name: pack.name, expected: want, installed });
  }
  return wrong;
}

async function canonicalVehicleCounts() {
  const { buildUniversalVehiclePackSources } = await import('../build-universal-vehicle-pack-sources.mjs');
  const root = fileURLToPath(new URL('../..', import.meta.url));
  return new Map([...buildUniversalVehiclePackSources(root).output].map(([name, docs]) => [name, docs.length]));
}

/** Counts top-level Actors in a copy of the store, so the installed files are never opened or changed. */
async function countStoreActors(dir) {
  const { ClassicLevel } = createRequire(new URL('./package.json', import.meta.url))('classic-level');
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'swse-verify-'));
  try {
    fs.cpSync(dir, copy, { recursive: true });
    const db = new ClassicLevel(copy, { keyEncoding: 'utf8', valueEncoding: 'utf8' });
    await db.open();
    try { return (await db.keys().all()).filter((key) => key.startsWith('!actors!')).length; }
    finally { await db.close(); }
  } finally { fs.rmSync(copy, { recursive: true, force: true }); }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = path.resolve(process.argv[2] ?? '.');
  const result = verifyInstalledPacks(dir);
  if (result.error) { console.error(result.error); process.exit(2); }
  if (result.ok) {
    const stale = await verifyVehiclePackCounts(dir);
    if (!stale.length) { console.log(`OK: all ${result.total} declared compendium stores are present in ${dir}`); process.exit(0); }
    for (const p of stale) console.error(`STALE ${p.name}: ${p.installed} actors installed, ${p.expected} canonical`);
    console.error('\nFix: with Foundry closed, back up these pack folders, then run\n  node tools/release/build-packs.mjs --out <system folder>');
    process.exit(1);
  }
  console.error(`MISSING ${result.missing.length} of ${result.total} compendium stores in ${dir}:`);
  for (const m of result.missing) console.error(`  - ${m.name} (${m.path})${m.hasSource ? ' [source present: needs a build]' : ' [no source]'}`);
  console.error('\nFix: from the system folder run\n  npm ci --prefix tools/release\n  node tools/release/build-packs.mjs --out .\nwith Foundry closed, or install the packaged release zip.');
  process.exit(1);
}
