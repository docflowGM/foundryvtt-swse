#!/usr/bin/env node
/**
 * Compendium identity migration manifest (READ-ONLY with respect to packs, data and code).
 *
 * Every top-level compendium document whose `_id` is not Foundry's 16-character alphanumeric form gets a deterministic replacement id,
 * following docs/audits/store-compendium-identity-investigation-2026-12-22.md §5. Nothing is migrated here.
 *
 *   node tools/compendium-identity-map.mjs --write   # data/migrations/compendium-id-map.json
 *   node tools/compendium-identity-map.mjs --check   # exit 1 when the committed manifest is stale or unsafe
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { planPacks, parseNedb } from './release/pack-sources.mjs';
import { buildUniversalVehiclePackSources } from './build-universal-vehicle-pack-sources.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MANIFEST_PATH = 'data/migrations/compendium-id-map.json';
const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
export const isFoundryId = (id) => typeof id === 'string' && /^[A-Za-z0-9]{16}$/.test(id);

export function nativeId(pack, oldId) {
  let n = BigInt(`0x${createHash('sha256').update(`foundryvtt-swse:${pack}:${oldId}`).digest('hex')}`);
  let out = '';
  for (let i = 0; i < 16; i += 1) { out += ALPHABET[Number(n % 62n)]; n /= 62n; }
  return out;
}

export function readPacks(root = ROOT) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'system.json'), 'utf8'));
  const { packs, problems } = planPacks(manifest);
  if (problems.length) throw new Error(problems.join('; '));
  const vehicles = buildUniversalVehiclePackSources(root).output;
  return packs.map((pack) => {
    if (vehicles.has(pack.name)) return { name: pack.name, origin: 'canonical-vehicles', docs: vehicles.get(pack.name) };
    const source = path.join(root, pack.source);
    // a pack with no NeDB source is a tracked source directory: reported, not silently counted as healthy
    if (!fs.existsSync(source)) return { name: pack.name, origin: 'unread-directory', docs: [] };
    return { name: pack.name, origin: 'nedb', docs: parseNedb(fs.readFileSync(source, 'utf8')).docs };
  });
}

export function buildManifest(packs) {
  const mappings = [];
  const taken = new Set(packs.flatMap((p) => p.docs.map((d) => d._id)));
  const summary = {};
  for (const pack of packs) {
    let invalid = 0;
    for (const doc of pack.docs) {
      if (isFoundryId(doc._id)) continue;
      invalid += 1;
      const newId = nativeId(pack.name, doc._id);
      if (taken.has(newId)) throw new Error(`id collision: ${pack.name}:${doc._id} -> ${newId}`);
      taken.add(newId);
      mappings.push({ pack: pack.name, oldId: doc._id, newId, name: doc.name ?? null, type: doc.type ?? null });
    }
    if (invalid) summary[pack.name] = { documents: pack.docs.length, invalid };
  }
  mappings.sort((a, b) => a.pack.localeCompare(b.pack) || a.oldId.localeCompare(b.oldId));
  const packsById = new Map();
  for (const m of mappings) packsById.set(m.oldId, [...(packsById.get(m.oldId) ?? []), m.pack]);
  return {
    schema: 1,
    status: 'PROPOSED_NOT_APPLIED',
    totals: {
      documents: packs.reduce((s, p) => s + p.docs.length, 0),
      invalid: mappings.length,
      affectedPacks: Object.keys(summary).length,
      distinctOldIds: packsById.size,
      // a bare (pack-less) reference to one of these cannot be rewritten from the id alone
      oldIdsInSeveralPacks: [...packsById.values()].filter((v) => v.length > 1).length,
    },
    unreadPacks: packs.filter((p) => p.origin === 'unread-directory').map((p) => p.name),
    packs: summary,
    mappings,
  };
}

/** Tracked files that mention an affected id as a whole token, grouped by top-level area. */
export function referenceReport(manifest, root = ROOT) {
  const ids = new Set(manifest.mappings.map((m) => m.oldId));
  const files = execFileSync('git', ['ls-files', 'data', 'scripts', 'packs', 'tests', 'templates'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 })
    .split('\n').filter((f) => /\.(json|db|js|mjs|hbs)$/.test(f) && f !== MANIFEST_PATH);
  const areas = {}; const code = {};
  for (const file of files) {
    let count = 0;
    for (const token of fs.readFileSync(path.join(root, file), 'utf8').match(/[A-Za-z0-9_-]+/g) ?? []) if (ids.has(token)) count += 1;
    if (!count) continue;
    const area = file.split('/')[0];
    areas[area] ??= { files: 0, tokens: 0 }; areas[area].files += 1; areas[area].tokens += count;
    if (area === 'scripts') code[file] = count;
  }
  return { areas, runtimeCode: code };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const manifest = buildManifest(readPacks());
  const text = `${JSON.stringify(manifest, null, 1)}\n`;
  const file = path.join(ROOT, MANIFEST_PATH);
  if (process.argv.includes('--write')) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); }
  else if (process.argv.includes('--check') && (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text)) {
    console.error('compendium id map is stale; run with --write'); process.exit(1);
  }
  console.log(JSON.stringify({ totals: manifest.totals, unreadPacks: manifest.unreadPacks, packs: manifest.packs, references: referenceReport(manifest) }, null, 1));
}
