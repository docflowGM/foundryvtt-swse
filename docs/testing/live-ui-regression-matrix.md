# Live UI regression matrix (Foundry v13 and v14)

Owner direction, 2026-12-23: a feature is finished when a player can complete its whole path in Foundry, not when CI is green.

## Levels
- **L1 Code:** logic and data contracts pass in the automated suite.
- **L2 Integration:** the real templates and production styles were rendered in a browser and used as a player would.
- **L3 Live:** a GM **and** an ordinary player completed open → interact → confirm or cancel → persist → reopen in that Foundry version.

Only L3 closes a row. "No" means not tested, never "assumed fine". Record a result as date, system version, role and outcome. A failed run
stays in the row until a later run passes.

## Matrix

| Workflow | L1 | L2 | v13 GM | v13 player | v14 GM | v14 player | Steps, evidence |
|---|---|---|---|---|---|---|---|
| Sheet open with a follower owner stays quiet for 30 s | Yes | No | No | No | No | No | Was a render storm (Kira, 2026-12-22); fixed in #1288, not re-run live |
| Dice Console: canvas button | Yes | Icon only | No | No | No | No | `docs/audits/command-dice-foundry-acceptance.md` D1 |
| Dice Console: docked chat button | Yes | Icon only | No | No | No | No | D1 |
| Dice Console: `/dice` opens it | Yes | n/a | No | No | No | No | Owner saw it open on 2026-12-23; version and role not recorded |
| Dice Console: roll, card, visibility | Yes | Window layout | No | No | No | No | D2 to D5 |
| Lightsaber: build, attune, reopen, attack | Yes | No | No | No | No | No | Attunement failed live (`not_builder`); fixed in #1289, not re-run. Also close the attunement window and reopen it from Gear → Attune |
| Compendiums: all 68 present, Feats 353, opened by a player | Release zip | n/a | No | No | No | No | v5.0.0 zip shipped none; `docs/INSTALL_AND_UPDATE.md` |
| Character creation, each base class, to a finished sheet | Yes | No | No | No | No | No | |
| Level-up twice in a row, then multiclass | Yes | No | No | No | No | No | |
| Background change on a finished character | Yes | No | No | No | No | No | |
| Gear: equip, draw, attack from the hand, stow, reload | Yes | No | No | No | No | No | |
| Attack, damage, Unarmed Strike, Grapple without a target | Yes | No | No | No | No | No | |
| Initiative, including Take 10 | Yes | No | No | No | No | No | v14 warning seen live; fixed in #1262, not re-run |
| Force Point spend and recovery | Yes | No | No | No | No | No | |
| Store: buy, sell, vehicles listed | Yes | No | No | No | No | No | Vehicles were missing live |
| Follower: create, link, dismiss, refill the slot | Yes | No | No | No | No | No | Creation failed live; not re-run |
| Workbench: install and remove a modification | Partly | No | No | No | No | No | Most modifications only record that they are installed |
| Datapad: Talent step, Mentor Survey, Mentor Notes | Yes | No | No | No | No | No | |
| Player draws a weapon from the Gear tab, attacks, stows it | No | No | No | No | No | No | FC-002: refused for players in code; GM path only |
| Apply Damage: once with no token selected, then again with one selected | No | No | No | No | No | No | FC-001: the second click is refused (reproduced offline) |
| Apply Damage: player clicks on an enemy they do not own, then the GM clicks | No | No | No | No | No | No | FC-001 and FC-003 |
| A player's Force power, grapple or healing talent changes another person's actor | No | No | No | No | No | No | FC-003: suspected permission failure |
| Mentor app: change mentor, open topics, answer and retake the survey | No | No | No | No | No | No | FC-006: eight controls have no listener |
| Token HUD Combat Action Browser: use any action | No | No | No | No | No | No | FC-005: fails in code |
| Player sees Fight Defensively, Full Defense, active game tables and job cards | No | Emulator | No | No | No | No | FC-026; `docs/audits/functional-coverage/lifecycle-live-test-plan.md` |
| GM draws and fires a published NPC's own weapon | No | Emulator | No | No | No | No | FC-024; `docs/audits/functional-coverage/lifecycle-live-test-plan.md` |
| Player's sale request reaches the GM and is paid | No | Emulator | No | No | No | No | FC-025; `docs/audits/functional-coverage/lifecycle-live-test-plan.md` |
| Player builds a follower to the end | No | Emulator | No | No | No | No | FC-027; `docs/audits/functional-coverage/lifecycle-live-test-plan.md` |
| Follower Gear > Store checks out at a small window size | No | Emulator | No | No | No | No | FC-042; `docs/audits/functional-coverage/lifecycle-live-test-plan.md` |
| A second click on a job payout pays nothing more | No | Emulator | No | No | No | No | FC-063; `docs/audits/functional-coverage/lifecycle-live-test-plan.md` |
| Home > Asset Bay, Shipyard and Garage: Open Sheet and Modify work | No | Emulator | No | No | No | No | FC-066; `docs/audits/functional-coverage/lifecycle-live-test-plan.md` |
| A Workbench weapon template changes the attack, damage or draw | No | Emulator | No | No | No | No | FC-060; `docs/audits/functional-coverage/lifecycle-live-test-plan.md` |
| GM imports an NPC from the actor sidebar | No | Emulator | No | No | No | No | FC-061; `docs/audits/functional-coverage/lifecycle-live-test-plan.md` |
| Player opens a secret note from the GM | No | Emulator | No | No | No | No | FC-058; `docs/audits/functional-coverage/lifecycle-live-test-plan.md` |

FC numbers refer to `docs/audits/functional-coverage/README.md`, which lists every function and its offline evidence.

L2 is marked "No" where this session has no recorded browser run; earlier runs can be added with their evidence.

## Rule for renders
A render never writes to a document or a world setting. Repairs run on a real change or once at load. An exception needs a bound that stops it,
and an entry with that reason in `tools/architecture-census/render-write-reviewed.mjs`.
`node tools/architecture-census/render-write-audit.mjs` checks this in CI. It is static, so row 1 is still needed.
