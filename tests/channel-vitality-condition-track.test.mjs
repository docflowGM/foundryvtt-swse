// Channel Vitality (certified: "As a swift action, you can move -1 step down the condition track to gain a temporary Force Point; it lasts until the end of your turn").
// The Condition Track move must go through ActorEngine.applyConditionShift (cap + implant extra step owned there), never a direct system.conditionTrack.current write,
// and no temporary Force Point is granted when the track did not actually move.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };

const src = fs.readFileSync('scripts/engine/talent/force-adept-talent-actions.js', 'utf8');
assert(!/conditionTrack\.current'\s*:/.test(src), 'force-adept talents must not write system.conditionTrack.current directly');

const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
const { ForceAdeptTalentActions } = await import('/systems/foundryvtt-swse/scripts/engine/talent/force-adept-talent-actions.js');
SWSEChat.postHTML = async () => ({});
const shifts = []; const updates = []; let applied = 1;
ActorEngine.applyConditionShift = async (a, d, s) => { shifts.push([a.id, d, s]); return { applied, newCondition: a.system.conditionTrack.current + applied }; };
ActorEngine.updateActor = async (a, u) => { updates.push(u); return {}; };
ActorEngine.updateActorFlags = async (a, ns, key, val) => { updates.push({ flag: key, val }); return {}; };
const mk = (ct, talents) => ({ id: 'a', name: 'Adept', type: 'character', items: talents.map((n) => ({ type: 'talent', name: n })), system: { conditionTrack: { current: ct }, bonusForcePoints: { value: 0, max: 0, entries: [] } }, getFlag: () => null });

let r = await ForceAdeptTalentActions.promptChannelVitality(mk(1, ['Channel Vitality']));
assert.deepEqual(shifts, [['a', 1, 'channel-vitality']], 'worsens by exactly one step through applyConditionShift');
assert(!updates.some((u) => u && Object.keys(u).some((k) => k === 'system.conditionTrack.current')), 'no direct Condition Track write');
assert(updates.length >= 1, 'temporary Force Point granted when the track moved');

shifts.length = 0; updates.length = 0; applied = 0; // engine refuses/at boundary: cost not paid
await ForceAdeptTalentActions.promptChannelVitality(mk(5, ['Channel Vitality']));
assert.equal(shifts.length, 1);
assert.equal(updates.length, 0, 'no temporary Force Point when the Condition Track did not move');

shifts.length = 0; updates.length = 0; applied = 1; // no talent: nothing happens
await ForceAdeptTalentActions.promptChannelVitality(mk(0, []));
assert.equal(shifts.length, 0);
assert.equal(updates.length, 0);
console.log('channel-vitality condition-track routing OK');
