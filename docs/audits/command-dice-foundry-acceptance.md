# Command System and Dice Console — Foundry acceptance checklist

Status of everything below: **IMPLEMENTED and OFFLINE_TESTED only. None of it is FOUNDRY_TESTED.** Offline tests use injected runners and a Foundry shim; they prove routing, permissions, cancel/confirm behavior and data shaping, not rendering or live document behavior. Run these in a live Foundry v13 world (one GM, one player with an owned character, one scene with a token) and record results here.

## A. Command routing (player)
1. Type `/swse help`. Expect a whispered help card listing player commands; no raw `/swse help` line appears in chat.
2. Type `/r 1d20`, `/roll 2d6` and `/gmroll 1d20`. Expect Foundry's normal behavior (SWSE must not intercept them). Then type `/r` and `/roll` alone. Expect the Dice Console and no chat text.
3. Type `/swse status`, `/swse defenses`, `/swse skills`, `/swse credits`, `/swse inventory`, `/swse feats`, `/swse talents`, `/swse conditions` with the player's character assigned. Expect whispered read-only reports; the actor is unchanged afterwards.
4. Select a token owned by the GM only, then type `/swse status`. Expect a "do not own" denial and no report.
5. Type `/swse sheet` and `/levelup`. Expect the character sheet to open; the progression splash then shell to open (cancel it; nothing should change on the actor).
6. Type a registered but unbound command, e.g. `/swse pay 5`. Expect a clear "mechanical integration not yet available" message and no change.

## B. Command rolls (pre-roll contract)
For each of `/swse roll skill <skill>`, `/swse roll ability <str|dex|con|int|wis|cha>`, `/swse initiative`:
1. The pre-roll modifier dialog opens for the actor.
2. **Cancel:** no chat card, no dice, no Force Point or action spent, no combat tracker change.
3. **Confirm once:** exactly one holo roll card; total equals the dialog preview.
4. An unknown skill or ability key shows an error and opens no dialog.
5. Repeat with the Force Point option on a character with and without Force Points (expect the existing refusal when none remain).

## C. `@party` (GM)
1. Open the GM workspace party roster; include an NPC and exclude one player character via the roster toggles.
2. A command that accepts `@party` must resolve exactly the roster (the NPC in, the excluded character out). With the roster module unavailable the command must refuse, never fall back to all players. (Bulk GM mutations are not bound yet, so this is verifiable only through target resolution.)

## D. Dice Console
1. Open the console, as the GM and as a player, from each launcher. Expect the same single window every time, and one button per place after switching scenes and tabs several times:
   - the D20 in the canvas toolbar (Token controls), with no token selected;
   - the D20 beside the docked chat controls, also with the sidebar collapsed;
   - the header of a popped-out chat window;
   - `/dice`, and `/r` or `/roll` alone.
   Resize the window small: Reset, Close and Roll stay visible and only the middle scrolls. At 100% browser zoom the window opens at 520 × 620.
2. With **no** token selected and no assigned character, roll a die: one holographic card posts. Then roll a custom formula such as `2d6+3`, `4d6dl` (drop lowest), `3d6kh2` and an exploding `1d6x`. Expect the preview to match, invalid text to be rejected without rolling, and one card per roll. The keep/drop card should show the dropped die struck through.
3. Label a roll "Sneak attack" or "Force lightning". Expect the neutral roll card, not attack or Force chrome.
4. Visibility: roll public, GM-only (whisper), blind and self, as the player, and check who sees each card.
5. **Mechanical launchers:** with an actor assigned, use Initiative, Skill and Ability from the console. Each opens the same pre-roll dialog as the sheet; cancel leaves no trace; confirm posts one card. With no actor the buttons are disabled or warn.

## E. Dice Challenge
1. Tick Dice Challenge, roll three rounds. The running total and history update; the visibility selector is locked.
2. Reload the page mid-challenge, reopen the console. The active challenge is recovered from chat with the same total.
3. Finish the challenge. One summary card posts with the cumulative total at the session visibility; a finished challenge accepts no more rounds.
4. Start a challenge and make the chat post fail (for example disable the chat renderer in a test world). Expect a warning "rolled and counted, but its chat card could not be posted", the round counted in the total, and **no reroll**. After a reload that round is gone from the recovered total (known limit: no retry-publish).

## F. Known not covered
Attack, full attack, Force power, defense and vehicle roll launchers (blockers in `dice-console-contract.md`); the 135 unbound commands; roll-flash animation (does not exist); the natural-1 styling question `AUD-ROLL-PRES-001`; the sheet's ability-roll button not showing a pre-roll dialog by default.
