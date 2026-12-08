// Phase 5C — ECG-007 failure-first evidence: the full-heroic-level damage spec must FAIL today, exactly at its first unmet expectation.
// When the general workstream lands the contract this guard fails on purpose: re-declare Advantageous Attack, move the spec into the rolling
// suite, delete this guard, and update the registry/convergence review.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const r = spawnSync(process.execPath, ['tests/contract-gap-specs/ecg-007-full-heroic-level-damage.spec.mjs'], { encoding: 'utf8' });
assert.notEqual(r.status, 0, 'ECG-007 spec unexpectedly passes: the contract has landed; follow the steps in this file');
assert.match(r.stderr, /AssertionError/, `spec fails by assertion, not by crash:\n${r.stderr.slice(0, 600)}`);
assert.match(r.stderr, /heroic 6, target has not acted \(declared\) => \+3 damage/, 'spec fails at the first unmet expectation');
console.log('ECG-007 spec is failure-first OK');
