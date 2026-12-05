# SWSE Dice Console — Contract, Dice Challenge and Acceptance

Companion to `command-system-architecture.md`. The Dice Console is the existing `CustomRollDialog` + `CustomRollEngine`, extended. There is no second roller: dice run through `RollEngine.safeRoll` (RollCore) and publish through `SWSEChat.postRoll` / `holo-roll.hbs`.

## 1. Custom Dice Roller contract

| Piece | Owner | Notes |
|---|---|---|
| UI intent collection, guided dice, preview, challenge panel | `scripts/apps/custom-roll/custom-roll-dialog.js`, `templates/apps/custom-roll/custom-roll-dialog.hbs` | Collects intent only; no `Roll`, no chat, no actor writes (static test). A `#busy` guard blocks double submission. |
| Formula construction, execution, challenge round recording, summary | `scripts/engine/roll/custom-roll-engine.js` | Unchanged public API plus an optional `challenge: { session, requestId }`. |
| Formula limits, whitelist, `!` alias, guided builder | `scripts/engine/roll/dice-formula.js` | Syntax is decided by native `Roll.validate`; never `eval`, never a result prediction. |
| Challenge session record | `scripts/engine/roll/dice-challenge-session.js` | Owns rounds, running total and state. Owns no dice math and no actor, credit or XP effect. |
| Launcher | `scripts/infrastructure/hooks/custom-roll-sidebar-control.js`, `assets/icons/swse-d20.svg`, `.swse-d20-icon` | Holographic hex d20 mask that follows `currentColor`; accessible label "Dice Console"; adds no motion. |

`CustomRollDialog` is the pre-roll dialogue for custom rolls: nothing is rolled until the user presses Roll or Roll & Add. Cancel/Close rolls nothing and posts nothing.

## 2. Advanced dice syntax

Accepted after the limits below, then validated by `Roll.validate`: `3d6kh2`, `4d6dl`, `2d20kh`, `2d20kl`, `3d4x`, `4d10r1`, `2d8+1d6+5`, pools such as `{4d6,2d8}kh`, success counting such as `4d6cs>=5`. The familiar `3d4!` is normalized to `3d4x` by a narrow rule: a `!` that directly follows a die term and is not part of `!=`. The effective formula is shown before rolling; the guided builder emits native syntax (quantity, d4/d6/d8/d10/d12/d20/d100, keep/drop highest/lowest with optional count, explode, reroll once, reroll repeatedly, success counting).

Limits: 200 characters, 100 dice per term, 200 dice in total, 1000 faces, characters restricted to dice syntax (no `@` data references, no script characters). Native parser acceptance of each example is a live-Foundry item (below): offline tests inject a stand-in for `Roll.validate`.

## 3. Dice Challenge session contract

* Off by default; with it off, rolling is unchanged (characterization test).
* First confirmed roll creates the session (id, initiating user, actor, title, fixed visibility). Every later confirmed roll appends once: a fresh `requestId` per submit, idempotent per request, so a double click or retry never rolls or appends twice.
* The running total is the sum of actual evaluated roll totals read from the Roll, never a number typed or supplied by the caller. Rounds are frozen records; the dialog and callers only get copies.
* A round is recorded before the chat card is posted. If the card fails to render the dice have still run exactly once, the round is kept and a retry with the same request does not roll again.
* Visibility is one fixed policy for the session (public, GM, blind, self). The visibility selector locks while a challenge is active, and the summary is posted with the same whisper/blind settings, so a hidden challenge never produces a public total.
* Finish posts a cumulative summary and closes the session; a finished or cancelled session accepts no rounds. Cancel Pending Roll clears the form without touching completed rounds. Start New Challenge discards only the local session object; earlier chat cards remain.
* Reconstruction: each round card carries `flags['foundryvtt-swse'].diceChallenge`; `DiceChallengeSession.restoreFromMessages` rebuilds the session from the messages' own evaluated rolls and ignores any total stored in a flag. A summary message marks it finished.
* Dice Challenge is a generic utility and not the SWSE Skill Challenge subsystem: it grants no XP, credits or effects.

## 4. Pre-roll and chat presentation contract

Every manually initiated roll shows its pre-roll dialogue first; cancel executes nothing, spends nothing, consumes no action economy, posts no card, adds no round; confirm executes once. Authorized secondary rolls (damage after a confirmed attack) and non-interactive internal rolls use an explicit internal contract. SWSE-owned rolls post through `SWSEChat.postRoll` (native Roll JSON retained, correct visibility). The flash/reveal animation stays owned by the existing chat presentation; no second animation owner is added.

## 5. Status

| Item | Implemented | Offline tested | Foundry tested |
|---|---|---|---|
| Formula validation, `!` alias, guided builder | yes | `dice-formula.test.mjs` | no |
| Dice Challenge session and engine integration | yes | `dice-challenge-session.test.mjs`, `custom-roll-engine-challenge.test.mjs` | no |
| Dialog: checkbox, guided dice, preview, challenge panel, locked visibility | yes | `dice-console-ui-contract.test.mjs` (static) | no |
| D20 launcher icon and "Dice Console" label | yes | static | no |
| Mechanical category launchers (skill, ability, attack, initiative, Force, defense, vehicle) | **not yet** | no | no |
| Roll flash / critical styling convergence audit | **not yet** | no | no |

Pending, honestly: the category launchers must each delegate to a verified canonical pre-roll workflow (the Force dialog `promptForcePowerRollOptions`, the attack, skill and initiative `showRollModifiersDialog` paths) and are not claimed until each path is verified; the Dice Console does not compute attack, skill, Force or vehicle modifiers. Chat flash behavior across roll types needs the roll-card audit.

## 6. Foundry acceptance scenarios (disposable world only)

1. Open the Dice Console from the chat sidebar header: the d20 icon renders, is keyboard reachable and has an accessible name.
2. Roll `3d6kh2`, `4d6dl`, `2d20kh`, `2d20kl`, `3d4x`, `3d4!`, `4d10r1`, `2d8+1d6+5`, `{4d6,2d8}kh`: each validates with the live `Roll.validate`, posts one SWSE holo card whose terms match the native Roll, and shows kept/dropped dice. Confirm `3d4!` yields `3d4x`.
3. Enter an invalid formula and a `@data` reference: nothing rolls and nothing posts.
4. Challenge: enable Dice Challenge, roll `3d6kh2`, then `2d4`+1, then `1d20`+3: the panel shows each round and the running total equals the sum of the three card totals; double-click Roll Adds one round.
5. Repeat the challenge as public, GM roll, blind GM roll and self roll with a second client: hidden rounds and the summary stay hidden from the other client; the visibility selector is locked.
6. Reload mid-challenge, then reopen the Dice Console: the unfinished challenge (history, running total, locked visibility) is rebuilt from the posted cards of this user, and a finished challenge is not resurrected.
7. Reduced-motion and no-motion settings: the dialog and launcher show no animation.
