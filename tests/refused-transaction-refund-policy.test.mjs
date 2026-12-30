// Owner transaction policy 2026-12-30 (DARK-HEALING-REFUSED-DAMAGE-001): refused (GM-adjudication) damage returns the provisionally spent Force Point,
// records the refund honestly, never refunds a legal miss, never rerolls on retry, never applies twice. OFFLINE VERIFIED, LIVE VALIDATION PENDING.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import { graftRealForcePointMethods, setPath } from './helpers/real-force-point-engine.mjs';

globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader();
// The Skill Engine is not under test: stand in for rollSkill (the Use the Force check of Dark Healing Field) with a controllable result.
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent("export async function resolve(s,c,n){ if (s.endsWith('/scripts/rolls/skills.js')) return { url: 'data:text/javascript,' + encodeURIComponent('export const rollSkill = (...a) => globalThis.__rollSkill(...a);'), shortCircuit: true }; return n(s,c); }"), import.meta.url);
globalThis.__rollSkill = async () => ({ total: globalThis.__utf ?? 20 });
installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
globalThis.ChatMessage = globalThis.ChatMessage ?? { getSpeaker: () => ({}), create: async () => ({}) };
globalThis.foundry.utils.randomID = (() => { let n = 0; return () => `rp-${++n}`; })();
globalThis.localStorage = globalThis.localStorage ?? { getItem: () => null, setItem() {}, removeItem() {} };
const warns = [];
globalThis.ui = { notifications: { warn: m => warns.push(String(m)), info() {}, error() {} } };

const writer = async (actor, update) => { for (const [path, value] of Object.entries(update)) setPath(actor, path, value); return actor; };
const { fake: ActorEngine } = await graftRealForcePointMethods(writer);
const { RollEngine } = await import('/systems/foundryvtt-swse/scripts/engine/roll-engine.js');
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
const { SithTalentActions } = await import('/systems/foundryvtt-swse/scripts/engine/talent/sith-talent-actions.js');

// Dark Healing Field and Channel Aggression have no certified Force Point contract today (pre-existing; adding one is a separate decision), so the
// real authority accepts their spend only with an explicit GM adjudication. To exercise the refund path itself the test supplies exactly that
// for those two refs (live user is a GM during the spend) and nothing else.
const realSpend = ActorEngine.spendForcePoints.bind(ActorEngine);
ActorEngine.spendForcePoints = async (actor, n, ctx = {}) => {
  if (!['sith:Dark Healing Field', 'sith:Channel Aggression'].includes(ctx.abilitySourceRef)) return realSpend(actor, n, ctx);
  const was = globalThis.game.user.isGM; globalThis.game.user.isGM = true;
  try { return await realSpend(actor, n, { ...ctx, gmAdjudication: { reason: 'offline test' } }); } finally { globalThis.game.user.isGM = was; }
};
const cards = [];
SWSEChat.postHTML = async (args) => { cards.push(args); return { id: 'm' }; };
SWSEChat.postRoll = async () => ({ id: 'r' });

// in-memory flag authority on the fake ActorEngine
const flagOf = (a, p) => p.split('.').reduce((n, k) => n?.[k], a.flags?.['foundryvtt-swse']);
ActorEngine.updateActorFlags = async (a, scope, key, value) => { setPath(a, `flags.${scope}.${key}`, value); return a; };
ActorEngine.unsetActorFlag = async (a, scope, key) => { const parts = key.split('.'); let n = a.flags?.[scope]; for (let i = 0; i < parts.length - 1; i++) n = n?.[parts[i]]; if (n) delete n[parts.at(-1)]; return a; };
ActorEngine.applyHealing = async (a, n) => { a.system.hp.value = Math.min(a.system.hp.max, a.system.hp.value + n); return { applied: n }; };

const talent = (name) => ({ id: `t-${name}`, type: 'talent', name, system: {} });
const mkActor = (id, items = [], { fp = 6 } = {}) => ({
  id, name: id, type: 'character', isOwner: true, items,
  system: { forcePoints: { value: fp, max: 6 }, conditionTrack: { current: 0 }, darkSideScore: { value: 0 }, level: { heroic: 1 }, hp: { value: 10, max: 30 }, defenses: { fortitude: { total: 15 } } },
  flags: { 'foundryvtt-swse': { bonusForcePoints: { value: 0, entries: [] } } },
  getFlag(scope, key) { return key.split('.').reduce((n, k) => n?.[k], this.flags?.[scope]); },
  setFlag(scope, key, v) { setPath(this, `flags.${scope}.${key}`, v); return Promise.resolve(this); },
  unsetFlag(scope, key) { return ActorEngine.unsetActorFlag(this, scope, key); },
  getRollData: () => ({})
});
const receipts = (a) => a.flags['foundryvtt-swse'].forcePointLedger?.receipts ?? [];
let target; let targetsSel = [];
globalThis.game.actors = { get: () => null };
globalThis.game.user = { id: 'u', isGM: false };
globalThis.game.combat = null;
globalThis.canvas = { tokens: { controlled: [], placeables: [] } };
globalThis.game.user.targets = { size: 0 };

// control the targets the talent sees
const sel = () => targetsSel;
const rolls = []; let rollQueue = [];
RollEngine.safeRoll = async (formula) => { rolls.push(formula); const t = rollQueue.length ? rollQueue.shift() : 10; return { total: t, dice: [{ results: [{ result: t }] }] }; };

const REFUSAL = { applied: 0, adjudicationRequired: true, adjudication: { required: true, reason: 'shield-class-unresolved' } };
let mode = 'refuse'; const applied = [];
ActorEngine.applyDamage = async (t, packet) => { if (mode === 'refuse') return REFUSAL; applied.push({ target: t.id, amount: packet.amount, source: packet.source }); return { applied: packet.amount, resolution: {} }; };

let passed = 0; const failures = [];
const test = async (name, fn) => { try { rolls.length = 0; cards.length = 0; warns.length = 0; applied.length = 0; mode = 'refuse'; rollQueue = []; await fn(); passed++; console.log('PASS', name); } catch (e) { failures.push(name); console.log('FAIL', name, '->', e.message); } };

target = mkActor('victim'); target.system.defenses.fortitude.total = 12;
// Stub the target selection used by the talent module (targeted tokens)
globalThis.game.user.targets = { get size() { return targetsSel.length; }, values: () => targetsSel.map(a => ({ actor: a })), [Symbol.iterator]: function* () { for (const a of targetsSel) yield { actor: a }; } };
globalThis.canvas.tokens.controlled = [];
const selectTargets = (...ts) => { targetsSel = ts; };

const cardFlags = (c) => c.flags?.['foundryvtt-swse'] ?? {};
const lastRefusalCard = () => cards.map(cardFlags).findLast(f => f.damageRefused);

await test('0 harness: target selection reaches the talent module (an Improved-less miss spends and keeps the Force Point)', async () => {
  const a = mkActor('s0', [talent('Dark Healing')]); selectTargets(target);
  rollQueue = [3]; // attack 3 < 12 => legal miss
  const r = await SithTalentActions.promptDarkHealing(a);
  assert.ok(r, 'a card was posted');
  assert.equal(a.system.forcePoints.value, 5, 'a legally resolved miss gets NO refund');
  assert.equal(receipts(a).at(-1).state, 'finalized');
  assert.equal(flagOf(a, 'refusedOperations'), undefined, 'no refused record');
});

await test('1 Dark Healing refused: Force Point returned, no healing, no damage, result and card say refunded, nothing recorded as complete', async () => {
  const a = mkActor('s1', [talent('Dark Healing')]); selectTargets(target);
  rollQueue = [20, 9]; // attack 20 hits; damage 9
  const r = await SithTalentActions.promptDarkHealing(a);
  assert.equal(r.refused, true); assert.equal(r.adjudicationRequired, true); assert.equal(r.forcePointRefunded, true);
  assert.equal(a.system.forcePoints.value, 6, 'Force Point restored');
  assert.equal(receipts(a).at(-1).state, 'rolled-back');
  assert.equal(a.system.hp.value, 10, 'no healing'); assert.equal(applied.length, 0, 'no damage applied');
  const f = lastRefusalCard(); assert.equal(f.forcePointRefunded, true); assert.ok(f.operationId, 'operation identity recorded');
  assert.ok(!cards.map(cardFlags).some(x => x.healed !== undefined), 'no completed-effect card');
});

await test('2 reroll exploit closed: retry while unreconciled reuses the original attack and damage (no new rolls), same operation id, FP still net-zero', async () => {
  const a = mkActor('s2', [talent('Dark Healing')]); selectTargets(target);
  rollQueue = [20, 9];
  const first = await SithTalentActions.promptDarkHealing(a);
  const rollsAfterFirst = rolls.length;
  rollQueue = [1, 1]; // a reroll would be a disaster; must not be consumed
  const second = await SithTalentActions.promptDarkHealing(a);
  assert.equal(rolls.length, rollsAfterFirst, 'no new roll on retry');
  assert.equal(second.operationId, first.operationId, 'identity retained');
  assert.equal(second.rolledDamage, 9); assert.equal(second.attackTotal, first.attackTotal);
  assert.equal(a.system.forcePoints.value, 6, 'no double refund / no leak');
  assert.equal(receipts(a).filter(r => r.state === 'rolled-back').length, 2);
});

await test('3 after GM reconciliation the retry lands ONCE with the ORIGINAL roll; record cleared; next use rolls fresh', async () => {
  const a = mkActor('s3', [talent('Dark Healing')]); selectTargets(target);
  rollQueue = [20, 9];
  await SithTalentActions.promptDarkHealing(a);
  mode = 'ok'; rollQueue = [1, 1];
  const r = await SithTalentActions.promptDarkHealing(a);
  assert.ok(r && !r.refused, 'completed');
  assert.deepEqual(applied.map(x => x.amount), [9], 'original damage, applied exactly once');
  assert.equal(a.system.forcePoints.value, 5, 'Force Point now genuinely spent');
  assert.equal(a.system.hp.value, 19, 'healed 9');
  assert.equal(flagOf(a, 'refusedOperations.darkHealing'), undefined, 'record cleared');
  rollQueue = [20, 4];
  await SithTalentActions.promptDarkHealing(a);
  assert.equal(applied.length, 2, 'a later, separate use is a fresh operation'); assert.equal(applied[1].amount, 4);
});

await test('4 a retry against a different target is blocked while an operation is held (no target-shopping reroll); GM clear unlocks it', async () => {
  const a = mkActor('s4', [talent('Dark Healing')]); selectTargets(target);
  rollQueue = [20, 9];
  await SithTalentActions.promptDarkHealing(a);
  const other = mkActor('other'); selectTargets(other);
  const before = a.system.forcePoints.value;
  assert.equal(await SithTalentActions.promptDarkHealing(a), null);
  assert.equal(a.system.forcePoints.value, before, 'nothing spent'); assert.ok(warns.some(w => /held for GM adjudication/.test(w)));
  assert.equal(await SithTalentActions.clearRefusedOperation(a, 'darkHealing'), false, 'non-GM cannot clear');
  globalThis.game.user.isGM = true;
  assert.equal(await SithTalentActions.clearRefusedOperation(a, 'darkHealing'), false, 'a clear needs a written reason');
  assert.equal(await SithTalentActions.clearRefusedOperation(a, 'darkHealing', { reason: 'abandoned target' }), true);
  globalThis.game.user.isGM = false;
  assert.equal(a.system.forcePoints.value, 5, 'terminal clear re-charges the provisionally refunded Force Point');
  rollQueue = [20, 5]; mode = 'ok';
  await SithTalentActions.promptDarkHealing(a);
  assert.deepEqual(applied.map(x => x.amount), [5], 'new operation, fresh roll');
  assert.equal(a.system.forcePoints.value, 4, 'the new use spends its own Force Point: no free reroll');
});

await test('5 Improved Dark Healing miss with landed half damage is a resolved action (no refund); refused half damage IS refunded', async () => {
  const a = mkActor('s5', [talent('Dark Healing'), talent('Improved Dark Healing')]); selectTargets(target);
  mode = 'ok'; rollQueue = [3, 8];
  await SithTalentActions.promptDarkHealing(a);
  assert.equal(a.system.forcePoints.value, 5, 'resolved, spent'); assert.deepEqual(applied.map(x => x.amount), [4]);
  const b = mkActor('s5b', [talent('Dark Healing'), talent('Improved Dark Healing')]); mode = 'refuse'; rollQueue = [3, 8];
  const r = await SithTalentActions.promptDarkHealing(b);
  assert.equal(r.refused, true); assert.equal(b.system.forcePoints.value, 6);
});

await test('6 Channel Aggression: refused -> refunded, identity kept, retry reuses damage, lands once', async () => {
  const a = mkActor('s6', [talent('Channel Aggression')]); selectTargets(target);
  a.items.push({ id: 'cls', type: 'class', name: 'Sith Apprentice', system: { level: 3 } });
  rollQueue = [14];
  const r = await SithTalentActions.promptChannelAggression(a);
  assert.equal(r.refused, true);
  assert.equal(r.forcePointRefunded, true); assert.equal(a.system.forcePoints.value, 6);
  const n = rolls.length; mode = 'ok'; rollQueue = [1];
  const r2 = await SithTalentActions.promptChannelAggression(a);
  assert.equal(rolls.length, n, 'no reroll'); assert.deepEqual(applied.map(x => x.amount), [14]); assert.ok(r2 && !r2.refused);
  assert.equal(a.system.forcePoints.value, 5);
});

await test('7 Dark Healing Field: every target refused -> refunded, no use recorded, retry reuses check and damage', async () => {
  const a = mkActor('s7', [talent('Dark Healing Field')]); const t2 = mkActor('t2'); t2.system.defenses.fortitude.total = 30; selectTargets(target, t2);
  globalThis.__utf = 5; rollQueue = [7, 9];
  const r = await SithTalentActions.promptDarkHealingField(a);
  assert.equal(r.refused, true);
  assert.equal(r.forcePointRefunded, true); assert.equal(a.system.forcePoints.value, 6); assert.equal(flagOf(a, 'encounterUses.darkHealingField'), undefined);
  const n = rolls.length; mode = 'ok'; rollQueue = [1, 1];
  await SithTalentActions.promptDarkHealingField(a);
  assert.equal(rolls.length, n, 'no reroll'); assert.equal(flagOf(a, 'encounterUses.darkHealingField').used, true);
  assert.equal(a.system.forcePoints.value, 5);
});

await test('8 Dark Healing Field partial: resolved target stays resolved (no refund), refused target kept with its roll; use recorded once', async () => {
  const a = mkActor('s8', [talent('Dark Healing Field')]); const t2 = mkActor('t2'); selectTargets(target, t2);
  let n = 0; ActorEngine.applyDamage = async (t, p) => { n++; if (t.id === 't2') return REFUSAL; applied.push({ target: t.id, amount: p.amount }); return { applied: p.amount, resolution: {} }; };
  globalThis.__utf = 30; rollQueue = [6, 8];
  try {
    const r = await SithTalentActions.promptDarkHealingField(a);
    assert.ok(r, 'card posted');
    const use = flagOf(a, 'encounterUses.darkHealingField');
    assert.equal(use.used, true); assert.equal(use.pendingTargets.length, 1); assert.equal(use.pendingTargets[0].targetId, 't2'); assert.equal(use.pendingTargets[0].fullDamage, 8);
    assert.equal(a.system.forcePoints.value, 5, 'no refund: a target resolved');
    assert.deepEqual(applied.map(x => x.target), ['victim'], 'resolved target applied once');
    const again = await SithTalentActions.promptDarkHealingField(a);
    assert.equal(applied.length, 1, 'no duplicate application'); assert.equal(a.system.forcePoints.value, 5);
  } finally { ActorEngine.applyDamage = async (t, packet) => (mode === 'refuse' ? REFUSAL : (applied.push({ target: t.id, amount: packet.amount }), { applied: packet.amount, resolution: {} })); }
});

// Affliction: the turn-start handler
const hooks = {}; globalThis.Hooks = { on: (n, f) => { hooks[n] = f; }, once() {}, callAll() {} };
delete globalThis.SWSE?.__sithTalentActionsRegistered;
SithTalentActions.registerHooks();
await test('9 Affliction refused: stays pending with ITS rolled 2d6 (identity kept); next trigger reuses it, lands once, then clears', async () => {
  const v = mkActor('afflicted'); v.flags['foundryvtt-swse'].pendingAfflictions = [{ id: 'aff-1', sourceActorId: 'x', sourceActorName: 'Sith', triggered: false }];
  globalThis.game.user = { id: 'gm', isGM: true, active: true }; globalThis.game.users = [globalThis.game.user];
  const combat = { round: 2, combatant: { actor: v } };
  rollQueue = [9]; await hooks.combatTurn(combat);
  const kept = flagOf(v, 'pendingAfflictions'); assert.equal(kept.length, 1); assert.equal(kept[0].id, 'aff-1'); assert.equal(kept[0].rolledDamage, 9);
  const n = rolls.length; rollQueue = [3]; await hooks.combatTurn(combat);
  assert.equal(rolls.length, n, 'no fresh 2d6 roll'); assert.equal(flagOf(v, 'pendingAfflictions')[0].rolledDamage, 9);
  mode = 'ok'; await hooks.combatTurn(combat);
  assert.deepEqual(applied.map(x => x.amount), [9], 'landed once with the original roll');
  assert.equal(flagOf(v, 'pendingAfflictions'), undefined, 'cleared after landing');
});

// test 9 replaced game.user (a GM, no targets); restore the player user with the target accessor
globalThis.game.user = { id: 'u', isGM: false, targets: { get size() { return targetsSel.length; }, values: () => targetsSel.map(a => ({ actor: a })), [Symbol.iterator]: function* () { for (const a of targetsSel) yield { actor: a }; } } };
await test('10 pending does not expire with the encounter: retry in a new encounter reuses the stored roll (no free reroll)', async () => {
  const a = mkActor('s10', [talent('Dark Healing')]); selectTargets(target);
  globalThis.game.combat = { started: true, id: 'enc-A', round: 1, combatant: { actor: a } };
  rollQueue = [20, 9];
  const first = await SithTalentActions.promptDarkHealing(a);
  globalThis.game.combat = { started: true, id: 'enc-B', round: 1, combatant: { actor: a } };
  const n = rolls.length; rollQueue = [1, 1]; mode = 'ok';
  const r = await SithTalentActions.promptDarkHealing(a);
  globalThis.game.combat = null;
  assert.equal(rolls.length, n, 'no fresh roll after the encounter changed');
  assert.deepEqual(applied.map(x => x.amount), [9]);
  assert.ok(r && !r.refused);
  assert.equal(flagOf(a, 'refusedOperations.darkHealing'), undefined);
  assert.ok(first.operationId);
});

await test('11 GM clear is terminal: recorded (id, reason), roll never reusable, Force Point re-charged; refund + clear + retry is NOT a free roll', async () => {
  const a = mkActor('s11', [talent('Dark Healing')]); selectTargets(target);
  rollQueue = [20, 9];
  const first = await SithTalentActions.promptDarkHealing(a);
  assert.equal(a.system.forcePoints.value, 6);
  globalThis.game.user.isGM = true;
  assert.equal(await SithTalentActions.clearRefusedOperation(a, 'darkHealing', { reason: 'GM voided' }), true);
  globalThis.game.user.isGM = false;
  const led = flagOf(a, 'clearedOperations');
  assert.equal(led.length, 1); assert.equal(led[0].id, first.operationId); assert.equal(led[0].reason, 'GM voided'); assert.equal(led[0].chargedForcePoint, true);
  assert.equal(flagOf(a, 'refusedOperations.darkHealing'), undefined, 'no held record left');
  assert.equal(a.system.forcePoints.value, 5, 'the voided roll cost its Force Point');
  rollQueue = [20, 4]; mode = 'ok';
  const n = rolls.length;
  await SithTalentActions.promptDarkHealing(a);
  assert.equal(rolls.length, n + 2, 'new operation rolls fresh');
  assert.deepEqual(applied.map(x => x.amount), [4], 'the cleared 9 is never reused');
  assert.equal(a.system.forcePoints.value, 4, 'second Force Point spent normally; total 2 FP for 2 rolls');
});

await test('12 GM clear that cannot re-charge the Force Point leaves the operation pending (no free reroll)', async () => {
  const a = mkActor('s12', [talent('Dark Healing')]); selectTargets(target);
  rollQueue = [20, 9];
  await SithTalentActions.promptDarkHealing(a);
  a.system.forcePoints.value = 0; // spent elsewhere meanwhile
  globalThis.game.user.isGM = true;
  assert.equal(await SithTalentActions.clearRefusedOperation(a, 'darkHealing', { reason: 'x' }), false);
  globalThis.game.user.isGM = false;
  assert.ok(flagOf(a, 'refusedOperations.darkHealing'), 'still held'); assert.equal(flagOf(a, 'clearedOperations'), undefined);
});

await test('13 resumed retry is recorded honestly: same operation id, resumedOperationId on the card, one application', async () => {
  const a = mkActor('s13', [talent('Dark Healing')]); selectTargets(target);
  rollQueue = [20, 9];
  const first = await SithTalentActions.promptDarkHealing(a);
  mode = 'ok';
  await SithTalentActions.promptDarkHealing(a);
  assert.ok(cards.map(cardFlags).some(f => f.resumedOperationId === first.operationId && f.reusedRoll === true), 'card records the resume');
  assert.equal(applied.length, 1);
});

await test('14 refused op leaves no HP, condition, or completed-effect receipt; Channel Aggression abandon: other target blocked until clear', async () => {
  const a = mkActor('s14', [talent('Channel Aggression')]); a.items.push({ id: 'cls', type: 'class', name: 'Sith Apprentice', system: { level: 3 } });
  selectTargets(target); rollQueue = [11];
  const hp = a.system.hp.value;
  await SithTalentActions.promptChannelAggression(a);
  assert.equal(a.system.hp.value, hp); assert.equal(a.system.conditionTrack.current, 0); assert.equal(target.system.hp.value, 10);
  assert.ok(!cards.map(cardFlags).some(f => f.forcePointSpent === true), 'no completed-effect card');
  selectTargets(mkActor('other2'));
  assert.equal(await SithTalentActions.promptChannelAggression(a), null);
  assert.ok(warns.some(w => /held for GM adjudication/.test(w)));
});

console.log(`${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
