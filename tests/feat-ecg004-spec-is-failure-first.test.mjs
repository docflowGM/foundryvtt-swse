// Phase 5C — ECG-004 failure-first evidence (owner ruling AUD-RQ-FEA-005). The extra-damage non-stacking spec must FAIL today, exactly at
// the Rapid Shot + Deadeye assertion. When the general workstream lands the resolver change this guard fails on purpose: move the spec into
// the rolling suite, delete this guard, flip the ECG-004 pin in tests/feat-m1c-core-attack-options.test.mjs, and declare the groups feat-side.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const r = spawnSync(process.execPath, ['tests/contract-gap-specs/ecg-004-extra-damage-non-stacking.spec.mjs'], { encoding: 'utf8' });
assert.notEqual(r.status, 0, 'ECG-004 spec unexpectedly passes: the resolver change has landed; follow the steps in this file');
assert.match(r.stderr, /AssertionError/, `spec fails by assertion, not by crash:\n${r.stderr.slice(0, 600)}`);
assert.match(r.stderr, /Rapid Shot \+ Deadeye => \+1 die/, 'spec fails at the Rapid Shot + Deadeye extra damage');
console.log('ECG-004 spec is failure-first OK');
