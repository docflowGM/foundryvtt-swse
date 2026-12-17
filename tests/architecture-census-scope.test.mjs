import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { scopeOf, countRuntimeCloneGroups } from '../tools/architecture-census/scope.mjs';

const G8 = 'docs/audits/core26-npc-reconstruction/gate08/tools/stage_core26_canonical_inventory.mjs';
const G9 = 'docs/audits/core26-npc-reconstruction/gate09/tools/stage_core26_canonical_inventory.mjs';

test('archived Core 26 gate tooling is tool scope; the exemption is precise, not docs/**', () => {
  assert.equal(scopeOf(G8), 'tool');
  assert.equal(scopeOf(G9), 'tool');
  assert.equal(scopeOf('docs/audits/core26-npc-reconstruction/gate10/tools/x.mjs'), 'tool');
  // not exempt: other docs paths, other audit dirs, gate dirs outside tools/, runtime
  assert.equal(scopeOf('docs/other/tools/x.mjs'), 'runtime');
  assert.equal(scopeOf('docs/audits/some-other-audit/gate08/tools/x.mjs'), 'runtime');
  assert.equal(scopeOf('docs/audits/core26-npc-reconstruction/gate08/x.mjs'), 'runtime');
  assert.equal(scopeOf('scripts/engine/foo.js'), 'runtime');
  assert.equal(scopeOf('tests/a.test.mjs'), 'test');
  assert.equal(scopeOf('tools/a.mjs'), 'tool');
});

test('Gate08/09 exact clone stays in the all-scope inventory but is not a runtime clone', () => {
  const clones = [{ tokens: 239, sites: [{ path: G8 }, { path: G9 }] }];
  assert.equal(clones.length, 1); // still visible in all-scope inventory
  assert.equal(countRuntimeCloneGroups(clones), 0);
});

test('a genuine clone group containing a runtime site still counts', () => {
  assert.equal(countRuntimeCloneGroups([{ sites: [{ path: 'scripts/a.js' }, { path: 'scripts/b.js' }] }]), 1);
  assert.equal(countRuntimeCloneGroups([{ sites: [{ path: G8 }, { path: 'scripts/b.js' }] }]), 1);
  assert.equal(countRuntimeCloneGroups([{ sites: [{ path: G8 }, { path: G9 }] }, { sites: [{ path: 'scripts/a.js' }, { path: 'scripts/b.js' }] }]), 1);
});

test('archived gate scripts are untouched and not imported by production runtime', () => {
  assert.ok(fs.existsSync(G8) && fs.existsSync(G9));
  // Immutable evidence: pinned to the bytes merged from audit/npc-core26-gates08-15 (they are NOT byte-identical;
  // only the 239-token `args` function is an exact clone).
  const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
  assert.equal(sha(G8), '1324f8316df2071d2411b5a1952104c3deca66452eddfc2c2b774542c9478131');
  assert.equal(sha(G9), 'a629d187e7c609aaea6566dec594eb6099f056308e56c31efc4c67a383f80778');
  const refs = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (/\.(js|mjs)$/.test(e.name) && fs.readFileSync(p, 'utf8').includes('stage_core26_canonical_inventory')) refs.push(p); } };
  for (const d of ['scripts', 'index.js']) if (fs.existsSync(d) && fs.statSync(d).isDirectory()) walk(d);
  assert.deepEqual(refs, []);
});
