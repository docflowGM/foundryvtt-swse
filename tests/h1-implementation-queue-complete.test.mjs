import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// The implementation queue groups the H1 ledger into functional packages. Every ledger disposition rule must belong to exactly one
// package and the per-package module counts printed in the queue table must match the ledger, so the queue cannot drift from H1.
const ledger = JSON.parse(fs.readFileSync('data/audits/architecture-census/implementation/module-disposition-ledger.json', 'utf8'));
const doc = fs.readFileSync('docs/audits/h1-implementation-queue.md', 'utf8');
const map = JSON.parse(doc.match(/```json\n([\s\S]*?)\n```/)[1]);

test('every ledger rule is mapped to exactly one package', () => {
  const seen = new Map();
  for (const [pkg, rules] of Object.entries(map)) for (const r of rules) {
    assert.ok(!seen.has(r), `${r} mapped twice (${seen.get(r)} and ${pkg})`);
    seen.set(r, pkg);
  }
  const unmapped = [...new Set(ledger.rows.map((r) => r.dispositionRule))].filter((r) => !seen.has(r));
  assert.deepEqual(unmapped, [], `ledger rules missing from the queue: ${unmapped.join(', ')}`);
  const stale = [...seen.keys()].filter((r) => !ledger.rows.some((x) => x.dispositionRule === r));
  assert.deepEqual(stale, [], `queue names rules that no ledger row uses: ${stale.join(', ')}`);
});

test('package sizes in the queue table match the ledger and sum to the ledger size', () => {
  const size = (pkg) => ledger.rows.filter((r) => map[pkg].includes(r.dispositionRule)).length;
  let total = 0;
  for (const pkg of Object.keys(map)) {
    const id = pkg.slice(0, 3);
    const row = doc.split('\n').find((l) => l.startsWith(`| ${id} `));
    assert.ok(row, `no table row for ${id}`);
    const n = Number(row.split('|')[2].trim());
    assert.equal(n, size(pkg), `${id} table says ${n}, ledger has ${size(pkg)}`);
    total += size(pkg);
  }
  assert.equal(total, ledger.rows.length);
  assert.equal(total, 475);
});
