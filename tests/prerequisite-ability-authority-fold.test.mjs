import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import { CASES } from './helpers/ability-prerequisite-matrix.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
// PKG-E1 (F-PRG-001): the canonical-ability prerequisite patch was folded into PrerequisiteChecker. The golden fixture was recorded from the PATCHED behavior of the
// removed module over a 400-case matrix (5 actor shapes x 10 prerequisite shapes x 4 pending shapes x 2 fallbacks); the folded checker must reproduce it exactly,
// with no registration step.
const { PrerequisiteChecker } = await import('/systems/foundryvtt-swse/scripts/data/prerequisite-checker.js');
const golden = JSON.parse(fs.readFileSync(new URL('./fixtures/ability-prerequisite-golden.json', import.meta.url), 'utf8'));
assert.equal(golden.length, CASES.length);
CASES.forEach((c, i) => {
  const got = JSON.parse(JSON.stringify(PrerequisiteChecker._checkAbilityRequirement(c.p, c.a, c.fb, c.pe)));
  assert.deepEqual(got, golden[i], `case ${i} (${c.an}/${c.pi}/${c.pn}/${c.fb})`);
});
assert.ok(golden.filter((r) => r?.canonicalAbilitySource).length > 100, 'fixture exercises the canonical overlay');
// The one deliberate divergence from the removed patch: an explicit draft score (attributes.finalValues / values) is authoritative, as the base reader documents.
{
  const actor = { system: { attributes: { str: { base: 10 } } } };
  const r = PrerequisiteChecker._checkAbilityRequirement({ ability: 'str', minimum: 13 }, actor, 10, { attributes: { finalValues: { str: 14 } } });
  assert.equal(r.met, true, 'draft finalValues win over the committed ledger');
  assert.equal(PrerequisiteChecker._checkAbilityRequirement({ ability: 'str', minimum: 13 }, actor, 10, { attributes: { increases: { str: 2 } } }).met, false, 'increases still overlay the ledger (10+2 < 13)');
}
assert.ok(!fs.existsSync(new URL('../scripts/patches/canonical-ability-prerequisite-hotfix.js', import.meta.url)), 'the patch module is gone');
console.log(`prerequisite-ability-authority-fold: ${CASES.length} cases identical OK`);
