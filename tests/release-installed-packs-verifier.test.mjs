import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { verifyInstalledPacks } = await import(path.join(ROOT, 'tools/release/verify-installed-packs.mjs'));
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'system.json'), 'utf8'));

// A raw git-style install (system.json + NeDB sources only): every pack is reported missing, with the feats pack named.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'swse-install-'));
fs.writeFileSync(path.join(tmp, 'system.json'), JSON.stringify(manifest));
fs.mkdirSync(path.join(tmp, 'packs'));
fs.writeFileSync(path.join(tmp, 'packs/feats.db'), '{}\n');
let r = verifyInstalledPacks(tmp);
assert.equal(r.ok, false);
assert.equal(r.total, manifest.packs.length);
assert.equal(r.missing.length, manifest.packs.length, 'no pack store exists in a raw checkout');
assert.deepEqual(r.missing.find((m) => m.name === 'feats'), { name: 'feats', path: 'packs/feats', hasSource: true });

// An empty directory (not a store) is still missing; a LevelDB-shaped store counts.
fs.mkdirSync(path.join(tmp, 'packs/feats'));
assert.equal(verifyInstalledPacks(tmp).missing.some((m) => m.name === 'feats'), true, 'an empty directory is not a store');
fs.writeFileSync(path.join(tmp, 'packs/feats/CURRENT'), 'MANIFEST-000006\n');
fs.writeFileSync(path.join(tmp, 'packs/feats/MANIFEST-000006'), '');
assert.equal(verifyInstalledPacks(tmp).missing.some((m) => m.name === 'feats'), false);
assert.equal(verifyInstalledPacks(tmp).missing.length, manifest.packs.length - 1);
assert.equal(verifyInstalledPacks(path.join(tmp, 'nope')).ok, false);
// a present but stale vehicle store (legacy 85 starfighters instead of the canonical 132) is reported
const { verifyVehiclePackCounts } = await import(path.join(ROOT, 'tools/release/verify-installed-packs.mjs'));
const fighters = path.join(tmp, 'packs/vehicles-starfighters');
fs.mkdirSync(fighters); fs.writeFileSync(path.join(fighters, 'CURRENT'), 'MANIFEST-000006\n');
assert.deepEqual(await verifyVehiclePackCounts(tmp, { countActors: async () => 85 }), [{ name: 'vehicles-starfighters', expected: 132, installed: 85 }]);
assert.deepEqual(await verifyVehiclePackCounts(tmp, { countActors: async () => 132 }), []);
// a store that exists but does not hold this checkout's documents is not ready: empty, partial, or left over from an older release
const { verifyPackContents } = await import(path.join(ROOT, 'tools/release/verify-installed-packs.mjs'));
const feats = fs.readFileSync(path.join(ROOT, 'packs/feats.db'), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)._id);
assert.equal(feats.length, 353); assert.equal(new Set(feats).size, 353);
const contents = (ids) => verifyPackContents(tmp, { only: ['feats'], readIds: async () => ids });
assert.deepEqual(await contents(feats), []);
assert.deepEqual(await contents([]), [{ name: 'feats', expected: 353, installed: 0, missing: 353, unexpected: 0, invalid: 0 }]);
assert.deepEqual(await contents([...feats.slice(1), 'feat-power-attack']), [{ name: 'feats', expected: 353, installed: 353, missing: 1, unexpected: 1, invalid: 1 }]);
// the command itself refuses a raw install (it used to compare a file:// string, which never matches on Windows, and exit 0 unchecked)
const { spawnSync } = await import('node:child_process');
const run = spawnSync(process.execPath, [path.join(ROOT, 'tools/release/verify-installed-packs.mjs'), path.join(tmp, 'nope')], { encoding: 'utf8' });
assert.equal(run.status, 1); assert.match(run.stderr, /NOT READY/);
// the packager checks the finished zip, and CI runs the packager
const packager = fs.readFileSync(path.join(ROOT, 'scripts/build/package-system.js'), 'utf8');
assert.match(packager, /await verifyRelease\(outputFileName\)/);
assert.match(fs.readFileSync(path.join(ROOT, '.github/workflows/rolling-system-validation.yml'), 'utf8'), /node scripts\/build\/package-system\.js/);
fs.rmSync(tmp, { recursive: true, force: true });
console.log('PASS: the installed-pack verifier flags a raw git install (feats missing) and accepts LevelDB stores');
