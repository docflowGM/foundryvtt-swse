// EXT-6 failure-first SPECIFICATION (Engine Contract Extension workstream; not a rolling-suite file until the owner approves and lands the change).
// docs/audits/engine-contract-extension-proposal.md section 2.6. The PrerequisiteEvaluator `or` handler must treat each entry of `groups` as an AND
// (all members) and pass when ANY group passes; the flat `conditions` form keeps its meaning. Today evalOr flattens `groups`, so holding one leaf
// of one AND group passes a prerequisite such as "(Droid and Strength 13) or (Cyborg Hybrid and Constitution 13)".
// Expected today: FAILS at "(A and B) or (C and D): holder of A and D (one from each group) must not pass". Run with the foundry shim preloaded:
//   node --import ./tests/helpers/foundry-shim/preload.mjs tests/contract-gap-specs/eew-06-nested-prerequisites.spec.mjs
import assert from 'node:assert/strict';
const { evaluatePrerequisite } = await import('/systems/foundryvtt-swse/scripts/engine/progression/prerequisites/prerequisite-evaluator.js');

const has = (...names) => ({ species: { has: (n) => names.includes(n), isDroid: false } });
const leaf = (name) => ({ type: 'species', name });
const nested = { type: 'or', groups: [[leaf('A'), leaf('B')], [leaf('C'), leaf('D')]] };
const passed = (snapshot, req) => evaluatePrerequisite(snapshot, req).passed === true;

// Behavior that already holds and must keep holding (regression pins).
assert.equal(passed(has('A'), { type: 'or', conditions: [leaf('A'), leaf('B')] }), true, 'flat OR: one member passes');
assert.equal(passed(has('X'), { type: 'or', conditions: [leaf('A'), leaf('B')] }), false, 'flat OR: no member fails');

// The contract under specification.
assert.equal(passed(has('A', 'B'), nested), true, '(A and B) or (C and D): holder of A and B passes');
assert.equal(passed(has('C', 'D'), nested), true, '(A and B) or (C and D): holder of C and D passes');
assert.equal(passed(has('A', 'D'), nested), false, '(A and B) or (C and D): holder of A and D (one from each group) must not pass');
assert.equal(passed(has('A'), nested), false, '(A and B) or (C and D): holder of only A must not pass');
assert.equal(passed(has('X'), nested), false, '(A and B) or (C and D): holder of nothing fails');
assert.equal(passed(has('A', 'B'), { type: 'or', groups: [] }), false, 'empty OR fails closed');
console.log('eew-06 nested prerequisites spec: PASS');
