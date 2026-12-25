Foundry VTT V13 | V2 Architecture | Offline Functional Investigation

This is the main record of the SWSE functional audit. It explains what was examined, what works, what does not, and what still has to be seen in Foundry. The details of each finding live in one place, the [finding catalog](lifecycle-defects.md).

**Baseline:** game code at commit `{{commit}}`. No game code was changed at any point. **Nothing here has been verified in Foundry.**

## Contents

- [Part I. Executive summary](#part-i-executive-summary)
- [Part II. How the audit was done](#part-ii-how-the-audit-was-done)
- [Part III. Complete functional coverage](#part-iii-complete-functional-coverage)
- [Part IV. Critical findings](#part-iv-critical-findings)
- [Part V. Complete defect catalog](#part-v-complete-defect-catalog)
- [Part VI. Application by application](#part-vi-application-by-application)
- [Part VII. Shared root causes](#part-vii-shared-root-causes)
- [Part VIII. Data integrity and transaction safety](#part-viii-data-integrity-and-transaction-safety)
- [Part IX. Rules and compendium integrity](#part-ix-rules-and-compendium-integrity)
- [Part X. What works](#part-x-what-works)
- [Part XI. Corrected false positives](#part-xi-corrected-false-positives)
- [Part XII. Limits of the coverage](#part-xii-limits-of-the-coverage)
- [Part XIII. Proposed repair strategy](#part-xiii-proposed-repair-strategy)
- [Part XIV. Live Foundry V13 campaign](#part-xiv-live-foundry-v13-campaign)
- [Part XV. Conclusions](#part-xv-conclusions)

## Part I. Executive summary

### The answer

**A player can complete some whole activities today, but not most of them.** Creating and advancing a hero, buying ordinary gear, rolling skills, using many Force powers and sending messages all finish in the emulator. Armed combat for players, GM approvals, droid and ship changes, vehicle purchases and several creation paths do not.

The system is broad and much of the underlying code works. The most common failure is at the join between two parts: something is saved or paid for and the next part never uses it, or a player's action needs the GM and has no way to reach them.

### Why it was done

Tests passed while play sessions kept hitting dead ends. The question was therefore not whether code exists, but whether a player who says "I want to do X" can start, finish and keep the result.

### Three measures that must not be mixed up

| Measure | Means | Result |
|---|---|---|
| Investigation coverage | How much was examined by running it | {{fnRun}} of {{fnTotal}} functions, {{jTotal}} of {{jTotal}} activities, {{uiRun}} of {{uiTotal}} on-screen routes |
| Functional completeness | How much worked, of what was examined | {{fnClean}} of {{fnTotal}} functions with no defect demonstrated; {{jAll}} of {{jTotal}} activities finish by every recorded route |
| Live certification | What was seen working in Foundry V13 | 0 |

A long list of findings means the first measure is high. It does not mean the audit went badly.

### Activities

{{activityCounts}}

### Findings

{{severityTable}}

### What puts saved data at risk

- Reset deletes every item and then fails (FC-143).
- A job payout can be paid again and again (FC-063).
- Two changes to one actor at the same moment: one is lost (FC-095).
- A purchase or sale that is cut off, or that fails on the hosting computer, can keep the credits and deliver nothing (FC-070, FC-102, FC-106).
- Dragging gives free levels and copies of items (FC-145, FC-146).

[Part VIII](#part-viii-data-integrity-and-transaction-safety) has the full list.

### Problems that repeat

1. Players have no route to the GM for changes only the GM may save.
2. Values are bought and saved, and no rule reads them.
3. Screens leave out data or lose their button connections when drawn inside a sheet.
4. A change made in several steps can stop halfway, and the undo fails.
5. Older code paths are still live beside their replacements.

### What is not verified

Everything needs a look in Foundry, above all real permissions, two computers at once, window sizes, the map, and dragging with the mouse. [Part XII](#part-xii-limits-of-the-coverage) lists the limits.

## Part II. How the audit was done

### Phases

| Phase | Work | Findings added |
|---|---|---|
| 1 | Read the source: list every function, its controls and its tests | FC-001 to FC-023 |
| 2 | Run functions in an emulator; define activities and routes | FC-024 to FC-048 |
| 3 | Run the rest: failures, lost connections, two clients, reloads, every entry point | FC-049 to FC-121 |
| Application sweeps | Nine applications swept again from their own screens, in five passes | FC-122 to FC-146 |

### Methods

| Method | What was done |
|---|---|
| Reading the code | Each control was followed to its handler and to the code that saves the result. Every one of the {{controls}} named controls belongs to a function or has a reviewed reason |
| Browser emulator | The real modules, templates and styles ran in Chromium against a stand-in for Foundry |
| Window behavior | Windows were opened, redrawn, minimized, closed and reopened. Real mouse clicks were used on the window frame |
| GM and player | One GM client and one or two player clients, with Foundry's default player permissions |
| Kinds of actor | Characters, followers, minions, NPCs, droids and ships, each from its own sheet |
| Published records | Real compendium NPCs, droids, ships, feats and talents, in samples. All 353 feats and 1,187 talents were added once to look for doubled rules |
| Transactions | Credits, items and the ledger compared before and after, with a second press, a cancel and a refusal where they applied |
| Persistence | Results were read again by a fresh client |
| At the same moment | Two clients changed one actor, bought from one cart or traded |
| Interrupted | A client was stopped between the saves of a purchase, sale, upgrade, installation and level-up |
| Effect in play | Defenses, attack, damage and skills compared before and after an upgrade, feat or level |
| Books | The repository's own printed-book census was used for droid sizes. No book page was opened for this audit |
| Architecture Context Graph v4 | Consulted before each batch for owners and dependencies, and published again after it. It gives leads, not proof |

### Screen or engine

- **On screen:** the route was started and carried through with controls a person can press.
- **Engine directly:** the service was called by the test because no screen reaches it. {{engineTotal}} routes are of this kind. They show that code works. **They never count as a finished activity.**

### How sure each finding is

{{evidenceTable}}

"Traced" findings were first recorded from the source. Several were run later and showed the same result; the catalog says which. Their original label is kept.

### What the emulator cannot show

- It is not Foundry. Its permissions, saving and redrawing imitate V13.
- It has no real map, sidebar or directory, and it lacks Foundry's own style sheet, so sizes and layouts need a live look.
- Screens hidden by FC-026 were also tested with that defect lifted in the test copy. Those results show what lies behind it, not what a player sees today.
- Some checks depend on the page address. A hosting GM uses localhost, and FC-070 behaves differently there.

### Mistakes made and corrected

First results that turned out to be test mistakes were run again and corrected. [Part XI](#part-xi-corrected-false-positives) lists them.

## Part III. Complete functional coverage

### The inventories and how they fit

{{inventoryTable}}

### Functions by area

"Defect" means a demonstrated one. A function whose only finding was read in the source is not counted there.

{{functionTable}}

Each function's record is in the [certification matrix](lifecycle-certification-matrix.md), and its trace from button to saved result is in `lifecycle-traces/`.

### Why a function can work while the activity does not

Buying a Workbench template works: it is chosen, paid once and saved. Upgrading a weapon does not, because the attack never reads the template (FC-060). Each function was judged on its own job and each activity on its final result.

### Activities by result

{{activityTable}}

Every activity has a disposition; none is left uninvestigated. {{unknownRoutes}}

**Two ways of counting.** Some reports give each activity one classification, judged on the route most people would take. By that measure {{jComplete}} activities are complete. Counted by route, only {{jAll}} finish everywhere. Earlier checkpoints said 13, 10 and 8; those are superseded.

### Every activity

{{journeyTable}}

### Ways in

{{launcherTable}}

The full list is in [entry-point-inventory.md](entry-point-inventory.md), and every route in [contextual-journey-matrix.md](contextual-journey-matrix.md).

### Automatic functions

These have no button. Each has a trigger and an effect:

{{passiveTable}}

### Found after the function list was closed

These have no function record of their own:

| Item | Status |
|---|---|
| Dragging onto a sheet | Tested. Recorded as routes, and under level-up and items (FC-145, FC-146) |
| Serenity and Temptation window buttons | Serenity refuses outside a fight, with a message. Temptation was read |
| Combat tracker "open sheet" menu | Offered |
| Ship, news and level-up notices | Ship notices fail (FC-134). The others arrive once |
| Dragging a GM contact onto the map, token name sync, lightsaber light sync | Not verified |
| Onboarding prompt, feature tour, status effects, house rule feat grants | Not verified |
| About 100 talent actions on the Combat tab | Not examined; lower priority by the owner's choice |

The list covers what the audit could discover. It is not proof that nothing else exists.

## Part IV. Critical findings

{{p0count}} findings are P0: they stop ordinary play or destroy data. Every repair direction below is a **proposal**. None has been made.

{{p0sections}}

## Part V. Complete defect catalog

All {{fTotal}} findings, with none left out. Each ID links to its full record: expected and observed behavior, who is affected, where it fails, cause, source files, evidence, how to repeat it, related findings, a proposed direction and what is left to verify.

An ID is permanent. When a finding is repaired later, its record stays and gains a note saying what resolved it.

{{catalogTable}}

## Part VI. Application by application

Each section summarizes one sweep. The sweep reports hold the full test tables. Where nothing else is said, results are from the emulator.

### 1. Workbench

[Sweep report](application-sweeps/workbench.md)

| Category | Choose | Pay and save | Effect in play |
|---|---|---|---|
| Ranged weapons | Works | Works | None (FC-060, FC-122) |
| Melee weapons | Works; the first template was run | Works | None (FC-060, FC-122) |
| Lightsaber changes | An owned lightsaber cannot be selected (FC-124) | Not reached | Not reached |
| Armor | Works | Works | None (FC-060, FC-122) |
| General equipment | Works | Works | None seen (FC-060) |
| Lightsaber construction | Works | Works, 1,500 credits once | Attack crystals count after attuning; damage crystals do not (FC-123) |

- **Who may modify:** characters, followers, droids and NPCs behave alike. The GM installs gear modifications, and the form says their effects are not automated.
- **Stripping** gives the extra slot and never applies the drawback (FC-122).
- **Crystals that need a certain target** work: Hurikane against armor, Heart of the Guardian against a lit lightsaber.
- **Cancel** is free, a double press charges once, and removing an upgrade frees the slot without a refund.

{{app:Workbench}}

**What works.** Opening, choosing, paying once, saving, removing, building and attuning. **What fails.** Any effect of templates and stripping in play, damage crystals, and changing an owned lightsaber. **Partly there.** GM modifications are saved but left to the table. **Needs Foundry.** Live tests 17 and 18, and the mentor's text, whose letters appeared doubled in the emulator.

### 2. Shipyard

[Sweep report](application-sweeps/shipyard.md)

**Two engines exist.** The older customization engine sits behind the Shipyard screen. The newer installation service is the one published ships require. The screen was never moved to the new service, so it refuses published ships (FC-031).

| Area | Result |
|---|---|
| Published ships | Refused by the Shipyard. The ship sheet's own panel lists systems and refuses all of them (FC-079). The service, run directly, installs |
| Ships designed in the Store | Designed, approved, funded and created by running the steps directly; speed 0 (FC-127) |
| Vehicle types | One of each published kind sampled: 25 or 26 of 187 entries installable, at least 20 on the four types whose count was cut short, and none for speeder bikes and the wheel bike, which lack a published cost modifier |
| Installing | No screen completes it (FC-031, FC-066, FC-079) |
| Removing | Older engine: never removes, and can refund again and again on localhost (FC-135). Newer service: removes once, no refund |
| Ship weapons | Fire at a target on the map. Without a map they are refused and still announced as fired (FC-142) |
| Crew stations | Assigning crew and firing from a station work. Not repeated after an installation |
| Derived statistics | Older engine's systems change nothing (FC-126). The newer ones change the sheet, but attacks read a lower Reflex (FC-078) |
| Persistence | Crew, tanks and supplies are kept. Save on a published ship keeps nothing (FC-110) |

{{app:Shipyard}}

**What works.** Crew, stations, firing on a map, and the newer service underneath. **What fails.** Every on-screen installation, saving a published ship, fuel and added ammunition. **Partly there.** Store design creates a ship without speed. **Needs Foundry.** Live tests 8 and 19.

### 3. Character sheets

[Sweep report](application-sweeps/character-sheet.md)

- **Coverage:** one control of every kind on every visible tab, for characters, player droids, followers, minions and NPCs. GM-only droids were covered on four tabs and player-owned NPCs on three. About 330 fields on character, droid and NPC sheets were typed, saved and read back.
- **Shared parts:** all these sheets share one base. That is why FC-026 and FC-066 reach every actor type.
- **Drawing:** the clean-up filter drops repeated data (FC-026), and some boxes are never given their value (FC-035, FC-107, FC-128).
- **V13 windows:** several windows open empty (FC-057), one cannot open (FC-036), and some answer a click several times (FC-075).
- **Saving:** simultaneous changes are lost (FC-095), Reset loses items (FC-143), and dropped items are copied (FC-146).
- **A user who may only look** can change nothing, but still sees Add XP and Add Credits boxes, can open Level Up, and can post skill rolls as that character.

{{app:Character Sheet}}

**What works.** Tabs, almost all fields, hit points, conditions, credits, Force Points and skill rolls. **What fails.** Reset, the Biography after a reload, whatever FC-026 hides, and Minimize. **Partly there.** Controls lost in the redesign (FC-016) and Destiny (FC-009). **Needs Foundry.** Live tests 1, 4, 5, 9, 13 and 27.

### 4. Alchemy

[Sweep report](application-sweeps/alchemy.md)

| Workings | Result |
|---|---|
| Force and Dark Side talismans | Refused on purpose: no certified Force Point rule (FP-RD-003, FC-059) |
| Sith weapon, amulet, armor | A project is recorded and can never be completed (FC-129) |
| Cause Mutation | Recorded after a GM approval that the player can tick (FC-130) |
| Rapid Alchemy | Announced as active; the attack does not change (FC-139) |
| Focused talismans, specialist, Weapon Surge | Locked, because each needs an object nobody can finish today |

**A deliberate restriction is not a defect.** Refusing Force Points without a certified rule is the project's own decision. The defects are that no screen lets the GM decide, that finished projects cannot be completed, and that one press can run many times (FC-138).

{{app:Alchemy}}

**What works.** Opening, seeing why a working is locked, and recording a project. **What fails.** Every ending. **Partly there.** Approvals exist and are not checked. **Needs Foundry.** Live test 22.

### 5. Store

[Sweep report](application-sweeps/store.md)

| Area | Result |
|---|---|
| Weapons, armor, equipment | Paid once and delivered for characters, droids, followers and NPCs from Home |
| Droids | GM buys them. A player cannot (FC-027) |
| Custom droids | The GM route works when run directly. A player's request never arrives (FC-025) |
| Vehicles | Cannot be bought by anyone (FC-041) |
| Stock, discounts, markups | Discounts and markups work. Players cannot buy limited stock (FC-101) |
| Refunds | GM rollback works behind the crash in FC-038 |
| GM approval | Requests from players never arrive (FC-025) |
| Who pays, who receives | The open sheet's actor does both. No control lets one actor pay for another |
| **Follower Gear tab** | Opens an older window whose checkout leaves the screen as the cart grows (FC-073). This matches the owner's report and still has to be seen in Foundry |

{{app:Store}}

**What works.** Ordinary purchases from Home, prices, receipts, and protection against double presses. **What fails.** Vehicles, player droid purchases, approvals, limited stock, and the GM Store screen after one sale. **Partly there.** Selling, which works only with a changed permission. **Needs Foundry.** Live tests 6, 12, 14 and 21.

### 6. Droid Garage

[Sweep report](application-sweeps/droid-garage.md)

| Origin | Size saved | Systems offered of 112 |
|---|---|---|
| Heroic player droid (a record in that shape) | Given by the test | 43 |
| NPC droid (a record in that shape) | Given by the test | 45 |
| Published, dragged from the compendium | Blank where the Garage looks | 0 (FC-028) |
| Published, bought in the Store | Medium, always (FC-144) | 42 |
| Custom droid from the Store | The size chosen | 42 |

- **Size problem:** the published records carry no size, and the Store fills in Medium. The same droid is therefore refused or accepted depending on how it arrived.
- **On the sheet** no Garage button responds (FC-066). The offers above come from the engine, and no button opens the working separate window.
- **Installing** charges and saves. A sensor package changes Perception; armor and shields protect nothing (FC-076).
- **Removing** never works, and can refund repeatedly on localhost (FC-135).
- **A droid finished in character creation** does not exist yet (FC-051), so that origin could not be tested for real.

{{app:Droid Garage}}

**What works.** The engine underneath: eligibility, payment and saving. **What fails.** Every button on the sheet, removal, and protection. **Partly there.** Published droids, depending on how they arrived. **Needs Foundry.** Live tests 7 and 20.

### 7. Allies, factions, followers, minions and bases

[Sweep report](application-sweeps/allies-factions.md)

| Area | Tested and works | Fails or incomplete |
|---|---|---|
| Followers | GM creates; dismiss, rehire, level-up, unarmed attack in a fight | Player creation (FC-027); treated as unfinished on Home (FC-043); assigning an NPC (FC-131) |
| Minions | GM creates; Sync, dismiss, opening by the owner | Player creation (FC-027); a new minion has no weapon |
| Ownership | Kept through dismiss and rehire | No transfer control is shown for a normal follower |
| Factions | Add, notes, remove | Names are lost (FC-132) |
| Bases and organizations | Records and notes | Names are lost (FC-132). No cost, upgrade or benefit was found |
| Jobs | Submit, approve, first payment | Paid again on every press (FC-063); manual status (FC-140); faction standing stops halfway (FC-062) |
| Intel and contacts | Written, released and stored for the player | The card is not drawn (FC-026) |

{{app:Allies and factions}}

**What works.** GM-side creation, dismissing and rehiring, notes, messages, bulletins. **What fails.** Player-side creation, names, and jobs after the first payment. **Partly there.** Bases are records only. **Needs Foundry.** Live tests 2 and 23.

### 8. Atlas

[Sweep report](application-sweeps/atlas.md)

- **Finding it:** no tile, button or command opens it, for anyone (FC-010).
- **GM authoring:** creating, revealing, activating and hiding a location works from the Datapad. Missing parents are refused. Drafts for jobs and intel can be started from a location.
- **Player view, opened by the test:** shows known places, and no hidden place, GM note or hidden fact. Only one of two known places was drawn (FC-026).
- **Controls:** Pin, Reviewed, Attempt and Search do nothing (FC-133).
- **Secrecy beyond the screen** was not tested. Foundry world settings can usually be read by every client.

{{app:Atlas}}

**What works.** GM authoring and the filtering of hidden records. **What fails.** Opening it, and its buttons. **Partly there.** Links to jobs, intel and factions were only started. **Needs Foundry.** Live test 24.

### 9. Progression

[Sweep report](application-sweeps/progression.md)

| Path | Result |
|---|---|
| Heroic creation | Finishes. Near-Human cannot be built (FC-080) |
| NPC creation | Refused at the last step (FC-052) |
| Droid creation | Stops at Droid Systems (FC-051) |
| Follower creation | GM finishes, player cannot (FC-027) |
| Heroic level-up | Finishes, kept after a reload |
| NPC level-up | Cannot start (FC-072) |
| Droid level-up | Finishes |
| Follower advancement | Finishes, from the owner's level |
| Multiclass | Finishes: hero and droid |
| Prestige entry and second level | Finish. Unmet requirements are locked with the reason |

- **Legality:** level-up does not offer feats or talents the character cannot take. Dragging a class skips every check (FC-145).
- **Granted once?** Class features, feats and talents arrive once, except Improved Damage Threshold and Force Boon, whose rule counts twice (FC-141).
- **Used in play:** class levels change defenses, attacks and skills. A new weapon still cannot be drawn by a player (FC-002).
- **Interrupted:** creation resumes at the same step. A level-up starts over without a warning (FC-096).

{{app:Progression}}

**What works.** Heroic creation, level-up, multiclass and prestige. **What fails.** Droid and NPC creation, NPC level-up, Near-Human. **Partly there.** Adding a feat from the sheet freezes it (FC-099). **Needs Foundry.** Live tests 3, 25 and 26.

### Outside the nine applications

{{app:Combat}}

{{app:Force}}

{{app:Games}}

{{app:House rules}}

{{app:World utilities}}

## Part VII. Shared root causes

Owners named here come from the [V2 contracts](../../architecture/v2-contracts/A-global-invariants.md) and the Architecture Context Graph. The graph shows static links only. **Same fault** means one piece of code explains every finding listed. **Same pattern** means similar mistakes in separate places, so one repair does not settle them all.

{{causeSections}}

**No shared cause established:** {{noCause}}. Their individual causes, or the lack of one, are in the catalog.

The records also keep the 18 original cause groups (RC-1 to RC-18) at the end of the [catalog](lifecycle-defects.md#shared-causes).

**Do not repair these by adding a second authority.** Contract A-01 gives each fact one owner. In nearly every case the right owner already exists and is not being called.

## Part VIII. Data integrity and transaction safety

**Do not try these on real campaign actors:** Reset; dragging a class; removing a droid system; Distribute Credits more than once; typing in a blank Biography box; buying fuel or added ammunition; closing the browser during a purchase, sale, installation or level-up.

### Seen in the emulator

| Risk | Findings | In ordinary play |
|---|---|---|
| Permanent loss of inventory | FC-143 | A player presses Reset to start over and has an empty character of the same level |
| Text erased | FC-107 | A player sees an empty background, types a line, and the old story is gone |
| Progression damaged | FC-145 | A dropped class adds a level without hit points or choices, and base attack can fall |
| Duplicate levels | FC-145 | The same class dropped twice gives two levels |
| Duplicate items | FC-146 | One Medpac becomes two |
| Repeated payouts | FC-063 | A second press pays the whole party again |
| Repeated refunds | FC-135 | Credits rise with each Remove on the hosting computer, and the system stays |
| Failed purchase not undone | FC-070, FC-037, FC-081, FC-084 | The credits are gone on the hosting computer. On another computer they return, with an error |
| Interrupted transaction | FC-102, FC-106 | A lost connection leaves an item sold but not paid for, or credits paid and nothing delivered |
| Simultaneous changes lost | FC-095 | Two hits of 10 cost 10 hit points |
| Old owner keeps control | FC-117 | After a trade the seller can still use the ship |
| Doubled benefits | FC-141, FC-114 | Two feats count twice; active effects count twice after a reload |
| Repeated presses | FC-138, FC-075 | One press in Alchemy records several projects |
| Wrong ship and droid numbers | FC-078, FC-127, FC-144, FC-111 | Ships are hit too easily; a designed ship cannot move; a small droid is Medium |
| Approval bypassed | FC-130 | A player approves their own mutation project |

### Plausible, not shown

- Changing a follower's species deletes the old species items before adding the new ones, with nothing to undo it. Read only, so it is not a finding.
- Restoring a saved snapshot deletes before it recreates, then checks itself. Read only.
- Item and asset job rewards may repeat like credits (FC-063). Only credits and experience were repeated.
- Any other multi-step change could stop halfway like those in FC-106. Only a sample was interrupted.

### Checked and sound

- Two clients confirming one cart: charged and delivered once.
- Trades of credits or items between players, even with a cancel at the same moment.
- The newer ship installation service: removes once, and pays nothing back.
- Taking game stakes and paying the winner, also when settled twice at once.
- Follower dismissal and rehire.

## Part IX. Rules and compendium integrity

| Topic | Kind | What is known |
|---|---|---|
| Published NPC species | Data and reader | The species sits in another field than the reader uses. All 1,795 heroic, nonheroic and NPC records measured are affected (FC-024) |
| Published droid sizes | Missing data | None of 194 records has a size. The book census matches 99: 54 are not Medium. Another 14 name another size in their own text. 81 have no evidence matched |
| Medium by default | Implementation | The Store saves a guess as fact (FC-144). The GM import code has the same default; it was read, not run |
| Weapon identities | Deliberate gate | Natural and built-in weapons wait for certified identities (FC-008). Planned as WP7 |
| Lightsaber crystals | Implementation | Attack bonuses count, damage bonuses do not (FC-123) |
| Feats | Implementation | Two of 353 double their rule (FC-141) |
| Talents | Checked | None of 1,187 doubles. Whether each works in play was not certified |
| Prestige requirements | Restriction, working | Unmet requirements are locked with a reason |
| Starship weapons | Implementation | Refused without a map, against the policy of 2026-12-05 (FC-142). Refusing an attack without a target, or out of a forward mount's arc, is correct |
| House rules | Implementation | {{houseRules}} concern settings that nothing reads |
| Force techniques and secrets | Uncertified | Text only (FC-011). Table resolution would be valid once certified |
| Alchemy | Deliberate gate | Force Point spending waits for an owner ruling (FP-RD-003) |

### Restrictions that look deliberate

These are not counted as defects:

- Custom droids in the Store are for the GM.
- Prestige classes and talents stay locked, with the reason, until their requirements are met.
- GM modifications say their effects are not automated, and a failed check is left to the GM.
- A feat with unmet requirements can be dragged on, with a note. The code calls this its default mode.
- Force Points cannot be spent on talismans without a certified rule (FC-059 covers the missing GM decision).

### Open questions about sources

- The Viper probe droid is Large in the census (Core p. 202) and Medium in its own text. Not settled here.
- The 81 droids without evidence stay unknown. No size was invented.
- A Rapid Alchemy bonus and other printed values are quoted from the system's own text, not from a book.

No new rules question arose, so nothing was added to the [rules register](../swse-rules-decisions-pending.md).

## Part X. What works

These finished in the emulator. Each line proves only what it says: a hero leveling up says nothing about an NPC, and a purchase says nothing about the item in combat.

### Routes that finish on screen

{{workingRoutes}}

### Engine only

These worked when run directly. No screen completes them, so they are not finished activities:

{{engineRoutes}}

### Functions with no finding recorded against them

{{cleanFunctions}}

"Limits" says what was not shown. One apparent conflict: a faction made in the GM Datapad was created and kept, while a faction renamed on the Allies page loses its name (FC-132). They are different screens.

## Part XI. Corrected false positives

| First conclusion | What is true | Why it was wrong |
|---|---|---|
| The Dice Console posts duplicate cards | One card per roll | Its listeners do pile up on redraw (FC-075), so doubling was assumed before it was run |
| Prestige entry, then a second prestige level, fails | Both finish | The test character did not meet the requirements, or the script had not worked a control |
| Level-up blocks legal choices | Locked choices name the missing requirement | A restriction was read as a dead control |
| Released intel never reaches the player | It is stored and counted; only the card is missing (FC-026) | The test looked for the card, and had used the wrong Home control |
| A published ship has no weapons | Its weapons fire | The test ship skipped a step Foundry runs on creation |
| Raw ship files behave like published ships | Only ships with the publication stamp do | The repository files lack the stamp that the release build adds |
| Installed ship weapons fail and published ones work | Both need a map (FC-142) | The two were first tested in different situations |
| Block, the modification form, the job tabs and New Skill Challenge do nothing | All four respond | A confirmation, a hidden tab or a form was missed |
| The Job Board buttons are dead | They work; the service behind them fails (FC-140) | The button had been pressed while hidden |
| Seven canvas tools do nothing | They are never offered (FC-067) | Read from code that is switched off |
| `WelcomeDialog` cannot be reached | It opens at start-up | The launcher was missed in phase 1 |
| Level-up is always blocked by two setting values | Only when started without an open sheet (FC-004) | Only one way in had been read |
| Published droids can never take a system | They can after a Store purchase | Only the compendium route had been tested |
| A follower's armor does nothing | Its level already gives more than that armor | The higher bonus is used, as intended |
| The GM's markup is ignored | Markups and discounts work: a 15 credit club cost 23 at 50% | Suspected before a purchase had been made with a markup set |
| The 5,000 credit approval threshold is broken | It is off until another setting is switched on | A default was read as a fault |
| Every removal of a system refunds repeatedly | Only the droid engine and the older ship engine | Assumed from one engine |
| Alchemy's duplicate projects came from the emulator | The window really repeats a click (FC-138) | Corrected the other way: a real defect had been dismissed |
| Talisman refusals are engine failures | A deliberate rule gate (FP-RD-003) | A restriction was read as a failure |

## Part XII. Limits of the coverage

- **No live certification.** 0 of {{fnTotal}} functions have been seen in Foundry V13.
- **Samples, not everything.** Most runs used a few characters at levels 1 to 12 and a selection of published items, NPCs, droids and ships.
- **Droid sizes:** 81 of 194 have no evidence matched.
- **Item combinations:** each upgrade was tried mostly alone. Melee templates other than the first were not used in combat.
- **Feats and talents** were compared for doubled rules, not certified one by one. The two doubled feats were not picked in character creation.
- **Behind another defect:** anything a finished player-built droid would do (FC-051), the rest of the shield rules (FC-083), approving a fuel purchase (FC-084), and the Shipyard's mount dialog (FC-031).
- **Screen and engine:** {{engineTotal}} routes were run only on the engine.
- **Initiative** for followers, NPCs and ships through Foundry's own tracker was not run.
- **Dragging** was simulated with the item's identifier, not a mouse.
- **Permissions, sockets, map and window sizes** are imitated.
- **More than two players, delegated control and long sessions** were not tested.
- **Lost connections** were tested on a sample of changes.
- **House rules** were switched one at a time, never in combination.
- **Two leads were not confirmed:** the Dodge house rule granted nothing, and renaming an actor did not rename its token.

**This audit does not certify the system as functional.** It says what failed, what finished, and under which conditions.

## Part XIII. Proposed repair strategy

**A proposal only. No repair is authorized, and no branch exists for one.** Severity alone does not set the order: some P1 work has to come first because P0 repairs depend on it.

{{workstreams}}

### Suggested order

1. **WS-1** first, because every later change is saved through it, and testing repairs on a system that loses data is unsafe.
2. **WS-2** next. One request route serves drawing, damage, approvals, stock and new actors.
3. **WS-3**, because many later repairs cannot be seen until the screens draw everything.
4. **WS-5** before WS-4: mechanics need correct data.
5. **WS-4**, then **WS-6**.
6. **WS-7** and **WS-8** last, after the owner decides what to keep.

After each step, repeat the live tests of its findings and add the result to the catalog.

## Part XIV. Live Foundry V13 campaign

The [live test plan](lifecycle-live-test-plan.md) has {{liveCount}} full tests in one order: data at risk, then what stops ordinary play, then one workflow per application. Each gives the fixture, role, starting state, steps, correct behavior, emulator result, evidence, reload check, and when to record pass, fail or blocked. Shorter checks for the remaining findings follow. The [route checklist](contextual-live-test-checklist.md) and the [activity checklist](player-journey-live-test-plan.md) point back to the same numbers.

**Before starting**

1. Back up the world, then make a separate test world. Use copies of actors.
2. Turn other modules off, except one that a test asks for.
3. Use one GM and one player with default player permissions, on two computers if possible.
4. Open the browser console (F12) on both.
5. Write down the Foundry version, the system version and the date.

{{liveTable}}

## Part XV. Conclusions

1. **Can SWSE support complete player journeys?** Some. {{jAll}} of {{jTotal}} activities finish by every recorded route and {{jSome}} more by at least one. {{jNone}} finish by none, and {{jNoUi}} have no control at all.
2. **What is demonstrably incomplete?** Player weapon attacks, damage from players to others, GM approvals, vehicle purchases, droid and ship modification, droid and NPC creation, Alchemy, faction jobs, the Atlas and Destiny.
3. **What hurts play most?** FC-002 and FC-024 stop armed combat. FC-026 hides controls on every sheet. FC-001 locks damage. FC-143 destroys inventories.
4. **What comes from shared architecture?** The missing route to the GM, the clean-up filter, the replaced button wiring, saves in several steps, and values without a reader. Together they explain most P0 and P1 findings.
5. **What already works?** Heroic creation and advancement, ordinary purchases, trades between players, messages, skill rolls, many Force powers, crew, and most sheet fields.
6. **How far can the emulator be trusted?** Well, for code that fails on its own: it runs the real modules. Less, for anything that depends on Foundry: permissions, windows, the map, timing between computers. Several first conclusions were wrong and were corrected.
7. **What remains for Foundry?** Every finding needs one look. Tests 1 to 16 come first.
8. **What should developers know first?** Repair shared causes, not single symptoms. Use the owner that already exists. Do not trust a test that reads source text; run the handler. Retest every way in, because one working route proves nothing about the others.

Nothing has been repaired. This report is the baseline against which repairs can be measured.
