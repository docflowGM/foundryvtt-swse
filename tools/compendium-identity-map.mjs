#!/usr/bin/env node
/**
 * Compendium document-id migration: the frozen id map, the one-time source rewrite and its verification.
 *
 * data/migrations/compendium-id-map.json is history: it lists the 1,229 top-level documents whose `_id` was not Foundry's 16-character form
 * and the id each one now has. It is not regenerated. Only document ids and references to documents change; content keys (weapon identity
 * keys, species keys, effect ids, slugs, frozen audits) do not. Every rewrite is qualified by its pack or uses an id that exists in one pack.
 *
 *   node tools/compendium-identity-map.mjs --check   # exit 1 unless the sources match the map and no reference uses an old document id
 *   node tools/compendium-identity-map.mjs --apply   # idempotent; rewrites the hand-maintained sources (repository files only, never a world)
 *   node tools/compendium-identity-map.mjs --report  # data/migrations/compendium-id-reference-report.json
 *
 * Armor, equipment and weapon packs are generated (build-canonical-item-packs.mjs, build-weapon-production.mjs), so --apply leaves them alone.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { planPacks, parseNedb } from './release/pack-sources.mjs';
import { buildUniversalVehiclePackSources } from './build-universal-vehicle-pack-sources.mjs';
import { contentKeyOf, isFoundryId, nativeId, toPackDocument } from './lib/compendium-document-id.mjs';

export { isFoundryId, nativeId };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MANIFEST_PATH = 'data/migrations/compendium-id-map.json';
export const REPORT_PATH = 'data/migrations/compendium-id-reference-report.json';
const GENERATED_PACK = /^(armor|equipment|weapons)(-|$)/;
/** {pack, id} reference pairs: hand-maintained files whose objects name a pack next to the document id. */
export const PAIR_FILES = Object.freeze(['data/character-templates.json', 'data/nonheroic-templates.json']);
const UUID = /Compendium\.foundryvtt-swse\.([\w-]+)\.((?:Item|Actor)\.)?([\w-]+)/g;

export const loadMap = (root = ROOT) => JSON.parse(fs.readFileSync(path.join(root, MANIFEST_PATH), 'utf8'));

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

export function indexMap(map) {
  const byPack = new Map(); const packsOf = new Map();
  for (const m of map.mappings) {
    if (!byPack.has(m.pack)) byPack.set(m.pack, new Map());
    byPack.get(m.pack).set(m.oldId, m);
    packsOf.set(m.oldId, [...(packsOf.get(m.oldId) ?? []), m.pack]);
  }
  return { byPack, packsOf, newId: (pack, oldId) => byPack.get(pack)?.get(oldId)?.newId ?? null };
}

/** Problems between the map and the pack sources; empty when every mapped document exists once, under its new id, with its old id as provenance. */
export function verifyPacks(map, packs) {
  const problems = [];
  const { byPack } = indexMap(map);
  const newIds = new Set();
  for (const m of map.mappings) {
    if (nativeId(m.pack, m.oldId) !== m.newId) problems.push(`${m.pack}:${m.oldId}: the map does not follow the id scheme`);
    if (newIds.has(m.newId)) problems.push(`${m.newId}: assigned twice`);
    newIds.add(m.newId);
  }
  for (const pack of packs) {
    const byId = new Map();
    for (const doc of pack.docs) {
      if (!isFoundryId(doc._id)) problems.push(`${pack.name}:${doc._id}: not a valid Foundry document id`);
      if (byId.has(doc._id)) problems.push(`${pack.name}:${doc._id}: duplicate document`);
      byId.set(doc._id, doc);
    }
    const legacy = pack.docs.filter((d) => d.flags?.['foundryvtt-swse']?.legacyId);
    const mapped = byPack.get(pack.name) ?? new Map();
    for (const doc of legacy) if (mapped.get(contentKeyOf(doc))?.newId !== doc._id) problems.push(`${pack.name}:${doc._id}: legacyId ${contentKeyOf(doc)} is not in the map`);
    for (const m of mapped.values()) {
      const doc = byId.get(m.newId);
      if (!doc) problems.push(`${pack.name}:${m.oldId}: ${m.newId} is missing`);
      else if (contentKeyOf(doc) !== m.oldId || (doc.name ?? null) !== m.name || (doc.type ?? null) !== m.type) problems.push(`${pack.name}:${m.newId}: is not ${m.oldId} (${m.name})`);
    }
    if (map.packs[pack.name] && map.packs[pack.name].documents !== pack.docs.length) problems.push(`${pack.name}: ${pack.docs.length} documents, expected ${map.packs[pack.name].documents}`);
  }
  return problems;
}

const lsFiles = (root, dirs) => execFileSync('git', ['ls-files', ...dirs], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').filter((f) => f && fs.existsSync(path.join(root, f)));
// evidence and history name the ids that existed when they were written
const HISTORY = /^data\/(audits|audit|migrations)\//;
const runtimeFiles = (root) => lsFiles(root, ['data', 'packs', 'scripts', 'templates']).filter((f) => /\.(json|db|js|mjs|hbs)$/.test(f) && !HISTORY.test(f));

function walkPairs(node, visit) {
  if (Array.isArray(node)) { for (const v of node) walkPairs(v, visit); return; }
  if (!node || typeof node !== 'object') return;
  if (typeof node.pack === 'string' && typeof node.id === 'string' && node.pack.startsWith('foundryvtt-swse.')) visit(node, node.pack.slice('foundryvtt-swse.'.length));
  for (const v of Object.values(node)) walkPairs(v, visit);
}

/** References that still name an old document id where a document id is required. */
export function staleReferences(map, root = ROOT) {
  const { newId, packsOf } = indexMap(map);
  const stale = [];
  for (const file of runtimeFiles(root)) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    for (const [uuid, pack, , id] of text.matchAll(UUID)) if (newId(pack, id)) stale.push(`${file}: ${uuid}`);
  }
  for (const file of PAIR_FILES) walkPairs(JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')), (ref, pack) => { if (newId(pack, ref.id)) stale.push(`${file}: ${pack}/${ref.id}`); });
  // talent and talent-tree ids are opaque and exist in one pack each, so any remaining use inside a pack is a document reference
  const opaque = [...packsOf].filter(([, p]) => p.length === 1 && /^talent(s|_trees)$/.test(p[0])).map(([id]) => id);
  for (const file of lsFiles(root, ['packs']).filter((f) => f.endsWith('.db'))) {
    const text = fs.readFileSync(path.join(root, file), 'utf8').replace(/"legacyId":"[^"]*"/g, '');
    for (const id of opaque) if (text.includes(`"${id}"`)) stale.push(`${file}: ${id}`);
  }
  return stale;
}

/** One-time rewrite of the hand-maintained sources. Running it again changes nothing. */
export function apply(map, root = ROOT) {
  const { newId, packsOf } = indexMap(map);
  const opaque = [...packsOf].filter(([, p]) => p.length === 1 && /^talent(s|_trees)$/.test(p[0]));
  const changed = {};
  const write = (file, before, after, count) => { if (after !== before) { fs.writeFileSync(path.join(root, file), after); changed[file] = count; } };
  const rewriteUuids = (text, tally) => text.replace(UUID, (whole, pack, kind, id) => { const to = newId(pack, id); if (!to) return whole; tally.uuid = (tally.uuid ?? 0) + 1; return `Compendium.foundryvtt-swse.${pack}.${kind ?? ''}${to}`; });

  for (const file of lsFiles(root, ['packs']).filter((f) => f.endsWith('.db'))) {
    const pack = path.basename(file, '.db');
    if (GENERATED_PACK.test(pack)) continue;
    const before = fs.readFileSync(path.join(root, file), 'utf8'); const tally = {};
    let text = rewriteUuids(before, tally);
    text = text.split('\n').map((line) => {
      if (!line.trim()) return line;
      const mappedHere = newId(pack, JSON.parse(line)._id);
      let next = line;
      for (const [id, [target]] of opaque) {
        const parts = next.split(`"${id}"`);
        if (parts.length === 1) continue;
        next = parts.reduce((acc, part) => {
          if (/"(_id|legacyId)":$/.test(acc)) return `${acc}"${id}"${part}`;
          tally.reference = (tally.reference ?? 0) + 1;
          return `${acc}"${newId(target, id)}"${part}`;
        });
      }
      if (mappedHere) { tally.document = (tally.document ?? 0) + 1; next = JSON.stringify(toPackDocument(pack, JSON.parse(next))); }
      return next;
    }).join('\n');
    write(file, before, text, tally);
  }
  for (const file of lsFiles(root, ['data/nonheroic']).filter((f) => f.endsWith('.json'))) {
    const before = fs.readFileSync(path.join(root, file), 'utf8'); const tally = {};
    write(file, before, rewriteUuids(before, tally), tally);
  }
  for (const file of PAIR_FILES) {
    const before = fs.readFileSync(path.join(root, file), 'utf8'); const tally = {};
    const json = JSON.parse(before);
    const indent = /^\s*[{[]\r?\n( +)/.exec(before)?.[1].length ?? 0;
    const eol = before.endsWith('\n') ? '\n' : '';
    if (JSON.stringify(json, null, indent) + eol !== before) throw new Error(`${file}: formatting would not round-trip`);
    walkPairs(json, (ref, pack) => { const to = newId(pack, ref.id); if (to) { ref.id = to; tally.reference = (tally.reference ?? 0) + 1; } });
    write(file, before, JSON.stringify(json, null, indent) + eol, tally);
  }
  return changed;
}

/** How each remaining textual use of an old id is classified. First match wins; an unmatched field is listed for manual review. */
export const KEEP_RULES = Object.freeze([
  { rule: 'legacy id kept as provenance', test: (f, k) => k === 'legacyId' },
  { rule: 'weapon identity / production key', test: (f, k) => /identit(y|ies)|productionId|^identityKey$|phase3BIdentityKey|repoIdentityKey|canonicalProductionId/i.test(k) || /^data\/(canonical\/weapons|weapons\/canonical-weapon-registry)\.json$/.test(f) },
  { rule: 'canonical item key (the pack generator derives the document id)', test: (f, k) => /^data\/canonical\/(armor|equipment)\.json$/.test(f) && k === '_id' },
  { rule: 'effect, slug, tag or vehicle-component key', test: (f, k) => /implantEffectId|medicalUse|slug|^tags$|^traits$|modifiers|label|ammunition|^ranged|weaponLabel|rangedAttackLine|catalogId|combatActions/i.test(k) || /^data\/(implants|vehicle|combat|canonical\/vehicles|modifications|canonical\/droids)/.test(f) || /^packs\/(vehicles|droids)/.test(f) || /^scripts\/(domain\/vehicles|engine|items|dev)\//.test(f) },
  { rule: 'species key', test: (f, k) => /^(species|required|iconic|bonus_feat_for|packId|speciesId)$/.test(k) || /^data\/archetypes\.json$|^data\/species|^scripts\/(generation|utils)\//.test(f) || (/galactic-profiles/.test(f) && /^(sourceId|canonicalIdCandidate)$/.test(k)) },
  { rule: 'force content key', test: (f) => /^data\/(force-|forcepowers-|metadata\/force)/.test(f) },
  { rule: 'store description key', test: (f) => /^data\/store\//.test(f) },
  { rule: 'publication or authoring evidence', test: (f) => /^data\/(galactic-profiles|canonical\/(talents|feats)|feat-catalog|fixes|lightsaber-components|talent-granted)/.test(f) },
  { rule: 'starter-equipment content key', test: (f) => /^scripts\/apps\//.test(f) },
]);

export function referenceReport(map, root = ROOT) {
  const { packsOf } = indexMap(map);
  const kept = {}; const review = [];
  for (const file of runtimeFiles(root)) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    for (const m of text.matchAll(/["'`]([A-Za-z0-9_-]+)["'`]/g)) {
      if (!packsOf.has(m[1])) continue;
      const before = text.slice(Math.max(0, m.index - 4000), m.index);
      // the key this value belongs to; inside an array, the key of the array
      const key = /["']?([\w$]+)["']?\s*:\s*(?:\[(?:[^[\]{}]*))?$/.exec(before)?.[1] ?? '';
      const rule = KEEP_RULES.find((r) => r.test(file, key))?.rule;
      if (!rule) { review.push(`${file} ${key || '(literal)'}: ${m[1]}`); continue; }
      kept[rule] ??= { uses: 0, files: {} };
      kept[rule].uses += 1; kept[rule].files[file] = (kept[rule].files[file] ?? 0) + 1;
    }
  }
  return { schema: 1, note: 'GENERATED by tools/compendium-identity-map.mjs --report. Uses of a pre-migration id that were left unchanged because they are content keys, not document references.', kept, manualReview: [...new Set(review)].sort() };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const map = loadMap();
  if (process.argv.includes('--apply')) console.log(JSON.stringify(apply(map), null, 1));
  else if (process.argv.includes('--report')) { const r = referenceReport(map); fs.writeFileSync(path.join(ROOT, REPORT_PATH), `${JSON.stringify(r, null, 1)}\n`); console.log(Object.entries(r.kept).map(([k, v]) => `${v.uses} ${k}`).join('\n'), `\nmanual review: ${r.manualReview.length}`); }
  else {
    const problems = [...verifyPacks(map, readPacks()), ...staleReferences(map)];
    if (problems.length) { console.error(`${problems.length} compendium identity problem(s):\n${problems.slice(0, 30).join('\n')}`); process.exit(1); }
    console.log(`compendium identities verified: ${JSON.stringify(map.totals)}`);
  }
}
