// Skill Engine hard cutover, stage 4b: poison, vehicle and customization consumers make the canonical skill check or read the derived
// skill total. No consumer reads the never-written system.skills.<key>.total or rolls its own 1d20 + skill total.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.ui = globalThis.ui ?? { notifications: { warn: () => {}, info: () => {}, error: () => {} } };

let checks = 0;
const ok = (name) => { checks++; console.log(`ok - ${name}`); };
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

const { PoisonEngine } = await import('../scripts/engine/poison/poison-engine.js');

// 1. Treat Poison: the healer's canonical skill check, DC passed in, rerolls resolved before the treatment
{
  const calls = [];
  const healer = { id: 'h1', name: 'Medic' };
  const patient = { id: 'p1', name: 'Patient' };
  PoisonEngine._getActivePoisons = () => [{ id: 'i1', poisonKey: 'test-poison', poisonName: 'Test Poison', definition: { name: 'Test Poison', treatment: { skill: 'treat-injury' } } }];
  PoisonEngine._getTreatmentDC = () => 18;
  PoisonEngine._resolveActor = () => null;
  PoisonEngine._treatmentKitNote = () => '';
  PoisonEngine._postUtilityChat = async () => {};
  const treated = [];
  PoisonEngine.treatPoison = async (_a, opts) => { treated.push(opts.rollTotal); return { success: opts.rollTotal >= 18 }; };
  PoisonEngine._rollSkillCheck = async (actor, skillKey, options) => { calls.push({ actor, skillKey, options }); return { total: 21 }; };
  const r = await PoisonEngine.treatPoisonWithSkill({ targetActor: patient, healer });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].actor, healer);
  assert.equal(calls[0].skillKey, 'treatInjury', 'the poison record skill name maps to the Skill Engine key');
  assert.equal(calls[0].options.dc, 18);
  assert.equal(calls[0].options.resultConsumer, 'Treat Poison');
  assert.deepEqual(treated, [21], 'the treatment resolves with the check total');
  assert.equal(r.success, true);
  // a blocked or cancelled check never treats
  PoisonEngine._rollSkillCheck = async () => null;
  treated.length = 0;
  const blocked = await PoisonEngine.treatPoisonWithSkill({ targetActor: patient, healer });
  assert.equal(blocked.success, false);
  assert.deepEqual(treated, []);
  ok('Treat Poison: canonical check with the treatment DC; a blocked check treats nothing');
}

// 2. Modify Poison: canonical Knowledge (Life Sciences) check against the DC
{
  const calls = [];
  PoisonEngine._hasOwnedTalent = () => true;
  PoisonEngine._getTreatmentDC = () => 20;
  PoisonEngine._postUtilityChat = async () => {};
  PoisonEngine._rollSkillCheck = async (actor, skillKey, options) => { calls.push({ skillKey, options }); return { total: 19 }; };
  const r = await PoisonEngine._validateModifiedDelivery({ id: 'a1', name: 'Alchemist' }, { name: 'Venom', delivery: ['injury'] }, 'contact');
  assert.equal(calls[0].skillKey, 'knowledgeLifeSciences');
  assert.equal(calls[0].options.dc, 20);
  assert.equal(calls[0].options.resultConsumer, 'Modify Poison');
  assert.equal(r.success, false, '19 < DC 20');
  ok('Modify Poison: canonical Knowledge (Life Sciences) check against the DC');
}

// 3. Source pins
const poison = read('scripts/engine/poison/poison-engine.js');
assert.doesNotMatch(poison, /new Roll\(`1d20 \+ \$\{mod\}`\)/, 'no local 1d20 + skill total');
assert.doesNotMatch(poison, /_getSkillTotal/);
for (const file of ['scripts/engine/vehicles/custom-vehicle-construction-service.js', 'scripts/engine/vehicles/vehicle-installation-service.js']) {
  const src = read(file);
  assert.match(src, /\(roller \?\? canonicalSkillCheck\)\(/, `${file}: the canonical Mechanics check (roller is the seam)`);
  assert.doesNotMatch(src, /new Roll\('1d20'\)/, `${file}: no local d20`);
  assert.doesNotMatch(src, /system\?\.skills\?\.mechanics\?\.total/, `${file}: no read of the never-written skill total`);
}
const router = read('scripts/sheets/v2/vehicle-sheet/crew-skill-router.js');
assert.match(router, /if \(!roll && charge\.charged\) await charge\.handle\?\.rollback\?\.\(\);/, 'a completed crew check keeps its action charge');
assert.doesNotMatch(router, /result\?\.roll/, 'rollSkillCheck returns the Roll itself');
assert.equal(read('scripts/data/prerequisite-checker.js').includes('_actorSkillTotal'), false, 'the unreferenced raw-total reader is gone');
assert.equal((read('scripts/apps/customization/item-customization-workbench.js').match(/system\?\.derived\?\.skills\?\.useTheForce\?\.total/g) ?? []).length, 2);
ok('source: stage 4b consumers use the canonical check or the derived total');

console.log(`skill-engine-cutover-stage4b-consumers OK (${checks})`);
