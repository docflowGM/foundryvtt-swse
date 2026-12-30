#!/usr/bin/env node
// FC-024 follow-up: link published-NPC placeholder weapons to the equipment compendium (the project's weapon source authority).
//
// A published NPC weapon the importer could not resolve is stored as a PLACEHOLDER weapon Item (flags.foundryvtt-swse.placeholder === true,
// flags.foundryvtt-swse.unresolved === <printed name>) with no compendium source id. Weapon identity (scripts/items/weapon-runtime/canonical-identity.js)
// is resolved ONLY from the stamp or the compendium source id and never from a name, so such an Item has no weapon facts and can never be drawn.
//
// This tool links a placeholder ONLY when its printed name, after removing a trailing attack-option qualifier ("(with Rapid Shot)", "(*)", " *"),
// is the exact name of ONE compendium weapon that has a canonical identity (case/punctuation-insensitive; or the compendium's own "Noun, Modifier" inversion).
// Nothing is guessed: no fuzzy matching, no stat edits, the NPC's printed flat attack/damage flags are untouched. Everything else is reported as skipped.
//
// usage: node tools/npc-rebuild/link-npc-weapon-sources.mjs [--apply] [--manifest <path>]
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const NPC_PACKS = ['heroic', 'nonheroic', 'npc'];
export const REPAIR_ID = 'FC-024-npc-weapon-source-link';
const MOD = 'foundryvtt-swse';

const readLines = (rel) => readFileSync(path.join(ROOT, rel), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const stable = (v) => (Array.isArray(v) ? v.map(stable) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, stable(v[k])])) : v);
/** Key-order-independent fingerprint of an Item (the manifest records it before the edit; the test reverses the edit and compares). */
export const fingerprint = (item) => createHash('sha256').update(JSON.stringify(stable(item))).digest('hex');
const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
// trailing attack-option qualifiers only: "(with X)", "(*)", "(**)", "(* with X)", and a bare trailing "*"
const QUALIFIER = /\s*\(\s*(?:with\s[^()]*|\*+(?:\s*with\s[^()]*)?)\s*\)\s*$|\s*\*+\s*$/i;
export function printedBaseName(name) {
  let s = String(name ?? '').trim();
  for (let i = 0; i < 3; i++) { const n = s.replace(QUALIFIER, '').trim(); if (n === s) break; s = n; }
  return s;
}

// Printed-spelling variants of ONE weapon, each backed by the sourcebook text (OCR in /mnt/project-files):
//   "Vibro-Axe" (NPC records) = "Vibro-ax": Core Rulebook weapon table and description heading "Vibro-Ax" ("A vibro-ax requires two energy cells");
//   Galaxy at War prints the plural "vibro-axes". There is no separate weapon.
export const SPELLING_ALIASES = Object.freeze({ 'vibroaxe': 'vibroax' });

/** Builds the resolver from the real compendium and the canonical registry (no other source). */
export function buildWeaponLinkIndex() {
  const weapons = readLines('packs/weapons.db');
  const registry = JSON.parse(readFileSync(path.join(ROOT, 'data/weapons/canonical-weapon-registry.json'), 'utf8'));
  const idx = registry.productionIdIndex ?? {};
  const keys = new Set((registry.identities ?? []).map((i) => i.identityKey ?? i.key).filter(Boolean));
  const canonical = weapons.filter((w) => typeof idx[w._id] === 'string' && (keys.size === 0 || keys.has(idx[w._id])));
  const byNorm = new Map();       // exact (case/punctuation-insensitive) compendium names
  const byInversion = new Map();  // the compendium's own "Noun, Modifier" form <-> "Modifier Noun"
  const add = (map, k, w) => { if (!k) return; const arr = map.get(k) ?? []; if (!arr.includes(w)) arr.push(w); map.set(k, arr); };
  for (const w of canonical) {
    add(byNorm, norm(w.name), w);
    const m = /^([^,]+),\s*(.+)$/.exec(w.name);
    if (m) add(byInversion, norm(`${m[2]} ${m[1]}`), w);
  }
  return { byNorm, byInversion, identityOf: (w) => idx[w._id] };
}

/** @returns {{status:'linked'|'no-match'|'ambiguous', weapon?:object, base:string}} */
export function resolvePlaceholderWeapon(printedName, index) {
  const base = printedBaseName(printedName);
  const key = SPELLING_ALIASES[norm(base)] ?? norm(base);
  // an exact compendium name wins; the inverted form is consulted only when no exact name exists
  const hits = index.byNorm.get(key)?.length ? index.byNorm.get(key) : (index.byInversion.get(key) ?? []);
  if (!hits.length) return { status: 'no-match', base };
  if (hits.length > 1) return { status: 'ambiguous', base };
  return { status: 'linked', weapon: hits[0], base };
}

export const sourceIdOf = (w) => `Compendium.${MOD}.weapons.${w._id}`;

export function run({ apply = false } = {}) {
  const index = buildWeaponLinkIndex();
  const manifest = { repair: REPAIR_ID, counts: {}, linked: [], skipped: {} };
  for (const pack of NPC_PACKS) {
    const rel = `packs/${pack}.db`;
    const records = readLines(rel);
    let changed = 0;
    for (const rec of records) {
      for (const item of rec.items ?? []) {
        if (item.type !== 'weapon') continue;
        const f = item.flags?.[MOD];
        if (!f || f.placeholder !== true) continue;
        if (item.flags?.core?.sourceId) continue;
        const r = resolvePlaceholderWeapon(f.unresolved ?? item.name, index);
        if (r.status !== 'linked') { const k = `${pack}:${r.status}`; manifest.skipped[k] = (manifest.skipped[k] ?? 0) + 1; continue; }
        manifest.linked.push({ pack, actor: rec.name, actorId: rec._id, itemId: item._id, printedName: item.name, matched: r.weapon.name, sourceId: sourceIdOf(r.weapon), identityKey: index.identityOf(r.weapon), beforeSha256: fingerprint(item) });
        if (apply) {
          item.flags.core = { ...(item.flags.core ?? {}), sourceId: sourceIdOf(r.weapon) };
          item.flags[MOD] = { ...f, sourceLink: { repair: REPAIR_ID, previousUnresolved: f.unresolved ?? null, matchedName: r.weapon.name } };
          delete item.flags[MOD].placeholder;
          delete item.flags[MOD].unresolved;
          changed++;
        }
      }
    }
    manifest.counts[pack] = { records: records.length, linkedItems: manifest.linked.filter((x) => x.pack === pack).length };
    if (apply && changed) writeFileSync(path.join(ROOT, rel), records.map((r) => JSON.stringify(r)).join('\n') + '\n');
  }
  return manifest;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const apply = process.argv.includes('--apply');
  const mi = process.argv.indexOf('--manifest');
  const m = run({ apply });
  if (mi > 0) writeFileSync(process.argv[mi + 1], JSON.stringify(m, null, 1) + '\n');
  console.log(JSON.stringify({ apply, counts: m.counts, linked: m.linked.length, skipped: m.skipped }, null, 1));
  const names = {}; for (const l of m.linked) names[`${l.printedName} -> ${l.matched}`] = (names[`${l.printedName} -> ${l.matched}`] ?? 0) + 1;
  if (!apply) console.log(Object.entries(names).map(([k, v]) => `${v}\t${k}`).sort().join('\n'));
}
