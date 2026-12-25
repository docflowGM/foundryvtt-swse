# Consolidated audit report

What the audit found, sorted by how sure we are. Every result comes from an emulator, not from Foundry. Nothing here is certified live, and no game code was changed.

## In short
- **146 findings:** 7 P0, 51 P1, 69 P2, 19 P3.
- **138 of 138 functions** were run; 45 show no defect.
- **68 activities:** 6 finish by every route recorded, 1 by every route tested, 32 by some routes, 23 by none, and 6 have no control.
- **0** verified in Foundry.

## Risks to saved characters and credits
Try these only in a spare world.

### Permanent loss
| Finding | Severity | What is lost | When |
|---|---|---|---|
| FC-143 | P0 | Every item on the character | Pressing Reset and confirming |
| FC-095 | P1 | One of two changes to the same actor | Two saves at the same moment |
| FC-102 | P2 | The credits paid, with no item | A client drops out during a purchase |
| FC-106 | P2 | Part of a sale, upgrade, installation or level-up | A client drops out while it is saved |
| FC-070 | P1 | The credits paid | A transaction fails while Foundry is opened on a localhost address |

### Something for nothing
| Finding | Severity | What is gained | When |
|---|---|---|---|
| FC-063 | P0 | The full job payout again | Every further press of Distribute Credits |
| FC-135 | P1 | The refund, while the system stays installed | Each Remove in the Droid Garage or on the older ship path |
| FC-145 | P1 | A level, with no experience check | A class is dragged onto a sheet |
| FC-146 | P2 | A second copy of an item | An owned item is dragged onto a sheet |
| FC-138 | P1 | Repeated effects or projects | Alchemy buttons after the window redraws |
| FC-141 | P2 | Twice the printed benefit | Force Boon or Improved Damage Threshold is added |
| FC-114 | P1 | Active effects twice | After a reload, until the character next changes |

### Wrong owner or missing permission
| Finding | Severity | What goes wrong | When |
|---|---|---|---|
| FC-117 | P2 | After trading a ship away, the seller still has full control of it | After a trade |
| FC-130 | P2 | A player gives the GM approval themselves | Cause Mutation in Alchemy |
| FC-025 | P0 | The GM never gets the request | Players ask for approval |

### Checked for the same fault as Reset
Reset is the only screen action found that deletes first and cannot save the rest.

| Operation | Result |
|---|---|
| Removing a follower's granted items | Written in steps that can be undone; read only |
| Ship installation | Undoes itself when a step fails; a dropped client is FC-106 |
| Restoring a saved snapshot | Deletes before it recreates, then checks itself. Read only |
| Changing a follower's species | Deletes the old species items before adding the new, with nothing to undo it. Read only, not a finding yet |
| Dark side temptation at the end of a fight | Saves the score first, then deletes. Read only |
| Droid conversion | Takes a snapshot first; no screen opens it (J-45) |

## 1. Confirmed in the emulator (122)
| Finding | Severity | What happens |
|---|---|---|
| FC-001 | P0 | A failed "Apply Damage" click locks that damage for everyone |
| FC-024 | P0 | No published NPC can draw or fire its weapons, even for the GM |
| FC-025 | P0 | Player requests for GM approval never reach the GM |
| FC-026 | P0 | The sheet drops anything its data mentions twice, so buttons and lists vanish |
| FC-063 | P0 | Every click on a job payout pays the full amount again |
| FC-143 | P0 | Reset deletes every item, then fails and leaves the rest of the character |
| FC-003 | P1 | Player actions that change someone else's actor have no GM relay |
| FC-005 | P1 | The Token HUD Combat Action Browser fails on every action |
| FC-027 | P1 | Players cannot finish anything that creates an actor: buying a droid, building a follower |
| FC-028 | P1 | Published droids have no size, no usable weapons and no installable systems |
| FC-029 | P1 | A player's damaging Force power is spent but the target takes nothing |
| FC-030 | P1 | Vehicle turn, order, maneuver, power and repair buttons do nothing when their house rule is off |
| FC-031 | P1 | The Shipyard refuses published ships with a raw error code |
| FC-033 | P1 | Many Combat tab actions fail or roll something unrelated |
| FC-037 | P1 | When a multi-step change fails, the undo fails too |
| FC-038 | P1 | The GM Store screen crashes after the first sale |
| FC-041 | P1 | Vehicles are listed in the Store but cannot be bought |
| FC-051 | P1 | Droid character creation stops at Droid Systems |
| FC-058 | P1 | A player cannot read a secret note |
| FC-060 | P1 | Paid Workbench templates and gear modifications change nothing in play |
| FC-061 | P1 | Import NPC always fails with an error |
| FC-062 | P1 | Closing a job tied to a faction fails half way |
| FC-066 | P1 | The full codebreaker, the Asset Bay, the Droid Garage and the Shipyard are dead when opened on a sheet |
| FC-070 | P1 | Undoing a failed transaction does not restore the actor |
| FC-072 | P1 | NPC Level-Up, and any level-up started without an open sheet, cannot start |
| FC-073 | P1 | The older Store window can push Proceed to Checkout off the screen |
| FC-076 | P1 | Droid armor and shield generators are paid for but protect nothing |
| FC-078 | P1 | Attacks on ships use a much lower Reflex than the ship's sheet shows |
| FC-079 | P1 | The ship sheet's own systems panel refuses every system |
| FC-080 | P1 | A Near-Human character cannot be created |
| FC-081 | P1 | Ammunition cannot be bought for a launcher added to a ship |
| FC-083 | P1 | A personal energy shield never absorbs damage |
| FC-084 | P1 | Fuel and supplies can never be bought for a ship |
| FC-085 | P1 | Second Wind is refused whenever the character is in a fight |
| FC-086 | P1 | Aim, Reload, Second Wind and at least ten other Combat tab actions cannot be recorded during a fight |
| FC-095 | P1 | Two changes to one actor at the same moment: one is lost |
| FC-099 | P1 | Opening a picker at a set step freezes the character sheet: Add Feat, Add Talent, a dropped background, Force Training |
| FC-107 | P1 | Saved Biography text comes back as an empty box, and typing in the box erases it |
| FC-110 | P1 | Save on a published ship's sheet is always refused, and says nothing |
| FC-114 | P1 | Active effects count twice after a reload or a Refresh, until the character next changes |
| FC-122 | P1 | Stripping a weapon or armor gives the extra upgrade slot and never applies the penalty |
| FC-123 | P1 | Damage crystals add no damage to a lightsaber |
| FC-124 | P1 | An existing lightsaber cannot be selected for changes in the Workbench |
| FC-129 | P1 | An Alchemy project can never be completed |
| FC-131 | P1 | Assign Existing NPC does nothing |
| FC-132 | P1 | Faction, base and organization names cannot be saved |
| FC-135 | P1 | A system can never be removed from a droid, or from a ship on the older path, and the refund can still be paid |
| FC-136 | P1 | Species abilities on the Combat tab open a weapon attack instead of the ability |
| FC-138 | P1 | One click in the Alchemy window runs many times, doubling with every redraw |
| FC-140 | P1 | The GM cannot change a job's status by hand |
| FC-145 | P1 | Dragging a class onto a character sheet gives a level at once |
| FC-004 | P2 | Two choices of a visible world setting block level-up when no sheet is open |
| FC-035 | P2 | The NPC sheet header shows an empty name field |
| FC-036 | P2 | The theme picker cannot open |
| FC-039 | P2 | GM Approvals says the queue is clear while a sale waits |
| FC-040 | P2 | The Workbench reports success when nothing was chosen |
| FC-042 | P2 | Two different Stores open depending on the button |
| FC-043 | P2 | Followers are treated as unfinished characters on Home |
| FC-044 | P2 | Players cannot send credits to the GM or an NPC |
| FC-045 | P2 | GM rest buttons heal nobody by default |
| FC-048 | P2 | A player cannot recover Force powers by resting, and cannot ask for it |
| FC-052 | P2 | The NPC character creation tile runs the whole heroic creation and then cannot finish |
| FC-054 | P2 | A player cannot recover starship maneuvers by resting |
| FC-055 | P2 | The maneuver picker accepts more maneuvers than allowed |
| FC-056 | P2 | Sabacc locks up after a player stands or passes |
| FC-057 | P2 | Several windows open empty |
| FC-059 | P2 | Force alchemy is refused, and no screen can approve it |
| FC-064 | P2 | GM Store category and rarity switches do not save |
| FC-065 | P2 | Intel is reported as released to players who cannot see it |
| FC-071 | P2 | An attack can be rerolled again and again with one use of a feat |
| FC-074 | P2 | Custom Tree on the Talents tab does nothing, or uses the wrong character |
| FC-075 | P2 | Some windows answer one click several times after redrawing |
| FC-077 | P2 | Droid sensor and communication bonuses for one situation apply to every check |
| FC-082 | P2 | Dejarik offers a credit stake but plays for nothing |
| FC-087 | P2 | Custom skills cannot be rolled |
| FC-088 | P2 | Weapons and items dragged to the hotbar do nothing when pressed |
| FC-089 | P2 | A stake on a game invitation is ignored |
| FC-090 | P2 | Skill uses on the Skills tab only post a roll: First Aid, surgery and repairs change nothing |
| FC-091 | P2 | The GM Datapad's Minimize button does not minimize it |
| FC-092 | P2 | Minimize on a character, NPC, droid or ship sheet does nothing |
| FC-093 | P2 | A check with no target number is reported as a success |
| FC-096 | P2 | Closing or leaving a level-up throws away the choices without a warning |
| FC-097 | P2 | With no GM connected, requests to the GM vanish without a word |
| FC-098 | P2 | A player's alert counter does not change until the page is reloaded |
| FC-100 | P2 | Undo Last Level-Up on an NPC reports failure |
| FC-101 | P2 | Players cannot buy anything the GM has given a limited stock |
| FC-102 | P2 | A client lost in the middle of a purchase leaves the credits gone and no item |
| FC-104 | P2 | At a table with two people, the other person's move does not appear |
| FC-106 | P2 | A client lost while a sale, Workbench upgrade, droid or ship installation or level-up is being saved leaves it half done |
| FC-108 | P2 | The GM Datapad, Allies and Mentor screens keep old values when someone else changes them |
| FC-111 | P2 | Hit points typed on a custom ship's sheet are stored where nothing reads them |
| FC-115 | P2 | The portrait chosen in character creation is dropped at the end |
| FC-116 | P2 | Sixteen more house rules change nothing, including Banned Species |
| FC-117 | P2 | After trading a ship away, the seller still has full control of it |
| FC-118 | P2 | The Fight Defensively and Full Defense stance buttons change no number |
| FC-119 | P2 | Five reaction talents are never offered |
| FC-120 | P2 | The Cardio Implant does not add its 5 hit points |
| FC-125 | P2 | The older Shipyard path finds no compatible system for a ship whose type is capitalised |
| FC-126 | P2 | Systems installed through the older Shipyard path change no ship statistic |
| FC-127 | P2 | A starship built through the Store design route has no speed |
| FC-128 | P2 | The Name box on NPC and follower sheets is blank |
| FC-130 | P2 | A player can give the GM approval for Cause Mutation themselves |
| FC-133 | P2 | The Atlas buttons are not connected on an actor sheet |
| FC-137 | P2 | Alchemy offers armor, shields and medpacs as melee weapons |
| FC-139 | P2 | Rapid Alchemy from the Alchemy screen gives no attack bonus |
| FC-141 | P2 | Improved Damage Threshold and Force Boon count twice when added to a character |
| FC-142 | P2 | Ship weapons can be fired only at a target on a map, and a refusal is announced as a shot |
| FC-144 | P2 | The Store makes every published droid Medium |
| FC-146 | P2 | Dragging an owned item onto a sheet makes a second copy |
| FC-046 | P3 | Placeholder text reaches players |
| FC-047 | P3 | A feat can be picked that has no legal choice to finish it |
| FC-053 | P3 | Roll cards show "DC null", "DC ?" and raw markup |
| FC-067 | P3 | Seven planned canvas tools are switched off |
| FC-069 | P3 | Firing a torpedo at a character shows only an internal code |
| FC-094 | P3 | On the welcome window, Minimize, dragging the top edge and the resize edges do nothing |
| FC-103 | P3 | "Roll for Attributes" never appears on the Abilities tab |
| FC-105 | P3 | The dice challenge table shows "NaN" instead of the round number |
| FC-109 | P3 | A Republic Clone cannot ask for another way to set ability scores |
| FC-112 | P3 | A Force regimen in use disappears from the Force tab |
| FC-113 | P3 | The class bonus boxes on defenses take a number that is never used |
| FC-121 | P3 | Carrying a Bio-Stabilizer Implant gives poison immunity without installing it |
| FC-134 | P3 | Ship damage notices: the first change is not reported, later ones arrive twice |

## 2. Found by reading the code (21)
Strong evidence, first recorded without running it. Later passes ran into some of these again; the lifecycle report says where.

| Finding | Severity | What happens |
|---|---|---|
| FC-002 | P0 | Players cannot draw, stow or ready a weapon, so they cannot attack with it |
| FC-006 | P1 | Eight buttons in the Mentor app do nothing |
| FC-007 | P1 | Converting a stock droid to a playable droid has no button |
| FC-008 | P1 | Natural weapons and integrated weapon items can never attack |
| FC-009 | P1 | Destiny Points cannot be spent for most of their effects |
| FC-010 | P1 | Players cannot open the Atlas |
| FC-011 | P2 | Most Force techniques and all Force secrets are text only |
| FC-012 | P2 | Sith Poison never recurs when a Force Point is spent |
| FC-013 | P2 | The "Feint Skill" house rule has no effect |
| FC-014 | P2 | Other house rules that nothing reads |
| FC-015 | P2 | Visible settings with no effect |
| FC-016 | P2 | Character sheet controls lost in the redesign |
| FC-017 | P2 | Most chat commands are announced but unavailable |
| FC-018 | P2 | The vehicle importer has no launcher |
| FC-050 | P2 | The actor directory never gets its NPC creation buttons |
| FC-068 | P2 | Twelve typed commands were never switched on |
| FC-019 | P3 | Older apps with no launcher |
| FC-020 | P3 | Credit grants post no chat receipt |
| FC-021 | P3 | Store Dashboard filters and column sorting do nothing |
| FC-022 | P3 | Mentor and combat advice wait for events that never come |
| FC-023 | P3 | The Customization Bay cannot save a draft, ask for approval or send a quote |

## 3. Suspected (3)
| Finding | Severity | What happens |
|---|---|---|
| FC-034 | P1 | Activating a combat feature uses a Foundry call that no longer exists |
| FC-032 | P2 | Save on a published vehicle may be refused as hit point drift |
| FC-049 | P3 | The sidebar Store with no actor always says a purchase is in progress |

## 4. Suspected and cleared
Listed in `application-sweep-summary.md` under "Suspected and cleared". Added in the last pass:
- Released Intel does reach the player. Only its card is missing (FC-026).
- Crystals that need a certain target do check the target.
- Level-up does not let a player take a feat or talent they do not qualify for.

## 5. Restrictions that look deliberate
These are not counted as defects.
- Custom droids in the Store are for the GM.
- Prestige classes and talents stay locked, with the reason shown, until their requirements are met.
- GM modifications say their effects are not automated, and a failed check is left to the GM.
- A feat with unmet requirements can be dragged on, with a note. The code calls this its default mode.
- An added ship weapon mounted forward cannot fire at a target behind.
- An attack with no target is refused.

## 6. Partly covered
- **Routes not settled (2):** J-37 vehicle; J-24 follower, NPC, ship.
- **Droids made in character creation:** cannot be finished (FC-051), so nothing after that could be tested.
- **Ship upgrades from start to finish on screen:** no screen completes one.
- **Workbench:** melee templates other than the first, used in combat.
- **Published items, ships and NPCs:** samples, not all of them.
- **Droid sizes:** 81 of 194 published droids have no size evidence matched.
- **About 100 talent actions on the Combat tab, and most feats:** left out as lower priority, as the owner asked.
- **House rules:** a sample; combinations were not tried.

## 7. What needs Foundry
Everything above needs one live look. `lifecycle-live-test-plan.md` has the order and steps, and `contextual-live-test-checklist.md` has one row per route. Start with:

| # | Finding | Do this in a spare world | Expected if the finding is right |
|---|---|---|---|
| 1 | FC-143 | Copy a character, press Reset, then Yes | Items gone, level and credits unchanged, an error |
| 2 | FC-026 | Player opens the Combat tab's defensive modes | Only Normal is listed |
| 3 | FC-001 | Player attacks, rolls damage, presses Apply | Refused, and the GM cannot apply it afterwards |
| 4 | FC-002 | Player draws their own weapon | Refused |
| 5 | FC-025 | GM turns on approvals; player sells an item | The GM sees no request |
| 6 | FC-063 | GM presses Distribute Credits twice | Paid twice |
| 7 | FC-145 | Player drags a class onto their sheet | One level higher, same hit points |
| 8 | FC-146 | Drag an owned item onto its own sheet | Two copies |
| 9 | FC-073 | Follower: Gear, then Store; add seven items on a small screen | Checkout out of reach |
| 10 | FC-095 | Two people change one actor at the same moment | One change is lost |

Only Foundry can settle real permissions, two computers at once, window layout, the real map, and a real drag with the mouse.

## 8. Do the inventories agree?
| List | Count | How it relates |
|---|---|---|
| Functions | 138 | 31 have no button of their own: automatic, reached through another list, or not reachable |
| Controls found in the templates | 829 | The audit's check fails if one has neither a function nor a reviewed reason |
| Activities | 68 | Each function belongs to at least one, or is listed as automatic |
| Routes | 231 | 216 on screen, 15 run directly |
| Applications swept | 9 | One report each in `application-sweeps/` |

- Dragging onto a sheet is not a button, so the control list cannot see it. It is recorded as routes and under level-up and items.
- Automatic notices and background effects are listed in `application-sweep-summary.md`; six were not verified.
- The lists cover what the audit could discover. They are not proof that nothing else exists.
