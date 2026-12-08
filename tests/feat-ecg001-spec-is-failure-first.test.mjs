// Phase 5C — ECG-001 failure-first evidence. The spec tests/contract-gap-specs/ecg-001-power-attack-max-bound.spec.mjs (owner-approved
// maxBound contract, implemented by the general architectural workstream) must FAIL on the protected baseline, and fail exactly at the
// Power Attack BAB bound. When the protected change lands this guard fails on purpose: move the spec into the rolling suite, delete this
// guard, flip tests/feat-m1b-power-attack-contract-gap.test.mjs, and advance the ratchet baseline through the reviewed update path.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const r = spawnSync(process.execPath, ['tests/contract-gap-specs/ecg-001-power-attack-max-bound.spec.mjs'], { encoding: 'utf8' });
assert.notEqual(r.status, 0, 'ECG-001 spec unexpectedly passes: the protected maxBound change has landed; follow the steps in this file');
assert.match(r.stderr, /AssertionError/, `spec fails by assertion, not by crash:\n${r.stderr.slice(0, 600)}`);
assert.match(r.stderr, /Power Attack maxBound: BAB 12 => 12/, 'spec fails at the approved Power Attack BAB bound');
console.log('ECG-001 spec is failure-first on the protected baseline OK');
