# Architecture changes since the previous published snapshot

Previous source tree `39846647a59e631e…` → `1f7d2d93eae68cdb…`

| Change | Count |
|---|---:|
| Files added | 25 |
| Files removed | 0 |
| Files modified | 69 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 227 / 0 |
| Doctor findings new / resolved | 8 / 20 |

## Files added

- `docs/audits/proposed-p5c-ratchet-amendment-28.md`
- `scripts/items/personal-shield-reconciliation.js`
- `scripts/utils/damage-refusal.js`
- `scripts/utils/reflex-defense-incomplete.js`
- `scripts/utils/weapon-damage-type-declared.js`
- `tests/amend-28-39-shield-integration.test.mjs`
- `tests/amend-39-guided-projectile-null-hit.test.mjs`
- `tests/amend-39-hit-consumers-null.test.mjs`
- `tests/amend-39-ion-bomb-null-hit.test.mjs`
- `tests/amend-39-shield-class-attack-stop.test.mjs`
- `tests/amend-39-vehicle-weapon-extras-null-hit.test.mjs`
- `tests/amend-43-attack-path-damage-type.test.mjs`
- `tests/d1-missing-damage-type-entry-points.test.mjs`
- `tests/fc083-shield-activation-and-state.test.mjs`
- `tests/fc083-shield-class-sh4.test.mjs`
- `tests/fc083-shield-encounter-and-settlement.test.mjs`
- `tests/fc083-shield-mitigation.test.mjs`
- `tests/fc083-shield-proficiency-droid-combinations.test.mjs`
- `tests/held-operation-gm-clear.test.mjs`
- `tests/helpers/fc083-shield-harness.mjs`
- `tests/refused-damage-messages.test.mjs`
- `tests/refused-damage-settles-nothing.test.mjs`
- `tests/refused-force-direct-damage-refund.test.mjs`
- `tests/refused-transaction-refund-policy.test.mjs`
- `tests/untyped-weapon-attack-card-notice.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/gm.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/vehicles.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/actors/base/swse-actor-base.js`
- `scripts/actors/derived/defense-calculator.js`
- `scripts/actors/derived/derived-calculator.js`
- `scripts/apps/damage-app.js`
- `scripts/chat/chat-commands.js`
- `scripts/combat/damage-system.js`
- `scripts/combat/rolls/attacks.js`
- `scripts/combat/rolls/damage.js`
- `scripts/combat/rolls/enhanced-rolls.js`
- `scripts/combat/systems/enhanced-combat-system.js`
- `scripts/combat/utils/combat-utils.js`
- `scripts/domain/droids/droid-size-presentation.js`
- `scripts/engine/combat/CombatEngine.js`
- `scripts/engine/combat/combat-stat-rules.js`
- `scripts/engine/combat/damage-component-mitigation.js`
- `scripts/engine/combat/damage-engine.js`
- `scripts/engine/combat/damage-mitigation-manager.js`
- `scripts/engine/combat/damage-timing-rider-adapter.js`
- `scripts/engine/combat/recurring-damage-engine.js`
- `scripts/engine/combat/resolvers/shield-mitigation-resolver.js`
- `scripts/engine/combat/subsystems/vehicle/vehicle-collisions.js`
- `scripts/engine/combat/weapon-control-effects.js`
- `scripts/engine/effects/armor-usage-resolver.js`
- `scripts/engine/feats/grapple-expanded-runtime-patches.js`
- `scripts/engine/feats/grapple-feat-actions.js`
- `scripts/engine/force/contracted-force-point.js`
- `scripts/engine/force/force-executor.js`
- `scripts/engine/force/phase6-force-direct-damage.js`
- `scripts/engine/inventory/InventoryEngine.js`
- `scripts/engine/poison/poison-engine.js`
- `scripts/engine/talent/armor-talent-actions.js`
- `scripts/engine/talent/sith-talent-actions.js`
- `scripts/engine/vehicles/vehicle-ion-bomb-service.js`
- `scripts/engine/vehicles/vehicle-mine-service.js`
- `scripts/governance/actor-engine/damage-condition-orchestration.js`
- `scripts/holonet/subsystems/gm-combat-recovery-service.js`
- `scripts/infrastructure/hooks/combat-hooks.js`
- `scripts/items/armor-data-resolver.js`
- `scripts/rolls/roll-config.js`
- `scripts/sheets/v2/context/PanelContextBuilder.js`
- … 9 more

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/proposed-p5c-ratchet-amendment-28.md [source-string-reference]`
- `scripts/actors/derived/derived-calculator.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/apps/damage-app.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/combat/damage-system.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/combat/rolls/damage.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/combat/CombatEngine.js -> scripts/engine/combat/damage-packet-builder.js [import:static]`
- `scripts/engine/combat/combat-stat-rules.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/engine/combat/combat-stat-rules.js -> scripts/utils/reflex-defense-incomplete.js [import:static]`
- `scripts/engine/combat/damage-timing-rider-adapter.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/feats/grapple-feat-actions.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/force/force-executor.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/force/phase6-force-direct-damage.js -> scripts/chat/swse-chat.js [import:static]`
- `scripts/engine/force/phase6-force-direct-damage.js -> scripts/utils/damage-refusal.js [import:static]`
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
- `scripts/ui/chat/chat-surface-enhancer.js -> scripts/utils/weapon-damage-type-declared.js [import:static]`
- `scripts/utils/damage-refusal.js -> scripts/engine/combat/action/action-economy-consumption.js [import:dynamic]`
- `scripts/utils/damage-refusal.js -> scripts/engine/force/phase6-force-direct-damage.js [import:dynamic]`
- `scripts/utils/damage-refusal.js -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/amend-28-39-shield-integration.test.mjs -> tests/helpers/fc083-shield-harness.mjs [import:static]`
- `tests/amend-28-39-shield-integration.test.mjs -> tests/helpers/fc083-shield-harness.mjs [test-import]`
- `tests/amend-28-39-shield-integration.test.mjs -> tests/helpers/real-force-point-engine.mjs [import:static]`
- `tests/amend-28-39-shield-integration.test.mjs -> tests/helpers/real-force-point-engine.mjs [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/chat/swse-chat.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/chat/swse-chat.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/combat/rolls/attacks.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/combat/rolls/attacks.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-ammunition-ledger.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-ammunition-ledger.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-guided-projectile.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-guided-projectile.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-source-digest.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-source-digest.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-stock-weapon-groups.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-stock-weapon-groups.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-stock-weapon-items.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-stock-weapon-items.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-weapon-damage.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-weapon-damage.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/combat/combat-roll-math.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/combat/combat-roll-math.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/combat/combat-stat-rules.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/combat/combat-stat-rules.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/roll-engine.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/roll-engine.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/vehicles/vehicle-ammunition-service.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/vehicles/vehicle-ammunition-service.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/vehicles/vehicle-projectile-service.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/vehicles/vehicle-projectile-service.js [test-import]`
- … 167 more

## New Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/amend-28-39-shield-integration.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/amend-39-hit-consumers-null.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/amend-39-shield-class-attack-stop.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/amend-43-attack-path-damage-type.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/d1-missing-damage-type-entry-points.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/helpers/fc083-shield-harness.mjs`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/effects/armor-usage-resolver.js`
- `UNUSED_EXPORT_CANDIDATE scripts/utils/damage-refusal.js`

## Resolved Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/hp-house-rule-authority.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-aurebesh-stable-reveal.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-canonical-authority.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-contract.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-influence.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-l1-alpha-release.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-l1.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-ledger.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-multiclass-fallbacks.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-multiclass-q2.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-multiclass-q6.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-multiclass.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-prestige-q1q3.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-prestige-q2.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-prestige.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-q6-evidence-identity.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-q6-method-inference.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-reflection.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-session.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-shared-q6.test.mjs`

