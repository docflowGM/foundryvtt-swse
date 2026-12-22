// EXT-6: nested AND/OR prerequisite evaluation in the canonical PrerequisiteEvaluator, the PRQ index grammar (`all` / `any` groups, nesting) and the
// compiled-leaf mapper. Also pins the before/after eligibility contract for the legacy `{type:'or', groups}` form: the fix may only make that form
// STRICTER (a group is an AND), never more permissive, and flat OR / flat AND behavior is unchanged.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
const say = console.log.bind(console);
for (const l of ['log', 'info', 'debug', 'warn']) console[l] = () => {};
registerFoundryPathLoader(); installFoundryShimGlobals();
const { evaluatePrerequisite } = await import('/systems/foundryvtt-swse/scripts/engine/progression/prerequisites/prerequisite-evaluator.js');
const { compiledLeafToRequirement } = await import('/systems/foundryvtt-swse/scripts/engine/progression/prerequisites/canonical-prerequisite-index.js');
const { buildIndex } = await import('../tools/build-canonical-prerequisite-index.mjs');

const has = (...names) => ({ species: { has: (n) => names.includes(n), isDroid: false } });
const leaf = (name) => ({ type: 'species', name });
const passed = (snap, req) => evaluatePrerequisite(snap, req).passed === true;

// Legacy `groups` form: each group is an AND.
const nested = { type: 'or', groups: [[leaf('A'), leaf('B')], [leaf('C'), leaf('D')]] };
assert.equal(passed(has('A', 'B'), nested), true);
assert.equal(passed(has('C', 'D'), nested), true);
assert.equal(passed(has('A', 'D'), nested), false, 'one member from each group must not pass');
assert.equal(passed(has('A'), nested), false);
assert.equal(passed(has('X'), nested), false);
assert.equal(passed(has('A', 'B'), { type: 'or', groups: [] }), false, 'empty OR fails closed');
assert.equal(passed(has('A'), { type: 'or', groups: [[]] }), false, 'empty group fails closed');
// Flat forms unchanged.
assert.equal(passed(has('A'), { type: 'or', conditions: [leaf('A'), leaf('B')] }), true);
assert.equal(passed(has('X'), { type: 'or', conditions: [leaf('A'), leaf('B')] }), false);

// all / any, nested to three levels: A and (B or (C and D))
const deep = { type: 'all', conditions: [leaf('A'), { type: 'any', conditions: [leaf('B'), { type: 'all', conditions: [leaf('C'), leaf('D')] }] }] };
assert.equal(passed(has('A', 'B'), deep), true);
assert.equal(passed(has('A', 'C', 'D'), deep), true);
assert.equal(passed(has('A', 'C'), deep), false);
assert.equal(passed(has('B', 'C', 'D'), deep), false, 'the outer AND member A is required');
assert.equal(passed(has('A'), deep), false);
assert.equal(passed(has('A', 'B'), { type: 'all', conditions: [] }), false, 'empty all fails closed');
assert.equal(passed(has('A'), { type: 'any', conditions: [] }), false, 'empty any fails closed');

// Unresolved / advisory members never satisfy a group.
const unknown = { type: 'unknown', raw: 'GM discretion' };
assert.equal(passed(has('A'), { type: 'any', conditions: [unknown, leaf('B')] }), false);
assert.equal(passed(has('B'), { type: 'any', conditions: [unknown, leaf('B')] }), true);
assert.equal(passed(has('A'), { type: 'all', conditions: [leaf('A'), unknown] }), false);

// Malformed members fail closed (review 2026-12-14): evaluatePrerequisite itself passes a non-object standalone requirement, so the group must reject them.
for (const bad of [null, undefined, 0, 'A', true, {}, { type: 'no-such-type' }, { type: 42 }, []]) {
  assert.equal(passed(has('A'), { type: 'all', conditions: [bad] }), false, `all:[${JSON.stringify(bad)}]`);
  assert.equal(passed(has('A'), { type: 'any', conditions: [bad] }), false, `any:[${JSON.stringify(bad)}]`);
  assert.equal(passed(has('A'), { type: 'or', conditions: [bad] }), false, `or:[${JSON.stringify(bad)}]`);
  assert.equal(passed(has('A'), { type: 'or', groups: [[bad]] }), false, `or groups:[[${JSON.stringify(bad)}]]`);
  assert.equal(passed(has('A'), { type: 'all', conditions: [leaf('A'), bad] }), false, `valid AND malformed must not pass: ${JSON.stringify(bad)}`);
  assert.equal(passed(has('A'), { type: 'or', groups: [[leaf('A'), bad]] }), false, `valid AND malformed group must not pass: ${JSON.stringify(bad)}`);
  assert.equal(passed(has('A'), { type: 'any', conditions: [bad, leaf('A')] }), true, `a valid alternative still satisfies an any group: ${JSON.stringify(bad)}`);
}
assert.equal(passed(has('A'), { type: 'all', conditions: [leaf('A'), [leaf('A'), []]] }), false, 'empty nested array group fails closed');
assert.equal(passed(has('A'), { type: 'all', conditions: [leaf('A'), [leaf('A')]] }), true, 'well-formed nested array group still works');
// standalone behavior is intentionally unchanged
assert.equal(evaluatePrerequisite(has('A'), null).passed, true, 'evaluatePrerequisite standalone non-object behavior is unchanged');

// Index grammar: compiled `any`/`all` map to evaluator groups; an unmappable member nulls the whole group (caller fails closed).
const compiled = { type: 'any', conditions: [{ type: 'all', conditions: [{ type: 'bab', min: 5 }, { type: 'attribute', ability: 'str', min: 13 }] }, { type: 'species', species: ['Droid'] }] };
const req = compiledLeafToRequirement(compiled);
assert.equal(req.type, 'any'); assert.equal(req.conditions[0].type, 'all'); assert.equal(req.conditions[0].conditions.length, 2);
assert.equal(compiledLeafToRequirement({ type: 'any', conditions: [{ type: 'nope' }] }), null);
assert.equal(compiledLeafToRequirement({ type: 'all', conditions: [] }), null);

// Generator accepts nested groups, still rejects unknown group/leaf types, and keeps an empty nested group out of COMPILED.
const rec = (id, st) => ({ _id: id, name: `T${id}`, system: { prerequisites: 'A and B or C', prerequisitesStructured: st } });
const ok = buildIndex({ feats: [rec('aaaaaaaaaaaaaaaa', { type: 'any', conditions: [{ type: 'all', conditions: [{ type: 'species', species: ['A'] }, { type: 'species', species: ['B'] }] }, { type: 'species', species: ['C'] }] })], talents: [] });
assert.deepEqual(ok.errors, []);
const e = Object.values(ok.index.entries)[0];
assert.equal(e.state, 'COMPILED'); assert.equal(e.structure.type, 'any'); assert.equal(e.structure.conditions[0].type, 'all');
const empty = Object.values(buildIndex({ feats: [rec('bbbbbbbbbbbbbbbb', { type: 'all', conditions: [{ type: 'any', conditions: [] }] })], talents: [] }).index.entries)[0];
assert.notEqual(empty.state, 'COMPILED');
assert.ok(buildIndex({ feats: [rec('cccccccccccccccc', { type: 'xor', conditions: [{ type: 'bab', min: 1 }] })], talents: [] }).errors.length > 0);
assert.ok(buildIndex({ feats: [rec('dddddddddddddddd', { type: 'all', conditions: [{ type: 'bogus' }] })], talents: [] }).errors.length > 0);

// Before/after eligibility over every shipped legacy `groups` record: for every combination of satisfied leaves, AFTER implies BEFORE (before = flattened).
const { normalizePrerequisiteString } = await import('/systems/foundryvtt-swse/scripts/engine/progression/prerequisites/prerequisite-normalizer.js');
let records = 0, tightened = 0;
for (const pack of ['feats', 'talents']) {
  for (const l of fs.readFileSync(`packs/${pack}.db`, 'utf8').split('\n').filter(Boolean)) {
    const r = JSON.parse(l); const t = r.system?.prerequisites ?? r.system?.prerequisite;
    if (typeof t !== 'string') continue;
    const g = normalizePrerequisiteString(t).find((x) => x.type === 'or' && x.groups);
    if (!g) continue;
    const leaves = g.groups.flat(); if (leaves.length > 10) continue;
    records++;
    const key = (x) => JSON.stringify(x);
    let differs = false;
    for (let mask = 0; mask < (1 << leaves.length); mask++) {
      const sat = new Set(leaves.filter((_, i) => mask & (1 << i)).map(key));
      const before = leaves.some((x) => sat.has(key(x)));
      const after = g.groups.some((grp) => grp.length > 0 && grp.every((x) => sat.has(key(x))));
      assert.ok(!after || before, `${r.name}: nesting fix must never grant eligibility the flattened form denied`);
      if (before !== after) differs = true;
    }
    if (differs) tightened++;
  }
}
assert.ok(records >= 30, `expected the legacy groups corpus, saw ${records}`);
say(`prerequisite nested groups: PASS (legacy groups records ${records}, stricter-than-flattened ${tightened})`);
