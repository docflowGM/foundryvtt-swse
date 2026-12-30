// P5C-RATCHET-AMEND-32: Coup de Grace through the canonical attack-outcome, damage-composition, damage-resolution and actor-engine authorities.
// Owner rulings (Core Rulebook, Full-Round Actions, Coup de Grace; relayed 2026-12-29/30, register CDG-RD-001..007): no attack roll, automatic hit, automatic
// critical, fixed x2; an unconscious/disabled defender hit dies/is destroyed; a defender reduced to 0 HP dies/is destroyed; stun and ion do not kill;
// Force Point avoidance only under its printed condition; death persists as ONE `dead` status effect through ActorEngine. Vehicles/objects ineligible.
// OFFLINE VERIFIED, LIVE VALIDATION PENDING. Real resolver, real composition, real DamageResolutionEngine and real applyDamageImpl; fake actors only.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };

const { resolveAttackOutcome } = await import('/systems/foundryvtt-swse/scripts/engine/combat/attack-outcome-resolver.js');
const { DamageResolutionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/damage-resolution-engine.js');
const { applyDamageImpl } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/damage-condition-orchestration.js');
const P = await import('./helpers/feat-v2-probes.mjs');

let failures = 0;
const check = (label, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  ${detail}`}`); };
const safe = async (label, fn) => { try { await fn(); } catch (e) { failures++; console.log(`FAIL  ${label}  threw ${e?.message}`); } };

// ---- O: the attack outcome authority --------------------------------------------------------------------------------------------------------
await safe('O', async () => {
  const base = resolveAttackOutcome({ naturalD20: 1, total: 3, targetDefense: 40, criticalThreshold: 20, critMultiplier: 3 });
  check('O0 control: an ordinary natural 1 still misses and a x3 weapon still has x3', base.hit === false && base.automaticMiss === true);
  const a = resolveAttackOutcome({ coupDeGrace: true, critMultiplier: 3 });
  check('O1 no roll at all: automatic hit, automatic critical, x2 (the weapon multiplier x3 is NOT substituted)', a.hit === true && a.critical === true && a.damageMultiplier === 2 && a.automaticMiss === false, JSON.stringify(a));
  const b = resolveAttackOutcome({ coupDeGrace: true, naturalD20: 1, total: 3, targetDefense: 40, critMultiplier: 4 });
  check('O2 a natural 1 or a total below defense cannot negate it', b.hit === true && b.critical === true && b.damageMultiplier === 2 && b.automaticMiss === false, JSON.stringify(b));
  check('O3 the outcome says why', /coup-de-grace/.test(a.reason), a.reason);
  const c = resolveAttackOutcome({ coupDeGrace: false, naturalD20: 20, total: 25, targetDefense: 15, critMultiplier: 3 });
  check('O4 control: without the declaration a natural 20 keeps the weapon multiplier', c.damageMultiplier === 3 && c.critical === true);
});

// ---- C: damage composition (one doubling, fixed x2, no critical riders) ---------------------------------------------------------------------
await safe('C', async () => {
  const actor = P.makeActor({});
  const w = P.melee({ critMultiplier: 3 });
  const plain = P.math.resolveDamageComposition(actor, w, { isCritical: true });
  check('C0 control: an ordinary critical with a x3 weapon multiplies by 3', plain.critical.multiplier === 3, String(plain.critical.multiplier));
  const cdg = P.math.resolveDamageComposition(actor, w, { isCritical: true, coupDeGrace: true });
  check('C1 Coup de Grace: critical, multiplier exactly 2 (not the weapon x3)', cdg.critical.isCritical === true && cdg.critical.multiplier === 2, JSON.stringify(cdg.critical));
  const f = P.math.buildDamageFormula ? P.math.buildDamageFormula(cdg) : null;
  check('C2 the formula doubles once', f == null || (String(f).match(/\* 2/g) || []).length === 1, String(f));
  const w2 = P.melee({ critMultiplier: 2 });
  const ridersOff = P.math.resolveDamageComposition(actor, w2, { isCritical: true, coupDeGrace: true });
  check('C3 CDG-RD-004 deferred: no critical-conditioned bonus formula is added', ridersOff.critical.bonusFormula === '', ridersOff.critical.bonusFormula);
});

// ---- fixtures for D/P ----------------------------------------------------------------------------------------------------------------------
function mk({ type = 'character', hp = 17, ct = 0, dt = 20, fp = 0, droidState = null } = {}) {
  return {
    id: `${type}-1`, name: `${type}`, type, items: [], effects: [], flags: {}, statuses: new Set(),
    getFlag() { return undefined; },
    system: { size: 'medium', hp: { value: hp, max: 30, temp: 0 }, conditionTrack: { current: ct }, forcePoints: { value: fp, max: fp }, derived: { defenses: { fortitude: { total: dt } }, damageThreshold: dt }, abilities: {}, ...(droidState ? { droidState } : {}) }
  };
}
const res = (actor, damage, { damageType = 'normal', cdg = {} } = {}) => DamageResolutionEngine.resolveDamage({ actor, damage, damageType, options: { coupDeGrace: { ...cdg } } });
const plainRes = (actor, damage, damageType = 'normal') => DamageResolutionEngine.resolveDamage({ actor, damage, damageType, options: {} });

await safe('D', async () => {
  // creature
  let r = await res(mk({ ct: 5 }), 3);
  check('D1 an unconscious (bottom condition-track) creature hit for 3 at 17 HP dies; HP is not the test', r.dead === true && r.coupDeGraceKill === true && r.forceRescueEligible === false, JSON.stringify({ dead: r.dead, k: r.coupDeGraceKill, fp: r.forceRescueEligible }));
  r = await res(mk({ hp: 0, ct: 0 }), 1);
  check('D1b a creature already at 0 HP (unconscious) hit dies', r.dead === true && r.coupDeGraceKill === true);
  r = await res(mk({ hp: 3, dt: 20 }), 3);
  check('D2 a defender reduced to 0 HP BELOW the damage threshold dies (CdG kills regardless of threshold)', r.dead === true && r.coupDeGraceKill === true && r.thresholdExceeded === false, JSON.stringify({ dead: r.dead, ex: r.thresholdExceeded }));
  r = await res(mk({ hp: 17, ct: 0 }), 3);
  check('D3 a conscious creature NOT reduced to 0 HP is not killed (a living creature stays living)', r.dead === false && !r.coupDeGraceKill && r.hpAfter === 14);
  r = await plainRes(mk({ hp: 3, dt: 20 }), 3);
  check('D3b control: the same hit without Coup de Grace leaves a living, unconscious creature', r.dead === false && r.unconscious === true);
  // droid
  r = await res(mk({ type: 'droid', ct: 5, droidState: { status: 'disabled', disabled: true } }), 3);
  check('D4 a disabled droid is NOT automatically helpless: without GM confirmation it is not destroyed by the disabled branch', r.destroyed === false && !r.coupDeGraceKill, JSON.stringify({ d: r.destroyed }));
  r = await res(mk({ type: 'droid', ct: 5, droidState: { status: 'disabled', disabled: true } }), 3, { cdg: { disabledConfirmedBy: 'gm' } });
  check('D5 with an authenticated GM confirmation a disabled droid is destroyed', r.destroyed === true && r.coupDeGraceKill === true && r.dead === false);
  r = await res(mk({ type: 'droid', hp: 3 }), 3);
  check('D6 a droid reduced to 0 HP below threshold is destroyed', r.destroyed === true && r.coupDeGraceKill === true);
  // stun / ion
  r = await res(mk({ ct: 5 }), 3, { damageType: 'stun' });
  check('D7 stun damage never kills (stun effects resolve instead)', r.dead === false && !r.coupDeGraceKill);
  r = await res(mk({ hp: 3 }), 3, { damageType: 'stun' });
  check('D7b stun reducing to 0 HP knocks unconscious, not dead', r.dead === false && r.unconscious === true && !r.coupDeGraceKill);
  r = await res(mk({ type: 'droid', hp: 3 }), 3, { damageType: 'ion' });
  check('D8 ion damage never destroys (ion effects resolve instead)', r.destroyed === false && !r.coupDeGraceKill);
  r = await res(mk({ type: 'droid', ct: 5, droidState: { status: 'disabled', disabled: true } }), 3, { damageType: 'ion', cdg: { disabledConfirmedBy: 'gm' } });
  check('D8b ion on a confirmed-disabled droid does not destroy it either', r.destroyed === false && !r.coupDeGraceKill);
  // vehicle / object
  for (const type of ['vehicle', 'object', 'device']) {
    r = await res(mk({ type, hp: 3 }), 3);
    check(`D9 a ${type} is ineligible: the Coup de Grace kill never applies (only ordinary rules)`, !r.coupDeGraceKill && r.dead === false);
  }
  // Force Point avoidance: only the printed condition
  r = await res(mk({ hp: 5, dt: 10, fp: 1 }), 12);
  check('F1 reduced to 0 HP by the attack AND damage >= threshold: the Force Point avoidance is offered (evaluated before death is final)', r.dead === true && r.forceRescueEligible === true, JSON.stringify({ d: r.dead, f: r.forceRescueEligible }));
  r = await res(mk({ hp: 5, dt: 20, fp: 1 }), 6);
  check('F2 reduced to 0 HP below the threshold: dies, no avoidance', r.dead === true && r.forceRescueEligible === false);
  r = await res(mk({ hp: 17, ct: 5, dt: 10, fp: 1 }), 12);
  check('F3 an already unconscious defender not reduced to 0 HP: independent instant death is not prevented', r.dead === true && r.forceRescueEligible === false);
  r = await res(mk({ hp: 0, ct: 5, dt: 10, fp: 1 }), 12);
  check('F4 an already-0-HP defender: the attack did not reduce it to 0 HP; no avoidance', r.dead === true && r.forceRescueEligible === false);
});

// ---- P: persistence through ActorEngine (ONE dead status effect) ----------------------------------------------------------------------------
function engineSpy({ createFails = false, rescue = false } = {}) {
  const log = { updates: [], effects: [] };
  return {
    log,
    updateActor: async (_a, u) => { log.updates.push(u); },
    createEmbeddedDocuments: async (_a, name, data) => { if (createFails) throw new Error('write failed'); log.effects.push({ name, data }); return data; },
    _maybeResolveForcePointRescue: async (_a, resolution) => { if (rescue) { resolution.dead = false; resolution.destroyed = false; resolution.forceRescueUsed = true; } return rescue; },
    _settleForcePointRescue: async () => {}
  };
}
const dmg = (cdg, extra = {}) => ({ amount: 3, type: 'normal', options: { coupDeGrace: cdg, ...extra } });
await safe('P', async () => {
  let e = engineSpy(); let a = mk({ ct: 5 });
  let out = await applyDamageImpl(e, a, dmg({}));
  check('P1 a Coup de Grace death writes exactly ONE `dead` status ActiveEffect through the engine', e.log.effects.length === 1 && e.log.effects[0].name === 'ActiveEffect' && e.log.effects[0].data.length === 1 && JSON.stringify(e.log.effects[0].data[0].statuses) === '["dead"]', JSON.stringify(e.log.effects));
  check('P1b the result reports the persisted death; no competing flag or system field was written', out.resolution.deathPersisted === true && e.log.updates.every((u) => !Object.keys(u).some((k) => /dead|isDead|deadState/i.test(k))), JSON.stringify(e.log.updates));
  e = engineSpy(); a = mk({ ct: 5 }); a.statuses.add('dead');
  await applyDamageImpl(e, a, dmg({}));
  check('P2 an already-dead creature gets no second dead effect (idempotent)', e.log.effects.length === 0);
  e = engineSpy(); a = mk({ hp: 3, dt: 20 });
  out = await applyDamageImpl(e, a, { amount: 3, type: 'normal', options: {} });
  check('P3 an unconscious creature at 0 HP (no Coup de Grace) is NOT dead and gets no dead status', e.log.effects.length === 0 && out.resolution.dead === false);
  e = engineSpy(); a = mk({ hp: 3, dt: 1 });
  out = await applyDamageImpl(e, a, { amount: 3, type: 'normal', options: {} });
  check('P3b an ordinary threshold death is untouched by this amendment (no new write; owner decision pending, see register)', e.log.effects.length === 0);
  e = engineSpy({ rescue: true }); a = mk({ hp: 5, dt: 10, fp: 1 });
  out = await applyDamageImpl(e, a, { amount: 12, type: 'normal', options: { coupDeGrace: {} } });
  check('P4 a Force Point avoidance accepted before death is final: no dead status', e.log.effects.length === 0 && out.resolution.dead === false);
  e = engineSpy(); a = mk({ type: 'droid', hp: 3 });
  out = await applyDamageImpl(e, a, dmg({}));
  check('P5 a destroyed droid uses its existing droidState marker, not a second dead status', e.log.effects.length === 0 && e.log.updates.some((u) => u['system.droidState.destroyed'] === true));
  e = engineSpy({ createFails: true }); a = mk({ ct: 5 });
  out = await applyDamageImpl(e, a, dmg({}));
  check('P6 a failed status write is reported (deathPersisted false) and never silently claimed', out.resolution.deathPersisted === false && out.resolution.dead === true);
  e = engineSpy(); a = mk({ ct: 5 });
  out = await applyDamageImpl(e, a, { amount: 3, type: 'stun', options: { coupDeGrace: {} } });
  check('P7 stun never persists death', e.log.effects.length === 0);
});

console.log(failures ? `\n${failures} FAILURE(S)` : '\ncoup-de-grace-amend-32-engine: ok');
assert.equal(failures, 0);
