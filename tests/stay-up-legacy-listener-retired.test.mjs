// Stay Up (certified: once per encounter, when you would take damage from an attack, take half damage and move -1 step along the Condition Track).
// The legacy swse.damage-before listener could never deliver half damage (Hooks.callAll does not await its async Dialog), yet it charged the track and the
// use. It is retired; DamageResolutionEngine is the single executor (options.stayUp).
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
const registered = [];
globalThis.Hooks = { callAll: () => {}, on: (name) => { registered.push(name); }, once: () => {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
const { FeatActionListeners } = await import('/systems/foundryvtt-swse/scripts/engine/feats/feat-action-listeners.js');
FeatActionListeners.initialize();
assert(!registered.includes('swse.damage-before'), 'no legacy pre-damage Stay Up listener is registered');
assert(registered.includes('swse.coupDeGrace'), 'Sadistic Strike listener is untouched');

const { DamageResolutionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/damage-resolution-engine.js');
const stayUp = { type: 'feat', name: 'Stay Up', system: { abilityMeta: { resourceRules: { conditionTrack: [{ type: 'STAY_UP_HALF_DAMAGE_AND_CT' }] } } } };
const mk = (items) => ({ id: 'a', name: 'A', type: 'character', items, system: { hp: { value: 40, max: 40 }, conditionTrack: { current: 0 }, level: 1, abilities: {}, derived: { damageThreshold: { total: 100 } } }, getFlag: () => null, flags: {} });
let r = await DamageResolutionEngine.resolveDamage({ actor: mk([stayUp]), damage: 10, options: { stayUp: true } });
assert.equal(r.damageToHP, 5, 'half damage');
assert.equal(r.conditionDelta, 1, 'one step down the Condition Track');
assert.equal(r.stayUp?.applied, true);
r = await DamageResolutionEngine.resolveDamage({ actor: mk([stayUp]), damage: 10, options: {} });
assert.equal(r.damageToHP, 10, 'not used unless the player chooses it');
assert.equal(r.conditionDelta, 0);
r = await DamageResolutionEngine.resolveDamage({ actor: mk([]), damage: 10, options: { stayUp: true } });
assert.equal(r.damageToHP, 10, 'requires the feat');
console.log('stay-up-legacy-listener-retired OK');
