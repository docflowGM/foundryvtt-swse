# Post-1294 current-state reconciliation ledger (FC-001 to FC-146)

Baseline: `origin/main` 39fc9f50 (2026-12-29). Original audit (`functional-registry.json`, audited commit ffddb35) is **unchanged**; this file is a separate current-state view.

**Nothing here is RESOLVED_LIVE.** The audit certified 0 functions live and no Foundry probe results exist yet. A row without `*` was retraced: I ran the cited test at this baseline or read current source. A row with `*` carries the audit baseline forward and has NOT been re-traced.

## Totals (derived from the rows below)

| Status | Count | P0 | P1 | P2 | P3 |
|---|---|---|---|---|---|
| RESOLVED_LIVE | 0 | 0 | 0 | 0 | 0 |
| RESOLVED_OFFLINE | 38 | 1 | 18 | 15 | 4 |
| PARTIALLY_RESOLVED | 5 | 2 | 1 | 2 | 0 |
| OPEN | 21 | 1 | 10 | 8 | 2 |
| BLOCKED | 55 | 3 | 19 | 29 | 4 |
| UNPROVEN | 4 | 0 | 2 | 1 | 1 |
| INTENTIONALLY_DEFERRED | 23 | 0 | 1 | 14 | 8 |
| **Total** | 146 | | | | |

Status meanings: RESOLVED_OFFLINE = fix merged on main with a passing test, live check pending. BLOCKED = needs an owner decision, protected-contract amendment, or live probe result before repair. OPEN = repairable but not authorized or not started. UNPROVEN = audit evidence only "suspected" or mechanism unconfirmed. INTENTIONALLY_DEFERRED = owner deferral or owner ruling.

## Evidence quality of RESOLVED_OFFLINE rows

executes code: 29, source-text only: 6, static checker: 3. Source-text rows (FC-114, FC-107/128/035/103/112) assert that strings exist in files; they repeat audit root cause RC-6 and prove less than the status suggests.

## Ledger

| ID | Sev | Title | Status | Fixing PR(s) | Evidence | Dependency | Note |
|---|---|---|---|---|---|---|---|
| FC-001 | P0 | A failed "Apply Damage" click locks that damage for everyone | OPEN | - | source: chat-interaction-bridge.js still calls recordDamageApplicationReceipt un | AMEND (protected) | Verified still present on main 39fc9f50. FC-001 draft amendment exists; protected files (chat-interaction-bridge, damage-system). |
| FC-002 | P0 | Players cannot draw, stow or ready a weapon, so they cannot attack wit | BLOCKED * | - | n/a | WP-41 | Player-to-GM request route. WP-41; carrier choice gated on probes P5/P6 and WP-23. |
| FC-003 | P1 | Player actions that change someone else's actor have no GM relay | BLOCKED * | - | n/a | WP-41 | Player-to-GM request route. WP-41; carrier choice gated on probes P5/P6 and WP-23. |
| FC-004 | P2 | Two choices of a visible world setting block level-up when no sheet is | RESOLVED_OFFLINE | #1296 a1a1236b | executes production code (tests/wp05) |  | Level Up opens without a sheet; dead rollout modes retired. |
| FC-005 | P1 | The Token HUD Combat Action Browser fails on every action | OPEN * | - | n/a | AMEND (partly protected) | Combat tab dispatch (WP-25); sheet-only part is unprotected and could be done, protected part needs amendment. |
| FC-006 | P1 | Eight buttons in the Mentor app do nothing | RESOLVED_OFFLINE | #1316 e4a2f56d | executes production code (tests/shell-mentor-and-directory-controls) |  | Mentor, droid conversion, directory controls restored. |
| FC-007 | P1 | Converting a stock droid to a playable droid has no button | RESOLVED_OFFLINE | #1316 e4a2f56d | executes production code (tests/shell-mentor-and-directory-controls) |  | Mentor, droid conversion, directory controls restored. |
| FC-008 | P1 | Natural weapons and integrated weapon items can never attack | BLOCKED * | - | n/a | D9 rulings | Equipment rules (D9) or ModifierEngine amendment (protected); rules decisions belong to owner. 040 sits in WP-20 with 122/060. |
| FC-009 | P1 | Destiny Points cannot be spent for most of their effects | INTENTIONALLY_DEFERRED * | Plan section 4 deferral | n/a |  | Owner decision (D13: implement or stop offering) or feat/talent pause. Several are rules content. |
| FC-010 | P1 | Players cannot open the Atlas | BLOCKED * | - | n/a | NEW-6 | Player Atlas tile gated on NEW-6 confidentiality stance and probes P1/P2. |
| FC-011 | P2 | Most Force techniques and all Force secrets are text only | INTENTIONALLY_DEFERRED * | Plan section 4 deferral | n/a |  | Owner decision (D13: implement or stop offering) or feat/talent pause. Several are rules content. |
| FC-012 | P2 | Sith Poison never recurs when a Force Point is spent | OPEN * | - | n/a |  |  |
| FC-013 | P2 | The "Feint Skill" house rule has no effect | BLOCKED * | - | n/a | D13 | House-rule honesty: implement or stop offering (D13). |
| FC-014 | P2 | Other house rules that nothing reads | BLOCKED * | - | n/a | D13 | House-rule honesty: implement or stop offering (D13). |
| FC-015 | P2 | Visible settings with no effect | BLOCKED * | - | n/a | D13 | House-rule honesty: implement or stop offering (D13). |
| FC-016 | P2 | Character sheet controls lost in the redesign | PARTIALLY_RESOLVED | #1316 e4a2f56d; #1321 6c726d0b | executes production code |  | Languages and feat-choice reopen restored. Temp HP, Destiny Points, change-background were read from templates only (not confirmed rendering/saving). |
| FC-017 | P2 | Most chat commands are announced but unavailable | INTENTIONALLY_DEFERRED * | Plan section 4 deferral | n/a |  | Owner decision (D13: implement or stop offering) or feat/talent pause. Several are rules content. |
| FC-018 | P2 | The vehicle importer has no launcher | INTENTIONALLY_DEFERRED * | Plan section 4 deferral | n/a |  | Owner decision (D13: implement or stop offering) or feat/talent pause. Several are rules content. |
| FC-019 | P3 | Older apps with no launcher | INTENTIONALLY_DEFERRED * | Plan section 4 deferral | n/a |  | Owner decision (D13: implement or stop offering) or feat/talent pause. Several are rules content. |
| FC-020 | P3 | Credit grants post no chat receipt | INTENTIONALLY_DEFERRED * | Doc ruling 2026-12-28 18:33Z | n/a |  | Not a defect per owner ruling. Optional cleanup of unused swseCreditGrantComplete listener not authorized. |
| FC-021 | P3 | Store Dashboard filters and column sorting do nothing | BLOCKED * | - | n/a | D8 | Store routing needs D8.1 (retire older Store). |
| FC-022 | P3 | Mentor and combat advice wait for events that never come | INTENTIONALLY_DEFERRED * | Plan section 4 deferral | n/a |  | Owner decision (D13: implement or stop offering) or feat/talent pause. Several are rules content. |
| FC-023 | P3 | The Customization Bay cannot save a draft, ask for approval or send a  | INTENTIONALLY_DEFERRED * | Plan section 4 deferral | n/a |  | Owner decision (D13: implement or stop offering) or feat/talent pause. Several are rules content. |
| FC-024 | P0 | No published NPC can draw or fire its weapons, even for the GM | PARTIALLY_RESOLVED | #1304 a92086f1; #1319 cca63e81 | executes production code (tests/fc024, eq1) |  | Weapon-readiness species fallback + 22 species records repaired. 22 malformed species records and the wider EQ-1 population remain unrepaired by design. |
| FC-025 | P0 | Player requests for GM approval never reach the GM | BLOCKED * | - | n/a | WP-41 | Player-to-GM request route. WP-41; carrier choice gated on probes P5/P6 and WP-23. |
| FC-026 | P0 | The sheet drops anything its data mentions twice, so buttons and lists | RESOLVED_OFFLINE | #1299 5f8ef0cb | executes production code (tests/shell-wp09) |  | Sanitizer drops only true cycles. |
| FC-027 | P1 | Players cannot finish anything that creates an actor: buying a droid,  | BLOCKED * | - | n/a | WP-41 | Player-to-GM request route. WP-41; carrier choice gated on probes P5/P6 and WP-23. |
| FC-028 | P1 | Published droids have no size, no usable weapons and no installable sy | PARTIALLY_RESOLVED | #1323 39fc9f50 | executes production code (tests/stock-droid-size-sourcing) |  | 171/194 stock droids sized from books; 23 stay unresolved and fail closed per Doc. NOT done: Store/sheet "Size Unresolved" disclosure, GM override record, EncumbranceEngine medium fallback (protected-adjacent). Store may still gue |
| FC-029 | P1 | A player's damaging Force power is spent but the target takes nothing | OPEN | - | source: chat-interaction-bridge.js still calls recordDamageApplicationReceipt un | AMEND (protected) | Verified still present on main 39fc9f50. FC-001 draft amendment exists; protected files (chat-interaction-bridge, damage-system). |
| FC-030 | P1 | Vehicle turn, order, maneuver, power and repair buttons do nothing whe | OPEN * | - | n/a |  | Open on audit baseline; not re-traced on current main. Fix path touches protected combat/roll/derived files or needs live-first confirmation (see WP). |
| FC-031 | P1 | The Shipyard refuses published ships with a raw error code | BLOCKED * | - | n/a | D12 | Shipyard/vehicle path (WP-21/22/45) needs D12 decisions; combat routes protected. |
| FC-032 | P2 | Save on a published vehicle may be refused as hit point drift | UNPROVEN * | - | n/a |  | Audit evidence was "suspected"; not reproduced. |
| FC-033 | P1 | Many Combat tab actions fail or roll something unrelated | OPEN * | - | n/a | AMEND (partly protected) | Combat tab dispatch (WP-25); sheet-only part is unprotected and could be done, protected part needs amendment. |
| FC-034 | P1 | Activating a combat feature uses a Foundry call that no longer exists | UNPROVEN * | - | n/a | live | WP-49 live-first v13 API item. |
| FC-035 | P2 | The NPC sheet header shows an empty name field | RESOLVED_OFFLINE | #1301 10f8075d | source-text assertions only (tests/shell-wp11) |  | Template variables now supplied. PR body: FC-128 cause was probable. Rendering unproven. |
| FC-036 | P2 | The theme picker cannot open | RESOLVED_OFFLINE | #1309 60980571 | static checker (tests/wp08 + check-appv2-declarations) |  | 21 windows given PARTS; Import NPC dialogs rebuilt. Static proof of declaration, not of rendering. |
| FC-037 | P1 | When a multi-step change fails, the undo fails too | BLOCKED * | - | n/a | WP-23 | Mutation-safety root cause (rollback, payload shape, per-actor queue, pending-settlement). WP-23/24 design only; implementation unauthorized pending live probes. |
| FC-038 | P1 | The GM Store screen crashes after the first sale | RESOLVED_OFFLINE | #1308 aef45f17 | executes production code (tests/wp01) |  | Helper/undefined-name fixes; no-undef and helper CI checks baselined (44 known entries remain). |
| FC-039 | P2 | GM Approvals says the queue is clear while a sale waits | OPEN * | - | n/a |  | Open on audit baseline; not re-traced on current main. |
| FC-040 | P2 | The Workbench reports success when nothing was chosen | BLOCKED * | - | n/a | D9 rulings | Equipment rules (D9) or ModifierEngine amendment (protected); rules decisions belong to owner. 040 sits in WP-20 with 122/060. |
| FC-041 | P1 | Vehicles are listed in the Store but cannot be bought | BLOCKED * | - | n/a | D8 | Vehicle purchase: whose credits is a D8 decision. |
| FC-042 | P2 | Two different Stores open depending on the button | BLOCKED * | - | n/a | D8 | Store routing needs D8.1 (retire older Store). |
| FC-043 | P2 | Followers are treated as unfinished characters on Home | BLOCKED * | #1322 untouched | n/a | D11 | Followers lane undecided by owner (D11 part 2). |
| FC-044 | P2 | Players cannot send credits to the GM or an NPC | INTENTIONALLY_DEFERRED * | Doc deferral (Wave 2 scope) | n/a |  | Deferred by owner; 044/065 await NEW-6, others unscheduled. |
| FC-045 | P2 | GM rest buttons heal nobody by default | OPEN * | - | n/a |  | Open on audit baseline; not re-traced on current main. |
| FC-046 | P3 | Placeholder text reaches players | INTENTIONALLY_DEFERRED * | Doc deferral (Wave 2 scope) | n/a |  | Deferred by owner; 044/065 await NEW-6, others unscheduled. |
| FC-047 | P3 | A feat can be picked that has no legal choice to finish it | INTENTIONALLY_DEFERRED * | Plan section 4 deferral | n/a |  | Owner decision (D13: implement or stop offering) or feat/talent pause. Several are rules content. |
| FC-048 | P2 | A player cannot recover Force powers by resting, and cannot ask for it | BLOCKED * | - | n/a | WP-41 | Player-to-GM request route. WP-41; carrier choice gated on probes P5/P6 and WP-23. |
| FC-049 | P3 | The sidebar Store with no actor always says a purchase is in progress | UNPROVEN * | - | n/a |  | Audit evidence was "suspected"; not reproduced. |
| FC-050 | P2 | The actor directory never gets its NPC creation buttons | RESOLVED_OFFLINE | #1316 e4a2f56d | executes production code (tests/shell-mentor-and-directory-controls) |  | Mentor, droid conversion, directory controls restored. |
| FC-051 | P1 | Droid character creation stops at Droid Systems | OPEN * | - | n/a |  | Droid creation stops at Droid Systems; PR #1323 explicitly did NOT clear it. |
| FC-052 | P2 | The NPC character creation tile runs the whole heroic creation and the | RESOLVED_OFFLINE | #1322 aef2561d | tests/npc-creation-entry-route (shim-loaded) and npc-v2-convergence |  | NPC creation uses one entry resolver, never heroic lane. Followers (FC-043) untouched. |
| FC-053 | P3 | Roll cards show "DC null", "DC ?" and raw markup | OPEN * | - | n/a |  | WP-27; 093 and 053 are in unprotected files, 087 in protected scripts/rolls/**. |
| FC-054 | P2 | A player cannot recover starship maneuvers by resting | BLOCKED * | - | n/a | WP-41 | Player-to-GM request route. WP-41; carrier choice gated on probes P5/P6 and WP-23. |
| FC-055 | P2 | The maneuver picker accepts more maneuvers than allowed | INTENTIONALLY_DEFERRED * | Doc deferral (Wave 2 scope) | n/a |  | Deferred by owner; 044/065 await NEW-6, others unscheduled. |
| FC-056 | P2 | Sabacc locks up after a player stands or passes | BLOCKED * | - | n/a | WP-41/23 | Game stakes need WP-41/WP-23; Sabacc lock (056) grouped with it. |
| FC-057 | P2 | Several windows open empty | RESOLVED_OFFLINE | #1309 60980571 | static checker (tests/wp08 + check-appv2-declarations) |  | 21 windows given PARTS; Import NPC dialogs rebuilt. Static proof of declaration, not of rendering. |
| FC-058 | P1 | A player cannot read a secret note | RESOLVED_OFFLINE | #1317 c5d43503 | executes production code (tests/holonet-secret-note) |  | Secret note renders as a note, not a divider. |
| FC-059 | P2 | Force alchemy is refused, and no screen can approve it | BLOCKED * | - | n/a | WP-41 | GM approval record design (WP-42) needs authenticated route first. |
| FC-060 | P1 | Paid Workbench templates and gear modifications change nothing in play | BLOCKED * | - | n/a | D9 rulings | Equipment rules (D9) or ModifierEngine amendment (protected); rules decisions belong to owner. 040 sits in WP-20 with 122/060. |
| FC-061 | P1 | Import NPC always fails with an error | RESOLVED_OFFLINE | #1309 60980571 | static checker (tests/wp08 + check-appv2-declarations) |  | 21 windows given PARTS; Import NPC dialogs rebuilt. Static proof of declaration, not of rendering. |
| FC-062 | P1 | Closing a job tied to a faction fails half way | RESOLVED_OFFLINE | #1310 462048f0 | executes production code (tests/wp02a) |  | Job faction sync and GM status override. |
| FC-063 | P0 | Every click on a job payout pays the full amount again | BLOCKED * | #1302 (draft, HELD) | n/a | WP-23 | Job payout can repeat. Settlement held until WP-23 guarantees implemented (Doc, 2026-12-29 02:40Z). |
| FC-064 | P2 | GM Store category and rarity switches do not save | RESOLVED_OFFLINE | #1308 aef45f17 | executes production code (tests/wp01) |  | Helper/undefined-name fixes; no-undef and helper CI checks baselined (44 known entries remain). |
| FC-065 | P2 | Intel is reported as released to players who cannot see it | INTENTIONALLY_DEFERRED * | Doc deferral (Wave 2 scope) | n/a |  | Deferred by owner; 044/065 await NEW-6, others unscheduled. |
| FC-066 | P1 | The full codebreaker, the Asset Bay, the Droid Garage and the Shipyard | RESOLVED_OFFLINE | #1312 88d59372 | executes production code (tests/shell-wp10 drives real _wireShellEvents) |  | Single wiring authority. FC-010 (player Atlas tile) not addressed. |
| FC-067 | P3 | Seven planned canvas tools are switched off | INTENTIONALLY_DEFERRED * | Plan section 4 deferral | n/a |  | Owner decision (D13: implement or stop offering) or feat/talent pause. Several are rules content. |
| FC-068 | P2 | Twelve typed commands were never switched on | INTENTIONALLY_DEFERRED * | Plan section 4 deferral | n/a |  | Owner decision (D13: implement or stop offering) or feat/talent pause. Several are rules content. |
| FC-069 | P3 | Firing a torpedo at a character shows only an internal code | BLOCKED * | - | n/a | D12 | Shipyard/vehicle path (WP-21/22/45) needs D12 decisions; combat routes protected. |
| FC-070 | P1 | Undoing a failed transaction does not restore the actor | BLOCKED * | - | n/a | WP-23 | Mutation-safety root cause (rollback, payload shape, per-actor queue, pending-settlement). WP-23/24 design only; implementation unauthorized pending live probes. |
| FC-071 | P2 | An attack can be rerolled again and again with one use of a feat | INTENTIONALLY_DEFERRED * | Plan section 4 deferral | n/a |  | Owner decision (D13: implement or stop offering) or feat/talent pause. Several are rules content. |
| FC-072 | P1 | NPC Level-Up, and any level-up started without an open sheet, cannot s | RESOLVED_OFFLINE | #1296 a1a1236b | executes production code (tests/wp05) |  | Level Up opens without a sheet; dead rollout modes retired. |
| FC-073 | P1 | The older Store window can push Proceed to Checkout off the screen | BLOCKED * | - | n/a | D8 | Store routing needs D8.1 (retire older Store). |
| FC-074 | P2 | Custom Tree on the Talents tab does nothing, or uses the wrong charact | INTENTIONALLY_DEFERRED * | Doc deferral (Wave 2 scope) | n/a |  | Deferred by owner; 044/065 await NEW-6, others unscheduled. |
| FC-075 | P2 | Some windows answer one click several times after redrawing | RESOLVED_OFFLINE | #1307 8fefbf54 | executes production code (tests/appv2-render-listener-teardown drives real _onRe |  | Per-render AbortController. |
| FC-076 | P1 | Droid armor and shield generators are paid for but protect nothing | BLOCKED * | - | n/a | D9 rulings | Equipment rules (D9) or ModifierEngine amendment (protected); rules decisions belong to owner. 040 sits in WP-20 with 122/060. |
| FC-077 | P2 | Droid sensor and communication bonuses for one situation apply to ever | BLOCKED * | - | n/a | D9 rulings | Equipment rules (D9) or ModifierEngine amendment (protected); rules decisions belong to owner. 040 sits in WP-20 with 122/060. |
| FC-078 | P1 | Attacks on ships use a much lower Reflex than the ship's sheet shows | OPEN * | - | n/a |  |  |
| FC-079 | P1 | The ship sheet's own systems panel refuses every system | BLOCKED * | - | n/a | D12 | Shipyard/vehicle path (WP-21/22/45) needs D12 decisions; combat routes protected. |
| FC-080 | P1 | A Near-Human character cannot be created | RESOLVED_OFFLINE | #1315 97f5568a | executes production code (tests/wp34a) |  | Near-Human creation; portrait persists. |
| FC-081 | P1 | Ammunition cannot be bought for a launcher added to a ship | BLOCKED * | - | n/a | WP-23 | Mutation-safety root cause (rollback, payload shape, per-actor queue, pending-settlement). WP-23/24 design only; implementation unauthorized pending live probes. |
| FC-082 | P2 | Dejarik offers a credit stake but plays for nothing | BLOCKED * | - | n/a | WP-41/23 | Game stakes need WP-41/WP-23; Sabacc lock (056) grouped with it. |
| FC-083 | P1 | A personal energy shield never absorbs damage | OPEN * | - | n/a |  |  |
| FC-084 | P1 | Fuel and supplies can never be bought for a ship | BLOCKED * | - | n/a | WP-23 | Mutation-safety root cause (rollback, payload shape, per-actor queue, pending-settlement). WP-23/24 design only; implementation unauthorized pending live probes. |
| FC-085 | P1 | Second Wind is refused whenever the character is in a fight | OPEN * | - | n/a | AMEND (protected) | Second Wind refused in combat; WP-26 needs protected amendment. |
| FC-086 | P1 | Aim, Reload, Second Wind and at least ten other Combat tab actions can | BLOCKED * | - | n/a | WP-23/live | Cause unproven (audit); needs live reproduction and protected action-economy amendment. Grouped with WP-23 in plan. |
| FC-087 | P2 | Custom skills cannot be rolled | OPEN * | - | n/a |  | WP-27; 093 and 053 are in unprotected files, 087 in protected scripts/rolls/**. |
| FC-088 | P2 | Weapons and items dragged to the hotbar do nothing when pressed | OPEN * | - | n/a | live | WP-49 live-first v13 API item. |
| FC-089 | P2 | A stake on a game invitation is ignored | BLOCKED * | - | n/a | WP-41/23 | Game stakes need WP-41/WP-23; Sabacc lock (056) grouped with it. |
| FC-090 | P2 | Skill uses on the Skills tab only post a roll: First Aid, surgery and  | BLOCKED * | - | n/a | D13 | Per-use coverage ruling (automated/declared/manual) is an owner decision; scripts/rolls/skills.js protected. |
| FC-091 | P2 | The GM Datapad's Minimize button does not minimize it | BLOCKED * | - | n/a | D14 | Window chrome needs D14 minimize decision. |
| FC-092 | P2 | Minimize on a character, NPC, droid or ship sheet does nothing | BLOCKED * | - | n/a | D14 | Window chrome needs D14 minimize decision. |
| FC-093 | P2 | A check with no target number is reported as a success | OPEN * | - | n/a |  | WP-27; 093 and 053 are in unprotected files, 087 in protected scripts/rolls/**. |
| FC-094 | P3 | On the welcome window, Minimize, dragging the top edge and the resize  | BLOCKED * | - | n/a | D14 | Window chrome needs D14 minimize decision. |
| FC-095 | P1 | Two changes to one actor at the same moment: one is lost | OPEN | - | source: no per-actor queue in actor-engine.js grep | WP-23 | Lost concurrent update still unaddressed; WP-23 design only (#1314). |
| FC-096 | P2 | Closing or leaving a level-up throws away the choices without a warnin | OPEN * | #1324 (open draft, CI at c9a5d0e8) | n/a |  | Level-up draft persistence not on main yet; actor flag via ActorEngine, draft never commits. |
| FC-097 | P2 | With no GM connected, requests to the GM vanish without a word | BLOCKED * | - | n/a | WP-41 | Player-to-GM request route. WP-41; carrier choice gated on probes P5/P6 and WP-23. |
| FC-098 | P2 | A player's alert counter does not change until the page is reloaded | INTENTIONALLY_DEFERRED * | Doc deferral (Wave 2 scope) | n/a |  | Deferred by owner; 044/065 await NEW-6, others unscheduled. |
| FC-099 | P1 | Opening a picker at a set step freezes the character sheet: Add Feat,  | UNPROVEN * | - | n/a | live | Mechanism unproven (hypothesis C vs E); #1296 body lists it but did not fix. Needs live reproduction. |
| FC-100 | P2 | Undo Last Level-Up on an NPC reports failure | BLOCKED * | - | n/a | WP-23 | Mutation-safety root cause (rollback, payload shape, per-actor queue, pending-settlement). WP-23/24 design only; implementation unauthorized pending live probes. |
| FC-101 | P2 | Players cannot buy anything the GM has given a limited stock | BLOCKED * | - | n/a | WP-41 | Player-to-GM request route. WP-41; carrier choice gated on probes P5/P6 and WP-23. |
| FC-102 | P2 | A client lost in the middle of a purchase leaves the credits gone and  | BLOCKED * | - | n/a | WP-23 | Mutation-safety root cause (rollback, payload shape, per-actor queue, pending-settlement). WP-23/24 design only; implementation unauthorized pending live probes. |
| FC-103 | P3 | "Roll for Attributes" never appears on the Abilities tab | RESOLVED_OFFLINE | #1301 10f8075d | source-text assertions only (tests/shell-wp11) |  | Template variables now supplied. PR body: FC-128 cause was probable. Rendering unproven. |
| FC-104 | P2 | At a table with two people, the other person's move does not appear | RESOLVED_OFFLINE | #1318 7409897d | executes production code (tests/shell-redraw-rules: rule table) |  | Redraw rule table; actual two-client repaint unproven. |
| FC-105 | P3 | The dice challenge table shows "NaN" instead of the round number | RESOLVED_OFFLINE | #1308 aef45f17 | executes production code (tests/wp01) |  | Helper/undefined-name fixes; no-undef and helper CI checks baselined (44 known entries remain). |
| FC-106 | P2 | A client lost while a sale, Workbench upgrade, droid or ship installat | BLOCKED * | - | n/a | WP-23 | Mutation-safety root cause (rollback, payload shape, per-actor queue, pending-settlement). WP-23/24 design only; implementation unauthorized pending live probes. |
| FC-107 | P1 | Saved Biography text comes back as an empty box, and typing in the box | RESOLVED_OFFLINE | #1301 10f8075d | source-text assertions only (tests/shell-wp11) |  | Template variables now supplied. PR body: FC-128 cause was probable. Rendering unproven. |
| FC-108 | P2 | The GM Datapad, Allies and Mentor screens keep old values when someone | RESOLVED_OFFLINE | #1318 7409897d; #1321 6c726d0b | executes production code (tests/shell-redraw-rules) |  | Datapad, Allies and Mentor refresh. Audit cause was "probable"; stale-data repro not re-run. |
| FC-109 | P3 | A Republic Clone cannot ask for another way to set ability scores | INTENTIONALLY_DEFERRED * | Doc deferral (Wave 2 scope) | n/a |  | Deferred by owner; 044/065 await NEW-6, others unscheduled. |
| FC-110 | P1 | Save on a published ship's sheet is always refused, and says nothing | BLOCKED * | - | n/a | D12 | Shipyard/vehicle path (WP-21/22/45) needs D12 decisions; combat routes protected. |
| FC-111 | P2 | Hit points typed on a custom ship's sheet are stored where nothing rea | BLOCKED * | - | n/a | D12 | Shipyard/vehicle path (WP-21/22/45) needs D12 decisions; combat routes protected. |
| FC-112 | P3 | A Force regimen in use disappears from the Force tab | RESOLVED_OFFLINE | #1301 10f8075d | source-text assertions only (tests/shell-wp11) |  | Template variables now supplied. PR body: FC-128 cause was probable. Rendering unproven. |
| FC-113 | P3 | The class bonus boxes on defenses take a number that is never used | OPEN * | - | n/a |  |  |
| FC-114 | P1 | Active effects count twice after a reload or a Refresh, until the char | RESOLVED_OFFLINE | #1298 7166be06 | source-text assertions only (tests/wp06); Foundry reset() semantics unproven |  | Call sites changed to reset()/recalcAll. Whether doubling is actually gone needs live check L3. |
| FC-115 | P2 | The portrait chosen in character creation is dropped at the end | RESOLVED_OFFLINE | #1315 97f5568a | executes production code (tests/wp34a) |  | Near-Human creation; portrait persists. |
| FC-116 | P2 | Sixteen more house rules change nothing, including Banned Species | BLOCKED * | - | n/a | D13 | House-rule honesty: implement or stop offering (D13). |
| FC-117 | P2 | After trading a ship away, the seller still has full control of it | BLOCKED * | - | n/a | D10/WP-23 | Trade ownership transfer needs D10 ruling and atomic trades. |
| FC-118 | P2 | The Fight Defensively and Full Defense stance buttons change no number | INTENTIONALLY_DEFERRED * | Plan section 4 deferral | n/a |  | Owner decision (D13: implement or stop offering) or feat/talent pause. Several are rules content. |
| FC-119 | P2 | Five reaction talents are never offered | INTENTIONALLY_DEFERRED * | Plan section 4 deferral | n/a |  | Owner decision (D13: implement or stop offering) or feat/talent pause. Several are rules content. |
| FC-120 | P2 | The Cardio Implant does not add its 5 hit points | BLOCKED * | - | n/a | D9 rulings | Equipment rules (D9) or ModifierEngine amendment (protected); rules decisions belong to owner. 040 sits in WP-20 with 122/060. |
| FC-121 | P3 | Carrying a Bio-Stabilizer Implant gives poison immunity without instal | RESOLVED_OFFLINE | #1306 d59e22dd | executes production code (tests/fc121) |  | Poison immunity only when installed. |
| FC-122 | P1 | Stripping a weapon or armor gives the extra upgrade slot and never app | BLOCKED * | - | n/a | D9 rulings | Equipment rules (D9) or ModifierEngine amendment (protected); rules decisions belong to owner. 040 sits in WP-20 with 122/060. |
| FC-123 | P1 | Damage crystals add no damage to a lightsaber | BLOCKED * | - | n/a | D9 rulings | Equipment rules (D9) or ModifierEngine amendment (protected); rules decisions belong to owner. 040 sits in WP-20 with 122/060. |
| FC-124 | P1 | An existing lightsaber cannot be selected for changes in the Workbench | RESOLVED_OFFLINE | #1313 a042a9f6 | methods extracted from source and run (tests/workbench-lightsaber-selection-fc12 |  | Selection survives redraw. |
| FC-125 | P2 | The older Shipyard path finds no compatible system for a ship whose ty | BLOCKED * | - | n/a | D12 | Shipyard/vehicle path (WP-21/22/45) needs D12 decisions; combat routes protected. |
| FC-126 | P2 | Systems installed through the older Shipyard path change no ship stati | BLOCKED * | - | n/a | D12 | Shipyard/vehicle path (WP-21/22/45) needs D12 decisions; combat routes protected. |
| FC-127 | P2 | A starship built through the Store design route has no speed | OPEN * | - | n/a |  | Open on audit baseline; not re-traced on current main. |
| FC-128 | P2 | The Name box on NPC and follower sheets is blank | RESOLVED_OFFLINE | #1301 10f8075d | source-text assertions only (tests/shell-wp11) |  | Template variables now supplied. PR body: FC-128 cause was probable. Rendering unproven. |
| FC-129 | P1 | An Alchemy project can never be completed | RESOLVED_OFFLINE | #1305 b147d488 | executes production code (tests/fc129-fc137) |  | Alchemy completes; non-weapons no longer offered as melee. |
| FC-130 | P2 | A player can give the GM approval for Cause Mutation themselves | BLOCKED * | - | n/a | WP-41 | GM approval record design (WP-42) needs authenticated route first. |
| FC-131 | P1 | Assign Existing NPC does nothing | RESOLVED_OFFLINE | #1295 42c424f5 | executes production code (tests/wp16) |  | Assign Existing NPC and name fields. (#1309 also touched the modal declaration.) |
| FC-132 | P1 | Faction, base and organization names cannot be saved | RESOLVED_OFFLINE | #1295 42c424f5 | executes production code (tests/wp16) |  | Assign Existing NPC and name fields. (#1309 also touched the modal declaration.) |
| FC-133 | P2 | The Atlas buttons are not connected on an actor sheet | RESOLVED_OFFLINE | #1312 88d59372 | executes production code (tests/shell-wp10 drives real _wireShellEvents) |  | Single wiring authority. FC-010 (player Atlas tile) not addressed. |
| FC-134 | P3 | Ship damage notices: the first change is not reported, later ones arri | BLOCKED * | - | n/a | D12 | Shipyard/vehicle path (WP-21/22/45) needs D12 decisions; combat routes protected. |
| FC-135 | P1 | A system can never be removed from a droid, or from a ship on the olde | BLOCKED * | - | n/a | WP-23 | Mutation-safety root cause (rollback, payload shape, per-actor queue, pending-settlement). WP-23/24 design only; implementation unauthorized pending live probes. |
| FC-136 | P1 | Species abilities on the Combat tab open a weapon attack instead of th | OPEN * | - | n/a | AMEND (partly protected) | Combat tab dispatch (WP-25); sheet-only part is unprotected and could be done, protected part needs amendment. |
| FC-137 | P2 | Alchemy offers armor, shields and medpacs as melee weapons | RESOLVED_OFFLINE | #1305 b147d488 | executes production code (tests/fc129-fc137) |  | Alchemy completes; non-weapons no longer offered as melee. |
| FC-138 | P1 | One click in the Alchemy window runs many times, doubling with every r | RESOLVED_OFFLINE | #1307 8fefbf54 | executes production code (tests/appv2-render-listener-teardown drives real _onRe |  | Per-render AbortController. |
| FC-139 | P2 | Rapid Alchemy from the Alchemy screen gives no attack bonus | INTENTIONALLY_DEFERRED * | Plan section 4 deferral | n/a |  | Owner decision (D13: implement or stop offering) or feat/talent pause. Several are rules content. |
| FC-140 | P1 | The GM cannot change a job's status by hand | RESOLVED_OFFLINE | #1310 462048f0 | executes production code (tests/wp02a) |  | Job faction sync and GM status override. |
| FC-141 | P2 | Improved Damage Threshold and Force Boon count twice when added to a c | INTENTIONALLY_DEFERRED * | Plan section 4 deferral | n/a |  | Owner decision (D13: implement or stop offering) or feat/talent pause. Several are rules content. |
| FC-142 | P2 | Ship weapons can be fired only at a target on a map, and a refusal is  | BLOCKED * | - | n/a | D12 | Shipyard/vehicle path (WP-21/22/45) needs D12 decisions; combat routes protected. |
| FC-143 | P0 | Reset deletes every item, then fails and leaves the rest of the charac | PARTIALLY_RESOLVED | #1300 48e69222 | source-text assertions only (tests/shell-wp13) | WP-23 | CONTAINED not resolved: destructive entry point removed; no verified-rollback Reset exists. Doc: no refactor until rollback contract proven. |
| FC-144 | P2 | The Store makes every published droid Medium | PARTIALLY_RESOLVED | #1323 39fc9f50 | executes production code (tests/stock-droid-size-sourcing) |  | 171/194 stock droids sized from books; 23 stay unresolved and fail closed per Doc. NOT done: Store/sheet "Size Unresolved" disclosure, GM override record, EncumbranceEngine medium fallback (protected-adjacent). Store may still gue |
| FC-145 | P1 | Dragging a class onto a character sheet gives a level at once | RESOLVED_OFFLINE | #1297 8a16dd7a | executes production code (tests/wp14) |  | Class drop opens Level Up; same-actor drop is a no-op. Cross-actor drop unchanged by design. |
| FC-146 | P2 | Dragging an owned item onto a sheet makes a second copy | RESOLVED_OFFLINE | #1297 8a16dd7a | executes production code (tests/wp14) |  | Class drop opens Level Up; same-actor drop is a no-op. Cross-actor drop unchanged by design. |

`*` = carried from the audit baseline, not re-traced on current main.

## Root-cause closure (member findings by status)

| RC | Title | Findings | Resolved-offline | Partial | Open/Unproven | Blocked | Deferred |
|---|---|---|---|---|---|---|---|
| RC-1 | Player clients have no route for changes that need a GM | 9 | 0 | 0 | 1 | 8 | 0 |
| RC-2 | The sheet redesign moved panels but left their controls behind | 4 | 1 | 1 | 0 | 0 | 2 |
| RC-3 | Code listens for events nobody sends | 5 | 0 | 0 | 1 | 1 | 3 |
| RC-4 | Finished screens were never given a way in | 5 | 1 | 0 | 0 | 2 | 2 |
| RC-5 | Settings outlived the feature they controlled | 4 | 1 | 0 | 0 | 3 | 0 |
| RC-6 | Tests read the source text instead of running it | 3 | 1 | 0 | 1 | 1 | 0 |
| RC-7 | The sheet removes data the templates need | 6 | 6 | 0 | 0 | 0 | 0 |
| RC-8 | Published records miss a field the engines require | 3 | 0 | 2 | 1 | 0 | 0 |
| RC-9 | An older route stays live beside its replacement | 4 | 0 | 0 | 1 | 3 | 0 |
| RC-10 | A refusal or a switched-off rule is not explained | 15 | 0 | 0 | 7 | 5 | 3 |
| RC-11 | Templates and calls that do not match Foundry v13 | 5 | 4 | 0 | 1 | 0 | 0 |
| RC-12 | Code calls or reads something that does not exist | 8 | 3 | 0 | 5 | 0 | 0 |
| RC-13 | A value is written and paid for, but nothing reads it | 16 | 0 | 0 | 3 | 11 | 2 |
| RC-14 | Finished code that nothing switches on or connects | 6 | 3 | 0 | 0 | 1 | 2 |
| RC-15 | Success is reported without checking the result | 8 | 0 | 1 | 1 | 5 | 1 |
| RC-17 | The system refuses or breaks its own save | 15 | 5 | 1 | 2 | 6 | 1 |
| RC-18 | What one client knows is not kept in step with the others, or with its | 9 | 3 | 0 | 2 | 3 | 1 |
| RC-16 | A window or button relies on something Foundry V13 or the page does no | 15 | 8 | 0 | 1 | 5 | 1 |
