# Architecture changes since the previous published snapshot

Previous source tree `39846647a59e631e…` → `12f439eeadb03df5…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 19 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 20 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/equipment-fc002-owner-weapon-draw.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/equipment.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/engine/equipment/equipment-state-coordinator.js`
- `scripts/engine/inventory/InventoryEngine.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/sheets/v2/character-sheet/equipment-workspace-context.js`
- `scripts/sheets/v2/character-sheet/equipment-workspace-ui.js`
- `tests/equipment-e4c1-wp4-writer-convergence.test.mjs`
- `tests/equipment-workspace.test.mjs`
- `tests/weapon-readiness-production-path.test.mjs`

## Dependency edges added

- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> scripts/engine/combat/action/action-economy-consumption.js [import:dynamic]`
- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> scripts/engine/combat/action/action-economy-consumption.js [test-import]`
- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> scripts/engine/equipment/combat-readiness.js [import:dynamic]`
- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> scripts/engine/equipment/combat-readiness.js [test-import]`
- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> scripts/engine/equipment/equipment-state-coordinator.js [import:dynamic]`
- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> scripts/engine/equipment/equipment-state-coordinator.js [test-import]`
- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> scripts/engine/inventory/InventoryEngine.js [import:dynamic]`
- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> scripts/engine/inventory/InventoryEngine.js [test-import]`
- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> scripts/items/weapon-runtime/index.js [import:dynamic]`
- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> scripts/items/weapon-runtime/index.js [test-import]`
- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> tests/helpers/equipment-coordinator-harness.mjs [import:dynamic]`
- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> tests/helpers/equipment-coordinator-harness.mjs [test-import]`
- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> tests/helpers/weapon-runtime-fixture.mjs [import:dynamic]`
- `tests/equipment-fc002-owner-weapon-draw.test.mjs -> tests/helpers/weapon-runtime-fixture.mjs [test-import]`

