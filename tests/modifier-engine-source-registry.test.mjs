import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// PKG-C2 / F-ABL-008: the modifier source order is data (ModifierEngine.SOURCE_COLLECTORS) and observable behavior. This characterization test pins the
// order, the droid-only / vehicle-only conditions, the throw-to-empty contract, and the preserved (un-awaited) vehicle collector behavior.
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
const { ModifierEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js');
const { swseLogger } = await import('/systems/foundryvtt-swse/scripts/utils/logger.js');
for (const l of ['debug', 'info', 'warn', 'error', 'log']) if (swseLogger[l]) swseLogger[l] = () => {};

assert.deepEqual(ModifierEngine.SOURCE_COLLECTORS.map(s => s.id), ['feats', 'talents', 'species', 'background', 'encumbrance', 'conditions', 'items', 'weapons', 'droid-mods', 'vehicle-mods', 'custom', 'passive', 'active-effects', 'effect-intents'], 'collection order is pinned');
assert.ok(Object.isFrozen(ModifierEngine.SOURCE_COLLECTORS), 'the registry is frozen');

const methods = { feats: '_getFeatModifiers', talents: '_getTalentModifiers', species: '_getSpeciesModifiers', background: '_getBackgroundModifiers', encumbrance: '_getEncumbranceModifiers', conditions: '_getConditionModifiers', items: '_getItemModifiers', weapons: '_getWeaponModifiers', 'droid-mods': '_getDroidModModifiers', 'vehicle-mods': '_getVehicleModModifiers', custom: '_getCustomModifiers', passive: '_getPassiveModifiers', 'active-effects': '_getActiveEffectModifiers', 'effect-intents': '_getEffectIntentModifiers' };
const saved = { followsDroid: ModifierEngine._followsDroidRules, sig: ModifierEngine._actorModifierSourceSignature };
for (const m of Object.values(methods)) saved[m] = ModifierEngine[m];
const calls = [];
const stub = (id, value) => (actor) => { calls.push(id); return value ?? [{ id, target: `t.${id}` }]; };
ModifierEngine._actorModifierSourceSignature = () => null; // bypass the cache
try {
  const install = (over = {}) => { for (const [id, m] of Object.entries(methods)) ModifierEngine[m] = over[id] ?? stub(id); ModifierEngine._followsDroidRules = over.followsDroid ?? (() => false); calls.length = 0; };

  // character: every non-conditional source, in order
  install();
  let out = await ModifierEngine.getAllModifiers({ id: 'c', type: 'character', name: 'C' });
  assert.deepEqual(out.map(m => m.id), ['feats', 'talents', 'species', 'background', 'encumbrance', 'conditions', 'items', 'weapons', 'custom', 'passive', 'active-effects', 'effect-intents']);

  // droid-rules actor adds the (awaited) droid source between weapons and custom
  install({ followsDroid: () => true, 'droid-mods': async () => [{ id: 'droid-mods' }] });
  out = await ModifierEngine.getAllModifiers({ id: 'd', type: 'npc', name: 'D' });
  assert.deepEqual(out.map(m => m.id), ['feats', 'talents', 'species', 'background', 'encumbrance', 'conditions', 'items', 'weapons', 'droid-mods', 'custom', 'passive', 'active-effects', 'effect-intents']);

  // vehicle: the collector is called, but its async result is NOT awaited, so legacy installedSystems modifiers never apply (preserved behavior)
  install({ 'vehicle-mods': async () => { calls.push('vehicle-mods'); return [{ id: 'vehicle-mods' }]; } });
  out = await ModifierEngine.getAllModifiers({ id: 'v', type: 'vehicle', name: 'V' });
  assert.ok(calls.includes('vehicle-mods'), 'the vehicle collector runs');
  assert.ok(!out.some(m => m.id === 'vehicle-mods'), 'its Promise result is discarded (defect candidate preserved)');

  // a throwing source returns [] for the whole collection
  install({ talents: () => { throw new Error('boom'); } });
  assert.deepEqual(await ModifierEngine.getAllModifiers({ id: 'x', type: 'character', name: 'X' }), []);
  assert.deepEqual(await ModifierEngine.getAllModifiers(null), []);

  console.log('modifier-engine source registry: ok');
} finally { Object.assign(ModifierEngine, { _followsDroidRules: saved.followsDroid, _actorModifierSourceSignature: saved.sig }); for (const m of Object.values(methods)) ModifierEngine[m] = saved[m]; }
