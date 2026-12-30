// P5C-RATCHET-AMEND-36 (FC-028/FC-144, part 2): an actor with no recorded size never gets a finished-looking size term.
// Reflex Defense, damage threshold and grapple carry an explicit sizeUnresolved marker, the attack engine does not decide a hit against an
// incomplete Reflex, reach is not inferred, and no resolver may read these numbers without a size check.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PRELOAD = new URL('./helpers/foundry-shim/preload.mjs', import.meta.url).pathname;
const PROBES = new URL('./helpers/feat-v2-probes.mjs', import.meta.url).pathname;
const run = (code, arg = '{}') => {
  const res = spawnSync(process.execPath, ['--import', PRELOAD, '--input-type=module', '-e', code, arg], { encoding: 'utf8' });
  const line = (res.stdout || '').split('@@')[1];
  assert.ok(line, `probe failed: ${(res.stderr || '').slice(0, 800)}`);
  return JSON.parse(line);
};

let n = 0;
const test = (name, fn) => { try { fn(); n++; console.log(`PASS ${name}`); } catch (e) { console.log(`FAIL ${name}: ${e.message}`); process.exitCode = 1; } };

// 1. The strict reader and the three numeric helpers (all fields count, including droidSystems.size).
const R = run(`
const C = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-stat-rules.js');
const a = (system) => ({ type: 'droid', system });
const out = {
  blank: C.isActorSizeUnresolved(a({ size: '' })),
  none: C.isActorSizeUnresolved(a({})),
  droidSystemsOnly: C.isActorSizeUnresolved(a({ droidSystems: { size: 'large' } })),
  reflexLargeFromDroidSystems: C.getReflexSizeModifier(a({ droidSystems: { size: 'large' } })),
  reflexLarge: C.getReflexSizeModifier('large'),
  dtLargeFromDroidSystems: C.getDamageThresholdSizeBonus(a({ droidSystems: { size: 'large' } })),
  dtLarge: C.getDamageThresholdSizeBonus('large'),
  grappleLargeFromDroidSystems: C.getGrappleSizeModifier(a({ droidSystems: { size: 'large' } })),
  grappleLarge: C.getGrappleSizeModifier('large'),
  combatSizeBlank: C.getActorCombatSize(a({ size: '' })),
  junkString: C.isActorSizeUnresolved(a({ size: 'enormous' }))
};
process.stdout.write('\\n@@' + JSON.stringify(out));
`);
test('blank, missing and unrecognised sizes are unresolved, never Medium', () => {
  assert.equal(R.blank, true); assert.equal(R.none, true); assert.equal(R.junkString, true); assert.equal(R.combatSizeBlank, null);
});
test('a size recorded only in droidSystems.size is read (it used to fall to Medium and +0)', () => {
  assert.equal(R.droidSystemsOnly, false);
  assert.equal(R.reflexLargeFromDroidSystems, R.reflexLarge);
  assert.equal(R.dtLargeFromDroidSystems, R.dtLarge);
  assert.equal(R.grappleLargeFromDroidSystems, R.grappleLarge);
});

// 2. The real DefenseCalculator flags an incomplete Reflex.
const D = (size) => run(`
const P = await import('${PROBES}');
const { DefenseCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/defense-calculator.js');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
const a = P.makeActor({ feats: [] });
a.system.defenses = {}; a.system.conditionTrack = { current: 0 }; a._passiveModifiers = {};
a.system.size = process.argv[1] === 'x' ? '' : process.argv[1];
const r = await DefenseCalculator.calculate(a, [], { adjustments: { fort: 0, ref: 0, will: 0 } });
process.stdout.write('\\n@@' + JSON.stringify({ ref: r.reflex.total, flag: r.reflex.sizeUnresolved, fortFlag: r.fortitude.sizeUnresolved ?? null }));
`, size || 'x');
const dBlank = D('');
const dLarge = D('large');
test('DefenseCalculator marks Reflex incomplete for an unsized actor and complete for a sized one', () => {
  assert.equal(dBlank.flag, true);
  assert.equal(dLarge.flag, false);
  assert.notEqual(dBlank.ref, dLarge.ref, 'a sized Large actor gets its published size term; the unsized one does not pretend to');
  assert.equal(dBlank.fortFlag, null, 'only Reflex has a size term among the defenses');
});

// 3. The attack engine: a hit is not decided against an incomplete Reflex.
const A = (size) => run(`
const { resolveTargetContext } = await import('/systems/foundryvtt-swse/scripts/combat/rolls/attacks.js');
const warns = []; globalThis.ui = { notifications: { warn: (m) => warns.push(String(m)), info() {}, error() {} } };
const target = { id: 't', name: 'Target', type: 'droid', system: { size: process.argv[1] === 'x' ? '' : process.argv[1], defenses: { reflex: { total: 17 } }, derived: { defenses: { reflex: { total: 17 } } } } };
const r = resolveTargetContext({}, target);
process.stdout.write('\\n@@' + JSON.stringify({ defenseValue: r.defenseValue, warned: warns.some((w) => w.includes('Size Unresolved')) }));
`, size || 'x');
test('attack vs an unsized target gets no defense value (GM adjudicates) and shows the notice', () => {
  const r = A('');
  assert.equal(r.defenseValue, null); assert.equal(r.warned, true);
});
test('attack vs a sized target still uses its Reflex', () => {
  const r = A('large');
  assert.equal(r.defenseValue, 17); assert.equal(r.warned, false);
});

// 4. Reach is not inferred.
const G = run(`
const { GrappleLegalityEngine: E } = await import('/systems/foundryvtt-swse/scripts/engine/combat/grapple-legality-engine.js');
const out = { blank: E.getReachSquares({ system: { size: '' } }), medium: E.getReachSquares({ system: { size: 'medium' } }), large: E.getReachSquares({ system: { size: 'large' } }), norm: E.normalizeSize('') };
process.stdout.write('\\n@@' + JSON.stringify(out));
`);
test('reach and normalizeSize: unknown stays unknown', () => {
  assert.equal(G.blank, null); assert.equal(G.medium, 1); assert.equal(G.large, 2); assert.equal(G.norm, null);
});

// 5. Guard: no combat/derived resolver may use the three size helpers on an actor without handling the unresolved case.
const HELPERS = /\b(getReflexSizeModifier|getDamageThresholdSizeBonus|getGrappleSizeModifier)\(\s*actor\b/;
const AWARE = /isActorSizeUnresolved|resolveActorSizeOrNull|sizeUnresolved/;
const walk = (dir, out = []) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p, out); else if (p.endsWith('.js')) out.push(p); } return out; };
test('guard: every file that applies a size modifier to an actor handles the unresolved case', () => {
  const offenders = walk('scripts').filter((f) => { const s = fs.readFileSync(f, 'utf8'); return HELPERS.test(s) && !AWARE.test(s); });
  assert.deepEqual(offenders, [], `size modifiers applied to an actor without an unresolved check: ${offenders.join(', ')}`);
});
test('derived values carry the marker for damage threshold and grapple', () => {
  const s = fs.readFileSync('scripts/actors/derived/derived-calculator.js', 'utf8');
  assert.match(s, /sizeUnresolved: isActorSizeUnresolved\(actor\)[\s\S]{0,80}total: grappleBonus/);
  assert.match(s, /size: damageThresholdSize,[\s\S]{0,260}sizeUnresolved: isActorSizeUnresolved\(actor\)/);
  const t = fs.readFileSync('scripts/engine/combat/threshold-engine.js', 'utf8');
  assert.match(t, /sizeUnresolved: actor\?\.type !== 'vehicle' && !resolveActorSizeOrNull\(actor\)/);
});
console.log(`${n} passed`);
