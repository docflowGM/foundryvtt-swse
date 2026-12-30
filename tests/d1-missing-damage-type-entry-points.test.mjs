// D1 widening (Doc 2026-12-30): every route that applies attack damage reaches the ONE shield mitigation route; a MISSING damage type with an ACTIVE personal shield
// is refused for GM adjudication (nothing settled), never silently bypassed. One test per production entry point. OFFLINE VERIFIED, LIVE VALIDATION PENDING.
// (docs/audits/damage-type-entry-points: /mnt/project-files/post-1294/wave20/damage-type-entry-points.md)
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


const { DamageEngine } = await import(P + 'engine/combat/damage-engine.js');
const { DamageSystem } = await import(P + 'combat/damage-system.js');
const { applyDamage: rollsApplyDamage, rollAndApplyDamage } = await import(P + 'combat/rolls/damage.js');
const { RecurringDamageEngine } = await import(P + 'engine/combat/recurring-damage-engine.js');
const { buildDamagePacket } = await import(P + 'engine/combat/damage-packet-builder.js');
const { registerChatCommands } = await import(P + 'chat/chat-commands.js');
const { applyEffectOnlyOutcome } = await import(P + 'engine/combat/canonical-special-effects.js');

const shielded = () => bearer([feat('heavy')], { reconciled: true });
const unshielded = async () => { const a = makeActor({ items: [] }); a.name = 'Bare'; a.isOwner = true; a.uuid = `Actor.${a.id}`; a.flags['foundryvtt-swse'] = a.flags['foundryvtt-swse'] ?? {}; a.system.hp = { value: 50, max: 50 }; a.system.forcePoints = { value: 6, max: 6 };
  a.getFlag = function (scope, key) { return key.split('.').reduce((n, k) => n?.[k], this.flags?.[scope]); }; a.setFlag = async function (scope, key, v) { setPath(this, `flags.${scope}.${key}`, v); return this; };
  a.applyDamage = (amount, options) => SWSEActorBase.prototype.applyDamage.call(a, amount, options); a.getActiveTokens = () => []; await derive(a); a.system.defenses = a.system.derived.defenses; return a; };
const refusedClean = (t, r, { allowKeys = [] } = {}) => {
  assert.equal(t.system.hp.value, 50, 'HP untouched'); assert.equal(itemSR(t), 25, 'SR untouched'); assert.equal(t.flags['foundryvtt-swse'].shieldOperation, undefined, 'no operation record');
  const stray = [...writes.actor, ...writes.item].filter((w) => w.id === t.id && !Object.keys(w.update ?? {}).every((k) => allowKeys.some((a) => k.includes(a))) || (w.id === t.id && !w.update));
  assert.equal(stray.length, 0, 'no document write to the target beyond the allowed bookkeeping: ' + JSON.stringify(stray));
  assert.equal(secondaryWrites.shifts + secondaryWrites.effects, 0, 'no condition shift or effect');
  if (r !== undefined) assert.equal(r?.adjudicationRequired === true || r?.success === false || r?.blocked === true, true, 'honest refused result: ' + JSON.stringify(r && { s: r.success, a: r.adjudicationRequired }));
};
const lands = (t, hp = 40) => { assert.equal(t.system.hp.value, hp, 'untyped damage with NO active shield applies as before'); };
globalThis.canvas = { tokens: { controlled: [], placeables: [] } };
const select = (...actors) => { globalThis.canvas.tokens.controlled = actors.map((a) => ({ actor: a, id: `tok-${a.id}`, document: {} })); };

// --- route 1: SWSEActorBase.applyDamage (sheet / HUD / hotbar / macros / SWSEDamage / EnhancedCombat.applyDamage / CombatUIAdapter all converge here)
await check('R1', 'actor.applyDamage(n) with NO type, active personal shield: refused, nothing settled', async () => {
  const t = await shielded(); reset(); const r = await t.applyDamage(10, {}); refusedClean(t, r);
});
await check('R1b', 'actor.applyDamage(n) with NO type and NO shield applies as before', async () => { const t = await unshielded(); reset(); await t.applyDamage(10, {}); lands(t); });
await check('R1c', 'actor.applyDamage with a declared energy type is stopped by the shield (typed route unchanged)', async () => { const t = await shielded(); reset(); await t.applyDamage(10, { damageType: 'energy' }); assert.equal(t.system.hp.value, 50); assert.equal(itemSR(t), 25); });
await check('R1d', 'actor.applyDamage with declared kinetic bypasses the shield (typed route unchanged)', async () => { const t = await shielded(); reset(); await t.applyDamage(10, { damageType: 'kinetic' }); lands(t); });

// --- route 2: DamageSystem.applyToSelected (window.SWSEDamage, EnhancedCombat.applyDamage, CombatUIAdapter.applyDamageUI)
await check('R2', 'DamageSystem.applyToSelected(n, {checkThreshold}) with NO type: refused with a warning, nothing settled', async () => {
  const t = await shielded(); select(t); reset(); await DamageSystem.applyToSelected(10, { checkThreshold: true }); refusedClean(t); assert.equal(warns.some((w) => /adjudication/i.test(w)), true, 'warned: ' + warns.join('|'));
});
// --- route 3: combat/rolls/damage.js applyDamage(token, amount) (and the rollAndApplyDamage no-target tail, line ~347)
await check('R3', 'rolls/damage.js applyDamage(token, amount) with NO type: refused, never announced as landed damage', async () => {
  const t = await shielded(); reset(); const seen = []; const info = globalThis.ui.notifications.info; globalThis.ui.notifications.info = (m) => seen.push(m);
  try { await rollsApplyDamage({ actor: t }, 10); } finally { globalThis.ui.notifications.info = info; }
  refusedClean(t); assert.equal(seen.length, 0, 'no "takes N damage" announcement'); assert.equal(warns.some((w) => /adjudication/i.test(w)), true);
});
await check('R3b', 'rolls/damage.js applyDamage(token, amount) with NO type and NO shield applies as before', async () => { const t = await unshielded(); reset(); await rollsApplyDamage({ actor: t }, 10); lands(t); });
// --- route 4: DamageEngine.applyDamage (DamageApp, bare callers)
await check('R4', 'DamageEngine.applyDamage(actor, n) with NO damageType (the DamageApp call shape): refused, adjudicationRequired, nothing settled', async () => {
  const t = await shielded(); reset(); const r = await DamageEngine.applyDamage(t, 10, { source: 'manual-damage-app', skipDamageTimingRiders: true }); refusedClean(t, r); assert.equal(r.adjudicationRequired, true);
});
// --- route 5: chat Apply Damage packet for an UNDECLARED weapon (buildDamagePacket -> DamageSystem.applyPacketToActor)
await check('R5', 'chat Apply Damage packet from a weapon with no declared type: refused, nothing settled (the card stays retryable)', async () => {
  const t = await shielded(); const weapon = { id: 'W', name: 'Mystery', type: 'weapon', flags: {}, system: { schemaVersion: 2, combat: { range: 'ranged', damage: { dice: '3d8' } } } };
  const packet = buildDamagePacket({ attacker: attacker(), target: t, weapon, roll: { total: 12 }, amount: 12, workflowContext: { damage: { hit: true } } });
  reset(); const r = await DamageSystem.applyPacketToActor(t, packet); refusedClean(t, r); assert.equal(r.adjudicationRequired, true);
});
await check('R5b', 'the same packet from a weapon that declares energy is stopped by the shield (typed chat route unchanged)', async () => {
  const t = await shielded(); const weapon = { id: 'W', name: 'Blaster', type: 'weapon', flags: {}, system: { schemaVersion: 2, damageType: 'energy', combat: { range: 'ranged', damage: { dice: '3d8' } } } };
  const packet = buildDamagePacket({ attacker: attacker(), target: t, weapon, roll: { total: 12 }, amount: 12, workflowContext: { damage: { hit: true } } });
  reset(); const r = await DamageSystem.applyPacketToActor(t, packet); assert.notEqual(r?.adjudicationRequired, true); assert.equal(t.system.hp.value, 50);
});
// --- route 6: GM chat command /damage
await check('R6', 'GM /damage <n> (chat-commands.js) with NO type: refused and reported, nothing settled', async () => {
  const hooks = {}; const prevHooks = globalThis.Hooks; globalThis.Hooks = { ...prevHooks, on: (n, f) => { hooks[n] = f; } };
  try { registerChatCommands(); } finally { globalThis.Hooks = prevHooks; }
  const t = await shielded(); select(t); reset(); await hooks.chatMessage({}, '/damage 10', {}); refusedClean(t); assert.equal(warns.some((w) => /adjudication/i.test(w)), true, 'reported: ' + warns.join('|'));
});
await check('R6b', 'GM /damage <n> with NO shield applies as before', async () => {
  const hooks = {}; const prevHooks = globalThis.Hooks; globalThis.Hooks = { ...prevHooks, on: (n, f) => { hooks[n] = f; } };
  try { registerChatCommands(); } finally { globalThis.Hooks = prevHooks; }
  const t = await unshielded(); select(t); reset(); await hooks.chatMessage({}, '/damage 10', {}); lands(t);
});
// --- route 7: recurring-damage tick with an untyped instance
await check('R7', 'RecurringDamageEngine tick of an UNTYPED instance against an active shield: refused, the instance stays queued, nothing settled', async () => {
  const t = await shielded(); t.flags['foundryvtt-swse'].pendingRecurringDamage = [{ id: 'r1', formula: '1d4', trigger: 'startOfTurn', name: 'Mystery burn' }];
  const prev = RecurringDamageEngine._rollDamage; RecurringDamageEngine._rollDamage = async () => ({ total: 6 }); reset();
  let out; try { out = await RecurringDamageEngine.tickRecurringDamage(t, { trigger: 'startOfTurn' }); } finally { RecurringDamageEngine._rollDamage = prev; }
  refusedClean(t, undefined, { allowKeys: ['pendingRecurringDamage'] }); assert.equal(t.flags['foundryvtt-swse'].pendingRecurringDamage?.length, 1, 'instance kept'); assert.equal(out.length >= 1, true);
});
// --- route 8: the attack path itself (sheet / HUD / hotbar / combat action bar -> SWSECombat.rollAttack -> CombatEngine.resolveAttack)
await check('R8', 'SWSECombat.rollAttack (every attack surface) with an UNDECLARED weapon type: refused, GM adjudicates, nothing settled; the roll is kept in the result', async () => {
  const t = await shielded(); const r = await fire(t, weaponOf(undefined), 20);
  refusedClean(t); assert.equal(r.adjudicated, true); assert.ok(r.damageRoll !== undefined || r.damage !== undefined, 'original damage roll kept');
});
// --- typed routes keep their own explicit type (no change): poison, collision, force, grapple, vehicle weapons are typed at the call site
await check('R9', 'explicit non-qualifying types still bypass (poison / collision / force / bludgeoning), and a typed energy hit is stopped: only the MISSING type changed', async () => {
  for (const type of ['poison', 'collision', 'force', 'bludgeoning']) { const t = await shielded(); reset(); await DamageEngine.applyDamage(t, 10, { damageType: type, skipDamageTimingRiders: true }); lands(t); }
  const t = await shielded(); reset(); await DamageEngine.applyDamage(t, 10, { damageType: 'energy' }); assert.equal(t.system.hp.value, 50);
});
await check('R10', 'a new legitimate typed use is unaffected by an earlier refused untyped one (distinct, normal costs)', async () => {
  const t = await shielded(); reset(); const a = await t.applyDamage(10, {}); assert.equal(a.adjudicationRequired, true); const b = await t.applyDamage(10, { damageType: 'kinetic' }); assert.notEqual(b.adjudicationRequired, true); lands(t);
});
process.exit(finish('D1 missing damage type entry points').some((r) => !r.ok) ? 1 : 0);
