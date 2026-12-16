// Triage Scan (Scavenger's Guide to Droids p.26): standard action, DC 20 Treat Injury; on success you learn whether the organic characters
// in range/LOS are below one half of their hit points and their Condition Track step. Range/LOS is table-declared; read-only; droids/vehicles excluded.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {}; globalThis.foundry.utils = globalThis.foundry.utils ?? {}; globalThis.foundry.utils.randomID ??= () => 'x'; globalThis.foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.applications = globalThis.foundry.applications ?? { api: { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => B } };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() {} }; globalThis.SWSE = {};
globalThis.game = { ...(globalThis.game ?? {}), user: { id: 'u', isGM: true }, combat: null, actors: { get: () => null }, users: [{ id: 'gm', isGM: true }] };
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
const { TreatInjuryTalentActions: T, TREAT_INJURY_TALENT_IO: IO } = await import('/systems/foundryvtt-swse/scripts/engine/talent/treat-injury-talent-actions.js');
const posts = []; SWSEChat.postHTML = async (p) => { posts.push(p); return {}; };
let shifted = 0; ActorEngine.applyConditionShift = async () => { shifted++; return { applied: 0 }; };
let updated = 0; ActorEngine.updateActor = async () => { updated++; return {}; };
const spent = []; let permit = true; const rolled = []; let rollResult = { total: 21 };
IO.spendAction = async (a, type, meta) => { spent.push([type, meta.actionName]); return { permitted: permit, allowed: permit, rollback: async () => { spent.push(['rollback']); return true; } }; };
IO.rollSkillCheck = async (a, key, o) => { rolled.push([key, o.dc, o.source]); return rollResult; };
const mk = (id, hp, max, ct, extra = {}) => ({ id, name: id, type: 'character', items: [], system: { hp: { value: hp, max }, conditionTrack: { current: ct } }, ...extra });
const medic = (extra = []) => ({ id: 'm', name: 'MD-1', type: 'droid', items: [{ type: 'talent', name: 'Triage Scan' }, ...extra], system: {}, testUserPermission: () => false });
const reset = () => { spent.length = 0; rolled.length = 0; posts.length = 0; permit = true; rollResult = { total: 21 }; shifted = 0; updated = 0; };

reset(); let r = await T.triageScan(medic(), [mk('a', 9, 20, 2), mk('b', 10, 20, 0), mk('c', 20, 20, 5)]);
assert.equal(r.success, true);
assert.deepEqual(spent, [['standard', 'Triage Scan']]);
assert.deepEqual(rolled, [['treatInjury', 20, 'triage-scan']]);
assert.deepEqual(r.report.map((x) => [x.name, x.belowHalfHp, x.conditionStep]), [['a', true, 2], ['b', false, 0], ['c', false, 5]], 'strictly below one half: 10/20 is not below');
assert.equal(shifted + updated, 0, 'read-only: no actor is modified');
assert.deepEqual(posts[0].whisper, ['gm'], 'report is whispered, not broadcast');

// Fail closed: no GM and no owner resolves => the success card carries no target data and the report is withheld (never a public broadcast of HP/CT).
{
  const savedUsers = globalThis.game.users; globalThis.game.users = [];
  reset(); r = await T.triageScan(medic(), [mk('a', 1, 20, 3)]);
  globalThis.game.users = savedUsers;
  assert.equal(r.success, true); assert.equal(r.reportWithheld, true); assert.deepEqual(r.report, []);
  assert.equal(posts.length, 1); assert(!posts[0].whisper, 'no whisper field is set');
  assert(!/Condition Track step|below one half|hit points/.test(posts[0].content), 'the public card reveals no target data');
  assert.match(posts[0].content, /report was withheld/);
}

reset(); r = await T.triageScan(medic(), [mk('d', 1, 20, 1, { type: 'droid' }), mk('v', 1, 20, 1, { type: 'vehicle' })]);
assert.deepEqual(r.report.map((x) => x.organic), [false, false], 'droids and vehicles are not organic');

reset(); rollResult = { total: 19 }; r = await T.triageScan(medic(), [mk('a', 1, 20, 1)]);
assert.equal(r.reason, 'check-failed'); assert.deepEqual(spent, [['standard', 'Triage Scan']], 'action spent on a failed check'); assert(!posts[0].whisper, 'failure card reveals nothing'); assert(!/Condition Track step/.test(posts[0].content));

reset(); rollResult = null; r = await T.triageScan(medic(), [mk('a', 1, 20, 1)]);
assert.equal(r.reason, 'roll-cancelled'); assert.deepEqual(spent.at(-1), ['rollback'], 'cancelled roll returns the action');

reset(); permit = false; r = await T.triageScan(medic(), [mk('a', 1, 20, 1)]);
assert.equal(r.reason, 'insufficient-action'); assert.equal(rolled.length, 0);

reset(); r = await T.triageScan({ ...medic(), items: [] }, [mk('a', 1, 20, 1)]);
assert.equal(r.reason, 'no-talent'); assert.equal(spent.length, 0);

reset(); r = await T.triageScan(medic(), []);
assert.equal(r.success, true); assert.match(posts[0].content, /No creatures were declared/);
console.log('talent-triage-scan OK');
