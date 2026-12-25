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

## Second pass

Two origins are now real droids instead of look-alikes:

| Origin | Installable of 112 | Sensor | Armor, shield |
|---|---|---|---|
| Published droid **bought through the Store** | 42 | Perception now shown as 2 | No effect (FC-076) |
| **Custom droid made through the Store** | 42 | Sensor booster: no change seen | No effect (FC-076) |

- **Correction:** a published droid accepts nothing only when it is brought in straight from the compendium (FC-028). The Store gives it a size.
- **Removing a system** never works, and on a localhost address the refund is paid every time (FC-135).
- These ran on the engine directly. On the droid sheet the Garage still does not respond (FC-066). Phase 3 found that the Garage works as a separate window, which no button opens.

Still open: a droid finished in character creation, which is not possible today (FC-051); appendage and weapon installs.

## Third pass

- **As its own window**, Install cancels itself after one redraw (FC-138). Nothing opens it that way today.

## Fourth pass

How a droid gets its size:

| How it is made | Size saved | Systems offered of 112 |
|---|---|---|
| Dragged from the compendium | Medium in one field, blank in the one the Garage reads | 0 (FC-028) |
| Bought through the Store | Medium, always (FC-144) | 42 |
| Custom droid from the Store | The size chosen by the builder | 42 |
| Character creation | Cannot be finished (FC-051) | none |
| Importer code | Medium by default; not run | none |

The Store's Medium is a guess, not a published fact. That is why a Store droid "works" where the same droid from the compendium does not.

## Fifth pass

Printed sizes, from the repository's own book census: 99 of 194 published droids match a printed row, and 54 of those are not Medium. Another 14 name a different size in their own text. The compendium records themselves lack a size; the Store then guesses Medium (FC-144). Both faults are real: missing data, and a wrong default.
