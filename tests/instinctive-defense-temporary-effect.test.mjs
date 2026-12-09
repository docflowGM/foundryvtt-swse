// Feat workstream: Instinctive Defense (Unknown Regions p.27): free action on your turn, spend a Force Point: +2 to all Defenses
// until the start of your next turn. Defect: the resolver wrote legacy system.activeEffects entries with roundsRemaining that nothing
// decrements, so the +2 was permanent. It now creates managed EffectIntent ActiveEffects (read by ModifierEngine, expired by the combat hook).
// Own-turn activation stays table/declared (hybrid policy).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {}; globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.randomID ??= () => 'x'; globalThis.foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.applications = globalThis.foundry.applications ?? { api: { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => B } };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() {} };
globalThis.game = { ...(globalThis.game ?? {}), user: { id: 'gm', isGM: true }, combat: { id: 'c1', round: 2, turn: 0, combatant: { id: 'cb1', actor: { id: 'a1' } } } };

const src = await readFile(new URL('../scripts/engine/feats/meta-resource-feat-resolver.js', import.meta.url), 'utf8');
const body = src.slice(src.indexOf('static async applyTemporaryDefenseRule('), src.indexOf('CUSTOMIZATION CAPABILITIES'));
assert.ok(!/system\.activeEffects/.test(body), 'the legacy non-expiring system.activeEffects write is gone');

const { MetaResourceFeatResolver } = await import('/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js');
const { EffectIntentEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/effect-intent-engine.js');
const rule = { sourceId: 'f1', sourceName: 'Instinctive Defense', value: 2, duration: 'untilStartOfNextTurn', targets: ['defense.fortitude', 'defense.reflex', 'defense.will'], description: 'x' };
const built = MetaResourceFeatResolver.buildTemporaryDefenseEffects(rule);
assert.equal(built.length, 3);
const stamped = built.map((d) => EffectIntentEngine.stampLifecycle(d, { actor: { id: 'a1' } }));
const mods = stamped.map((d) => EffectIntentEngine.toModifierData(d, {}));
assert.deepEqual(mods.map((m) => m.target).sort(), ['defense.fortitude', 'defense.reflex', 'defense.will']);
assert.ok(mods.every((m) => m.value === 2 && m.type === 'untyped'), '+2 untyped to each defense');
for (const d of stamped) assert.equal(EffectIntentEngine.getLifecycle(d).duration, 'until-start-next-turn');

// Expiry: on the owner's next turn start the managed effects are disabled through ActorEngine.
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const updates = [];
ActorEngine.updateActiveEffects = async (a, u) => { updates.push(...u); };
const mk = (d, i) => ({ id: `e${i}`, disabled: false, name: d.name, flags: d.flags });
const actor = { id: 'a1', effects: stamped.map(mk), items: [], updateEmbeddedDocuments: async () => {} };
let r = await EffectIntentEngine.expireManagedEffectsForActor(actor, { timing: 'turn-start' });
assert.equal(r.expired, 0, 'same turn it was created: still active');
game.combat = { id: 'c1', round: 3, turn: 0, combatant: { id: 'cb1', actor: { id: 'a1' } } };
r = await EffectIntentEngine.expireManagedEffectsForActor(actor, { timing: 'turn-start' });
assert.equal(r.expired, 3, 'all three defense bonuses end at the start of the next turn');
console.log('instinctive-defense-temporary-effect: ok');
