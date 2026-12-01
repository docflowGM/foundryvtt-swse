# V2 Realignment — Owner Architecture Decision Brief (DRAFT, planning only)

> **SUPERSEDED IN PART (2026-12-01):** the owner approved D-1, D-2, D-3, D-4, D-21 and D-22. The recommendations in sections 2-4 and the 16-package sequence in section 8 are replaced by `v2-realignment-execution-proposal.md`. Sections 0, 1, 3 (evidence tables), 5 and 6 remain valid analysis.


Nothing here is a decision or authorization. No production code, tracker status, original queue, generated report or staged file was changed; nothing was committed or pushed. Live Foundry testing remains post-merge.

## 0. Plan-quality verification

- `tools/architecture-census/validate-replanned-queue.mjs` (new, untracked, not in CI) checks `replanned-queue.json` against the real tracker: **130 unresolved = 130 assigned, 0 missing, 0 duplicate, 0 stale, 0 unknown**; 16 packages + 4 blocker groups (83 + 47); dependencies acyclic, no dependency points to a later wave; every package has all required fields. `--self-test` injects a missing id, a duplicate, a stale (resolved) id, an unknown id, a dangling dependency and a cycle; **all six are detected**.
- The generator (scratch Python outside the repo) was run twice: byte-identical output (sha256 of all four artifacts equal); the queue's package membership equals the mapping input exactly.
- Honest limits: "unresolved" is defined as tracker status not in the terminal set (IMPLEMENTED, OFFLINE_TESTED, FOUNDRY_TESTED, VERIFIED_NO_CHANGE_NEEDED, SUPERSEDED, NOT_REPRODUCED, INTENTIONALLY_RETAINED); no finding currently has DEFERRED_RULES_REVIEW. The package mapping itself is a human judgment; the validator proves coverage, not that each placement is right.
- Corrections made to my earlier draft after this review: PKG-A1 no longer deletes `applyDelta` (it is reachable through the macro-facing `globalThis.SWSE.ActorEngine` / `game.swse.ActorEngine` and has a characterization test); PKG-D1 now also depends on PKG-C1; PKG-A2/G1/F1/H4 are labelled by kind (see section 7).

## 1. Reconciling 75 / 77 / 79

| Number | Meaning |
|---|---|
| 84 | findings with `ownerDecisionRequired: true` anywhere in the tracker |
| 75 | of those 84, the ones still unresolved (9 are already IMPLEMENTED/OFFLINE_TESTED: F-ABL-004, F-CMB-003, F-FRC-009, F-GOV-001, F-NPC-003, F-PRG-003, F-X-001, F-X-004, F-X-005) |
| 11 | status OWNER_DECISION_REQUIRED; 9 are also flagged, **2 are not flagged** (F-ABL-002, F-FRC-005) |
| 77 | union of unresolved-flagged (75) and status OWNER_DECISION_REQUIRED (adds those 2) |
| 79 | the 77 plus two findings I classified because they are decision-adjacent but carry no flag: F-CMB-006 (condition-penalty table, a rules question) and F-CMB-005 (autofire/full-attack duplicate defense/crit logic, depends on the compat policy) |

Flag-count is a poor measure: 21 of the 79 need no owner decision (17 routine engineering, 4 resolved by existing authority).

## 2. Deduplicated decision inventory

Only questions the owner can answer and Claude cannot. Ranked by work unlocked.

| ID | Decision | Class | Findings unlocked (primary package) | Packages gated |
|---|---|---|---|---|
| **D-1** | Macro-facing public-surface policy (what is frozen API; deprecation vs deletion of wrappers/methods/globals) | B | F-VEH-012, F-CMB-005 directly; also governs staged deletions, `ActorEngine.applyDelta`, `SWSE.constants`, SchemaAdapters fallbacks, F-EQP-003/F-CUS-006 | A1 (applyDelta end state), C2 (fallback step), F2, H1; D-2 depends on it |
| **D-2** | Retirement/retention policy for unreachable code (section 3) plus the wire-or-retire table | B | 20 flagged (F-ABL-006, F-ACT-012, F-CHT-003, F-CMB-004, F-CMB-010, F-DRD-004, F-FEA-004, F-FRC-010, F-GAL-001, F-GOV-002, F-HRL-001, F-INF-001, F-MEN-002, F-MEN-009, F-NPC-008, F-PAT-007, F-PRG-018, F-ROL-003, F-UIS-007, F-VEH-007) + the remaining H1 members | H1, part of F2 |
| **D-3** | Economy: Party Fund representation and four narrow questions (section 4) | B | 11 flagged (F-ABL-002, F-FRC-005, F-GAM-001, F-GAM-002, F-HOL-002, F-HOL-003, F-STO-003, F-STO-004, F-STO-005, F-UIS-001, F-VEH-006) + F-GAM-005, F-STO-002 | EXT-ECON, messenger seam of G1 |
| **D-4** | Flag namespace after a data census, and which advisory/UI flags may keep direct writes | B | F-ACT-009, F-GAL-003, F-HOL-005, F-INF-005, F-MEN-001, F-NPC-002, F-PAT-005, F-UIS-003 (+F-MIG-003 routine after) | EXT-FLAGS; detail of E3 cross-actor storage |
| **D-5..D-12** | Eight independent published-rules rulings | A | one finding each: F-CMB-006, F-CUS-002, F-DRD-001, F-FEA-007, F-FEA-008, F-FRC-002, F-PRG-009, F-PRG-019 | EXT-RULES only; block nothing else |
| **D-13..D-20** | Eight independent product/UX choices | B | one each: F-CUS-001, F-EQP-005, F-FEA-003, F-MEN-012, F-SPC-002, F-VEH-001, F-VEH-002, F-VEH-003 | EXT-PRODUCT only |
| **D-21** | Adopt the layer model (A-P1) as a ratchet | B | F-X-002 | H3 ratchet step only |
| **D-22** | Intended role of unreachable runtime migrations | E | F-MIG-001 | EXT-FLAGS |

**Smallest set that unblocks the most:** D-1 + D-2 (decide together; D-2 depends on D-1), then D-3. D-4 is needed only when its group runs. D-5..D-22 are independent and do not gate any package other than their own finding.

Wire-or-retire table (D-2, the owner's rows; nothing pre-decided):

| Finding | Title | Evidence / disposition |
|---|---|---|
| F-ABL-006 | Unreachable abilities-effects modules | Mix: static-proof orphans are class C (deletable under the retirement policy); effect-sanitizer and destiny-effects are intended-but-unwired (AD-009 preserves approved un |
| F-ACT-012 | Unreachable actor-core modules | hp-recompute-hooks: wire vs delete (U-ACT-01); the other orphans are already gone. |
| F-CHT-003 | chat-commands.js orphan | chat-commands.js orphan: wired chat commands are a product feature (U-CHT-01). |
| F-CMB-004 | Live Combat Action Browser executes SWSECombat.runCombatAction, which  | Retiring the old combat action browser: the owner standing instructions already name old Action-Palette-style apps as retirement candidates; what still needs a call is wh |
| F-CMB-010 | 21 unreachable combat modules | Class-C subset done; remaining is the three adapters (wire-or-retire) plus test-only groundwork (U-CMB-01). |
| F-DRD-004 | Orphan stock-droid import cluster and legacy droid utilities | Stock-droid import wizard: wire (AD-009 preserves approved unimplemented features) or retire; class-C utilities are routine. |
| F-FEA-004 | 49 orphan feat modules (~9.8k SLOC), many documented as implemented | 49 orphan feat modules, many documented as implemented: AD-009 preserves approved unimplemented features; per-cluster wire/retire needed. |
| F-FRC-010 | Unreachable Force cluster | Unreachable Force cluster: class-C files plus UNIMPLEMENTED resolution schema and forceful-recovery-picker (wired by a patch). |
| F-GAL-001 | 150 test-only generator modules are an intended-but-unimplemented inte | AD-009 explicitly preserves the GM Datapad generator under scripts/generation/**: do NOT delete. What remains is labeling it intended-unimplemented in the census and whet |
| F-GOV-002 | 55 unreachable governance modules | Class-C subset done; the sentinel layers, integrity UI, audit-trail and export-marking are UNIMPLEMENTED integrations. |
| F-HRL-001 | 14 unreachable house-rule modules: superseded V1 initializer, menus, p | 14 unreachable house-rule modules: per-setting live-reader table is implementable; settings with no live reader are UNIMPLEMENTED (owner). |
| F-INF-001 | 55 unreachable infrastructure modules plus the stale scripts/holonet/s | Class-C subset partly done; cluster (a) diagnostics and (d) PDF export/first-run/keybindings/feature-flags are owner calls. |
| F-MEN-002 | SuggestionEngineCoordinator.initialize() is never called | Wire SuggestionEngineCoordinator.initialize() or declare the anchor/pivot/hook pipeline retired. |
| F-MEN-009 | 69 unreachable modules (~10.7k SLOC) in seven clusters | Seven clusters; five are class C, cluster 2 is the owner call. |
| F-NPC-008 | Orphan NPC panel modules and nonheroic units browser | Orphan NPC panel modules are class C; nonheroic units browser wire-or-retire. |
| F-PAT-007 | 50 unreachable monkey-patch sites in unreachable modules | Unreachable monkey-patch sites: some are UNIMPLEMENTED feat riders (relentless-attack, sport-hunter); AD-009 vs AD-007. |
| F-PRG-018 | Unreachable module clusters (75 census-unreachable modules, ~12k SLOC) | 75 census-unreachable modules; content/ and forecast/ need wire-or-retire triage. |
| F-ROL-003 | Unreachable roll modules | V1 helpers are class C; test-only expression modules are an UNIMPLEMENTED question. |
| F-UIS-007 | Legacy floating apps beside Holopad/GM Datapad | Retire gm-store-dashboard and legacy floating apps beside Holopad: product call, partly standing instruction (old standalone apps are retirement candidates). |
| F-VEH-007 | Undeclared tracked vehicle pack artefacts and a stale branch-pinned wo | Undeclared tracked vehicle pack artifacts and stale workflow (CR-12). |

## 3. OD-RETIRE in detail

Census of the 475 runtime scripts flagged unreachable, test-only, tool-only or string-referenced (live scan at HEAD; the ratchet counts 276 of them as orphan/importers-only). I classified each by what it is, using only static evidence; counts are heuristics, not deletion proof.

| Class | Meaning | Modules | SLOC | Treatment proposed |
|---|---|---|---|---|
| R1 | Static-proof unreachable, no tests, no global/hook/dynamic reference | 114 (only **72** are also uncited by any finding) | 21.9k | Only class that can be deletion candidates; each batch must pass the zero-reference script (name, exported symbols, templates, CSS, `system.json`, workflows, tools, tests, docs, packs) |
| R2 | Self-registering at load (`Hooks.on`), never imported | 75 | 12.3k | Treat as wired-by-omission: would activate if imported. Preserve unless the owner retires the feature |
| R2b | Name appears in a runtime string (dynamic import / registry key) | 52 | 14.0k | Not provably dead. Resolve each string first |
| R3 | Assigns a global (`window.`, `globalThis.`, `game.swse`, `CONFIG.SWSE`) | 52 | 9.3k | Macro-facing: D-1 decides; never auto-deleted |
| R4 | Referenced only by tests/tools | 179 (162 uncited) | 24.5k | Behavior is pinned by tests but unwired: either wire or retire the feature (D-2 table); deleting also deletes its tests |
| R5 | Evidence/diagnostic path patterns | 3 | 0.5k | Historical/certification records keep, never deleted |

Overlay: 34 of the R1 modules, 32 of R2, 26 of R2b, 46 of R3 and 11 of R4 are cited in the finding register with wording such as UNIMPLEMENTED / intended / wire-or-retire. **Those are the AD-009 population (approved-but-unimplemented) and must be preserved by default.**

Recommended policy (for owner adoption, not adopted): (1) AD-009 stays the default: unreachable never authorizes deletion. (2) Standing pre-approval only for R1 modules that are uncited, have no tests and pass the zero-reference script; one batch per domain, evidence attached, tests that pin presence rewritten to pin absence. (3) R2/R2b/R4: owner answers wire or retire once per cluster using the table above. (4) R3: governed by D-1. (5) R5: never deleted. (6) A deletion batch lowers the ratchet in the same commit. Alternative: no standing pre-approval, every batch individually approved (safe, slower). Consequence of the recommendation: roughly 70 modules can proceed without further questions; the other ~400 wait for cluster rulings.

## 4. OD-ECON in detail

What TransactionEngine actually guarantees (`docs/architecture/v2-contracts/TE-settlement-guarantees.md`, same-client, offline-tested): one in-flight operation per lock key (per client memory, **no cross-client exclusion**), a recoverable snapshot before mutating, honest outcomes (success / definitive failure / rolledBack / compensated / indeterminate), refund by read-compare-restore, and **no atomicity across documents** (transfers and wallet+asset are verified sequences). Foundry has no multi-document transaction, so none is promised.

What each non-TE flow does today:
- Game wagers: `game-credit-escrow-service` already routes every debit/payout/refund through `TransactionEngine.executeCreditAdjustment`; escrow state lives in the game session store. F-GAM-002 is the multi-seat settlement being a compensating saga, which is exactly what TE.6 documents; F-GAM-001 is a distinct defect (invites use `credit-buy-in`, escrow does not recognize that mode).
- Party Fund: a world setting plus a 100-entry ledger setting in `holonet-messenger-service.js` (no actor, so no TE snapshot/audit); also debited by vehicle ammunition purchase. AD-004 already says it keeps its function and must not remain an uncoordinated parallel ledger.
- Alchemy, Lineage/progression grants, lightsaber/customization LedgerService plans, sheet credit edits, trade rollback in the messenger: each applies credits through ActorEngine or direct fields with its own compensation or none.

Recommended single V2 policy (not adopted): **TransactionEngine is the only writer of credit values after commit; every multi-party flow is a documented saga of single-actor TE operations** (ordered legs, idempotency key written with the first leg, compensation legs, `indeterminate` surfaced, never claimed atomic). Party Fund is represented as a wallet that TE can snapshot and audit; progression credits stay in draft until the finalizer commit and post-commit awards use `executeCreditAdjustment` with a stable event id; manual sheet edits go through a TE "manual-adjustment" context so the ledger has no blind spot; the messenger's private whole-actor rollback engine is replaced by the TE transfer path.

Narrow questions the owner must answer (everything else follows):
1. Party Fund representation. Options: (a) a dedicated wallet document (recommended: reuses TE snapshots/audit; needs a one-time balance import); (b) keep the setting and add a TE settings-wallet adapter (no data migration, but TE recovery would have to snapshot a setting); (c) keep as a documented exception with a parity test (leaves a parallel ledger, contradicting AD-004's direction).
2. Party Fund semantics: who may spend, how ammunition purchases and trade payouts draw (rules/product; AD-004 says OWNER_DECISION_REQUIRED).
3. PvP wager escrow rules for Holonet-created sessions (DECISIONS lists as not decided); until answered F-GAM-001 stays a known defect, not fixed by guessing.
4. Should GM/player manual sheet credit edits be ledgered, or exempt?

Why decide first: PKG-G1's messenger seam, EXT-ECON (13 findings) and part of F-VEH-006 would otherwise be refactored against two different models.

## 5. The 11 staged files

| Staged change | Tracker finding | What consumes it at HEAD | Intended functionality | Authority for removal |
|---|---|---|---|---|
| D `scripts/apps/custom-item-dialog.js` | F-EQP-003 (PARTIALLY_COMPLETE_BLOCKED, 2 of 3 files remain) | No importer; no tests; `system.json` does not load it | Dialog for creating custom items/talents/feats/force powers (GM custom-content creation) | Register says "Delete after owner confirms no macro use" and "verify before delete". Not recorded as approved. It is custom-content tooling, so AD-009 may apply. **No authorizing ruling found** |
| D `styles/apps/custom-item-dialog.css` | F-EQP-003 | Not imported by `system.json`/index; only its own selectors | Styling for that dialog | Follows the dialog |
| D `customization-workbench-app.js`, `raw-customization-workbench-app.js`, `unified-workbench-integration.js` | F-CUS-006 (10 of 13 files still remain) | Only the `index.js` barrel | Deprecated wrappers whose headers say they exist "so older imports **and macros** do not resurrect" the old UI | Register: "Delete C set after macro/pack grep". Legacy inventory: "DELETE-CANDIDATE after routers are re-pointed". Standing instructions class D/E. **Macro grep is name-based and cannot see world macros; owner confirmation not recorded** |
| D `scripts/apps/customization/index.js` | F-CUS-006 | No importer found (name grep) | Public barrel re-exporting the launchers | Same as above |
| M `changed-path.js`, `droid-emitter.js`, `ship-emitter.js`, A `holonet-emitter-owner-field.test.mjs`, M equipment test | F-HOL-004 (PARTIALLY_COMPLETE_BLOCKED) | Holonet hooks | Notify an owner of droid/ship damage | Not a deletion; bug fix |

Notes: the live macro entry points survive either way (`window.openCustomizationWorkbench` / `CONFIG.SWSE.openCustomizationWorkbench` live in `item-customization-router.js`, not in the deleted files). The deleted wrappers are classes only reachable by ES import path.

Emitter fix, independently: the owner field written by `AssetGrantService`/acquisition is `system.ownedByActorId`; emitters read `system.ownedBy`/`system.attachedTo`, which nothing writes, so they returned at the owner check. Reading the canonical field first with the legacy names as fallback is small, behavior-preserving for already-working data and correct for real data. Weaknesses: the new test pins source text for the emitters (a behavior test with an actor + hook stub would be stronger), ship HP schema (hp vs hull) is a separate open point in F-HOL-004, and live notification delivery is post-merge acceptance. **Recommendation: reviewable and committable on its own.** The deletions: hold until D-1 is answered; if the owner approves, commit as a separate commit with the register notes updated to cite the approval.

## 6. Review of A1, A2, C1, C2, D1

- **Public surface.** `ActorEngine` is exported to macros (`game.swse.ActorEngine`, `globalThis.SWSE.ActorEngine`, `forcePointReceipts` helpers); PHASE-3N says public methods stay unchanged; `applyDelta` is classified RETAIN_PENDING_PARITY with a characterization test. **No public ActorEngine method or macro-facing global is deleted by any package without D-1.** A1's end state: one internal entry, public methods retained as adapters, deprecation noted in the contract.
- **A1 vs D1 overlap.** Both listed the finalizer. Boundary now: A1 owns ActorEngine-side plan entry/adapters and the plan shape contract; D1 owns the finalizer body and consumes the plan shape. D1 depends on A1.
- **A1 vs A2.** A2 extracts the plan executor that A1 changes; A2 after A1, one extraction per commit, public API unchanged (`updateActor`, `updateOwnedItems`, etc.).
- **C1 vs C2 vs D1 vs E1.** Both C1 (ability/BAB reads, draft level input) and C2 (SchemaAdapters fallbacks) touch SchemaAdapters/PrerequisiteChecker: C1 first, C2's fallback step after D-1. D1 uses the draft-level input C1 introduces (new dependency). E1 folds the PrerequisiteChecker patch after C1+D1. C1's boot-order proof for the class registry should be a test, not wait for H3's init-order work.
- **C2.** Highest regression surface (every roll/defense). Requires golden modifier snapshots across actor archetypes *before* any collector moves; ordering/stacking must be byte-identical; no stacking or bonus-type change (rules authority).
- **D1.** Finalizer is runtime-risky; each inline branch removal needs an equivalence test over a build corpus; draft-store merge needs a resume-fidelity test; progression finalization failure-injection suites stay green.
- **Duplicated work check.** F-ACT-004/005 (A1) and F-X-003-style probe notes both touch allow-lists: handled once in A1. F-MEN-005 (C1) and F-SKL-002 (C1) share suggestion readers: same package, same commits.

## 7. Architectural correctness vs optional size reduction

| Item | Kind | Justification / gate |
|---|---|---|
| A1, C1, C2 registry, D1 inline-branch deletion, E1/E2 patch folds, E3 single follower writer, F-HOL/economy routing | ARCHITECTURAL-REQUIRED | Each removes a duplicate authority or load-order coupling |
| PKG-A2 ActorEngine decomposition | **OPTIONAL-SIZE** unless an extraction removes a second owner of a rule | Proceed per seam only if the new module has a single owner and is imported only by ActorEngine |
| PKG-G1 sheet / workbench / item-sheet / roll-config splits | **OPTIONAL-SIZE** except roll-config skill-total authority (that part is C2) and the messenger economy seam (REQUIRED after D-3) | Binding-inventory test must show identical wiring; otherwise leave the file whole |
| MetaResourceFeatResolver split (F1) | OPTIONAL-SIZE | Pinned by CI guards; do only if the split separates reroll supersession from rule reading |
| PKG-H4 performance | MEASUREMENT-ONLY | No code change without a measurement |

Practical effect: Wave 4 is a gate, not a promise; the structurally complete V2 target is met at the end of Wave 3 plus the decided groups.

## 8. One dependency-valid sequence

Gates (owner, parallel, no code): D-1, D-2 (after D-1), D-3, D-4 as needed; D-5..D-22 whenever.

1. **PKG-A1** (independent) 
2. **PKG-C1** (independent; may run beside A1)
3. **PKG-C2** (independent; golden snapshots first)
4. **PKG-D1** (needs A1, C1)
5. **PKG-E1** (needs C1, D1)
6. **PKG-E2** (needs C2)
7. **PKG-E3** (independent; cross-actor storage detail waits for D-4)
8. **PKG-F2** (needs C1) — **PKG-F1**, **PKG-F3** (independent; may fill any idle slot, F3 can go first)
9. EXT groups as their decisions arrive: EXT-ECON (D-3), EXT-FLAGS (D-4), EXT-RULES (each ruling), EXT-PRODUCT (each choice)
10. **PKG-G1** (needs C2; messenger seam needs D-3) and **PKG-A2** (needs A1) — optional-size gates
11. **PKG-H1** (needs D-1, D-2), **PKG-H3** (needs E1, E2; ratchet step needs D-21)
12. **PKG-H2**, **PKG-H4** (independent; any time)
13. Pre-merge integration review.

Independent now: A1, C1, C2, E3, F1, F3, H2, H4. Longest chain: A1 -> D1 -> E1 -> H3 (also C1 -> D1).

## 9. Not done / uncertainty

- Package membership of individual findings is judgment; only coverage is machine-checked.
- Class counts in section 3 are heuristic (regex over file text), not deletion proof.
- The Party Fund and escrow descriptions come from reading the entry points listed in the register and the escrow service header, not a full flow trace.
- Nothing here has been run in Foundry.
