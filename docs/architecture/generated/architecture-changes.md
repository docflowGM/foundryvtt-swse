# Architecture changes since the previous published snapshot

Previous source tree `9578d84d22a40333…` → `49054b60746edab2…`

| Change | Count |
|---|---:|
| Files added | 25 |
| Files removed | 0 |
| Files modified | 75 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 235 / 2 |
| Doctor findings new / resolved | 5 / 4 |

## Files added

- `docs/audits/proposed-p5c-ratchet-amendment-28.md`
- `docs/audits/proposed-p5c-ratchet-amendment-36.md`
- `scripts/items/personal-shield-reconciliation.js`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js`
- `scripts/utils/damage-refusal.js`
- `scripts/utils/reflex-defense-incomplete.js`
- `tests/aid-another-attack-declared-input.test.mjs`
- `tests/amend-39-guided-projectile-null-hit.test.mjs`
- `tests/amend-39-hit-consumers-null.test.mjs`
- `tests/amend-39-ion-bomb-null-hit.test.mjs`
- `tests/amend-39-shield-class-attack-stop.test.mjs`
- `tests/amend-39-vehicle-weapon-extras-null-hit.test.mjs`
- `tests/coup-de-grace-amend-32-engine.test.mjs`
- `tests/coup-de-grace-amend-32-workflow.test.mjs`
- `tests/droid-size-amend-d-derived-sizes.test.mjs`
- `tests/droid-size-amend-d-incomplete-not-authoritative.test.mjs`
- `tests/droid-size-amend-d-light-weapon-wielder.test.mjs`
- `tests/fc083-shield-activation-and-state.test.mjs`
- `tests/fc083-shield-class-sh4.test.mjs`
- `tests/fc083-shield-encounter-and-settlement.test.mjs`
- `tests/fc083-shield-mitigation.test.mjs`
- `tests/fc083-shield-proficiency-droid-combinations.test.mjs`
- `tests/helpers/fc083-shield-harness.mjs`
- `tests/refused-damage-messages.test.mjs`
- `tests/refused-damage-settles-nothing.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `data/combat-actions.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/gm.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/vehicles.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `packs/combat-actions.db`
- `scripts/actors/base/swse-actor-base.js`
- `scripts/actors/derived/defense-calculator.js`
- `scripts/actors/derived/derived-calculator.js`
- `scripts/actors/v2/character-actor.js`
- `scripts/apps/damage-app.js`
- `scripts/combat/damage-system.js`
- `scripts/combat/rolls/attacks.js`
- `scripts/combat/rolls/damage.js`
- `scripts/combat/rolls/enhanced-rolls.js`
- `scripts/combat/systems/enhanced-combat-system.js`
- `scripts/combat/systems/grappling-system.js`
- `scripts/combat/utils/combat-utils.js`
- `scripts/domain/droids/droid-size-presentation.js`
- `scripts/domain/droids/droid-size-rules.js`
- `scripts/engine/combat/CombatEngine.js`
- `scripts/engine/combat/attack-outcome-resolver.js`
- `scripts/engine/combat/combat-roll-math.js`
- `scripts/engine/combat/combat-stat-rules.js`
- `scripts/engine/combat/damage-component-mitigation.js`
- `scripts/engine/combat/damage-engine.js`
- `scripts/engine/combat/damage-mitigation-manager.js`
- `scripts/engine/combat/damage-resolution-engine.js`
- `scripts/engine/combat/damage-timing-rider-adapter.js`
- `scripts/engine/combat/grapple-legality-engine.js`
- `scripts/engine/combat/recurring-damage-engine.js`
- `scripts/engine/combat/resolvers/shield-mitigation-resolver.js`
- `scripts/engine/combat/subsystems/vehicle/vehicle-collisions.js`
- `scripts/engine/combat/threshold-engine.js`
- `scripts/engine/combat/weapon-control-effects.js`
- `scripts/engine/effects/armor-usage-resolver.js`
- `scripts/engine/feats/grapple-expanded-runtime-patches.js`
- `scripts/engine/feats/grapple-feat-actions.js`
- `scripts/engine/inventory/InventoryEngine.js`
- `scripts/engine/poison/poison-engine.js`
- `scripts/engine/talent/armor-talent-actions.js`
- `scripts/engine/talent/sith-talent-actions.js`
- `scripts/engine/vehicles/vehicle-ion-bomb-service.js`
- `scripts/engine/vehicles/vehicle-mine-service.js`
- `scripts/governance/actor-engine/damage-condition-orchestration.js`
- `scripts/holonet/subsystems/gm-combat-recovery-service.js`
- `scripts/infrastructure/hooks/combat-hooks.js`
- … 15 more

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> data/combat-actions.json [source-string-reference]`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> data/talent-granted-abilities.json [source-string-reference]`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/proposed-p5c-ratchet-amendment-28.md [source-string-reference]`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/proposed-p5c-ratchet-amendment-36.md [source-string-reference]`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/swse-rules-decisions-pending.md [source-string-reference]`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> packs/combat-actions.db [source-string-reference]`
- `scripts/actors/derived/derived-calculator.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/apps/damage-app.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/combat/damage-system.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/combat/rolls/attacks.js -> scripts/domain/droids/droid-size-presentation.js [import:static]`
- `scripts/combat/rolls/damage.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/combat/rolls/enhanced-rolls.js -> scripts/engine/combat/combat-stat-rules.js [import:static]`
- `scripts/combat/utils/combat-utils.js -> scripts/engine/combat/workflow/combat-workflow-result.js [import:static]`
- `scripts/engine/combat/CombatEngine.js -> scripts/domain/droids/droid-size-presentation.js [import:static]`
- `scripts/engine/combat/CombatEngine.js -> scripts/engine/combat/combat-stat-rules.js [import:static]`
- `scripts/engine/combat/CombatEngine.js -> scripts/engine/combat/workflow/combat-workflow-result.js [import:static]`
- `scripts/engine/combat/combat-roll-math.js -> scripts/engine/skills/skill-feat-resolver.js [import:static]`
- `scripts/engine/combat/combat-stat-rules.js -> scripts/domain/droids/droid-size-rules.js [import:static]`
- `scripts/engine/combat/combat-stat-rules.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/engine/combat/combat-stat-rules.js -> scripts/utils/reflex-defense-incomplete.js [import:static]`
- `scripts/engine/combat/damage-timing-rider-adapter.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/combat/weapon-control-effects.js -> scripts/engine/combat/combat-stat-rules.js [import:static]`
- `scripts/engine/feats/grapple-feat-actions.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/inventory/InventoryEngine.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/engine/inventory/InventoryEngine.js -> scripts/items/personal-shield-reconciliation.js [import:static]`
- `scripts/engine/poison/poison-engine.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/talent/armor-talent-actions.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/engine/talent/sith-talent-actions.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/vehicles/vehicle-ion-bomb-service.js -> scripts/engine/combat/combat-stat-rules.js [import:static]`
- `scripts/engine/vehicles/vehicle-ion-bomb-service.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/vehicles/vehicle-mine-service.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/holonet/subsystems/gm-combat-recovery-service.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/infrastructure/hooks/combat-hooks.js -> scripts/engine/inventory/InventoryEngine.js [import:dynamic]`
- `scripts/items/personal-shield-reconciliation.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/items/personal-shield-reconciliation.js -> scripts/governance/actor-engine/actor-engine.js [import:static]`
- `scripts/rolls/roll-config.js -> scripts/utils/reflex-defense-incomplete.js [import:static]`
- `scripts/sheets/v2/character-like-sheet.js -> scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js [import:static]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/apps/dialogs/swse-dialog-v2.js [import:dynamic]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/chat/swse-chat.js [import:dynamic]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/combat/damage-system.js [import:dynamic]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/combat/rolls/attack-readiness-gate.js [import:static]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/combat/rolls/damage.js [import:dynamic]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/engine/combat/ConditionTrackRules.js [import:static]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/engine/combat/attack-outcome-resolver.js [import:static]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/engine/combat/combat-stat-rules.js [import:static]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/engine/combat/damage-packet-builder.js [import:dynamic]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/engine/combat/workflow/combat-workflow-result.js [import:static]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/engine/inventory/ammo-system.js [import:static]`
- `tests/aid-another-attack-declared-input.test.mjs -> scripts/engine/skills/skill-feat-resolver.js [import:dynamic]`
- `tests/aid-another-attack-declared-input.test.mjs -> scripts/engine/skills/skill-feat-resolver.js [test-import]`
- `tests/aid-another-attack-declared-input.test.mjs -> tests/helpers/feat-v2-probes.mjs [import:static]`
- `tests/aid-another-attack-declared-input.test.mjs -> tests/helpers/feat-v2-probes.mjs [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/chat/swse-chat.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/chat/swse-chat.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/combat/rolls/attacks.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/combat/rolls/attacks.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-ammunition-ledger.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-ammunition-ledger.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-guided-projectile.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-guided-projectile.js [test-import]`
- … 175 more

## Dependency edges removed

- `docs/audits/prestige-cross-class-talent-tree-access-source-audit-2026-11-15.md -> docs/audits/swse-rules-decisions-pending.md [source-string-reference]`
- `scripts/engine/combat/CombatEngine.js -> scripts/chat/swse-chat.js [import:dynamic]`

## New Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/amend-39-hit-consumers-null.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/amend-39-shield-class-attack-stop.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/helpers/fc083-shield-harness.mjs`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/effects/armor-usage-resolver.js`
- `UNUSED_EXPORT_CANDIDATE scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js`

## Resolved Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-q6-method-inference.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-reflection.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-session.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-shared-q6.test.mjs`

