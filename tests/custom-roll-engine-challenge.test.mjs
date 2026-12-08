import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.canvas = { tokens: { controlled: [] } };
globalThis.Roll = { validate: (f) => /d\d/.test(f) };
globalThis.ChatMessage = { getSpeaker: () => ({ alias: 'T' }), getWhisperRecipients: () => [{ id: 'gm1' }] };
globalThis.game = { ...(globalThis.game ?? {}), user: { id: 'u1', isGM: false }, settings: { get: () => 'publicroll' } };
const { CustomRollEngine } = await import('/systems/foundryvtt-swse/scripts/engine/roll/custom-roll-engine.js');
const { RollEngine } = await import('/systems/foundryvtt-swse/scripts/engine/roll-engine.js');
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
const { DiceChallengeSession } = await import('/systems/foundryvtt-swse/scripts/engine/roll/dice-challenge-session.js');

const rolled = []; const posted = []; const html = []; let nextTotals = []; let postFails = false;
RollEngine.safeRoll = async (formula) => { rolled.push(formula); return { formula, total: nextTotals.shift() ?? 10, toJSON: () => ({}) }; };
SWSEChat.postRoll = async (payload) => { if (postFails) throw new Error('render failed'); posted.push(payload); return { id: `m${posted.length}` }; };
SWSEChat.postHTML = async (payload) => { html.push(payload); return { id: 'sum' }; };
const reset = () => { rolled.length = 0; posted.length = 0; html.length = 0; nextTotals = []; postFails = false; };

// --- characterization: ordinary rolls are unchanged when no challenge is active
assert.equal(CustomRollEngine.buildFormula({ rollSource: 'die', die: 'd20', modifier: 0 }), '1d20');
assert.equal(CustomRollEngine.buildFormula({ rollSource: 'die', die: 'd6', modifier: 3 }), '(1d6) + 3');
assert.equal(CustomRollEngine.buildFormula({ rollSource: 'formula', customFormula: '2d6 + 3', modifier: -1 }), '(2d6 + 3) - 1');
assert.equal(CustomRollEngine.buildFormula({ rollSource: 'die', die: 'd99' }), '1d20', 'unknown die falls back as before');
assert.throws(() => CustomRollEngine.buildFormula({ rollSource: 'formula', customFormula: '  ' }), /Enter a custom formula/);
// --- advanced formulas now validated
assert.equal(CustomRollEngine.buildFormula({ rollSource: 'formula', customFormula: '3d4!' }), '3d4x', 'exclamation alias normalized');
assert.equal(CustomRollEngine.buildFormula({ rollSource: 'formula', customFormula: '4d6dl' }), '4d6dl');
assert.throws(() => CustomRollEngine.buildFormula({ rollSource: 'formula', customFormula: '1d20 + @abilities.str.mod' }), /not dice syntax/);
assert.throws(() => CustomRollEngine.buildFormula({ rollSource: 'formula', customFormula: '999d6' }), /at most/);
const plain = await CustomRollEngine.execute({ rollSource: 'die', die: 'd20', dc: 10, label: 'Plain', rollMode: 'publicroll' });
assert.equal(plain.challenge, null); assert.equal(rolled.length, 1); assert.equal(posted.length, 1);
assert.equal(posted[0].flags['foundryvtt-swse'].diceChallenge, undefined, 'no challenge flag when off');
assert.equal(plain.passed, true);
reset();

// --- Dice Challenge: first roll initializes, later rolls append, formulas may differ
const session = new DiceChallengeSession({ id: 'c1', userId: 'u1', title: 'Gauntlet', visibility: 'gmroll' });
nextTotals = [9, 6, 17];
const r1 = await CustomRollEngine.execute({ rollSource: 'formula', customFormula: '3d6kh2', label: 'Gauntlet', rollMode: 'publicroll', challenge: { session, requestId: 'q1' } });
assert.equal(r1.challenge.round, 1); assert.equal(r1.challenge.total, 9); assert.equal(r1.rollMode, 'gmroll', 'the session visibility overrides a changed roll mode');
assert.deepEqual(posted[0].whisper, ['gm1']);
assert.equal(posted[0].flags['foundryvtt-swse'].diceChallenge.round, 1); assert.equal(posted[0].context.challengeTotal, 9);
await CustomRollEngine.execute({ rollSource: 'formula', customFormula: '2d4', modifier: 1, challenge: { session, requestId: 'q2' } });
const r3 = await CustomRollEngine.execute({ rollSource: 'die', die: 'd20', modifier: 3, challenge: { session, requestId: 'q3' } });
assert.equal(r3.challenge.total, 32); assert.equal(session.total, 32); assert.equal(rolled.length, 3);
assert.deepEqual(session.rounds.map((r) => r.messageId), ['m1', 'm2', 'm3'], 'rounds are linked to their chat messages');
// double submission: no second dice execution, no second card
const dup = await CustomRollEngine.execute({ rollSource: 'die', die: 'd20', challenge: { session, requestId: 'q3' } });
assert.equal(dup.duplicate, true); assert.equal(rolled.length, 3); assert.equal(posted.length, 3); assert.equal(session.total, 32);
// failed chat render: the dice ran exactly once, the round stays counted and is flagged UNPUBLISHED (no card exists, so it cannot be
// recovered from chat after a reload); the failure is reported, never swallowed, and nothing is ever rerolled to repair it
nextTotals = [5]; postFails = true;
const lost = await CustomRollEngine.execute({ rollSource: 'die', die: 'd6', challenge: { session, requestId: 'q4' } });
assert.equal(lost.challenge.published, false); assert.match(lost.challenge.publishError, /render failed/);
assert.equal(rolled.length, 4); assert.equal(session.roundCount, 4); assert.equal(session.total, 37);
assert.deepEqual(session.unpublishedRounds, [4]); assert.equal(session.summary().unpublished[0], 4);
postFails = false;
assert.equal((await CustomRollEngine.execute({ rollSource: 'die', die: 'd6', challenge: { session, requestId: 'q4' } })).duplicate, true); assert.equal(rolled.length, 4);
assert.deepEqual(session.unpublishedRounds, [4], 'a duplicate submit neither rerolls nor silently marks the round published');
// a poster that returns no message id is also unpublished
const realPost = SWSEChat.postRoll; SWSEChat.postRoll = async () => null;
nextTotals = [2]; const noId = await CustomRollEngine.execute({ rollSource: 'die', die: 'd6', challenge: { session, requestId: 'q4b' } });
assert.equal(noId.challenge.published, false); assert.deepEqual(session.unpublishedRounds, [4, 5]);
SWSEChat.postRoll = realPost;
// invalid formula never rolls and never adds a round
await assert.rejects(CustomRollEngine.execute({ rollSource: 'formula', customFormula: 'bad ;', challenge: { session, requestId: 'q5' } }), /not dice syntax/);
assert.equal(rolled.length, 5); assert.equal(session.roundCount, 5);
// finish publishes a cumulative summary at the session visibility, and a finished session takes no more rounds
const summary = await CustomRollEngine.finishChallenge(session);
assert.equal(summary.total, 39); assert.equal(html.length, 1); assert.deepEqual(html[0].whisper, ['gm1']);
assert.match(html[0].content, /Challenge total: 39/); assert.match(html[0].content, /Rounds 4, 5 were rolled but their chat cards were not posted/); assert.equal(html[0].flags['foundryvtt-swse'].diceChallengeSummary.id, 'c1');
await assert.rejects(CustomRollEngine.execute({ rollSource: 'die', die: 'd6', challenge: { session, requestId: 'q6' } }), /finished/);
// self roll summary is private to the user, blind stays blind
const priv = new DiceChallengeSession({ id: 'c2', userId: 'u1', visibility: 'selfroll' }); priv.addRound({ roll: { total: 3 }, requestId: 'a' });
await CustomRollEngine.finishChallenge(priv); assert.deepEqual(html.at(-1).whisper, ['u1']);
const blind = new DiceChallengeSession({ id: 'c3', userId: 'u1', visibility: 'blindroll' }); blind.addRound({ roll: { total: 3 }, requestId: 'a' });
await CustomRollEngine.finishChallenge(blind); assert.equal(html.at(-1).blind, true);
// summary text is escaped
const esc = new DiceChallengeSession({ id: 'c4', userId: 'u1', title: '<img src=x onerror=1>' }); esc.addRound({ roll: { total: 1 }, requestId: 'a' });
await CustomRollEngine.finishChallenge(esc); assert.doesNotMatch(html.at(-1).content, /<img/);
console.log('custom-roll-engine-challenge OK');
