#!/usr/bin/env node
/**
 * Verify that an INSTALLED system folder contains every compendium store its system.json declares.
 *
 *   node tools/release/verify-installed-packs.mjs <installed system folder, or the release .zip>
 *
 * Give it the FINISHED zip before publishing: a build that succeeded in a staging folder says nothing about a zip made some other way.
 *
 * system.json declares V13 LevelDB directories (packs/<name>). A plain `git checkout` only contains the NeDB sources
 * (packs/<name>.db), so Foundry reports missing packs ("foundryvtt-swse.feats" absent from game.packs) and progression runs
 * degraded. Exit code 0 only when every declared pack directory is a LevelDB store (has CURRENT + a MANIFEST file) holding exactly the
 * documents of this checkout's sources, all with ids Foundry accepts.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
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

/** Top-level document ids of a copy of the store. */
async function storeIds(dir, collection) {
  const { ClassicLevel } = createRequire(new URL('./package.json', import.meta.url))('classic-level');
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'swse-verify-'));
  try {
    fs.cpSync(dir, copy, { recursive: true });
    const db = new ClassicLevel(copy, { keyEncoding: 'utf8', valueEncoding: 'utf8' });
    await db.open();
    try { return (await db.keys().all()).filter((key) => key.startsWith(`!${collection}!`)).map((key) => key.slice(collection.length + 2)); }
    finally { await db.close(); }
  } finally { fs.rmSync(copy, { recursive: true, force: true }); }
}

/**
 * Compare every present store with the documents this checkout would build. Catches an empty pack, an old pack left over from an upgrade
 * and ids Foundry drops. `readIds` is injectable for tests.
 * @returns {Promise<Array<{name, expected, installed, missing, unexpected, invalid}>>} packs that differ
 */
export async function verifyPackContents(systemDir, { only = null, readIds = storeIds } = {}) {
  const [{ planPacks, parseNedb }, { buildUniversalVehiclePackSources }, { isFoundryId }] = await Promise.all([
    import('./pack-sources.mjs'), import('../build-universal-vehicle-pack-sources.mjs'), import('../lib/compendium-document-id.mjs'),
  ]);
  const root = fileURLToPath(new URL('../..', import.meta.url));
  const vehicles = buildUniversalVehiclePackSources(root).output;
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'system.json'), 'utf8'));
  const wrong = [];
  for (const pack of planPacks(manifest).packs) {
    const dir = path.join(systemDir, pack.path);
    if ((only && !only.includes(pack.name)) || !fs.existsSync(path.join(dir, 'CURRENT'))) continue;
    const docs = vehicles.get(pack.name) ?? parseNedb(fs.readFileSync(path.join(root, pack.source), 'utf8')).docs;
    const expected = new Set(docs.map((doc) => doc._id));
    const ids = await readIds(dir, pack.collection);
    const installed = new Set(ids);
    const report = {
      name: pack.name, expected: expected.size, installed: ids.length,
      missing: [...expected].filter((id) => !installed.has(id)).length,
      unexpected: ids.filter((id) => !expected.has(id)).length,
      invalid: ids.filter((id) => !isFoundryId(id)).length,
    };
    if (report.missing || report.unexpected || report.invalid) wrong.push(report);
  }
  return wrong;
}

/** Unpacks a release zip into a temporary folder for `fn`. `tar` on Windows reads zip files. */
async function withUnpacked(zip, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swse-release-'));
  try {
    if (process.platform === 'win32') execFileSync('tar', ['-xf', zip, '-C', dir]);
    else execFileSync('unzip', ['-q', zip, '-d', dir]);
    return await fn(dir);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

/** @returns {Promise<{ok: boolean, total: number, lines: string[]}>} */
export async function verifyRelease(target) {
  if (fs.statSync(target, { throwIfNoEntry: false })?.isFile()) return withUnpacked(target, verifyRelease);
  const result = verifyInstalledPacks(target);
  if (result.error) return { ok: false, total: 0, lines: [result.error] };
  const lines = result.missing.map((m) => `MISSING ${m.name} (${m.path})${m.hasSource ? ' [only the source is here: needs a build]' : ' [no source]'}`);
  for (const p of await verifyPackContents(target)) {
    lines.push(`WRONG ${p.name}: ${p.installed} documents, ${p.expected} expected (${p.missing} missing, ${p.unexpected} unexpected, ${p.invalid} with an id Foundry rejects)`);
  }
  return { ok: lines.length === 0, total: result.total, lines };
}

// Compared as paths: a file:// string comparison never matches on Windows, where this then exited 0 without checking anything.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const target = path.resolve(process.argv[2] ?? '.');
  const result = await verifyRelease(target);
  if (result.ok) { console.log(`OK: all ${result.total} declared compendium stores are present and current in ${target}`); process.exit(0); }
  console.error(`NOT READY: ${target}`);
  for (const line of result.lines) console.error(`  - ${line}`);
  console.error('\nFix a release: npm ci --prefix tools/release, then node scripts/build/package-system.js, and publish the zip it writes.');
  console.error('Fix an installed folder: with Foundry closed and a backup made, node tools/release/build-packs.mjs --out <system folder>');
  process.exit(1);
}
