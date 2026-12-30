// P5C-RATCHET-AMEND-36: owner condition (2026-12-30): "an incomplete calculation cannot be consumed as an authoritative number".
// Behavioral proof on the real modules, plus a reviewed-consumer registry: every file that reads a target's Reflex Defense in a decision
// path is either size-aware or on a short list with the reason it is safe. A new unreviewed reader fails this test.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PRELOAD = new URL('./helpers/foundry-shim/preload.mjs', import.meta.url).pathname;
const run = (code) => {
  const res = spawnSync(process.execPath, ['--import', PRELOAD, '--input-type=module', '-e', code], { encoding: 'utf8' });
  const line = (res.stdout || '').split('@@')[1];
  assert.ok(line, `probe failed: ${(res.stderr || '').slice(0, 900)}`);
  return JSON.parse(line);
};
let n = 0;
const test = (name, fn) => { try { fn(); n++; console.log(`PASS ${name}`); } catch (e) { console.log(`FAIL ${name}: ${e.message}`); process.exitCode = 1; } };

const B = run(`
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
const warns = []; globalThis.ui = { notifications: { warn: (m) => warns.push(String(m)), info() {}, error() {} } };
const { CombatEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/CombatEngine.js');
const { resolveAttackAgainstTarget } = await import('/systems/foundryvtt-swse/scripts/combat/utils/combat-utils.js');
const { SWSEGrappling } = await import('/systems/foundryvtt-swse/scripts/combat/systems/grappling-system.js');
const attacker = { id: 'a', name: 'A', type: 'character', system: {} };
const weapon = { id: 'w', name: 'W', type: 'weapon', system: {} };
const roll = { total: 30, dice: [{ results: [{ result: 15 }] }] };
const target = (size) => ({ id: 't', name: 'T', type: 'droid', system: { size, defenses: { reflex: { total: 12 } }, derived: { defenses: { reflex: { total: 12 } }, grappleBonusParts: { core: 7, staticModifiers: 0 }, grappleBonus: 7 } } });
const eng = await CombatEngine.resolveAttack({ attacker, target: target(''), weapon, attackRoll: roll, options: {} });
const util = resolveAttackAgainstTarget(roll, target(''));
const utilSized = resolveAttackAgainstTarget(roll, target('large'));
let grappleUnsized = null; try { await SWSEGrappling._rollGrappleBonus(target(''), { mode: 'attackGrapple' }); grappleUnsized = 'resolved'; } catch (e) { grappleUnsized = e.code ?? e.message; }
let grappleSized = null; try { grappleSized = await SWSEGrappling._rollGrappleBonus(target('large'), { mode: 'attackGrapple' }); } catch (e) { grappleSized = 'threw ' + e.message; }
process.stdout.write('\\n@@' + JSON.stringify({ eng: { status: eng.status, success: eng.success, effectApplied: eng.effectApplied, gmDecides: eng.gmDecides, hit: eng.hit, adjudicated: eng.adjudicated, sizeUnresolved: eng.sizeUnresolved, damage: eng.damage ?? null, damageApplied: eng.damageApplied ?? null, defenseValue: eng.context?.defenseValue }, util: { status: util.status, effectApplied: util.effectApplied, hit: util.hit, reflex: util.reflex, adjudicated: util.adjudicated }, utilSized, grappleUnsized, grappleSized, warned: warns.some((w) => w.includes('Size Unresolved')) }));
`);
test('CombatEngine.resolveAttack: no hit, no miss, no damage against an incomplete Reflex; the GM adjudicates', () => {
  assert.equal(B.eng.hit, null); assert.equal(B.eng.adjudicated, true); assert.equal(B.eng.sizeUnresolved, true);
  assert.equal(B.eng.damage, null); assert.equal(B.eng.damageApplied, null); assert.equal(B.eng.defenseValue, null);
  assert.equal(B.warned, true);
  // mapped onto the 1341 outcome envelope: handled, nothing applied, the GM decides
  assert.equal(B.eng.status, 'adjudicated'); assert.equal(B.eng.success, true); assert.equal(B.eng.effectApplied, false); assert.ok(B.eng.gmDecides.length >= 1);
  assert.equal(B.util.status, 'adjudicated'); assert.equal(B.util.effectApplied, false);
});
test('resolveAttackAgainstTarget: null verdict for an unsized target, a real verdict for a sized one', () => {
  assert.equal(B.util.hit, null); assert.equal(B.util.reflex, null); assert.equal(B.util.adjudicated, true);
  assert.equal(typeof B.utilSized.hit, 'boolean'); assert.equal(B.utilSized.reflex, 12);
});
test('the Grapple bonus is refused (SIZE_UNRESOLVED), not rolled as a finished number, for an unsized actor', () => {
  assert.equal(B.grappleUnsized, 'SIZE_UNRESOLVED');
  assert.equal(typeof B.grappleSized, 'number');
});

// Reviewed-consumer registry.
const READS = /defenses\??\.reflex\??\.(total|value)|getTargetReflex|getTargetDefense\(|getDefenseValue\(/;
const AWARE = /isReflexIncomplete|isReflexDefenseIncomplete|isActorSizeUnresolved|resolveActorSizeOrNull|sizeUnresolved|reflexIncomplete|reflexOfTarget/;
const REVIEWED = new Map([
  ['scripts/engine/abilities/passive/derived-override-engine.js', 'override plumbing: addresses derived paths by key, makes no hit decision'],
  ['scripts/engine/effects/effect-intent-engine.js', 'UI intent catalog of modifiable derived paths, makes no hit decision'],
  ['scripts/engine/vehicles/vehicle-ion-bomb-service.js', 'vehicle targets: vehicle defenses carry no creature size term'],
  ['scripts/engine/vehicles/vehicle-mine-service.js', 'vehicle targets: vehicle defenses carry no creature size term'],
  ['scripts/engine/feats/area-explosives-runtime-patches.js', 'compares against an object-valued derived defense, which reads as 0 and grants no rider: fails closed already']
]);
const walk = (dir, out = []) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p, out); else if (p.endsWith('.js')) out.push(p); } return out; };
test('registry: every decision-path reader of a target Reflex is size-aware or reviewed', () => {
  const dirs = ['scripts/combat', 'scripts/engine', 'scripts/rolls', 'scripts/houserules', 'scripts/commands', 'scripts/infrastructure'];
  const readers = dirs.flatMap((d) => walk(d)).filter((f) => READS.test(fs.readFileSync(f, 'utf8')));
  const unreviewed = readers.filter((f) => !AWARE.test(fs.readFileSync(f, 'utf8')) && !REVIEWED.has(f));
  assert.deepEqual(unreviewed, [], `unreviewed Reflex readers (add a size check or a reviewed reason): ${unreviewed.join(', ')}`);
  for (const f of REVIEWED.keys()) assert.ok(fs.existsSync(f), `${f} is on the reviewed list but no longer exists`);
});
test('the presented incomplete values say so (sheet, tooltip, derived parts)', () => {
  assert.match(fs.readFileSync('templates/actors/character/v2-concept/partials/panels/defense-breakdown-tooltip.hbs', 'utf8'), /Size Unresolved: not included, total is incomplete/);
  assert.match(fs.readFileSync('scripts/ui/combat-stats-tooltip.js', 'utf8'), /Size Unresolved: not included/);
  assert.match(fs.readFileSync('scripts/sheets/v2/context/PanelContextBuilder.js', 'utf8'), /Size Unresolved: the size term is not included/);
  assert.match(fs.readFileSync('scripts/combat/systems/enhanced-combat-system.js', 'utf8'), /GM ADJUDICATES/);
});
console.log(`${n} passed`);
