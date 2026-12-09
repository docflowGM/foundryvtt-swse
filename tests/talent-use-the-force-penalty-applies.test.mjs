// Consular's Vitality (Clone Wars CG p.21), Visionary Attack (KOTOR CG p.24), Visionary Defense (KOTOR CG p.25) and Grenade Defense (Jedi
// Academy Training Manual p.14) each impose a -5 penalty on Use the Force checks until your next turn; Visionary Attack/Defense say
// "cumulative". Before this fix the four effects wrote the raw ActiveEffect change `system.skills.useTheForce.bonus`, which no skill reader
// consumes (the canonical skill schema is {trained, miscMod, focused, selectedAbility}), so the penalty announced in chat never applied.
// Failure-first: check 1 reproduces the unread raw change with the real DerivedCalculator. The fix writes an EffectIntent, which
// ModifierEngine collects into the skill ledger.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.game = { ...(globalThis.game ?? {}), settings: { get: () => false }, user: { isGM: true }, actors: { get: () => null } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {}, DialogV2: class {} };
const { DerivedCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/derived-calculator.js');
const { useTheForcePenaltyEffect } = await import('/systems/foundryvtt-swse/scripts/engine/talent/consular-talent-actions.js');

let n = 0; const check = (m) => console.log(`PASS ${++n}: ${m}`);
let uid = 0;
const mk = (effects) => ({ id: `utf${++uid}`, uuid: `Actor.utf${uid}`, type: 'character', _stats: { modifiedTime: uid }, effects, flags: {},
  items: [{ type: 'class', name: 'Jedi', system: { level: 4, isNonheroic: false } }],
  system: { level: 4, size: 'medium', hp: { max: 30, value: 30 }, progression: {}, conditionTrack: { current: 0 },
    attributes: Object.fromEntries(['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => [k, { base: 10 }])), activeEffects: [],
    skills: { useTheForce: { trained: true, focused: false, miscMod: 0, selectedAbility: 'cha' } } } });
const utf = async (effects) => (await DerivedCalculator.computeAll(mk(effects)))['system.derived.skills'].useTheForce.total;
const withId = (effect, id) => ({ ...effect, id, origin: 'Actor.utf' });

const base = await utf([]);
assert.equal(base, 2 + 5, 'half level 2 + trained 5');

// 1. The former raw change has no reader: the total is unchanged (the defect this fixes).
const legacy = { id: 'old', name: 'Grenade Defense UTF Penalty', origin: 'Actor.utf', disabled: false,
  changes: [{ key: 'system.skills.useTheForce.bonus', mode: 2, value: '-5', priority: 20 }], flags: { 'foundryvtt-swse': {} } };
assert.equal(await utf([legacy]), base, 'raw system.skills.useTheForce.bonus is not read by the skill ledger');
check('the former raw ActiveEffect change applied nothing to Use the Force');

// 2. The EffectIntent effect applies -5 as a typed penalty.
const one = withId(useTheForcePenaltyEffect('Grenade Defense UTF Penalty', { talentName: 'Grenade Defense' }), 'g1');
assert.deepEqual(one.changes, [], 'no raw change is written');
assert.equal(await utf([one]), base - 5);
check('Use the Force penalty effect: -5 on the Use the Force total');

// 3. Visionary Attack and Visionary Defense are cumulative: two uses before your next turn are -10.
const va = withId(useTheForcePenaltyEffect('Visionary Attack UTF Penalty', { talentName: 'Visionary Attack' }), 'v1');
const vd = withId(useTheForcePenaltyEffect('Visionary Defense UTF Penalty', { talentName: 'Visionary Defense' }), 'v2');
assert.equal(await utf([va, vd]), base - 10);
check('Visionary Attack + Visionary Defense: cumulative -10');

// 4. No talent action still writes the unread raw skill key for these penalties.
const src = fs.readFileSync('scripts/engine/talent/consular-talent-actions.js', 'utf8');
assert.ok(!/system\.skills\.useTheForce\.bonus['"]/.test(src.replace(/^\s*\*.*$/gm, '')), 'no raw useTheForce.bonus change remains');
assert.equal((src.match(/useTheForcePenaltyEffect\(/g) || []).length, 5, 'definition + four call sites');
check('all four call sites use the single penalty builder');

console.log('talent-use-the-force-penalty-applies: ok');
