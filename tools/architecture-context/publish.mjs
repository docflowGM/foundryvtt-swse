/**
 * Permanent architecture snapshot: docs/architecture/generated/.
 *
 * Derived entirely from the existing census (graph.mjs/loadCensus), the repository skeleton and the Doctor; this module
 * scans nothing itself except the Git index (tree identity). Output is deterministic (no timestamps or HEAD hashes inside
 * artifacts) so republishing an unchanged tree rewrites nothing. The generated directory is excluded from the census,
 * skeleton and freshness fingerprint, so publishing cannot invalidate the graph it describes.
 * Never commits, pushes, repairs or deletes code.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { GENERATED_DIR, inGenerated, hashFile } from './skeleton.mjs';
import { doctorGraph } from './doctor.mjs';
import { acornAvailable } from './esm-analysis.mjs';

export const PUBLISH_SCHEMA = 'swse.architecture-context.publish/1';
export const ARTIFACTS = [
  'README.md', 'repository-skeleton.md', 'repository-skeleton.json', 'repository-dependency-graph.json',
  'repository-dependency-map.md', 'repository-dependency-map.mmd', 'architecture-doctor.json', 'architecture-changes.md',
];
const MANIFEST = 'architecture-index-manifest.json';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const sha256 = data => crypto.createHash('sha256').update(data).digest('hex');
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const git = (repo, ...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', maxBuffer: 80_000_000, stdio: ['ignore', 'pipe', 'pipe'] });
const nul = s => s.split('\0').filter(Boolean);
const EXCL = ['--', '.', `:(exclude)${GENERATED_DIR}`];

/** Digest of the generator and its rules: census generator + this tool. A change makes published output possibly different. */
export function generatorDigest(repo) {
  const files = [];
  for (const dir of ['tools/architecture-census', 'tools/architecture-context']) {
    const full = path.join(repo, dir);
    if (!fs.existsSync(full)) continue;
    for (const n of fs.readdirSync(full).filter(f => /\.(mjs|js|json)$/.test(f)).sort()) files.push(`${dir}/${n}`);
  }
  const h = crypto.createHash('sha256');
  for (const f of files) h.update(f).update('\0').update(fs.readFileSync(path.join(repo, f))).update('\0');
  return h.digest('hex');
}

const areaOf = p => (p.startsWith('data/audits/') ? 'data/audits' : p.includes('/') ? p.split('/')[0] : '(root)');

/** Source-tree identity independent of commit SHA: tracked blobs (index, overlaid with working-file bytes), generated dir excluded. */
export function sourceTree(repo) {
  const entries = new Map();
  for (const e of nul(git(repo, 'ls-files', '--stage', '-z', ...EXCL))) {
    const m = e.match(/^(\d{6}) ([0-9a-f]{40,64}) (\d)\t([\s\S]+)$/);
    if (m && m[3] === '0' && m[1] !== '160000') entries.set(m[4], { mode: m[1], oid: m[2] });
  }
  const deleted = new Set(nul(git(repo, 'ls-files', '-d', '-z', ...EXCL)));
  for (const p of nul(git(repo, 'ls-files', '-m', '-z', ...EXCL))) {
    if (deleted.has(p) || !entries.has(p)) continue;
    const id = hashFile(path.join(repo, p));
    if (id) entries.get(p).oid = id;
  }
  for (const p of deleted) entries.delete(p);
  const rows = [...entries.keys()].sort(cmp);
  const total = crypto.createHash('sha256');
  const areas = new Map();
  for (const p of rows) {
    const line = `${entries.get(p).mode} ${entries.get(p).oid} ${p}\n`;
    total.update(line);
    const a = areaOf(p);
    if (!areas.has(a)) areas.set(a, crypto.createHash('sha256'));
    areas.get(a).update(line);
  }
  const porcelain = git(repo, 'status', '--porcelain', '--untracked-files=all', ...EXCL).trim();
  const untracked = nul(git(repo, 'ls-files', '-o', '--exclude-standard', '-z', ...EXCL)).length;
  return {
    treeDigest: total.digest('hex'), files: rows.length,
    areaDigests: Object.fromEntries([...areas].sort((a, b) => cmp(a[0], b[0])).map(([k, v]) => [k, v.digest('hex')])),
    state: porcelain ? 'dirty-working-tree' : 'committed', untrackedExcluded: untracked,
    rowDigest: rows, // internal: path -> mode/oid for cross-checks
    entries,
  };
}

const jsonLines = (head, key, rows) => `${JSON.stringify(head).slice(0, -1)},\n"${key}": [\n${rows.map(r => JSON.stringify(r)).join(',\n')}\n]}\n`;

function buildSkeletonJson(skeleton, tree) {
  const files = skeleton.files.filter(f => f.tracked && !f.untracked && !inGenerated(f.path) && f.type !== 'submodule-directory');
  const rows = files.map(f => [f.path, f.bytes, f.type, f.gitMode, f.contentId, f.domain, f.role, f.reachability]);
  const dirs = new Map([['', { files: 0, bytes: 0 }]]);
  for (const f of files) {
    let d = f.parent;
    for (;;) { if (!dirs.has(d)) dirs.set(d, { files: 0, bytes: 0 }); const o = dirs.get(d); o.files++; o.bytes += f.bytes; if (!d) break; d = d.includes('/') ? d.slice(0, d.lastIndexOf('/')) : ''; }
  }
  const dirRows = [...dirs].sort((a, b) => cmp(a[0], b[0])).map(([p, o]) => [p, o.files, o.bytes]);
  const text = jsonLines({
    schema: 'swse.architecture-context.published-skeleton/1',
    scope: 'Git-tracked files present in the working tree; nonignored untracked files and ignored files are excluded; docs/architecture/generated is excluded.',
    sourceTreeDigest: tree.treeDigest,
    fileColumns: ['path', 'bytes', 'type', 'gitMode', 'contentId', 'domain', 'role', 'reachability'],
    directoryColumns: ['path', 'files', 'bytes'],
    totals: { files: rows.length, directories: dirRows.length, bytes: files.reduce((s, f) => s + f.bytes, 0) },
  }, 'files', rows).replace(/\]\}\n$/, `],\n"directories": [\n${dirRows.map(r => JSON.stringify(r)).join(',\n')}\n]}\n`);
  return { text, files, rows, dirRows };
}

// Evidence classes: how much each edge kind proves. Heuristic kinds are never presented as verified runtime calls.
const kindClass = k => (k.startsWith('import:') ? 'static-import-literal'
  : k === 'template-reference' ? 'static-template-literal'
    : k === 'test-import' ? 'test-association'
      : k === 'source-string-reference' ? 'string-reference-lead'
        : k.startsWith('ui-action-candidate') ? 'ui-action-heuristic-lead' : 'other');

function buildGraphJson(graph, tree) {
  const nodes = graph.registry.map(r => r.path).sort(cmp);
  const index = new Map(nodes.map((p, i) => [p, i]));
  const kinds = [...new Set(graph.edges.map(e => e.kind))].sort(cmp);
  const kindIndex = new Map(kinds.map((k, i) => [k, i]));
  const edges = graph.edges.map(e => [index.get(e.from), index.get(e.to), kindIndex.get(e.kind)]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  const text = jsonLines({
    schema: 'swse.architecture-context.published-dependency-graph/1',
    evidence: 'Static census evidence. Edges are references found in source/data text, NOT verified runtime calls. See kindClasses; *-lead and *-heuristic kinds are weaker evidence.',
    sourceTreeDigest: tree.treeDigest, nodeCount: nodes.length, edgeCount: edges.length,
    edgeColumns: ['fromNodeIndex', 'toNodeIndex', 'kindIndex'],
    kinds, kindClasses: Object.fromEntries(kinds.map(k => [k, kindClass(k)])),
    nodes,
  }, 'edges', edges);
  return { text, nodes, kinds, edges };
}

function buildDoctorJson(graph, repo, tree) {
  const result = doctorGraph(graph, { repo });
  const findings = result.findings.map(f => { const { id, ...rest } = f; return rest; });
  const text = jsonLines({
    schema: 'swse.architecture-context.published-doctor/1', evidence: result.evidence, safety: result.safety,
    sourceTreeDigest: tree.treeDigest,
    summary: { ...result.summary, safeFixes: result.summary.safeFixes },
    byClassification: findings.reduce((o, f) => { const k = f.classification || 'unclassified'; o[k] = (o[k] || 0) + 1; return o; }, {}),
  }, 'findings', findings);
  return { text, findings, summary: result.summary };
}

const SECTIONS = [
  ['Actor core and derived-stat authorities', ['actor-core', 'abilities-effects', 'classes', 'species', 'rolls', 'houserules']],
  ['Progression and character creation', ['progression', 'mentor-suggestion']],
  ['Skills, feats, talents and Force', ['skills', 'feats', 'talents', 'force']],
  ['Combat and equipment', ['combat', 'equipment', 'customization']],
  ['Droids, NPCs and vehicles', ['droids', 'npc-followers', 'vehicles', 'galactic-profiles']],
  ['Economy and transactions', ['store-economy']],
  ['Holopad, Holonet, chat and GM applications', ['ui-shell', 'holonet', 'chat', 'games']],
  ['Game data, compendiums and registries', ['data-registries', 'compendium-packs', 'assets', 'localization']],
  ['Governance, permissions, settings and mutation boundaries', ['governance', 'infrastructure', 'settings-config', 'compat-patches', 'migration']],
  ['Tests, tooling and documentation', ['testing', 'dev-tooling', 'documentation', 'repo-config']],
];

function contractLinks(repo, domain) {
  const dir = path.join(repo, 'docs/architecture/v2-contracts');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith(`-${domain}.md`)).sort().map(f => `docs/architecture/v2-contracts/${f}`);
}

function buildMaps(repo, graph, skeletonBuild, tree) {
  const byDomain = {};
  for (const f of skeletonBuild.files) byDomain[f.domain || 'not-in-census'] = (byDomain[f.domain || 'not-in-census'] || 0) + 1;
  const domainOf = new Map(graph.registry.map(r => [r.path, r.primarySystem]));
  const dom = {};
  const inboundCount = new Map();
  for (const e of graph.edges) {
    if (!e.kind.startsWith('import:')) continue;
    inboundCount.set(e.to, (inboundCount.get(e.to) || 0) + 1);
    const a = domainOf.get(e.from), b = domainOf.get(e.to);
    if (!a || !b || a === b) continue;
    if (/^(tests|tools)\//.test(e.from)) continue;
    const k = `${a}\t${b}`; dom[k] = (dom[k] || 0) + 1;
  }
  const known = new Set(SECTIONS.flatMap(s => s[1]));
  const sections = [...SECTIONS, ['Other / unmapped domains', Object.keys(byDomain).filter(d => !known.has(d)).sort(cmp)]];
  const md = ['# SWSE Repository Dependency Map', '',
    `Source tree digest: \`${tree.treeDigest.slice(0, 16)}…\`. Static census evidence over tracked files; counts are static import edges between runtime modules (tests and tools excluded). This is a navigation aid, not runtime proof and not a substitute for the V2 contracts or the source.`, '',
    'Full detail: `repository-dependency-graph.json`; diagram: `repository-dependency-map.mmd`; contracts: `docs/architecture/v2-contracts/`.', ''];
  for (const [title, domains] of sections) {
    const present = domains.filter(d => byDomain[d]);
    if (!present.length) continue;
    md.push(`## ${title}`, '', '| Domain | Tracked files | Top outbound domains (static import edges) | Most imported modules | V2 contract |', '|---|---:|---|---|---|');
    for (const d of present) {
      const out = Object.entries(dom).filter(([k]) => k.startsWith(d + '\t')).map(([k, v]) => [k.split('\t')[1], v]).sort((a, b) => b[1] - a[1] || cmp(a[0], b[0])).slice(0, 4).map(([n, v]) => `${n} (${v})`).join(', ') || '—';
      const top = graph.registry.filter(r => r.primarySystem === d && /^scripts\//.test(r.path)).map(r => [r.path, inboundCount.get(r.path) || 0]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1] || cmp(a[0], b[0])).slice(0, 3).map(([p, n]) => `\`${p}\` (${n})`).join('<br>') || '—';
      const links = contractLinks(repo, d).map(l => `\`${l}\``).join('<br>') || '—';
      md.push(`| ${d} | ${byDomain[d]} | ${out} | ${top} | ${links} |`);
    }
    md.push('');
  }
  const notInCensus = byDomain['not-in-census'] || 0;
  md.push('## Files outside the census', '', `${notInCensus} tracked files carry no census domain (non-source assets and generated data). They are in the skeleton but have no domain label.`, '');
  const weights = Object.entries(dom).map(([k, v]) => { const [a, b] = k.split('\t'); return [a, b, v]; }).sort((x, y) => y[2] - x[2] || cmp(x[0], y[0]) || cmp(x[1], y[1])).slice(0, 45);
  const id = d => d.replace(/[^A-Za-z0-9]/g, '_');
  const mmd = ['%% SWSE domain dependency overview: top 45 domain-to-domain static import weights (tests and tools excluded).', `%% sourceTreeDigest ${tree.treeDigest}`, 'flowchart LR'];
  const used = new Set(weights.flatMap(w => [w[0], w[1]]));
  for (const d of [...used].sort(cmp)) mmd.push(`  ${id(d)}["${d} (${byDomain[d] || 0})"]`);
  for (const [a, b, v] of weights) mmd.push(`  ${id(a)} -->|${v}| ${id(b)}`);
  return { map: md.join('\n') + '\n', mmd: mmd.join('\n') + '\n' };
}

function buildSkeletonMd(sk, tree, graphBuild) {
  const top = {}; for (const f of sk.files) { const t = f.path.includes('/') ? f.path.split('/')[0] : '(root)'; top[t] = (top[t] || 0) + 1; }
  const dom = {}; for (const f of sk.files) dom[f.domain || 'not-in-census'] = (dom[f.domain || 'not-in-census'] || 0) + 1;
  const lines = ['# SWSE Repository Skeleton (published)', '',
    `- Source tree digest: \`${tree.treeDigest}\``, `- Tracked files: **${sk.files.length}**; directories: **${sk.dirRows.length}**; graph nodes: **${graphBuild.nodes.length}**; graph edges: **${graphBuild.edges.length}**`,
    '- Scope: Git-tracked files only. Untracked/ignored files and this generated directory are excluded.',
    '- Complete per-file inventory: `repository-skeleton.json` (columnar, one row per file).', '',
    '## Top-level areas', '', '| Area | Files |', '|---|---:|',
    ...Object.entries(top).sort((a, b) => b[1] - a[1] || cmp(a[0], b[0])).map(([k, v]) => `| \`${k}\` | ${v} |`), '',
    '## Census domains', '', '| Domain | Files |', '|---|---:|',
    ...Object.entries(dom).sort((a, b) => b[1] - a[1] || cmp(a[0], b[0])).map(([k, v]) => `| ${k} | ${v} |`), '',
    '## Directory tree (depth ≤ 3, file counts include subdirectories)', '', '```'];
  for (const [p, files] of sk.dirRows.map(r => [r[0], r[1]])) {
    if (!p) continue; const depth = p.split('/').length; if (depth > 3) continue;
    lines.push(`${'  '.repeat(depth - 1)}${p.split('/').at(-1)}/  (${files})`);
  }
  lines.push('```', '');
  return lines.join('\n');
}

const README = `# Generated architecture snapshot

Written by \`node tools/architecture-context/cli.mjs publish\`; verified by \`publish --check\`. Do not edit by hand.

| File | Purpose |
|---|---|
| \`repository-skeleton.md\` / \`.json\` | Tracked-file inventory: location, size, content id, census domain |
| \`repository-dependency-graph.json\` | Full static dependency graph with evidence classes (\`kindClasses\`) |
| \`repository-dependency-map.md\` / \`.mmd\` | Subsystem overview and Mermaid diagram |
| \`architecture-doctor.json\` | Doctor findings (static leads, not proof; never auto-repaired) |
| \`architecture-changes.md\` | Differences from the previously published snapshot |
| \`architecture-index-manifest.json\` | Source tree digest, generator digest, totals, artifact hashes |

- The snapshot describes the tracked source tree identified by \`sourceTreeDigest\`, not a commit SHA, so committing it does not make it stale.
- This directory is excluded from the census, skeleton and freshness fingerprint.
- It is a navigation aid. The source code, the V2 contracts and runtime behaviour remain authoritative; findings are leads, never permission to delete code.
`;

function readPrevious(repo) {
  const dir = path.join(repo, GENERATED_DIR);
  const read = n => { try { return fs.readFileSync(path.join(dir, n), 'utf8'); } catch { return null; } };
  const parse = t => { try { return t ? JSON.parse(t) : null; } catch { return null; } };
  return { skeleton: parse(read('repository-skeleton.json')), graph: parse(read('repository-dependency-graph.json')), doctor: parse(read('architecture-doctor.json')), manifest: parse(read(MANIFEST)) };
}

function buildChanges(prev, cur, tree) {
  const L = ['# Architecture changes since the previous published snapshot', ''];
  if (!prev.skeleton || !prev.manifest) {
    return [...L, `Initial snapshot. Source tree digest \`${tree.treeDigest}\`.`, '',
      `- Tracked files: ${cur.sk.files.length}; directories: ${cur.sk.dirRows.length}; graph nodes: ${cur.gr.nodes.length}; edges: ${cur.gr.edges.length}; Doctor findings: ${cur.dr.findings.length}.`, ''].join('\n');
  }
  const cap = (arr, n = 60) => arr.slice(0, n).map(x => `- ${x}`).concat(arr.length > n ? [`- … ${arr.length - n} more`] : []);
  const pf = new Map(prev.skeleton.files.map(r => [r[0], r])), cf = new Map(cur.sk.rows.map(r => [r[0], r]));
  const added = [...cf.keys()].filter(p => !pf.has(p)).sort(cmp), removed = [...pf.keys()].filter(p => !cf.has(p)).sort(cmp);
  const modified = [...cf.keys()].filter(p => pf.has(p) && pf.get(p)[4] !== cf.get(p)[4]).sort(cmp);
  const byId = new Map(); for (const p of added) { const id = cf.get(p)[4]; if (!byId.has(id)) byId.set(id, []); byId.get(id).push(p); }
  const moves = []; const movedFrom = new Set(), movedTo = new Set();
  for (const p of removed) { const id = pf.get(p)[4]; const t = byId.get(id); if (id && t && t.length === 1 && removed.filter(q => pf.get(q)[4] === id).length === 1) { moves.push(`\`${p}\` → \`${t[0]}\` (identical content id)`); movedFrom.add(p); movedTo.add(t[0]); } }
  const pd = new Set(prev.skeleton.directories.map(r => r[0])), cd = new Set(cur.sk.dirRows.map(r => r[0]));
  const edgeKey = (g, e) => `${g.nodes[e[0]]} -> ${g.nodes[e[1]]} [${g.kinds[e[2]]}]`;
  const pe = new Set(prev.graph.edges.map(e => edgeKey(prev.graph, e))), ce = new Set(cur.gr.edges.map(e => edgeKey(cur.gr, e)));
  const eAdd = [...ce].filter(k => !pe.has(k)).sort(cmp), eDel = [...pe].filter(k => !ce.has(k)).sort(cmp);
  const fk = f => `${f.kind} ${f.file}${f.line ? ':' + f.line : ''} ${f.symbol || f.specifier || ''}`.trim();
  const pdk = new Set((prev.doctor?.findings || []).map(fk)), cdk = new Set(cur.dr.findings.map(fk));
  const newF = [...cdk].filter(k => !pdk.has(k)).sort(cmp), goneF = [...pdk].filter(k => !cdk.has(k)).sort(cmp);
  L.push(`Previous source tree \`${prev.manifest.source.treeDigest.slice(0, 16)}…\` → \`${tree.treeDigest.slice(0, 16)}…\``, '',
    `| Change | Count |`, '|---|---:|', `| Files added | ${added.length - movedTo.size} |`, `| Files removed | ${removed.length - movedFrom.size} |`, `| Files modified | ${modified.length} |`, `| Possible moves (identical content) | ${moves.length} |`,
    `| Directories added / removed | ${[...cd].filter(d => !pd.has(d)).length} / ${[...pd].filter(d => !cd.has(d)).length} |`, `| Dependency edges added / removed | ${eAdd.length} / ${eDel.length} |`, `| Doctor findings new / resolved | ${newF.length} / ${goneF.length} |`, '');
  const sec = (t, a) => { if (a.length) L.push(`## ${t}`, '', ...cap(a), ''); };
  sec('Files added', added.filter(p => !movedTo.has(p)).map(p => `\`${p}\``)); sec('Files removed', removed.filter(p => !movedFrom.has(p)).map(p => `\`${p}\``));
  sec('Files modified', modified.map(p => `\`${p}\``)); sec('Possible moves (candidates, not proof of intent)', moves);
  sec('Directories added', [...cd].filter(d => !pd.has(d)).sort(cmp).map(d => `\`${d}/\``)); sec('Directories removed', [...pd].filter(d => !cd.has(d)).sort(cmp).map(d => `\`${d}/\``));
  sec('Dependency edges added', eAdd.map(k => `\`${k}\``)); sec('Dependency edges removed', eDel.map(k => `\`${k}\``));
  sec('New Doctor findings', newF.map(k => `\`${k}\``)); sec('Resolved Doctor findings', goneF.map(k => `\`${k}\``));
  return L.join('\n') + '\n';
}

/** Generate every artifact (pure; nothing written). */
export function generateArtifacts({ repo, graph, skeleton }) {
  const tree = sourceTree(repo);
  const sk = buildSkeletonJson(skeleton, tree);
  const skeletonMismatch = (() => {
    const h = crypto.createHash('sha256');
    for (const r of sk.rows) h.update(`${r[3]} ${r[4]} ${r[0]}\n`);
    return h.digest('hex') !== tree.treeDigest;
  })();
  const gr = buildGraphJson(graph, tree);
  const dr = buildDoctorJson(graph, repo, tree);
  const maps = buildMaps(repo, graph, sk, tree);
  const prev = readPrevious(repo);
  const out = new Map([
    ['README.md', README], ['repository-skeleton.md', buildSkeletonMd(sk, tree, gr)], ['repository-skeleton.json', sk.text],
    ['repository-dependency-graph.json', gr.text], ['repository-dependency-map.md', maps.map], ['repository-dependency-map.mmd', maps.mmd],
    ['architecture-doctor.json', dr.text],
  ]);
  const cur = { sk, gr, dr };
  const changes = buildChanges(prev, cur, tree);
  return { tree, out, cur, prev, changes, skeletonMismatch };
}

const entryFor = text => ({ bytes: Buffer.byteLength(text), sha256: sha256(text) });

export function publishSnapshot({ repo, graph, skeleton, now = new Date() }) {
  repo = path.resolve(repo);
  const g = generateArtifacts({ repo, graph, skeleton });
  if (g.skeletonMismatch) throw new Error('Published skeleton rows do not match the independently computed Git source-tree digest (repository changed during publication or the working graph is stale). Rerun build, then publish.');
  const dir = path.join(repo, GENERATED_DIR);
  fs.mkdirSync(dir, { recursive: true });
  const gen = generatorDigest(repo);
  const same = g.prev.manifest && g.prev.manifest.source.treeDigest === g.tree.treeDigest && g.prev.manifest.generatorDigest === gen
    && g.prev.manifest.source.state === g.tree.state;
  // Unchanged tree + generator => keep the existing change summary rather than replacing it with "no changes".
  const prevChanges = (() => { try { return fs.readFileSync(path.join(dir, 'architecture-changes.md'), 'utf8'); } catch { return null; } })();
  const artifacts = new Map(g.out);
  artifacts.set('architecture-changes.md', same && prevChanges ? prevChanges : g.changes);
  const manifestArtifacts = {};
  for (const n of ARTIFACTS) manifestArtifacts[n] = entryFor(artifacts.get(n));
  const unchanged = same && g.prev.manifest && JSON.stringify(g.prev.manifest.artifacts) === JSON.stringify(manifestArtifacts);
  const manifest = unchanged ? g.prev.manifest : {
    schema: PUBLISH_SCHEMA,
    note: 'sourceTreeDigest identifies the tracked source tree this snapshot describes; sourceCommit is informational (commit at generation time) and a later publication commit having a different SHA does not make the snapshot stale.',
    source: { commit: git(repo, 'rev-parse', 'HEAD').trim(), treeDigest: g.tree.treeDigest, areaDigests: g.tree.areaDigests, state: g.tree.state, untrackedFilesExcluded: g.tree.untrackedExcluded },
    generatorDigest: gen, censusSchema: 'swse.architecture-census.import-graph/1', skeletonSchema: 'swse.architecture-context.published-skeleton/1',
    generatedAt: now.toISOString(),
    totals: { files: g.cur.sk.rows.length, directories: g.cur.sk.dirRows.length, bytes: g.cur.sk.files.reduce((s, f) => s + f.bytes, 0), graphNodes: g.cur.gr.nodes.length, graphEdges: g.cur.gr.edges.length },
    doctor: { parser: acornAvailable() ? 'acorn' : 'lexical-fallback (mismatches downgraded to UNVERIFIED)', findings: g.cur.dr.findings.length, byKind: g.cur.dr.summary.byKind, highSeverity: g.cur.dr.summary.highSeverity },
    verification: { skeletonMatchesGitTree: true, edgeAndFileCountsConsistent: true, method: 'rows hashed independently against git index + working bytes' },
    artifacts: manifestArtifacts,
  };
  const manifestText = JSON.stringify(manifest, null, 2) + '\n';
  const changed = [];
  const write = (name, text) => {
    const p = path.join(dir, name);
    const old = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
    if (old === text) return;
    fs.writeFileSync(p, text); changed.push({ file: `${GENERATED_DIR}/${name}`, status: old === null ? 'added' : 'modified' });
  };
  for (const n of ARTIFACTS) write(n, artifacts.get(n));
  write(MANIFEST, manifestText);
  const verify = checkSnapshot({ repo });
  return { changed, unchanged: changed.length === 0, manifest, verify, state: g.tree.state };
}

/** Verify the published snapshot without modifying anything. */
export function checkSnapshot({ repo, graph = null, skeleton = null }) {
  repo = path.resolve(repo);
  const dir = path.join(repo, GENERATED_DIR);
  const problems = [];
  const add = (kind, detail) => problems.push({ kind, detail });
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(path.join(dir, MANIFEST), 'utf8')); } catch (e) { add(e.code === 'ENOENT' ? 'MISSING_MANIFEST' : 'CORRUPT_MANIFEST', MANIFEST); return { ok: false, problems, manifest: null }; }
  if (manifest.schema !== PUBLISH_SCHEMA || !manifest.source?.treeDigest || !manifest.artifacts) { add('CORRUPT_MANIFEST', 'schema or required fields missing'); return { ok: false, problems, manifest }; }
  const text = {};
  for (const n of ARTIFACTS) {
    const p = path.join(dir, n);
    if (!fs.existsSync(p)) { add('MISSING_ARTIFACT', n); continue; }
    const t = fs.readFileSync(p, 'utf8'); text[n] = t;
    const e = manifest.artifacts[n];
    if (!e) add('ARTIFACT_NOT_IN_MANIFEST', n); else if (e.sha256 !== sha256(t) || e.bytes !== Buffer.byteLength(t)) add('CORRUPT_ARTIFACT', `${n}: content differs from manifest hash`);
  }
  const parse = n => { try { return JSON.parse(text[n]); } catch { add('CORRUPT_ARTIFACT', `${n}: not valid JSON`); return null; } };
  const sk = text['repository-skeleton.json'] && parse('repository-skeleton.json');
  const gr = text['repository-dependency-graph.json'] && parse('repository-dependency-graph.json');
  const dr = text['architecture-doctor.json'] && parse('architecture-doctor.json');
  if (sk && (sk.files.length !== manifest.totals.files || sk.totals.files !== manifest.totals.files || sk.directories.length !== manifest.totals.directories)) add('INCONSISTENT_COUNTS', 'skeleton rows differ from manifest totals');
  if (sk) { const h = crypto.createHash('sha256'); for (const r of sk.files) h.update(`${r[3]} ${r[4]} ${r[0]}\n`); if (h.digest('hex') !== manifest.source.treeDigest) add('SKELETON_TREE_MISMATCH', 'skeleton rows do not hash to the manifest source tree digest'); }
  if (gr && (gr.edges.length !== manifest.totals.graphEdges || gr.edgeCount !== gr.edges.length || gr.nodes.length !== manifest.totals.graphNodes)) add('INCONSISTENT_COUNTS', 'graph nodes/edges differ from manifest totals');
  if (dr && dr.findings.length !== manifest.doctor.findings) add('INCONSISTENT_COUNTS', 'doctor findings differ from manifest');
  const tree = sourceTree(repo);
  if (tree.treeDigest !== manifest.source.treeDigest) {
    const changedAreas = Object.keys({ ...tree.areaDigests, ...manifest.source.areaDigests }).filter(a => tree.areaDigests[a] !== manifest.source.areaDigests?.[a]);
    add('STALE_SOURCE', `tracked source changed since publication in: ${changedAreas.join(', ') || '(unknown area)'}`);
  }
  if (generatorDigest(repo) !== manifest.generatorDigest) add('STALE_GENERATOR', 'graph generator or census rules changed since publication; regenerate');
  return { ok: problems.length === 0, problems, manifest, currentState: tree.state };
}

/** Deep check: regenerate from the working graph and require byte equivalence with the published files. */
export function rebuildCheck({ repo, graph, skeleton }) {
  const g = generateArtifacts({ repo, graph, skeleton });
  const dir = path.join(path.resolve(repo), GENERATED_DIR);
  const diffs = [];
  for (const [n, t] of g.out) { let cur = null; try { cur = fs.readFileSync(path.join(dir, n), 'utf8'); } catch { /* missing */ } if (cur !== t) diffs.push(n); }
  return { equivalent: diffs.length === 0 && !g.skeletonMismatch, differing: diffs, skeletonMismatch: g.skeletonMismatch };
}
