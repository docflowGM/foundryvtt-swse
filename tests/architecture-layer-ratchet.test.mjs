import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LAYERS, DECLARED_EXCEPTIONS, upwardPairs } from '../tools/architecture-census/layers.mjs';
// D-21: the A-P1 layer model is enforced as a ratchet. Direction: lower layer -> higher layer is an upward edge.
const edges = { 'infrastructure -> actor-core': 3, 'actor-core -> infrastructure': 99, 'combat -> equipment': 40, 'ui-shell -> combat': 7, 'rolls -> combat': 2, 'unknown-domain -> combat': 5, 'combat -> unknown-domain': 5 };
const up = upwardPairs(edges);
assert.deepEqual(up, { 'infrastructure -> actor-core': 3, 'rolls -> combat': 2 }, 'only strictly upward pairs between known layers are counted (peers, downward and unlayered are not)');
assert.equal(LAYERS.infrastructure, 0); assert.equal(LAYERS['ui-shell'], 4); assert.ok(LAYERS.progression > LAYERS.combat);
for (const e of DECLARED_EXCEPTIONS) assert.ok(e.from && e.to && String(e.reason ?? '').length > 20, 'a declared exception names both domains and a real justification');
// baseline presence: the ratchet cannot silently disappear
const base = JSON.parse(readFileSync(new URL('../data/audits/architecture-census/implementation/ratchet-baseline.json', import.meta.url), 'utf8'));
assert.ok(Number.isInteger(base.aggregate.upwardLayerEdges) && base.aggregate.upwardLayerEdges > 0, 'aggregate upwardLayerEdges has a recorded limit');
assert.ok(base.perKey['P-LAYER-up'] && Object.keys(base.perKey['P-LAYER-up']).length > 0, 'per-pair upward limits are recorded');
assert.equal(base.aggregate.upwardLayerEdges, Object.values(base.perKey['P-LAYER-up']).reduce((a, b) => a + b, 0), 'aggregate equals the sum of the pair limits');
console.log('architecture-layer-ratchet OK');
