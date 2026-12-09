// ECG-021 part B — failure-first specification (general workstream: applySecondWindImpl in
// scripts/governance/actor-engine/damage-condition-orchestration.js is a V2 authority the feat workstream does not change).
// Owner source verification 2026-12-07: Rebellion Era Campaign Guide p.35 (PDF p.36). Regenerative Healing: once per day, when you catch a
// Second Wind, you MAY choose to receive no immediate healing and instead recover 5 HP at the end of each of your turns until you are fully
// healed or the encounter ends, whichever comes first. The choice is optional. It must never grant both immediate and delayed healing.
// Selection key: options.regenerativeHealing === true (the key the existing, unregistered second-wind-rider-runtime-patches.js reads).
// Per-turn delivery and termination may be player/GM-tracked (hybrid tabletop policy); the schedule must still be recorded correctly.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from '../helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../helpers/foundry-shim/globals.mjs';
import * as P from '../helpers/feat-v2-probes.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() { return true; } };
const { ActorEngine } = await import(new URL('../../scripts/governance/actor-engine/actor-engine.js', import.meta.url).href);
ActorEngine.updateActor = async () => {};
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const mk = () => {
  const items = [{ id: 'f0', type: 'feat', name: 'Regenerative Healing', system: P.packFeat('Regenerative Healing').system }];
  items.get = (id) => items.find((x) => x.id === id);
  const a = { id: 'a1', name: 'A', type: 'character', items, flags: { 'foundryvtt-swse': {} },
    system: { heroicLevel: 6, level: 6, hp: { value: 20, max: 60 }, secondWind: { uses: 2 }, conditionTrack: { current: 0 },
      derived: { attributes: { con: { total: 14, mod: 2 } } }, defenses: { fortitude: { classBonus: 0 } } },
    getFlag: (s, k) => a.flags['foundryvtt-swse'][k], setFlag: async (s, k, v) => { a.flags['foundryvtt-swse'][k] = v; }, unsetFlag: async (s, k) => { delete a.flags['foundryvtt-swse'][k]; } };
  return a;
};
// 1. Not chosen: ordinary Second Wind, and no delayed schedule (never both).
{
  const a = mk(); const r = await ActorEngine.applySecondWind(a, {});
  assert.equal(r.healed, 15, 'not chosen: normal immediate healing');
  assert.equal(a.flags['foundryvtt-swse'].delayedSecondWindHealing, undefined, 'not chosen: no delayed-healing schedule is recorded');
}
// 2. Chosen: no immediate healing; a 5 HP per-turn schedule ending at full HP or encounter end.
{
  const a = mk(); const r = await ActorEngine.applySecondWind(a, { regenerativeHealing: true });
  assert.equal(r.healed, 0, 'chosen: no immediate healing');
  const s = a.flags['foundryvtt-swse'].delayedSecondWindHealing;
  assert.equal(s?.amountPerTurn, 5, 'chosen: 5 HP at the end of each of your turns');
  assert.equal(s?.limit, 'fullHpOrEncounterEnd', 'chosen: ends at full HP or the end of the encounter');
  // 3. Once per day: a second Second Wind the same day cannot take the delayed option again.
  const r2 = await ActorEngine.applySecondWind(a, { regenerativeHealing: true });
  assert.equal(r2.healed, 15, 'once per day: the second use that day heals normally (the option is spent)');
}
console.log('ECG-021 part B spec OK');
