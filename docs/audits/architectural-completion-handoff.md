# Operation Architectural Completion — continuation handoff

Branch `refactor/coordinated-backlog-completion`, PR #1190 (open, **not merged, do not merge**). Latest pushed head at the time of writing: see `git log -1 origin/refactor/coordinated-backlog-completion`.

## Verified CI status (exact commits)
| Commit | Content | Rolling validation |
|---|---|---|
| `dbce650c6` | planning foundation (22-package plan, generator, validator, module ledger) | success |
| `ab8e950a1` | PKG-H3 layer ratchet (D-21), AD-011..AD-016 | success |
| `7bc15e568` | PKG-E4 flag namespace convergence (D-4) | cancelled by the next push; covered by `e659217c0` |
| `e659217c0` | tracker evidence for E4/H3 | success (all four check suites) |
| `19f130d40`, `0ad8dfa8e`, `24651ec87` | PKG-A1 slice (API inventory guard, `applyDelta` retired), PKG-F3 (emitter owner field), generated-report restore, tracker evidence | pending at time of writing — verify with `gh api repos/docflowGM/foundryvtt-swse/commits/<sha>/check-runs` |

## Working method (so the next session can resume exactly)
- Primary checkout `/home/user/foundryvtt-swse` keeps the **11 preexisting staged files** (customization wrapper deletions, custom-item-dialog, emitter change, two tests). Patch of the staged state: `/tmp/staged11.patch` (sha256 `9295cc90ff66fef7d9ccd239006b3c6af5e13dbfb3378194b2238572afc5d622`; regenerate with `git diff --cached --binary`). They are in **no** commit. The emitter portion is superseded by `19f130d40` (canonical `ownedByActorId` only + behavior test); the custom-item-dialog/wrapper deletions are still awaiting disposition (see proposal §10: wrappers = RETIRE candidates, dialog = needs a field-parity report against `EntityCreateBrowser`).
- All implementation is done in a detached worktree (`git worktree add --detach /tmp/wt HEAD`) and pushed with `git push origin HEAD:refactor/coordinated-backlog-completion`. Local CI mirror: `/tmp/ci-wt.sh` (full rolling tests + syntax + the CI step list in `/tmp/ci-steps.txt` + canonical build checks + ratchet + tracker check). **It runs `git add -A`**: never leave `node_modules`/scratch files in the worktree (excluded via `.git/info/exclude`), and restore `docs/audits/generated/*` before committing (the feat inventory audit rewrites it).
- Codemod tooling used for D-4 lives only in `/tmp/ast` (acorn, not a repo dependency): `codemod.mjs`, `codemod2.mjs`, `codemod3.mjs`, `mergedups.mjs`, `datamod.mjs`. The result is committed; they are not needed again.

## Completed this operation
- **Planning foundation** committed (`dbce650c6`): generator/validator (`tools/architecture-census/generate-replanned-queue.mjs`, `validate-replanned-queue.mjs`), plan input, module-disposition ledger skeleton (475 modules, all `UNREVIEWED`).
- **PKG-H3 / D-21** (`ab8e950a1`): A-P1 layers in `tools/architecture-census/layers.mjs`; `P-LAYER-up` baseline 624 upward edges in 110 domain pairs; `--adopt-new` seeds limits for new probes.
- **PKG-E4 / D-4 / D-22** (`7bc15e568`): `foundryvtt-swse` is the only SWSE flag namespace — 1,400+ code/test/tool/template sites by AST codemod, packs/data by exact key rename, Document.prototype bridge and actor-base remap removed, force-point pool dual-copy merge removed, `P-FLAG-legacy` ratchet at 0, `tests/flag-namespace-canonical.test.mjs`. Collision found and fixed (`flags.foundryvtt-swse.acquisition` is the Store reference; the sheet no longer mirrors progression acquisition there). Talent-pack certification ladder (13 phases) is preserved through `tools/lib/certified-talent-pack-view.mjs` (exact inverse rename, verified by `tools/check-talent-flag-namespace-d4.mjs`); tests that pin historical bytes opt in via `tools/run-rolling-tests.mjs` (`CERTIFIED_PACK_VIEW_TESTS`).
- **PKG-A1 (partial)**: public-API inventory + CI guard; `ActorEngine.applyDelta` retired.
- **PKG-F3 (partial)**: droid/ship emitters use `system.ownedByActorId`; behavior test.

## Next packages (dependency order, per `docs/audits/v2-realignment-execution-proposal.md` §5)
1. PKG-A1 remainder: `apply()` (20+ sheet/drop callers) and `applyProgression()` → adapters into `applyMutationPlan` with per-caller equivalence tests; allow-list `computeXpDerived`/derived fold (F-ACT-004/005).
2. PKG-C1 (readers; F-CLS-002 needs Foundry boot-order evidence → post-merge acceptance), PKG-C2 (ModifierEngine registry; golden snapshots first).
3. PKG-D1, then PKG-B1 (TE idempotency key, durable settlement records, GM reconcile; Party Fund wallet **after P-1**), PKG-D2 (two-stage progression credit settlement), PKG-B2.
4. PKG-E1/E2/E3 (patch folds; follower writer convergence), PKG-E4 remainder (nonmechanical-metadata exception classification for F-MEN-001, F-GAL-003, F-HOL-005, F-UIS-003; F-NPC-002 via E3).
5. PKG-F1/F2/F4, PKG-G1/A2 (optional per seam), PKG-H1 (disposition review of `module-disposition-ledger.json`), H2, H4, H5.

## Genuine owner blockers (deduplicated; one place)
| ID | Findings | Question | Recommended | Work that can proceed | Work that cannot |
|---|---|---|---|---|---|
| P-1 | F-HOL-003, F-VEH-006 | Party Fund wallet representation | hidden GM-owned Actor of an existing type, flagged `accountRole: 'party-fund'`, `system.credits` = balance, TE audit = ledger | TE idempotency/settlement infrastructure, sheet/GM credit paths, Alchemy/LedgerService routing | the wallet itself and the Party Fund UI port |
| P-3 | F-GAM-001 | Do Holonet invites support credit wagers? | yes; map `credit-buy-in` to the canonical escrow mode | escrow/settlement infrastructure | the mode fix and any Holonet wager behavior |
| P-4 | F-SPC-002 | Who may trigger atomic species replacement | GM-approved flow | species ActorEngine plan work | the user-facing workflow |
| R-1..R-9 | F-CMB-006, F-CUS-002, F-DRD-001, F-FEA-007, F-FEA-008, F-FRC-002, F-PRG-009, F-PRG-019, F-VEH-003 | published-rules rulings (AUD-RQ-06/09/12/13/22/23/31, DEFERRED_RULES_REVIEW) | none (source citations needed) | everything else | each finding only |
| S-1 | 11 staged files | disposition of custom-item-dialog + customization wrapper deletions | wrappers RETIRE; dialog after field-parity report vs `EntityCreateBrowser` | — | those deletions |

## Validation facts to re-verify on resume
`node tools/run-rolling-tests.mjs` (978+ tests), `node tools/architecture-census/check-architecture.mjs` (ratchet), `node tools/architecture-census/tracker.mjs check`, `node tools/architecture-census/validate-replanned-queue.mjs`, `node tools/architecture-census/public-api-inventory.mjs --check`, `node tools/check-talent-phase-3c-ci.mjs`. Live Foundry testing remains post-merge (`docs/audits/post-merge-foundry-acceptance-register.md`).


## Update — second working session (resumed from this handoff)
Verified CI (exact commits): `ff73674dc` success; `a3ce49991` success. Later commits (`28d331ae0`, `bb28835bb`) are pushed; verify with `gh api repos/docflowGM/foundryvtt-swse/commits/<sha>/check-runs`.

| Commit | Slice |
|---|---|
| `ff73674dc` | PKG-A1: `ActorEngine.apply()` executes non-adoption plans through `applyMutationPlan` (`legacyPlanToMutationPlan`, per-shape equivalence tests); fixes dropped `updateEmbedded` field updates. `applyProgression()` has zero production callers and its `swseProgressionLevelUp`/`Applied` Holonet hooks never fire: INTEGRATE into the finalizer commit or RETIRE (open). |
| `a3ce49991` | PKG-C2 step 1: `ModifierEngine.SOURCE_COLLECTORS` ordered registry + `tests/modifier-engine-source-registry.test.mjs`. **Defect candidate pinned, not changed:** the async vehicle collector is not awaited, so legacy `installedSystems` modifiers never apply. |
| `28d331ae0` | PKG-H2: status banners + `docs/architecture/v2-contracts/DOCUMENT-INDEX.md` (no deletions). |
| `bb28835bb` | PKG-F1: remaining gameplay chat posts through `SWSEChat`; `tests/chat-single-authority-callers.test.mjs`. |

Still next (unchanged order): C2 golden modifier snapshots then collector moves; C1 (F-DAT-001 level reader, F-SKL-002 normalizer equivalence, F-TAL-009 drift test; F-CLS-002 needs Foundry boot evidence); D1/B1/D2/B2; E1-E3; E4 metadata-exception classification; F2/F4; G1/A2 (optional); H1 ledger review; H4; H5. Owner blockers unchanged (P-1, P-3, P-4, R-1..R-9, S-1).


## Update — third working session
Verified CI (exact commits): `afc277865`, `90c1d951d`, `7c8585771`, `f96fd04f9`, `68336399f`, `3c6ac1df7`, `5a5c7c3da`, `857e21fb7` all four suites green (`29e358f38` and `e391245ed` never had runs of their own; `68336399f` contains both).

| Commit | Slice |
|---|---|
| `90c1d951d` | PKG-B1 foundation (D-3): `TransactionEngine.executeCreditAdjustment` accepts `idempotencyKey`, stored on the ledger entry in the same actor update as the credits (duplicates are no-ops, key reuse for a different request is refused, rolled-back attempts leave no key); `TransactionEngine.findTransactionByIdempotencyKey`; `tests/transaction-engine-idempotency.test.mjs` (duplicate, crash-recovery, failure-injection, concurrency). |
| `7c8585771` | D-3 sheet credit field: `system.credits` excluded from the direct-field and bulk-submit paths; GM edit = `gm-credit-adjustment` delta, player edit denied (`applyGovernedCreditEdit`); `tests/sheet-credit-field-governed.test.mjs`. REMAINING: NPC sheet writable-path allowlists (`npc-sheet-helpers.js`) still contain `system.credits`; four templates' raw `system.credits` inputs should render read-only for non-GMs. |

PKG-B1 cross-client hardening (conservative, this slice): read-back after commit; `TransactionEngine.inspectLedger` classifies CLEAN / NEEDS_RECONCILIATION / INDETERMINATE and never changes credits (duplicate-key records, unexplained gaps, missing records and unreadable ledgers are always INDETERMINATE and preserved as evidence); a proven lost-update overlap is correctable only by `applyLedgerCorrection` with GM-confirmed `{groupId, amount}` (ledgered, idempotency key = group identity); read-back mismatch sets durable `flags.foundryvtt-swse.ledgerReconciliation` that refuses automatic settlement contexts until `resolveLedgerReconciliation` (GM); NPC sheet credits route through `scripts/engine/store/gm-credit-edit.js`. No cross-client transport or DB atomicity is claimed; live behavior is in the post-merge acceptance register.

PKG-D1/D2 (this slice, D-3): the progression plan no longer writes `system.credits`. `ProgressionFinalizer._applyProgressionEconomyBuilder` lifts the balance into a PENDING record (`flags.foundryvtt-swse.progressionCreditSettlements[grantId]`, status NONE/PENDING/COMPLETED/FAILED/INDETERMINATE, grantId = idempotency key) committed WITH the plan; after the non-currency finalization and certification the finalizer settles it through `TransactionEngine` context `progression-credit-grant` (`credit-grant-settlement.js`). Failure never undoes finalization; INDETERMINATE is not auto-retried; the B1 reconciliation hold blocks it. Finalize results carry `creditSettlement`. Acceptance pass: grant identity requires a real finalization id (a missing/`unknown` session id gets a generated unique `fin-…` id stored in the record; `creditGrantId` throws on any shared fallback); `registerProgressionCreditRecovery` (renderSWSEV2CharacterSheet) resumes PENDING/FAILED grants once per session and only REPORTS INDETERMINATE ones; follower-creator wallet writes now go through `grantExactWallet`; `credit-write-authority` list shrank (follower-creator removed). Not yet done: Holonet level-up hooks (applyProgression has zero callers).

PKG-B2 slice (F-GAM-002): `game-credit-escrow-service.js` credit legs (buy-in, winner payout, table cash-out, approved settlement, refund, payout rollback) now carry stable `game-escrow:<escrowId>:<leg>:<seat>[:<debitTx>]` idempotency keys (no key, never a shared fallback, when the escrow id is missing). Not done in B2: the Holonet messenger private rollback engine (`_restoreTradeSnapshot*`, whole-actor overwrite) and its job-payout legs (no stable per-payout identity exists: a thread may legitimately pay more than once, so keying by thread would invent behavior; needs a payout-event identity design), Party Fund legs (P-1), Holonet wagers (P-3 / F-GAM-001), F-GAM-005 dependency inversion, F-VEH-006 ammunition debit (P-1).

PKG-C1 slice: F-DAT-001 level half (`prerequisite-checker.js` getTotalLevel reads the class-item split from `utils/hardening.js getLevelSplitFromItems` for committed actors, `system.level` fallback only when there are no class items; `tests/prerequisite-level-reader.test.mjs`); F-TAL-009 drift report (`getTalentMembershipDrift`, `tests/talent-tree-membership-drift.test.mjs`, ceiling 80 one-source talents, mostly registry-scan-only: a CONTENT question for the owner, not changed here). F-SKL-002 table half: `tests/skill-key-normalizer-drift.test.mjs` feeds every real skill (data/skills.json) plus alias spellings through SkillFeatResolver, ExtraSkillUseRegistry and SpeciesGrantLedgerBuilder normalizers vs `canonicalizeSkillKey`: 0 differences on real skill names, 5 on alias spellings (pinned ceiling 5). The retired-chargen and comparison-helper dialects stay pinned in `skill-key-normalizer-dialects.test.mjs`; delegation of the local alias maps is still to do (each is an equivalence-checked migration). Remaining in C1: F-SKL-002 delegation of local maps, F-MEN-005 suggestion readers, F-CLS-002 (needs Foundry boot evidence).

PKG-E3 slice: `FollowerSlotService.mutateFollowerSlots(owner, mutator, {source})` (locked read-inside-the-lock, ActorEngine write); migrated AlliesSurfaceService (reopen, dismiss, rehire, beast slot) and minion-creator. Remaining followerSlots writers are either already inside the follower-slot lock (follower-hooks, the two follower hotfix patches named `*Locked`) or are plan-level rollback restores (follower-creator priorState). NOT done in E3: F-NPC-002 MinionManager writes, the cross-actor GM relay (F-PAT-002, F-TAL-002), repair-entitlement/transfer-orphan service operations (the hotfix patches stay until E1).

Next for the economy chain (dependency order): PKG-D1 finalization record shape; PKG-D2 two-stage progression credit settlement (add the `progression-credit-grant` context, `creditSettlement` states, idempotency key = grantId); PKG-B2; Party Fund wallet only after owner decision P-1.

## Update — fourth working session: exact continuation point
Pushed head at the time of writing: `857e21fb7` (CI green, all four suites). Done this session: B1 (conservative reconciliation), D1/D2 (+ acceptance pass), B2 escrow-key slice, C1 slices (F-DAT-001 level half, F-TAL-009 drift report, F-SKL-002 table half), E3 slot-writer slice. See the per-slice paragraphs above and the acceptance register rows.

**Safe to continue (independent, no owner decision needed), in suggested order**
1. **E3 remainder:** F-NPC-002 MinionManager writes behind ActorEngine/FollowerSlotService (check consumers of the minion flags first); the cross-actor GM relay for F-PAT-002/F-TAL-002 (look for an existing socket/GM-operation service before adding anything); service ops for repair-entitlement and transfer-orphan, then retire the two `scripts/patches/follower-*-hotfix.js` writers (they are the `*Locked` callers; do not call `mutateFollowerSlots` from inside their lock: the lock is not re-entrant).
2. **E1/E2:** patch folds and wrapper chains to contributor registries (E2 depends on C2, done). F-FEA-003 must start with the hard-coded-vs-canonical feat diff report; any divergence is a RULES question for the owner (do not resolve).
3. **C1 remainder:** F-SKL-002 delegation of the local alias maps (SkillFeatResolver, ExtraSkillUseRegistry, SpeciesGrantLedgerBuilder, equipment-skill-hook-resolver, location-registry-service, skill-feat-runtime-patches, active-step-computer): each needs the drift test ceiling lowered in the same commit; F-MEN-005 was assessed and left (the remaining `(score - 10) / 2` sites are hypothetical-score helpers with per-site NaN/default semantics, ranking-stability risk, finding already PARTIALLY_COMPLETE_BLOCKED).
4. **B2 remainder:** Holonet messenger private rollback (`_restoreTradeSnapshot*`, whole-actor overwrite) replaced by TE settlement; job payouts need a stable payout-event identity DESIGN first (a thread may legitimately pay more than once: keying by thread would invent behavior). F-GAM-005 dependency inversion (games-owned invite API + hooks) is independent of P-3 only for the non-wager part.
5. **H1** (disposition review of `module-disposition-ledger.json`; D-2: no deletion on zero references alone), **H4** (performance measurement bundle), **H5** (explicit composition root), **F2/F4** (F2 touches the S-1 staged deletions: leave until the owner rules; F4 approved-but-unwired features), **G1/A2** optional per seam.
6. **A1 remainder:** `applyProgression()` has zero callers (disposition decision + Holonet level-up hooks never fire).

**Do not do without the owner:** P-1 (Party Fund wallet schema: blocks F-HOL-003, F-VEH-006 and the Party Fund legs of the Holonet messenger), P-3 (Holonet credit wagers), P-4 (species replacement trigger), R-1..R-9 (rules rulings), S-1 (the 11 staged files in the primary checkout, plus untracked audit files: never include them in commits).

**Pitfalls learned (re-verify on resume)**
- Local mirror is `/tmp/ci-wt.sh` in the detached worktree `/tmp/wt` (it does `git add -A`; re-create it from the CI workflow if the container was reset). It cannot catch broken `index.js` imports: after any module move run an import-resolution scan (all `/systems/foundryvtt-swse/...` and relative specifiers must exist; 7 pre-existing doc-comment/legacy unresolved specifiers are known).
- CI for a push can start 20-60 minutes late and sometimes never starts for a head that a later push supersedes: verify with `gh api repos/docflowGM/foundryvtt-swse/commits/<sha>/check-runs`; never push an empty commit to kick CI.
- Ratchets: layer edges 624 (upward) and the public-API inventory baseline only go down; new modules that touch credits belong in `scripts/engine/store/` (outside the P-A10 scan); `tests/credit-write-authority.test.mjs` lists the only allowed direct `system.credits` writers.
- Offline tests are one client. Nothing here is FOUNDRY_TESTED; live behavior is in `post-merge-foundry-acceptance-register.md`.

### Fifth working session note (E3 remainder)

- `320b82f5f` CI verified green on all four suites (includes F-NPC-002 batched MinionManager writes, `8bb6ab264`; flags retained, AUD-RQ-18 still DEFERRED_RULES_REVIEW).
- F-PAT-002 / F-TAL-002 cross-actor GM relay: intentionally NOT built. The finding is "suspected" (player-client permission errors) and needs Foundry runtime confirmation (post-merge acceptance). The only socket service in the repo is Holonet-specific, and Foundry's socket relay does not authenticate senders, so a generic GM relay is new security-sensitive infrastructure that cannot be validated offline. Confirm the failure in Foundry first, then design the relay with sender authorization.
