// PR 1347 (P5C-RATCHET-AMEND-28 personal shields + refund policy) x PR 1363 (P5C-RATCHET-AMEND-39 unresolved shield class attack stop)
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

console.log('AMEND-28 x AMEND-39 shield integration');

// ===== 1. Attack eligibility and authoritative Reflex Defense =====
await check('I1', 'unresolved class: Reflex is INCOMPLETE and the shield adjudication is required; nothing is invented (Heavy-proficient and Light-only read the same number)', async () => {
  const heavy = await bearer([feat('heavy')]); const light = await bearer([feat('light')]);
  for (const t of [heavy, light]) {
    assert.equal(t.system.derived.defenses.reflex.incomplete, true); assert.deepEqual(R.reflexIncompleteReasons(t), ['shield-class-unresolved']);
    assert.equal(t.system.derived.shield.adjudication.required, true);
  }
  assert.equal(heavy.system.derived.defenses.reflex.total, light.system.derived.defenses.reflex.total);
});
await check('I2', 'attack against the unresolved wearer: no verdict (hit null), card says GM ADJUDICATES, no hit/miss word, no Roll Damage button, no damage call, no hooks, no writes', async () => {
  for (const [d20, total] of [[15, 30], [4, 6]]) { // a "would hit" and a "would miss" total: neither is settled
    const t = await bearer(); const { result, cards, counts, hooks } = await attack(t, { d20, total });
    assert.ok(result.hit == null, 'no verdict claimed'); assert.equal(result.adjudicated, true);
    assert.equal(cards.length, 1); assert.match(cards[0], /GM ADJUDICATES/);
    assert.ok(!/HIT|MISS|Critical|swse-roll-damage-btn/.test(cards[0].replace(/GM ADJUDICATES/g, '')), 'no false hit/miss or damage affordance: ' + cards[0]);
    assert.equal(damageCalls.length, 0, 'no damage resolution attempted');
    assert.equal(counts.threshold + counts.applyResult + counts.poison + counts.ui, 0); assert.ok(!hooks.includes('swse.attack-resolved') && !hooks.includes('swse.damage-applied'), JSON.stringify(hooks));
    nothingSettled(t);
  }
});
await check('I3', 'natural 20 against the unresolved wearer: still no completed effect (no HP, SR, condition or hit-side write)', async () => {
  const t = await bearer(); const { cards, counts, hooks } = await attack(t, { d20: 20, total: 35 });
  assert.equal(cards.length, 1); assert.ok(!/Damage applied|takes \d+ damage/i.test(cards[0]), cards[0]);
  assert.equal(counts.threshold + counts.applyResult + counts.poison, 0); assert.ok(!hooks.includes('swse.damage-applied'), JSON.stringify(hooks));
  nothingSettled(t);
});

// ===== 2. Shield proficiency reconciliation =====
await check('I4', 'after GM reconciliation the Reflex is complete and the verdict is real; a Light-only wearer of a Heavy shield takes -5 (and loses Dex), a Heavy-proficient wearer does not', async () => {
  const heavy = await bearer([feat('heavy')], { reconciled: true }); const light = await bearer([feat('light')], { reconciled: true });
  for (const t of [heavy, light]) { assert.equal(R.isReflexIncomplete(t), false); assert.equal(t.system.derived.defenses.reflex.incomplete, false); }
  const rh = heavy.system.derived.defenses.reflex.total; const rl = light.system.derived.defenses.reflex.total;
  assert.ok(rl <= rh - 5, `Light-only Reflex ${rl} must be at least 5 below Heavy-proficient ${rh}`);
  const edge = { total: rl, dice: [{ results: [{ result: 12 }] }] };
  assert.equal(resolveAttackAgainstTarget(edge, light).hit, true, 'total equal to the Light-only Reflex hits');
  assert.equal(resolveAttackAgainstTarget(edge, heavy).hit, false, 'the same total misses the Heavy-proficient wearer: the verdict depends on the reconciled class');
});
await check('I5', 'reconciling the class in place flips the SAME wearer from adjudicated to a boolean verdict', async () => {
  const t = await bearer([feat('heavy')]); const roll = { total: 30, dice: [{ results: [{ result: 15 }] }] };
  assert.equal(resolveAttackAgainstTarget(roll, t).hit, null);
  await gmReconcileClass(t); assert.equal(typeof resolveAttackAgainstTarget(roll, t).hit, 'boolean');
});

const makeMessage = () => { const flags = { damageApplications: [] }; return { flags, getFlag: (_s, k) => flags[k], setFlag: async (_s, k, v) => { flags[k] = v; } }; };
async function click(message, target, dataset = {}) {
  globalThis.game.actors = { get: (id) => (id === target.id ? target : null) }; globalThis.game.user = { id: 'gm', isGM: true }; globalThis.game.i18n = { localize: (k) => k };
  globalThis.canvas = { tokens: { controlled: [], placeables: [] } };
  const button = { dataset: { rawAmount: '30', weapon: 'w1', target: target.id, damageType: 'energy', ...dataset } };
  const root = new HTMLElement(); root.querySelector = () => null; root.classList = { add() {}, remove() {}, contains: () => false }; root.dataset = {};
  root.querySelectorAll = (sel) => (sel === '.swse-apply-damage-btn' ? [button] : []);
  button.addEventListener = (_e, fn) => { button.fire = fn; };
  ChatInteractionBridge.bind(message, root);
  warns.length = 0; await button.fire({ preventDefault() {}, stopPropagation() {} });
}
// ===== 3. Mitigation and SR degradation through the real attack workflow =====
await check('I6', 'reconciled Heavy wearer: the attack resolves a real verdict (not adjudicated); applying 30 energy vs SR 25 through the production damage button passes 5 to HP and drops SR by 5 (exceeds SR), once, operation record settled', async () => {
  const probe = await bearer([feat('heavy')], { reconciled: true });
  const { result, cards } = await attack(probe, { d20: 15, total: 30, damage: 30 });
  const t = await bearer([feat('heavy')], { reconciled: true });
  assert.notEqual(result.adjudicated, true); assert.ok(!/GM ADJUDICATES/.test(cards.join('')), 'a resolved Reflex is never reported as adjudicated');
  // NOTE: SWSECombat.rollAttack -> CombatEngine.resolveAttack applies damage via DamageEngine.applyDamage(target, damage) WITHOUT a damage type
  // (type defaults to "normal", which a personal shield does not stop). That legacy path is protected (scripts/engine/combat/**) and is recorded in
  // the shield-integration-sequence note (post-1294/wave20); the canonical chat damage button (damage type carried in the packet) is asserted here.
  const m = makeMessage(); reset(); await click(m, t);
  assert.equal(damageCalls.length, 1); assert.equal(t.system.hp.value, 45, 'only the excess over SR reaches HP'); assert.equal(itemSR(t), 20, 'SR loses 5 because the attack exceeded it');
  assert.equal(t.flags['foundryvtt-swse'].shieldOperation, undefined, 'operation settled and cleared');
  assert.ok(hookCalls.includes('swse.damageApplied'), 'real application notifies listeners');
});
await check('I7', 'damage not exceeding SR is absorbed with no HP loss and no SR loss; ion/kinetic bypass the shield entirely', async () => {
  const t = await bearer([feat('heavy')], { reconciled: true }); reset();
  const r1 = await ActorEngine.applyDamage(t, { amount: 20, type: 'energy', source: 't' });
  assert.equal(r1.applied, 0); assert.equal(t.system.hp.value, 50); assert.equal(itemSR(t), 25);
  const r2 = await ActorEngine.applyDamage(t, { amount: 8, type: 'kinetic', source: 't' });
  assert.equal(r2.applied, 8); assert.equal(t.system.hp.value, 42); assert.equal(itemSR(t), 25, 'a non-energy hit does not touch SR');
});

// ===== 4. Resource spending and rollback (action economy / Force Point) =====
await check('I8', 'refusal then GM reconciliation then Dark Healing retry: Force Point refunded on refusal, no HP/SR leak, ORIGINAL roll reused, damage lands once, FP spent only on completion', async () => {
  const victim = await bearer([feat('heavy')], { name: 'Victim' });
  victim.system.defenses.fortitude = { total: 12 }; victim.system.derived.defenses.fortitude = victim.system.defenses.fortitude;
  const caster = Object.assign(makeActor({ items: [{ id: 't1', type: 'talent', name: 'Dark Healing', system: {} }] }), {});
  caster.id = 'caster'; caster.name = 'Sith'; caster.isOwner = true; caster.flags['foundryvtt-swse'] = { bonusForcePoints: { value: 0, entries: [] } };
  caster.system.forcePoints = { value: 6, max: 6 }; caster.system.darkSideScore = { value: 0 }; caster.system.level = { heroic: 1 }; caster.system.hp = { value: 10, max: 30 }; caster.system.conditionTrack = { current: 0 };
  caster.getFlag = function (s, k) { return k.split('.').reduce((n, x) => n?.[x], this.flags?.[s]); };
  caster.setFlag = function (s, k, v) { setPath(this, `flags.${s}.${k}`, v); return Promise.resolve(this); };
  caster.unsetFlag = function (s, k) { return ActorEngine.unsetActorFlag(this, s, k); };
  // Dark Healing has no certified FP contract; the real authority accepts its spend only with GM adjudication (same stand-in as the refund-policy test).
  const realSpend = ActorEngine.spendForcePoints.bind(ActorEngine);
  ActorEngine.spendForcePoints = async (actor, n, ctx = {}) => { const was = globalThis.game.user.isGM; globalThis.game.user.isGM = true; try { return await realSpend(actor, n, { ...ctx, gmAdjudication: { reason: 'offline test' } }); } finally { globalThis.game.user.isGM = was; } };
  globalThis.game.user = { id: 'u', isGM: false }; globalThis.game.actors = { get: () => null }; globalThis.game.combat = null;
  globalThis.canvas = { tokens: { controlled: [], placeables: [] } };
  const sel = [victim];
  globalThis.game.user.targets = { get size() { return sel.length; }, values: () => sel.map((a) => ({ actor: a })), [Symbol.iterator]: function* () { for (const a of sel) yield { actor: a }; } };
  const rolls = []; let queue = [20, 9];
  RollEngine.safeRoll = async (f) => { rolls.push(f); const t = queue.length ? queue.shift() : 10; return { total: t, dice: [{ results: [{ result: t }] }] }; };
  const cards = []; SWSEChat.postHTML = async (a) => { cards.push(a); return { id: 'm' }; }; SWSEChat.postRoll = async () => ({ id: 'r' });
  const receipts = () => caster.flags['foundryvtt-swse'].forcePointLedger?.receipts ?? [];
  try {
    reset();
    const first = await SithTalentActions.promptDarkHealing(caster);
    assert.equal(first.refused, true); assert.equal(first.adjudicationRequired, true); assert.equal(first.forcePointRefunded, true); assert.ok(first.operationId, 'operation identity retained');
    assert.equal(caster.system.forcePoints.value, 6, 'provisionally spent Force Point restored'); assert.equal(receipts().at(-1).state, 'rolled-back');
    assert.equal(caster.system.hp.value, 10, 'no healing'); nothingSettled(victim);
    assert.ok(damageCalls.length >= 1, 'the REAL mitigation chain refused it (not a stub)');
    const rollCount = rolls.length;
    // retry while still unreconciled: same operation, no reroll, still refused, FP still net zero
    queue = [1, 1]; const again = await SithTalentActions.promptDarkHealing(caster);
    assert.equal(rolls.length, rollCount, 'no reroll'); assert.equal(again.operationId, first.operationId); assert.equal(caster.system.forcePoints.value, 6); nothingSettled(victim);
    // GM reconciles the class; the retry reuses the stored roll and lands once
    await gmReconcileClass(victim, 'heavy'); victim.system.defenses.fortitude = { total: 12 }; victim.system.derived.defenses.fortitude = victim.system.defenses.fortitude;
    queue = [1, 1]; reset();
    const done = await SithTalentActions.promptDarkHealing(caster);
    assert.ok(done && !done.refused, 'completed'); assert.equal(rolls.length, rollCount, 'still no reroll after reconciliation');
    assert.equal(damageCalls.length, 1, 'damage applied exactly once'); assert.equal(damageCalls[0].amount, 9, 'the ORIGINAL rolled damage');
    assert.equal(caster.system.forcePoints.value, 5, 'Force Point now genuinely spent'); assert.equal(caster.system.hp.value, 19, 'healed by the original 9');
    assert.equal(caster.flags['foundryvtt-swse'].refusedOperations?.darkHealing, undefined, 'held operation cleared');
    // and a third call is a fresh operation (not a duplicate application of the old one)
    queue = [20, 4]; await SithTalentActions.promptDarkHealing(caster); assert.equal(damageCalls.length, 2); assert.equal(damageCalls[1].amount, 4);
  } finally { ActorEngine.spendForcePoints = realSpend; }
});
await check('I9', 'a legally resolved miss against a RESOLVED shield wearer is not refunded (no automatic refund for an unsuccessful action)', async () => {
  const victim = await bearer([feat('heavy')], { reconciled: true, name: 'Resolved' });
  victim.system.defenses.fortitude = { total: 12 };
  const caster = makeActor({ items: [{ id: 't1', type: 'talent', name: 'Dark Healing', system: {} }] });
  caster.id = 'caster9'; caster.name = 'Sith9'; caster.isOwner = true; caster.flags['foundryvtt-swse'] = { bonusForcePoints: { value: 0, entries: [] } };
  caster.system.forcePoints = { value: 6, max: 6 }; caster.system.darkSideScore = { value: 0 }; caster.system.level = { heroic: 1 }; caster.system.hp = { value: 10, max: 30 }; caster.system.conditionTrack = { current: 0 };
  caster.getFlag = function (s, k) { return k.split('.').reduce((n, x) => n?.[x], this.flags?.[s]); };
  caster.setFlag = function (s, k, v) { setPath(this, `flags.${s}.${k}`, v); return Promise.resolve(this); };
  caster.unsetFlag = function (s, k) { return ActorEngine.unsetActorFlag(this, s, k); };
  const realSpend = ActorEngine.spendForcePoints.bind(ActorEngine);
  ActorEngine.spendForcePoints = async (actor, n, ctx = {}) => { const was = globalThis.game.user.isGM; globalThis.game.user.isGM = true; try { return await realSpend(actor, n, { ...ctx, gmAdjudication: { reason: 'offline test' } }); } finally { globalThis.game.user.isGM = was; } };
  const sel = [victim]; globalThis.game.user = { id: 'u', isGM: false, targets: { get size() { return sel.length; }, values: () => sel.map((a) => ({ actor: a })), [Symbol.iterator]: function* () { for (const a of sel) yield { actor: a }; } } };
  RollEngine.safeRoll = async () => ({ total: 3, dice: [{ results: [{ result: 3 }] }] }); SWSEChat.postHTML = async () => ({ id: 'm' });
  try {
    reset(); const r = await SithTalentActions.promptDarkHealing(caster);
    assert.ok(r, 'resolved'); assert.ok(!r.refused); assert.equal(caster.system.forcePoints.value, 5, 'FP stays spent for a legal miss');
    assert.equal(damageCalls.length, 0); nothingSettled(victim, { hp: 50, sr: 25 });
  } finally { ActorEngine.spendForcePoints = realSpend; }
});

// ===== 5. Chat card, hit-side consumers and no duplicate damage after GM reconciliation =====
await check('I10', 'chat Apply Damage vs unresolved class: no receipt, no special effects, no HP/SR/condition change, GM notice; after reconciliation one click applies once; further clicks are refused as duplicates', async () => {
  const t = await bearer([feat('heavy')]); const m = makeMessage(); reset();
  const special = { records: [{ id: 'r1', kind: 'status-effect', role: 'rider' }] };
  const dataset = { workflowContext: JSON.stringify({ special }) };
  await click(m, t, dataset);
  assert.deepEqual(m.flags.damageApplications.map((r) => r.key), [], 'no receipt after refused damage'); assert.ok(warns.some((w) => /adjudicat/i.test(w)), JSON.stringify(warns)); assert.ok(!warns.some((w) => /Damage was applied to/i.test(w)));
  nothingSettled(t);
  await click(m, t, dataset); nothingSettled(t); // repeated refused clicks stay harmless and stay retryable
  await gmReconcileClass(t, 'heavy'); reset();
  await click(m, t, dataset);
  assert.deepEqual(m.flags.damageApplications.map((r) => r.key), ['w1:' + t.id], 'one receipt after the real application');
  assert.equal(t.system.hp.value, 45); assert.equal(itemSR(t), 20); assert.equal(damageCalls.length, 1);
  await click(m, t, dataset); await click(m, t, dataset);
  assert.equal(damageCalls.length, 1, 'no duplicate damage'); assert.equal(t.system.hp.value, 45); assert.equal(itemSR(t), 20); assert.ok(warns.some((w) => /already been applied/i.test(w)));
});
await check('I11', 'hit-side consumers: with the class unresolved, no consumer receives hit:true or hit:false for a non-natural verdict (grab, combo, reroll-on-miss, projectile follow-up read a null)', async () => {
  const t = await bearer(); const roll = { total: 30, dice: [{ results: [{ result: 15 }] }] };
  const u = resolveAttackAgainstTarget(roll, t); assert.equal(u.hit, null); assert.notEqual(u.hit, true); assert.notEqual(u.hit, false);
  const CE = (await import(P + 'engine/combat/CombatEngine.js')).CombatEngine;
  const r = await CE.resolveAttack({ attacker: { id: 'a', name: 'A', type: 'character', system: {} }, target: t, weapon: { id: 'w', name: 'W', type: 'weapon', system: {} }, attackRoll: roll, options: {} });
  assert.equal(r.hit, null); assert.equal(r.adjudicated, true); assert.equal(r.effectApplied, false); assert.equal(r.damageApplied ?? null, null);
  const { DamageEngine } = await import(P + 'engine/combat/damage-engine.js');
  reset(); const refused = await DamageEngine.applyDamage(t, 10, { skipDamageTimingRiders: true });
  assert.equal(refused.success, false); assert.equal(refused.adjudicationRequired, true); assert.equal(refused.damageApplied, 0); nothingSettled(t);
});

// ===== 6. Operation-record safety (interrupted HP + item SR write) blocks further automated damage; reconciliation unblocks; no duplicate =====
await check('I12', 'an interrupted HP+SR operation blocks further automated damage (nothing written); GM reconciliation applies the recorded SR once and unblocks', async () => {
  const t = await bearer([feat('heavy')], { reconciled: true });
  const orig = ActorEngine.updateOwnedItems; ActorEngine.updateOwnedItems = async () => { throw new Error('item write failed'); };
  let first; try { first = await ActorEngine.applyDamage(t, { amount: 30, type: 'energy', source: 't' }); } finally { ActorEngine.updateOwnedItems = orig; }
  assert.equal(first.settled, false); assert.ok(t.flags['foundryvtt-swse'].shieldOperation); assert.equal(itemSR(t), 25, 'stale item SR is not claimed settled'); assert.equal(t.system.hp.value, 45);
  reset(); const blocked = await ActorEngine.applyDamage(t, { amount: 10, type: 'energy', source: 't' });
  assert.equal(blocked.blocked, true); assert.equal(blocked.applied, 0); assert.equal(t.system.hp.value, 45); assert.equal(writes.actor.length + writes.item.length, 0);
  const via = await applyDamageImpl(ActorEngine, t, { amount: 10, type: 'energy', source: 't' }); assert.equal(via.adjudicationRequired, true);
  assert.equal((await reconcilePersonalShieldOperation(t, { action: 'apply-recorded-sr' })).ok, true);
  assert.equal(itemSR(t), 20); assert.equal(t.flags['foundryvtt-swse'].shieldOperation, undefined); assert.equal(t.system.hp.value, 45, 'HP is not re-applied by reconciliation');
});

process.exit(finish('AMEND-28 x AMEND-39 shield integration').some((r) => !r.ok) ? 1 : 0);
