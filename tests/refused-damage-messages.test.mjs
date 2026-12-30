// AMEND-28 owner correction 2026-12-30 (message leaks): no message tells the table refused / adjudication-required damage landed.
// OFFLINE VERIFIED, LIVE VALIDATION PENDING.
await import('./helpers/foundry-shim/preload.mjs');
import fs from 'node:fs';
globalThis.HTMLElement = globalThis.HTMLElement ?? class {};
globalThis.localStorage = globalThis.localStorage ?? { getItem: () => null, setItem() {}, removeItem() {} };
const warns = []; const infos = [];
globalThis.ui = { notifications: { warn: m => warns.push(String(m)), info: m => infos.push(String(m)), error: () => {} } };
const results = [];
const run = async (name, fn) => { try { await fn(); results.push([name, true]); } catch (e) { results.push([name, false, e.message]); } };
const ok = (c, m) => { if (!c) throw new Error(m); };
const reset = () => { warns.length = 0; infos.length = 0; };
const REFUSED = { success: false, applied: 0, adjudicationRequired: true, adjudication: { required: true, reason: 'shield-class-unresolved' } };
const refusedText = /damage refused, GM adjudication required/i;

const { isDamageRefused } = await import('/systems/foundryvtt-swse/scripts/utils/damage-refusal.js');
const { DamageSystem } = await import('/systems/foundryvtt-swse/scripts/combat/damage-system.js');
const rolls = await import('/systems/foundryvtt-swse/scripts/combat/rolls/damage.js');
const { DamageTimingRiderAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/combat/damage-timing-rider-adapter.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { DamageEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/damage-engine.js');
const src = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

await run('0 helper reads refusal, nested adapter result, and not a normal result', () => {
  ok(isDamageRefused(REFUSED) && isDamageRefused({ result: REFUSED }) && isDamageRefused({ blocked: true }), 'refused');
  ok(!isDamageRefused({ success: true, applied: 3 }) && !isDamageRefused(null), 'normal');
});

await run('1 damage.js applyDamage: refused result posts the refusal, never "takes N damage!"', async () => {
  reset();
  const actor = { name: 'T', applyDamage: async () => REFUSED };
  await rolls.applyDamage({ actor }, 10);
  ok(!infos.some(m => /takes/.test(m)), 'no takes notice: ' + infos);
  ok(warns.some(m => refusedText.test(m)), 'refusal warning: ' + warns);
  reset();
  await rolls.applyDamage({ actor: { name: 'T', applyDamage: async () => ({ success: true, applied: 7 }) } }, 10);
  ok(infos.some(m => /takes 7 damage/.test(m)), 'control reports applied amount');
});

await run('2 DamageSystem.applyToSelected: refused result warns', async () => {
  reset();
  globalThis.canvas = { tokens: { controlled: [{ actor: { name: 'T', applyDamage: async () => REFUSED } }] } };
  await DamageSystem.applyToSelected(5);
  ok(warns.some(m => refusedText.test(m)), 'warn: ' + warns);
});

await run('3 damage-system apply dialog callback reads the refusal (source)', () => {
  const s = src('scripts/combat/damage-system.js');
  const i = s.indexOf('await target.applyDamage(amount, { checkThreshold, ignoreTemp })');
  ok(i > 0 && /isDamageRefused\(result\)/.test(s.slice(i, i + 300)) && /resolve\(null\)/.test(s.slice(i, i + 400)), 'dialog branch');
});

await run('4 DamageTimingRiderAdapter.applyDamage: refused -> no riders applied, refused flag', async () => {
  const orig = ActorEngine.applyDamage; ActorEngine.applyDamage = async () => ({ applied: 0, adjudicationRequired: true });
  try {
    const r = await DamageTimingRiderAdapter.applyDamage({ name: 'T' }, { amount: 5, type: 'energy' }, {});
    ok(r.refused === true && r.success === false && r.adjudicationRequired === true, JSON.stringify(Object.keys(r)));
    ok(Array.isArray(r.appliedRiders) && r.appliedRiders.length === 0, 'riders empty');
  } finally { ActorEngine.applyDamage = orig; }
});

await run('5 DamageApp._applyDamage: refused -> refusal warning, not "Damage applied: N HP"', async () => {
  const { DamageApp } = await import('/systems/foundryvtt-swse/scripts/apps/damage-app.js');
  const o = DamageEngine.applyDamage; DamageEngine.applyDamage = async () => ({ success: false, adjudicationRequired: true, damageApplied: 0, newHP: 20, reason: 'Damage not applied: GM adjudication required' });
  reset();
  try { await DamageApp.prototype._applyDamage.call({ damageInput: 10, actor: { name: 'T' }, render() {} }); } finally { DamageEngine.applyDamage = o; }
  ok(warns.some(m => refusedText.test(m)) && !infos.some(m => /HP/.test(m)), `${warns} | ${infos}`);
});

await run('6 PoisonEngine._resolvePoisonDamage: refused damage is not reported applied', async () => {
  const { PoisonEngine } = await import('/systems/foundryvtt-swse/scripts/engine/poison/poison-engine.js');
  const o = DamageEngine.applyDamage; DamageEngine.applyDamage = async () => ({ success: false, adjudicationRequired: true, damageApplied: 0 });
  const R = globalThis.Roll; globalThis.Roll = class { constructor() { this.total = 6; } async evaluate() { return this; } };
  try {
    const d = await PoisonEngine._resolvePoisonDamage({ targetActor: { system: {}, flags: {} }, poison: { damage: { formula: '1d6' } }, hit: true, margin: 0, sourceActor: null });
    ok(d.applied === false && d.refused === true && d.amount === 0, JSON.stringify(d));
  } finally { DamageEngine.applyDamage = o; globalThis.Roll = R; }
});

await run('7 GM recovery damage: refused -> not success, no "took N HP damage"', async () => {
  const { GMCombatRecoveryService } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/gm-combat-recovery-service.js');
  const o = ActorEngine.applyDamage; ActorEngine.applyDamage = async () => ({ applied: 0, adjudicationRequired: true });
  const actor = { id: 'A1', name: 'A', type: 'character', system: {} };
  const og = globalThis.game; globalThis.game = { ...(og ?? {}), user: { isGM: true }, actors: { get: () => actor } };
  try {
    const r = await GMCombatRecoveryService.executeActorAction('A1', 'damage', { amount: 5 });
    ok(r?.success === false && r.refused === true && refusedText.test(r.error) && !/took/.test(JSON.stringify(r)), JSON.stringify(r));
  } finally { ActorEngine.applyDamage = o; globalThis.game = og; }
});

await run('8 structural: grapple/sith/vehicle/gm-recovery files read the engine result', () => {
  for (const p of ['scripts/engine/feats/grapple-feat-actions.js', 'scripts/engine/talent/sith-talent-actions.js', 'scripts/engine/vehicles/vehicle-ion-bomb-service.js', 'scripts/engine/vehicles/vehicle-mine-service.js', 'scripts/holonet/subsystems/gm-combat-recovery-service.js'])
    ok(/isDamageRefused/.test(src(p)), p);
  const g = src('scripts/engine/feats/grapple-feat-actions.js');
  ok(/refused\s*\n?\s*\? `<p>\$\{defender\.name\}: Slammer rolled/.test(g), 'Slammer refusal text');
  ok(/if \(!refused && damage\?\.resolution\?\.thresholdExceeded/.test(g), 'no persistent condition when refused');
  const s = src('scripts/engine/talent/sith-talent-actions.js');
  ok((s.match(/isDamageRefused\(dealt\)/g) || []).length >= 4, 'four sith damage sites');
});

let failed = 0;
for (const [n, pass, why] of results) { console.log(`${pass ? 'PASS' : 'FAIL'} ${n}${pass ? '' : '  -> ' + why}`); if (!pass) failed++; }
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
