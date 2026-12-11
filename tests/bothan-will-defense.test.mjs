// Bothan Will (Rebellion Era Campaign Guide p.31, certified canonicalRulesShape): after an attack or skill check against your Will Defense fails
// to equal or exceed it, gain +2 circumstance Will Defense until the start of your next turn.
// Corrected: the shipped modifier was a migrated legacy +1 untyped. This test checks the declared value/type and the real DefenseCalculator result.
// LIMITATION (recorded in ECG-029): no production code sets the trigger context (enemyFailedWill), so the bonus is not yet applied automatically.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

const PROBE = `
const P = await import('${new URL('./helpers/feat-v2-probes.mjs', import.meta.url).pathname}');
const { PassiveAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/passive/passive-adapter.js');
const { ModifierEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js');
const { DefenseCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/defense-calculator.js');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
(await import('/systems/foundryvtt-swse/scripts/engine/feats/defense-feat-runtime-patches.js')).registerDefenseFeatRuntimePatches();
const names = JSON.parse(process.argv[1]); const ctx = JSON.parse(process.argv[2] || '{}');
const a = P.makeActor({ feats: names.map((n) => P.packFeat(n)) });
a.system.defenses = {}; a.system.conditionTrack = { current: 0 };
a._passiveModifiers = {}; for (const it of a.items) PassiveAdapter.register(a, it);
const map = await ModifierEngine.aggregateAll(a, {});
const r = await DefenseCalculator.calculate(a, [], { adjustments: { fort: map['defense.fortitude'] || 0, ref: map['defense.reflex'] || 0, will: map['defense.will'] || 0 } }, ctx);
process.stdout.write('\\n@@' + JSON.stringify({ will: r.will.total, ref: r.reflex.total }));
`;
const probe = (names, ctx = {}) => {
  const res = spawnSync(process.execPath, ['--import', new URL('./helpers/foundry-shim/preload.mjs', import.meta.url).pathname, '--input-type=module', '-e', PROBE, JSON.stringify(names), JSON.stringify(ctx)], { encoding: 'utf8' });
  const line = (res.stdout || '').split('@@')[1];
  assert.ok(line, `probe failed: ${res.stderr.slice(0, 800)}`);
  return JSON.parse(line);
};

const pack = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const mod = pack.find((r) => r.name === 'Bothan Will').system.abilityMeta.modifiers[0];
assert.equal(mod.target, 'defense.will');
assert.equal(pack.find((r) => r.name === 'Bothan Will').system.subType, 'STATE', 'STATE subtype is what DefenseCalculator reads for contextual defense');
assert.equal(mod.type, 'circumstance', 'circumstance bonus');
assert.equal(mod.value, 2, '+2');
assert.deepEqual(mod.predicates, ['trigger.enemy-failed-will']);

const base = probe([]);
assert.equal(probe(['Bothan Will']).will, base.will, 'no static Will Defense bonus without the trigger');
const trig = probe(['Bothan Will'], { enemyFailedWill: true });
assert.equal(trig.will - base.will, 2, '+2 Will Defense when triggered');
assert.equal(trig.ref, base.ref, 'Reflex unaffected');

// Warrior Heritage (Rebellion Era Campaign Guide p.36): +2 morale Will Defense while wielding an atlatl or cesta (same STATE contextual path;
// the predicate reads the weapon in the supplied context or the actor's readied weapons).
const wh = pack.find((r) => r.name === 'Warrior Heritage').system;
assert.equal(wh.subType, 'STATE');
assert.equal(wh.abilityMeta.modifiers[0].type, 'morale');
assert.equal(wh.abilityMeta.modifiers[0].value, 2);
assert.equal(probe(['Warrior Heritage']).will, base.will, 'no static bonus');
assert.equal(probe(['Warrior Heritage'], { defenseType: 'will', weapon: { name: 'Atlatl' } }).will - base.will, 2, '+2 with an atlatl');
assert.equal(probe(['Warrior Heritage'], { defenseType: 'will', weapon: { name: 'Cesta' } }).will - base.will, 2, '+2 with a cesta');
assert.equal(probe(['Warrior Heritage'], { defenseType: 'will', weapon: { name: 'Blaster Pistol' } }).will, base.will, 'nothing with another weapon');
console.log('Bothan Will defense OK');
