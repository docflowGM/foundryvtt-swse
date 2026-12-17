import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { loadCensus } from '../tools/architecture-context/graph.mjs';
import { doctorGraph, scanModuleStatements } from '../tools/architecture-context/doctor.mjs';
import { acornAvailable, setAcornOverride } from '../tools/architecture-context/esm-analysis.mjs';

// Doctor import/export accuracy: valid ES module syntax must not be reported; genuine missing bindings must still be.
const write = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, v); };
const json = (f, v) => write(f, JSON.stringify(v, null, 2) + '\n');
const git = (repo, ...a) => execFileSync('git', a, { cwd: repo, encoding: 'utf8' }).trim();

function build(files) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'swse-doctor-esm-'));
  const repo = path.join(base, 'repo'), cache = path.join(base, 'cache');
  fs.mkdirSync(repo, { recursive: true });
  git(repo, 'init', '-q');
  for (const [p, s] of Object.entries(files)) write(path.join(repo, p), s);
  git(repo, 'add', '.'); git(repo, '-c', 'user.email=f@example.net', '-c', 'user.name=F', 'commit', '-q', '-m', 'fixture');
  const sha = git(repo, 'rev-parse', 'HEAD');
  const reg = Object.keys(files).map(p => ({ path: p, primarySystem: 'equipment', role: 'module', ext: p.split('.').pop(), runtimeReachability: 'reachable-static', exports: [], tests: { direct: [], transitiveCount: 0, ciTestCount: 0 }, imports: [] }));
  json(path.join(cache, 'registry/index.json'), { schema: 'swse.architecture-census.registry-index/1', auditedCommit: sha, total: reg.length, shards: { sample: reg.length } });
  json(path.join(cache, 'registry/sample.json'), { schema: 'swse.architecture-census.registry/1', auditedCommit: sha, shard: 'sample', count: reg.length, files: reg });
  json(path.join(cache, 'import-graph.json'), { schema: 'swse.architecture-census.import-graph/1', auditedCommit: sha, edges: [], unresolvedImports: [], staticImportCycles: [], unresolvedDynamicImports: [] });
  json(path.join(cache, 'reachability.json'), { schema: 'swse.architecture-census.reachability/1', auditedCommit: sha, roots: [] });
  json(path.join(cache, 'state-writers.json'), { schema: 'swse.architecture-census.state-writers/1', auditedCommit: sha, sites: [] });
  json(path.join(cache, 'registrations.json'), { schema: 'swse.architecture-census.registrations/1', auditedCommit: sha, hooks: [], settings: [], sheets: [], sockets: [] });
  json(path.join(cache, 'duplication.json'), { schema: 'swse.architecture-census.duplication/1', auditedCommit: sha, unusedNamedExports: [] });
  json(path.join(cache, 'context-meta.json'), { schema: 'swse.architecture-context.cache/1', sha, indexCommit: sha, digest: crypto.createHash('sha256').update('').digest('hex'), dirty: false });
  return { repo, cache, dispose: () => fs.rmSync(base, { recursive: true, force: true }) };
}

const FILES = {
  'data/table.json': '{"rows":[]}\n',
  'scripts/lib.js': "export const a = 1;\nexport function b() {}\nexport class C {}\nexport const { d, e: f } = { d: 1, e: 2 };\nexport { a as aliased };\nexport default 1;\n",
  'scripts/barrel.js': "export * from './lib.js';\nexport * as ns from './lib.js';\n",
  'scripts/chain.js': "export * from './barrel.js';\n",
  'scripts/good.js': [
    "import table from '/systems/foundryvtt-swse/data/table.json' with { type: 'json' };",
    "import {",
    "  a, // trailing line comment",
    "  b /* block comment */,",
    "  C",
    "} from './lib.js';",
    "import { aliased as x, d, f } from './lib.js';",
    "import dflt from './lib.js';",
    "import { a as q, ns, C as C2 } from './chain.js';",
    "import { b as bb } from '/systems/foundryvtt-swse/scripts/lib.js';",
    "export { a as z } from './lib.js';",
    "export * from './chain.js';",
    "const lazy = () => import(`./${table.rows.length}.js`);",
    "export const keep = [a, b, C, x, d, f, dflt, q, ns, C2, bb, lazy];",
  ].join('\n') + '\n',
  'scripts/bad.js': [
    "import { nope } from './lib.js';",
    "import { b } from './chain.js';",
    "import fallback from './barrel.js';", // export-star never forwards default
    "export { gone } from './lib.js';",
    "import { rows } from '../data/table.json' with { type: 'json' };",
    "import { anything } from './opaque.js';",
    "export const keep = [nope, b, fallback, rows, anything];",
  ].join('\n') + '\n',
  'scripts/opaque.js': "export * from './not-in-repo.js';\n",
  'scripts/lexical-only.js': "import { unprovable } from './lib.js';\nreturn unprovable;\n", // not a valid module: cannot be proven
};

test('AST scanner reads comments inside import lists, aliases and re-exports, and ignores dynamic import()', { skip: !acornAvailable() && 'acorn unavailable' }, () => {
  const s = scanModuleStatements(FILES['scripts/good.js']);
  assert.ok(s.every(x => x.parser === 'acorn'));
  const multi = s.find(x => x.named.includes('C') && x.spec === './lib.js' && x.named.length === 3);
  assert.deepEqual(multi.named, ['a', 'b', 'C']);
  assert.deepEqual(s.find(x => x.named.includes('aliased')).named, ['aliased', 'd', 'f']);
  assert.equal(s.find(x => x.spec.endsWith('table.json')).hasDefault, true);
  assert.equal(s.find(x => x.kind === 'reexport-named').named[0], 'a');
  assert.ok(!s.some(x => x.spec.includes('${')), 'template dynamic import is not a static statement');
  const src = FILES['scripts/good.js'];
  const lit = s.find(x => x.spec === './lib.js');
  assert.equal(src.slice(lit.start, lit.end), './lib.js', 'offsets cover the literal text only, as repair requires');
});

test('valid imports produce no mismatch or unverified finding', { skip: !acornAvailable() && 'acorn unavailable' }, () => {
  const f = build(FILES);
  try {
    const r = doctorGraph(loadCensus(f.cache), { repo: f.repo });
    const bad = r.findings.filter(x => /^IMPORT_EXPORT_/.test(x.kind) && x.file === 'scripts/good.js');
    assert.deepEqual(bad, []);
  } finally { f.dispose(); }
});

test('genuine missing bindings are still CONFIRMED_STATIC; unprovable relationships are UNVERIFIED, not confirmed', { skip: !acornAvailable() && 'acorn unavailable' }, () => {
  const f = build(FILES);
  try {
    const r = doctorGraph(loadCensus(f.cache), { repo: f.repo });
    const inBad = k => r.findings.filter(x => x.kind === k && x.file === 'scripts/bad.js');
    const confirmed = inBad('IMPORT_EXPORT_MISMATCH');
    assert.deepEqual(confirmed.map(x => x.symbol).sort(), ['default', 'gone', 'nope']);
    assert.ok(confirmed.every(x => x.classification === 'CONFIRMED_STATIC'));
    const unverified = inBad('IMPORT_EXPORT_UNVERIFIED');
    assert.deepEqual(unverified.map(x => x.symbol).sort(), ['anything', 'rows']);
    assert.ok(unverified.every(x => x.classification === 'UNVERIFIED' && x.severity === 'info'));
    // A file that cannot be parsed as a module may never produce a confirmed mismatch.
    assert.ok(!r.findings.some(x => x.kind === 'IMPORT_EXPORT_MISMATCH' && x.file === 'scripts/lexical-only.js'));
    assert.ok(r.findings.some(x => x.kind === 'IMPORT_EXPORT_UNVERIFIED' && x.file === 'scripts/lexical-only.js' && x.symbol === 'unprovable'));
    assert.deepEqual(r.findings.filter(x => x.severity === 'high').map(x => `${x.kind}:${x.file}:${x.symbol ?? ''}`).sort(), ['BROKEN_IMPORT:scripts/opaque.js:', 'IMPORT_EXPORT_MISMATCH:scripts/bad.js:default', 'IMPORT_EXPORT_MISMATCH:scripts/bad.js:gone', 'IMPORT_EXPORT_MISMATCH:scripts/bad.js:nope']);
  } finally { f.dispose(); }
});

test('without acorn the doctor falls back to lexical scanning and never reports a confirmed mismatch', () => {
  const f = build(FILES);
  setAcornOverride(null);
  try {
    assert.equal(acornAvailable(), false);
    assert.ok(scanModuleStatements(FILES['scripts/good.js']).every(x => x.parser === 'lexical'));
    const r = doctorGraph(loadCensus(f.cache), { repo: f.repo });
    assert.equal(r.findings.filter(x => x.kind === 'IMPORT_EXPORT_MISMATCH').length, 0);
    assert.ok(r.findings.some(x => x.kind === 'IMPORT_EXPORT_UNVERIFIED' && x.symbol === 'nope'), 'the genuine gap stays visible as unverified');
  } finally { setAcornOverride(undefined); }
  f.dispose();
});
