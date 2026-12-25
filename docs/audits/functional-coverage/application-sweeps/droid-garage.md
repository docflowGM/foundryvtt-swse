# Droid Garage sweep

Browser emulator running the real modules. **Nothing here is verified in Foundry.** Audit only.

## The screen
From a droid sheet the Garage is drawn inside the sheet. Inspect, Install and Apply do not reach the game, for the player or the GM (FC-066). No other way in was found that works, so **nothing can be installed through the screen** for any origin. The results below come from running the same engine directly.

## Four origins

| Origin | How the test droid was made | Systems installable of 112 | Result of installing |
|---|---|---|---|
| Player character droid | Record given the size and system fields character creation writes | 43 | Charged and saved |
| GM (NPC) droid | NPC record with droid flag and size | 45 | Charged and saved |
| Published compendium droid | First droid with appendages, copied as published | 0 | Blocked: size is empty (FC-028) |
| Store-created droid | Record in the shape the Store writes; not bought through the Store | 43 | Charged and saved |

## Effect in play (player and Store shaped droids)

| System | Charged | Effect |
|---|---|---|
| Improved sensor package | 200 | Perception 2 to 4 |
| Duranium battle armor | 10,000 | None (FC-076) |
| SR 10 shield generator | 5,000 | None (FC-076) |
| Communications countermeasures, weapon detector, subprocessor | 1,000 to 1,500 | No statistic compared here changes; some may be table effects |

Statistics compared: Reflex, Fortitude, hit points, speed, Perception, shield rating, damage reduction.

## Not checked
- Removal, replacement, cancel and retry in this sweep.
- A droid actually built in character creation or bought through the Store's custom builder; both were approximated by record shape.
- Appendage and weapon installs and whether they give attacks (natural and built-in weapons cannot attack, FC-008).
