# Phase 5C — Immutable V2 Combat Contract Ratchet

Owner directive (2026-12-04): **the existing V2 combat schemas and execution contracts are immutable to the Phase 5C feat workstream.** Feat
definitions, projections and adapters conform to them. Dependency is one-way: published rules → canonical feat declarations
(`data/canonical/feats.json`) → deterministic projection → existing V2 engines. This ratchet enforces that in CI. It does **not** stop the
general architectural workstream from making separately approved combat changes; those arrive through an explicit baseline update.

Baseline: `325c5ee8f298f5bf1959f5a70637c70fa6ef61eb` (Phase 5C-M1A head on `refactor/coordinated-backlog-completion`, CI green).

## Layer A — protected-source boundary (`tools/phase-5c-ratchet/protected-contracts.mjs`)
- Manifest `data/audits/phase-5c-ratchet/protected-combat-contracts.json`: 227 protected files (sha256 of the baseline commit's git blobs), the
  reviewed public interface of 15 core authorities, the frozen list of resolver middleware / feat-modifier-contributor registrations (16), and the
  frozen list of static reassignments onto protected classes (51). These last two are baseline debt that can shrink but not grow.
- Protected paths: `scripts/engine/combat/**`, `scripts/engine/effects/modifiers/**`, `scripts/engine/abilities/passive/**`,
  `scripts/engine/abilities/attack-option/**`, the ability execution coordinator/router, `defense-calculator.js`, `derived-calculator.js`,
  `scripts/items/weapon-runtime/**`, `weapon-branch-resolver.js`, `scripts/combat/**`, `scripts/rolls/**`, `roll-engine.js`,
  `chat-interaction-bridge.js`, `scripts/governance/actor-engine/**`.
- Fails on every branch (universal enforcement, owner ruling 2026-12-04; `--report` only for local inspection) on: a modified, added or removed protected file; any new
  `register*Middleware` / `registerFeatModifierContributor`; any new reassignment / `defineProperty` / `assign` onto `CombatOptionResolver`,
  `ModifierEngine`, `ModifierUtils`, `DamagePacketRules`, `ActionEngine`, `ActionEconomyConsumption`, `ReactionEngine`, `DefenseCalculator`,
  `DerivedCalculator`, `PassiveAdapter`, `ActorEngine`, `DamageEngine`, `RollEngine`.
- Tamper resistance: `--verify-baseline` recomputes every hash, the registration list and the patch list from the baseline commit (CI fetches it),
  so a hash cannot be regenerated to hide a change. `--base-ref` fails if any governance file (manifest, goldens, registry, checker, validator,
  ratchet tests and helper) differs from the PR base, and if a certified-executable registry entry present on the base was removed or
  changed (the registry is append-only; new certifications are added with the correction that certifies them): the feat branch cannot edit its own ratchet or approve its own exception. An exception
  must match the exact file content and carry `approvalRef` and `approvedBy`, and it can only enter through a separately reviewed change.
- The tool never writes the manifest; `--emit-baseline <commit>` prints a candidate for owner review.

## Approved protected changes and baseline updates (governance path)
Enforcement does not depend on branch names. A separately approved protected change (for example ECG-001, owned by the general
architectural workstream) enters only through the manifest:
1. **Exception** for the PR that makes the change: `exceptions[]` entry `{ path, sha256 (exact new content), approvalRef (e.g. ECG-001),
   approvedBy }`. Any other content still fails.
2. **Baseline advance** after the change has merged and passed: `baselineCommit` moves to that commit, hashes, registration and patch lists are
   regenerated from it with `--emit-baseline <commit>` (printed, reviewed, committed by hand), exceptions it absorbs are removed, and
   `--verify-baseline` recomputes everything from the new commit.
Either edits governance files. That fails unless the pull request carries the label **`phase-5c-ratchet-baseline-update`**, read from the GitHub
event payload (`GITHUB_EVENT_PATH`), never from the branch name. The workflow re-runs on `labeled`/`unlabeled`. The label only downgrades
*governance-file* differences to "REVIEW REQUIRED (general architectural authority)"; protected files must still match the manifest, the
baseline must verify, the certified registry stays append-only and golden changes still need approved records. The label is a declaration, not
an approval: anyone with triage rights can add it, so the real gate is required Code Owner review (next section).

## Goldens: correct invariants vs preserved behavior
`combat-invariant-goldens.json` classifies every invariant:
- `PRESERVED_BASELINE_BEHAVIOR`: frozen to detect drift; not a rules-correctness certification. **All 34 invariants currently have this
  status.** None is cited against a published source in this workstream: Targeted Area is `SOURCE_VERIFICATION_REQUIRED`
  (`docs/audits/feat-normalization-owner-decisions.md`), and the critical multiplier value is preserved, not certified (the standing project
  rule covers only "no confirmation roll").
- `SOURCE_CITED_CORRECT` (requires `sourceOrRuling`) and `KNOWN_DEFECT` (requires `defectRef`) are available for the owner to assign.
An approved, source-backed correction may change a golden. It must append a `goldenUpdates` record `{ invariant, from, to, approvalRef,
approvedBy, sourceOrRuling, failureFirstTest }`. `from`/`to` must equal the base and head values exactly, the failure-first test must exist,
and records are append-only. This is enforced by `goldenUpdateProblems` in the checker (against the PR base) and by the Layer C test.

## Required repository settings (the owner applies these; this workstream does not change repository settings)
`.github/CODEOWNERS` requests review from the general architectural authority (currently the repository owner) for: every protected glob,
every governance file, the certified registry, the gap register, this document, the CI workflow and CODEOWNERS itself. **CODEOWNERS by itself
enforces nothing: it only requests reviewers.** Enforcement needs a branch-protection rule or ruleset on every branch that feat PRs target
(at least `main` and the architectural integration branch) with:
- Require a pull request before merging; require at least 1 approval; **Require review from Code Owners**.
- Dismiss stale approvals when new commits are pushed; require approval of the most recent reviewable push.
- Require status checks to pass: `rolling-system-validation` (this workflow), with "require branches to be up to date".
- Restrict who can push and bypass (no bypass for the feat workstream); block force pushes and deletions.
- Optionally restrict who can apply the `phase-5c-ratchet-baseline-update` label (a ruleset or triage-role policy).
GitHub reads CODEOWNERS from the PR's base branch, so it applies to PRs into a branch only after it exists on that branch.

## Layer B — contract compatibility (`tools/phase-5c-ratchet/feat-contract-validator.mjs`)
Vocabularies are read at run time from the real readers: roll-path damage targets (`DAMAGE_TARGET_ALIASES`) and predicates (the `case` labels
of `modifierAppliesToWeaponRoll`), `ModifierType` values and `VALID_TARGET_PATTERNS`, target literals read by ModifierEngine/DefenseCalculator/
DerivedCalculator, every field CombatOptionResolver reads from an attack option and the control literals it compares, and the `RAGE_*` types and
fields RageEngine reads. Every declaration in `executable-feat-declarations.json` must conform, resolve to exactly one generated declaration in
`packs/feats.db`, match its canonical identity, name an identified V2 consumer and have a regression test. Non-numeric values in numeric option
fields (sentinels such as `max: "BAB"`) and fields no reader reads (such as `maxBound`) are rejected. `--report` summarizes all 353 feats
(baseline: 70 of 380 shipped declarations conform; the rest are migration inventory, not failures).

## Layer C — behavioral invariants (`tests/phase-5c-ratchet-combat-invariants.test.mjs`)
34 scenarios executed on the real engines, frozen in `combat-invariant-goldens.json`: attack/damage totals, damage formula, extra weapon dice and
die steps, Rapid Shot and Martial Arts II, critical multiplier, typed stacking (competence/force highest-only, dodge/untyped stack,
circumstance same-source), passive defense aggregation, Targeted Area per-target packet (+5 once, before Improved Evasion, other targets 0),
Evasion on miss, attack-option dedupe by id, action costs and consumption, Rage base uses and duration.

## Known limitations
- CI cannot see a protected change already on the base branch (governance diffs compare with the base). Baseline verification still recomputes
  every hash from the fixed baseline commit.
- Exceptions, baseline updates and golden updates are only truly owner-gated when the repository settings above are applied. Until then
  CODEOWNERS only requests review.
- A label read from the event payload reflects the labels at that event; the workflow re-runs on label changes for that reason.
- Static scanning detects reassignments by name pattern. Aliasing (`const R = CombatOptionResolver; R.x = …`) is not detected; review still applies.
- Layer B checks shape and consumer. It is not execution proof; certification still needs the per-feat regression test it requires.
- `rage-engine.js` is deliberately outside the protected set for now (see `outOfScopeAuthorities`). Owner ruling 2026-12-04: its public
  mechanical contract and resource invariants are protected once the Extra Rage correction is accepted, through a reviewed baseline update.
