// Phase 5C ratchet — Layer C: behavioral invariants of the protected V2 combat engines. The real engines are executed by
// tests/helpers/phase-5c-combat-invariants.mjs and compared with the goldens frozen at the reviewed baseline. A feat correction
// conforms to combat; it never changes these values (attack/damage totals, typed stacking, critical multiplier, weapon dice and die
// steps, target-specific damage, Evasion ordering, defense aggregation, action costs, resource consumption, duplicate suppression).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { computeCombatInvariants } from './helpers/phase-5c-combat-invariants.mjs';

const goldens = JSON.parse(fs.readFileSync('data/audits/phase-5c-ratchet/combat-invariant-goldens.json', 'utf8'));
const manifest = JSON.parse(fs.readFileSync('data/audits/phase-5c-ratchet/protected-combat-contracts.json', 'utf8'));
assert.equal(goldens.baselineCommit, manifest.baselineCommit, 'goldens were frozen at the protected baseline');
const actual = computeCombatInvariants();
assert.deepEqual(Object.keys(actual).sort(), Object.keys(goldens.invariants).sort(), 'scenario set unchanged');
for (const [k, v] of Object.entries(goldens.invariants)) assert.deepEqual(actual[k], v, `combat invariant "${k}" changed`);
for (const [k, v] of Object.entries(actual)) assert.ok(!(v && typeof v === 'object' && 'error' in v), `scenario "${k}" must execute (${JSON.stringify(v)})`);

// Spot semantics (so a wholesale golden rewrite is visible in review, not only as data).
const g = goldens.invariants;
assert.equal(g.stackCompetenceHighestOnly, 3); assert.equal(g.stackDodgeStacks, 2); assert.equal(g.stackCircumstanceSameSource, 2);
assert.equal(g.criticalMultiplierMelee, 2, 'no D&D-style confirmation: multiplier only');
assert.equal(g.targetedAreaSelected.amount, 25); assert.equal(g.targetedAreaOtherTarget.amount, 20);
assert.equal(g.targetedAreaThenImprovedEvasionHit.amount, 12, '+5 enters before Improved Evasion halves');
assert.equal(g.targetedAreaReapplyRefused.amount, 25, 'per-target packet bonus applies once');
assert.equal(g.attackOptionDedupeById, 1);
console.log(`phase-5c ratchet Layer C OK (${Object.keys(actual).length} invariants)`);
