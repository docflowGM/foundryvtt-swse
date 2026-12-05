# V2 Realignment — Owner Decision Reconciliation (DRAFT, planning only)

Generated. Tracker flags and statuses are NOT changed; the tables below are proposed changes for review.

## Count reconciliation

| Number | Meaning |
|---|---|
| 84 | findings with ownerDecisionRequired anywhere in the tracker |
| 75 | of those, still unresolved |
| 11 | status OWNER_DECISION_REQUIRED (2 not flagged) |
| 77 | union of unresolved-flagged and status OWNER_DECISION_REQUIRED |
| 79 | findings classified (the union plus 2 decision-adjacent: F-CMB-005, F-CMB-006) |

## Approved foundational rulings

| ID | Title | Status | Unlocks |
|---|---|---|---|
| D-1 | Public API and macro compatibility | APPROVED | PKG-A1, PKG-C2, PKG-E2, PKG-F2 |
| D-2 | Retirement and disconnected functionality | APPROVED | PKG-H1, PKG-F4, PKG-F2 |
| D-3 | Economy and TransactionEngine | APPROVED | PKG-B1, PKG-B2, PKG-D2, PKG-G1 |
| D-4 | Canonical flag namespace | APPROVED | PKG-E4, PKG-E3, PKG-E1 |
| D-21 | Dependency layers | APPROVED | PKG-H3, PKG-H5 |
| D-22 | Legacy migrations | APPROVED | PKG-H1, PKG-E4 |
| P-1 | Party Fund wallet schema (design review) | PENDING-DESIGN-REVIEW | PKG-B1 (wallet part), PKG-B2 (F-VEH-006) |
| P-3 | Do Holonet invites support credit wagers? | PENDING | F-GAM-001 |
| P-4 | Who may trigger atomic species replacement | PENDING | F-SPC-002 |

## Resolution of the classified findings

| Status | Count |
|---|---|
| OWNER_PRODUCT | 2 |
| OWNER_RULES | 9 |
| POST_MERGE_RUNTIME | 1 |
| RESOLVED_BY_EXISTING_AUTHORITY | 3 |
| RESOLVED_BY_RULING | 43 |
| ROUTINE_ENGINEERING | 21 |

## Remaining genuine owner decisions

| ID | Findings | Unresolved question | Recommended | Alternatives | Blocks |
|---|---|---|---|---|---|
| D-5 | F-CMB-006 | which table is canonical | none (rules authority; source citation needed) | per register entry | F-CMB-006 |
| D-6 | F-CUS-002 | refund policy droid vs item | none (rules authority; source citation needed) | per register entry | F-CUS-002 |
| D-7 | F-DRD-001 | armor/appendage requirement | none (rules authority; source citation needed) | per register entry | F-DRD-001 |
| D-8 | F-FEA-007 | daily reset semantics | none (rules authority; source citation needed) | per register entry | F-FEA-007 |
| D-9 | F-FEA-008 | published cap | none (rules authority; source citation needed) | per register entry | F-FEA-008 |
| D-10 | F-FRC-002 | FP max formula and dailyForcePoints mode | none (rules authority; source citation needed) | per register entry | F-FRC-002 |
| D-11 | F-PRG-009 | published rule text | none (rules authority; source citation needed) | per register entry | F-PRG-009 |
| D-12 | F-PRG-019 | source values (until then fail visibly) | none (rules authority; source citation needed) | per register entry | F-PRG-019 |
| D-20 | F-VEH-003 | which semantics is published | none (rules authority; source citation needed) | per register entry | F-VEH-003 |
| D-17 | F-SPC-002 | Who may trigger species replacement | GM-approved flow | player-initiated at level-up; GM-only direct | F-SPC-002 |

## Original 22-decision reconciliation

| Original ID | Findings | Resolved by rulings | Evidence |
|---|---|---|---|
| D-1 | F-VEH-012, F-CMB-005 | yes | Owner ruling D-1 |
| D-2 | F-ABL-006, F-ACT-012, F-CHT-003, F-CMB-004, F-CMB-010, F-DRD-004, F-FEA-004, F-FRC-010, F-GAL-001, F-GOV-002, F-HRL-001, F-INF-001, F-MEN-002, F-MEN-009, F-NPC-008, F-PAT-007, F-PRG-018, F-ROL-003, F-UIS-007, F-VEH-007 | yes | Owner ruling D-2; disposition per module via ledger review (routine) |
| D-3 | F-ABL-002, F-FRC-005, F-GAM-001, F-GAM-002, F-HOL-002, F-HOL-003, F-STO-003, F-STO-004, F-STO-005, F-UIS-001, F-VEH-006 | yes | Owner ruling D-3 (policy); open: P-1 schema review, P-3 for F-GAM-001 |
| D-4 | F-ACT-009, F-GAL-003, F-HOL-005, F-INF-005, F-MEN-001, F-NPC-002, F-PAT-005, F-UIS-003 | yes | Owner ruling D-4 |
| D-5 | F-CMB-006 | no | Architecture rulings do not decide rules (owner instruction); register: existing rules register |
| D-6 | F-CUS-002 | no | Architecture rulings do not decide rules (owner instruction); register: AUD-RQ-06 |
| D-7 | F-DRD-001 | no | Architecture rulings do not decide rules (owner instruction); register: AUD-RQ-09 |
| D-8 | F-FEA-007 | no | Architecture rulings do not decide rules (owner instruction); register: AUD-RQ-12 |
| D-9 | F-FEA-008 | no | Architecture rulings do not decide rules (owner instruction); register: AUD-RQ-13 |
| D-10 | F-FRC-002 | no | Architecture rulings do not decide rules (owner instruction); register: DEFERRED_RULES_REVIEW (tracker) |
| D-11 | F-PRG-009 | no | Architecture rulings do not decide rules (owner instruction); register: AUD-RQ-22 |
| D-12 | F-PRG-019 | no | Architecture rulings do not decide rules (owner instruction); register: AUD-RQ-23 |
| D-20 | F-VEH-003 | no | Architecture rulings do not decide rules (owner instruction); register: AUD-RQ-31 |
| D-13 | F-CUS-001 | yes | Routine: D-2 one authoritative implementation; project instructions forbid reviving old customization apps |
| D-14 | F-EQP-005 | yes | Routine: D-2 one authoritative implementation (activation coordinator) |
| D-15 | F-FEA-003 | yes | Routine now (diff report); divergent entries become rules questions |
| D-16 | F-MEN-012 | yes | Routine: D-2 ledger review; no consumer found |
| D-17 | F-SPC-002 | no | D-2 INTEGRATE covers the feature; entry/permission is product (P-4) |
| D-18 | F-VEH-001 | yes | Owner example in D-2: integrate import wizard behavior into the vehicle authority |
| D-19 | F-VEH-002 | yes | Routine: progression authority owns maneuver grants |
| D-21 | F-X-002 | yes | Owner ruling D-21 |
| D-22 | F-MIG-001 | yes | Owner ruling D-22 |

## Per-finding resolution (proposed flag changes)

| Finding | Status | By | Primary package | Title |
|---|---|---|---|---|
| F-ABL-002 | RESOLVED_BY_RULING | D-3 | PKG-D2 | Lineage credit awards bypass TransactionEngine and SWSEChat |
| F-ABL-006 | RESOLVED_BY_RULING | D-2 | PKG-H1 | Unreachable abilities-effects modules |
| F-ACT-003 | RESOLVED_BY_EXISTING_AUTHORITY | AD-00x | PKG-A1 | Five parallel plan-application entry points with different plan shapes |
| F-ACT-004 | ROUTINE_ENGINEERING | existing authority | PKG-A1 | A-03 probe hits are sanctioned in-memory derived writers (path conflict only) |
| F-ACT-005 | ROUTINE_ENGINEERING | existing authority | PKG-A1 | A-02/A-10 probe hits in actor-core: legitimate, false positive, or owner exception (charac |
| F-ACT-009 | RESOLVED_BY_RULING | D-4 | PKG-E4 | Dual flag scope: setFlag("swse") is remapped to "foundryvtt-swse" while most reads use fla |
| F-ACT-012 | RESOLVED_BY_RULING | D-2 | PKG-H1 | Unreachable actor-core modules |
| F-ACT-014 | ROUTINE_ENGINEERING | existing authority | PKG-H2 | Documentation consolidation candidates for actor-core |
| F-CHT-003 | RESOLVED_BY_RULING | D-2 | PKG-H1 | chat-commands.js orphan |
| F-CMB-004 | RESOLVED_BY_RULING | D-2 | PKG-H1 | Live Combat Action Browser executes SWSECombat.runCombatAction, which does not exist |
| F-CMB-005 | RESOLVED_BY_RULING | D-1 | PKG-E2 | SWSERoll.rollAutofire / rollFullAttack keep independent defense, crit-range and crit-multi |
| F-CMB-006 | OWNER_RULES | source ruling required | EXT-RULES | Condition penalty table duplicated 6x; ConditionEngine diverges at step 5 |
| F-CMB-010 | RESOLVED_BY_RULING | D-2 | PKG-H1 | 21 unreachable combat modules |
| F-CUS-001 | ROUTINE_ENGINEERING | D-2 (one authoritative implementation; project instructions) | PKG-F2 | Old per-item SWSEUpgradeApp revived as item-sheet fallback (legacy B) |
| F-CUS-002 | OWNER_RULES | source ruling required | EXT-RULES | Two live installed-upgrade representations; inconsistent removal refunds |
| F-DRD-001 | OWNER_RULES | source ruling required | EXT-RULES | Two droid readiness validators disagree on armor |
| F-DRD-004 | RESOLVED_BY_RULING | D-2 | PKG-H1 | Orphan stock-droid import cluster and legacy droid utilities |
| F-EQP-005 | ROUTINE_ENGINEERING | D-2 (one authoritative implementation) | PKG-F2 | Lightsaber activation written outside the coordinator |
| F-FEA-003 | ROUTINE_ENGINEERING | D-2; diff report first; divergences become rules questions | PKG-E2 | Normalization hooks hard-code a second copy of feat rules diverging from canonical ability |
| F-FEA-004 | RESOLVED_BY_RULING | D-2 | PKG-H1 | 49 orphan feat modules (~9.8k SLOC), many documented as implemented |
| F-FEA-007 | OWNER_RULES | source ruling required | EXT-RULES | Skill-feat daily uses keyed on real-world UTC date |
| F-FEA-008 | OWNER_RULES | source ruling required | EXT-RULES | Confident Success: second published cap not enforced; counter write not atomic |
| F-FEA-012 | POST_MERGE_RUNTIME | acceptance register | PKG-H1 | Runtime compendium seeding and icon repair fallback (legacy F) |
| F-FEA-014 | ROUTINE_ENGINEERING | existing authority | PKG-H2 | Feat documentation consolidation candidates |
| F-FRC-002 | OWNER_RULES | source ruling required | EXT-RULES | Force Point maximum computed by two formulas; dailyForcePoints house rule never applied |
| F-FRC-005 | RESOLVED_BY_RULING | D-3 | PKG-B1 | Force Alchemy debits credits outside TransactionEngine (A-10) |
| F-FRC-010 | RESOLVED_BY_RULING | D-2 | PKG-H1 | Unreachable Force cluster |
| F-FRC-012 | ROUTINE_ENGINEERING | existing authority | PKG-H2 | Force documentation consolidation candidates |
| F-GAL-001 | RESOLVED_BY_RULING | D-2 | PKG-F4 | 150 test-only generator modules are an intended-but-unimplemented integration, not dead co |
| F-GAL-003 | RESOLVED_BY_RULING | D-4 | PKG-E4 | Atlas actor-state flags written directly without exception comment |
| F-GAL-009 | ROUTINE_ENGINEERING | existing authority | PKG-H2 | A 9,854-line rolling redesign log is the only generator contract |
| F-GAM-001 | OWNER_PRODUCT | P-3 do Holonet invites support credit wagers (defect fix itself is routine) | PKG-B2 | Holonet invites use wagerProfile.mode 'credit-buy-in', which escrow does not recognize, so |
| F-GAM-002 | RESOLVED_BY_RULING | D-3 | PKG-B2 | Wager atomicity is a compensating saga, not one transaction |
| F-GOV-002 | RESOLVED_BY_RULING | D-2 | PKG-H1 | 55 unreachable governance modules |
| F-GOV-007 | ROUTINE_ENGINEERING | existing authority | PKG-H2 | Documentation candidates |
| F-HOL-002 | RESOLVED_BY_RULING | D-3 | PKG-B2 | Trade/payout rollback is a parallel atomicity engine using whole-actor overwrite and item  |
| F-HOL-003 | RESOLVED_BY_RULING | D-3 (+P-1 wallet schema design review) | PKG-B1 | Party Fund is a credit pool and ledger outside TransactionEngine |
| F-HOL-005 | RESOLVED_BY_RULING | D-4 | PKG-E4 | Direct actor flag writes for intel locker and presence |
| F-HRL-001 | RESOLVED_BY_RULING | D-2 | PKG-H1 | 14 unreachable house-rule modules: superseded V1 initializer, menus, presets and app |
| F-INF-001 | RESOLVED_BY_RULING | D-2 | PKG-H1 | 55 unreachable infrastructure modules plus the stale scripts/holonet/scripts/core duplicat |
| F-INF-002 | ROUTINE_ENGINEERING | existing authority | PKG-H1 | Dead actor writers in live utility modules; hardening.js imports ActorEngine only for them |
| F-INF-005 | RESOLVED_BY_RULING | D-4 | PKG-E4 | Global Document.prototype flag-scope patch |
| F-MEN-001 | RESOLVED_BY_RULING | D-4 | PKG-E4 | Advisory analytics and Mentor memory written directly to actor flags |
| F-MEN-002 | RESOLVED_BY_RULING | D-2 | PKG-H1 | SuggestionEngineCoordinator.initialize() is never called |
| F-MEN-009 | RESOLVED_BY_RULING | D-2 | PKG-H1 | 69 unreachable modules (~10.7k SLOC) in seven clusters |
| F-MEN-012 | ROUTINE_ENGINEERING | D-2 ledger review (no consumer found) | PKG-H1 | Dead mutators inside live mentor-dialogues.js |
| F-MEN-014 | ROUTINE_ENGINEERING | existing authority | PKG-H2 | Stale suggestion governance docs |
| F-MIG-001 | RESOLVED_BY_RULING | D-22 | PKG-H1 | Unreachable runtime migrations |
| F-MIG-003 | ROUTINE_ENGINEERING | existing authority | PKG-E4 | No migration registry; flag-namespace migration has no home |
| F-NPC-002 | RESOLVED_BY_RULING | D-4 | PKG-E3 | Minion modules write owner/minion flags directly from a createItem hook; minion talent fla |
| F-NPC-008 | RESOLVED_BY_RULING | D-2 | PKG-H1 | Orphan NPC panel modules and nonheroic units browser |
| F-PAT-001 | RESOLVED_BY_EXISTING_AUTHORITY | AD-00x | PKG-E2 | 109 live runtime monkey-patch sites in live modules across 8 owner domains |
| F-PAT-005 | RESOLVED_BY_RULING | D-4 | PKG-E4 | Document.prototype flag-scope patch affects every document type |
| F-PAT-007 | RESOLVED_BY_RULING | D-2 | PKG-H1 | 50 unreachable monkey-patch sites in unreachable modules |
| F-PRG-009 | OWNER_RULES | source ruling required | EXT-RULES | Telekinetic Savant/Prodigy text and slot rule hard-coded in a runtime patch, diverging fro |
| F-PRG-010 | ROUTINE_ENGINEERING | existing authority | PKG-D1 | Finalization is one transactional plan plus non-atomic post-commit writes |
| F-PRG-018 | RESOLVED_BY_RULING | D-2 | PKG-H1 | Unreachable module clusters (75 census-unreachable modules, ~12k SLOC) |
| F-PRG-019 | OWNER_RULES | source ruling required | EXT-RULES | Hard-coded fallback starting credits by class |
| F-ROL-001 | ROUTINE_ENGINEERING | existing authority | PKG-C2 | Local skill-total formulas in the rolls domain |
| F-ROL-003 | RESOLVED_BY_RULING | D-2 | PKG-H1 | Unreachable roll modules |
| F-SKL-001 | ROUTINE_ENGINEERING | existing authority | PKG-H1 | Dead skill-uses.js (2,617 SLOC) is still cited as the implementation and guarded by tests |
| F-SPC-002 | OWNER_PRODUCT | P-4 who may trigger species replacement | PKG-F4 | Atomic species replacement transaction is not wired to any live entry point |
| F-STO-003 | RESOLVED_BY_RULING | D-3 | PKG-B1 | Force Alchemy charges credits through ActorEngine with its own compensation |
| F-STO-004 | RESOLVED_BY_RULING | D-3 | PKG-D2 | Progression credit grants outside TE; GRANT_CREDITS writes credits before its idempotency  |
| F-STO-005 | RESOLVED_BY_RULING | D-3 | PKG-B1 | Sheet credit add/subtract and raw system.credits form fields bypass the TE ledger |
| F-TAL-009 | ROUTINE_ENGINEERING | existing authority | PKG-C1 | Tree membership is an additive 3-source union owned by a progression-path module |
| F-TAL-011 | ROUTINE_ENGINEERING | existing authority | PKG-H1 | Unreachable legacy talent-effects cluster |
| F-TAL-013 | ROUTINE_ENGINEERING | existing authority | PKG-H2 | Talent documentation consolidation candidates |
| F-UIS-001 | RESOLVED_BY_RULING | D-3 | PKG-B1 | Sheet credit edits bypass TransactionEngine |
| F-UIS-003 | RESOLVED_BY_RULING | D-4 | PKG-E4 | UI preferences persisted as actor flags by direct setFlag from two writers |
| F-UIS-007 | RESOLVED_BY_RULING | D-2 | PKG-H1 | Legacy floating apps beside Holopad/GM Datapad |
| F-VEH-001 | RESOLVED_BY_RULING | D-2 INTEGRATE into vehicle authority | PKG-F4 | Vehicle import wizard and engine exist but are unwired; sheet button disabled with a false |
| F-VEH-002 | ROUTINE_ENGINEERING | progression authority | PKG-E1 | createItem hook grants Starship Tactics maneuvers outside the progression shell; recursion |
| F-VEH-003 | OWNER_RULES | AUD-RQ-31 two spend semantics | EXT-RULES | Two spend paths for starship maneuvers with different semantics |
| F-VEH-006 | RESOLVED_BY_RULING | D-3 (+P-1 wallet schema design review) | PKG-B2 | Party Fund ammunition debit outside TransactionEngine (owner workflow vs A-10); notificati |
| F-VEH-007 | RESOLVED_BY_RULING | D-2 | PKG-H1 | Undeclared tracked vehicle pack artefacts and a stale branch-pinned workflow |
| F-VEH-012 | RESOLVED_BY_RULING | D-1 | PKG-F2 | Probe hits classified as legitimate exceptions or false positives |
| F-X-002 | RESOLVED_BY_RULING | D-21 | PKG-H3 | All 31 code-bearing domains form one dependency cycle; no domain can be tested or reasoned |
| F-X-003 | RESOLVED_BY_EXISTING_AUTHORITY | AD-00x | PKG-H2 | Constitutional architecture documents are stale or contradict each other (CR-01..CR-09) |
