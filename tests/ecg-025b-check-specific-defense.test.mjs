// ECG-025 part B: a defense bonus keyed by the incoming check kind (Unwavering Resolve, Clone Wars CG p.32: +5 insight to Will Defense
// against Deception and Persuasion checks), read at the one automated comparison (Sith Lord Temptation, Core p.224).
// Failure-first: before this change nothing read the declaration, so a Persuasion total that beat the printed Will 15 but not Will 15 + 5
// marked the target. Uses the real shipped feat record and the real stacking authority. Not FOUNDRY_TESTED.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };

const { checkSpecificDefenseBonus } = await import('/systems/foundryvtt-swse/scripts/engine/feats/check-specific-defense.js');
const { planTemptationMark } = await import('/systems/foundryvtt-swse/scripts/engine/progression/utils/sith-lord-temptation-state.js');

const rec = (name) => JSON.parse(readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).find((l) => JSON.parse(l).name === name));
const feat = (name, id = name) => { const r = rec(name); return { id, name, type: 'feat', system: { ...r.system, canonicalId: r._id } }; };
const actor = (items = []) => ({ id: 'a', name: 'A', type: 'character', items, system: {} });
const will = (a, skill, source) => checkSpecificDefenseBonus(a, { defense: 'will', skill, source });
let n = 0; const ok = (m) => console.log(`PASS ${++n}: ${m}`);

const UR = feat('Unwavering Resolve');
// 1. +5 insight to Will against Deception and Persuasion only.
for (const s of ['persuasion', 'deception', 'Persuasion']) assert.equal(will(actor([UR]), s).total, 5, s);
for (const s of ['initiative', 'perception', 'useTheForce', 'stealth']) assert.equal(will(actor([UR]), s).total, 0, s);
assert.deepEqual(will(actor([UR]), 'persuasion').applied.map((b) => [b.amount, b.bonusType, b.defense]), [[5, 'insight', 'will']]);
ok('Unwavering Resolve: +5 insight Will against Deception and Persuasion only');

// 2. Only Will; never Fortitude or Reflex.
assert.equal(checkSpecificDefenseBonus(actor([UR]), { defense: 'reflex', skill: 'persuasion' }).total, 0);
assert.equal(checkSpecificDefenseBonus(actor([UR]), { defense: 'fortitude', skill: 'persuasion' }).total, 0);
ok('applies to Will Defense only');

// 3. Holders only; duplicate feat records are one feat; same-type bonuses keep the highest, different types stack (Core p.241).
assert.equal(will(actor([feat('Weapon Focus')]), 'persuasion').total, 0);
assert.equal(will(actor([UR, feat('Unwavering Resolve', 'dup')]), 'persuasion').total, 5);
const synth = (id, bonusType, value) => ({ id, name: id, type: 'feat', system: { abilityMeta: { conditionalDefenseBonuses: [{ type: 'CONDITIONAL_DEFENSE_BONUS', targets: ['defense.will'], value, bonusType, requiresContextFlags: ['againstDeceptionOrPersuasionCheck'] }] } } });
assert.equal(will(actor([UR, synth('Other Insight', 'insight', 2)]), 'persuasion').total, 5, 'same type keeps the highest');
assert.equal(will(actor([UR, synth('Other Morale', 'morale', 2)]), 'persuasion').total, 7, 'different types stack');
ok('non-holders get nothing; the feat is not repeatable; typed stacking: highest same type, different types stack');

// 4. Fail closed: no check kind, unknown source label, or a disabled feat.
assert.equal(will(actor([UR]), undefined).total, 0);
assert.equal(will(actor([UR]), 'persuasion', 'guess').total, 0);
assert.equal(will(actor([{ ...UR, system: { ...UR.system, disabled: true } }]), 'persuasion').total, 0);
ok('fails closed without a check kind, with an unrecognised source, or when the feat is disabled');

// 5. Declared context for a comparison made at the table carries its source and calculates the same number.
for (const src of ['player-declared', 'gm-confirmed']) { const r = will(actor([UR]), 'deception', src); assert.equal(r.total, 5); assert.equal(r.source, src); assert.equal(r.applied[0].source, src); }
ok('table-declared (player or GM) check kinds calculate the same bonus and record their source');

// 6. Unstoppable Force keeps its own consumer: its flags are not evaluated here, so nothing double-applies.
assert.equal(will(actor([feat('Unstoppable Force')]), 'persuasion').total, 0);
assert.equal(will(actor([feat('Unstoppable Force')]), 'useTheForce').total, 0);
ok('Unstoppable Force (Use the Force flag) is not read here: no double application');

// 7. The static sheet Will is untouched by the reader.
const a = actor([UR]); a.system.derived = { defenses: { will: { total: 15 } } }; will(a, 'persuasion');
assert.equal(a.system.derived.defenses.will.total, 15);
ok('static sheet Will Defense unchanged');

// 8. Temptation comparison (planTemptationMark gets the effective Will): failure-first at the boundary.
const combat = { id: 'c', round: 1, turn: 0, started: true, combatant: { id: 'cb' } };
const bonus = will(actor([UR]), 'persuasion').total;
const plan = (total, w) => planTemptationMark({ caster: { id: 's' }, target: { id: 't' }, combat, checkTotal: total, willDefense: w, confirmedLineOfSight: true });
assert.equal(plan(18, 15).allowed, true, 'without the bonus a 18 beats Will 15 (the pre-change defect)');
assert.equal(plan(18, 15 + bonus).reason, 'persuasion-failed', 'with Unwavering Resolve 18 < 20');
assert.equal(plan(20, 15 + bonus).allowed, true, 'a tie meets the Will Defense (existing >= comparison)');
ok('Temptation: Persuasion 18 beats Will 15 but fails against 15 + 5 insight; a tie succeeds as before');

// 9. The service reads the bonus through the shared reader with a verified Persuasion check, before the plan, and reports both numbers.
const src = readFileSync('scripts/engine/combat/sith-lord-temptation-service.js', 'utf8');
const act = src.slice(src.indexOf('static async activate('), src.indexOf('static async consumeSpendReceipt('));
assert.ok(act.indexOf("checkSpecificDefenseBonus(target,{defense:'will',skill:'persuasion',source:'verified'})") > 0);
assert.ok(act.indexOf('const will=baseWill+checkDefense.total') < act.indexOf('planTemptationMark({'));
assert.match(act, /willDefense:stage1\.will/);
assert.match(act, /baseWillDefense:stage1\.baseWill/);
ok('Temptation activation compares against Will plus the check-specific bonus, reported with the base');

console.log(`ALL ${n} PASSED`);
