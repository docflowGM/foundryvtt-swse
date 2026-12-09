// ECG-020 part E — failure-first specification for the protected grapple authority (scripts/combat/systems/grappling-system.js; the feat
// workstream may not change it). Owner ruling AUD-RQ-FEA-010 (2026-12-07, an explicit interpretation of the Core Rulebook damage and
// grapple provisions): Crush and Throw deal ordinary unarmed attack damage, INCLUDING the normal one-half heroic level contribution, from
// the canonical heroic-level authority, with no duplicate half-level contribution. Crush's claw comparison and Throw's maneuver
// consequences are separate (ECG-020 parts A/B/D).
// Today SWSEGrappling._rollAndApplyGrappleDamage rolls the unarmed die + Strength modifier only.
import assert from 'node:assert/strict';
import { SWSEGrappling, makeGrappler } from '../helpers/grapple-maneuver-harness.mjs';
const { getHalfHeroicLevel } = await import('/systems/foundryvtt-swse/scripts/actors/derived/level-split.js');
const { DamageSystem } = await import('/systems/foundryvtt-swse/scripts/combat/damage-system.js');
const { SchemaAdapters } = await import('/systems/foundryvtt-swse/scripts/utils/schema-adapters.js');

const attacker = makeGrappler('Attacker'); const defender = makeGrappler('Defender');
attacker.system.heroicLevel = 8;
const half = Number(getHalfHeroicLevel(attacker)) || 0;
const str = Number(SchemaAdapters.getAbilityMod(attacker, 'str') ?? 0) || 0;
assert.ok(half > 0, `fixture: canonical half heroic level is positive (got ${half})`);
const formulas = [];
const saved = { roll: globalThis.SWSE.RollEngine.safeRoll, apply: DamageSystem.applyPacketToActor };
globalThis.SWSE.RollEngine.safeRoll = async (formula) => { formulas.push(String(formula)); return { total: 0 }; };
DamageSystem.applyPacketToActor = async () => ({});
const constant = (f) => f.replace(/\d+d\d+/g, '').replace(/\s+/g, '').match(/[+-]\d+/g)?.reduce((a, t) => a + Number(t), 0) ?? 0;
try {
  for (const source of ['crush', 'throw']) {
    formulas.length = 0;
    await SWSEGrappling._rollAndApplyGrappleDamage(attacker, defender, { source, sourceLabel: source });
    assert.equal(formulas.length, 1, `${source}: one damage roll`);
    assert.equal(constant(formulas[0]), str + half, `${source}: unarmed damage adds Strength (${str}) + one-half heroic level (${half}) exactly once (formula "${formulas[0]}")`);
  }
} finally { globalThis.SWSE.RollEngine.safeRoll = saved.roll; DamageSystem.applyPacketToActor = saved.apply; }
console.log('ECG-020 part E spec OK');
