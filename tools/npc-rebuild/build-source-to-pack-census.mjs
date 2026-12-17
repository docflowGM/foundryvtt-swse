#!/usr/bin/env node
/**
 * Phase A — NPC source-to-pack census (READ-ONLY with respect to packs/ and data/).
 *
 * Verifies the committed historical archives against NPC_AGGREGATION_CATALOG.json, extracts them
 * into an isolated scratch directory, builds one row per published source identity (stable key
 * independent of array order), joins grant ledgers, and reconciles against every Actor pack.
 *
 * Usage: node tools/npc-rebuild/build-source-to-pack-census.mjs --scratch <dir> [--out <dir>] [--check]
 * Output is deterministic (no timestamps). --check fails if committed output differs.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const ROOT = process.cwd();
const SCRATCH = path.resolve(opt('--scratch', path.join(process.env.TMPDIR || '/tmp', 'swse-npc-rebuild')));
const OUT = path.resolve(opt('--out', 'docs/audits/npc-reconstruction/aggregation'));
const CHECK = args.includes('--check');
const AUD = 'docs/audits/npc-reconstruction';

const sha256 = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const slug = (s) => String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const sortObj = (o) => Array.isArray(o) ? o.map(sortObj) : (o && typeof o === 'object') ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, sortObj(o[k])])) : o;

// ---------- 1. archives ----------
const catalog = readJson(`${AUD}/NPC_AGGREGATION_CATALOG.json`);
const ARCH = [
  { key: 'tranche04', file: `${AUD}/checkpoints/2026-12-07-phase3-tranche04/SWSE_NPC_Mechanical_Phase_3_Tranche_04_20261207_source_data.tar.gz`, flag: '-xzf' },
  { key: 'legacy', file: `${AUD}/checkpoints/2026-12-08-legacy-era-source-closeout/SWSE_NPC_Sourcebook_Audit_Through_Legacy_76_20261208.tar.xz`, flag: '-xJf' },
  { key: 'rolling', file: `${AUD}/checkpoints/2026-12-11-threats-48-deep-source-pass/SWSE_NPC_Rolling_Threats_48_Deep_Source_Checkpoint_20261211.tar.xz`, flag: '-xJf' },
  { key: 'core26', file: 'docs/audits/core26-npc-reconstruction/core26-gates08-15-source-bundle.tar.xz', flag: '-xJf' },
];
const archiveReport = [];
for (const a of ARCH) {
  const hash = sha256(a.file);
  const declared = (catalog.sourceBundles || []).find((b) => a.file.endsWith(b.archive));
  const dest = path.join(SCRATCH, a.key);
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  execFileSync('tar', [a.flag, a.file, '-C', dest]);
  const n = walk(dest).length;
  archiveReport.push({
    key: a.key, archive: a.file, sha256: hash,
    catalogSha256: declared?.sha256 ?? null,
    hashStatus: !declared?.sha256 ? 'NOT_DECLARED_IN_CATALOG' : (declared.sha256 === hash ? 'MATCH' : 'MISMATCH'),
    declaredCount: declared?.declaredCount ?? null, extractedFileCount: n,
  });
}
// Rolling archive has no archive-level hash anywhere in Git: verify member-by-member against its manifest.
{
  const rr = archiveReport.find((r) => r.key === 'rolling');
  const dir = path.join(SCRATCH, 'rolling');
  const man = readJson(`${AUD}/checkpoints/2026-12-11-threats-48-deep-source-pass/ROLLING_PACKAGE_MANIFEST_THREATS48_20261211.json`);
  const missing = []; const hashDiff = [];
  for (const f of man.files) {
    const fp = path.join(dir, f.path);
    if (!fs.existsSync(fp)) { missing.push(f.path); continue; }
    if (sha256(fp) !== f.sha256) hashDiff.push(f.path);
  }
  const listed = new Set(man.files.map((f) => f.path));
  rr.memberCheck = { manifestFiles: man.files.length, missing: missing.length, hashDiff: hashDiff.length, extractedNotInManifest: walk(dir).map((p) => path.relative(dir, p)).filter((p) => !listed.has(p)).sort() };
  rr.hashStatus = missing.length || hashDiff.length ? 'MEMBER_MISMATCH' : 'MEMBERS_MATCH_MANIFEST';
}
const bad = archiveReport.filter((r) => r.hashStatus.includes('MISMATCH'));
if (bad.length) { console.error('ARCHIVE HASH MISMATCH', bad); process.exit(2); }

// ---------- 2. source identities ----------
const T4 = path.join(SCRATCH, 'tranche04');
const heroicSrc = readJson(`${T4}/SWSE_NPC_Heroic_Rolling.json`).records;
const nonheroicSrc = readJson(`${T4}/SWSE_NPC_Nonheroic_Rolling.json`).records;
const droidLedger = readJson(`${T4}/SWSE_NPC_Excluded_Droid_Identity_Ledger.json`);
const textLine = (id) => (String(id ?? '').match(/textline(\d+)/) || [])[1] ?? null;

function baseKey(r) {
  const p = r.provenance;
  let k = `${p.bookId}|p${p.printedPage}|${slug(r.name)}`;
  if (r.sourceVariantSpecies) k += `|${slug(r.sourceVariantSpecies)}`;
  return k;
}
const raw = [...heroicSrc, ...nonheroicSrc];
const seen = new Map();
for (const r of raw) seen.set(baseKey(r), (seen.get(baseKey(r)) || 0) + 1);
const sources = raw.map((r) => {
  let key = baseKey(r);
  if (seen.get(key) > 1) key += `|tl${textLine(r.sourceCandidateId) ?? 'x'}`;
  return { r, key };
});
const keySet = new Set(sources.map((s) => s.key));
if (keySet.size !== sources.length) { console.error('sourceKey not unique'); process.exit(3); }

// ---------- 3. grant ledgers ----------
const ledgerFiles = [...walk(path.join(SCRATCH, 'rolling')), ...walk(path.join(SCRATCH, 'legacy'))]
  .filter((p) => p.endsWith('.json') && /Source_Grant_Ledger|source_ledger/.test(path.basename(p)));
const ledgerBySid = new Map(); const ledgerByTriple = new Map();
const ledgerFileSummaries = [];
for (const f of ledgerFiles.sort()) {
  let d; try { d = readJson(f); } catch { continue; }
  const recs = d.npcGrantRecords || [];
  if (!recs.length) continue;
  const rel = path.relative(SCRATCH, f);
  ledgerFileSummaries.push({ file: rel, records: recs.length });
  for (const g of recs) {
    const ref = { file: rel, ledgerRecords: recs.length, hasFeatClauses: (g.printedFeatClauses || []).length, hasTalentClauses: (g.printedTalentClauses || []).length, grantRefs: (g.sourceGrantReferences || []).length, reviewed: g.sourceReview?.printedFeatTalentClauses ?? null };
    const sid = g.sourceStatblockId;
    if (sid) { if (!ledgerBySid.has(sid)) ledgerBySid.set(sid, []); ledgerBySid.get(sid).push(ref); }
    const t = `${g.provenance?.bookId}|p${g.provenance?.printedPage}|${slug(g.name)}`;
    if (!ledgerByTriple.has(t)) ledgerByTriple.set(t, []); ledgerByTriple.get(t).push(ref);
  }
}

// ---------- 4. packs ----------
const PACKS = ['heroic', 'nonheroic', 'npc', 'beasts', 'droids'];
const packRows = {};
for (const p of PACKS) {
  packRows[p] = fs.readFileSync(`packs/${p}.db`, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
}
const droidNames = new Set(droidLedger.entries.map((e) => slug(e.name)));
const beastIds = new Set(packRows.beasts.map((r) => r._id));
const summarizePack = (pack, r) => {
  const raw = r.flags?.['foundryvtt-swse']?.import?.raw || {};
  const items = r.items || [];
  const byType = {}; for (const i of items) byType[i.type] = (byType[i.type] || 0) + 1;
  return {
    pack, id: r._id, name: r.name, type: r.type, isDroid: !!r.system?.isDroid,
    species: raw.Species ?? r.system?.race ?? null,
    classLevels: raw['Class Levels'] ?? null, nonheroicLevel: raw['Nonheroic Level'] ?? null,
    embeddedItems: items.length, embeddedItemTypes: sortObj(byType),
    calculationMode: r.system?.npcProfile?.calculationMode ?? null, mode: r.system?.npcProfile?.mode ?? null,
  };
};
const heroicPack = packRows.heroic.map((r) => summarizePack('heroic', r));
const nonheroicPack = packRows.nonheroic.map((r) => summarizePack('nonheroic', r));
const npcPack = packRows.npc.map((r) => summarizePack('npc', r));
const byName = new Map();
for (const r of [...heroicPack, ...nonheroicPack]) {
  const k = slug(r.name); if (!byName.has(k)) byName.set(k, []); byName.get(k).push(r);
}
// Alias pass (UNADJUDICATED suggestions only): normalise quotes, drop parentheticals and ", subtitle".
const aliasNorm = (n) => slug(String(n).replace(/[\u2018\u2019]/g, "'").replace(/\([^)]*\)/g, ' ').split(',')[0].replace(/^(captain|general|admiral|commander|senator|lieutenant|clone commander)\s+/i, ''));
const byAlias = new Map();
for (const r of [...heroicPack, ...nonheroicPack]) { const k = aliasNorm(r.name); if (!byAlias.has(k)) byAlias.set(k, []); byAlias.get(k).push(r); }
const npcById = new Map(npcPack.map((r) => [r.id, r]));

// npc.db relationship
const hIds = new Set(heroicPack.map((r) => r.id)); const nIds = new Set(nonheroicPack.map((r) => r.id));
const npcRel = {
  total: npcPack.length, inHeroic: npcPack.filter((r) => hIds.has(r.id)).length,
  inNonheroic: npcPack.filter((r) => nIds.has(r.id)).length,
  beastIds: npcPack.filter((r) => beastIds.has(r.id)).length,
  neither: npcPack.filter((r) => !hIds.has(r.id) && !nIds.has(r.id) && !beastIds.has(r.id)).length,
};

// ---------- 5. match ----------
const classSteps = (r) => (r.levels?.classBreakdown || []).map((c) => ({ className: c.className, levels: c.levels }));
const census = sources.map(({ r, key }) => {
  const p = r.provenance;
  const cands = (byName.get(slug(r.name)) || []).map((c) => ({ pack: c.pack, id: c.id, name: c.name, species: c.species }));
  const triple = `${p.bookId}|p${p.printedPage}|${slug(r.name)}`;
  const ledger = (r.sourceStatblockId && ledgerBySid.get(r.sourceStatblockId)) || ledgerByTriple.get(triple) || [];
  const tiers = ['discovery'];
  if (r.audit?.selectedPrintFieldsVerified || r.provenance?.evidence?.includes('selected_fields')) tiers.push('selected-fields');
  if (r.mechanicalEvidence && Object.keys(r.mechanicalEvidence).length) tiers.push('full-statblock');
  if (ledger.some((l) => l.hasFeatClauses + l.hasTalentClauses > 0)) tiers.push('grant-clauses');
  const blockers = [];
  if (!ledger.length) blockers.push('NO_GRANT_LEDGER_ENTRY');
  if (r.audit?.identityAndLevelStatus === 'print_verified_except_untrained_class_kind') blockers.push('ANOMALOUS_CLASS_KIND_UNTRAINED');
  if (r.subjectKind !== 'organic_or_cyborg') blockers.push(`SPECIAL_SUBJECT_KIND:${r.subjectKind}`);
  if (cands.length > 1) blockers.push('MULTIPLE_PACK_CANDIDATES');
  if ((seen.get(baseKey(r)) || 0) > 1) blockers.push('SAME_PAGE_NAME_VARIANT_DISAMBIGUATED');
  return {
    sourceKey: key, publication: p.bookTitle, bookId: p.bookId, printedPage: p.printedPage,
    printedName: r.name, sourceVariant: r.sourceVariantSpecies ?? null, sourceStatblockId: r.sourceStatblockId ?? null,
    sourceCandidateId: r.sourceCandidateId ?? null,
    classLine: p.sourceClassLine ?? null, challengeLevel: r.challengeLevel ?? null,
    levels: r.levels ? { heroic: r.levels.heroic, nonheroic: r.levels.nonheroic, total: r.levels.total } : null,
    classSteps: classSteps(r),
    actorCategory: r.subjectKind === 'organic_or_cyborg' ? r.category : 'special-unit',
    subjectKind: r.subjectKind,
    historicalEvidenceRefs: ledger.map((l) => l.file).sort(),
    evidenceTier: tiers[tiers.length - 1], evidenceTiersReached: tiers,
    currentPackCandidates: cands, packMatch: cands.length === 0 ? 'none' : cands.length === 1 ? 'exact-name' : 'ambiguous',
    aliasCandidates: cands.length ? [] : (byAlias.get(aliasNorm(r.name)) || []).map((c) => ({ pack: c.pack, id: c.id, name: c.name, status: 'UNADJUDICATED_ALIAS_CANDIDATE' })),
    selectionClaims: [], exceptionClaims: [], blockers: blockers.sort(),
    certification: { source: 'pending', identity: 'pending', ownership: 'pending', v2Offline: 'pending', foundryRuntime: 'pending' },
  };
}).sort((a, b) => a.sourceKey < b.sourceKey ? -1 : 1);

// category conflict: source heroic vs pack nonheroic etc.
for (const c of census) {
  const cats = new Set(c.currentPackCandidates.map((p) => p.pack));
  if (c.packMatch !== 'none' && c.actorCategory !== 'special-unit' && !cats.has(c.actorCategory)) c.blockers.push('PACK_CATEGORY_DIFFERS_FROM_SOURCE');
  c.blockers.sort();
}

// ---------- 6. pack-record fates ----------
const matchedPackIds = new Map();
for (const c of census) for (const p of c.currentPackCandidates) { if (!matchedPackIds.has(p.id)) matchedPackIds.set(p.id, []); matchedPackIds.get(p.id).push(c.sourceKey); }
const packFates = [];
for (const r of [...heroicPack, ...nonheroicPack]) {
  const srcs = matchedPackIds.get(r.id) || [];
  let fate, reason;
  if (srcs.length) { fate = 'matched'; reason = srcs.length > 1 ? 'exact-name match to multiple same-name source identities (homonyms)' : 'exact normalized name match'; }
  else if (r.isDroid || droidNames.has(slug(r.name))) { fate = 'excluded-droid'; reason = r.isDroid ? 'system.isDroid true' : 'name in Excluded Droid Identity Ledger'; }
  else { fate = 'orphan-unmatched'; reason = 'no exact-name published source identity in the 559 census; preserved, not deleted (historical/homebrew/alias/unknown pending adjudication)'; }
  packFates.push({ pack: r.pack, id: r.id, name: r.name, species: r.species, classLevels: r.classLevels, embeddedItems: r.embeddedItems, fate, reason, sourceKeys: srcs.sort(), inNpcPack: npcById.has(r.id) });
}
packFates.sort((a, b) => (a.pack + a.name + a.id) < (b.pack + b.name + b.id) ? -1 : 1);
const fateCounts = {};
for (const f of packFates) { const k = `${f.pack}:${f.fate}`; fateCounts[k] = (fateCounts[k] || 0) + 1; }

// droids / beasts boundary
const droidPack = packRows.droids.map((r) => ({ id: r._id, name: r.name, type: r.type }));
const beastPack = packRows.beasts.map((r) => ({ id: r._id, name: r.name }));
const sourceUnmatched = census.filter((c) => c.packMatch === 'none');
const droidIdentityNames = droidLedger.entries.map((e) => ({ name: e.name, sourceStatblockId: e.sourceStatblockId ?? null }));

// ---------- 7. reconciliation with historical counts ----------
const byBook = {};
for (const c of census) { byBook[c.bookId] ||= { total: 0, heroic: 0, nonheroic: 0, matched: 0, unmatched: 0, ambiguous: 0 }; const b = byBook[c.bookId]; b.total++; b[c.actorCategory === 'nonheroic' ? 'nonheroic' : 'heroic']++; b[c.packMatch === 'exact-name' ? 'matched' : c.packMatch === 'none' ? 'unmatched' : 'ambiguous']++; }
const summary = {
  schema: 'swse-npc-source-to-pack-census/1',
  baseline: { archives: archiveReport.map(({ key, sha256, hashStatus, declaredCount, extractedFileCount, memberCheck }) => ({ key, sha256, hashStatus, declaredCount, extractedFileCount, memberCheck })) },
  sourceIdentities: { total: census.length, heroic: census.filter((c) => c.actorCategory === 'heroic').length, nonheroic: census.filter((c) => c.actorCategory === 'nonheroic').length, specialUnit: census.filter((c) => c.actorCategory === 'special-unit').length, historicalBaseline: catalog.historicalCensus, excludedDroidIdentities: droidLedger.entries.length },
  packs: { heroic: heroicPack.length, nonheroic: nonheroicPack.length, npc: npcPack.length, beasts: beastPack.length, droids: droidPack.length, npcPackRelation: npcRel },
  matching: { exactName: census.filter((c) => c.packMatch === 'exact-name').length, ambiguous: census.filter((c) => c.packMatch === 'ambiguous').length, sourceWithoutPackCandidate: sourceUnmatched.length, unmatchedWithAliasCandidate: sourceUnmatched.filter((c) => c.aliasCandidates.length).length },
  packFates: fateCounts, byBook: sortObj(byBook),
  ledgerFiles: ledgerFileSummaries.length, ledgerCoveredIdentities: census.filter((c) => c.historicalEvidenceRefs.length).length,
};

// ---------- 8. write ----------
const files = {};
files['ALL_NPC_SOURCE_TO_PACK_CENSUS.json'] = JSON.stringify(sortObj({ summary, sources: census, packRecordFates: packFates, droidBoundary: { sourceDroidIdentities: droidIdentityNames, droidPackRecords: droidPack }, beastBoundary: { beastPackRecords: beastPack } }), null, 1) + '\n';
const q = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
files['ALL_NPC_SOURCE_TO_PACK_CENSUS.csv'] = ['sourceKey,publication,printedPage,printedName,variant,category,heroicLevels,nonheroicLevels,evidenceTier,packMatch,packCandidates,blockers',
  ...census.map((c) => [c.sourceKey, c.publication, c.printedPage, c.printedName, c.sourceVariant, c.actorCategory, c.levels?.heroic, c.levels?.nonheroic, c.evidenceTier, c.packMatch, c.currentPackCandidates.map((p) => `${p.pack}:${p.id}`).join(';'), c.blockers.join(';')].map(q).join(','))].join('\n') + '\n';
files['NPC_SOURCE_EVIDENCE_TIERS.json'] = JSON.stringify(sortObj(Object.fromEntries(census.map((c) => [c.sourceKey, { highest: c.evidenceTier, reached: c.evidenceTiersReached, ledgers: c.historicalEvidenceRefs }]))), null, 1) + '\n';
const gap = {
  schema: 'swse-npc-gap-ledger/1',
  sourceWithoutPackCandidate: sourceUnmatched.map((c) => ({ sourceKey: c.sourceKey, printedName: c.printedName, publication: c.publication, category: c.actorCategory })),
  sourceNoGrantLedger: census.filter((c) => c.blockers.includes('NO_GRANT_LEDGER_ENTRY')).map((c) => c.sourceKey),
  ambiguousPackCandidates: census.filter((c) => c.packMatch === 'ambiguous').map((c) => c.sourceKey),
  categoryMismatch: census.filter((c) => c.blockers.includes('PACK_CATEGORY_DIFFERS_FROM_SOURCE')).map((c) => c.sourceKey),
  specialUnits: census.filter((c) => c.actorCategory === 'special-unit' || c.blockers.some((b) => b.startsWith('ANOMALOUS'))).map((c) => ({ sourceKey: c.sourceKey, subjectKind: c.subjectKind, blockers: c.blockers })),
  orphanPackRecords: packFates.filter((f) => f.fate === 'orphan-unmatched').map((f) => ({ pack: f.pack, id: f.id, name: f.name })),
  unrecoveredLibraryZips: catalog.unavailableLibraryBinaries,
  privateSourceAuthority: 'Sourcebook PDFs/TXT are owner-private; source checks requiring them remain pending, not passing.',
};
files['NPC_GAP_LEDGER.json'] = JSON.stringify(sortObj(gap), null, 1) + '\n';
files['NPC_PACK_ID_UUID_MIGRATION_MAP.json'] = JSON.stringify(sortObj({ schema: 'swse-npc-pack-id-map/1', status: 'PHASE_A_BASELINE__old-ids-only__new-ids-assigned-in-Phase-D', entries: packFates.map((f) => ({ oldUuid: `Compendium.foundryvtt-swse.${f.pack}.Actor.${f.id}`, oldPack: f.pack, oldId: f.id, name: f.name, fate: f.fate, sourceKeys: f.sourceKeys, newId: null })) }), null, 1) + '\n';
const homonyms = Object.entries(census.reduce((m, c) => ((m[slug(c.printedName)] ||= []).push(c), m), {})).filter(([, v]) => v.length > 1);
files['NPC_SOURCE_CONFLICTS.md'] = [
  '# NPC source conflicts and census discrepancies (Phase A, generated)', '',
  `Generated by \`tools/npc-rebuild/build-source-to-pack-census.mjs\`. Deterministic; no timestamps.`, '',
  '## Archive verification', '', '| archive | sha256 | catalog check | declared | extracted |', '|---|---|---|---|---|',
  ...archiveReport.map((a) => `| ${a.key} | \`${a.sha256.slice(0, 16)}…\` | ${a.hashStatus} | ${a.declaredCount ?? 'n/a'} | ${a.extractedFileCount} |`), '',
  '## Counts', '', `- Source identities: ${summary.sourceIdentities.total} (heroic ${summary.sourceIdentities.heroic}, nonheroic ${summary.sourceIdentities.nonheroic}, special-unit ${summary.sourceIdentities.specialUnit}); historical baseline 559 (482/77).`,
  `- Pack records: heroic ${heroicPack.length}, nonheroic ${nonheroicPack.length}, npc ${npcPack.length} (= heroic ${npcRel.inHeroic} + nonheroic ${npcRel.inNonheroic} + beast ids ${npcRel.beastIds}; unexplained ${npcRel.neither}), beasts ${beastPack.length}, droids ${droidPack.length}.`,
  `- Exact-name pack matches: ${summary.matching.exactName}; ambiguous: ${summary.matching.ambiguous}; source identities with no pack candidate: ${summary.matching.sourceWithoutPackCandidate}.`,
  `- Pack record fates: ${Object.entries(fateCounts).map(([k, v]) => `${k}=${v}`).join(', ')}.`, '',
  '`npc.db` is not an independent population: it is the union of heroic, nonheroic and beast ids (see above); it must be regenerated from the canonical dataset, never edited separately.', '',
  '## Same-name source identities (homonyms; never merged)', '', ...homonyms.map(([, v]) => `- **${v[0].printedName}**: ${v.map((c) => `\`${c.sourceKey}\``).join(', ')}`), '',
  '## Category conflicts (source category differs from pack that holds the same-name record)', '', ...gap.categoryMismatch.map((k) => `- \`${k}\``), '',
  '## Special units / anomalies', '', ...gap.specialUnits.map((s) => `- \`${s.sourceKey}\` — ${s.subjectKind}; ${s.blockers.join(', ')}`), '',
  '## Unrecoverable historical Library ZIPs (names only; bytes are not in Git)', '', ...catalog.unavailableLibraryBinaries.map((z) => `- ${z}`), '',
  'Private sourcebook PDFs are not in Git; checks that need them are `pending`.', '',
].join('\n');

fs.mkdirSync(OUT, { recursive: true });
let drift = 0;
for (const [name, content] of Object.entries(files)) {
  const p = path.join(OUT, name);
  if (CHECK) { if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== content) { console.error('DRIFT', name); drift++; } }
  else fs.writeFileSync(p, content);
}
console.log(JSON.stringify(summary, null, 1));
if (CHECK && drift) process.exit(1);
