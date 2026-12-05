import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
const ai = await import('../scripts/games/games/hintaro/hintaro-ai.js');
const rules = await import('../scripts/games/games/hintaro/hintaro-rules.js');
// HIN-RD-008 follow-up: the AI estimates a round with the dice rules that govern that round's actual result (its stamped version).
const T = rules.HINTARO_SYMBOLS.TUKAR, K = rules.HINTARO_SYMBOLS.KULRO;
const mkState = (rulesVersion) => ({ phase: 'rerolling', round: 1, ante: 10, pot: 40, hintaronSeatId: 'o', ...(rulesVersion ? { rulesVersion } : {}),
  players: { me: { seatId: 'me', dice: [[T, T], [T, K]], tableCredits: 100 }, o: { seatId: 'o', dice: [[K, K], [K, T]], tableCredits: 100 } } });
const legacy = ai.buildHintaroObservation({}, mkState(undefined), 'me');
const current = ai.buildHintaroObservation({}, mkState(rules.HINTARO_RULES_VERSION), 'me');
assert.equal(legacy.rulesVersion, 1, 'an unstamped saved round is version 1');
assert.equal(current.rulesVersion, rules.HINTARO_RULES_VERSION);
// Version-1 faces: four two-symbol outcomes; current faces: six printed faces including two blanks.
assert.equal(rules.getHintaroRegularDieFaces(1).length, 4); assert.equal(rules.getHintaroRegularDieFaces(1).every((f) => f.length === 2), true);
assert.equal(rules.getHintaroRegularDieFaces().filter((f) => f.length === 0).length, 2);
assert.ok(rules.getHintaroDieFaces(1).some((f) => f.hin && f.taro), 'version 1 special die has the combined face'); assert.ok(!rules.getHintaroDieFaces().some((f) => f.hin && f.taro));
// The same dice are judged differently under each version, and the AI's win estimate follows the stamp.
const a = ai.evaluateHintaroPosition(legacy), b = ai.evaluateHintaroPosition(current);
assert.notDeepEqual({ w: a.pWin, t: a.pTie, l: a.pLoss }, { w: b.pWin, t: b.pTie, l: b.pLoss }, 'estimates differ because the rules differ');
// Pinned to the version: the legacy estimate equals one computed with version-1 evaluation of the very same dice.
const manual = (() => { let win = 0, n = 0; for (const f of rules.getHintaroDieFaces(1)) { const mine = rules.evaluateHintaroRoll([T, T, T, K], f, 1).rank, theirs = rules.evaluateHintaroRoll([K, K, K, T], f, 1).rank; n += 1; if (mine > theirs) win += 1; } return win / n; })();
assert.ok(Math.abs(a.pWin - manual) < 1e-9, `legacy win estimate ${a.pWin} equals the version-1 enumeration ${manual}`);
assert.equal(rules.evaluateHintaroRoll([T, T, T, K], null, 1).rank > 0, true);
console.log('hintaro-ai-stamped-version OK');
