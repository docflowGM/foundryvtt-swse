// ECG-003 Part A (P5C-RATCHET-AMEND-16; owner-approved 2026-12-15): ModifierType.SPECIES with highestOnly stacking. Converted from the Wave 6A
// failure-first spec. Scope is exactly the ModifierEngine/PassiveAdapter path (Thick Skin's channel). It does NOT claim that the other species-bonus
// consumers stack correctly: DefenseCalculator's PASSIVE/STATE reader (Scion of Dorin) still sums raw (Part B, separate amendment proposal), species
// trait bonuses keep their first-non-zero rule, and species skill bonuses stay untyped. Preserves the owner rulings:
//   Thick Skin (Rebellion Era Campaign Guide p.36): +2 species bonus to Fortitude Defense, unconditional.
//   Scion of Dorin (Rebellion Era Campaign Guide p.35): +5 species bonus to Fortitude Defense against all natural hazards ONLY; never static.
// Stacking (owner-confirmed 2026-12-15): `species` is a named bonus like morale/competence/insight/equipment/Force: the greatest applicable one applies.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as P0 from './helpers/feat-v2-probes.mjs'; // registers the /systems/ path loader for the in-process engine imports below
void P0;

const PROBE = `
const P = await import('${new URL('./helpers/feat-v2-probes.mjs', import.meta.url).pathname}');
const { PassiveAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/passive/passive-adapter.js');
const { ModifierEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js');
const { DefenseCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/defense-calculator.js');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
(await import('/systems/foundryvtt-swse/scripts/engine/feats/defense-feat-runtime-patches.js')).registerDefenseFeatRuntimePatches();
const specs = JSON.parse(process.argv[1]); const ctx = JSON.parse(process.argv[2] || '{}');
const feats = specs.map((s, i) => { const f = P.packFeat(s.from); f.name = s.as || s.from; f.id = 'spec' + i;
  for (const m of f.system.abilityMeta.modifiers) { if (s.type) m.type = s.type; if (s.value != null) m.value = s.value; } return f; });
const a = P.makeActor({ feats });
a.system.attributes.dex = { base: 20, racial: 0, enhancement: 0, temp: 0 }; a.system.defenses = {}; a.system.conditionTrack = { current: 0 };
a._passiveModifiers = {}; for (const it of a.items) PassiveAdapter.register(a, it);
const map = await ModifierEngine.aggregateAll(a, {});
const r = await DefenseCalculator.calculate(a, [], { adjustments: { fort: map['defense.fortitude'] || 0, ref: map['defense.reflex'] || 0, will: map['defense.will'] || 0 } }, ctx);
process.stdout.write('\\n@@' + JSON.stringify({ fort: r.fortitude.total }));
`;
const fort = (specs, ctx = {}) => {
  const res = spawnSync(process.execPath, ['--import', new URL('./helpers/foundry-shim/preload.mjs', import.meta.url).pathname, '--input-type=module', '-e', PROBE, JSON.stringify(specs), JSON.stringify(ctx)], { encoding: 'utf8' });
  const line = (res.stdout || '').split('@@')[1];
  assert.ok(line, `probe failed: ${res.stderr.slice(0, 800)}`);
  return JSON.parse(line).fort;
};
const base = fort([]);

// ---- Part A: the species ModifierType (ModifierTypes.js; protected) ----
const { ModifierType, getStackingRule } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierTypes.js');
assert.equal(ModifierType.SPECIES, 'species', 'ModifierType.SPECIES exists');
assert.equal(getStackingRule('species'), 'highestOnly', 'species is a named bonus that does not stack with itself');
assert.equal(fort([{ from: 'Thick Skin', type: 'species' }]) - base, 2, 'Thick Skin typed species still gives +2 Fortitude');
assert.equal(fort([{ from: 'Thick Skin', type: 'species' }, { from: 'Thick Skin', as: 'Second Species Source', type: 'species' }]) - base, 2, 'two species Fortitude bonuses => +2 only');
assert.equal(fort([{ from: 'Thick Skin', type: 'species' }, { from: 'Thick Skin', as: 'Untyped Source', type: 'untyped' }]) - base, 4, 'a species bonus and an untyped bonus still stack');


// Scion of Dorin is preserved exactly (it does not use the ModifierEngine channel): +5 only against a natural hazard targeting Fortitude, never static.
const hazard = { naturalHazard: true, defenseType: 'fortitude' };
assert.equal(fort([{ from: 'Scion of Dorin' }]) - base, 0, 'Scion of Dorin: no static bonus');
assert.equal(fort([{ from: 'Scion of Dorin' }], { defenseType: 'fortitude' }) - base, 0, 'Scion of Dorin: no bonus without a natural hazard');
assert.equal(fort([{ from: 'Scion of Dorin' }], hazard) - base, 5, 'Scion of Dorin: +5 against a natural hazard');
console.log('ECG-003 Part A species ModifierType OK');
