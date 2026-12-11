// Poison Resistance (KOTOR Campaign Guide p.34): +5 Fortitude Defense when attacked by Poison; if the attack succeeds, half damage.
// The PoisonEngine reads the feat's canonical passiveStateRules carrier (never a name). Only HP damage is halved; Condition Track scope is
// AUD-RQ-FEA-019 (DEFERRED_RULES_REVIEW) and is deliberately NOT touched here.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.ui = globalThis.ui ?? { notifications: { warn: () => {}, info: () => {}, error: () => {} } };

let checks = 0;
const ok = (n) => { checks++; console.log(`ok - ${n}`); };
const { PoisonEngine } = await import('../scripts/engine/poison/poison-engine.js');
const { DamageEngine } = await import('../scripts/engine/combat/damage-engine.js');

// carrier comes from the canonical production pack record, not a hand-built stub
const pack = fs.readFileSync(new URL('../packs/feats.db', import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const rec = pack.find((r) => r.name === 'Poison Resistance');
assert.ok(rec, 'Poison Resistance is in the production pack');
const rules = rec.system.abilityMeta.passiveStateRules;
const feat = (over = {}) => ({ type: 'feat', name: 'Zzz Renamed', system: { abilityMeta: { passiveStateRules: rules }, ...over } });
const actor = (items, fort = 15) => ({ items, system: { derived: { defenses: { fortitude: { total: fort } } } } });

// 1. canonical carrier declares both clauses
assert.ok(rules.some((r) => r.type === 'DEFENSE_BONUS_AGAINST_POISON' && r.value === 5 && r.target === 'defense.fortitude'));
assert.ok(rules.some((r) => r.type === 'HALF_DAMAGE_FROM_POISON'));
ok('canonical record carries both +5 Fortitude and half-damage rules');

// 2. +5 Fortitude against poison only, by carrier not name, disabled feat ignored
const poison = { attack: { ignores: [] } };
assert.equal(PoisonEngine._getDefenseIgnoringPoisonExclusions(actor([]), 'fortitude', poison), 15);
assert.equal(PoisonEngine._getDefenseIgnoringPoisonExclusions(actor([feat()]), 'fortitude', poison), 20);
assert.equal(PoisonEngine._getDefenseIgnoringPoisonExclusions(actor([feat({ disabled: true })]), 'fortitude', poison), 15);
assert.equal(PoisonEngine._getDefenseIgnoringPoisonExclusions(actor([feat()], 15), 'reflex', poison), 10, 'bonus is Fortitude-only');
ok('+5 Fortitude against poison via carrier; not Reflex; disabled ignored');

// 3. half damage on a successful poison attack (round down); full damage without the feat; miss path unchanged
globalThis.Roll = class { constructor(f) { this.f = f; } async evaluate() { this.total = 9; return this; } };
const applied = [];
const orig = DamageEngine.applyDamage;
DamageEngine.applyDamage = async (_a, amt) => { applied.push(amt); };
PoisonEngine._replaceDamageFormula = (f) => f;
const dmg = { formula: '2d6' };
const r1 = await PoisonEngine._resolvePoisonDamage({ targetActor: actor([]), poison: { damage: dmg }, hit: true, margin: 3, sourceActor: null });
const r2 = await PoisonEngine._resolvePoisonDamage({ targetActor: actor([feat()]), poison: { damage: dmg }, hit: true, margin: 3, sourceActor: null });
assert.equal(r1.amount, 9); assert.equal(r2.amount, 4, 'floor(9/2)');
assert.deepEqual(applied, [9, 4]);
const r3 = await PoisonEngine._resolvePoisonDamage({ targetActor: actor([feat()]), poison: { damage: { formula: '2d6', halfOnMiss: true } }, hit: false, margin: -2, sourceActor: null });
assert.equal(r3.amount, 4, 'halfOnMiss is not halved twice');
DamageEngine.applyDamage = orig;
ok('half damage on success only, rounds down, no double halving on halfOnMiss');

// 4. scope guard: the feat does not touch Condition Track (AUD-RQ-FEA-019 deferred)
const src = fs.readFileSync(new URL('../scripts/engine/poison/poison-engine.js', import.meta.url), 'utf8');
const body = src.slice(src.indexOf('static _poisonResistance'), src.indexOf('static _getDefenseIgnoringPoisonExclusions'));
assert.ok(!/condition/i.test(body.replace(/condition-track movement and side effects are untouched/g, '')), 'no Condition Track logic in the resistance helper');
ok('Condition Track untouched (AUD-RQ-FEA-019 deferred)');
console.log(`poison-resistance-engine: ${checks} checks passed`);
