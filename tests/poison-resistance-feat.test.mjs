// Poison Resistance (KOTOR Campaign Guide p.34): +5 Fortitude Defense against Poison; a successful Poison attack deals half damage.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {}; globalThis.foundry.utils = globalThis.foundry.utils ?? {}; globalThis.foundry.utils.randomID ??= () => 'x'; globalThis.foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.applications = globalThis.foundry.applications ?? { api: { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => B } };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } }; globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() {} };
globalThis.game = { ...(globalThis.game ?? {}), user: { id: 'u', isGM: true }, combat: null };
const { PoisonEngine: P } = await import('/systems/foundryvtt-swse/scripts/engine/poison/poison-engine.js');
const rec = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map(JSON.parse).find((r) => r.name === 'Poison Resistance');
assert.ok(rec.system.abilityMeta.passiveStateRules.some((r) => r.type === 'HALF_DAMAGE_FROM_POISON'), 'the shipped record declares the half-damage rule');
const mk = (withFeat, fort) => ({ id: 'a', name: 'A', items: withFeat ? [{ type: 'feat', name: 'Poison Resistance', system: rec.system }] : [], system: { defenses: { fortitude: { total: fort }, will: { total: fort } }, derived: { defenses: { fortitude: { total: fort }, will: { total: fort } } } } });
assert.equal(P._getDefenseIgnoringPoisonExclusions(mk(true, 15), 'fortitude', {}), 20, '+5 Fortitude vs Poison');
assert.equal(P._getDefenseIgnoringPoisonExclusions(mk(false, 15), 'fortitude', {}), 15, 'no feat: unchanged');
assert.equal(P._getDefenseIgnoringPoisonExclusions(mk(true, 15), 'will', {}), 15, 'only Fortitude');
assert.deepEqual(P._poisonResistance(mk(true, 15)), { fortitudeBonus: 5, halfDamage: true });
// half damage on a hit, through the real damage path
globalThis.Roll = class { constructor(f) { this.f = f; } async evaluate() { this.total = 9; return this; } };
const { DamageEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/damage-engine.js');
const applied = []; DamageEngine.applyDamage = async (a, n) => { applied.push(n); };
const poison = { damage: { formula: '9' } };
let r = await P._resolvePoisonDamage({ targetActor: mk(true, 15), poison, hit: true, margin: 0 }); assert.equal(r.amount, 4, '9 -> 4 (round down)'); assert.deepEqual(applied, [4]);
applied.length = 0; r = await P._resolvePoisonDamage({ targetActor: mk(false, 15), poison, hit: true, margin: 0 }); assert.equal(r.amount, 9);
applied.length = 0; r = await P._resolvePoisonDamage({ targetActor: mk(true, 15), poison: { damage: { formula: '9', halfOnMiss: true } }, hit: false, margin: -1 }); assert.equal(r.amount, 4, 'a miss halves once, not twice');
console.log('poison-resistance-feat OK');
