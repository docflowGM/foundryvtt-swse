// Dull the Pain (FUCG p.102) and Battlefield Remedy (GaW p.21) through the shared Treat Injury adapter.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {}; globalThis.foundry.utils = globalThis.foundry.utils ?? {}; globalThis.foundry.utils.randomID ??= () => 'x'; globalThis.foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.applications = globalThis.foundry.applications ?? { api: { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => B } };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() {} }; globalThis.SWSE = {};
globalThis.game = { ...(globalThis.game ?? {}), user: { id: 'u', isGM: true }, combat: null, actors: { get: () => null } };
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
const { TreatInjuryTalentActions: T, TREAT_INJURY_TALENT_IO: IO } = await import('/systems/foundryvtt-swse/scripts/engine/talent/treat-injury-talent-actions.js');
SWSEChat.postHTML = async () => ({});
const shifts = []; let failShift = false;
ActorEngine.applyConditionShift = async (a, d, s) => { if (failShift) throw new Error('boom'); shifts.push([a.id, d, s]); return { applied: d, newCondition: Math.max(0, a.system.conditionTrack.current + d) }; };
const spent = []; let permit = true; const rolled = [];
IO.spendAction = async (a, type, meta) => { spent.push([type, meta.actionName]); return { permitted: permit, allowed: permit, rollback: async () => { spent.push(['rollback']); return true; } }; };
let rollResult = { total: 17 };
IO.rollSkillCheck = async (a, key, opts) => { rolled.push([key, opts.dc, opts.source]); return rollResult; };
const mk = (id, ct, talents = [], extra = {}) => ({ id, name: id, type: 'character', items: talents.map((n) => ({ type: 'talent', name: n })), system: { conditionTrack: { current: ct } }, ...extra });
const reset = () => { shifts.length = 0; spent.length = 0; rolled.length = 0; permit = true; failShift = false; rollResult = { total: 17 }; };

// Dull the Pain: full-round, Treat Injury DC 15, +1 step on success
reset(); let r = await T.dullThePain(mk('h', 0, ['Dull the Pain']), mk('p', 3), {});
assert.equal(r.success, true); assert.deepEqual(spent[0], ['full-round', 'Dull the Pain']); assert.deepEqual(rolled[0], ['treatInjury', 15, 'dull-the-pain']); assert.deepEqual(shifts[0], ['p', -1, 'Dull the Pain']);
// failure: action stays spent, no shift
reset(); rollResult = { total: 14 }; r = await T.dullThePain(mk('h', 0, ['Dull the Pain']), mk('p', 3), {});
assert.equal(r.reason, 'check-failed'); assert.equal(shifts.length, 0); assert.ok(!spent.some((s) => s[0] === 'rollback'), 'a made check keeps the action spent');
// cancelled roll: action returned
reset(); rollResult = null; r = await T.dullThePain(mk('h', 0, ['Dull the Pain']), mk('p', 3), {});
assert.equal(r.reason, 'roll-cancelled'); assert.deepEqual(spent.at(-1), ['rollback']);
// no talent, no target, droid, vehicle, no permission, already at top, no action: nothing spent or rolled
reset(); assert.equal((await T.dullThePain(mk('h', 0), mk('p', 3), {})).reason, 'no-talent');
assert.equal((await T.dullThePain(mk('h', 0, ['Dull the Pain']), null, {})).reason, 'illegal-target');
assert.equal((await T.dullThePain(mk('h', 0, ['Dull the Pain']), mk('d', 3, [], { type: 'droid' }), {})).reason, 'illegal-target');
assert.equal((await T.dullThePain(mk('h', 0, ['Dull the Pain']), mk('v', 3, [], { type: 'vehicle' }), {})).reason, 'illegal-target');
assert.equal((await T.dullThePain(mk('h', 0, ['Dull the Pain']), mk('x', 3, [], { canUserModify: () => false }), {})).reason, 'illegal-target');
assert.equal((await T.dullThePain(mk('h', 0, ['Dull the Pain']), mk('top', 0), {})).reason, 'nothing-to-restore');
assert.deepEqual([spent.length, rolled.length, shifts.length], [0, 0, 0]);
permit = false; assert.equal((await T.dullThePain(mk('h', 0, ['Dull the Pain']), mk('p', 3), {})).reason, 'insufficient-action'); assert.equal(rolled.length, 0, 'no check without the action');
// update failure after a successful check is reported, not silent
reset(); failShift = true; r = await T.dullThePain(mk('h', 0, ['Dull the Pain']), mk('p', 3), {}); assert.equal(r.reason, 'update-failed');

reset(); const H = () => mk('h', 0, ['Dull the Pain']);
// the real Skill Engine returns a Roll (a total, no success flag): the DC comparison is the adapter's
reset(); class FakeRoll { constructor(t) { this._t = t; } get total() { return this._t; } }
rollResult = new FakeRoll(15); assert.equal((await T.dullThePain(H(), mk('p', 3), {})).success, true, 'total 15 meets DC 15');
reset(); rollResult = new FakeRoll(14); assert.equal((await T.dullThePain(H(), mk('p', 3), {})).reason, 'check-failed');
// Condition Track rules refuse the step (applied 0): not reported as a movement
reset(); const real = ActorEngine.applyConditionShift; ActorEngine.applyConditionShift = async () => ({ applied: 0, newCondition: 3 });
r = await T.dullThePain(H(), mk('p', 3), {}); assert.equal(r.success, false); assert.equal(r.reason, 'no-condition-change');
ActorEngine.applyConditionShift = real;
reset(); failShift = true; r = await T.dullThePain(H(), mk('p', 3), {}); assert.equal(r.success, false); assert.equal(r.reason, 'update-failed'); failShift = false;

// Battlefield Remedy rider: only with the talent, +1 step, no extra check or action
reset(); assert.equal(await T.afterFirstAidSuccess(mk('m', 0), mk('p', 2)), null);
const rider = await T.afterFirstAidSuccess(mk('m', 0, ['Battlefield Remedy']), mk('p', 2));
assert.equal(rider.applied, true); assert.deepEqual(shifts, [['p', -1, 'Battlefield Remedy']]); assert.deepEqual([spent.length, rolled.length], [0, 0]);
assert.equal((await T.afterFirstAidSuccess(mk('m', 0, ['Battlefield Remedy']), mk('t', 0))).applied, false);
assert.equal((await T.afterFirstAidSuccess(mk('m', 0, ['Battlefield Remedy']), mk('d', 2, [], { type: 'droid' }))).applied, false);

// First Aid authority (GM Combat & Recovery): rider only on SUCCESS and only for first-aid
const { GMCombatRecoveryService: G } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/gm-combat-recovery-service.js');
ActorEngine.applyHealing = async () => {}; ActorEngine.updateActor = async () => {};
const medic = mk('medic', 0, ['Battlefield Remedy']); globalThis.game.actors = { get: (id) => (id === 'medic' ? medic : null) };
reset(); let fa = await G.performTreatInjury({ actors: [mk('p', 2)], workflow: 'first-aid', rollTotal: 20, treaterId: 'medic' });
assert.equal(fa.affected[0].battlefieldRemedy.applied, true); assert.equal(shifts.length, 1);
reset(); fa = await G.performTreatInjury({ actors: [mk('p', 2)], workflow: 'first-aid', rollTotal: 10, treaterId: 'medic' });
assert.equal(shifts.length, 0, 'failed First Aid: no rider');
reset(); fa = await G.performTreatInjury({ actors: [mk('p', 2)], workflow: 'surgery', rollTotal: 25, treaterId: 'medic' });
assert.equal(shifts.length, 0, 'only First Aid carries the rider');
reset(); fa = await G.performTreatInjury({ actors: [mk('p', 2)], workflow: 'first-aid', rollTotal: 20 });
assert.equal(shifts.length, 0, 'no treating actor: no rider');

// Acceptance review (owner): identity-first ownership, verified step, permissions, unresolved treater fails closed
reset();
const sid = (id) => ({ flags: { core: { sourceId: `Compendium.foundryvtt-swse.talents.Item.${id}` } } });
const linked = (name, id) => ({ id: 'm', name: 'm', type: 'character', items: [{ type: 'talent', name, ...sid(id) }], system: { conditionTrack: { current: 0 } } });
assert.equal((await T.afterFirstAidSuccess(linked('Battlefield Remedy', 'bc7647fb4684b80f'), mk('p', 2))).applied, true, 'canonical identity matches');
reset();
assert.equal(await T.afterFirstAidSuccess(linked('Battlefield Remedy', 'd32459fe16029f2a'), mk('p', 2)), null, 'same display name but another talent identity: no rider');
assert.equal(shifts.length, 0);
assert.equal(await T.afterFirstAidSuccess({ ...mk('m', 0, ['Battlefield Remedy']), items: [{ type: 'talent', name: 'Battlefield Remedy', system: { disabled: true } }] }, mk('p', 2)), null, 'disabled talent');
reset(); { const real2 = ActorEngine.applyConditionShift; ActorEngine.applyConditionShift = async () => ({ applied: 0, newCondition: 3 });
  const noStep = await T.afterFirstAidSuccess(mk('m', 0, ['Battlefield Remedy']), mk('p', 2)); ActorEngine.applyConditionShift = real2;
  assert.equal(noStep.applied, false); assert.equal(noStep.reason, 'no-condition-change', 'never report a step that did not happen'); }
reset(); assert.equal((await T.afterFirstAidSuccess(mk('m', 0, ['Battlefield Remedy'], { canUserModify: () => false }), mk('p', 2))).applied, false, 'unauthorized treating actor fails closed');
assert.equal(shifts.length, 0);
reset(); fa = await G.performTreatInjury({ actors: [mk('p', 2)], workflow: 'first-aid', rollTotal: 20, treaterId: 'ghost' });
assert.equal(fa.affected[0].battlefieldRemedy.reason, 'treating-actor-not-found'); assert.equal(shifts.length, 0);
console.log('treat-injury-talent-adapter OK');
