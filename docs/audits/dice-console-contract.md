# SWSE Dice Console — Contract, Dice Challenge and Acceptance

Companion to `command-system-architecture.md`. The Dice Console is the existing `CustomRollDialog` + `CustomRollEngine`, extended. There is no second roller: dice run through `RollEngine.safeRoll` (RollCore) and publish through `SWSEChat.postRoll` / `holo-roll.hbs`.

## 1. Custom Dice Roller contract

| Piece | Owner | Notes |
|---|---|---|
| UI intent collection, guided dice, preview, challenge panel | `scripts/apps/custom-roll/custom-roll-dialog.js`, `templates/apps/custom-roll/custom-roll-dialog.hbs` | Collects intent only; no `Roll`, no chat, no actor writes (static test). A `#busy` guard blocks double submission. |
| Formula construction, execution, challenge round recording, summary | `scripts/engine/roll/custom-roll-engine.js` | Unchanged public API plus an optional `challenge: { session, requestId }`. |
| Formula limits, whitelist, `!` alias, guided builder | `scripts/engine/roll/dice-formula.js` | Syntax is decided by native `Roll.validate`; never `eval`, never a result prediction. |
| Challenge session record | `scripts/engine/roll/dice-challenge-session.js` | Owns rounds, running total and state. Owns no dice math and no actor, credit or XP effect. |
| Launchers | `scripts/scene-controls/swse-canvas-tools.js` (canvas toolbar, Tokens group, every user), `scripts/infrastructure/hooks/custom-roll-sidebar-control.js` (docked chat, and the header of a popped-out chat), `/dice`, and `/r` or `/roll` typed alone | All open the one `CustomRollDialog`. A roll command with a formula stays Foundry's. |
| Launcher icon | `assets/icons/swse-d20.svg`, `.swse-d20-icon`, `.swse-scene-control-dice` | Holographic hex d20 mask that follows `currentColor`; accessible label "Dice Console"; adds no motion. |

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

## Mechanical category launchers (closeout audit)

The Dice Console exposes a category only when a canonical, actor-parameterised pre-roll workflow exists outside any sheet instance. The console never calculates a modifier or rolls dice for these; it hands the default actor to the same runner `/swse` uses (`scripts/apps/custom-roll/mechanical-launch.js`). Mechanical rolls are not Dice Challenge rounds.

| Category | Status | Canonical destination / blocker |
|---|---|---|
| Initiative | EXPOSED | `CombatExecutor.executeInitiativeWithDialog` (pre-roll dialog, then one `executeInitiative`); the character sheet now calls the same function |
| Skill | EXPOSED | `rollSkillWithConfig` (pre-roll dialog, then one `rollSkill`) |
| Ability | EXPOSED | `SWSERoll.rollAbility` with `showDialog: true` |
| Attack / full attack | NOT EXPOSED | The canonical entry is `_runCanonicalAttackWithPreroll` on the character sheet instance: it also runs ammunition preflight and `_applyActionEconomy` (combat turn economy). Exposing it means either duplicating that economy logic or refactoring a runtime-risky path; neither is part of this closeout. Players reach it from the sheet's combat tab; `/swse sheet` opens the sheet. |
| Force power / Use the Force | NOT EXPOSED | The canonical path is `promptForcePowerRollOptions` then `ForceExecutor.executeForcePower`, driven by the sheet's power card (power selection and Force Point spend are sheet-bound). Needs a shared actor-level entry first. |
| Defense | NOT EXPOSED | Defenses are derived values (`/swse defenses` reports them); no defense roll workflow exists. |
| Vehicle / starship | NOT EXPOSED | Vehicle rolls are bound to the vehicle sheet (`roll-ability`, `roll-weapon`); no actor-level entry exists. |

A category moves to EXPOSED only after its destination has an actor-level entry that is tested for cancel (nothing rolled, spent or posted) and confirm (rolled once). Foundry acceptance for the three exposed launchers: open the console, choose a category, confirm the pre-roll dialog opens for the current actor, cancel it and check that no chat card, Force Point change or round counter results, then confirm once and check exactly one card.

## Roll presentation audit (closeout)

Path audited: Dice Console / mechanical runner → `SWSEChat.postRoll` → `SWSERollEngine.buildHoloRollData` → `templates/chat/holo-roll.hbs`.

| Item | Result |
|---|---|
| Single poster | All Dice Console rolls post through `SWSEChat.postRoll` and `holo-roll.hbs`; no second card renderer. |
| Category from label (fixed) | `_categorizeResult` had no entry for `rollType: 'custom-roll'`, so a player-typed label such as "Sneak attack" or "Force lightning" fell into the label heuristic and got attack/force chrome. `custom-roll` now maps to the neutral `roll` shell. Test: `tests/custom-roll-card-presentation.test.mjs`. |
| Kept / dropped dice (fixed) | Only kept dice were listed, so a keep/drop formula showed the formula and three values with no sign of the dropped die. Dropped dice now appear as a struck-through "Dropped" part. Exploded dice are expected to appear because every active result is listed; this is checked offline against the parts builder only, not against a live exploding roll. |
| Visibility | Whisper/blind/self derive from one resolver (`CustomRollEngine.resolveChatVisibility`) shared with the challenge summary; covered by `custom-roll-engine-challenge.test.mjs`. |
| Publication failure | A failed post keeps the rolled round, flags it unpublished and warns; nothing is rerolled. **Recovery guarantee:** an unpublished round lives only in the open session; it has no chat card, so it does NOT survive an application reload. There is no retry-publish action. |
| Flash animation | No roll-flash animation exists in the chat presentation: nothing in the chat scripts, template or `chat-card-v2.css` owns one. `AnimationEngine.animateRollResult` is used only by the combat executor. Adding a flash is a new feature, not a convergence fix, and is listed as P3. |
| Natural 1 styling | The failure styling for a natural 1 on any d20 is a rules-presentation question, registered as `AUD-ROLL-PRES-001` and not changed. |
| Foundry-only checks (pending) | Card rendering for keep/drop and exploding formulas, the dropped-dice strikethrough, whisper/blind recipients, and that exactly one card is created per roll. |
