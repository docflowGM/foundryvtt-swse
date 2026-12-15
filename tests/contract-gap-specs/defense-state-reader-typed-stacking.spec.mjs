// Wave 6A failure-first SPECIFICATION (PROPOSED; DefenseCalculator is protected, so this awaits Doc's approval of an amendment; the same gap is ECG-003 Part B).
// Uses Warrior Heritage (Rebellion Era Campaign Guide p.36: Gungan; +2 morale to Will Defense while wielding an atlatl or cesta). tests/bothan-will-defense.test.mjs
// already pins its declaration, weapon predicate and context gate (those assertions are not repeated). Finding: DefenseCalculator._sumPassiveStateDefenseModifiers
// adds PASSIVE/STATE modifiers as a raw sum and ignores their type, so two applicable morale Will bonuses add (+4) instead of the highest only. The gap is NOT
// species-specific: it covers every typed bonus reaching a defense through this reader.
// Expected today: FAILS at "two equal morale Will bonuses count once" (4 !== 2). Guard: tests/wave6a-specs-are-failure-first.test.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const PROBE = `
const P = await import('${new URL('../helpers/feat-v2-probes.mjs', import.meta.url).pathname}');
const { PassiveAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/passive/passive-adapter.js');
const { ModifierEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js');
const { DefenseCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/defense-calculator.js');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
(await import('/systems/foundryvtt-swse/scripts/engine/feats/defense-feat-runtime-patches.js')).registerDefenseFeatRuntimePatches();
const specs = JSON.parse(process.argv[1]); const ctx = JSON.parse(process.argv[2] || '{}');
const feats = specs.map((s, i) => { const f = P.packFeat('Warrior Heritage'); f.name = s.as || 'Warrior Heritage'; f.id = 'wh' + i;
  if (s.value != null) for (const m of f.system.abilityMeta.modifiers) m.value = s.value; return f; });
const a = P.makeActor({ feats });
a.system.defenses = {}; a.system.conditionTrack = { current: 0 };
a._passiveModifiers = {}; for (const it of a.items) PassiveAdapter.register(a, it);
const map = await ModifierEngine.aggregateAll(a, {});
const r = await DefenseCalculator.calculate(a, [], { adjustments: { fort: map['defense.fortitude'] || 0, ref: map['defense.reflex'] || 0, will: map['defense.will'] || 0 } }, ctx);
process.stdout.write('\\n@@' + JSON.stringify({ will: r.will.total }));
`;
const will = (specs, ctx = {}) => {
  const res = spawnSync(process.execPath, ['--import', new URL('../helpers/foundry-shim/preload.mjs', import.meta.url).pathname, '--input-type=module', '-e', PROBE, JSON.stringify(specs), JSON.stringify(ctx)], { encoding: 'utf8' });
  const line = (res.stdout || '').split('@@')[1];
  assert.ok(line, `probe failed: ${res.stderr.slice(0, 800)}`);
  return JSON.parse(line).will;
};
const atlatl = { defenseType: 'will', weapon: { name: 'Atlatl' } };
const base = will([]);
assert.equal(will([{}], atlatl) - base, 2, 'single source: +2 with an atlatl');
assert.equal(will([{}, { as: 'Second Morale Source' }], atlatl) - base, 2, 'two equal morale Will bonuses count once');
assert.equal(will([{}, { as: 'Second Morale Source', value: 3 }], atlatl) - base, 3, 'the greatest morale bonus applies, not the sum');
assert.equal(will([{}, { as: 'Second Morale Source', value: 3 }], { defenseType: 'will', weapon: { name: 'Blaster Pistol' } }) - base, 0, 'without the atlatl or cesta neither source applies');
console.log('wave6a Warrior Heritage probe OK');
