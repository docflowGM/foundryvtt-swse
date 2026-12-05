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

### Sixth working session (resumed from verified `c31378e2e`)

Verified-CI heads (all four suites green): `1e56fdb8f`, `51cc21917`, `5e84845f6` (covers `d9a07a957`, whose own Rolling run was cancelled by the next push, and `7b4eb3b33`).

- **C1 / F-SKL-002** (`55fd4e8ef`): SpeciesGrantLedgerBuilder's skill-key fallback delegates to `canonicalizeSkillKey` when it yields a real skill key (unknown strings keep the historical slug). Drift ceiling 5 -> 3. The remaining 3 are the all-caps spelling `ACROBATICS`, where `canonicalizeSkillKey` itself returns `aCROBATICS` while the local readers lowercase first; the canonical reader was NOT changed because stored keys flow through it. Other local alias maps keep source-specific semantics (legacy names such as balance/tumble in ExtraSkillUseRegistry) and were not collapsed.
- **E1 canonical-ability prerequisite patch** (`66a0bf717`): folded into `PrerequisiteChecker` via `scripts/data/prerequisite-score-ledger.js` (named so the census does not attribute it to abilities-effects); 400-case golden parity against the removed patch (`tests/fixtures/ability-prerequisite-golden.json`). ONE deliberate divergence, flagged for Foundry acceptance: an explicit pending draft score (`attributes.finalValues` / `values`) is now authoritative, as the base reader and `prerequisite-ability-score-authority.test.mjs` document; the removed patch ignored it. Known pre-existing quirk preserved: a droid with a numeric `attributes.con` overlays the droid-CON refusal (the patch behaved the same).
- **B2 job payout identity** (`1e56fdb8f`): the occurrence is the authorizing request (socket `requestId`, minted locally for GM-issued payouts), not the thread. Actor legs carry `holonet-job-payout:<thread>:<occurrence>:actor:<id>`; a settled occurrence (recorded in `job.rewardSettlement.payoutOccurrences`) returns before any side effect. NOT done: the private snapshot rollback (`_restoreTradeSnapshots`) is retained because it also restores the Party Fund (P-1 owner-gated); the Party Fund cut remains outside TransactionEngine; a crash between the fund write and the occurrence record could still double the cut on redelivery (documented residual, P-1).
- **E1 follower live-state hooks** (`51cc21917`): `follower-progression-live-state-hotfix` folded into `follower-hooks.js` (`registerFollowerLiveStateReconciliation`, called by `initializeFollowerHooks`). compatPatchModules 19 -> 17 across these folds.
- **E1 follower-talent repeatability** (`d9a07a957`): `TalentRegistry.registerEntryDecorator` (named extension point) + `decorateFollowerTalentEntry` in follower-talent-config + TalentStep's own follower branch; 160-case golden parity from the removed patch. The resolved Skill Focus preCreate/create guard hooks remain in `progression-choice-language-hotfix.js`.
- **Audited and left (runtime-dependent or large)**: `progression-ledger-reconciliation-hotfix` (F-CLS-002, needs Foundry boot evidence), `armor-hydration-defense-hotfix` (sheet/template registration), `weapon-branch-coherence-hotfix` (pure hook registrar; relocating it would only rename a module), the two follower writers (`follower-orphan-transfer`, `follower-repeatable-entitlement`; need service ops first), `attack-dialog-combat-corrections`, `combat-ui-behavior`, `runtime-bugfix-hotfixes` (E2, large combat surface).
- **Next actionable**: E2 wrapper-chain families one at a time (start with the F-FEA-003 hard-coded-vs-canonical feat diff REPORT before any change; divergences are rules questions), remaining C1 alias maps (`equipment-skill-hook-resolver`, `location-registry-service`, `skill-feat-runtime-patches`, `active-step-computer`), E3 service ops for repair-entitlement/transfer-orphan, then F2/F4, H1, H4, H5.
- **E2 / F-FEA-003 diff report** (`5e84845f6`): `docs/audits/feat-normalization-vs-pack-diff-report.md` (generated by `tests/helpers/feat-normalization-diff.mjs`; `tests/feat-normalization-diff-report.test.mjs` fails if the committed report is stale and pins the conflict ceiling at 93). Result: 44 hook modules; of 127 pack feats shipping `abilityMeta.rules`, 93 differ from what the hook would stamp and 0 are identical; 115 feats have hook-only rules; 12 pack feats have rules and no hook. Nothing was changed. Registered as `AUD-RQ-FEA-003` (`DEFERRED_RULES_REVIEW`) in `swse-rules-decisions-pending.md`; it blocks deleting the hard-coded hook tables and the first E2 deletions that depend on them.
- **Decisions not to act (recorded so they are not re-litigated)**: `applyProgression()` has zero callers and stays a D-1 thin-delegate candidate only if an owner consumer appears; the remaining C1 alias maps either carry source-specific identifier spaces (snake_case ids in active-step-computer, legacy names in ExtraSkillUseRegistry) or return the raw value when unmapped, so delegating would change behavior; the repeatable-entitlement/orphan-transfer follower repairs encode entitlement heuristics and DOM badge logic that need Foundry validation before a verbatim relocation; H4 performance hypotheses need production-scale data (recorded for post-merge profiling, no speculative cache added).
- **Next actionable (E2 not blocked by AUD-RQ-FEA-003)**: wrapper families that do not touch feat rule shapes (combat option resolver contributor registry, Force post-execution step list), one family per slice with a before/after golden test as used for the E1 folds above (`tests/helpers/foundry-shim` + `git archive HEAD` of the pre-fold tree to record golden output).

### Seventh working session (owner rulings applied)

- **Rulings recorded** in `swse-rules-decisions-pending.md` (append-only "Resolution record" sections): AUD-RQ-FEA-003 reframed as semantic reconciliation (not 93 rulings; neither pack nor hook wins; nothing overwritten; hooks kept until unique functionality accounted for; 115 hook-only feats a separate coverage review); draft ability-score prerequisites APPROVED.
- **F-FEA-003 second pass**: `docs/audits/feat-normalization-semantic-reconciliation.md` and `docs/audits/feat-normalization-owner-decisions.md` (generated and staleness-checked by `tests/feat-semantic-reconciliation.test.mjs`; `--write` regenerates). 93 -> 5 equivalent (consolidation proposed, not applied), 1 canonically resolved (Melee Defense `max` 5, Saga Edition Core Rulebook p.86; not applied), 14 mechanical conflicts, 14 source-verification-required, 59 runtime-consumer conflicts (different rule types; consumer pattern per feat). The classifier reads `DEFAULT_ATTACK_OPTIONS` (now exported from `combat-option-resolver.js`, no behavior change) so ATTACK_OPTION pairs are compared after the same default hydration the runtime performs. Method limits are stated in the report (static consumer scan; keyword hints are pointers only: a string-valued key such as an activation word can describe a different step of the feat, so only numeric conflicts can be CANONICALLY_RESOLVED).
- **Open follow-ups**: (1) owner ruling 2's finalization requirement: `finalization-prerequisite-validator.js` already re-evaluates every feat/talent/Force pick against the final canonical draft before mutation (fail-closed on proven illegality), which covers "legal final progression state"; what it does NOT model is selection ORDER (a pick that was legal only because a later increase had not yet been removed, or the reverse). Which order restrictions apply (within a level, across levels) is a rules definition, so it is recorded as an open question for the owner rather than implemented; (2) the 59 consumer conflicts need a per-feat check of whether the differently typed rules express the same mechanic (engineering, using the consumer-pattern table: 14 hook-type-not-consumed and 6 pack-type-not-consumed are the first to look at); (3) hook-only coverage table in the reconciliation report (115 feats; types without a runtime consumer literal are listed).

## Eighth working-session addendum — PKG-E2 `collectAttackModifiers` middleware chain

- `CombatOptionResolver.registerAttackModifierMiddleware(id, (next, actor, weapon, options) => result)` (idempotent by id) replaces the 12 monkey-patch assignments of `collectAttackModifiers` (11 feat runtime modules + `attack-dialog-combat-corrections-hotfix`). Registration order == former wrap order (first registered innermost); pre-processing of options (autofire rider, attack-dialog weapon normalization) and post-processing are preserved. Base collector is `_collectAttackModifiersBase`.
- Test `tests/attack-modifier-middleware-chain.test.mjs`: onion-order/pre/post parity vs the old wrapper semantics, idempotency, no-assignment source scan, pinned list of 12 contributor ids. Feat rule shapes and normalization hooks untouched (AUD-RQ-FEA-003 unaffected). Not yet Foundry-runtime tested (add to post-merge acceptance: attack roll with Rapid Shot/Power Attack/autofire riders).
- Remaining E2 families: Force post-execution step list, grapple feat-rule seam, ModifierEngine feat-modifier provider; The `getAvailableAttackOptions` (core-attack-option, attack-dialog hotfix) and `summarizeAttackOptions` (autofire rider) wrappers were converted in the follow-up commit via `registerAttackOptionsMiddleware` / `registerAttackSummaryMiddleware` (same generic `_runMiddleware`).
- Local mirror fail=0 at this slice; exact-commit CI for `1aac2f390`: native-vehicle-packs/targeted/provenance green, Rolling still running when last checked.
- PKG-E2 Force family: `ForceExecutor.executeForcePower` wrapper chain (force-power-error-rollback [init], then phase5-force-healing, phase6-force-damage, final-force-integration [actor-hooks]) is now `ForceExecutor.registerExecuteMiddleware(id, async (next, actor, powerId, options) => ...)`; base is `_executeForcePowerBase`. Test `tests/force-execute-middleware-chain.test.mjs` (onion order, idempotency, option default, no-assignment scan, pinned ids). Foundry runtime check for post-merge: Force power use with a thrown error restores ready state; Vital Transfer/Force Lightning/Slam/Stun outcomes unchanged. Remaining E2: grapple feat-rule seam, ModifierEngine feat-modifier provider.
- PKG-E2 ModifierEngine: `ModifierEngine._getFeatModifiers` = `_getBaseFeatModifiers` + ordered id-idempotent contributors (`registerFeatModifierContributor`); `defense-feat-runtime-patches.js` registers `defense-feats` instead of monkey-patching. `SOURCE_COLLECTORS` registry/test unchanged. Test `tests/modifier-engine-feat-contributors.test.mjs`.
- PKG-E2 grapple seam DEFERRED to Foundry validation: `grapple-runtime-patches.js` wholesale-replaces 8 `SWSEGrappling` methods (`_hasFeat`, `grappleCheck`, `getAvailableAdvancedManeuvers`, `_validateAdvancedManeuver`, `_opposedGrappleForManeuver`, `crushPinnedOpponent`, `_advancedManeuverButtons`, `_createGrappleCheckMessage`), involving rolls, chat messages and confirm dialogs that cannot be golden-tested offline. Fold = move bodies into `combat/systems/grappling-system.js` and delete the originals; do after post-merge grapple smoke test. Other override-style families remain (SkillFeatResolver / MetaResourceFeatResolver patches in skill-feat, team-feat, rebellion-species-skill-feat, second-wind-rider runtime-patches).

### Continuation state after the Eighth session addendum (HEAD after this commit)

- Exact-commit CI green on all four suites for: `1aac2f390`, `d465cbaa5`, `8f89acf40`, `27e42350e`, `105d88653`.
- E2 middleware/contributor registries done: `collectAttackModifiers`, `getAvailableAttackOptions`, `summarizeAttackOptions` (CombatOptionResolver), `executeForcePower` (ForceExecutor), `_getFeatModifiers` (ModifierEngine).
- E2 deliberately left (do not start without the stated precondition):
  - Grapple 8-method override seam: after a post-merge grapple smoke test in Foundry (rolls/chat/confirm cannot be golden-tested offline).
  - `SkillFeatResolver` / `MetaResourceFeatResolver` / `ActorEngine.applySecondWind` wrap families (skill-feat, team-feat, rebellion-species-skill-feat, second-wind-rider runtime patches; ~10 methods, mixed sync/async and arg mutation): fold into the resolvers once AUD-RQ-FEA-003 rulings settle which representation owns the feat rule shapes; a helper that merely renames monkey-patching was judged not worth it.
  - Feat normalization hooks (44): not deleted; per-feat triage of the 59 RUNTIME_CONSUMER_CONFLICT feats and 115 hook-only feats remains the next feat-data work (owner decisions in `feat-normalization-owner-decisions.md`).
- Blocked, not independently actionable: B2 Holonet snapshot rollback replacement and Party Fund (P-1), wagering (P-3), species replacement (P-4), F2/F4 (touch S-1 staged deletions), H1 ledger review (ledger is the untracked S-1 file), H4 (needs production data), H5 composition root (depends on E1/E2/H3 completion), E3 follower repair-entitlement/transfer-orphan service ops (heuristics + DOM badge, need Foundry validation), F-TAL-002 relay (post-merge evidence), AUD-RQ-18 minion flags.
- Remaining independent-but-small: C1 alias maps over distinct identifier spaces (judged not unifiable without behavior change).

## Ninth addendum — final independent-work review and readiness report (2026-12-04)

Verified base ff30c8496; review commits 8e9e53b8f (feat-hook registration evidence, S-1 parity report, acceptance register PKG-E2) and 0e2310175 (H1 module-disposition review, remaining-package classification).

**Reviewed:** H1 ledger (475 modules; `docs/audits/h1-module-disposition-review.md`, evidence JSON, currency test); feat authority (`feat-hook-registration-evidence.md`); S-1 field parity (`s1-custom-item-dialog-parity-report.md`); acceptance register (PKG-E2: CombatOptionResolver, ForceExecutor, ModifierEngine); package classification (`remaining-package-classification.md`).

**Implemented from established authority:** E2 registries (attack modifiers/options/summary, Force execute, feat modifier contributors) with tests; no behavior change claimed beyond onion-order equivalence.

**Deferred for rules review (unchanged, in `swse-rules-decisions-pending.md` / feat owner-decisions):** mechanical/source feat questions (live set reduced to 13 by the registration finding; 15 orphan-only questions have no live consequence until the owner decides whether orphan hooks are intentional).

**Owner decisions needed:** (1) P-1 Party Fund; (2) S-1: rule on the 8 editor gaps and wrapper retirement before any staged deletion; (3) feat rules incl. whether to register the 27 orphan hook modules, 4 attack riders, area-explosives, return-fire, unknown-regions-combat, second-wind-rider; (4) P-3 wagering, P-4 species replacement; (5) AUD-RQ-18 minion flags; (6) authorize live Foundry testing.

**Live-acceptance readiness:** scenarios, expected behavior and failure indicators recorded in `post-merge-foundry-acceptance-register.md` (incl. grapple seam, E3 relay, H4 profiling). Nothing was run in live Foundry.

**Tests:** full local CI mirror fail=0 (mirror 55); exact-commit GitHub CI checked after push. **Outstanding technical blockers:** none independent; remaining E1 patch folds are large-but-unblocked and sequenced per patch.

## Tenth addendum — Phase 5C Mechanical Convergence investigation (2026-12-04, investigation only)

Owner assignment: forensic audit of F-FEA-003 (no feat/pack/hook change, no merge, no live Foundry). Delivered: `docs/audits/feat-mechanical-convergence-audit.md` (executive explanation, authority map, acquisition parity, case studies, schema proposal, roadmap, owner shortlist); `feat-mechanical-matrix.md` + `data/audits/architecture-census/implementation/feat-mechanical-matrix.json` (353 feats, 44 hook modules; generator `tools/architecture-census/feat-mechanical-matrix.mjs`, currency test `tests/feat-mechanical-matrix-current.test.mjs`); characterization pins `tests/feat-mechanical-authority-trace.test.mjs`; register entry `AUD-RQ-FEA-004` (Controlled Rage, `DEFERRED_RULES_REVIEW`).
Key findings: pack mechanics are a verbatim legacy capture; production-faithful simulation shows only 46 feats can differ between pack and registered hooks (not 93/40); defects verified — Extra Rage double count (3 uses vs 2), Power Attack capped at 5 (print: BAB), Targeted Area +5 applied to the whole roll with an unreachable per-target second path; 45 feats carry rule carriers nothing reads. Pending owner decisions: audit §9.

## Eleventh addendum — general backlog resumed after the Phase 5C split (2026-12-04)

The Phase 5C Mechanical Convergence workstream moved to its own conversation. Its un-pushed work is preserved on the **local** branch `phase5c-m1b-wip` (M1B-1 Point-Blank Shot, M1B-2 Extra Rage, M1B-3 Power Attack incl. regenerated pack/reports; the M1B-3 slice had three failing mirror tests that were being corrected). M1A (`325c5ee8f`) is pushed and CI-green. This workstream does not touch canonical feat definitions, feat hooks, `packs/feats.db`, or feat-specific combat paths.

E1 slices (non-feat patch folds; one commit each, mirror fail=0 before push):
- `6eeb84088` armor-hydration-defense-hotfix retired — it only pre-registered the Effect Builder partial that `scripts/load-templates.js` already preloads and `index.js` awaits (bootstrap throws on any preload failure). Runtime-risk: none identified; live check: open an item sheet effects tab after a cold boot.
- weapon-branch-coherence-hotfix relocated to `scripts/items/weapon-branch-write-hooks.js` and registered from the existing single hotfix init (an `init-hooks.js` registration was tried and rejected by the layer ratchet: new infrastructure→equipment upward edge) (same two `preCreateItem`/`preUpdateItem` hooks; resolver unchanged). Live check: create/purchase a ranged weapon and confirm `meleeOrRanged`/`weaponCategory` agree.
- Deliberately not folded: `progression-choice-language-hotfix.js` (Skill Focus feat guard — feat-specific, belongs to Phase 5C); `progression-ledger-reconciliation-hotfix.js` (GM-gated class-item level sync hook; needs live multi-client validation); attack-dialog/combat-ui/follower hotfixes (combat-option and follower relay seams, live-Foundry-blocked per earlier addenda).

## Twelfth addendum — H1 second pass (evidence-checked curated dispositions)

UNREVIEWED 223 → 162. New `R-CURATED` rule in `tools/architecture-census/h1-module-review.mjs`: each curated group states its basis and the tool re-verifies, on every run, that members are not live, that no live non-comment code references them, and that any named replacement is live (a false premise fails `--write`/`--check`; this already caught a wrong replacement path during authoring). Proposed only; D-2 still forbids deletion.

- RETIRE (4 modules, owner-confirm no world macro uses them): `engine/progression/xp-constants.js` (duplicate of live `engine/shared/xp-system.js`), `engine/abilities/passive/rule-types.js` (superseded by `engine/execution/rules/rule-enum.js`), `houserules/houserule-condition-track.js` (facade over ConditionEngine), `automation/upkeep.js` (no-op).
- RETAIN_AS_DEVELOPMENT_EVIDENCE (12): validators, scanners, decision loggers, pack-repair diagnostics.
- HOLD_FOR_RULES_REVIEW (generation/*, F4) and INTEGRATE (GM suggestion monitors, Phase 7/8 progression content/UX): owner picks the consuming surface.
- Remaining 162 UNREVIEWED need behavior comparison or a macro-global policy decision (houserules, `game.swse.rolls`, mentor/suggestion engines, governance UI).

## Thirteenth addendum — H1 third pass (UNREVIEWED 162 → 156)

Added to `R-CURATED` (preconditions re-verified on every run): RETIRE `ui/theme/theme-init.js` (UIManager.init → applyThemeAndMotion → ThemeResolutionService.applyToRoot already applies the same legacy uiTheme on `ready`) and `utils/calc-conditions.js` (only wrote ad-hoc `actor.conditionPenalty/isHelpless/...` that nothing reads; canonical `conditionTrackPenaltyForStep` is live). INTEGRATE `apps/xp-calculator.js` (GM workspace grants XP but has no encounter calculator; repoint to `xp-system` rather than the RETIRE candidate `xp-constants` when integrated). HOLD_FOR_RULES_REVIEW the Destiny spend cluster (`destiny-spending-dialog`, `destiny-hooks`, `destiny-effects`; no live emitter of `swse.destinyPointSpent`; the Auto Crit handler needs a ruling). Counts now: RETIRE 13, INTEGRATE 57, HOLD 188, DEV 61. Still UNREVIEWED and why: houserules (needs per-rule comparison with HouseRuleService), `rolls/*` (game.swse.rolls macro-global policy), the C008 hardening/first-run suite (product decision), mentor/suggestion engines, governance UI.

## Fourteenth addendum — functional-recovery findings

New investigation doc `docs/audits/h1-functional-recovery-findings.md`: Spent/Discarded duplicate control in the force-power editor, the never-initialised house-rule mechanics hub (28 `wired`-but-inert manifest keys), `game.swse.rolls` not being created, the XP-calculator integration spec, the never-initialised Governance Phase 4 hub (HP-recompute hooks registered only by it; Foundry check required), and the mentor-override setter with no live UI (INTEGRATE). H1 counts: RETIRE 13, INTEGRATE 58, HOLD 188, DEV 61, UNREVIEWED 155.

## Fifteenth addendum — H1 fourth pass (UNREVIEWED 155 → 144)

New disposition REPLACE (proposed; no deletion): `mentor/mentor-guidance.js`, `utils/typing-animation.js`, `apps/mentor/mentor-suggestion-dialog.js`, `mentor/mentor-suggestion-dialog.js`, `mentor/mentor-suggestion-engine.js` are superseded by the ProgressionShell MentorRail/reaction router (the popup listened for `swse:mentor:guidance`, which has no live emitter; the live router already honors `mentorGuidanceEnabled`). The per-mentor dialogue DATA modules are excluded pending comparison with their JSON mirrors. Also REPLACE: the six generator-output talent-DAG files (`TalentNode`, `TalentTreeGraph`, `TalentTreeRegistry`, `talent-registry-ui`, `RuleEngine`, `PrerequisiteEnricher`; produced by `tools/scripts/generate-talent-backend.py`) in favour of `registries/talent-registry.js` and the canonical prerequisite index. Held UNREVIEWED deliberately: `ProgressionCompiler` + `manual-step-processor` (a second headless step→delta pipeline beside `ProgressionFinalizer`; a characterization test still imports `ProgressionCompiler`, so retirement needs a test edit and an owner decision on the generator path). Counts: RETIRE 13, REPLACE 11, INTEGRATE 58, HOLD 188, DEV 61, UNREVIEWED 144.

## Sixteenth addendum — H1 fifth pass (UNREVIEWED 144 → 141)

Mentor dialogue data compared programmatically: `mentor/mentor-suggestion-data.js` (2,363 lines) and `mentor/mentor-personalities.js` are **deep-equal** to the retained JSON mirrors under `data/dialogue/mentor-suggestions/` (0 differences). Both are now RETIRE candidates under a new `dataMirror` precondition: `h1-module-review.mjs` imports each module and deep-compares its export with the mirror on every `--write`/`--check`, so the proposal fails loudly if the JS ever diverges (it already caught a wrong mirror root key while authoring). `mentor-suggestion-json-loader.js` joined the REPLACE group. Notable: the JSON mirrors themselves now have no live consumer either (only the unreachable loader and a maintenance validator read them) — the narrative content is preserved but unwired. `mentor-help-strings.js` stays UNREVIEWED (possibly unique player-facing help content). Counts: RETIRE 15, REPLACE 12, INTEGRATE 58, HOLD 188, DEV 61, UNREVIEWED 141.

## Seventeenth addendum — H1 sixth pass (UNREVIEWED 141 → 138)

REPLACE (proposed): the ArchetypeAffinityEngine trio (`ArchetypeAffinityEngine`, `ArchetypeEngineHooks`, `ArchetypeSuggestionIntegration`). Live suggestion scoring computes `archetypeAffinityIndex` in `BuildIntent` and weights it in `SuggestionScorer` via `engine/archetype/archetype-registry`; the trio's lifecycle hooks would persist `flags.foundryvtt-swse.archetypeAffinity`/`buildGuidance`, whose only accessor (`SchemaAdapters.getArchetypeAffinity`) has no caller. Counts: RETIRE 15, REPLACE 15, INTEGRATE 58, HOLD 188, DEV 61, UNREVIEWED 138. `EvidenceCardFactory`, `MentorSystem` and `validateClassArchetypes` remain UNREVIEWED.

## Eighteenth addendum — H1 seventh pass and first functionality recovery (UNREVIEWED 138 → 135)

Functionality recovered: the gear-tab "Upgrade Workshop" button was inert on the live sheet (its only binding lived in the unreachable `character-sheet/inventory-ui.js`); the sheet now binds it to the customization router with a regression test. New `actionParity` precondition in the H1 tool backs a REPLACE group for `abilities-ui`, `combat-ui`, `inventory-ui` (all their `data-action`s exist in the live sheet). The cybernetic-surgery dev audit still asserts text in `inventory-ui.js` and must be repointed before that module is ever retired. Counts: RETIRE 15, REPLACE 18, INTEGRATE 58, HOLD 188, DEV 61, UNREVIEWED 135.

## Nineteenth addendum — HP recompute matrix and inventory UX (no H1 count change)

`docs/audits/hp-recompute-registration-matrix.md`: full max-HP behavior/registration matrix. Finalizer (chargen/level-up), character reset and the sheet max-HP input recompute correctly without the unregistered hooks; CON edits, `hp.bonus` edits, Toughness/class-item add/remove outside the finalizer and direct level edits depend on `HPRecomputeHooks`, which only the never-called `GovernanceIntegration.initialize()` registers (static finding; Foundry acceptance procedure included; hooks NOT activated). The same registration also carries feat/talent rule normalization (`featureRuleNormalizationPatch`), noted as a separate behavior change. Inventory UX: the inert "⋯ More actions" button was removed per owner preference (all management actions stay visible), with `tests/inventory-row-no-inert-more-button.test.mjs`.

## Twentieth addendum — unified dialogue preparation

New small inventory `docs/audits/unified-dialogue-integration-inventory.md` (11 rows: XP calculator, mentor override, Upgrade Workshop, entity/custom-item authoring, Spent/Discarded, Destiny, mentor popups, governance UI, house-rule configuration, progression shells, recovery/admin). Marker `UNIFIED_DIALOGUE_MIGRATION_CANDIDATE` is a future integration flag only. No API, framework or placeholder contract was added; recovered controls keep binding to existing domain operations. The shared dialogue contract is owned by a separate workstream; rows are to be re-assessed against it once it exists in the repository.

## Twenty-first addendum — H1 eighth pass (UNREVIEWED 135 → 130)

`directory-hooks` REPLACE (live `actor-sidebar-controls` launches the same progression entry); `chat-commands` INTEGRATE (owner-gated: no caller, direct writes bypassing authorities, GM gating needed); `talent-effects-hooks` + `talents.js` + `TalentNormalizerEngine` HOLD_FOR_RULES_REVIEW (never-applied 188-talent effect table overlapping Phase 5C and ModifierEngine). Counts: RETIRE 15, REPLACE 19, INTEGRATE 59, HOLD 191, DEV 61, UNREVIEWED 130. Nothing deleted.

## Twenty-second addendum — HP isolation characterization and dialogue-inventory tracing

`tests/hp-recompute-hooks-characterization.test.mjs` pins the HP hook behavior without enabling any hook: gates, trigger set, `recomputeHP` idempotence, the in-flight skip with no retry, and the verified coupling of feat rule normalization to the item handler. New static finding in `hp-recompute-registration-matrix.md` §7: because the Foundry `updateActor` hook fires inside `ActorEngine.updateActor`'s in-flight window, the actor-update listener would skip every engine-routed CON/level/`hp.bonus` edit even if registered unchanged; an HP-only design needs a post-clear recompute. Proposal only (a `normalize: false` HP-only registration, or splitting the HP trigger set into its own module); Foundry acceptance steps 9–10 added. Dialogue inventory rows 8 and 11 traced (governance UI is read-only banner/dashboard plus ActorEngine-routed deletions; the repair engine is analysis-only).

## Twenty-third addendum — H1 ninth pass (UNREVIEWED 130 → 127)

Drag-drop cluster (`drop-handler`, `drop-service`, `character-sheet/drop-ui`) REPLACE by `DropResolutionEngine` (live `_onDrop`). Open species-drop question recorded (OWNER_DECISION_REQUIRED, species overhaul workstream); `proficiency-selection-dialog` left UNREVIEWED as CROSS_WORKSTREAM_DEPENDENCY (Phase 5C). Counts: RETIRE 15, REPLACE 22, INTEGRATE 59, HOLD 191, DEV 61, UNREVIEWED 127.

## Twenty-fourth addendum — H1 tenth pass (UNREVIEWED 127 → 122)

INTEGRATE (owner-gated): `damage-app` (manual damage/heal dialog, broken template path, DamageEngine live), `modifier-inspector-app`, cosmetic `energy-shield-visual-service` and `cursor-authority` (LIVE_FOUNDRY_REQUIRED). REPLACE: `sheets/v2/npc/PANEL_REGISTRY` (context registry is live). Counts: RETIRE 15, REPLACE 23, INTEGRATE 63, HOLD 191, DEV 61, UNREVIEWED 122. Next: `skill-uses` vs `extra-skill-use-registry`, `combat-action-bar`, force-suite/force-enhancement chain, `second-wind-rider-runtime-patches` (feat territory, cross-workstream).

## Twenty-fifth addendum — H1 eleventh pass (UNREVIEWED 122 → 119)

Legacy Force suite trio (`force-suite`, `force-enhancement-dialog`, `force-enhancement-detector`) HOLD_FOR_RULES_REVIEW: live sheet/ForceExecutor cover use and recovery (with proof), but Technique/Secret use-time selection has no verified live equivalent. Counts: RETIRE 15, REPLACE 23, INTEGRATE 63, HOLD 194, DEV 61, UNREVIEWED 119. e33d9f727 Rolling was cancelled (superseded by 804e411c0), not passed.

## Twenty-sixth addendum — H1 twelfth pass (UNREVIEWED 119 → 117; RETIRE 15, REPLACE 24, INTEGRATE 63, HOLD 195, DEV 61)

`skills/skill-uses.js` HOLD_FOR_RULES_REVIEW (hard-coded skill applications vs the data-driven registry); `components/combat-action-bar.js` REPLACE (low confidence). Counts: see ledger report; nothing deleted.

## Twenty-seventh addendum — H1 thirteenth pass (UNREVIEWED 117 → 110)

`name-step` REPLACE (summary-step); follower details/feat/human-bonus steps HOLD_FOR_RULES_REVIEW (E3 source check); progression forecast trio INTEGRATE (owner-gated). Counts per ledger report (RETIRE 15, REPLACE 25, INTEGRATE 66, HOLD 198, DEV 61). Nothing deleted.

## Twenty-eighth addendum — H1 fourteenth pass (UNREVIEWED 110 → 107)

Talent slot validator and tree-unlock manager REPLACE (tree-authority is live); Force immutability hook HOLD_FOR_RULES_REVIEW (never registered; `isLocked` still written). Counts: RETIRE 15, REPLACE 27, INTEGRATE 66, HOLD 199, DEV 61, UNREVIEWED 107. Nothing deleted.

## Twenty-ninth addendum — H1 fifteenth pass (UNREVIEWED 107 → 102; RETIRE 15, REPLACE 29, INTEGRATE 66, HOLD 202, DEV 61)

Modifier stacking/cap extension trio HOLD_FOR_RULES_REVIEW; `RenderLifecycle`/`repaint` REPLACE by `mutate-and-repaint`. Counts per ledger report. Nothing deleted.

## Thirtieth addendum — H1 sixteenth pass (UNREVIEWED 102 → 100)

`legacy-entry-point-manager` REPLACE (entry points already removed; `progression-entry` is live); `prestige-readiness` REPLACE (medium confidence after verifying the class step reports per-class missing prerequisites). Counts: RETIRE 15, REPLACE 31, INTEGRATE 66, HOLD 202, DEV 61, UNREVIEWED 100. Nothing deleted.

## Thirty-first addendum — H1 seventeenth pass (UNREVIEWED 100 → 87)

GM tactical suggestion producer (`engine/suggestion/equipment/*`) INTEGRATE with the GM insight monitors (decide together); `modification-intent-builder` REPLACE (customization workflow); mentor reflection/hybrid/address chain INTEGRATE (owner placement). Counts: RETIRE 15, REPLACE 32, INTEGRATE 78, HOLD 202, DEV 61, UNREVIEWED 87. Nothing deleted.

## Thirty-second addendum — H1 eighteenth pass (UNREVIEWED 87 → 83)

Vehicle import wizard INTEGRATE (existing owner decision F-VEH-001); legacy vehicle normalizers REPLACE (canonical VehicleImportEngine; nine tests still pin them). Counts: RETIRE 15, REPLACE 35, INTEGRATE 79, HOLD 202, DEV 61, UNREVIEWED 83. Nothing deleted.

## Addendum 33 — H1 nineteenth pass (core/utils leftovers)

Seven previously unreviewed modules triaged by reference scan (no importer in `scripts/`, `index.js`, `system.json` or tests): `correlation-id`, `version-adapter`, `utils/hook-performance` → RETAIN_AS_DEVELOPMENT_EVIDENCE; `core/hooks-emitter` → INTEGRATE (owner decision: publishing public extension hooks from the finalizer); `effect-sanitizer`, `flag-registry`, `sheet-stabilizer` → INTEGRATE, LOW, LIVE_FOUNDRY_REQUIRED (console evidence needed before registering any guard). Counts: RETIRE 15, REPLACE 35, INTEGRATE 83, HOLD_FOR_RULES_REVIEW 202, RETAIN 64, UNREVIEWED 76. Nothing deleted or registered.

## Addendum 34 — H1 twentieth pass (combat/ability leftovers)

`774da90b4` (nineteenth pass) is four-for-four green on GitHub. Three more modules classified: `aid-another-action-adapter` → INTEGRATE (CROSS_WORKSTREAM_DEPENDENCY: its droid sibling is registered in the Phase 5C `register-feat-runtime.js`, so wiring is handed off, not done here); `CombatMechanicsEngine` → HOLD_FOR_RULES_REVIEW (house-rule variant selector, part of the house-rule integrate-or-retire decision); `AbilityExecutionRouter` → HOLD_FOR_RULES_REVIEW (use-limit ownership is action-economy rules content; the live coordinator handles passive grants only). Counts: RETIRE 15, REPLACE 35, INTEGRATE 84, HOLD 204, RETAIN 64, UNREVIEWED 73. Nothing deleted or registered.

## Addendum 35 — H1 twenty-first pass (migrations and compiler chain)

`ae6c29b92` pushed (twentieth pass). Seven further modules classified, nothing registered or run: `armor-system-migration-v4` → HOLD (rules-adjacent talent→armor-flag mapping; live ModifierEngine reads the flags it back-fills); `json-backed-ids-migration`, `phase5-compendium-heal` → RETAIN_AS_DEVELOPMENT_EVIDENCE (one-shot maintenance tools, runtime-risk, owner decides keep/retire); `ProgressionCompiler`, `manual-step-processor`, `feature-normalizer`, `engine-helpers` → HOLD (parallel selection→delta compiler; generator-path decision, the finalizer stays the single commit path). `equipment-engine` left unreviewed: `confirm-step` imports it, so its liveness needs tracing first. Counts: RETIRE 15, REPLACE 35, INTEGRATE 84, HOLD 209, RETAIN 66, UNREVIEWED 66.

## Addendum 36 — H1 twenty-second pass (equipment, chargen rules, repair, export)

`294a3cbf9` pushed (twenty-first pass). Six more modules classified, nothing registered: `equipment-engine` → INTEGRATE (starting-equipment grants have no live path; its direct credit writers bypass TransactionEngine and must not be reused); `CharacterGenerationEngine` → HOLD (ability-score methods, starting wealth, droid construction are rules content); `stock-droid-comparison-utility` → INTEGRATE (placement); `actor-repair-engine` → INTEGRATE (GM surface; dialogue candidate, row 11); `swse-export-model` → INTEGRATE (is an export feature wanted?); `trajectory-planning-engine` joins the mentor-reflection chain group. Counts: RETIRE 15, REPLACE 35, INTEGRATE 89, HOLD 210, RETAIN 66, UNREVIEWED 60.

## Addendum 37 — H1 twenty-third pass (macro rolls namespace)

`e7a6890d6` pushed (twenty-second pass). Six modules classified, nothing exposed or registered: `core/rolls-init`, `rolls/{defenses,dice,saves,force-powers}` → INTEGRATE, LOW, owner decision (macro-global policy for `game.swse.rolls`; `rollForcePower` overlaps the live ForceExecutor flow and must not be exposed beside it); `rolls/skills-reference` → RETAIN_AS_DEVELOPMENT_EVIDENCE (reference text; the live roller is `rolls/skills.js`). Counts: RETIRE 15, REPLACE 35, INTEGRATE 94, HOLD 210, RETAIN 67, UNREVIEWED 54.

## Addendum 38 — H1 twenty-fourth pass (core hardening suite)

`670d9d7ee` pushed (twenty-third pass). The eight-module core hardening suite (`hardening-init`, `runtime-safety`, `feature-flags`, `first-run-experience`, `tooltip-discovery`, `schema-validator`, `error-handler`, `migration-integrity-adapter`) → INTEGRATE, LOW, owner decision + LIVE_FOUNDRY_REQUIRED: `initializeHardeningSystem()` has no caller, so none of it loads; which startup checks should run cannot be decided statically. First-run/tooltip UI added as dialogue inventory row 12. Counts: RETIRE 15, REPLACE 35, INTEGRATE 102, HOLD 210, RETAIN 67, UNREVIEWED 46.

## Addendum 39 — H1 twenty-fifth pass (governance hub)

`eb277f6b1` pushed (twenty-fourth pass). Nine governance modules (`governance-integration`, the two enforcement gates, `export-marking`, `audit-trail`, and the four integrity UI modules) → INTEGRATE, LOW, owner decision: `GovernanceIntegration.initialize()` has no caller and `audit-trail` is reachable only from the unimported `drift-detector`. The hub must not be activated wholesale; blocking level-up on missing prerequisites is a rules-bearing enforcement choice. HP recompute remains handled by its own matrix. Counts: RETIRE 15, REPLACE 35, INTEGRATE 111, HOLD 210, RETAIN 67, UNREVIEWED 37.

## Addendum 40 — H1 twenty-sixth pass (house-rule family)

`97b4eacea` pushed (twenty-fifth pass). Eleven house-rule modules classified, none activated: the mechanics hub (`houserule-mechanics`, flanking, healing, healing-skill-integration, skill-training, actor-enhancements, `houserules-data`) → HOLD_FOR_RULES_REVIEW (family integrate-or-retire; `initialize()` has no caller); the configuration UI chain (`houserules-config`, menus, presets, `house-rules-app`) → INTEGRATE, LOW (GM surface placement; dialogue inventory row 9). Live house-rule settings are unaffected (registered via `houserule-settings.js` / `settings/house-rules.js`, read through `HouseRuleService`). Counts: RETIRE 15, REPLACE 35, INTEGRATE 115, HOLD 217, RETAIN 67, UNREVIEWED 26.

## Addendum 41 — H1 twenty-seventh pass (registries, multiclass, helpers)

`9dc0cdd43` pushed (twenty-sixth pass). Nine modules classified with importer lists verified by file (an earlier pipe filter over-matched and was replaced by a per-file check): `multiclass-policy` + `-integration` → HOLD (RAW/ENHANCED multiclass modes are rules content); `talent-relationship-registry`, `vehicle-category-registry` → INTEGRATE, LOW; `feat-stub-pack` → HOLD (CROSS_WORKSTREAM, feat packs belong to Phase 5C); `EvidenceCardFactory`, `mentor-help-strings` join the mentor-reflection chain; `RowTransformerHelpers`, `ui-formatters` → RETAIN_AS_DEVELOPMENT_EVIDENCE. Counts: RETIRE 15, REPLACE 35, INTEGRATE 119, HOLD 220, RETAIN 69, UNREVIEWED 17.

## Addendum 42 — H1 twenty-eighth pass (utils chain, live-via-template correction)

`732770713` pushed (twenty-seventh pass). Template-import blind spot fixed: `progression-rail-resizer.js` is live through an inline `import()` in `progression-shell.hbs` and is now `ACTIVE_CURRENT_AUTHORITY`, not a retirement candidate (findings §20). Also classified: the template-id migration utility chain (`template-id-mapper`, `compendium-loader`, `validation-utils`) → RETAIN_AS_DEVELOPMENT_EVIDENCE (owner decides keep/retire; never auto-run); `data-utils` → INTEGRATE with the test-only action-authority groundwork. Counts: ACTIVE 1, RETIRE 15, REPLACE 35, INTEGRATE 120, HOLD 220, RETAIN 72, UNREVIEWED 12. Remaining queue: `forceful-recovery-picker`, `proficiency-selection-dialog`, `feat-slot-schema` (Phase 5C cross-workstream), `build-analysis-integration`, `combat-automation`, `components/condition-track`, `talent-tree-metadata`, `engine/mentor/{index,mentor-reason-renderer}`, `MentorSystem`, `validateClassArchetypes`, `utils/force-points`.

## Addendum 43 — H1 review queue empty (twenty-ninth pass)

`20bfc711b` pushed (twenty-eighth pass). The last 12 UNREVIEWED modules are classified, so **H1's functional-comparison queue is complete: 0 UNREVIEWED of 475 ledger modules.** Final counts: ACTIVE_CURRENT_AUTHORITY 1, RETIRE 15, REPLACE 36, INTEGRATE 125, HOLD_FOR_RULES_REVIEW 225, RETAIN_AS_DEVELOPMENT_EVIDENCE 73. This pass: `utils/force-points` and `combat-automation` → HOLD (Force Point/Dark Side and combat turn-economy rules, runtime-risk); `components/condition-track` → REPLACE by ConditionEngine (LOW); `build-analysis-integration`, `talent-tree-metadata` → INTEGRATE (LOW, owner); `forceful-recovery-picker`, `proficiency-selection-dialog`, `feat-slot-schema` → HOLD (Phase 5C cross-workstream, not touched); `validateClassArchetypes` → RETAIN; `engine/mentor/index`, `mentor-reason-renderer`, `MentorSystem` join the mentor-reflection chain.

What this does and does not mean: every row is a PROPOSAL (`executionAuthorized: false`, D-2). Nothing has been deleted, registered or activated. 225 HOLD and most INTEGRATE rows carry an owner question; the RETIRE/REPLACE rows are the only ones that could become deletion candidates, and only after the owner approves them and the live-Foundry/macro checks listed in the findings docs. The remaining H1 work is owner decisions and live-Foundry validation, not further static triage.

## Addendum 44 — H1 implementation handoff (queue, acceptance package, owner docket)

Owner accepted the H1 classification (475/475, checkpoint `6146b7e05`, four-for-four CI). H1 integration and retirement remain **not authorized**. No module was reclassified and no census was repeated. Three planning artifacts were added and nothing was activated:

- `docs/audits/h1-implementation-queue.md`: the 125 INTEGRATE and 225 HOLD rows (plus RETIRE/REPLACE/RETAIN) grouped into 14 functional packages P01–P14 with missing functionality, V2 authority, retain/discard, rule-decision and live-Foundry flags, owner, order and completion criteria. 150 of the HOLD rows are one decision (galactic profile generators) and 39 are the Phase 5C feat boundary. `tests/h1-implementation-queue-complete.test.mjs` pins the package map to the ledger (every rule in exactly one package, sizes sum to 475).
- `docs/audits/foundry-acceptance-package.md`: executable, non-destructive procedure for a disposable world: boot/registration baseline, the HP recomputation checks (original ten plus duplicate-update, idempotence, no-class-history, finalizer and multi-client checks), house-rule hub (dormant-state verification), Upgrade Workshop, inventory row, legacy macro globals, grapple, hotfix/bootstrap acceptance, reporting template. All expectations are static inferences until run.
- `docs/audits/h1-owner-decision-docket.md`: 24 family-level decisions with recommended default (a process default for rules content, never a rules ruling), alternatives, gameplay and architectural implications and what approval authorizes; prioritized, HP-only registrar first.

Next major improvement: live Foundry results (HP first) and owner answers, not more static classification.
