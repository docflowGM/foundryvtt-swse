import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { doctorGraph, ARCHIVED_EVIDENCE_DIRS } from '../tools/architecture-context/doctor.mjs';

// Doctor accuracy: a missing import keeps a visible finding, and its KIND says what it is. No broad exclusions.
function mk(files, unresolved) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'swse-doctor-cls-'));
  for (const [p, c] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(repo, p)), { recursive: true }); fs.writeFileSync(path.join(repo, p), c); }
  const dir = path.join(repo, '.cache'); fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'import-graph.json'), JSON.stringify({ edges: [], unresolvedImports: unresolved, unresolvedDynamicImports: [] }));
  const reg = [{ path: 'tests/a.test.mjs', runtimeReachability: 'test-only' }];
  const graph = { dir, registry: reg, byPath: new Map(reg.map(r => [r.path, r])), auditedCommit: 'x' };
  const res = doctorGraph(graph, { repo, scanSource: false, includeOrphans: false, includeCycles: false, includeUnusedExports: false });
  fs.rmSync(repo, { recursive: true, force: true });
  return res.findings;
}
const one = (fs_, u) => mk(fs_, [u])[0];

test('existing file outside graph coverage is IMPORT_OUTSIDE_GRAPH, not missing', () => {
  const f = one({ 'tools/x/util.mjs': 'export const a=1;' }, { from: 'tests/a.test.mjs', spec: '../tools/x/util.mjs', kind: 'static' });
  assert.equal(f.kind, 'IMPORT_OUTSIDE_GRAPH'); assert.match(f.evidence, /exists on disk/);
});
test('nonexistent target from an active test stays a genuine BROKEN_IMPORT', () => {
  const f = one({}, { from: 'tests/a.test.mjs', spec: '../tools/x/nope.mjs', kind: 'static' });
  assert.equal(f.kind, 'BROKEN_IMPORT');
});
test('registered archived-evidence directory with README is ARCHIVED_EVIDENCE_IMPORT and stays visible', () => {
  const dir = Object.keys(ARCHIVED_EVIDENCE_DIRS)[0];
  const f = one({ [dir + 'README.md']: '#', [dir + 's.mjs']: '' }, { from: dir + 's.mjs', spec: './gone.mjs', kind: 'static' });
  assert.equal(f.kind, 'ARCHIVED_EVIDENCE_IMPORT'); assert.equal(f.file, dir + 's.mjs');
});
test('archived directory WITHOUT its README, or an unregistered docs/audits path, is not classified as archived', () => {
  const dir = Object.keys(ARCHIVED_EVIDENCE_DIRS)[0];
  assert.equal(one({ [dir + 's.mjs']: '' }, { from: dir + 's.mjs', spec: './gone.mjs', kind: 'static' }).kind, 'BROKEN_IMPORT');
  assert.equal(one({ 'docs/audits/other/README.md': '#', 'docs/audits/other/s.mjs': '' }, { from: 'docs/audits/other/s.mjs', spec: './gone.mjs', kind: 'static' }).kind, 'BROKEN_IMPORT');
});
test('failure-first specification header is INTENTIONAL_SPEC_IMPORT; a plain test in that directory is not', () => {
  const spec = 'tests/contract-gap-specs/e.spec.mjs';
  assert.equal(one({ [spec]: '// EXT-10 failure-first SPECIFICATION (not a rolling-suite file)\n' }, { from: spec, spec: './m.js', kind: 'dynamic' }).kind, 'INTENTIONAL_SPEC_IMPORT');
  assert.equal(one({ [spec]: '// ordinary test\n' }, { from: spec, spec: './m.js', kind: 'dynamic' }).kind, 'BROKEN_IMPORT');
});
test('classification never reduces the finding count (nothing is suppressed)', () => {
  const dir = Object.keys(ARCHIVED_EVIDENCE_DIRS)[0];
  const f = mk({ 'tools/x/util.mjs': '', [dir + 'README.md']: '#', [dir + 's.mjs']: '' }, [
    { from: 'tests/a.test.mjs', spec: '../tools/x/util.mjs', kind: 'static' }, { from: dir + 's.mjs', spec: './gone.mjs', kind: 'static' }, { from: 'tests/a.test.mjs', spec: './nope.mjs', kind: 'static' }]);
  assert.equal(f.length, 3);
});
