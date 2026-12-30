import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
// Wave 20 R5 (condition/death/recovery restore group): autoRemoveOnRest had no reachable reader (houserule-liveness-audit.md).
// Its approved text is "Automatically remove temporary status effects when characters rest." The GM-confirmed `restCompleted` event exists
// (gm-healing-trigger.js); this wires the existing StatusEffectsMechanics.onRestCompleted to it, on the responsible GM client only.
registerFoundryPathLoader();
const hooks = [];
let enabled = true; let isGM = true;
const mk = (id, type, temp) => ({ id, type, system: {}, effects: [{ id: `${id}-e`, getFlag: (ns, k) => (k === 'temporary' ? temp : undefined) }] });
const actors = [mk('a', 'character', true), mk('b', 'character', false), mk('d', 'droid', true), mk('c', 'character', true)];
installFoundryShimGlobals({
  Hooks: { on: (n, f) => hooks.push([n, f]), once: () => {}, callAll: () => {} },
  game: {
    user: { id: 'u1', isGM: true, get isGM() { return isGM; } },
    users: { activeGM: null },
    actors,
    settings: { get: (ns, k) => (k === 'autoRemoveOnRest' ? enabled : undefined), set() {}, settings: new Map([['foundryvtt-swse.autoRemoveOnRest', {}]]) }
  }
});
const { StatusEffectsMechanics } = await import('/systems/foundryvtt-swse/scripts/houserules/houserule-status-effects.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
assert.equal(typeof StatusEffectsMechanics.registerRestRemoval, 'function', 'a narrow rest-only registration exists');
StatusEffectsMechanics.registerRestRemoval();
const rest = hooks.filter(([n]) => n === 'restCompleted');
assert.equal(rest.length, 1);
assert.equal(hooks.filter(([n]) => n === 'updateActor').length, 0, 'the unrelated duration-decrement updateActor hook is NOT registered');
const deleted = [];
ActorEngine.deleteActiveEffects = async (actor, ids) => { deleted.push([actor.id, ids]); };
const fire = (data) => rest[0][1](data);

await fire({ actorIds: ['a', 'b', 'd'] });
assert.deepEqual(deleted, [['a', ['a-e']]], 'only in-scope organic actors lose their temporary effects');
deleted.length = 0;
enabled = false; await fire({ actorIds: ['a'] });
assert.equal(deleted.length, 0, 'setting off: nothing removed');
enabled = true; isGM = false; await fire({ actorIds: ['a'] });
assert.equal(deleted.length, 0, 'a non-GM client never acts');
isGM = true; await fire({});
assert.deepEqual(deleted.map((d) => d[0]).sort(), ['a', 'c'], 'no actorIds scope: every organic actor');

const { HOUSERULE_MANIFEST } = await import('../scripts/houserules/houserules-manifest.js');
const e = HOUSERULE_MANIFEST.find((x) => x.key === 'autoRemoveOnRest');
assert.equal(e.status, 'wired');
console.log('houserule-auto-remove-on-rest OK');
import { readFileSync } from 'node:fs';
assert.match(readFileSync(new URL('../scripts/core/settings.js', import.meta.url), 'utf8'), /registerHouseruleRuntimeHooks\(\);/, 'called from the live settings init');
