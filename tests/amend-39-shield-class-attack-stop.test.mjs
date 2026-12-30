// P5C-RATCHET-AMEND-39: an active shield whose class is unresolved leaves the wearer's Reflex Defense INCOMPLETE (the -5 / Dex loss of
// nonproficiency cannot be known). Attacks against that Reflex are GM-adjudicated through the AMEND-36 path (one shared predicate), never
// a verdict. No second path, no number change, no state. Evidence: OFFLINE VERIFIED, LIVE VALIDATION PENDING.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { check, finish, makeActor, shieldItem, feat, derive } from './helpers/fc083-shield-harness.mjs';

globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
const P = '/systems/foundryvtt-swse/scripts/';
const { CombatEngine } = await import(P + 'engine/combat/CombatEngine.js');
const { resolveAttackAgainstTarget } = await import(P + 'combat/utils/combat-utils.js');
const R = await import(P + 'engine/combat/combat-stat-rules.js');
const warns = []; globalThis.ui = { notifications: { warn: (m) => warns.push(String(m)), info() {}, error() {} } };
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };

const lightShield = (extra = {}) => shieldItem({ shieldRating: 25, currentSR: 25, activated: true, armorProficiencyRequired: 'light', ...extra });
const reconciled = (item, cls = 'heavy') => { item.flags = { 'foundryvtt-swse': { shieldClassDetermination: { class: cls, source: 'gm-override', shieldRating: 25 } } }; return item; };
const wearer = async (items) => { const a = makeActor({ items }); await derive(a); a.system.defenses = a.system.derived.defenses; return a; };
const attacker = { id: 'a', name: 'A', type: 'character', system: {} };
const weapon = { id: 'w', name: 'W', type: 'weapon', system: {} };
const roll = { total: 30, dice: [{ results: [{ result: 15 }] }] };

console.log('AMEND-39');
await check('A1', 'derived Reflex is marked incomplete with reason shield-class-unresolved; the number is not changed', async () => {
  for (const feats of [[feat('heavy')], [feat('light')]]) {
    const a = await wearer([lightShield(), ...feats]);
    const r = a.system.derived.defenses.reflex;
    assert.equal(r.incomplete, true); assert.deepEqual(r.incompleteReasons, ['shield-class-unresolved']);
    assert.equal(r.sizeUnresolved, false);
  }
  const heavy = (await wearer([lightShield(), feat('heavy')])).system.derived.defenses.reflex.total;
  const light = (await wearer([lightShield(), feat('light')])).system.derived.defenses.reflex.total;
  assert.equal(heavy, light, 'Heavy-proficient and Light-only wearers match before reconciliation (no fabricated -5)');
});
await check('A2', 'shared predicate: unresolved shield OR unresolved size; sized, resolved-class wearers are complete', async () => {
  const bad = await wearer([lightShield()]);
  assert.equal(R.isReflexIncomplete(bad), true); assert.deepEqual(R.reflexIncompleteReasons(bad), ['shield-class-unresolved']);
  assert.equal(R.isReflexDefenseIncomplete({ sizeUnresolved: false, incomplete: true }), true);
  assert.equal(R.isReflexDefenseIncomplete({ sizeUnresolved: true }), true);
  assert.equal(R.isReflexDefenseIncomplete({ sizeUnresolved: false }), false);
  const ok = await wearer([shieldItem({ shieldRating: 10, currentSR: 10, activated: true })]);
  assert.equal(R.isReflexIncomplete(ok), false); assert.equal(ok.system.derived.defenses.reflex.incomplete, false);
  const none = await wearer([]); assert.equal(R.isReflexIncomplete(none), false);
});
await check('A3', 'CombatEngine.resolveAttack: no hit/miss, no damage, adjudicated, GM decides; no success claim of an applied effect', async () => {
  warns.length = 0;
  const target = await wearer([lightShield(), feat('light')]);
  const r = await CombatEngine.resolveAttack({ attacker, target, weapon, attackRoll: roll, options: {} });
  assert.equal(r.hit, null); assert.equal(r.adjudicated, true); assert.equal(r.status, 'adjudicated'); assert.equal(r.effectApplied, false);
  assert.ok(r.gmDecides.length >= 1); assert.equal(r.damage ?? null, null); assert.equal(r.damageApplied ?? null, null);
  assert.equal(r.context.defenseValue, null);
  assert.ok(warns.some((w) => /shield class/i.test(w)));
});
await check('A4', 'resolveAttackAgainstTarget: null verdict while unresolved', async () => {
  const r = resolveAttackAgainstTarget(roll, await wearer([lightShield()]));
  assert.equal(r.hit, null); assert.equal(r.adjudicated, true); assert.equal(r.reflex, null); assert.equal(r.effectApplied, false);
});
await check('A5', 'after GM reconciliation the attack resolves normally; Heavy wearer clean, Light-only wearer takes -5 and loses Dex', async () => {
  const heavy = await wearer([reconciled(lightShield()), feat('heavy')]);
  const lightOnly = await wearer([reconciled(lightShield()), feat('light')]);
  for (const t of [heavy, lightOnly]) {
    assert.equal(R.isReflexIncomplete(t), false); assert.equal(t.system.derived.defenses.reflex.incomplete, false);
    assert.equal(typeof resolveAttackAgainstTarget(roll, t).hit, 'boolean');
  }
  assert.ok(lightOnly.system.derived.defenses.reflex.total < heavy.system.derived.defenses.reflex.total);
});
await check('A6', 'non-shield attacks are unaffected: sized wearer with no shield or a resolved shield resolves a verdict', async () => {
  for (const items of [[], [shieldItem({ shieldRating: 10, currentSR: 10, activated: true })]]) {
    const t = await wearer(items);
    const u = resolveAttackAgainstTarget(roll, t);
    assert.equal(typeof u.hit, 'boolean'); assert.notEqual(u.adjudicated, true);
  }
});
await check('A7', 'size-unresolved still reports size-unresolved (AMEND-36 behaviour kept) and both reasons can coexist', async () => {
  const a = makeActor({ items: [lightShield()], system: { size: '' }, type: 'droid' }); await derive(a);
  assert.deepEqual(R.reflexIncompleteReasons(a), ['size-unresolved', 'shield-class-unresolved']);
  const r = a.system.derived.defenses.reflex; assert.equal(r.sizeUnresolved, true); assert.equal(r.incomplete, true);
});

// Registry: every reader that makes a Reflex decision uses the shared predicate, not a bare size check.
const SHARED = /isReflexIncomplete|isReflexDefenseIncomplete|reflexIncompleteReasons/;
const READS = /defenses\??\.reflex\??\.(total|value)|getTargetReflex|getTargetDefense\(|getDefenseValue\(/;
const BARE = /isActorSizeUnresolved\(/;
const walk = (dir, out = []) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p, out); else if (p.endsWith('.js')) out.push(p); } return out; };
await check('A8', 'registry: every file that decides a hit/miss from a target Reflex handles the shared incomplete predicate (a bare size check is not enough)', async () => {
  const dirs = ['scripts/combat', 'scripts/engine', 'scripts/rolls'];
  const SIZE_ONLY_OK = new Set([ // reviewed: size-only checks that are NOT a Reflex decision (grapple/threshold/encumbrance, definitions)
    'scripts/engine/combat/combat-stat-rules.js', 'scripts/engine/combat/combat-roll-math.js' /* AMEND-40: two-handed Strength term, not a Reflex decision */, 'scripts/combat/systems/grappling-system.js', 'scripts/engine/combat/grapple-legality-engine.js', 'scripts/engine/combat/threshold-engine.js', 'scripts/engine/encumbrance/EncumbranceEngine.js'
  ]);
  const files = dirs.flatMap((d) => walk(d)).filter((f) => !SIZE_ONLY_OK.has(f));
  const offenders = files.filter((f) => { const s = fs.readFileSync(f, 'utf8'); return (BARE.test(s) || /sizeUnresolved/.test(s)) && !SHARED.test(s); });
  assert.deepEqual(offenders, [], `readers with a size-only Reflex guard: ${offenders.join(', ')}`);
  const aware = files.filter((f) => { const s = fs.readFileSync(f, 'utf8'); return READS.test(s) && SHARED.test(s); });
  for (const f of ['scripts/combat/rolls/attacks.js', 'scripts/combat/rolls/enhanced-rolls.js', 'scripts/combat/utils/combat-utils.js', 'scripts/engine/combat/CombatEngine.js', 'scripts/engine/combat/weapon-control-effects.js', 'scripts/rolls/roll-config.js'])
    assert.ok(SHARED.test(fs.readFileSync(f, 'utf8')), `${f} must use the shared predicate`);
  assert.ok(aware.length >= 1);
});
await check('A9', 'the notice names the reason', async () => {
  const s = fs.readFileSync('scripts/domain/droids/droid-size-presentation.js', 'utf8');
  assert.match(s, /Shield class unresolved: GM must reconcile/);
});
finish('AMEND-39');
