// Implant Training (Knights of the Old Republic Campaign Guide p.33, certified with the official errata): "You are not moved one extra step down the
// condition track when an implant would normally cause that extra step." Only the Condition Track protection is certified; the errata supersedes the printed
// table's Will Defense summary, so this test deliberately does NOT assert any Will Defense suppression (ImplantRules.getWillDefensePenalty suppresses it today,
// which the certification record calls unsupported; that defect is outside this write boundary and is recorded in the F11 report).
// Offline verification through the single Condition Track authority (ConditionTrackRules.resolveConditionShift) and ImplantRules.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = { callAll: () => {}, on: () => {} };
const { ConditionTrackRules } = await import('/systems/foundryvtt-swse/scripts/engine/combat/ConditionTrackRules.js');
const { ImplantRules } = await import('/systems/foundryvtt-swse/scripts/engine/implants/ImplantRules.js');
const implant = { type: 'equipment', name: 'Implant', system: { tags: ['implant'], equipped: true, active: true } };
const training = { type: 'feat', name: 'Implant Training', system: {} };
const mk = (items, ct = 0) => ({ id: 'a', name: 'A', type: 'character', items, system: { conditionTrack: { current: ct } }, flags: {} });

assert.equal(ImplantRules.hasActiveImplant(mk([implant])), true, 'fixture is an implant bearer');
let s = ConditionTrackRules.resolveConditionShift(mk([implant]), 1);
assert.equal(s.appliedShift, 2, 'implant without the feat: one extra step down');
s = ConditionTrackRules.resolveConditionShift(mk([implant, training]), 1);
assert.equal(s.appliedShift, 1, 'Implant Training: no extra step');
assert.equal(s.implantExtraStep, 0);
assert.equal(ConditionTrackRules.resolveConditionShift(mk([training]), 1).appliedShift, 1, 'the feat alone changes nothing');
assert.equal(ImplantRules.getConditionTrackExtraStep(mk([implant], 2), -1), 0, 'recovery (up the track) never gets an extra step');
assert.equal(ImplantRules.hasImplantTraining(mk([{ ...training, system: { disabled: true } }])), false, 'a disabled feat does not count');
console.log('implant-training-condition-track OK');
