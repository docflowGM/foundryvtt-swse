// Phase 5C — ECG-020 failure-first evidence: the grapple-outcome spec must FAIL today, exactly at its first unmet expectation.
// When the grapple authority executes the printed outcomes this guard fails on purpose: move the spec into the rolling suite, delete this
// guard, and update the convergence review (Trip, Throw).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const r = spawnSync(process.execPath, ['tests/contract-gap-specs/ecg-020-grapple-feat-outcomes.spec.mjs'], { encoding: 'utf8' });
assert.notEqual(r.status, 0, 'ECG-020 spec unexpectedly passes: the outcomes have landed; follow the steps in this file');
assert.match(r.stderr, /AssertionError/, `spec fails by assertion, not by crash:\n${r.stderr.slice(0, 600)}`);
assert.match(r.stderr, /Trip => defender no longer Grappled/, 'spec fails at the first unmet expectation');
console.log('ECG-020 spec is failure-first OK');
