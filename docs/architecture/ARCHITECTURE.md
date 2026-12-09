# SWSE V2 Architecture — entry point

> **Status (2026-12-09, reconciled after the V2 realignment and the Skill Engine hard cutover, PR #1193).** This is the architectural
> entry point. It states principles and names the one authority for each responsibility; the detailed rules live in the documents it links,
> and those govern where they are more specific:
> - Level A (system-wide invariants `A-01`…`A-18`): [`v2-contracts/A-global-invariants.md`](v2-contracts/A-global-invariants.md)
> - Level B (one contract per domain): [`v2-contracts/`](v2-contracts/README.md), indexed in [`v2-contracts/DOCUMENT-INDEX.md`](v2-contracts/DOCUMENT-INDEX.md)
> - Architectural decisions (append-only): [`v2-contracts/DECISIONS.md`](v2-contracts/DECISIONS.md) (`AD-001`…)
> - Verified authority map of the realignment: [`V2-REALIGNMENT-END-STATE.md`](V2-REALIGNMENT-END-STATE.md)
> - Rules questions (never decided in architecture documents): [`../audits/swse-rules-decisions-pending.md`](../audits/swse-rules-decisions-pending.md)
>
> **Correction notice.** Earlier versions of this file (kept in git history) stated that all gameplay rules live in `scripts/actors/v2/*`,
> that only the V2 actor classes write `system.derived`, and that the mutation gate is `scripts/actors/engine/actor-engine.js`. None of
> that describes the code: rules live in domain engines under `scripts/engine/**` and `scripts/actors/derived/**`, derived values come from
> `DerivedCalculator`, and the mutation gate is `scripts/governance/actor-engine/actor-engine.js`. Those claims were contradictions
> `CR-01`…`CR-05` of [`v2-contracts/contradiction-register.md`](v2-contracts/contradiction-register.md); the historical audits that recorded
> them are unchanged.
>
> **Certification.** Nothing in this document is `FOUNDRY_TESTED` (`A-13`). Offline tests and CI are evidence of code behavior, not runtime
> acceptance. Live Foundry v13 acceptance is tracked separately (section 6).

## 1. Principles

1. **Single source of truth** (`A-01`). One fact, one canonical owner. Others reference it, derive from it or cache presentation of it.
2. **Deterministic execution** (`A-08`). No mutation during render or in prepare/read-only phases, no recursive engine invocation, fixed
   order.
3. **Separation of authority** (`AD-002`). Each mechanic is calculated by the domain engine that owns it. Sheets, templates and apps render
   prepared data and emit intents (`A-04`).
4. **No parallel implementations** (`A-09`, `AD-007`, `AD-016`). Clean V2 cutover: legacy paths are rerouted to the canonical authority and
   then removed. No compatibility shims, runtime monkey-patches, crosswalks or permanent adapters. Documented public macro interfaces stay
   as thin delegators only (`AD-011`).
5. **Rules come from the published rules and owner rulings** (`A-11`, `AD-001`, `CLAUDE.md`). Code implements; it never adjudicates an
   ambiguous mechanic. Unresolved mechanics are `DEFERRED_RULES_REVIEW` in the rules register.
6. **Hybrid tabletop adjudication** (`A-12`, `CLAUDE.md`). The engine executes consequences of facts it can verify or that a player/GM
   declares. Automated, declared-context and manual resolution are all valid; only unresolved is unfinished. Never claim automation that
   did not happen.

## 2. Domain authorities

Paths are current at the time of writing; the Level B contract for each domain is authoritative for its detail.

### ActorEngine — committed actor and owned-item mutation (`A-02`, `AD-003`; [`B-ACT`](v2-contracts/B-ACT-actor-core.md))
- **Location:** `scripts/governance/actor-engine/actor-engine.js`, a facade over `apply-plan`, `plan-stages`, `plan-builders`,
  `point-ledgers`, `damage-condition-orchestration`, `derived-recalc`, `mutation-plan-helpers`, `canonical-actor-shapes`,
  `hp-recompute-hooks` in the same folder.
- **Interface:** `updateActor`, owned-item create/update/delete helpers, `applyMutationPlan` (progression commit), damage/condition and
  Force Point application as orchestration only (it coordinates domain engines; it does not re-implement their math).
- **Lifecycle:** a committed write triggers the derived recalculation (`derived-recalc`) through the single derived write path
  (`applyDerivedSnapshot`). Documented exceptions (world documents not owned by an actor, Foundry-only operations) carry a code comment.

### TransactionEngine — credits and assets (`A-10`, `AD-004`, `AD-013`; [`B-STO`](v2-contracts/B-STO-store-economy.md))
- **Location:** `scripts/engine/store/transaction-engine.js` (coordinator) over the mutation/credit/asset/rollback settlement modules,
  `transaction-recovery`, `transaction-helpers`; draft purchasing power in `provisional-ledger`.
- Owns every currency balance change: purchases, sales, refunds, trades, awards, starting credits, GM adjustments, Party Fund. No parallel
  ledgers. A trade fails as a whole. Settlement guarantees (ordered writes with compensation, explicit `indeterminate` outcome; Foundry has
  no multi-document transaction): [`TE-settlement-guarantees.md`](v2-contracts/TE-settlement-guarantees.md).
- Separate from generic mutation: ActorEngine performs the writes a settlement plan requests; it never decides a price or a balance.

### DerivedCalculator — derived values (`A-03`; [`B-ACT`](v2-contracts/B-ACT-actor-core.md), [`B-ABL`](v2-contracts/B-ABL-abilities-effects.md))
- **Location:** `scripts/actors/derived/derived-calculator.js` (`computeAll`) with `defense-calculator.js`, `bab-calculator.js`,
  `level-split.js` (half character level for skills, half heroic level for personal damage, heroic level for defenses) and the single
  condition-track penalty table.
- **Sole authority** for derived statistics, including Damage Threshold (consumed by `ThresholdEngine`; vehicles keep their isolated
  house-rule path).
- **Shared modifier and stacking contract:** `ModifierEngine` (`scripts/engine/effects/modifiers/ModifierEngine.js`) collects typed
  modifiers from items, ActiveEffects, EffectIntents and declared feat/talent/species/equipment rules; `ModifierUtils.resolveStacking` and
  `STACKING_RULES` are the one stacking rule set (named bonuses best-only by signed value, penalties stack, circumstance unless same
  circumstance, duplicate contributions removed by identity).
- **Skill contributions:** each skill is built as a typed contribution list and resolved once; `system.derived.skills[key].contributions`
  holds applied and suppressed receipts. Consumers read derived values; they never recompute them.

### ProgressionEngine — creation and advancement (`A-15`, `AD-005`; [`B-PRG`](v2-contracts/B-PRG-progression.md), [`progression-architecture.md`](progression-architecture.md))
- **Location:** `ProgressionShell` / `ChargenShell` / `LevelupShell` under `scripts/apps/progression-framework/`, with
  `ProgressionEngineV2` (`scripts/engine/progression/ProgressionEngineV2.js`) and the step services.
- Temporary choices live in session/draft state; nothing is written to the actor before confirmation. Prerequisites are evaluated from
  the compiled canonical prerequisite index (`PrerequisiteEvaluator`). The preview (mannequin) applies the finalizer's own plan
  non-persistently.
- **Commit:** `ProgressionFinalizer.finalize` (`shell/progression-finalizer.js`) → `ActorEngine.applyMutationPlan`, once, fail-closed;
  progression credits are compiled only by `ProgressionEconomyPlanBuilder`.

### Skill Engine V2 — skill checks ([`B-SKL`](v2-contracts/B-SKL-skills.md); cutover record [`../audits/skill-engine-hard-cutover.md`](../audits/skill-engine-hard-cutover.md))
One calculation authority, one permission authority, one execution path, one final result.
- **Contributions:** static contributions from `DerivedCalculator` (above); roll-time contributions (situational feat bonuses, equipment
  hooks, declared context, custom modifier) stacked with them in one `resolveSkillCheckLedger` call
  (`scripts/engine/skills/contract/skill-ledger.js`). Feat/talent/species/equipment effects are typed declarations read by
  `SkillFeatResolver` (`skillCheckBonuses`, `skillRerolls`, `skillRerollOutcomeUpgrades`, `skillUseSubstitutions`, `skillUseRules`,
  `SKILL_FORCE_POINT_DIE_UPGRADE`) or EffectIntents read by `ModifierEngine`; the declaration schema is
  `contract/skill-effect-schema.js`.
- **Permission:** `SkillEnforcementEngine` (`skill-enforcement-engine.js`) with `rules/training-rule.js` (considered-trained, untrained
  use, trained-only Skill Use applications), `retry-rule.js`, `take-x-rule.js` (Take 10/Take 20 restrictions from declared facts and
  structured exceptions) and `environment-rule.js`. UI badges and the vehicle crew router ask the same gate.
- **Execution:** `rollSkill` (`scripts/rolls/skills.js`) is the single entry point for the Skill tab, Skill Uses (`SkillUseFilter`,
  `scripts/utils/extra-skill-use-registry.js`), `SWSERoll.rollSkill`, the Command System and the Dice Console, talents, combat wrappers,
  vehicles, poison, customization and prerequisites. Dice go through **RollCore** (`scripts/engine/roll/roll-core.js`), which spends a
  Force Point once per check.
- **Final result:** `scripts/engine/skills/skill-check-result.js`. A reroll posts an authoritative message and supersedes the one it
  rerolled; `finalSkillCheckTotal` reads the chain; one use of a grant per check; Take 10/20 offers no reroll. Skill Challenges review the
  final result.
- **Canonical skill data:** 25 skills and their Skill Use applications (`CANONICAL_SKILL_DEFS`, the skills and extra-skill-use packs).
  Published applications without a live Skill Use are listed, with reasons, in the cutover record (Stage 6/6b).
- **Retired:** the legacy `scripts/skills/skill-uses.js`, `scripts/rolls/skills-reference.js`, the skill normalization hooks and runtime
  patches, `SkillFeatRuleResolver` and the private `engine/skills/extra-skill-use-registry.js`.

### Combat — attack, damage, defenses, action economy ([`B-CMB`](v2-contracts/B-CMB-combat.md), [`combat-authority-map.md`](combat-authority-map.md))
- **Attack and damage:** `combat-roll-math.js` is the attack/damage math authority; `attack-outcome-resolver.js`,
  `damage-packet-builder.js` / `canonical-damage-packet.js` and `damage-resolution-engine.js` build and resolve damage; the multi-attack
  sequence is `buildFullAttackSequence`. All under `scripts/engine/combat/`.
- **Defenses and condition track:** defenses come from `DefenseCalculator`; the condition track from `ConditionEngine` /
  `ConditionTrackRules` and the single penalty table; Damage Threshold from `DerivedCalculator` via `ThresholdEngine`.
- **Action economy:** `CombatEngine`, `combat-executor.js` and the action modules under `scripts/engine/combat/action/`.
- **Protected contracts:** 227 certified combat files are hash-protected by the Phase 5C ratchet
  (`data/audits/phase-5c-ratchet/protected-combat-contracts.json`, document
  [`../audits/phase-5c-immutable-combat-contract-ratchet.md`](../audits/phase-5c-immutable-combat-contract-ratchet.md)). A change to a
  protected file needs an owner-authorized certification amendment (`P5C-RATCHET-AMEND-xx`) with failure-first evidence.

### Feats and talents ([`B-FEA`](v2-contracts/B-FEA-feats.md), [`B-TAL`](v2-contracts/B-TAL-talents.md))
- **Identity and provenance:** feats from `data/canonical/feats.json` (353 identities) generated into `packs/feats.db`, looked up by
  canonical id (`FeatRegistry`, fails closed on ambiguous names); talents by the talent identity contract (`talent-phase-3f-identity-contract.md`).
- **Mechanics are declarations, not engines.** A feat or talent declares typed effects in its canonical record (`system.abilityMeta.*`
  carriers, typed `rules`, EffectIntents). The owning domain authority reads them: skills → Skill Engine; attack/damage/defense → combat
  and DerivedCalculator; resources → ActorEngine orchestration with the domain rule; Force → Force services. There is no separate feat or
  talent runtime.
- **Prerequisites and acquisition:** compiled prerequisite index evaluated by `PrerequisiteEvaluator`; acquisition only through
  progression (or the documented GM paths). Talents keep their own trees, prerequisites and progression rules; they are not feats.
- **Certification** is per effect (automated, declared context, manual resolution, unresolved) and derived to a feat status
  (`COMPLETE_AUTO`, `COMPLETE_HYBRID`, `COMPLETE_MANUAL`, `PARTIAL`, `BLOCKED`) in
  `data/audits/phase-5c-ratchet/feat-convergence-review.json` → generated `feat-mechanical-matrix` and `combat-skill-feat-inventory`.
- **Legacy debt (open):** the per-family normalization hooks and runtime patches under `scripts/engine/feats/` are `A-09` conflicts being
  retired family by family as parity is proven (the skill families are already retired). See the feat/talent handoff (section 6).

### Other domains
| Domain | Authority | Contract |
|---|---|---|
| Force | `scripts/engine/force/force-engine.js`, `force-points-service.js` (Force Point spending and die size), Force power resolution | [`B-FRC`](v2-contracts/B-FRC-force.md), [`force-power-resolution-v1.md`](force-power-resolution-v1.md) |
| Vehicles and crew | vehicle services under `scripts/engine/vehicles/`, crew skill routing through `rollSkill` and the Skill Engine gate | [`B-VEH`](v2-contracts/B-VEH-vehicles.md) |
| Chat output | `SWSEChat` (`scripts/chat/swse-chat.js`) for gameplay messages (`A-05`, `AD-006`) | [`B-CHT`](v2-contracts/B-CHT-chat.md) |
| Rolls | RollCore (`scripts/engine/roll/roll-core.js`); domain rolls under `scripts/rolls/` | [`B-ROL`](v2-contracts/B-ROL-rolls.md) |
| UI / sheets | unified V2 actor shell and Holopad/Shell Host; presentation only (`A-04`, `A-14`) | [`B-UIS`](v2-contracts/B-UIS-ui-shell.md) |
| Equipment and customization | equipment ecosystem contracts; workbench authorities (`A-17`) | [`B-EQP`](v2-contracts/B-EQP-equipment.md), [`B-CUS`](v2-contracts/B-CUS-customization.md) |
| Species | species grant ledger, `RageEngine` and species rules | [`B-SPC`](v2-contracts/B-SPC-species.md) |
| House rules | `HouseRuleService` is the single reader (`A-06`) | [`B-HRL`](v2-contracts/B-HRL-houserules.md) |

## 3. Execution pipeline

1. An intent (sheet, chat button, command, progression) calls the owning domain authority.
2. The domain validates and computes (permission gates, rules, typed stacking).
3. State changes go to ActorEngine as a plan; credits through TransactionEngine.
4. ActorEngine commits and triggers the single derived recalculation.
5. The sheet re-renders from prepared data.
6. Gameplay output goes through `SWSEChat`.

## 4. Forbidden patterns
- Rules math in sheets, templates or apps.
- Direct `actor.update` / owned `item.update` / flag writes for gameplay state outside ActorEngine (documented exceptions only).
- `ChatMessage.create` for gameplay output outside `SWSEChat`.
- A second calculator, ledger, roller, permission check or result for something an authority above already owns.
- Runtime monkey-patches, compatibility shims or crosswalks (`AD-007`, `AD-016`).
- Engines importing UI (`A-07`; engine → UI access only through `scripts/utils/ui-ports.js`).
- Automating an ambiguous rule, or presenting manual instructions as an applied benefit.

## 5. Governance and regression protection ([`B-GOV`](v2-contracts/B-GOV-governance.md))
- **Architecture ratchet:** `tools/architecture-census/check-architecture.mjs` and `tracker.mjs check` against
  `data/audits/architecture-census/implementation/ratchet-baseline.json`. Limits only go down, except by an append-only `DECISIONS.md`
  entry (for example `AD-015` layers, `AD-017` Skill Engine dependency edges).
- **Phase 5C protected-contract ratchet:** `tools/phase-5c-ratchet/protected-contracts.mjs --check --verify-baseline`; certification
  amendments are recorded in the ratchet document and the approved list of `tests/phase-5c-ratchet-protected-contracts.test.mjs`.
- **Feat contract validator:** `tools/phase-5c-ratchet/feat-contract-validator.mjs --check`.
- **Rolling suite:** `node tools/run-rolling-tests.mjs`; GitHub CI runs it with the targeted, provenance and pack checks.
- **Generated evidence** (matrices, inventories, censuses) is regenerated, never hand-edited.
- **Rules register:** `docs/audits/swse-rules-decisions-pending.md` (append-only).

## 6. Completed, open and unverified

- **Completed (offline-verified):** the authority map in `V2-REALIGNMENT-END-STATE.md`; the Skill Engine hard cutover (one calculation,
  permission, execution and final-result path; legacy skill calculators, handlers and patches removed; canonical skill data converged).
- **Open technical debt:** the remaining feat normalization hooks and runtime patches; direct document writes still counted by the
  architecture census; the debt list in `V2-REALIGNMENT-END-STATE.md`; engine-contract gaps in
  [`../audits/phase-5c-engine-contract-gaps.md`](../audits/phase-5c-engine-contract-gaps.md).
- **Remaining feat and talent mechanics:** handed off in
  [`../handoffs/SWSE-V2-COMBAT-FEATS-TALENTS-HANDOFF.md`](../handoffs/SWSE-V2-COMBAT-FEATS-TALENTS-HANDOFF.md).
- **Live verification:** no runtime behavior is `FOUNDRY_TESTED`. Acceptance plans: `docs/audits/post-merge-foundry-acceptance-register.md`,
  `docs/audits/architecture-census/post-merge-foundry-runtime-acceptance-plan.md` and the Skill Engine checklist in the cutover record.

## 7. Change doctrine
If something works but violates an invariant, it is wrong. If it needs to bypass ActorEngine, a rules authority or a ratchet, redesign
it or obtain a recorded owner decision. Stability over speed; determinism over convenience; governance over improvisation.
