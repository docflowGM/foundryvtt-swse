// Phase 5C — ECG-009 failure-first evidence: the attack-option adjacency context spec must FAIL today at its first unmet expectation.
// When the general workstream lands the contract this guard fails on purpose: re-declare Zero Range against the new gate, move the spec into
// the rolling suite, delete this guard, and update the registry/convergence review.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const r = spawnSync(process.execPath, ['tests/contract-gap-specs/ecg-009-attack-option-adjacency-context.spec.mjs'], { encoding: 'utf8' });
assert.notEqual(r.status, 0, 'ECG-009 spec unexpectedly passes: the contract has landed; follow the steps in this file');
assert.match(r.stderr, /AssertionError/, `spec fails by assertion, not by crash:\n${r.stderr.slice(0, 600)}`);
assert.match(r.stderr, /Point-Blank Range without adjacency => no Zero Range bonus/, 'spec fails at the first unmet expectation');
console.log('ECG-009 spec is failure-first OK');
