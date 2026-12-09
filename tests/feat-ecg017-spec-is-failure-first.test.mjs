// Phase 5C — ECG-017 failure-first evidence: the slider-selection clamp spec must FAIL today, exactly at its first unmet expectation.
// When the general workstream clamps applied slider values this guard fails on purpose: move the spec into the rolling suite, delete this
// guard, and update the registry/convergence review (Melee Defense, Power Attack).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const r = spawnSync(process.execPath, ['tests/contract-gap-specs/ecg-017-slider-selection-clamp.spec.mjs'], { encoding: 'utf8' });
assert.notEqual(r.status, 0, 'ECG-017 spec unexpectedly passes: the clamp has landed; follow the steps in this file');
assert.match(r.stderr, /AssertionError/, `spec fails by assertion, not by crash:\n${r.stderr.slice(0, 600)}`);
assert.match(r.stderr, /Melee Defense BAB 2, select 5 => -2 \(clamped to BAB\)/, 'spec fails at the first unmet expectation');
console.log('ECG-017 spec is failure-first OK');
