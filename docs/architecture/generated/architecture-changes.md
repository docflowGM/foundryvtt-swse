# Architecture changes since the previous published snapshot

Previous source tree `b92c41b447747b2a…` → `119035e6d9d31d8d…`

| Change | Count |
|---|---:|
| Files added | 18 |
| Files removed | 0 |
| Files modified | 66 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 160 / 1 |
| Doctor findings new / resolved | 3 / 2 |

## Files added

- `docs/audits/post-1294/alpha-release-5.0.2-steps.md`
- `docs/audits/post-1294/alpha-release-5.0.2-system-json.patch`
- `docs/audits/proposed-p5c-ratchet-amendment-28.md`
- `scripts/houserules/merged-settings.js`
- `scripts/items/personal-shield-reconciliation.js`
- `scripts/utils/damage-refusal.js`
- `tests/fc083-shield-activation-and-state.test.mjs`
- `tests/fc083-shield-class-sh4.test.mjs`
- `tests/fc083-shield-encounter-and-settlement.test.mjs`
- `tests/fc083-shield-mitigation.test.mjs`
- `tests/fc083-shield-proficiency-droid-combinations.test.mjs`
- `tests/held-operation-gm-clear.test.mjs`
- `tests/helpers/fc083-shield-harness.mjs`
- `tests/houserule-merged-settings.test.mjs`
- `tests/refused-damage-messages.test.mjs`
- `tests/refused-damage-settles-nothing.test.mjs`
- `tests/refused-force-direct-damage-refund.test.mjs`
- `tests/refused-transaction-refund-policy.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/consolidated-report.md`
- `docs/audits/functional-coverage/entry-point-inventory.md`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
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
- `scripts/actors/derived/derived-calculator.js`
- `scripts/apps/damage-app.js`
- `scripts/combat/damage-system.js`
- `scripts/combat/rolls/damage.js`
- `scripts/combat/systems/enhanced-combat-system.js`
- `scripts/engine/combat/CombatEngine.js`
- `scripts/engine/combat/damage-component-mitigation.js`
- `scripts/engine/combat/damage-engine.js`
- `scripts/engine/combat/damage-mitigation-manager.js`
- `scripts/engine/combat/damage-timing-rider-adapter.js`
- `scripts/engine/combat/recurring-damage-engine.js`
- `scripts/engine/combat/resolvers/shield-mitigation-resolver.js`
- `scripts/engine/combat/subsystems/vehicle/vehicle-collisions.js`
- `scripts/engine/effects/armor-usage-resolver.js`
- `scripts/engine/feats/grapple-expanded-runtime-patches.js`
- `scripts/engine/feats/grapple-feat-actions.js`
- `scripts/engine/force/contracted-force-point.js`
- `scripts/engine/force/force-executor.js`
- `scripts/engine/force/phase6-force-direct-damage.js`
- `scripts/engine/inventory/InventoryEngine.js`
- `scripts/engine/poison/poison-engine.js`
- `scripts/engine/system/HouseRuleService.js`
- `scripts/engine/talent/armor-talent-actions.js`
- `scripts/engine/talent/sith-talent-actions.js`
- `scripts/engine/vehicles/vehicle-ion-bomb-service.js`
- `scripts/engine/vehicles/vehicle-mine-service.js`
- `scripts/governance/actor-engine/damage-condition-orchestration.js`
- `scripts/holonet/subsystems/gm-combat-recovery-service.js`
- `scripts/houserules/house-rule-grant-table.js`
- `scripts/houserules/houserule-settings.js`
- `scripts/houserules/houserules-manifest.js`
- `scripts/infrastructure/hooks/combat-hooks.js`
- `scripts/items/armor-data-resolver.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/sheets/v2/vehicle-sheet/vehicle-weapon-ops.js`
- `scripts/ui/chat/chat-interaction-bridge.js`
- `scripts/ui/shell/gm/GMHouseRulesSurfaceService.js`
- `scripts/ui/shell/gm/controllers/GMHouseRulesSurfaceController.js`
- … 6 more

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/proposed-p5c-ratchet-amendment-28.md [source-string-reference]`
- `scripts/actors/derived/derived-calculator.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/apps/damage-app.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/combat/damage-system.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/combat/rolls/damage.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/combat/damage-timing-rider-adapter.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/feats/grapple-feat-actions.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/force/force-executor.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/force/phase6-force-direct-damage.js -> scripts/chat/swse-chat.js [import:static]`
- `scripts/engine/force/phase6-force-direct-damage.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/inventory/InventoryEngine.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/engine/inventory/InventoryEngine.js -> scripts/items/personal-shield-reconciliation.js [import:static]`
- `scripts/engine/poison/poison-engine.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/system/HouseRuleService.js -> scripts/houserules/merged-settings.js [import:static]`
- `scripts/engine/talent/armor-talent-actions.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/engine/talent/sith-talent-actions.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/vehicles/vehicle-ion-bomb-service.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/vehicles/vehicle-mine-service.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/holonet/subsystems/gm-combat-recovery-service.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/houserules/houserule-settings.js -> scripts/engine/system/HouseRuleService.js [import:static]`
- `scripts/houserules/houserule-settings.js -> scripts/houserules/merged-settings.js [import:static]`
- `scripts/infrastructure/hooks/combat-hooks.js -> scripts/engine/inventory/InventoryEngine.js [import:dynamic]`
- `scripts/items/personal-shield-reconciliation.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/items/personal-shield-reconciliation.js -> scripts/governance/actor-engine/actor-engine.js [import:static]`
- `scripts/utils/damage-refusal.js -> scripts/engine/combat/action/action-economy-consumption.js [import:dynamic]`
- `scripts/utils/damage-refusal.js -> scripts/engine/force/phase6-force-direct-damage.js [import:dynamic]`
- `scripts/utils/damage-refusal.js -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/fc083-shield-activation-and-state.test.mjs -> tests/helpers/fc083-shield-harness.mjs [import:static]`
- `tests/fc083-shield-activation-and-state.test.mjs -> tests/helpers/fc083-shield-harness.mjs [test-import]`
- `tests/fc083-shield-class-sh4.test.mjs -> packs/armor.db [source-string-reference]`
- `tests/fc083-shield-class-sh4.test.mjs -> scripts/engine/effects/armor-usage-resolver.js [import:dynamic]`
- `tests/fc083-shield-class-sh4.test.mjs -> scripts/engine/effects/armor-usage-resolver.js [test-import]`
- `tests/fc083-shield-class-sh4.test.mjs -> scripts/items/armor-data-resolver.js [import:dynamic]`
- `tests/fc083-shield-class-sh4.test.mjs -> scripts/items/armor-data-resolver.js [test-import]`
- `tests/fc083-shield-class-sh4.test.mjs -> tests/helpers/fc083-shield-harness.mjs [import:static]`
- `tests/fc083-shield-class-sh4.test.mjs -> tests/helpers/fc083-shield-harness.mjs [test-import]`
- `tests/fc083-shield-encounter-and-settlement.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/fc083-shield-encounter-and-settlement.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/fc083-shield-encounter-and-settlement.test.mjs -> scripts/governance/actor-engine/damage-condition-orchestration.js [import:dynamic]`
- `tests/fc083-shield-encounter-and-settlement.test.mjs -> scripts/governance/actor-engine/damage-condition-orchestration.js [test-import]`
- `tests/fc083-shield-encounter-and-settlement.test.mjs -> scripts/items/personal-shield-reconciliation.js [import:dynamic]`
- `tests/fc083-shield-encounter-and-settlement.test.mjs -> scripts/items/personal-shield-reconciliation.js [test-import]`
- `tests/fc083-shield-encounter-and-settlement.test.mjs -> tests/helpers/fc083-shield-harness.mjs [import:static]`
- `tests/fc083-shield-encounter-and-settlement.test.mjs -> tests/helpers/fc083-shield-harness.mjs [test-import]`
- `tests/fc083-shield-mitigation.test.mjs -> tests/helpers/fc083-shield-harness.mjs [import:static]`
- `tests/fc083-shield-mitigation.test.mjs -> tests/helpers/fc083-shield-harness.mjs [test-import]`
- `tests/fc083-shield-proficiency-droid-combinations.test.mjs -> scripts/engine/effects/armor-usage-resolver.js [import:dynamic]`
- `tests/fc083-shield-proficiency-droid-combinations.test.mjs -> scripts/engine/effects/armor-usage-resolver.js [test-import]`
- `tests/fc083-shield-proficiency-droid-combinations.test.mjs -> scripts/items/armor-data-resolver.js [import:dynamic]`
- `tests/fc083-shield-proficiency-droid-combinations.test.mjs -> scripts/items/armor-data-resolver.js [test-import]`
- `tests/fc083-shield-proficiency-droid-combinations.test.mjs -> tests/helpers/fc083-shield-harness.mjs [import:static]`
- `tests/fc083-shield-proficiency-droid-combinations.test.mjs -> tests/helpers/fc083-shield-harness.mjs [test-import]`
- `tests/held-operation-gm-clear.test.mjs -> scripts/engine/combat/action/action-economy-consumption.js [import:dynamic]`
- `tests/held-operation-gm-clear.test.mjs -> scripts/engine/combat/action/action-economy-consumption.js [test-import]`
- `tests/held-operation-gm-clear.test.mjs -> scripts/engine/force/phase6-force-direct-damage.js [import:dynamic]`
- `tests/held-operation-gm-clear.test.mjs -> scripts/engine/force/phase6-force-direct-damage.js [test-import]`
- `tests/held-operation-gm-clear.test.mjs -> scripts/utils/damage-refusal.js [import:dynamic]`
- `tests/held-operation-gm-clear.test.mjs -> scripts/utils/damage-refusal.js [test-import]`
- `tests/held-operation-gm-clear.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/held-operation-gm-clear.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- … 100 more

## Dependency edges removed

- `docs/audits/functional-coverage/lifecycle-traces/skills.md -> templates/actors/npc/v2/partials/npc-concept-content.hbs [source-string-reference]`

## New Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/helpers/fc083-shield-harness.mjs`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/effects/armor-usage-resolver.js`
- `UNUSED_EXPORT_CANDIDATE scripts/utils/damage-refusal.js`

## Resolved Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-session.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-shared-q6.test.mjs`

