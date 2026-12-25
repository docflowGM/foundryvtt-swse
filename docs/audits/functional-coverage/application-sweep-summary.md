# Application sweeps: summary

Browser emulator running the real modules. **Nothing here is verified in Foundry.** Audit only; no game code was changed.

## Applications

| Application | Works | Does not |
|---|---|---|
| [Workbench](application-sweeps/workbench.md) | Pays and saves; builds and attunes a lightsaber | No bought template or modification changes play; stripping has no penalty; damage crystals add nothing; an owned lightsaber cannot be edited |
| [Shipyard](application-sweeps/shipyard.md) | Store design route creates a ship | No screen installs anything; published ships refused on screen; designed ships have no speed |
| [Character Sheet](application-sweeps/character-sheet.md) | Controls respond on every actor type tried | Name box blank on follower and NPC sheets, plus the earlier sheet findings |
| [Alchemy](application-sweeps/alchemy.md) | Opens; records projects | No working produces a result; no project can be completed |
| [Store](application-sweeps/store.md) | Weapons, armor and equipment delivered for every actor tried | Player droid and any vehicle purchase; the older follower window can lose checkout |
| [Droid Garage](application-sweeps/droid-garage.md) | Run directly, it installs on droids made or bought through the Store | The screen does nothing; droids straight from the compendium accept nothing; armor and shields protect nothing; nothing can be removed |
| [Allies and factions](application-sweeps/allies-factions.md) | Dismiss and rehire; notes; GM creates followers and minions | Record names cannot be saved; assign NPC is dead; player cannot create |
| [Atlas](application-sweeps/atlas.md) | Shows known places and hides hidden ones | No way to open it; its buttons are not connected |
| [Progression](application-sweeps/progression.md) | Heroic creation; heroic, droid and follower level-up; multiclass; prestige entry | Droid and NPC creation; NPC level-up |

## Activities by route
Recounted from the full route list, now including the routes the sweeps tested: 161 a person can press and 13 run directly on the engine. A route run directly never counts as finished.

| Of 68 activities | Count |
|---|---|
| Finish by every route recorded | 1 (J-07) |
| Finish by the one way tested, other ways not recorded | 6 (J-02, J-10, J-33, J-52, J-60, J-65) |
| Finish by some routes only | 26 |
| Finish by no route | 35 |

Two limits:
- **An earlier count of 8 finishing "by every route" was too generous.** None of those 8 had more than one way recorded.
- **"No route" is strict.** It means the whole activity does not finish correctly. Parts often work: items can be added, for example, and skills roll.

## Causes that span applications
1. **A screen drawn inside a sheet loses clicks or selections:** Shipyard, Droid Garage (FC-066), Workbench lightsaber (FC-124), Atlas (FC-133).
2. **A box and the code disagree on the data:** Biography, Name, faction and base names (FC-107, FC-128, FC-132).
3. **Paid for, then read by nothing:** templates, droid armor, stripping, crystals, ship systems (FC-060, FC-076, FC-122, FC-123, FC-126, FC-139).
4. **No path for a player to reach the GM:** drawing, damage, approvals, creating actors (FC-002, FC-003, FC-025, FC-027).

## What kind of problem each one is

| Kind | Findings from the sweeps |
|---|---|
| Rules or engine | FC-122, 123, 125, 126, 127, 130, 134, 135, 137, 139 |
| Screen | FC-124, 128, 129, 131, 132, 133, 136, 138 |
| Rules restriction on purpose | Force Point spending on talismans (FP-RD-003); locked alchemy workings; the Starship Designer feat; prestige requirements |
| Needs Foundry to settle | FC-066, FC-073 and every finding's live check |
| Not finished testing | The "Still open" line in each report |

## What the earlier inventory had not listed
A search of the source found these, which have no function record. Only the last column was checked.

| Area | Checked |
|---|---|
| Serenity and Temptation window buttons | Serenity refuses outside a fight with a message |
| Combat tracker "open sheet" menu | Menu entry is offered |
| Ship, news and level-up notices | FC-134; news and level-up arrive once |
| Dragging a GM contact onto the canvas, token name and lightsaber light sync, onboarding prompt, feature tour, status effects, house rule feat grants | Not verified |
| Talent actions on the Combat tab (about 100) | Not examined, lower priority per the owner |

## Unconfirmed leads
- Turning on the Dodge house rule granted nothing in the emulator.
- Renaming an actor did not rename its token in the emulator.

## Still insufficiently examined
Live Foundry behaviour of everything; illegal feat and talent picks; drag and drop between sheets; talents and feats in depth.
