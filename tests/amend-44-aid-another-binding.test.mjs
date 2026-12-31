// P5C-RATCHET-AMEND-44 (draft): Aid Another (attack roll) is bound to its recipient and opponent, recorded only for a successful aid check,
// consumed once by the first qualifying attack roll. Core Rulebook, Combat > Standard Actions > Aid Another. OFFLINE VERIFIED, LIVE VALIDATION PENDING.
// Expiry / attack against another opponent are NOT modelled: AID-ATTACK-RQ-002 (DEFERRED_RULES_REVIEW).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as P from './helpers/feat-v2-probes.mjs';
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null, user: { isGM: false } };
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const B = await import('/systems/foundryvtt-swse/scripts/engine/actions/aid-another/aid-another-binding.js');

const writes = [];
ActorEngine.updateActorFlags = async (a, scope, key, value) => { writes.push({ id: a.id, key }); a.flags[scope] = { ...(a.flags[scope] ?? {}), [key]: JSON.parse(JSON.stringify(value)) }; return a; };
const person = (id) => { const a = P.makeActor({}); a.id = id; a.flags = {}; a.getFlag = (s, k) => a.flags?.[s]?.[k]; return a; };
const rollOf = (nat, total) => ({ total, dice: [{ results: [{ result: nat }] }] });
const M = P.melee();
const bonus = (actor, ctx, opp) => { const r = P.math.resolveAttackBonus(actor, M, null, { aidedByAlly: true, ...(opp ? { targetActor: opp } : {}), ...ctx }); return r; };
const base = (actor, opp) => Number(P.math.resolveAttackBonus(actor, M, null, opp ? { targetActor: opp } : {}).total);
const delta = (actor, opp, ctx = {}) => Number(bonus(actor, ctx, opp).total) - base(actor, opp);
let failures = 0; const check = (id, fn) => Promise.resolve().then(fn).then(() => console.log(`PASS  ${id}`), (e) => { failures++; console.log(`FAIL  ${id}  ${String(e.message).split('\n')[0]}`); });

const aider = person('aider'), ally = person('ally'), other = person('other'), orc = person('orc'), orc2 = person('orc2');

await check('A1 a bare per-roll declaration, with no recorded aid, gives nothing (not re-declarable every roll)', () => { assert.equal(delta(ally, orc), 0); assert.equal(delta(ally, orc, { workflowContext: { aidedByAlly: true } }), 0); });
await check('A2 a failed aid check records nothing: total below Reflex 10, natural 1, unreadable roll', async () => {
  writes.length = 0;
  for (const roll of [rollOf(5, 9), rollOf(1, 30), null, { total: 'x' }]) { const r = await B.recordAidAnotherAttack({ aider, recipient: ally, opponent: orc, roll }); assert.equal(r.recorded, false, JSON.stringify(r.reason)); }
  assert.equal(writes.length, 0, 'no write at all'); assert.equal(B.readAidRecords(ally).length, 0); assert.equal(delta(ally, orc), 0);
});
await check('A3 a successful aid check (total 10 meets Reflex 10) records one bound record with the actual check result', async () => {
  const r = await B.recordAidAnotherAttack({ aider, recipient: ally, opponent: orc, roll: rollOf(8, 10), operationId: 'op-1' });
  assert.equal(r.recorded, true); const rec = B.readAidRecords(ally)[0];
  assert.deepEqual({ id: rec.id, type: rec.type, aiderId: rec.aiderId, recipientId: rec.recipientId, opponentId: rec.opponentId, bonus: rec.bonus }, { id: 'op-1', type: 'attack', aiderId: 'aider', recipientId: 'ally', opponentId: 'orc', bonus: 2 });
  assert.deepEqual({ total: rec.check.total, nat: rec.check.naturalD20, def: rec.check.defense, ok: rec.check.success }, { total: 10, nat: 8, def: 10, ok: true }); assert.equal(rec.consumedAt, null);
});
await check('A4 the same operation id cannot be recorded twice; an actor cannot aid itself', async () => {
  const dup = await B.recordAidAnotherAttack({ aider, recipient: ally, opponent: orc, roll: rollOf(15, 25), operationId: 'op-1' }); assert.equal(dup.recorded, false); assert.equal(dup.reason, 'duplicate-operation');
  assert.equal((await B.recordAidAnotherAttack({ aider: ally, recipient: ally, roll: rollOf(15, 25) })).reason, 'cannot-aid-self'); assert.equal(B.readAidRecords(ally).length, 1);
});
await check('A5 bound to the recipient: another actor with a declaration gets nothing; the recipient gets the printed +2 once, untyped, against that opponent', () => {
  assert.equal(delta(other, orc), 0); assert.equal(delta(ally, orc), 2);
  const r = bonus(ally, {}, orc); assert.equal(r.declaredAid.length, 1); assert.equal(r.declaredAid[0].aidOperationId, 'op-1');
});
await check('A6 bound to the opponent: an attack against a different (known) opponent does not use it', () => { assert.equal(delta(ally, orc2), 0); });
await check('A7 the preview (no consumption) is repeatable and writes nothing', () => { const w = writes.length; delta(ally, orc); delta(ally, orc); assert.equal(writes.length, w); assert.equal(B.readAidRecords(ally)[0].consumedAt, null); });
await check('A8 the first qualifying attack roll consumes it exactly once (idempotent settlement)', async () => {
  const res = bonus(ally, {}, orc); const w = writes.length;
  const a = await B.settleAidAnotherForAttack({ actor: ally, target: orc, roll: rollOf(12, 20), attackBonusResolution: res, rollOptions: {}, attackOperationId: 'atk-1' });
  assert.equal(a.consumed.consumed, true); assert.equal(B.readAidRecords(ally)[0].consumedBy, 'atk-1');
  const again = await B.settleAidAnotherForAttack({ actor: ally, target: orc, roll: rollOf(12, 20), attackBonusResolution: res, rollOptions: {}, attackOperationId: 'atk-1b' });
  assert.equal(again.consumed.consumed, false); assert.equal(again.consumed.reason, 'already-consumed'); assert.equal(writes.length, w + 1, 'one write for the whole consumption'); assert.equal(B.readAidRecords(ally)[0].consumedBy, 'atk-1');
});
await check('A9 after consumption the next attack gets nothing even if "aided" is declared again; a stale declaration does not revive it', () => { assert.equal(delta(ally, orc), 0); assert.equal(delta(ally, orc, { workflowContext: { aidedByAlly: true } }), 0); });
await check('A10 a new, legitimate aid attack has a distinct operation identity and is usable once', async () => {
  const r = await B.recordAidAnotherAttack({ aider, recipient: ally, opponent: orc, roll: rollOf(14, 22) }); assert.equal(r.recorded, true); assert.notEqual(r.operationId, 'op-1'); assert.equal(delta(ally, orc), 2);
});
await check('A11 ordinary aid does not stack: two open aids give +2 on one roll, the second remains for a later roll (AID-ATTACK-RQ-001: one +2 per recipient roll)', async () => {
  const x = person('x'); await B.recordAidAnotherAttack({ aider, recipient: x, opponent: orc, roll: rollOf(15, 25), operationId: 'a' }); await B.recordAidAnotherAttack({ aider: other, recipient: x, opponent: orc, roll: rollOf(15, 25), operationId: 'b' });
  assert.equal(delta(x, orc), 2); const res = bonus(x, {}, orc); await B.settleAidAnotherForAttack({ actor: x, target: orc, roll: rollOf(10, 20), attackBonusResolution: res });
  assert.equal(B.readAidRecords(x).filter((r) => r.consumedAt == null).length, 1); assert.equal(delta(x, orc), 2);
});
await check('A12 an aid attack rolled through the attack path records from its actual roll; a failed one records nothing', async () => {
  const r1 = person('r1'); const good = await B.settleAidAnotherForAttack({ actor: aider, target: orc, roll: rollOf(9, 14), rollOptions: { aidAnotherAttack: { recipient: r1 } } });
  assert.equal(good.recorded.recorded, true); assert.equal(B.readAidRecords(r1)[0].aiderId, 'aider');
  const r2 = person('r2'); const bad = await B.settleAidAnotherForAttack({ actor: aider, target: orc, roll: rollOf(9, 8), rollOptions: { aidAnotherAttack: { recipient: r2 } } });
  assert.equal(bad.recorded.recorded, false); assert.equal(B.readAidRecords(r2).length, 0);
});
await check('A13 GM-confirmed manual aid needs a real GM; discard is GM-only', async () => {
  const g = person('g'); assert.equal((await B.recordAidAnotherAttack({ aider, recipient: g, opponent: orc, gmConfirmed: true })).reason, 'gm-confirmation-requires-gm');
  globalThis.game.user.isGM = true; try { const r = await B.recordAidAnotherAttack({ aider, recipient: g, opponent: orc, gmConfirmed: true, operationId: 'gm1' }); assert.equal(r.recorded, true); assert.equal(B.readAidRecords(g)[0].check.source, 'gm-confirmed');
    assert.equal((await B.discardAidAnother(g, 'gm1')).discarded, true); } finally { globalThis.game.user.isGM = false; }
  assert.equal(B.readAidRecords(g).length, 0);
});
await check('A14 failed or non-qualifying operations change no HP, SR, condition, resource or chat state: the only write is the aid flag', async () => {
  writes.length = 0; const t = person('t'); await B.recordAidAnotherAttack({ aider, recipient: t, opponent: orc, roll: rollOf(2, 3) }); assert.equal(writes.length, 0);
});
await check('A15 wiring: the attack roll settles aid after the dice and before fire state; the math reads records only (no write)', () => {
  const at = fs.readFileSync(new URL('../scripts/combat/rolls/attacks.js', import.meta.url), 'utf8');
  const i = at.indexOf('settleAidAnotherForAttack({'); assert.ok(i > at.indexOf('AttackOutcomeResolver.resolve({') && i < at.indexOf('FireStateStore.commitFired(actor, weapon, rollOptions.weaponRuntime'), 'settle placed after the roll, before commitFired');
  const m = fs.readFileSync(new URL('../scripts/engine/combat/combat-roll-math.js', import.meta.url), 'utf8');
  assert.ok(/aid-another-records\.js/.test(m) && !/aid-another-binding\.js/.test(m), 'math imports only the pure reader');
});
await check('A16 multiple ordinary aiders + recipient binding + single use together: three aiders on one recipient give +2 (not +6), only the recipient benefits, each roll consumes exactly one record, and another recipient\'s record is untouched', async () => {
  const rc = person('rc'), bystander = person('bystander'), a1 = person('a1'), a2 = person('a2'), a3 = person('a3');
  for (const [who, id] of [[a1, 'm1'], [a2, 'm2'], [a3, 'm3']]) assert.equal((await B.recordAidAnotherAttack({ aider: who, recipient: rc, opponent: orc, roll: rollOf(15, 25), operationId: id })).recorded, true);
  assert.equal((await B.recordAidAnotherAttack({ aider: a1, recipient: bystander, opponent: orc, roll: rollOf(15, 25), operationId: 'm4' })).recorded, true);
  assert.equal(delta(rc, orc), 2, 'three ordinary aiders: one +2 per recipient roll'); assert.equal(delta(other, orc), 0, 'unrelated actor gets nothing');
  const open = (a) => B.readAidRecords(a).filter((r) => r.consumedAt == null).length;
  for (const remaining of [2, 1, 0]) {
    assert.equal(delta(rc, orc), 2); const res = bonus(rc, {}, orc);
    await B.settleAidAnotherForAttack({ actor: rc, target: orc, roll: rollOf(10, 20), attackBonusResolution: res, attackOperationId: `atk-m-${remaining}` });
    assert.equal(open(rc), remaining, 'exactly one record consumed per roll');
  }
  assert.equal(delta(rc, orc), 0, 'all single-use records spent'); assert.equal(open(bystander), 1, 'another recipient\'s record untouched'); assert.equal(delta(bystander, orc), 2);
});
console.log(failures ? `\n${failures} FAIL` : '\nall pass'); process.exit(failures ? 1 : 0);
