# Architecture changes since the previous published snapshot

Previous source tree `acc8d302b3a95296…` → `8c42f1b9e4d57dea…`

| Change | Count |
|---|---:|
| Files added | 7 |
| Files removed | 0 |
| Files modified | 0 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 28 / 0 |
| Doctor findings new / resolved | 3 / 5 |

## Files added

- `scripts/items/personal-shield-projection.js`
- `scripts/items/personal-shield-reconciliation.js`
- `tests/fc083-shield-activation-and-state.test.mjs`
- `tests/fc083-shield-encounter-and-settlement.test.mjs`
- `tests/fc083-shield-mitigation.test.mjs`
- `tests/fc083-shield-proficiency-droid-combinations.test.mjs`
- `tests/helpers/fc083-shield-harness.mjs`

## Dependency edges added

- `scripts/actors/derived/derived-calculator.js -> scripts/items/personal-shield-projection.js [import:static]`
- `scripts/engine/inventory/InventoryEngine.js -> scripts/items/personal-shield-projection.js [import:static]`
- `scripts/engine/talent/armor-talent-actions.js -> scripts/items/personal-shield-projection.js [import:static]`
- `scripts/items/personal-shield-projection.js -> scripts/items/armor-data-resolver.js [import:static]`
- `scripts/items/personal-shield-reconciliation.js -> scripts/governance/actor-engine/actor-engine.js [import:static]`
- `scripts/items/personal-shield-reconciliation.js -> scripts/items/personal-shield-projection.js [import:static]`
- `tests/fc083-shield-activation-and-state.test.mjs -> tests/helpers/fc083-shield-harness.mjs [import:static]`
- `tests/fc083-shield-activation-and-state.test.mjs -> tests/helpers/fc083-shield-harness.mjs [test-import]`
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

## New Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/helpers/fc083-shield-harness.mjs`
- `ORPHAN_CANDIDATE scripts/items/personal-shield-reconciliation.js`
- `UNUSED_EXPORT_CANDIDATE scripts/items/personal-shield-projection.js`

## Resolved Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-session.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-shared-q6.test.mjs`
- `IMPORT_OUTSIDE_GRAPH scripts/actors/derived/derived-calculator.js /systems/foundryvtt-swse/scripts/items/personal-shield-projection.js`
- `IMPORT_OUTSIDE_GRAPH scripts/engine/inventory/InventoryEngine.js /systems/foundryvtt-swse/scripts/items/personal-shield-projection.js`
- `IMPORT_OUTSIDE_GRAPH scripts/engine/talent/armor-talent-actions.js /systems/foundryvtt-swse/scripts/items/personal-shield-projection.js`

