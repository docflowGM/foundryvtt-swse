// F02: Gungan Weapon Master (Rebellion Era CG p.33): spending a Force Point on an attack roll with an atlatl or cesta raises the die one
// step (d6 -> d8, d8 -> d10). Reader: ForcePointFeatRules (via ForcePointsService.getDieSize). The real pack record is used.
// LIMITATION (BLOCKED_ENGINE_CONTRACT): the production attack Force Point path (enhanced-rolls beginForcePointUse) calls
// getScalingDice(actor) with no weapon context, so this reader is not yet reached from an attack; this test pins the reader only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const P = await import('./helpers/feat-v2-probes.mjs');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
const { ForcePointsService } = await import('/systems/foundryvtt-swse/scripts/engine/force/force-points-service.js');
const actor = (names) => { const a = P.makeActor({ feats: names.map((n) => P.packFeat(n)) }); a.system.level = 4; return a; };
const atlatl = { name: 'Atlatl', system: {} }, cesta = { name: 'Cesta', system: {} }, blaster = { name: 'Blaster Pistol', system: {} };
const G = ['Gungan Weapon Master'];
for (const w of [atlatl, cesta]) assert.equal(await ForcePointsService.getDieSize(actor(G), { reason: 'attack', weapon: w }), 'd8', 'd6 -> d8 on atlatl/cesta attack');
for (const w of [atlatl, cesta]) assert.equal(await ForcePointsService.getDieSize(actor([...G, 'Strong in the Force']), { reason: 'attack', weapon: w }), 'd10', 'd8 -> d10 with Strong in the Force');
assert.equal(await ForcePointsService.getDieSize(actor(G), { reason: 'attack', weapon: blaster }), 'd6', 'other weapon: no step');
assert.equal(await ForcePointsService.getDieSize(actor(G), { reason: 'attack' }), 'd6', 'no weapon context: never applies');
assert.equal(await ForcePointsService.getDieSize(actor(G), { reason: 'skill', weapon: atlatl }), 'd6', 'attack-only: not on skill checks');
assert.equal(await ForcePointsService.getDieSize(actor([]), { reason: 'attack', weapon: atlatl }), 'd6', 'without the feat: no step');
assert.equal(await ForcePointsService.getDieSize(actor(['Strong in the Force']), { reason: 'attack', weapon: blaster }), 'd8', 'Strong in the Force alone unchanged');
// Strong in the Force consumer audit: every Force Point die roll in production goes through attack, skill or ability-check spends.
const read = (f) => fs.readFileSync(f, 'utf8');
const callers = ['scripts/combat/rolls/enhanced-rolls.js', 'scripts/engine/force/force-point-spend-coordinator.js', 'scripts/engine/talent/jedi-prestige-talent-actions.js'];
for (const f of callers) assert.match(read(f), /getScalingDice/, `${f} is a known die-rolling consumer`);
console.log('feat-f02-gungan-weapon-master-fp-die: ok');
