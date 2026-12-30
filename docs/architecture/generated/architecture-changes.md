# Architecture changes since the previous published snapshot

Previous source tree `7bc97810055d0437…` → `c570c5128c11c21a…`

| Change | Count |
|---|---:|
| Files added | 11 |
| Files removed | 0 |
| Files modified | 51 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 108 / 0 |
| Doctor findings new / resolved | 2 / 2 |

## Files added

- `docs/audits/proposed-p5c-ratchet-amendment-28.md`
- `scripts/items/personal-shield-reconciliation.js`
- `scripts/utils/damage-refusal.js`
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
- `scripts/sheets/v2/vehicle-sheet/vehicle-weapon-ops.js`
- `scripts/ui/chat/chat-interaction-bridge.js`
- `tests/armor-hydration-hotfix-shadow-authority-removal.test.mjs`
- `tests/energy-shield-defense-and-activation-authority.test.mjs`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/proposed-p5c-ratchet-amendment-28.md [source-string-reference]`
- `scripts/actors/derived/derived-calculator.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/apps/damage-app.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/combat/damage-system.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/combat/rolls/damage.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/combat/CombatEngine.js -> scripts/engine/combat/workflow/combat-workflow-result.js [import:static]`
- `scripts/engine/combat/damage-timing-rider-adapter.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/feats/grapple-feat-actions.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/inventory/InventoryEngine.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/engine/inventory/InventoryEngine.js -> scripts/items/personal-shield-reconciliation.js [import:static]`
- `scripts/engine/poison/poison-engine.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/talent/armor-talent-actions.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/engine/talent/sith-talent-actions.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/vehicles/vehicle-ion-bomb-service.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/vehicles/vehicle-mine-service.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/holonet/subsystems/gm-combat-recovery-service.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/infrastructure/hooks/combat-hooks.js -> scripts/engine/inventory/InventoryEngine.js [import:dynamic]`
- `scripts/items/personal-shield-reconciliation.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/items/personal-shield-reconciliation.js -> scripts/governance/actor-engine/actor-engine.js [import:static]`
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
- `tests/helpers/fc083-shield-harness.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/helpers/fc083-shield-harness.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/helpers/fc083-shield-harness.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/helpers/fc083-shield-harness.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/refused-damage-messages.test.mjs -> scripts/combat/damage-system.js [import:dynamic]`
- `tests/refused-damage-messages.test.mjs -> scripts/combat/damage-system.js [test-import]`
- `tests/refused-damage-messages.test.mjs -> scripts/combat/rolls/damage.js [import:dynamic]`
- `tests/refused-damage-messages.test.mjs -> scripts/combat/rolls/damage.js [test-import]`
- `tests/refused-damage-messages.test.mjs -> scripts/engine/combat/damage-engine.js [import:dynamic]`
- `tests/refused-damage-messages.test.mjs -> scripts/engine/combat/damage-engine.js [test-import]`
- `tests/refused-damage-messages.test.mjs -> scripts/engine/combat/damage-timing-rider-adapter.js [import:dynamic]`
- `tests/refused-damage-messages.test.mjs -> scripts/engine/combat/damage-timing-rider-adapter.js [test-import]`
- `tests/refused-damage-messages.test.mjs -> scripts/engine/poison/poison-engine.js [import:dynamic]`
- `tests/refused-damage-messages.test.mjs -> scripts/engine/poison/poison-engine.js [test-import]`
- `tests/refused-damage-messages.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/refused-damage-messages.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- … 48 more

## New Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/helpers/fc083-shield-harness.mjs`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/effects/armor-usage-resolver.js`

## Resolved Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-session.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-shared-q6.test.mjs`

