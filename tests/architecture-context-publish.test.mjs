import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadCensus } from '../tools/architecture-context/graph.mjs';
import { scanSkeleton, GENERATED_DIR } from '../tools/architecture-context/skeleton.mjs';
import { publishSnapshot, checkSnapshot, rebuildCheck, sourceTree } from '../tools/architecture-context/publish.mjs';

// Permanent architecture snapshot: deterministic, self-invalidation-proof, verifiable, never auto-committed.
const HERE = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.resolve(HERE, '../tools/architecture-context/cli.mjs');
const write = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, v); };
const json = (f, v) => write(f, JSON.stringify(v, null, 2) + '\n');
const git = (repo, ...a) => execFileSync('git', a, { cwd: repo, encoding: 'utf8' }).trim();
const commit = (repo, msg) => { git(repo, 'add', '-A'); git(repo, '-c', 'user.email=f@example.net', '-c', 'user.name=F', 'commit', '-q', '-m', msg); };

function mk() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'swse-publish-test-'));
  const repo = path.join(base, 'repo'), cache = path.join(base, 'cache');
  fs.mkdirSync(repo, { recursive: true });
  git(repo, 'init', '-q', '-b', 'main');
  write(path.join(repo, 'scripts/lib.js'), 'export const a = 1;\nexport default 2;\n');
  write(path.join(repo, 'scripts/app.js'), "import { a } from './lib.js';\nimport dflt from './lib.js';\nexport const b = [a, dflt];\n");
  write(path.join(repo, 'data/table.json'), '{"x":1}\n');
  write(path.join(repo, 'docs/note.md'), 'note\n');
  commit(repo, 'base');
  return { base, repo, cache, dispose: () => fs.rmSync(base, { recursive: true, force: true }) };
}
// Rebuild the working index for the CURRENT tracked files (stands in for the census generator on a fixture).
function working(f) {
  const files = git(f.repo, 'ls-files').split('\n').filter(Boolean).filter(p => !p.startsWith(GENERATED_DIR));
  const sha = git(f.repo, 'rev-parse', 'HEAD');
  const reg = files.map(p => ({ path: p, primarySystem: p.startsWith('scripts/') ? 'equipment' : 'documentation', role: 'module', runtimeReachability: 'reachable-static', exports: [], tests: { direct: [], transitiveCount: 0, ciTestCount: 0 }, imports: [] }));
  const edges = [];
  for (const p of files.filter(x => x.endsWith('.js'))) for (const m of fs.readFileSync(path.join(f.repo, p), 'utf8').matchAll(/from '\.\/([\w-]+\.js)'/g)) if (files.includes(`scripts/${m[1]}`)) edges.push([p, `scripts/${m[1]}`, 'static']);
  fs.rmSync(f.cache, { recursive: true, force: true });
  json(path.join(f.cache, 'registry/index.json'), { schema: 'swse.architecture-census.registry-index/1', auditedCommit: sha, total: reg.length, shards: { s: reg.length } });
  json(path.join(f.cache, 'registry/s.json'), { schema: 'swse.architecture-census.registry/1', auditedCommit: sha, shard: 's', count: reg.length, files: reg });
  json(path.join(f.cache, 'import-graph.json'), { schema: 'swse.architecture-census.import-graph/1', auditedCommit: sha, edges, unresolvedImports: [], staticImportCycles: [], unresolvedDynamicImports: [] });
  for (const [n, s] of [['reachability', { roots: [] }], ['state-writers', { sites: [] }], ['registrations', { hooks: [], settings: [], sheets: [], sockets: [] }], ['duplication', { unusedNamedExports: [] }]]) json(path.join(f.cache, `${n}.json`), { schema: `swse.architecture-census.${n}/1`, auditedCommit: sha, ...s });
  json(path.join(f.cache, 'context-meta.json'), { schema: 'swse.architecture-context.cache/1', sha, indexCommit: sha, digest: crypto.createHash('sha256').update('').digest('hex'), dirty: false });
  const graph = loadCensus(f.cache);
  return { repo: f.repo, graph, skeleton: scanSkeleton(f.repo, { registry: graph.registry }) };
}
const pub = f => publishSnapshot(working(f));
const gen = f => path.join(f.repo, GENERATED_DIR);
const kinds = r => r.problems.map(p => p.kind);

test('initial publication writes every artifact, is consistent and does not commit anything', () => {
  const f = mk();
  try {
    const before = git(f.repo, 'rev-parse', 'HEAD');
    const r = pub(f);
    assert.equal(r.verify.ok, true);
    assert.equal(r.state, 'committed');
    assert.ok(r.changed.length >= 9);
    for (const n of ['repository-skeleton.md', 'repository-skeleton.json', 'repository-dependency-graph.json', 'repository-dependency-map.md', 'repository-dependency-map.mmd', 'architecture-doctor.json', 'architecture-changes.md', 'architecture-index-manifest.json', 'README.md']) assert.ok(fs.existsSync(path.join(gen(f), n)), n);
    const sk = JSON.parse(fs.readFileSync(path.join(gen(f), 'repository-skeleton.json'), 'utf8'));
    assert.deepEqual(sk.files.map(x => x[0]).sort(), git(f.repo, 'ls-files').split('\n').filter(p => p && !p.startsWith(GENERATED_DIR)).sort());
    const gr = JSON.parse(fs.readFileSync(path.join(gen(f), 'repository-dependency-graph.json'), 'utf8'));
    assert.equal(gr.edges.length, gr.edgeCount);
    assert.equal(gr.edges.length, 1, 'duplicate import statements collapse to one evidenced edge');
    assert.equal(gr.kindClasses['import:static'], 'static-import-literal');
    assert.equal(git(f.repo, 'rev-parse', 'HEAD'), before, 'publish never commits');
  } finally { f.dispose(); }
});

test('repeat publication with no source change rewrites nothing, and committing the snapshot does not make it stale', () => {
  const f = mk();
  try {
    pub(f);
    commit(f.repo, 'publish snapshot');
    const r = pub(f);
    assert.deepEqual(r.changed, []);
    assert.equal(checkSnapshot({ repo: f.repo }).ok, true);
    assert.equal(git(f.repo, 'status', '--porcelain'), '');
  } finally { f.dispose(); }
});

test('generated output is invisible to the inventory and the source-tree identity (no self-invalidation loop)', () => {
  const f = mk();
  try {
    const t1 = sourceTree(f.repo).treeDigest;
    pub(f);
    write(path.join(gen(f), 'extra.txt'), 'x');
    assert.equal(sourceTree(f.repo).treeDigest, t1);
    assert.ok(!scanSkeleton(f.repo).files.some(x => x.path.startsWith(GENERATED_DIR)));
  } finally { f.dispose(); }
});

test('editing a source file marks the snapshot stale by area; republishing records the modification', () => {
  const f = mk();
  try {
    pub(f);
    write(path.join(f.repo, 'scripts/lib.js'), 'export const a = 3;\nexport default 2;\n');
    const c = checkSnapshot({ repo: f.repo });
    assert.equal(c.ok, false);
    assert.ok(kinds(c).includes('STALE_SOURCE'));
    assert.match(c.problems.find(p => p.kind === 'STALE_SOURCE').detail, /scripts/);
    const r = pub(f);
    assert.equal(r.state, 'dirty-working-tree');
    assert.equal(r.verify.ok, true);
    assert.match(fs.readFileSync(path.join(gen(f), 'architecture-changes.md'), 'utf8'), /Files modified \| 1/);
  } finally { f.dispose(); }
});

test('added, deleted and renamed files, dependency changes and new findings appear in the change report', () => {
  const f = mk();
  try {
    pub(f);
    commit(f.repo, 'snapshot');
    git(f.repo, 'mv', 'scripts/lib.js', 'scripts/library.js');
    write(path.join(f.repo, 'scripts/app.js'), "import { a } from './library.js';\nimport { missingName } from './library.js';\nexport const b = [a, missingName];\n");
    write(path.join(f.repo, 'scripts/new.js'), 'export const n = 1;\n');
    fs.rmSync(path.join(f.repo, 'docs/note.md'));
    git(f.repo, 'add', '-A');
    const r = pub(f);
    assert.equal(r.verify.ok, true);
    const md = fs.readFileSync(path.join(gen(f), 'architecture-changes.md'), 'utf8');
    assert.match(md, /scripts\/lib\.js` → `scripts\/library\.js/);
    assert.match(md, /scripts\/new\.js/);
    assert.match(md, /docs\/note\.md/);
    assert.match(md, /Dependency edges added/);
    assert.match(md, /IMPORT_EXPORT_(MISMATCH|UNVERIFIED)/);
  } finally { f.dispose(); }
});

test('untracked files are excluded from the published skeleton and counted in the manifest', () => {
  const f = mk();
  try {
    write(path.join(f.repo, 'scratch.txt'), 'local');
    const r = pub(f);
    const sk = JSON.parse(fs.readFileSync(path.join(gen(f), 'repository-skeleton.json'), 'utf8'));
    assert.ok(!sk.files.some(x => x[0] === 'scratch.txt'));
    assert.equal(r.manifest.source.untrackedFilesExcluded, 1);
    assert.equal(r.state, 'dirty-working-tree');
  } finally { f.dispose(); }
});

test('corrupt or missing publication metadata and artifacts are detected', () => {
  const f = mk();
  try {
    pub(f);
    const sk = path.join(gen(f), 'repository-skeleton.json');
    const orig = fs.readFileSync(sk, 'utf8');
    fs.writeFileSync(sk, orig.replace('"scripts/app.js"', '"scripts/zzz.js"'));
    assert.ok(kinds(checkSnapshot({ repo: f.repo })).includes('CORRUPT_ARTIFACT'));
    fs.writeFileSync(sk, orig);
    fs.rmSync(path.join(gen(f), 'architecture-doctor.json'));
    assert.ok(kinds(checkSnapshot({ repo: f.repo })).includes('MISSING_ARTIFACT'));
    pub(f);
    const mf = path.join(gen(f), 'architecture-index-manifest.json');
    const m = JSON.parse(fs.readFileSync(mf, 'utf8')); m.totals.files += 1;
    fs.writeFileSync(mf, JSON.stringify(m));
    assert.ok(kinds(checkSnapshot({ repo: f.repo })).includes('INCONSISTENT_COUNTS'));
    fs.writeFileSync(mf, '{not json');
    assert.deepEqual(kinds(checkSnapshot({ repo: f.repo })), ['CORRUPT_MANIFEST']);
    fs.rmSync(mf);
    assert.deepEqual(kinds(checkSnapshot({ repo: f.repo })), ['MISSING_MANIFEST']);
  } finally { f.dispose(); }
});

test('inconsistent totals in the manifest are reported', () => {
  const f = mk();
  try {
    pub(f);
    const mf = path.join(gen(f), 'architecture-index-manifest.json');
    const m = JSON.parse(fs.readFileSync(mf, 'utf8')); m.totals.graphEdges += 1;
    fs.writeFileSync(mf, JSON.stringify(m, null, 2) + '\n');
    assert.ok(kinds(checkSnapshot({ repo: f.repo })).includes('INCONSISTENT_COUNTS'));
  } finally { f.dispose(); }
});

test('changing the graph generator or its rules marks the snapshot stale', () => {
  const f = mk();
  try {
    write(path.join(f.repo, 'tools/architecture-context/rules.mjs'), 'export const v = 1;\n');
    commit(f.repo, 'tool');
    pub(f);
    assert.equal(checkSnapshot({ repo: f.repo }).ok, true);
    write(path.join(f.repo, 'tools/architecture-context/rules.mjs'), 'export const v = 2;\n');
    const c = checkSnapshot({ repo: f.repo });
    assert.ok(kinds(c).includes('STALE_GENERATOR'));
    assert.ok(kinds(c).includes('STALE_SOURCE'));
  } finally { f.dispose(); }
});

test('branch switches change the source tree identity; switching back restores a verified snapshot', () => {
  const f = mk();
  try {
    pub(f);
    commit(f.repo, 'snapshot');
    git(f.repo, 'checkout', '-q', '-b', 'other');
    write(path.join(f.repo, 'scripts/other.js'), 'export const o = 1;\n');
    commit(f.repo, 'other work');
    const onOther = checkSnapshot({ repo: f.repo });
    assert.equal(onOther.ok, false);
    assert.ok(kinds(onOther).includes('STALE_SOURCE'));
    git(f.repo, 'checkout', '-q', 'main');
    assert.equal(checkSnapshot({ repo: f.repo }).ok, true);
  } finally { f.dispose(); }
});

test('a fresh regeneration is structurally equivalent to the published artifacts, and tampering is caught', () => {
  const f = mk();
  try {
    pub(f);
    const w = working(f);
    assert.equal(rebuildCheck(w).equivalent, true);
    const mmd = path.join(gen(f), 'repository-dependency-map.mmd');
    fs.writeFileSync(mmd, fs.readFileSync(mmd, 'utf8') + '%% tampered\n');
    const d = rebuildCheck(w);
    assert.equal(d.equivalent, false);
    assert.deepEqual(d.differing, ['repository-dependency-map.mmd']);
  } finally { f.dispose(); }
});

test('publish --check exits non-zero with a readable reason when stale, zero when current, and modifies nothing', () => {
  const f = mk();
  try {
    pub(f);
    const run = () => { try { return { out: execFileSync(process.execPath, [CLI, 'publish', '--check', '--repo', f.repo], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }), code: 0 }; } catch (e) { return { out: e.stdout, code: e.status }; } };
    assert.equal(run().code, 0);
    write(path.join(f.repo, 'scripts/lib.js'), 'export const a = 9;\n');
    const before = fs.readFileSync(path.join(gen(f), 'architecture-index-manifest.json'), 'utf8');
    const r = run();
    assert.equal(r.code, 3);
    assert.match(r.out, /STALE_SOURCE/);
    assert.equal(fs.readFileSync(path.join(gen(f), 'architecture-index-manifest.json'), 'utf8'), before);
  } finally { f.dispose(); }
});
