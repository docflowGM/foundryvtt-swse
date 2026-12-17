import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { buildLedger, selectBehaviorTest, FAMILY_BEHAVIOR_TESTS } from '../tools/audit-weapon-v2-3gate-field-consumers.mjs';

// Phase 1A: weapon-ledger test evidence is an explicit mapping, never keyword discovery. Evidence only; no weapon mechanics are touched.
const ledger = buildLedger();
const rootOf = () => fs.mkdtempSync(path.join(os.tmpdir(), 'swse-ledger-'));
const withTests = (files) => { const r = rootOf(); fs.mkdirSync(path.join(r, 'tests')); for (const [n, c] of Object.entries(files)) fs.writeFileSync(path.join(r, 'tests', n), c); return r; };

test('selection stability: an unrelated new test containing the probe does not change the selection', () => {
  const map = { fam: 'tests/zz-real.test.mjs' };
  const r = withTests({ 'zz-real.test.mjs': '// damageMultiplier' });
  const before = selectBehaviorTest('fam', 'damageMultiplier', r, map);
  fs.writeFileSync(path.join(r, 'tests', 'aaa-unrelated.test.mjs'), '// damageMultiplier');
  assert.equal(selectBehaviorTest('fam', 'damageMultiplier', r, map), before);
  assert.equal(before, 'tests/zz-real.test.mjs');
});
test('identity validation: every selected test exists, is a formal test, and references its consumer probe', () => {
  for (const [id, f] of Object.entries(ledger.families)) {
    if (!f.behaviorTest) continue;
    assert.ok(fs.existsSync(f.behaviorTest), `${id}: ${f.behaviorTest}`);
    assert.match(f.behaviorTest, /^tests\/[^/]+\.test\.mjs$/);
    if (!f.reconciled && f.consumer?.probe) assert.equal(selectBehaviorTest(id, f.consumer.probe), f.behaviorTest);
  }
});
test('no false evidence: unmapped, missing or unreferencing tests never yield a behavioral claim', () => {
  assert.equal(selectBehaviorTest('unmapped', 'x', rootOf(), {}), null);
  assert.equal(selectBehaviorTest('fam', 'x', rootOf(), { fam: null }), null);
  assert.throws(() => selectBehaviorTest('fam', 'x', withTests({}), { fam: 'tests/missing.test.mjs' }), /does not exist/);
  assert.throws(() => selectBehaviorTest('fam', 'needle', withTests({ 'a.test.mjs': 'nothing' }), { fam: 'tests/a.test.mjs' }), /does not reference probe/);
  for (const [id, f] of Object.entries(ledger.families)) if (!f.behaviorTest && f.consumer) assert.equal(FAMILY_BEHAVIOR_TESTS[id] ?? null, null, `${id}: unresolved evidence stays null`);
});
test('scratch exclusion: exploratory scripts cannot qualify', () => {
  const r = withTests({ '_scratch2.mjs': '// needle', '_x.test.mjs': '// needle' });
  assert.throws(() => selectBehaviorTest('fam', 'needle', r, { fam: 'tests/_scratch2.mjs' }), /formal/);
  assert.throws(() => selectBehaviorTest('fam', 'needle', r, { fam: 'tests/_x.test.mjs' }), /formal/);
  for (const f of Object.values(ledger.families)) assert.ok(!/(^|\/)_/.test(f.behaviorTest ?? ''), 'no scratch evidence in ledger');
});
test('ledger determinism: repeated generation is identical', () => {
  assert.equal(JSON.stringify(buildLedger()), JSON.stringify(buildLedger()));
});
test('evidence preservation: reconciled families and consumer/disposition claims are unchanged', () => {
  const committed = JSON.parse(fs.readFileSync('data/audits/weapon-v2-3gate-field-consumers.json', 'utf8'));
  for (const [id, f] of Object.entries(ledger.families)) {
    const c = committed.families[id];
    assert.equal(f.disposition, c.disposition, id); assert.deepEqual(f.consumer, c.consumer, id);
    if (f.reconciled) assert.equal(f.behaviorTest, c.behaviorTest, id);
  }
});
