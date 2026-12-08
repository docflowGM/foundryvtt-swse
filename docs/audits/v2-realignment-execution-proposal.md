# SWSE V2 — Owner-Approved Architectural Execution Proposal (DRAFT, planning only)

Status: proposal for owner review. Nothing here authorizes implementation. No production code, tracker status, original queue, staged file or generated report was changed; nothing was committed or pushed. Live Foundry testing remains post-merge.
Generated companions (reproducible): `replanned-queue.json`, `v2-realignment-execution-plan.md`, `v2-realignment-owner-decisions.md`, `v2-realignment-dependency-map.md`, `module-disposition-ledger.json`. Superseded: the 16-package/4-blocker structure in `v2-realignment-decision-brief.md` (its analysis sections stay valid; its decision recommendations are replaced by section 1-3 below).

## 0. Baseline re-verified (HEAD `df8a73c39`, PR #1190 open, unmerged)

274 findings; 130 unresolved (85 OPEN, 34 PARTIALLY_COMPLETE_BLOCKED, 11 OWNER_DECISION_REQUIRED); 84 flagged / 75 flagged-unresolved / 77 with status / 79 classified (the 77 plus F-CMB-005 and F-CMB-006); 11 staged files unchanged; 475 disconnected modules; PR still draft-state unchanged. The earlier "16 packages (83) + 4 blocker groups (47)" structure is revised below to **22 packages (121 findings) + 1 blocker group (9 findings)** because the rulings dissolved three blocker groups.

## 1. The 11 approved rulings, as interpreted

| # | Ruling | Interpretation used in the plan |
|---|---|---|
| 1 | D-1 narrow public-API compatibility | Inventory documented public interfaces (`game.swse.*`, `globalThis.SWSE.*`, documented `window.*`); keep them as thin delegators into canonical authorities with behavioral tests and documented deprecations; no legacy mechanical engines; no assumption that unknown world macros exist. A method like `ActorEngine.applyDelta` is kept only if it is in the intended public contract; characterization tests do not make it permanent |
| 2 | D-2 controlled retirement | Every disconnected module gets a reviewed disposition: INTEGRATE / REPLACE / RETIRE / HOLD FOR RULES REVIEW / RETAIN AS DEVELOPMENT EVIDENCE; zero-reference proof is necessary, never sufficient; one authoritative implementation per responsibility |
| 3 | D-3 one economic authority | TransactionEngine governs every currency change (characters, Party Fund, purchases/sales, trades, wagers/escrow, awards, starting credits, GM adjustments) |
| 4 | D-3 Party Fund | Stays; balance and history become TE-governed; dedicated wallet direction approved, **schema pending design review (P-1)** |
| 5 | D-3 multi-party settlement | Durable recoverable settlement: stable ids, idempotency keys, preflight, persistent settlement records, ordered steps, verification, targeted compensation, explicit INDETERMINATE, GM reconcile; no atomicity claim |
| 6 | D-3 progression credits | Two-stage: finalizer commits non-currency changes via ActorEngine; a separate TE operation applies the currency grant idempotently (section 8) |
| 7 | D-3 manual adjustments | Players cannot edit balances; authorized game operations and permission-checked GM adjustments only, always ledgered |
| 8 | D-4 flag namespace | `foundryvtt-swse` exclusively; no migration; prototype bridge retired |
| 9 | D-4 nonmechanical metadata exception | Direct writes allowed for cosmetic/advisory metadata only, with owner, permission check, canonical namespace and no recalc/rerender |
| 10 | D-21 layers | Adopt the layer model as incremental CI ratchets with measured baselines and declared exceptions |
| 11 | D-22 clean cutover | No historical-world compatibility; retire unneeded migration code and schema bridges; keep only what current data, dev workflows or a supported import need |

Foundational policy (no hypothetical-user compatibility, no discarding unique functionality, no invented rules) is applied throughout.

## 2. The six foundational clusters reconciled

| Cluster | Result |
|---|---|
| D-1 (was OD-COMPAT) | Resolved. F-VEH-012 and F-CMB-005 move to routine packages (F2, E2). A1 gains an inventory step; `applyDelta` is decided by the inventory test |
| D-2 (was OD-RETIRE) | Resolved as policy. The 20 flagged findings become ledger-review items (routine). Wire-or-retire is no longer an owner table: it is INTEGRATE/REPLACE/RETIRE per module |
| D-3 (was OD-ECON) | Resolved as direction: 10 of 11 flagged findings. Residual: P-1 (wallet schema), P-3 (F-GAM-001 only) |
| D-4 (was OD-FLAGS) | Resolved. All 8 flagged findings plus F-MIG-003 close under one package (E4) |
| D-21 | Resolved. F-X-002 -> H3 (early, independent) |
| D-22 | Resolved. F-MIG-001 -> H1 ledger review; F-MIG-003 becomes unnecessary |

## 3. Revised genuinely unresolved owner decisions

| ID | Findings | Question | Recommended | Alternatives | Blocks |
|---|---|---|---|---|---|
| **P-1** | F-HOL-003, F-VEH-006 (wallet part of B1) | Party Fund wallet schema (section 7) | Hidden GM-owned actor of existing type, identified by a flag | New `account` actor subtype; setting-backed adapter | B1 wallet step only |
| **P-3** | F-GAM-001 | Do Holonet invites support credit wagers? | Yes; map the Holonet wager mode to the canonical escrow mode | Remove the mode from Holonet invites | F-GAM-001 only |
| **P-4** | F-SPC-002 | Who may trigger atomic species replacement? | GM-approved flow | player-initiated at level-up; direct GM only | F-SPC-002 only |
| **R-1..R-9** | F-CMB-006, F-CUS-002, F-DRD-001, F-FEA-007, F-FEA-008, F-FRC-002, F-PRG-009, F-PRG-019, F-VEH-003 | Published-rules rulings (registered as AUD-RQ-06/09/12/13/22/23/31 and DEFERRED_RULES_REVIEW). Architecture rulings do not decide them | none (source citation needed) | per register entry | each only its own finding |

Everything else formerly flagged is now resolved by a ruling, an existing authority, or routine engineering (counts: 43 resolved by rulings, 21 routine, 3 existing authority, 1 post-merge, 9 rules, 2 product).

### Newly unblocked findings
D-3: F-ABL-002, F-FRC-005, F-GAM-002, F-HOL-002, F-HOL-003, F-STO-003, F-STO-004, F-STO-005, F-UIS-001, F-VEH-006 (10). D-4: F-ACT-009, F-GAL-003, F-HOL-005, F-INF-005, F-MEN-001, F-NPC-002, F-PAT-005, F-UIS-003 (8). D-2: 21 findings (the former wire/retire table plus F-VEH-001). D-1: F-VEH-012, F-CMB-005. D-21: F-X-002. D-22: F-MIG-001. Routine now: F-CUS-001, F-EQP-005, F-FEA-003 (diff report first), F-MEN-012, F-VEH-002.

Routine engineering decisions now covered by approved architecture (no new ruling): everything in the lists above, the `credit-buy-in` mapping fix mechanics, the Party Fund UI port, nonmechanical-metadata classification per write site, `applyDelta` disposition by the inventory test. **Need a new ruling:** only P-1, P-3, P-4 and R-1..R-9.

## 4. Package structure (22 packages; one blocker group)

| Wave | Package | Findings | Complexity | Kind | Depends on |
|---|---|---|---|---|---|
| 1 | PKG-A1 mutation-plan convergence + public API inventory | 3 | Medium | required | none |
| 1 | PKG-C1 prerequisite/class/skill readers | 5 | Medium | required | none |
| 1 | PKG-C2 ModifierEngine registry + derived readers | 3 | Large | required | none |
| 1 | PKG-E4 canonical flag namespace (new) | 8 | Medium | required | none |
| 1 | PKG-H3 dependency-layer ratchet (early, split from composition root) | 1 | Medium | required | none |
| 2 | PKG-B1 TE currency authority + Party Fund wallet (new) | 6 | Large | required | A1 |
| 2 | PKG-D1 finalizer convergence | 4 | Large | required | A1, C1 |
| 2 | PKG-E2 combat/Force/feat wrapper chains | 6 | Large | required | C2 |
| 2 | PKG-E3 follower writes | 4 | Medium | required | E4 |
| 3 | PKG-B2 Holonet and game settlement (new) | 5 | Large | required | B1 |
| 3 | PKG-D2 progression credit settlement (new) | 2 | Large | required | D1, B1 |
| 3 | PKG-E1 progression/prerequisite patch fold | 5 | Medium | required | C1, D1, E4 |
| 3 | PKG-F1 chat/turn events | 3 | Medium | required + optional split | none |
| 3 | PKG-F2 customization/droid/vehicle cleanup | 9 | Medium | required | C1 |
| 3 | PKG-F3 emitter alignment | 1 | Small | required | none |
| 4 | PKG-F4 approved-but-unwired feature integration (new) | 3 | Large | required | A1, F2 |
| 4 | PKG-A2 ActorEngine decomposition | 1 | Critical | optional per seam | A1 |
| 4 | PKG-G1 large-surface decomposition | 5 | Large | optional per seam | C2, B2 |
| 5 | PKG-H1 functionality-aware disposition and retirement | 31 | Large | required | A1, E1, E2, F2, F4 |
| 5 | PKG-H2 documentation | 8 | Small | required | none |
| 5 | PKG-H4 performance measurement | 7 | Small | measurement | none |
| 5 | PKG-H5 explicit composition root (new) | 1 | Medium | required | E1, E2, H3 |
| blocker | EXT-RULES | 9 | n/a | owner rulings | each own finding |

Full 12-field package cards are in the generated execution plan. Independent now: A1, C1, C2, E4, H3, F1, F3, H2, H4. Longest chains: A1 -> B1 -> B2 -> G1 and A1/C1 -> D1 -> E1 -> H1. Large decomposition (A2, G1, F1 resolver split) is never mandatory by size: each seam must pass a boundary test (single owner, imported only through the facade, binding inventory unchanged) or stay whole; the Holonet economy seam is required and lives in B2.

## 5. Dependency sequencing (dependency-valid, deterministic)

1 A1, 2 C1, 3 C2, 4 E4, 5 H3 (all independent; may run in parallel) -> 6 B1, 7 D1, 8 E2, 9 E3 -> 10 B2, 11 D2, 12 E1, 13 F1, 14 F2, 15 F3 -> 16 A2*, 17 F4, 18 G1* -> 19 H1, 20 H2, 21 H4, 22 H5 -> pre-merge offline integration review. (*optional per seam.)
This matches the requested priorities: readers, mutation plans, modifiers, progression + settlement design (D1/B1/D2), patch consolidation, domain integration, economy convergence (B2), retirement, optional decomposition, infrastructure ratchet, final review. Deviation, with reason: the layer ratchet (H3) and flag namespace (E4) start in wave 1 because they only add enforcement/measurement and prevent regrowth during later waves.

## 6. Open design points that are routine (no ruling)
TE idempotency-key facility and durable settlement record (extend `credit-settlements.js`; today TE has no idempotency key); GM reconcile generalizing `reconcileAssetSale`/`compensateUnverified`; honest handling of the per-client in-memory lock (the key makes cross-client duplicates harmless; same-client lock stays; live multi-client behavior stays post-merge acceptance).

## 7. Recommended Party Fund account model (P-1; recommendation, not a decision)

Smallest design satisfying durable identity, controlled permissions, TE governance, recoverable balance, auditable ledger and no competing authority, using existing infrastructure (`template.json` actor types are character/npc/droid/vehicle; TE snapshots, audit flags and recovery are actor-based):

- **Recommended (A): a singleton Actor of an existing type (npc), GM-owned, default ownership NONE, name "Party Fund", identified by `flags.foundryvtt-swse.accountRole = 'party-fund'`**, created lazily when Party Fund is enabled (no import: D-22). `system.credits` is the balance; TE audit entries (existing `transactions` flag records) are the ledger; the Holonet "ledger" view is `TransactionEngine.getActorTransactions(wallet)`. Settings keep only configuration (`holonetPartyFundEnabled`, `holonetPartyFundDefaultCutPercent`); `holonetPartyFundBalance` and `holonetPartyFundLedger` are removed. Player contributions/spending execute as GM-mediated TE transfers (the existing `_gm*` pattern), so players need no wallet permissions. Needs: sidebar/token/combat/follower guards so the account never appears as a playable NPC; those guards are part of B1 tests.
- Alternative (B): new `account` actor subtype with its own data model. Cleaner semantics, but new type registration, template and model; larger blast radius.
- Alternative (C): keep world settings with a TE settings-wallet adapter. No document, but TE snapshot/recovery cannot cover a setting and a parallel ledger remains in effect; contradicts D-3.
Consequence of A: smallest change, reuses all TE guarantees; cost: an actor that must be hidden and guarded.

## 8. Two-stage progression-credit settlement (design)

1. Progression computes the canonical grant (Lineage, starting credits, class-derived values; amounts and sources from existing authorities, never invented) and stores it in the draft/session as `creditGrant{grantId, amount, source}`; `grantId = hash(actorId, finalizationId, source)`.
2. Stage 1 — `ProgressionFinalizer` commits all non-currency changes through ActorEngine and, in the same commit, writes `creditSettlement{state: PENDING, grantId, amount, source}`. States: NONE, PENDING, COMPLETED, FAILED, INDETERMINATE. Stage 1 never writes credits.
3. Stage 2 — `TransactionEngine.executeCreditAdjustment({ actor, amount, context:'progression-credit-grant', idempotencyKey: grantId })`. A second request with the same key returns the first result instead of paying again. Success -> a small ActorEngine update sets COMPLETED.
4. Recovery: crash between ledger entry and COMPLETED -> reconcile finds the ledger entry by key and marks COMPLETED without paying again. FAILED stays PENDING-retryable; INDETERMINATE is surfaced to the GM reconcile tool. No path re-runs Stage 1.
5. Direct progression currency writes are removed (probe P-A10 ratchet). Tests: injected failure before/after stage 1, between ledger and marker, after marker; duplicate settle; retry; no repeated progression; stable grant ids.

## 9. 475-module functionality and disposition strategy

`module-disposition-ledger.json` (generated, reproducible with `--ledger`) lists all 475 modules with: path, domain, reachability, class, SLOC, purpose hint (header), exports, importers, direct tests, citing findings, routing package, and an empty review block; every disposition is `UNREVIEWED`. Classes (investigation categories only): R1 113 (static-proof unreachable), R2 79 (hook-registering), R2b 48 (named in runtime strings), R3 48 (set globals), R4 187 (test/tool-only); R5 evidence modules fall into R1 by heuristic and are flagged by path review. 71 modules (R1, uncited, untested) are the high-priority review pool; **none is deleted on this basis**.

Review procedure per module: read it; identify purpose and registrations; locate the V2 equivalent; list unique behavior/data; check tests and docs; choose a disposition; record risk. INTEGRATE/REPLACE items become tasks in the routing package with behavior tests before the source is retired; RETIRE batches remove file, references, tests, styles, templates, registrations in one commit and lower the ratchet; HOLD items enter the rules register; evidence modules are retained and excluded from runtime accounting. Review order: high-priority pool, then R2/R2b (wired-by-omission features), R3 (public-API inventory from A1), R4 (tests as behavior evidence). Pilots already grounded: vehicle import wizard -> F4 (INTEGRATE into vehicle authority), custom-item-dialog (below), mentor coordinator (F-MEN-002) and 49 orphan feat modules (F-FEA-004) -> ledger review.

## 10. The 11 staged files

| # | Staged change | Finding | Consumers | Intended functionality | Authority | Classification |
|---|---|---|---|---|---|---|
| 1 | D `scripts/apps/custom-item-dialog.js` | F-EQP-003 | none (no importer, not in `system.json`) | Detailed create-weapon/armor/shield/equipment/feat/talent/force-power dialogs | D-2. Live replacement exists: `EntityCreateBrowser` (public `game.swse.EntityCreateBrowser`) covers the same item types via the safe item factory | **NEEDS CANONICAL INTEGRATION**: produce a field-by-field parity report (the old dialog's per-type forms vs the browser's); integrate any missing field/option into `EntityCreateBrowser`, then RETIRE |
| 2 | D `styles/apps/custom-item-dialog.css` | F-EQP-003 | not imported | styling of #1 | follows #1 | NEEDS CANONICAL INTEGRATION (with #1) |
| 3 | D `customization-workbench-app.js` | F-CUS-006 | only barrel #6 | deprecated wrapper delegating to `openItemCustomizationByReference` | not a documented public contract (absent from runtime-entrypoints doc and contracts); live public launcher `window.openCustomizationWorkbench` stays in the router | **READY FOR FUTURE APPROVAL** (RETIRE; no thin delegate needed) |
| 4 | D `raw-customization-workbench-app.js` | F-CUS-006 | only barrel | deprecated wrapper | same | **READY FOR FUTURE APPROVAL** |
| 5 | D `unified-workbench-integration.js` | F-CUS-006 | only barrel | prototype-patch shim on the character sheet | AD-007 forbids replacement shims; not public | **READY FOR FUTURE APPROVAL** |
| 6 | D `scripts/apps/customization/index.js` | F-CUS-006 | no importer | barrel re-exporting launchers | live launchers exported from the router | **READY FOR FUTURE APPROVAL** (keep router public globals) |
| 7 | M `changed-path.js` (+`ownerActorIdOf`) | F-HOL-004 | emitters | owner resolution | D-22: read `system.ownedByActorId` only | **WITHDRAW OR REWORK**: drop the `ownedBy`/`attachedTo` fallback |
| 8 | M `droid-emitter.js` | F-HOL-004 | hooks | droid HP notifications | same | **NEEDS BEHAVIORAL TEST** + rework with #7 |
| 9 | M `ship-emitter.js` | F-HOL-004 | hooks | ship HP/shield notifications | same | **NEEDS BEHAVIORAL TEST** + rework |
| 10 | A `holonet-emitter-owner-field.test.mjs` | F-HOL-004 | tests | asserts legacy fallback and source text | pins a policy the owner rejected and is text-only | **WITHDRAW OR REWORK** into a behavior test with stub hook/users/game |
| 11 | M `equipment-e4c1-wp1-wp2-foundation.test.mjs` | F-EQP-003 | tests | replaces an `equipped:false` source-count assertion with a file-absence assertion | depends on #1 | **NEEDS CANONICAL INTEGRATION** (follows #1; note the removed assertion pinned the dialog's armor `equipped:false`, so parity must cover armor) |

Index untouched. The emitter work is re-scoped into PKG-F3 (canonical field only, behavior test); the wrapper deletions are in PKG-F2 and can be approved as one batch; the dialog waits for the parity report. Tracker entries for F-HOL-004, F-EQP-003 and F-CUS-006 remain as they are.

## 11. Revised implementation sequence
See section 5 and the generated execution plan. First five recommended: **A1, C1, C2, E4, H3** (all independent, each with a clear boundary), then B1 (after the P-1 review of the wallet schema) and D1.

## 12. Validation and generator results
- `tools/architecture-census/generate-replanned-queue.mjs` (new, untracked) builds the queue, plan, owner-decision and dependency drafts, and (with `--ledger`) the 475-module skeleton, deterministically from the live tracker plus `realignment-plan-input.json`; it refuses to write the tracker or `docs/audits/v2-180-findings-queue.json`.
- `tools/architecture-census/validate-replanned-queue.mjs`: 130 unresolved = 130 assigned (22 packages + 1 blocker group), 0 missing/duplicate/stale/unknown; dependency graph acyclic; no dependency points to a later wave; independent flags consistent; required package fields present; decision gates match pending decisions; resolved decisions are not represented as blockers; committed drafts equal a fresh regeneration; generator output identical across two in-memory runs. Ten injected faults (missing, duplicate, stale, unknown, dangling, cycle, future-wave, resolved-still-blocker, missing pending gate, empty field) are all detected. The validator caught two stale independence flags during this pass (E3, F2), now fixed in the input.
- Not validated: placement judgment of each finding; ledger class heuristics (regexes); the Party Fund and settlement designs (read from code, not run).

## 13. Exact approvals still needed before implementation
1. Approve (or amend) this 22-package structure, wave order and the optional-per-seam rule for A2/G1/F1.
2. Authorize committing the planning artifacts (queue draft, generated docs, generator, validator, ledger skeleton) as a docs/tools commit, separate from the staged files.
3. P-1: review the Party Fund wallet schema before B1's wallet step (B1's other work is unblocked).
4. P-3 and P-4 (each blocks one finding only).
5. R-1..R-9 only when a package reaches them; nothing waits on them.
6. Staged files: approve the wrapper batch (#3-#6) for a separate commit; approve rework of #7-#10 as part of F3; approve the parity-report step for #1, #2, #11.
No reaffirmation of the 11 rulings is requested.
