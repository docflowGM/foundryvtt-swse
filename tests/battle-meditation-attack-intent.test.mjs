// Battle Meditation (Core Rulebook p.40): +1 insight on attack rolls (Jedi Battle Commander: +2); Improved Battle Meditation: enemies -1.
// Failure-first: the old effects carried only unread flags, so activation changed no attack roll.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.game = { ...(globalThis.game ?? {}), settings: { get: () => false }, user: { isGM: true }, actors: { get: () => null } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {}, DialogV2: class {} };
const { battleMeditationEffectData } = await import('/systems/foundryvtt-swse/scripts/engine/talent/consular-talent-actions.js');
const { ModifierEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js');
const attack = (effects) => ModifierEngine.getEffectIntentModifiersForContext({ effects, items: [] }, { includeBroad: true, context: {} }).filter((m) => m.target === 'global.attack');
const eff = (e, id) => ({ ...e, id, origin: 'Actor.x' });

const one = attack([eff(battleMeditationEffectData('Battle Meditation', { talentName: 'Battle Meditation' }, { amount: 1 }), 'a')]);
assert.equal(one.length, 1); assert.equal(one[0].value, 1); assert.equal(one[0].type, 'insight');
console.log('PASS 1: Battle Meditation = +1 insight attack');
const cmd = attack([eff(battleMeditationEffectData('Battle Meditation', {}, { amount: 2 }), 'b')]);
assert.equal(cmd[0].value, 2); console.log('PASS 2: Jedi Battle Commander = +2 insight');
const pen = attack([eff(battleMeditationEffectData('IBM', {}, { penalty: true, amount: 1 }), 'c')]);
assert.equal(pen[0].value, -1); console.log('PASS 3: Improved Battle Meditation enemy penalty = -1');
const off = battleMeditationEffectData('x', {}, { amount: 1 }); off.disabled = true;
assert.equal(attack([eff(off, 'd')]).length, 0); console.log('PASS 4: disabled effect contributes nothing');
