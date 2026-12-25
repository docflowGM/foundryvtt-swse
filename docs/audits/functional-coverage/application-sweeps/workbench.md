# Workbench sweep

Browser emulator running the real modules. **Nothing here is verified in Foundry.** Audit only.

## Ways in

| Way in | Actor and user | Result |
|---|---|---|
| Home tile | Character (player), follower (player), NPC (GM) | Opens and lists that actor's items |
| Home tile | Droid, second character (no items in the fixture) | Opens empty; not tested with items |
| Home tile | Ship | No Workbench tile |
| Item window > Manage Upgrades | Character, player and GM | Switches the sheet to the Workbench behind the item window |
| Gear tab "configure" | Character, follower, NPC | The control is drawn hidden |

## Six categories

| Category | Fixture | Choose | Pay | Saved | Used in play |
|---|---|---|---|---|---|
| Ranged weapons | Blaster Pistol | 5 templates, 3 structural, 3 GM modifications | Yes | Yes | No change (FC-060, FC-122) |
| Melee weapons | Vibroblade | 3 structural; templates not run | Yes | Yes | No change (FC-060, FC-122) |
| Armor | Combat Jumpsuit, Energy Shield | 5 templates each, 3 structural (jumpsuit), GM modifications | Yes | Yes | No change (FC-060, FC-122) |
| General equipment | Medpac | 6 modifications (4 bought before the run's time limit) | Yes | Yes | No change in defenses, skills or speed (FC-060) |
| Lightsaber changes | Owned self-built saber | Cannot be selected | No | No | Blocked (FC-124) |
| Lightsaber construction | Short saber hilt; standard, Sigil, Kathracite, Krayt crystals | Yes | 1,500 | Yes | Attack crystal counts after attuning; damage crystals do not (FC-123) |

"No change" means the actor's defenses, skill totals and speed were compared before and after, and no combat module reads the saved note. Attack and damage totals were compared by running them only for lightsabers; for other weapons that rests on reading the code.

## What works
- Paying, saving and keeping a template, structural change or gear modification.
- The extra upgrade slot from stripping.
- Building a lightsaber with a chosen crystal, and attuning it.
- A player sees that the GM installs modifications, and the screen says their effects are not automated.

## Not checked
- Follower, droid and NPC items were listed, not modified.
- Cancel, double click, removal of a modification and reload were not repeated in this sweep; phase 1 and 2 results stand.
- The GM's modification form refused my script for two confirmations it had not ticked; phase 1 completed that route.
- Rubat (reroll) crystals and lightsaber accessories.
- The mentor's lines appeared with every letter doubled in the emulator. Cause not examined; needs a look in Foundry.

## Second pass

- **Other owners:** a vibroblade on a follower and a droid (player) and an NPC (GM) all behave alike. Cancel is free, a double click charges once, the template is kept after a reload and can be taken off without a refund.
- **Every crystal and accessory** (28 and 10) was compared for attack, damage, critical, defenses and skills. Only the four with a plain attack bonus change anything (FC-123).

Still open: templates other than the first on a melee weapon; crystals that need a certain target; removing a GM modification.

## Fifth pass

- **Crystals that need a certain target work:** Hurikane adds 2 to attack against an armored target. Heart of the Guardian adds 2 against a drawn, lit lightsaber and nothing against a stowed one.
- **GM modifications:** installing a Rangefinder charged 200 credits and saved it; Remove freed the slot without a refund. The form says its effect is not automated.

Still open: melee templates other than the first, used in combat.
