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
const feat = (over = {}) => ({ id: 'f1', type: 'feat', name: 'Zzz Renamed', system: { abilityMeta: { passiveStateRules: rules }, ...over } });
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


// 2b. one source, one application: same canonical feat twice => +5 (not +10); distinct sources still stack; disabled copy adds nothing
const canon = { flags: { 'foundryvtt-swse': { canonicalFeat: { canonicalId: '2624254a23604d5b' } } } };
const dup = (id, over) => ({ ...feat(over), ...canon, id });
assert.equal(PoisonEngine._getDefenseIgnoringPoisonExclusions(actor([dup('a'), dup('b')]), 'fortitude', poison), 20, 'duplicate carrier = +5 only');
assert.equal(PoisonEngine._getDefenseIgnoringPoisonExclusions(actor([dup('a'), dup('b', { disabled: true })]), 'fortitude', poison), 20, 'disabled copy does nothing');
assert.equal(PoisonEngine._getDefenseIgnoringPoisonExclusions(actor([dup('a', { disabled: true }), dup('b', { disabled: true })]), 'fortitude', poison), 15);
const other = { ...feat(), id: 'z', flags: { 'foundryvtt-swse': { canonicalFeat: { canonicalId: 'ffffffffffffffff' } } } };
assert.equal(PoisonEngine._getDefenseIgnoringPoisonExclusions(actor([dup('a'), other]), 'fortitude', poison), 25, 'distinct sources still stack');
ok('duplicate canonical carrier counted once; distinct sources stack; disabled ignored');

// 2c. deterministic, fail-closed identity: no canonical id and no document id => carrier skipped (never a random identity), stable across calls
const anon = { type: 'feat', name: 'No Identity', system: { abilityMeta: { passiveStateRules: rules } } };
const fortOf = (items) => PoisonEngine._getDefenseIgnoringPoisonExclusions(actor(items), 'fortitude', poison);
assert.equal(fortOf([anon]), 15, 'identity-less carrier fails closed');
assert.equal(fortOf([anon, anon]), 15);
assert.deepEqual([fortOf([anon, feat()]), fortOf([anon, feat()])], [20, 20], 'repeatable result');
assert.equal(PoisonEngine._poisonResistance(actor([anon])).halfDamage, false, 'identity-less carrier grants no half damage either');
{ const t = fs.readFileSync(new URL('../scripts/engine/poison/poison-engine.js', import.meta.url), 'utf8'); assert.ok(!/Math\.random/.test(t.slice(t.indexOf('static _poisonResistance'), t.indexOf('static _getDefenseIgnoringPoisonExclusions'))), 'no random identity in _poisonResistance'); }
// 2d. equivalent declarations inside ONE source count once, regardless of array position; a differently valued rule is a different declaration
const bonus = rules.find((r) => r.type === 'DEFENSE_BONUS_AGAINST_POISON');
const half = rules.find((r) => r.type === 'HALF_DAMAGE_FROM_POISON');
const twice = { id: 'd1', type: 'feat', name: 'X', system: { abilityMeta: { passiveStateRules: [bonus, { ...bonus }, half, { ...half }] } } };
assert.equal(fortOf([twice]), 20, 'identical bonus declared twice in one feat = +5');
assert.equal(PoisonEngine._poisonResistance(actor([twice])).halfDamage, true);
const differ = { ...twice, system: { abilityMeta: { passiveStateRules: [bonus, { ...bonus, value: 2 }] } } };
assert.equal(fortOf([differ]), 22, 'distinct declarations in one source are separate');
ok('identity fallback is deterministic and fail-closed; equivalent in-source declarations deduplicated');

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


// 3b. production path through resolvePoisonAttack (attack roll vs defense, then damage); attack roll is fixed at 18, damage roll at 9
globalThis.Roll = class { constructor(f) { this.f = f; } async evaluate() { this.total = /d20/.test(this.f) ? 18 : 9; return this; } };
const stubbed = {};
for (const k of ['_getBlockReason', '_resolvePoisonCondition', '_resolveSideEffects', '_postPoisonChat']) stubbed[k] = PoisonEngine[k];
PoisonEngine._getBlockReason = () => null;
PoisonEngine._resolvePoisonCondition = async () => ({ applied: false, steps: 0 });
PoisonEngine._resolveSideEffects = async () => [];
PoisonEngine._postPoisonChat = async () => {};
const applied2 = []; DamageEngine.applyDamage = async (_a, amt) => { applied2.push(amt); };
const mk = (defense) => ({ name: 'Test Toxin', delivery: ['contact'], attack: { bonus: 0, defense }, damage: { formula: '2d6' } });
// Fortitude 15: no feat -> 18 vs 15 hits for 9; with feat -> 18 vs 20 misses (no damage, no halfOnMiss)
let res = await PoisonEngine.resolvePoisonAttack({ targetActor: actor([]), poison: mk('fortitude') });
assert.equal(res.hit, true); assert.equal(res.defense, 15); assert.equal(res.damage.amount, 9);
res = await PoisonEngine.resolvePoisonAttack({ targetActor: actor([feat()]), poison: mk('fortitude') });
assert.equal(res.defense, 20); assert.equal(res.hit, false); assert.equal(res.damage.applied, false);
// Duplicate carrier does not make the defense 25
res = await PoisonEngine.resolvePoisonAttack({ targetActor: actor([dup('a'), dup('b')]), poison: mk('fortitude') });
assert.equal(res.defense, 20, 'duplicate carrier: +5 not +10');
// Fortitude 12 + feat = 17 -> 18 hits, half damage (floor 9/2 = 4)
res = await PoisonEngine.resolvePoisonAttack({ targetActor: actor([feat()], 12), poison: mk('fortitude') });
assert.equal(res.defense, 17); assert.equal(res.hit, true); assert.equal(res.damage.amount, 4);
// Non-Fortitude poison defense: the +5 does not apply (Reflex has no derived value in this stub -> base 10), hit still halves
const reflexActor = (items) => ({ items, system: { derived: { defenses: { fortitude: { total: 15 }, reflex: { total: 14 } } } } });
res = await PoisonEngine.resolvePoisonAttack({ targetActor: reflexActor([feat()]), poison: mk('reflex') });
assert.equal(res.defenseKey, 'reflex'); assert.equal(res.defense, 14, 'no Fortitude bonus against a Reflex-defense poison'); assert.equal(res.damage.amount, 4);
assert.deepEqual(applied2, [9, 4, 4]);
for (const [k, v] of Object.entries(stubbed)) PoisonEngine[k] = v;
DamageEngine.applyDamage = orig;
ok('resolvePoisonAttack production path: +5 Fortitude only, once, half damage on success, Reflex-defense poison unaffected');

// 4. scope guard: the feat does not touch Condition Track (AUD-RQ-FEA-019 deferred)
const src = fs.readFileSync(new URL('../scripts/engine/poison/poison-engine.js', import.meta.url), 'utf8');
const body = src.slice(src.indexOf('static _poisonResistance'), src.indexOf('static _getDefenseIgnoringPoisonExclusions'));
assert.ok(!/condition/i.test(body.replace(/condition-track movement and side effects are untouched/g, '')), 'no Condition Track logic in the resistance helper');
ok('Condition Track untouched (AUD-RQ-FEA-019 deferred)');
console.log(`poison-resistance-engine: ${checks} checks passed`);
