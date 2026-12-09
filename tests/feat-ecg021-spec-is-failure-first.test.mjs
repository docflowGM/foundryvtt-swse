// Phase 5C — ECG-021 part B failure-first evidence (Regenerative Healing optional delayed healing; owner source verification 2026-12-07,
// Rebellion Era Campaign Guide p.35). The spec must FAIL today, at its first unmet expectation. When applySecondWindImpl implements the
// choice this guard fails on purpose: move the spec into the rolling suite, delete this guard, and update the convergence review.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const r = spawnSync(process.execPath, ['tests/contract-gap-specs/ecg-021-regenerative-healing-choice.spec.mjs'], { encoding: 'utf8' });
assert.notEqual(r.status, 0, 'ECG-021 part B spec unexpectedly passes: the choice has landed; follow the steps in this file');
assert.match(r.stderr, /AssertionError/, `spec fails by assertion, not by crash:\n${r.stderr.slice(0, 600)}`);
assert.match(r.stderr, /not chosen: no delayed-healing schedule is recorded/, 'spec fails at the first unmet expectation');
console.log('ECG-021 part B spec is failure-first OK');
