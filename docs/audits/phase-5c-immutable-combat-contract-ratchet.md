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
- Fails (on `feature/phase-5c-*` / `phase-5c/*` branches, or with `--enforce`) on: a modified, added or removed protected file; any new
  `register*Middleware` / `registerFeatModifierContributor`; any new reassignment / `defineProperty` / `assign` onto `CombatOptionResolver`,
  `ModifierEngine`, `ModifierUtils`, `DamagePacketRules`, `ActionEngine`, `ActionEconomyConsumption`, `ReactionEngine`, `DefenseCalculator`,
  `DerivedCalculator`, `PassiveAdapter`, `ActorEngine`, `DamageEngine`, `RollEngine`. Other branches: report-only.
- Tamper resistance: `--verify-baseline` recomputes every hash, the registration list and the patch list from the baseline commit (CI fetches it),
  so a hash cannot be regenerated to hide a change. `--base-ref` fails if any governance file (manifest, goldens, registry, checker, validator,
  ratchet tests and helper) differs from the PR base, and if a certified-executable registry entry present on the base was removed or
  changed (the registry is append-only; new certifications are added with the correction that certifies them): the feat branch cannot edit its own ratchet or approve its own exception. An exception
  must match the exact file content and carry `approvalRef` and `approvedBy`, and it can only enter through a separately reviewed change.
- The tool never writes the manifest; `--emit-baseline <commit>` prints a candidate for owner review.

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
- Scope is branch-name based; work done on a differently named branch is only reported. CI cannot see a protected change made on the base branch.
- Exceptions are only truly owner-gated if branch protection requires review on the base branch; consider a CODEOWNERS entry for
  `data/audits/phase-5c-ratchet/` and `tools/phase-5c-ratchet/` (not added here: repository policy is the owner's).
- Static scanning detects reassignments by name pattern. Aliasing (`const R = CombatOptionResolver; R.x = …`) is not detected; review still applies.
- Layer B checks shape and consumer. It is not execution proof; certification still needs the per-feat regression test it requires.
- `rage-engine.js` is deliberately outside the protected set (species resource authority; see `outOfScopeAuthorities`). The owner can add it.
