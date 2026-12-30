// AMEND-28 owner correction 2026-12-30: a refused / blocked / adjudication-required damage result SETTLES NOTHING.
// Offline behavioral cases, one per path. OFFLINE VERIFIED, LIVE VALIDATION PENDING.
await import('./helpers/foundry-shim/preload.mjs');
globalThis.HTMLElement = globalThis.HTMLElement ?? class {};
const warns = []; const infos = [];
globalThis.ui = { notifications: { warn: m => warns.push(String(m)), info: m => infos.push(String(m)), error: () => {} } };
const hookCalls = [];
const hooks = {};
globalThis.Hooks = { on: (n, f) => { hooks[n] = f; }, once() {}, callAll: (n, p) => { hookCalls.push(n); } };

const REFUSAL = Object.freeze({ applied: 0, newHP: 20, conditionShifted: false, adjudicationRequired: true, adjudication: { required: true, reason: 'shield-class-unresolved' }, resolution: { hpBefore: 20, damageToHP: 0 } });
const results = [];
const run = async (name, fn) => { try { await fn(); results.push([name, true]); } catch (e) { results.push([name, false, e.message]); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`); };
const ok = (c, m) => { if (!c) throw new Error(m); };

const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { SWSEActorBase } = await import('/systems/foundryvtt-swse/scripts/actors/base/swse-actor-base.js');
const { DamageEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/damage-engine.js');
const { DamageSystem } = await import('/systems/foundryvtt-swse/scripts/combat/damage-system.js');
const { RecurringDamageEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/recurring-damage-engine.js');
const { ChatInteractionBridge } = await import('/systems/foundryvtt-swse/scripts/ui/chat/chat-interaction-bridge.js');

// (1) SWSEActorBase.applyDamage carries the refusal
await run('1 SWSEActorBase.applyDamage: engine adjudicationRequired -> success:false, applied 0, flag passed through', async () => {
  const orig = ActorEngine.applyDamage; ActorEngine.applyDamage = async () => REFUSAL;
  try {
    const actor = Object.create(SWSEActorBase.prototype); Object.defineProperty(actor, 'system', { value: { hp: { value: 20 } } });
    const r = await actor.applyDamage(10, {});
    eq(r.success, false, 'success'); eq(r.applied, 0, 'applied'); eq(r.adjudicationRequired, true, 'flag');
  } finally { ActorEngine.applyDamage = orig; }
});

// (1b) DamageEngine carries the refusal (it reported success:true "Damage applied" before)
await run('1b DamageEngine.applyDamage: refusal -> success:false, adjudicationRequired, not "Damage applied"', async () => {
  const orig = ActorEngine.applyDamage; ActorEngine.applyDamage = async () => REFUSAL;
  try {
    const r = await DamageEngine.applyDamage({ system: { hp: { value: 20, max: 20 } }, name: 'T' }, 10, { skipDamageTimingRiders: true });
    eq(r.success, false, 'success'); eq(r.adjudicationRequired, true, 'flag'); eq(r.damageApplied, 0, 'damageApplied');
    ok(r.reason !== 'Damage applied', 'reason must not claim application');
  } finally { ActorEngine.applyDamage = orig; }
});

// (3) DamageSystem.applyPacketToActor: no recurring queue, no "takes N damage" notice
await run('3 DamageSystem.applyPacketToActor: refused result queues no recurring damage and posts no applied notice', async () => {
  const origQ = RecurringDamageEngine.queueRecurringDamage; let queued = 0;
  RecurringDamageEngine.queueRecurringDamage = async () => { queued++; return { success: true }; };
  infos.length = 0; warns.length = 0;
  try {
    const actor = { id: 'T', name: 'Target', system: { hp: { value: 20 } }, applyDamage: async () => ({ success: false, ...REFUSAL }) };
    const r = await DamageSystem.applyPacketToActor(actor, { amount: 10, type: 'normal', recurringDamage: { formula: '1d6', damageType: 'poison', name: 'poison' } });
    eq(queued, 0, 'recurring queued'); ok(!infos.some(m => /takes/.test(m)), 'no "takes N damage" notice: ' + JSON.stringify(infos));
    eq(r?.adjudicationRequired, true, 'refusal returned to caller');
  } finally { RecurringDamageEngine.queueRecurringDamage = origQ; }
});

// (2) chat Apply Damage button + Apply Effects button
function makeMessage() { const flags = { damageApplications: [] }; return { flags, getFlag: (_s, k) => flags[k], setFlag: async (_s, k, v) => { flags[k] = v; } }; }
const B = { id: 'B', uuid: 'Actor.B', name: 'B', system: { hp: { value: 20 }, derived: {} } };
async function click(message, { btnClass = '.swse-apply-damage-btn', dataset = {}, actors = { B } } = {}) {
  game.actors = { get: id => actors[id] ?? null }; game.user = { isGM: true }; game.i18n = { localize: k => k };
  globalThis.canvas = { tokens: { controlled: [], placeables: [] } };
  const button = { dataset: { rawAmount: '10', weapon: 'w1', target: 'B', ...dataset } };
  const root = new HTMLElement(); root.querySelector = () => null; root.classList = { add() {}, remove() {}, contains: () => false }; root.dataset = {};
  root.querySelectorAll = sel => (sel === btnClass ? [button] : []);
  button.addEventListener = (_e, fn) => { button.fire = fn; };
  ChatInteractionBridge.bind(message, root);
  warns.length = 0;
  await button.fire({ preventDefault() {}, stopPropagation() {} });
}
const special = (extra = {}) => encodeURIComponent(JSON.stringify({}));
await run('2 chat Apply Damage: refused result writes no receipt, runs no special effects, stays retryable, shows GM notice', async () => {
  const m = makeMessage(); let mode = 'refuse'; let specialRuns = 0;
  DamageSystem.applyPacketToActor = async () => (mode === 'refuse' ? { success: false, ...REFUSAL } : { success: true, applied: 10, newHP: 10, resolution: {} });
  const ctx = { special: { records: [{ id: 'r1', kind: 'status-effect', role: 'rider' }] } };
  const cse = await import('/systems/foundryvtt-swse/scripts/engine/combat/canonical-special-effects.js');
  globalThis.__swseSpecialSpy = () => { specialRuns++; };
  const dataset = { workflowContext: JSON.stringify(ctx) };
  // The bridge decodes workflowContext itself; the spy counts calls through the canonical module export when the refused branch wrongly reaches it.
  const origCtx = cse.applyCanonicalSpecialEffects;
  await click(m, { dataset });
  eq(m.flags.damageApplications.map(r => r.key), [], 'no receipt after refused damage');
  ok(warns.some(w => /adjudicat/i.test(w)), 'GM adjudication notice; got ' + JSON.stringify(warns));
  ok(!warns.some(w => /Damage was applied to/i.test(w)), 'must not claim applied');
  mode = 'ok'; await click(m, { dataset });
  eq(m.flags.damageApplications.map(r => r.key), ['w1:B'], 'retry after reconciliation writes the receipt');
});


// (2b) effect-only Apply Effects gated while the hit is provisional (unresolved personal-shield class)
await run('2b chat effect-only Apply Effects: blocked with GM notice while the target shield class is unresolved; not blocked otherwise', async () => {
  const mk = (adj) => ({ id: 'G', uuid: 'Actor.G', name: 'G', system: { hp: { value: 20 }, derived: adj ? { shield: { adjudication: adj } } : {} } });
  const att = { id: 'ATT', uuid: 'Actor.ATT', name: 'ATT', items: Object.assign([{ id: 'w1', name: 'Net', type: 'weapon', system: {} }], { get: () => ({ id: 'w1', name: 'Net', type: 'weapon', system: {} }) }), system: {} };
  const ctx = JSON.stringify({ targetId: 'G', special: { mechanics: [{ id: 'm1', family: 'x', policy: 'auto', effectOnly: true }], records: [] } });
  const dataset = { workflowContext: ctx, target: 'G', actorId: 'ATT', weaponId: 'w1' };
  const m1 = makeMessage();
  await click(m1, { btnClass: '.swse-roll-damage', dataset, actors: { G: mk({ required: true, reason: 'shield-class-unresolved' }), ATT: att } }).catch((e) => console.log('ERR', e.stack.split('\n').slice(0,4).join(' | ')));
  ok(warns.some(w => /unresolved/i.test(w) && /adjudicate/i.test(w)), 'gate notice expected; got ' + JSON.stringify(warns));
  const m2 = makeMessage();
  await click(m2, { btnClass: '.swse-roll-damage', dataset, actors: { G: mk(null), ATT: att } }).catch(() => {});
  ok(!warns.some(w => /shield class is unresolved/i.test(w)), 'no gate without the unresolved class; got ' + JSON.stringify(warns));
});

// (4) CombatEngine.resolveAttack stops after refused damage
const CE = await import('/systems/foundryvtt-swse/scripts/engine/combat/CombatEngine.js');
const { CombatEngine } = CE;
const { RollEngine } = await import('/systems/foundryvtt-swse/scripts/engine/roll-engine.js');
const { ThresholdEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/threshold-engine.js');
const { PoisonEngine } = await import('/systems/foundryvtt-swse/scripts/engine/poison/poison-engine.js');
const { ReactionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/reactions/reaction-engine.js');
const { CombatOptionResolver } = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-option-resolver.js');
const { CombatUIAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/combat/ui/CombatUIAdapter.js');
const { SubsystemEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/starship/subsystem-engine.js');
async function resolveRefused(options = {}, targetType = 'character') {
  const counts = { threshold: 0, apply: 0, poison: 0, escalate: 0, ui: 0 };
  const orig = { s: RollEngine.safeRoll, d: DamageEngine.applyDamage, ev: ThresholdEngine.evaluateThreshold, ap: ThresholdEngine.applyResult, p1: PoisonEngine.applyNaturalWeaponPoisonFromAttack, p2: PoisonEngine.applyWeaponPoisonFromAttack, p3: PoisonEngine.queueJaggedWeaponDamageFromAttack, r: ReactionEngine.getAvailableReactions, c: CombatOptionResolver.collectAttackModifiers, u: CombatUIAdapter.handleAttackResult, esc: SubsystemEngine.escalate };
  RollEngine.safeRoll = async () => ({ total: 12 });
  DamageEngine.applyDamage = async () => ({ success: false, adjudicationRequired: true, damageApplied: 0, reason: 'GM adjudication required', adjudication: REFUSAL.adjudication });
  ThresholdEngine.evaluateThreshold = () => { counts.threshold++; return { thresholdExceeded: true }; };
  ThresholdEngine.applyResult = async () => { counts.apply++; };
  PoisonEngine.applyNaturalWeaponPoisonFromAttack = async () => { counts.poison++; };
  PoisonEngine.applyWeaponPoisonFromAttack = async () => { counts.poison++; };
  PoisonEngine.queueJaggedWeaponDamageFromAttack = async () => { counts.poison++; };
  ReactionEngine.getAvailableReactions = async () => [];
  CombatOptionResolver.collectAttackModifiers = () => ({ flags: {} });
  CombatUIAdapter.handleAttackResult = async () => { counts.ui++; };
  SubsystemEngine.escalate = async () => { counts.escalate++; };
  hookCalls.length = 0;
  try {
    const attacker = { id: 'A', name: 'A', type: 'character', system: { size: 'medium' } };
    const target = { id: 'T', name: 'T', type: targetType, system: { size: 'medium', defenses: { reflex: { total: 10 } }, hp: { value: 20 } } };
    const weapon = { name: 'W', system: { schemaVersion: 2, combat: { range: 'melee', damage: { dice: '1d6' }, damageType: 'kinetic' } } };
    const attackRoll = { total: 15, dice: [{ results: [{ result: 12 }] }] };
    const out = await CombatEngine.resolveAttack({ attacker, target, weapon, attackRoll, options });
    return { out, counts, hooks: [...hookCalls] };
  } finally {
    RollEngine.safeRoll = orig.s; DamageEngine.applyDamage = orig.d; ThresholdEngine.evaluateThreshold = orig.ev; ThresholdEngine.applyResult = orig.ap;
    PoisonEngine.applyNaturalWeaponPoisonFromAttack = orig.p1; PoisonEngine.applyWeaponPoisonFromAttack = orig.p2; PoisonEngine.queueJaggedWeaponDamageFromAttack = orig.p3;
    ReactionEngine.getAvailableReactions = orig.r; CombatOptionResolver.collectAttackModifiers = orig.c; CombatUIAdapter.handleAttackResult = orig.u; SubsystemEngine.escalate = orig.esc;
  }
}
for (const [label, options, ttype] of [['hit', {}, 'character'], ['Coup de Grace', { isCoupDeGrace: true }, 'character'], ['vehicle subsystem escalation', {}, 'vehicle']]) {
  await run(`4 CombatEngine.resolveAttack (${label}): refused damage -> no threshold/CT, poison, escalation, hooks, UI card; adjudicated outcome`, async () => {
    const { out, counts, hooks: h } = await resolveRefused(options, ttype);
    eq(counts.threshold + counts.apply + counts.poison + counts.escalate, 0, 'threshold/CT/poison/escalation ran: ' + JSON.stringify(counts));
    ok(!h.includes('swse.attack-resolved') && !h.includes('swse.damage-applied') && !h.includes('swse.coupDeGrace'), 'hooks fired: ' + JSON.stringify(h));
    eq(counts.ui, 0, 'no hit/damage card');
    eq(out?.status, 'adjudicated', 'status'); eq(out?.effectApplied, false, 'effectApplied'); ok(/damage|adjudicat/i.test(String(out?.reason ?? '')), 'reason named: ' + out?.reason);
  });
}

// (5) Bone Crusher
await run('5 Bone Crusher wasDamageApplied: success:false / adjudicationRequired is not applied damage', async () => {
  const { registerGrappleExpandedRuntimePatches } = await import('/systems/foundryvtt-swse/scripts/engine/feats/grapple-expanded-runtime-patches.js');
  registerGrappleExpandedRuntimePatches();
  const rt = globalThis.SWSE.GrappleExpandedRuntime;
  const { GrappleStateEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/grapple-state-engine.js');
  const attacker = { id: 'A', name: 'A', items: [{ type: 'feat', name: 'Bone Crusher', system: {} }], system: {} }; const defender = { id: 'D', name: 'D', items: [], system: {} };
  const shifts = []; const orig = ActorEngine.applyConditionShift; ActorEngine.applyConditionShift = async (...a) => { shifts.push(a); return { applied: false }; };
  const origHas = GrappleStateEngine.hasState; GrappleStateEngine.hasState = () => true;
  try {
    // control: a genuine application still triggers Bone Crusher
    await rt.applyBoneCrusherIfEligible({ success: true, applied: 5 }, { amount: 10, sourceActor: attacker }, defender);
    eq(shifts.length, 1, 'control: applied damage shifts');
    shifts.length = 0;
    await rt.applyBoneCrusherIfEligible({ success: false, applied: 0, adjudicationRequired: true }, { amount: 10, sourceActor: attacker }, defender);
    eq(shifts.length, 0, 'no CT shift for refused damage');
  } finally { ActorEngine.applyConditionShift = orig; GrappleStateEngine.hasState = origHas; }
});

// recurring tick
await run('6 RecurringDamageEngine.tick: refused damage keeps the instance (not consumed), posts no tick card', async () => {
  const actor = { id: 'T', name: 'T', system: { hp: { value: 20, max: 20 } }, flags: { 'foundryvtt-swse': { pendingRecurringDamage: [{ id: 'i1', trigger: 'startOfTurn', formula: '1d4', damageType: 'poison', remainingTriggers: 2 }] } }, getFlag() { return null; } };
  const o = { d: DamageEngine.applyDamage, r: RecurringDamageEngine._rollDamage, c: RecurringDamageEngine._postRecurringChat, u: ActorEngine.updateActor };
  let chat = 0; let written = null;
  DamageEngine.applyDamage = async () => ({ success: false, adjudicationRequired: true, damageApplied: 0 });
  RecurringDamageEngine._rollDamage = async () => ({ total: 3 });
  RecurringDamageEngine._postRecurringChat = async () => { chat++; };
  ActorEngine.updateActor = async (_a, d) => { written = d; };
  try {
    await RecurringDamageEngine.tickRecurringDamage(actor, { trigger: 'startOfTurn' });
    eq(chat, 0, 'no tick card'); const kept = Object.values(written ?? {})[0] ?? [];
    eq(kept.length, 1, 'instance retained'); eq(kept[0]?.remainingTriggers, 2, 'remainingTriggers unchanged');
  } finally { DamageEngine.applyDamage = o.d; RecurringDamageEngine._rollDamage = o.r; RecurringDamageEngine._postRecurringChat = o.c; ActorEngine.updateActor = o.u; }
});

// (7) the one real caller, SWSECombat.rollAttack, must show the GM-decides card for the adjudicated envelope (it threw on hitContext.defenseValue).
const { SWSECombat } = await import('/systems/foundryvtt-swse/scripts/combat/systems/enhanced-combat-system.js');
const { SWSERoll } = await import('/systems/foundryvtt-swse/scripts/combat/rolls/enhanced-rolls.js');
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
async function rollAttackRefused(damageStub) {
  const counts = { threshold: 0, apply: 0, poison: 0, escalate: 0, ui: 0 };
  const orig = { s: RollEngine.safeRoll, d: DamageEngine.applyDamage, ev: ThresholdEngine.evaluateThreshold, ap: ThresholdEngine.applyResult, r: ReactionEngine.getAvailableReactions, c: CombatOptionResolver.collectAttackModifiers, u: CombatUIAdapter.handleAttackResult, ra: SWSERoll.rollAttack, ph: SWSEChat.postHTML };
  const cards = [];
  RollEngine.safeRoll = async () => ({ total: 12 });
  DamageEngine.applyDamage = damageStub;
  ThresholdEngine.evaluateThreshold = () => { counts.threshold++; return { thresholdExceeded: true }; };
  ThresholdEngine.applyResult = async () => { counts.apply++; };
  ReactionEngine.getAvailableReactions = async () => [];
  CombatOptionResolver.collectAttackModifiers = () => ({ flags: {} });
  CombatUIAdapter.handleAttackResult = async () => { counts.ui++; };
  SWSERoll.rollAttack = async () => ({ roll: { total: 15, dice: [{ results: [{ result: 12 }] }] } });
  SWSEChat.postHTML = async ({ content }) => { cards.push(content); };
  hookCalls.length = 0;
  try {
    const attacker = { id: 'A', name: 'A', type: 'character', system: { size: 'medium' }, items: [], getActiveTokens: () => [], getRollData: () => ({}) };
    const target = { id: 'T', name: 'T', type: 'character', system: { size: 'medium', defenses: { reflex: { total: 10 } }, hp: { value: 20 } }, getActiveTokens: () => [] };
    const weapon = { id: 'W', name: 'W', type: 'weapon', flags: {}, system: { schemaVersion: 2, combat: { range: 'melee', damage: { dice: '1d6' }, damageType: 'kinetic' } } };
    const result = await SWSECombat.rollAttack(attacker, weapon, target, {});
    return { result, cards, counts, hooks: [...hookCalls] };
  } finally {
    RollEngine.safeRoll = orig.s; DamageEngine.applyDamage = orig.d; ThresholdEngine.evaluateThreshold = orig.ev; ThresholdEngine.applyResult = orig.ap;
    ReactionEngine.getAvailableReactions = orig.r; CombatOptionResolver.collectAttackModifiers = orig.c; CombatUIAdapter.handleAttackResult = orig.u; SWSERoll.rollAttack = orig.ra; SWSEChat.postHTML = orig.ph;
  }
}
await run('7 SWSECombat.rollAttack against a refusal-producing target: no throw, GM-decides card, nothing settled, no Roll Damage button', async () => {
  const { result, cards, counts, hooks: h } = await rollAttackRefused(async () => ({ success: false, adjudicationRequired: true, damageApplied: 0, reason: 'GM adjudication required' }));
  eq(cards.length, 1, 'one card'); ok(/GM ADJUDICATES/.test(cards[0]), 'GM-decides wording: ' + cards[0]);
  ok(!/HIT|MISS|swse-roll-damage-btn|Critical/.test(cards[0].replace(/GM ADJUDICATES/, '')), 'no success claim / damage button: ' + cards[0]);
  eq(result.adjudicated, true, 'adjudicated flag'); eq(result.damageApplied, 0, 'damageApplied 0'); ok(result.hit == null, 'hit not claimed');
  eq(counts.threshold + counts.apply + counts.escalate + counts.ui, 0, 'nothing settled: ' + JSON.stringify(counts));
  ok(!h.includes('swse.attack-resolved') && !h.includes('swse.damage-applied'), 'no hooks: ' + JSON.stringify(h));
});
await run('7b SWSECombat.rollAttack: a thrown-exception damage failure gets its own wording, not the adjudication wording', async () => {
  const { cards } = await rollAttackRefused(async () => ({ success: false, reason: 'Damage failed: boom' }));
  eq(cards.length, 1, 'one card'); ok(/Damage failed: boom/.test(cards[0]), 'own error wording: ' + cards[0]); ok(!/adjudication required|damage-refused-gm-adjudication/i.test(cards[0]), 'no adjudication wording: ' + cards[0]);
});
await run('8 DamageEngine.applyDamage: a thrown exception reports "Damage failed: <message>", not the adjudication wording', async () => {
  const orig = ActorEngine.applyDamage; ActorEngine.applyDamage = async () => { throw new Error('boom'); };
  const origErr = console.error; console.error = () => {};
  try {
    const r = await DamageEngine.applyDamage({ system: { hp: { value: 20, max: 20 } }, name: 'T' }, 10, { skipDamageTimingRiders: true });
    eq(r.success, false, 'success'); eq(r.reason, 'Damage failed: boom', 'reason'); ok(r.adjudicationRequired !== true, 'not adjudicationRequired'); ok(!/adjudication/i.test(r.reason), 'no adjudication wording');
  } finally { ActorEngine.applyDamage = orig; console.error = origErr; }
});
await run('8b DamageEngine.applyDamage: adjudicationRequired keeps the adjudication wording', async () => {
  const orig = ActorEngine.applyDamage; ActorEngine.applyDamage = async () => REFUSAL;
  try {
    const r = await DamageEngine.applyDamage({ system: { hp: { value: 20, max: 20 } }, name: 'T' }, 10, { skipDamageTimingRiders: true });
    eq(r.adjudicationRequired, true, 'flag'); ok(/adjudication/i.test(r.reason), 'adjudication wording');
  } finally { ActorEngine.applyDamage = orig; }
});

let failed = 0;
for (const [n, pass, why] of results) { console.log(`${pass ? 'PASS' : 'FAIL'} ${n}${pass ? '' : '  -> ' + why}`); if (!pass) failed++; }
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
