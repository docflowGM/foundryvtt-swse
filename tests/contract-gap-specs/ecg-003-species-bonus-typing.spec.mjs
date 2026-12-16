// ECG-003 failure-first SPECIFICATION (PROPOSED, awaiting Doc's amendment approval; not a rolling-suite file until the protected change lands).
// Wave 6A audit (docs/audits/wave6a-f03-f09-armor-defense-audit-2026-12-15.md, section F09-ECG003). Preserves the owner rulings:
//   Thick Skin (Rebellion Era Campaign Guide p.36): +2 species bonus to Fortitude Defense, unconditional.
//   Scion of Dorin (Rebellion Era Campaign Guide p.35): +5 species bonus to Fortitude Defense against all natural hazards ONLY; never static.
// Proposed semantics (NOT a ruling; Doc to confirm): `species` is a named bonus type that does not stack with itself, matching the existing
// owner-verified named-bonus rule in STACKING_RULES (AUD-RQ-SKL-004, "highestOnly"). Part A needs only ModifierTypes.js (protected).
// Part B needs DefenseCalculator._sumPassiveStateDefenseModifiers to resolve stacking by type (protected). Each part fails at its own assertion.
// Expected today: Part A FAILS at "ModifierType.SPECIES exists"; Part B FAILS at "two species Fortitude bonuses vs a hazard => +5 only".
// Guard: tests/feat-ecg003-spec-is-failure-first.test.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as P0 from '../helpers/feat-v2-probes.mjs'; // registers the /systems/ path loader for the in-process engine imports below
void P0;

const PROBE = `
const P = await import('${new URL('../helpers/feat-v2-probes.mjs', import.meta.url).pathname}');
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
  const res = spawnSync(process.execPath, ['--import', new URL('../helpers/foundry-shim/preload.mjs', import.meta.url).pathname, '--input-type=module', '-e', PROBE, JSON.stringify(specs), JSON.stringify(ctx)], { encoding: 'utf8' });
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

// ---- Part B: the contextual state reader applies the same typed stacking (DefenseCalculator; protected) ----
const hazard = { naturalHazard: true, defenseType: 'fortitude' };
assert.equal(fort([{ from: 'Scion of Dorin' }]) - base, 0, 'Scion of Dorin: no static bonus (preserved)');
assert.equal(fort([{ from: 'Scion of Dorin' }], { defenseType: 'fortitude' }) - base, 0, 'Scion of Dorin: no bonus without a natural hazard (preserved)');
assert.equal(fort([{ from: 'Scion of Dorin' }], hazard) - base, 5, 'Scion of Dorin: +5 against a natural hazard (preserved)');
assert.equal(fort([{ from: 'Scion of Dorin' }, { from: 'Scion of Dorin', as: 'Second Hazard Species Source', value: 2 }], hazard) - base, 5, 'two species Fortitude bonuses vs a hazard => +5 only');
console.log('ECG-003 species bonus typing specification satisfied');
