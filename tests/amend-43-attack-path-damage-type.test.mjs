// P5C-RATCHET-AMEND-43 (draft): CombatEngine.resolveAttack passes the weapon damage type to DamageEngine.applyDamage (the type the chat Apply Damage path already carries)
// Owner gate 2026-12-30: the complete attack-to-damage workflow against a personal shield must operate correctly with both integrated.
// Drives PRODUCTION code (DerivedCalculator, SWSECombat.rollAttack, CombatEngine, DamageEngine, applyDamageImpl, DamageSystem, ChatInteractionBridge,
// SithTalentActions, the real Force Point ledger) through the offline Foundry shim. Only the document write gateway, the dice and the chat post are faked.
// OFFLINE VERIFIED, LIVE VALIDATION PENDING. No FOUNDRY_TESTED claim.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { check, finish, makeActor, shieldItem, feat, derive } from './helpers/fc083-shield-harness.mjs';
import { graftRealForcePointMethods, setPath } from './helpers/real-force-point-engine.mjs';

// Skill Engine is not under test: stand in for rollSkill only (Dark Healing Field is not exercised here; Dark Healing does not roll a skill).
register('data:text/javascript,' + encodeURIComponent("export async function resolve(s,c,n){ if (s.endsWith('/scripts/rolls/skills.js')) return { url: 'data:text/javascript,' + encodeURIComponent('export const rollSkill = async () => ({ total: 20 });'), shortCircuit: true }; return n(s,c); }"));
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.HTMLElement = globalThis.HTMLElement ?? class {};
globalThis.localStorage = globalThis.localStorage ?? { getItem: () => null, setItem() {}, removeItem() {} };
const hookCalls = [];
globalThis.Hooks = { on() {}, once() {}, callAll: (n) => { hookCalls.push(n); }, call: () => true };
const warns = [];
globalThis.ui = { notifications: { warn: (m) => warns.push(String(m)), info() {}, error: (m) => warns.push(String(m)) } };
globalThis.ChatMessage = globalThis.ChatMessage ?? { getSpeaker: () => ({}), create: async () => ({}) };
globalThis.foundry.utils.randomID = (() => { let n = 0; return () => `si-${++n}`; })();

const P = '/systems/foundryvtt-swse/scripts/';
// ---- one in-memory write gateway on the (shim) ActorEngine, with the REAL Force Point ledger methods and the REAL applyDamageImpl ----
const writes = { actor: [], item: [] };
const unset = (o, path) => { const parts = path.split('.'); let n = o; for (let i = 0; i < parts.length - 1; i++) n = n?.[parts[i]]; if (n) delete n[parts.at(-1)]; };
const writer = async (actor, update) => {
  for (const [path, value] of Object.entries(update)) {
    if (path.includes('.-=')) { const [head, tail] = path.split('.-='); unset(actor, `${head}.${tail}`); continue; }
    setPath(actor, path, value);
  }
  writes.actor.push({ id: actor.id, update }); return actor;
};
const { fake: ActorEngine } = await graftRealForcePointMethods(writer);
ActorEngine.updateOwnedItems = async (a, ups) => { writes.item.push({ id: a.id, ups }); for (const u of ups) { const it = a.items.get(u._id); for (const [k, v] of Object.entries(u)) if (k !== '_id') setPath(it, k, v); } };
ActorEngine._maybeResolveForcePointRescue = async () => {}; ActorEngine._settleForcePointRescue = async () => {};
ActorEngine.updateActorFlags = async (a, scope, key, value) => { setPath(a, `flags.${scope}.${key}`, value); return a; };
ActorEngine.unsetActorFlag = async (a, scope, key) => { unset(a, `flags.${scope}.${key}`); return a; };
ActorEngine.applyHealing = async (a, n) => { a.system.hp.value = Math.min(a.system.hp.max, a.system.hp.value + n); return { applied: n }; };
const { applyDamageImpl } = await import(P + 'governance/actor-engine/damage-condition-orchestration.js');
const damageCalls = [];
ActorEngine.applyDamage = async (actor, packet) => { damageCalls.push({ actor: actor.id, amount: packet.amount, type: packet.type }); return applyDamageImpl(ActorEngine, actor, packet); };
const secondaryWrites = { shifts: 0, effects: 0 };
ActorEngine.applyConditionShift = async () => { secondaryWrites.shifts++; return { applied: false }; };
ActorEngine.createActiveEffects = async () => { secondaryWrites.effects++; return []; };

const { SWSEActorBase } = await import(P + 'actors/base/swse-actor-base.js');
const { SWSECombat } = await import(P + 'combat/systems/enhanced-combat-system.js');
const { SWSERoll } = await import(P + 'combat/rolls/enhanced-rolls.js');
const { SWSEChat } = await import(P + 'chat/swse-chat.js');
const { RollEngine } = await import(P + 'engine/roll-engine.js');
const { ThresholdEngine } = await import(P + 'engine/combat/threshold-engine.js');
const { PoisonEngine } = await import(P + 'engine/poison/poison-engine.js');
const { ReactionEngine } = await import(P + 'engine/combat/reactions/reaction-engine.js');
const { CombatOptionResolver } = await import(P + 'engine/combat/combat-option-resolver.js');
const { CombatUIAdapter } = await import(P + 'engine/combat/ui/CombatUIAdapter.js');
const { resolveAttackAgainstTarget } = await import(P + 'combat/utils/combat-utils.js');
const R = await import(P + 'engine/combat/combat-stat-rules.js');
const { ChatInteractionBridge } = await import(P + 'ui/chat/chat-interaction-bridge.js');
const { SithTalentActions } = await import(P + 'engine/talent/sith-talent-actions.js');
const { CombatEngine } = await import(P + 'engine/combat/CombatEngine.js');
const { reconcilePersonalShieldOperation } = await import(P + 'items/personal-shield-reconciliation.js');

// ---- fixtures ----
const unresolvedShield = (extra = {}) => shieldItem({ shieldRating: 25, currentSR: 25, activated: true, armorProficiencyRequired: 'light', ...extra }); // 25 is heavy-rated, stated light: class unresolved
const reconcile = (item, cls = 'heavy') => { item.flags = { 'foundryvtt-swse': { shieldClassDetermination: { class: cls, source: 'gm-override', shieldRating: 25 } } }; return item; };
const bearer = async (feats = [feat('heavy')], { reconciled = false, cls = 'heavy', name = 'Shield Bearer' } = {}) => {
  const item = unresolvedShield(); if (reconciled) reconcile(item, cls);
  const a = makeActor({ items: [item, ...feats] }); a.name = name; a.flags['foundryvtt-swse'] = a.flags['foundryvtt-swse'] ?? {};
  a.isOwner = true; a.uuid = `Actor.${a.id}`;
  a.system.forcePoints = { value: 6, max: 6 }; a.system.darkSideScore = { value: 0 }; a.system.hp = { value: 50, max: 50 };
  a.getFlag = function (scope, key) { return key.split('.').reduce((n, k) => n?.[k], this.flags?.[scope]); };
  a.setFlag = function (scope, key, v) { setPath(this, `flags.${scope}.${key}`, v); return Promise.resolve(this); };
  a.unsetFlag = function (scope, key) { return ActorEngine.unsetActorFlag(this, scope, key); };
  a.applyDamage = (amount, options) => SWSEActorBase.prototype.applyDamage.call(a, amount, options);
  a.getActiveTokens = () => [];
  await derive(a); a.system.defenses = a.system.derived.defenses; return a;
};
const rederive = async (a) => { a._stats.modifiedTime += 100; await derive(a); a.system.defenses = a.system.derived.defenses; return a; };
const gmReconcileClass = async (a, cls = 'heavy') => { reconcile(a.items.get('shield1'), cls); return rederive(a); };
const itemSR = (a) => a.items.get('shield1').system.currentSR;
const attacker = () => ({ id: 'ATT', name: 'Attacker', type: 'character', system: {}, items: [], getActiveTokens: () => [], getRollData: () => ({}) });
const energyWeapon = () => ({ id: 'W', name: 'Blaster', type: 'weapon', flags: {}, system: { schemaVersion: 2, combat: { range: 'ranged', damage: { dice: '3d8' }, damageType: 'energy' } } });
const reset = () => { writes.actor.length = 0; writes.item.length = 0; damageCalls.length = 0; hookCalls.length = 0; warns.length = 0; secondaryWrites.shifts = 0; secondaryWrites.effects = 0; };

// Drive SWSECombat.rollAttack (the production attack entry) with a controlled d20/total and damage roll against a REAL derived target.
async function attack(target, { d20 = 15, total = 30, damage = 30 } = {}) {
  const counts = { threshold: 0, applyResult: 0, poison: 0, ui: 0 };
  const cards = [];
  const o = { s: RollEngine.safeRoll, ev: ThresholdEngine.evaluateThreshold, ap: ThresholdEngine.applyResult, p1: PoisonEngine.applyNaturalWeaponPoisonFromAttack, p2: PoisonEngine.applyWeaponPoisonFromAttack, p3: PoisonEngine.queueJaggedWeaponDamageFromAttack, r: ReactionEngine.getAvailableReactions, c: CombatOptionResolver.collectAttackModifiers, u: CombatUIAdapter.handleAttackResult, ra: SWSERoll.rollAttack, ph: SWSEChat.postHTML };
  RollEngine.safeRoll = async () => ({ total: damage, dice: [{ results: [{ result: damage }] }] });
  ThresholdEngine.evaluateThreshold = () => { counts.threshold++; return { thresholdExceeded: false }; };
  ThresholdEngine.applyResult = async () => { counts.applyResult++; };
  PoisonEngine.applyNaturalWeaponPoisonFromAttack = async () => { counts.poison++; }; PoisonEngine.applyWeaponPoisonFromAttack = async () => { counts.poison++; }; PoisonEngine.queueJaggedWeaponDamageFromAttack = async () => { counts.poison++; };
  ReactionEngine.getAvailableReactions = async () => [];
  CombatOptionResolver.collectAttackModifiers = () => ({ flags: {} });
  CombatUIAdapter.handleAttackResult = async () => { counts.ui++; };
  SWSERoll.rollAttack = async () => ({ roll: { total, dice: [{ results: [{ result: d20 }] }] } });
  SWSEChat.postHTML = async ({ content }) => { cards.push(String(content)); };
  reset();
  try {
    const result = await SWSECombat.rollAttack(attacker(), energyWeapon(), target, {});
    return { result, cards, counts, hooks: [...hookCalls] };
  } finally {
    RollEngine.safeRoll = o.s; ThresholdEngine.evaluateThreshold = o.ev; ThresholdEngine.applyResult = o.ap; PoisonEngine.applyNaturalWeaponPoisonFromAttack = o.p1; PoisonEngine.applyWeaponPoisonFromAttack = o.p2; PoisonEngine.queueJaggedWeaponDamageFromAttack = o.p3;
    ReactionEngine.getAvailableReactions = o.r; CombatOptionResolver.collectAttackModifiers = o.c; CombatUIAdapter.handleAttackResult = o.u; SWSERoll.rollAttack = o.ra; SWSEChat.postHTML = o.ph;
  }
}
const nothingSettled = (a, { hp = 50, sr = 25 } = {}) => {
  assert.equal(a.system.hp.value, hp, 'HP untouched'); assert.equal(itemSR(a), sr, 'item SR untouched');
  const mine = [...writes.actor, ...writes.item].filter((w) => w.id === a.id); assert.equal(mine.length, 0, 'no document write to the target: ' + JSON.stringify(mine));
  assert.equal(a.flags['foundryvtt-swse'].shieldOperation, undefined, 'no operation record');
  assert.equal(secondaryWrites.shifts + secondaryWrites.effects, 0, 'no condition shift or effect');
};

console.log('AMEND-43 attack-path damage type');
const weaponOf = (type, where = 'combat') => {
  const w = { id: 'W', name: 'Test weapon', type: 'weapon', flags: {}, system: { schemaVersion: 2, combat: { range: 'ranged', damage: { dice: '3d8' } } } };
  if (type !== undefined) { if (where === 'combat') w.system.combat.damageType = type; else w.system.damageType = type; }
  return w;
};
async function fire(target, weapon, damage = 20, direct = false) {
  const o = { s: RollEngine.safeRoll, ev: ThresholdEngine.evaluateThreshold, ap: ThresholdEngine.applyResult, p1: PoisonEngine.applyNaturalWeaponPoisonFromAttack, p2: PoisonEngine.applyWeaponPoisonFromAttack, p3: PoisonEngine.queueJaggedWeaponDamageFromAttack, r: ReactionEngine.getAvailableReactions, c: CombatOptionResolver.collectAttackModifiers, u: CombatUIAdapter.handleAttackResult, ra: SWSERoll.rollAttack, ph: SWSEChat.postHTML };
  RollEngine.safeRoll = async () => ({ total: damage, dice: [{ results: [{ result: damage }] }] });
  ThresholdEngine.evaluateThreshold = () => ({ thresholdExceeded: false }); ThresholdEngine.applyResult = async () => {};
  PoisonEngine.applyNaturalWeaponPoisonFromAttack = async () => {}; PoisonEngine.applyWeaponPoisonFromAttack = async () => {}; PoisonEngine.queueJaggedWeaponDamageFromAttack = async () => {};
  ReactionEngine.getAvailableReactions = async () => []; CombatOptionResolver.collectAttackModifiers = () => ({ flags: {} });
  CombatUIAdapter.handleAttackResult = async () => {}; SWSEChat.postHTML = async () => {};
  SWSERoll.rollAttack = async () => ({ roll: { total: 30, dice: [{ results: [{ result: 15 }] }] } });
  reset();
  try { return direct ? await CombatEngine.resolveAttack({ attacker: attacker(), target, weapon, attackRoll: { total: 30, dice: [{ results: [{ result: 15 }] }] }, options: {} }) : await SWSECombat.rollAttack(attacker(), weapon, target, {}); }
  finally { RollEngine.safeRoll = o.s; ThresholdEngine.evaluateThreshold = o.ev; ThresholdEngine.applyResult = o.ap; PoisonEngine.applyNaturalWeaponPoisonFromAttack = o.p1; PoisonEngine.applyWeaponPoisonFromAttack = o.p2; PoisonEngine.queueJaggedWeaponDamageFromAttack = o.p3; ReactionEngine.getAvailableReactions = o.r; CombatOptionResolver.collectAttackModifiers = o.c; CombatUIAdapter.handleAttackResult = o.u; SWSERoll.rollAttack = o.ra; SWSEChat.postHTML = o.ph; }
}
const resolvedBearer = () => bearer([feat('heavy')], { reconciled: true });

await check('D1-1', 'energy weapon (system.combat.damageType) fired through SWSECombat.rollAttack: the resolved personal shield absorbs; damage carries type energy; SR degrades like the chat path', async () => {
  const t = await resolvedBearer(); const r = await fire(t, weaponOf('energy'), 30);
  assert.notEqual(r.adjudicated, true); assert.equal(damageCalls.length, 1); assert.equal(damageCalls[0].type, 'energy');
  assert.equal(t.system.hp.value, 45, 'only the 5 over SR reaches HP (same as chat path I6)'); assert.equal(itemSR(t), 20);
});
await check('D1-2', 'energy damage not exceeding SR is fully absorbed through the attack path', async () => {
  const t = await resolvedBearer(); await fire(t, weaponOf('energy'), 20);
  assert.equal(t.system.hp.value, 50); assert.equal(itemSR(t), 25, 'SR is not reduced by damage that does not exceed it');
});
await check('D1-3', 'the canonical weapon field system.damageType (template.json) also resolves through the same helper', async () => {
  const t = await resolvedBearer(); await fire(t, weaponOf('energy', 'system'), 20);
  assert.equal(damageCalls[0].type, 'energy'); assert.equal(t.system.hp.value, 50);
});
await check('D1-4', 'kinetic bypasses the shield through the attack path: full damage to HP, SR untouched', async () => {
  const t = await resolvedBearer(); await fire(t, weaponOf('kinetic'), 20);
  assert.equal(damageCalls[0].type, 'kinetic'); assert.equal(t.system.hp.value, 30); assert.equal(itemSR(t), 25);
});
for (const type of ['stun', 'ion']) {
  await check(`D1-5-${type}`, `${type}: the attack path produces exactly what the chat path (ActorEngine.applyDamage with that type) produces`, async () => {
    const viaAttack = await resolvedBearer(); await fire(viaAttack, weaponOf(type), 20); assert.equal(damageCalls[0].type, type, 'type reaches the damage authority');
    const viaChat = await resolvedBearer(); reset(); await ActorEngine.applyDamage(viaChat, { amount: 20, type, source: 't' });
    assert.equal(viaAttack.system.hp.value, viaChat.system.hp.value); assert.equal(itemSR(viaAttack), itemSR(viaChat));
  });
}
await check('D1-6', 'D1 (Doc 2026-12-30): a weapon with no damage type against an ACTIVE personal shield is refused for GM adjudication (nothing settled); the result still says the type was not resolved', async () => {
  const t = await resolvedBearer(); const r = await fire(t, weaponOf(undefined), 20, true);
  assert.equal(damageCalls[0].type, 'normal', 'the type that reaches the damage authority is the no-type key');
  assert.equal(t.system.hp.value, 50); assert.equal(itemSR(t), 25); assert.equal(t.flags['foundryvtt-swse'].shieldOperation, undefined);
  assert.equal(r.damageTypeResolved, false, 'result flags the unresolved type'); assert.equal(r.adjudicated ?? r.outcome === 'adjudicated', true);
});
await check('D1-7', 'a resolved type reports damageTypeResolved true', async () => {
  const t = await resolvedBearer(); const r = await fire(t, weaponOf('energy'), 20, true); assert.equal(r.damageTypeResolved, true);
});
await check('D1-8', 'unresolved shield class still stops the attack before any damage (AMEND-39 unchanged)', async () => {
  const t = await bearer([feat('heavy')]); const r = await fire(t, weaponOf('energy'), 30);
  assert.equal(r.adjudicated, true); assert.equal(damageCalls.length, 0); assert.equal(t.system.hp.value, 50); assert.equal(itemSR(t), 25);
});

process.exit(finish('AMEND-43 attack-path damage type').some((r) => !r.ok) ? 1 : 0);
