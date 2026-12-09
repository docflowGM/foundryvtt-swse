// Phase 5C batch 4b — damage-threshold feats through the REAL authority: MetaResourceFeatResolver.getDamageThresholdRules (reads
// abilityMeta.resourceRules.damageThreshold from the shipped pack records) -> DerivedCalculator.computeAll (system.derived.damageThreshold,
// the single DT authority consumed by ThresholdEngine). Printed rules: data/canonical/feats.json canonicalRulesShape.
//   Improved Damage Threshold (Core p.86): +5 Damage Threshold; repeatable, stacking.
//   Fight Through Pain (Galaxy at War p.23): you may use Will Defense instead of Fortitude Defense for your Damage Threshold.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import * as P from './helpers/feat-v2-probes.mjs';
registerFoundryPathLoader();
installFoundryShimGlobals();
const settings = {};
globalThis.game = { ...(globalThis.game ?? {}), settings: { get: (_ns, key) => settings[key], set: async () => {}, settings: { has: () => false } }, user: { isGM: true }, actors: { get: () => null, contents: [] } };
const { DerivedCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/derived-calculator.js');
const { FeatEngine } = await import('/systems/foundryvtt-swse/scripts/engine/progression/feats/feat-engine.js');

let uid = 0;
const feat = (n, i) => ({ id: `f${uid}-${i}`, type: 'feat', name: n, system: P.packFeat(n).system });
const mk = (feats, { wis = 10, con = 10 } = {}) => ({ id: `dt${++uid}`, type: 'character', _stats: { modifiedTime: uid }, effects: [], flags: {},
  items: [{ type: 'class', name: 'Soldier', system: { level: 6, isNonheroic: false } }, ...feats.map(feat)],
  system: { level: 6, size: 'medium', hp: { max: 40, value: 40 }, progression: {}, conditionTrack: { current: 0 },
    attributes: Object.fromEntries(['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => [k, { base: k === 'wis' ? wis : k === 'con' ? con : 10 }])), skills: {} } });
const run = async (a) => { DerivedCalculator.clearCaches?.(); const o = await DerivedCalculator.computeAll(a); const d = o['system.derived.defenses']; return { dt: o['system.derived.damageThreshold'], fort: d.fortitude.total, will: d.will.total }; };

// Improved Damage Threshold: +5, and +5 more per additional selection.
{
  const b = await run(mk([]));
  assert.equal(b.dt, b.fort, 'baseline: DT = Fortitude');
  assert.equal((await run(mk(['Improved Damage Threshold']))).dt, b.fort + 5, 'Improved Damage Threshold: +5');
  assert.equal((await run(mk(['Improved Damage Threshold', 'Improved Damage Threshold']))).dt, b.fort + 10, 'taken twice: +10 (stacks)');
  assert.equal(FeatEngine._isRepeatable('Improved Damage Threshold'), true, 'repeatable in the progression authority (FeatEngine.repeatables)');
  assert.equal(FeatEngine._isRepeatable('Fight Through Pain'), false, 'Fight Through Pain is not repeatable');
}
// Fight Through Pain: Will instead of Fortitude (the resolver uses the better of the two, the only choice that benefits the character).
{
  const hiWill = await run(mk(['Fight Through Pain'], { wis: 18 }));
  assert.ok(hiWill.will > hiWill.fort, 'fixture: Will above Fortitude');
  assert.equal(hiWill.dt, hiWill.will, 'Fight Through Pain: DT from Will when Will is higher');
  const loWill = await run(mk(['Fight Through Pain'], { con: 18 }));
  assert.ok(loWill.fort > loWill.will, 'fixture: Fortitude above Will');
  assert.equal(loWill.dt, loWill.fort, 'Fight Through Pain: Fortitude kept when it is higher (Will is optional)');
  const noFeat = await run(mk([], { wis: 18 }));
  assert.equal(noFeat.dt, noFeat.fort, 'without the feat: Fortitude even when Will is higher');
  const both = await run(mk(['Fight Through Pain', 'Improved Damage Threshold'], { wis: 18 }));
  assert.equal(both.dt, both.will + 5, 'Fight Through Pain + Improved Damage Threshold: Will + 5');
}
console.log('feat-b4b-damage-threshold OK');
