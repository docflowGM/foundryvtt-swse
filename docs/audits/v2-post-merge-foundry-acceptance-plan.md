# V2 Post-Merge Foundry Acceptance Plan (generated)

Generated from `docs/audits/post-merge-foundry-acceptance-register.md`. **Do not run before the PR is reviewed and merged**; owner policy places all live Foundry V13 testing after merge. Offline results elsewhere in this operation never substitute for these checks.

Order of play: (1) world load with no console errors; (2) character sheets for every actor type; (3) progression (chargen + level-up); (4) combat and Force; (5) vehicles, droids, followers; (6) Games, Holocom, store; (7) two-client multiplayer for every item marked cross-client.

## Character sheets and progression

- [ ] **F-EQP-001** (commit f57882e7c): Create/edit/toggle/delete an ActiveEffect on an OWNED item and on an UNOWNED world item; the owner's derived values update for the owned case
- [ ] **F-ACT-001** (commit 475c3b8cf): Rage start/tick/end, skill state writes and missing-prereq tracking still work (ActorEngine now resolved late)
- [ ] **F-PRG-013** (commit (batch 2)): Datapad registration prompt: "No" is remembered per user and per actor; an earlier "No" still counts
- [ ] **F-TAL-001** (commit 61dbd8534): Force Adept Attune Weapon / Empower Weapon on an owned weapon: attack +1 / extra die applies; a newly owned talent receives talentMeta
- [ ] **F-FRC-004** (commit b89ca8959): Using a dark-side Force power and failing a Force power use each raise the Dark Side Score by 1 and append one log entry
- [ ] **F-UIS-006** (commit bf533c7de): Item dialog prerequisite Met/Unmet matches the progression step for the same actor (ability, class level, BAB, feat, talent, skill)
- [ ] **F-UIS-005** (commit bf533c7de): Defense tooltips show the derived total; an unprepared actor shows "unavailable"
- [ ] **F-TAL-003** (commit d65021026): Master Advisor: the aided ally receives the temporary Force Point when their NEXT turn ends; ALSO verify at table which combatant combat.combatant names inside combatTurn for Sith Affliction and Lightsaber Block/Deflect resets
- [ ] **F-FRC-007** (commit d120ea71c): Illusion, Link, Telepathic Link, Suppress Force, Aversion and Force Flow prompts open and resolve from the sheet and macros
- [ ] **F-DAT-001** (commit 4ab41465a): BAB-gated feats, talents and prestige classes on an existing character evaluate the same as before for correctly-derived actors

## Combat, Force and talents

- [ ] **F-CMB-011** (commit ca3c795fb): Combat tab action gating and hidden-defense scrub in roll dialogs still apply (single render hook)
- [ ] **F-CMB-009** (commit 287e5b744): Grapple, full-attack, damage and skill/species reroll chat cards show their dice and flavor, spoken by the right actor

## Vehicles, droids and followers

- [ ] **F-VEH-010** (commit c1b836f3c): Starship Tactics maneuver count uses species/enhancement-adjusted Wisdom

## Games, Holocom and store

- [ ] **Pazaak AI (phases C–F)** (commit 689108971): Medium/Hard/Grandmaster seats take turns without client stalls; GM-controlled seat never acted for; reload mid-set
- [ ] **F-STO-006** (commit (batch 1)): Store "save for later" persists and survives reload
- [ ] **F-GAM-006** (commit 98421a54b): Play two tables at once and move/act on both quickly: neither session loses state; look at world-setting size after a long campaign

## World and settings

- [ ] **F-INF-003** (commit d65021026): World loads with every setting present once (theme picker, dark-side max multiplier, store approval, suite reselection)
- [ ] **F-GAL-007** (commit ff5e3c296): Two GMs editing the location registry at once, and a library import during an edit: no record lost on one client (cross-GM still last-write-wins)

## Findings still carrying `foundryAcceptance: NOT_RUN` in the tracker

274 findings (every implemented finding that touches runtime behavior). The checklist above lists the targeted checks; anything not listed there needs only the general world-load and sheet smoke pass.
