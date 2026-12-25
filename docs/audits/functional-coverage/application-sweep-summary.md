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
All 68 activities have a recorded disposition: 210 routes a person can press and 15 run directly on the engine. A route run directly never counts as finished. 2 routes are listed but not run or replaced by a later one.

| Of 68 activities | Count | Which |
|---|---|---|
| Finish by every route recorded | 6 | J-07 J-10 J-33 J-52 J-60 J-65 |
| Finish by every route tested, others still to run | 1 | J-24 |
| Finish by some routes only | 31 | J-01 J-02 J-04 J-08 J-12 J-14 J-15 J-16 J-17 J-21 J-25 J-26 J-28 J-29 J-31 J-35 J-37 J-38 J-39 J-43 J-46 J-48 J-49 J-50 J-51 J-53 J-55 J-58 J-59 J-61 J-66 |
| A route exists but none finishes | 24 | J-03 J-05 J-06 J-09 J-13 J-20 J-22 J-23 J-27 J-30 J-32 J-34 J-36 J-40 J-41 J-44 J-47 J-54 J-56 J-62 J-63 J-64 J-67 J-68 |
| No control is shown for it | 6 | J-11 J-18 J-19 J-42 J-45 J-57 |

- **"None finishes" is strict.** It means the whole activity does not finish correctly. Parts often work: items can be added, for example.
- **Intentionally unsupported:** none is marked so. Where a control is missing, nothing in the project says it was left out on purpose.
- Several rows use results from earlier phases. "Every route recorded" means every one found so far.

## Causes that span applications
1. **A screen drawn inside a sheet loses clicks or selections:** Shipyard, Droid Garage (FC-066), Workbench lightsaber (FC-124), Atlas (FC-133).
2. **A box and the code disagree on the data:** Biography, Name, faction and base names (FC-107, FC-128, FC-132).
3. **Paid for, then read by nothing:** templates, droid armor, stripping, crystals, ship systems (FC-060, FC-076, FC-122, FC-123, FC-126, FC-139).
4. **No path for a player to reach the GM:** drawing, damage, approvals, creating actors (FC-002, FC-003, FC-025, FC-027).

## How far the two shared faults reach

| Place | FC-135: removal and refund | 
|---|---|
| Droid Garage engine | Never removes. Refund repeats on localhost only |
| Older Shipyard engine | Never removes. Refund repeats on localhost only |
| Newer ship installation service | Not affected |
| Two other places that save the same way | Never called |

The false refund itself comes from FC-070, which leaves credits changed after any failed transaction on a localhost address.

| Window with the FC-138 listeners | One press after redraws |
|---|---|
| Alchemy | Many effects, projects and messages |
| Garage as its own window | Install cancels itself; nothing paid |
| Workbench as its own window | Selection cancels itself; nothing paid |
| Dice Console | One card, one window |
| Mentor picker | Listeners pile up; choosing not run |

No button opens the Garage or Workbench as separate windows today; inside a sheet they do not use these listeners.

## What kind of problem each one is

| Kind | Findings from the sweeps |
|---|---|
| Rules or engine | FC-122, 123, 125, 126, 127, 130, 134, 135, 137, 139, 140, 141, 142, 143, 144 |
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

## Suspected and cleared
| Suspicion | Result |
|---|---|
| The Dice Console posts duplicates | One card per roll |
| Prestige entry and a second prestige level fail | Both complete; unmet requirements are locked with a reason |
| The GM's store markup is ignored | Works, as do discounts and category markups |
| The newer ship service also refunds repeatedly | Removes once, pays nothing |
| Talents double like two feats do | None of 1,187 |
| Two clients can both buy from one purse | One is refused |
| A follower's armor does nothing | Its level already gives more than that armor |
| The 5,000 credit approval threshold is broken | It is off until a separate setting is switched on |
