import assert from 'node:assert/strict';
import { DiceChallengeSession, CHALLENGE_STATES } from '../scripts/engine/roll/dice-challenge-session.js';
const mk = (o = {}) => new DiceChallengeSession({ id: 'ch1', userId: 'u1', actorId: 'a1', title: 'Gauntlet', ...o });
const roll = (total, formula = '1d20') => ({ total, formula, _evaluated: true });
// owner scenario: 3d6kh2 -> 9, 2d4+1 -> 6, 1d20+3 -> 17, running total 32
const s = mk();
assert.equal(s.state, CHALLENGE_STATES.ACTIVE); assert.equal(s.hasRequest('r1'), false); assert.equal(s.total, 0); assert.equal(s.roundCount, 0);
assert.equal(s.addRound({ roll: roll(9, '3d6kh2'), requestId: 'r1' }).round.cumulative, 9);
assert.equal(s.addRound({ roll: roll(6, '2d4+1'), requestId: 'r2' }).round.cumulative, 15);
assert.equal(s.addRound({ roll: roll(17, '1d20+3'), requestId: 'r3' }).round.cumulative, 32);
assert.equal(s.total, 32); assert.deepEqual(s.rounds.map((r) => r.formula), ['3d6kh2', '2d4+1', '1d20+3'], 'different formulas each round');
assert.deepEqual(s.rounds.map((r) => r.round), [1, 2, 3]);
// double submission does not append twice
const again = s.addRound({ roll: roll(9), requestId: 'r1' });
assert.equal(again.added, false); assert.equal(s.roundCount, 3); assert.equal(s.total, 32);
// the total is read from the evaluated roll; unevaluated or non-numeric rolls are rejected
assert.throws(() => s.addRound({ roll: { total: undefined }, requestId: 'x1' }), /not been evaluated/);
assert.throws(() => s.addRound({ roll: { total: 5, _evaluated: false }, requestId: 'x2' }), /not been evaluated/);
assert.throws(() => s.addRound({ roll: roll(3), requestId: undefined }), /request id/);
assert.equal(s.roundCount, 3, 'failed attempts add nothing');
// rounds are immutable records
assert.throws(() => { 'use strict'; s.rounds[0].total = 999; }, TypeError);
assert.equal(s.total, 32);
const copy = s.rounds; copy.pop(); assert.equal(s.roundCount, 3, 'the returned array is a copy');
// visibility is fixed for the session
assert.throws(() => s.addRound({ roll: roll(1), requestId: 'v1', visibility: 'blindroll' }), /visibility cannot change/);
assert.throws(() => mk({ visibility: 'bogus' }), /Unsupported visibility/);
// finish publishes the cumulative summary and closes the session
const summary = s.finish();
assert.equal(summary.total, 32); assert.equal(summary.state, 'finished'); assert.equal(summary.visibility, 'publicroll'); assert.equal(summary.rounds.length, 3);
assert.throws(() => s.addRound({ roll: roll(1), requestId: 'late' }), /finished/);
assert.equal(s.total, 32);
// cancel: a cancelled challenge cannot be finished or extended, completed rounds stay in the record
const c = mk({ id: 'ch2' }); c.addRound({ roll: roll(4), requestId: 'a' }); c.cancel();
assert.equal(c.state, 'cancelled'); assert.equal(c.total, 4); assert.throws(() => c.finish(), /cancelled/); assert.throws(() => c.addRound({ roll: roll(1), requestId: 'b' }), /cancelled/);
// round cap
const big = mk({ id: 'ch3' }); for (let i = 0; i < 100; i += 1) big.addRound({ roll: roll(1), requestId: `r${i}` });
assert.throws(() => big.addRound({ roll: roll(1), requestId: 'overflow' }), /at most 100/);
// restore recomputes cumulative totals from the round totals; a tampered snapshot cumulative is ignored
const snap = JSON.parse(JSON.stringify(s)); snap.rounds[2].cumulative = 9999; snap.total = 9999;
const back = DiceChallengeSession.restore(snap);
assert.equal(back.total, 32); assert.equal(back.rounds[2].cumulative, 32); assert.equal(back.state, 'finished');
// restore from chat messages: totals come from the message's evaluated Roll, not from a flag a client could edit
const flag = (round, f, extra = {}) => ({ id: 'ch9', userId: 'u1', actorId: null, title: 'T', visibility: 'selfroll', round, requestId: `q${round}`, formula: f, ...extra });
const msgs = [
  { id: 'm2', flags: { 'foundryvtt-swse': { diceChallenge: flag(2, '1d6', { total: 777 }) } }, rolls: [{ total: 4, formula: '1d6' }] },
  { id: 'm1', flags: { 'foundryvtt-swse': { diceChallenge: flag(1, '1d20') } }, rolls: [{ total: 11, formula: '1d20' }] },
  { id: 'other', flags: { 'foundryvtt-swse': { diceChallenge: { ...flag(1, '1d20'), id: 'zzz' } } }, rolls: [{ total: 99, formula: '1d20' }] },
  { id: 'plain', flags: {}, rolls: [{ total: 50, formula: '1d20' }] }
];
const r = DiceChallengeSession.restoreFromMessages(msgs, 'ch9');
assert.equal(r.total, 15, 'sums actual roll totals in round order'); assert.equal(r.roundCount, 2); assert.deepEqual(r.rounds.map((x) => x.messageId), ['m1', 'm2']); assert.equal(r.visibility, 'selfroll');
assert.equal(DiceChallengeSession.restoreFromMessages(msgs, 'missing'), null);
assert.equal(DiceChallengeSession.restoreFromMessages([...msgs, { id: 'm3', flags: { 'foundryvtt-swse': { diceChallengeSummary: { id: 'ch9' } } }, rolls: [] }], 'ch9').state, 'finished');
// recovery: the latest unfinished challenge of this user only
const open1 = DiceChallengeSession.recoverActive(msgs.filter((m) => m.id !== 'other'), 'u1');
assert.equal(DiceChallengeSession.recoverActive(msgs, 'u1').id, 'zzz', 'with two unfinished challenges the most recent one wins');
assert.equal(open1.id, 'ch9'); assert.equal(open1.total, 15); assert.equal(open1.state, 'active');
assert.equal(DiceChallengeSession.recoverActive(msgs, 'someone-else'), null, 'another user\'s challenge is never recovered');
assert.equal(DiceChallengeSession.recoverActive([...msgs.filter((m) => m.id !== 'other'), { id: 'm3', flags: { 'foundryvtt-swse': { diceChallengeSummary: { id: 'ch9' } } }, rolls: [] }], 'u1'), null, 'a finished challenge is not recovered');
assert.equal(DiceChallengeSession.recoverActive([], 'u1'), null);
// the session never touches game state
import fs from 'node:fs';
assert.doesNotMatch(fs.readFileSync('scripts/engine/roll/dice-challenge-session.js', 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ''), /actor\.update|setFlag|system\.credits|ChatMessage|Roll\(/);
console.log('dice-challenge-session OK');
