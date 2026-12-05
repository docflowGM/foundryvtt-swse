// Phase 5C — ECG-014 failure-first evidence: the feat on-hit effect routing spec must FAIL today at its first unmet expectation.
// When the general workstream lands the routing contract this guard fails on purpose: re-declare the part-A feats against the new route,
// move the spec into the rolling suite, delete this guard, and update the registry/convergence review.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const r = spawnSync(process.execPath, ['tests/contract-gap-specs/ecg-014-feat-on-hit-effect-routing.spec.mjs'], { encoding: 'utf8' });
assert.notEqual(r.status, 0, 'ECG-014 spec unexpectedly passes: the contract has landed; follow the steps in this file');
assert.match(r.stderr, /AssertionError/, `spec fails by assertion, not by crash:\n${r.stderr.slice(0, 600)}`);
assert.match(r.stderr, /Staggering Attack skill penalty is executable, not a manual note/, 'spec fails at the first unmet expectation');
console.log('ECG-014 spec is failure-first OK');
