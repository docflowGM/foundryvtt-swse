// F06 (rerolls): Desperate Gambit (Scum and Villainy p.21). Printed: "Once per turn, when you miss on an attack roll, you reroll the attack, but
// you take a -2 penalty to Reflex Defense until the end of your next turn. If your first attack missed because you rolled a Natural 1, you can
// still use this Feat, but you take a -5 penalty to Reflex Defense instead. You must accept the result of the second roll, even if it's worse."
// Defect found: the penalty branch required `button.dataset.rule` / `dataset.d20`, which no reroll button renders (holo-roll.hbs and
// full-attack-card-renderer.js emit data-cost and data-original-natural-d20 only), so the penalty was NEVER applied, and the full-attack
// resolver had no penalty branch at all. It also wrote a legacy non-expiring system.activeEffects entry. It now creates a managed EffectIntent
// penalty (until-end-next-turn) through ActorEngine.createActiveEffects on both reroll paths.
// Offline calculation evidence only; live Foundry acceptance is separate. The once-per-turn limit is tracked at the table (no turn-scope
// use authority exists; EncounterUseTracker is encounter-scoped).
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

const { MetaResourceFeatResolver: M } = await import('/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js');
const { EffectIntentEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/effect-intent-engine.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
// Desperate Gambit per-use identity (owner stacking ruling). Once-per-turn limit remains table-tracked; not enforced here.
// --- Per-use identity, cumulative stacking, independent expiry, idempotence (owner stacking ruling).
{
  const { ModifierUtils } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierUtils.js');
  const store = [];
  ActorEngine.createActiveEffects = async (a, data) => { data.forEach((d, i) => store.push({ ...d, id: `e${store.length + i}` })); return data; };
  const holder = { id: 'a1', effects: store };
  const mk = async (useId, nat) => M.applyRerollReflexPenalty(holder, { sourceId: 'f0', sourceName: 'Desperate Gambit', originalNaturalD20: nat, useId });
  const mods = (list) => list.map((e) => ({ ...EffectIntentEngine.toModifierData(e, {}), id: e.id, enabled: true }));
  const total = (list) => ModifierUtils.resolveStacking(mods(list)).reduce((n, m) => n + m.value, 0);

  await mk('use-A', 7); await mk('use-B', 9);
  assert.equal(store.length, 2, 'two distinct uses are two separate effects');
  assert.equal(total(store), -4, 'overlapping -2 and -2 are cumulative');
  await mk('use-C', 1);
  assert.equal(total(store), -9, 'overlapping -2, -2 and -5 (natural 1) are cumulative');
  assert.equal(total([store[0], store[2]]), -7, '-2 and -5 cumulative');

  // same use processed again (even sequentially or concurrently) is not applied twice
  const r = await mk('use-A', 7);
  assert.equal(r.duplicate, true);
  await Promise.all([mk('use-D', 7), mk('use-D', 7)]);
  assert.equal(store.filter((e) => e.flags['foundryvtt-swse'].rerollReflexPenaltyUse === 'use-D').length, 1, 'concurrent duplicate claim applied once');
  // an expired (disabled) copy of the same use still blocks re-application
  store[0].disabled = true;
  assert.equal((await mk('use-A', 7)).duplicate, true, 'expired use is not re-applied');

  // independent expiration: disabling use-A leaves the others in force
  const live = store.filter((e) => !e.disabled);
  assert.equal(total(live), -9, 'after use-A expires: -2 (B) + -5 (C) + -2 (D) remain');
}
console.log('desperate-gambit-use-identity: ok');
