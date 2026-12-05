# H1 owner decision register (status ledger)

Owner rulings D-01..D-24 were given on 2026-12-05 against `docs/audits/h1-owner-decision-docket.md` (checkpoint `0a06c2a8a`). The authoritative ruling text is the owner's decision register; this file tracks **status only**, so that a settled policy is never reported as an implemented, tested or certified change. Implementation was authorized on 2026-12-05 in phases (see the queue). Statuses move only with evidence (commit + exact-commit CI).

Status vocabulary: `POLICY SETTLED` (ruled) · `IMPLEMENTED` (code/data change committed) · `OFFLINE_TESTED` (automated regression exists and passes in the local mirror and GitHub CI) · `FOUNDRY_TESTED` (live result recorded) · `CERTIFIED` (source/rules verified where the decision is rules-bearing) · `BLOCKED(<why>)` · `TODO_ONLY`.

| ID | Ruling (short) | Policy | Implemented | Offline tested | Foundry tested | Certified | Gate / blocker | Commit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-01 | Technique/Secret choice in the existing pre-roll Force dialog (`promptForcePowerRollOptions` → `ForceExecutor.executeForcePower`) | SETTLED | no | no | no | no | BLOCKED(printed rules per Technique/Secret; Unified Dialogue coordination; Foundry confirmation of the dialog) | |
| D-02 | Destiny spending desired; dormant until effects verified | SETTLED | no | no | no | no | BLOCKED(printed-rules review, Auto Crit) | |
| D-03 | Keep lock metadata; no new deletion restriction | SETTLED | n/a | n/a | n/a | no | BLOCKED(source proof before any enforcement) | |
| D-04 | Existing executors own use limits; canonical declarations | SETTLED | no | no | no | no | BLOCKED(ownership/double-deduction characterization, rules) | |
| D-05 | Only certified deterministic lifecycle automation | SETTLED | no | no | no | no | BLOCKED(per-effect source + Foundry turn test) | |
| D-06 | Variants through HouseRuleService only | SETTLED | no | no | no | no | BLOCKED(per-variant ruling, with D-07) | |
| D-07 | Correct untrue `wired` statuses; hub stays inactive | SETTLED | yes (22 keys) | yes (`houserule-manifest-status-truth`) | no | n/a | IMPLEMENTED for 22 proven-dormant keys; further keys need per-key proof (see D-07 notes) | (commit recorded in handoff addendum) |
| D-08 | Retire the parallel compiler after proof | SETTLED | no | no | no | n/a | CONDITIONAL(consumer/parity proof) | |
| D-09 | Keep current chargen; certified additions via finalizer + TransactionEngine | SETTLED | no | no | no | no | BLOCKED(sourcebook mapping) | |
| D-10 | Canonical multiclass; no ENHANCED/legacy follower steps | SETTLED | no | no | no | no | BLOCKED(source + V2 entitlement audit) | |
| D-11 | Resolve the 31 by domain, integrity first | SETTLED | no | no | no | n/a | domain audits | |
| D-12 | ModifierEngine only; dormant extensions stay dormant | SETTLED | n/a | n/a | n/a | no | Phase 5C coordination | |
| D-13 | Phased family retirement of 49 candidates | SETTLED | slice 1: 8 files | slice 1 (`d13a-retired-legacy-surfaces`) | no | n/a | IN PROGRESS(slice 1 done; rest CONDITIONAL on macro/template check, parity); species trio after D-21; mentor family after D-16; vehicle normalizers held for D-19 | |
| D-14 | No new blocking; read-only guidance | SETTLED | n/a | n/a | n/a | n/a | UI coordination | |
| D-15 | Retain GM tactical producer/monitors dormant for Holopad | SETTLED | n/a | n/a | n/a | n/a | do not retire, do not wire | |
| D-16 | Mentor selection + full narrative reflection in unified UI | SETTLED | no | no | no | n/a | OTHER WORKSTREAM (contract handoff only here) | |
| D-17 | Optional what-if forecast via PrerequisiteChecker | SETTLED | no | no | no | n/a | specification first | |
| D-18 | Limited `game.swse.rolls` facade + permission-checked slash commands | SETTLED | no | no | no | n/a | contract spec before registration | |
| D-19 | Future import of vehicles from another game/JSON | SETTLED | TODO_ONLY | | | | do not implement | |
| D-20 | Retain 150 generators as advisory library | SETTLED | n/a | n/a | n/a | n/a | content review before consumption | |
| D-21 | Species drop applies canonical species with confirmation/rollback | SETTLED | no | no | no | no | OTHER WORKSTREAM (species) | |
| D-22 | S-1: (a) customization retirements after live parity; (b) emitters; (c) docs/tools | SETTLED | no | no | no | n/a | (a) live Foundry; (b) REVIEWED, nothing to integrate; (c) REVIEWED, nothing to commit | |
| D-23 | One Spent / Discarded control on `system.discarded` | SETTLED | yes | yes | no | n/a | see commit | pending |
| D-24 | HP-only registrar after Foundry evidence | SETTLED | no | no | no | n/a | BLOCKED(live HP acceptance) | |

## Applied corrections to the earlier queue and docket

- D-15: the GM suggestion/insight rows are retained dormant for Holopad, not retired (docket D-15 recommendation superseded).
- D-18: a limited facade and slash commands are approved, subject to a contract (docket D-18 default superseded).
- D-19: TODO only; the wizard and the legacy vehicle normalizers are not retired or wired now.
- D-13: the mentor-rail REPLACE family waits for D-16; the species-drop trio waits for D-21; vehicle-normalizer family waits for the D-19 preservation boundary.

## Future TODO log

- D-19 (TODO only): import user vehicles from another game or from a JSON file, with format mapping, validation/provenance, preview/dry run and rollback to be designed when scheduled.


## D-07 notes (2026-12-05)

Manifest `status` is display metadata only. No mechanic was activated and `HouseruleMechanics.initialize()` stays uncalled.

* Changed `wired` to `unwired` for 22 keys with no live runtime reader. Six have no reader at all: `allowAbilityReroll`, `allowDroidDestiny`, `republicCloneAbilityAllocation`, `initiativeRolePriority`, `weaponsOperatorsRollInit`, `allowDroidFollowerSizeChoice`. Sixteen are read only by the dormant hub chain (`houserule-healing.js`, `houserule-healing-skill-integration.js`, `houserule-actor-enhancements.js`): `healingSkillEnabled`, `firstAid*`, `longTermCare*`, `performSurgery*`, `surgeryFailureDamage`, `revivifyEnabled`, `criticalCare*`.
* Kept `wired` (live): `recoveryEnabled`, `recoveryRequiresFullRest`, `recoveryHPType`, `recoveryVitality`, `customRecoveryHP` (via `RecoveryMechanics.performRecovery`, imported by `gm-healing-trigger.js` and `gm-combat-recovery-service.js`).
* Not changed, needs per-key proof: `enableFollowerBackgrounds` (read in `follower-details-step.js`, whose own registration path is unconfirmed), `allowHumanFollowerNormalBonus`, `retrainingEnabled`, `classTreeOverrides` (readers sit in `house-rule-grant-table.js`, `settings/house-rules.js` and the registry). The Foundry observations HR-1..5 remain pending.

## D-22(B) notes (2026-12-05)

The staged emitter changes were compared against current HEAD. `droid-emitter.js` and `ship-emitter.js` are byte-identical to HEAD. `changed-path.js` differs only by a legacy `ownedBy`/`attachedTo` fallback that HEAD removed on purpose (V2 clean cutover). The staged `holonet-emitter-owner-field.test.mjs` asserts that fallback and would fail against HEAD. HEAD already carries `holonet-emitter-owner-behavior.test.mjs`. The staged `equipment-e4c1-wp1-wp2-foundation` edit depends on the staged `custom-item-dialog.js` deletion, which is D-22(A) and stays gated on live parity. Result: nothing to integrate; the primary checkout is untouched.

## Supplemental owner decisions P-1, P-3, P-4 (recorded 2026-12-05)

Together with D-01..D-24 this makes 27 settled owner-level decisions. Each is POLICY_SETTLED only. IMPLEMENTATION_AUTHORIZED is **no** for all three: recording this addendum authorizes no code. Status vocabulary: POLICY_SETTLED, IMPLEMENTATION_AUTHORIZED, IMPLEMENTED, OFFLINE_TESTED, FOUNDRY_TESTED, CERTIFIED.

| ID | Package / finding | Policy | Impl. authorized | Implemented | Offline tested | Foundry tested | Certified |
|---|---|---|---|---|---|---|---|
| P-1 Party Fund wallet | PKG-B1/B2, F-HOL-003, F-VEH-006 | SETTLED | no | no | no | no | no |
| P-3 Holonet credit wagering | PKG-B2, F-GAM-001 | SETTLED | no | no | no | no | no |
| P-4 Species replacement permissions | PKG-F4, F-SPC-002 (with D-21) | SETTLED | no | no | no | no | no |

**P-1.** One hidden, GM-controlled NPC-type Actor is the Party Fund wallet, identified by `flags.foundryvtt-swse.accountRole = 'party-fund'`. It is excluded from NPC gameplay surfaces (combat, tokens, followers, advancement, recruitment, actor pickers). Existing balances and history migrate non-destructively. Remaining gates: wallet migration contract, preservation tests, transaction parity, duplicate-creation guard, concurrency and reconciliation tests.

**Mandatory invariant (applies application-wide):** every transaction involving credits uses TransactionEngine. It is the sole currency mutation authority. This covers character and NPC adjustments, starting credits and progression grants, store purchases, sales and refunds, customization, crafting, Party Fund flows, Holonet transfers and payouts, vehicle and ammunition purchases, wagering, GM awards, and migrations. No independent credit writer or competing ledger is allowed, and any D-18 public API or command that changes credits must delegate to TransactionEngine. Needed regression guard: fail on any new non-TransactionEngine credit writer.

**P-3.** Wagering is optional and GM-gated. GameCreditEscrowService owns escrow state and TransactionEngine owns every credit movement. The `credit-buy-in` invitation mode is normalized to the existing escrow contract, with no second wallet or ledger. Remaining gates: escrow integration specification, permissions, idempotency and recovery tests, and the ten-point verification list in the addendum.

**P-4.** By default a player who owns the actor may replace species during approved progression, with no separate GM approval. The GM may restrict this through a HouseRuleService setting (no separate house-rule engine). The setting name and whether the restricted mode means GM approval or GM-only initiation must be fixed in an implementation contract before coding. This is an engineering and contract choice to be specified, not a re-ask of the policy. It uses the D-21 canonical species-application pipeline (DropResolutionEngine, ActorEngine), with preview, prior-grant removal, no duplicate grants, atomic apply with rollback, and the same permissions at every entry point. The legacy species drop handler is not restored. Species changes affecting CON or HP must go through the canonical HP accounting (D-24).

Intersections: D-07 (restriction setting via HouseRuleService), D-09, D-13 (old species handlers retire only after behavior is preserved), D-18, D-21, D-22 (S-1 protection unchanged), D-24. D-01..D-24 and their qualifications are unchanged. The sourcebook rules questions (R-1..R-9 where unresolved) are separate and remain open.

Queue dependency update: B1 (Party Fund), B2 (Holonet settlements) and F4 (species replacement) have established policy and are no longer owner-decision blockers. Each still needs a scoped implementation slice, an authorization, its listed tests, and live Foundry acceptance.

## D-22(C) notes (2026-12-05)

The untracked realignment files in the primary checkout were compared with HEAD (`dbce650c6` and later). The five `v2-realignment-*.md` docs, `generate-replanned-queue.mjs`, `validate-replanned-queue.mjs`, `realignment-plan-input.json` and `replanned-queue.json` are byte-identical to the committed copies. The primary's `module-disposition-ledger.json` is an older skeleton with all 475 rows UNREVIEWED; HEAD's ledger carries the completed H1 classification. Result: no relevant, current, uncommitted artifact exists, so nothing was committed and newer decisions were not overwritten. The primary checkout is untouched; the untracked copies are duplicates the owner may delete.

## D-13(A) slice 1 notes (2026-12-05)

Deleted 8 files after the D-2 check (no static, dynamic or template importer; no test, `system.json`, macro or global use; behavior is a live authority or nothing): `apps/progression-framework/registries/progression-node-registry.js` (shim; canonical is the engine copy), `automation/upkeep.js` (empty handler), `ui/theme/theme-init.js`, `mentor/translation-presets.js` (re-export stub; consumers use `ui/dialogue/`), `utils/calc-conditions.js` (duplicate of `condition-track-penalty.js`), and the barrels `engine/analysis/index.js`, `engine/combat/subsystems/vehicle/index.js`, `infrastructure/hooks/index.js`. The stale pointer comment in `helpers/handlebars/swse-helpers.js` now names the live module. The ledger keeps these rows under rule `R-RETIRED-EXECUTED` (P13). The ratchet baseline was lowered.

Held, with reasons: `engine/abilities/passive/rule-types.js` (deprecated, no importer, but the Phase 5C feat mechanical matrix and crosswalk evidence read it; regenerating them would edit Phase 5C-owned artifacts, so it waits for that workstream); `apps/customization/unified-customization-workbench.js` (re-exported by the S-1-staged barrel, D-22(A)); `engine/progression/xp-constants.js` (imported by `apps/xp-calculator.js`, needs a reroute); `houserules/houserule-condition-track.js` (imported by the dormant hub chain, which is held); `mentor/mentor-personalities.js` and `mentor-suggestion-data.js` (imported by the suggestion engine; mentor functionality is reserved for D-16); `engine/customization/index.js` (its integration guides still document it). Foundry check outstanding: confirm no world macro imports a retired path.
