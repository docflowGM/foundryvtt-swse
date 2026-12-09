# Skill Engine hard cutover — Foundry v13 acceptance checklist

**Status: NOT RUN.** No live Foundry session was available to this workstream. Every item below is unverified in a running world. Offline
tests cover the calculations (named per row), but they cannot load the sheet, dialogs, chat cards or hooks. Fill in **Result** (pass / fail
plus a note) and **Evidence** (screenshot or chat-log reference) while testing. A failing row blocks final certification of that behavior.

Setup: a v13 world on this branch with a heroic character (several trained and untrained skills, armor without proficiency), a Saboteur 10,
a Scout with Hyperspace Savant, a Jedi, a droid, a vehicle with crew stations, and a GM client plus one player client.

## A. Skill tab (UX preserved)

| # | Check | Offline coverage | Result | Evidence |
|---|---|---|---|---|
| A1 | Skill tab layout, rows, totals and favorites look and behave as before the cutover | `skill-engine-cutover-*` consumer tests | | |
| A2 | Each skill total equals the breakdown tooltip (typed stacking: same-type bonuses take the highest, untyped stack) | `skill-engine-b2-*`, S8 | | |
| A3 | Unproficient armor lowers exactly Acrobatics, Climb, Endurance, Initiative, Jump, **Ride**, Stealth, Swim | stage 6 check 8, `armor-shield-acp-authority` | | |
| A4 | Untrained Knowledge (any discipline) is rollable; Mechanics untrained is refused with a clear message | stage 6 checks 6-7 | | |

## B. Skill Uses panel

| # | Check | Offline coverage | Result | Evidence |
|---|---|---|---|---|
| B1 | Opposed or variable uses (Pick Pocket, Conceal Item, Dogfight, Jump Long) show their DC wording in the DC slot and the chat card shows **no** success/failure verdict | stage 6 checks 3, 5 | | |
| B2 | Fixed-DC uses (e.g. Disable Device — Complex DC 25) show and judge against the DC | stage 6 check 3 | | |
| B3 | Every Skill Use shows its action time label | stage 6 check 2 | | |
| B4 | Avoid Feint is under Initiative; both diversion-to-hide uses under Deception; Identify Item Function under Gather Information; Create Defensive Position under Survival; Reduce Falling Damage and Cross Difficult Terrain under Acrobatics; Start Battle While Piloting under Pilot | stage 6 check 9 | | |
| B5 | Each Knowledge discipline lists Common Knowledge (DC 10, untrained) and Expert Knowledge (trained, DC 15-25 shown as text) | stage 6 check 6 | | |
| B6 | Mechanics lists Aid Another (Mechanics); an untrained character can roll it (DC 10) and nothing else under Mechanics | stage 6 check 7 | | |
| B7 | Scout with Hyperspace Savant: rolling Astrogate asks "Are you the pilot of a vehicle for this check?"; **Yes** rolls Pilot, **No** rolls Use Computer; a character without the talent is never asked | stage 6 check 10 | | |

## C. Rolls, rerolls and results

| # | Check | Offline coverage | Result | Evidence |
|---|---|---|---|---|
| C1 | Sheet click, roll dialog and chat card report the same total for the same check | stage 4a consumers, final-result | | |
| C2 | A reroll (feat, talent, species, Memory Implant) replaces the result on the card; downstream consumers use the final result | `skill-engine-cutover-final-result`, immediate-result | | |
| C3 | Force Point on a skill check: Nature Specialist / Sharp Senses / Master Tracker / Imperceptible Liar raise the die two steps on their skill | stage 5 parity check 7 | | |
| C4 | Saboteur 10 Disable Device: Quick Sabotage charges the swift action(s) and refunds on a cancelled roll; Master Saboteur rolls 2d20 keep-higher once (explosives too, jury-rig not) | 6f8, 6f10, 6f11, 6f12 | | |

## D. Downstream consumers

| # | Check | Offline coverage | Result | Evidence |
|---|---|---|---|---|
| D1 | Command System `/swse roll skill <skill>` and `/swse skills` use the same total and card as the sheet | `command-*` tests | | |
| D2 | Dice Console skill rolls use the same total and card | `dice-console-mechanical-launch`, `dice-console-ui-contract` | | |
| D3 | Vehicle crew station skill buttons roll the crew actor's skill (or crew quality when unassigned) | `vehicle-crew-*` | | |
| D4 | Skill Challenges consume the final (post-reroll) result | `skill-challenge-review-card-swse-chat`, `dice-challenge-session` | | |

## Not covered here

Combat feat behavior is tracked in the Phase 5C live checklist and `docs/audits/combat-skill-feat-inventory.md`. SKL-CUT-RD-004 (Jedi class
skills) was ruled on 2026-12-09; its live check is item E1 below.

## E. Owner-ruled data corrections

| # | Check | Expected | Result |
|---|---|---|---|
| E1 | Create a level-1 Jedi in chargen, open the skill training step | Jump and Mechanics are offered as class skills, and neither is trained until chosen | NOT RUN |

## F. Skill Use parity and Take 10/20 enforcement (Stage 6b)

| # | Check | Expected | Result |
|---|---|---|---|
| F1 | Roll Acrobatics with Take 10, then Take 20 | Both are refused with a reason; a normal roll works | NOT RUN |
| F2 | Roll "Climb at full speed (accelerated)" with Take 20; then with Take 10 | Take 20 is refused; Take 10 is allowed | NOT RUN |
| F3 | Roll "Increase vehicle speed (trained, swift)" with Take 10 | Refused with a reason | NOT RUN |
| F4 | Skill Uses panel: Jump, Ride, Gather Information, Mechanics, Persuasion, Use Computer | High Jump, Fast Mount or Dismount, Find a Good Score, Hot Shot, Improvised Communication, Use Communications: Hail and Secure appear in the existing panel, with their printed DC or DC text | NOT RUN |
| F5 | Roll Find a Good Score and Hot Shot untrained | Refused as trained-only | NOT RUN |
| F6 | Roll Fast Mount or Dismount | Chat card verdict uses DC 20; variable-DC uses show no false verdict | NOT RUN |
