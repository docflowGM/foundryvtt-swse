# Architecture changes since the previous published snapshot

Previous source tree `7bc97810055d0437…` → `0a00fd7f485abd1a…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 22 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 32 / 0 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `tests/vehicle-authority-feedback-fc030.test.mjs`
- `tests/vehicle-authority-result-callers-fc030.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/vehicles.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/engine/combat/starship/enhanced-commander.js`
- `scripts/engine/combat/starship/enhanced-engineer.js`
- `scripts/engine/combat/starship/enhanced-pilot.js`
- `scripts/engine/combat/starship/enhanced-shields.js`
- `scripts/engine/combat/starship/subsystem-engine.js`
- `scripts/engine/combat/starship/vehicle-turn-controller.js`
- `scripts/sheets/v2/vehicle-actor-sheet.js`
- `scripts/sheets/v2/vehicle-sheet/vehicle-rule-controls.js`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`
- `tests/vehicle-optional-rules-isolation.test.mjs`
- `tests/vehicle-rule-controls-fc030.test.mjs`

## Dependency edges added

- `scripts/engine/combat/starship/enhanced-commander.js -> scripts/engine/combat/workflow/combat-workflow-result.js [import:static]`
- `scripts/engine/combat/starship/enhanced-engineer.js -> scripts/engine/combat/workflow/combat-workflow-result.js [import:static]`
- `scripts/engine/combat/starship/enhanced-pilot.js -> scripts/engine/combat/workflow/combat-workflow-result.js [import:static]`
- `scripts/engine/combat/starship/enhanced-shields.js -> scripts/engine/combat/workflow/combat-workflow-result.js [import:static]`
- `scripts/engine/combat/starship/subsystem-engine.js -> scripts/engine/combat/workflow/combat-workflow-result.js [import:static]`
- `scripts/engine/combat/starship/vehicle-turn-controller.js -> scripts/engine/combat/workflow/combat-workflow-result.js [import:static]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/chat/swse-chat.js [import:dynamic]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/chat/swse-chat.js [test-import]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/engine/combat/CombatEngine.js [import:dynamic]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/engine/combat/CombatEngine.js [test-import]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/engine/combat/starship/enhanced-commander.js [import:dynamic]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/engine/combat/starship/enhanced-commander.js [test-import]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/engine/combat/starship/enhanced-engineer.js [import:dynamic]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/engine/combat/starship/enhanced-engineer.js [test-import]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/engine/combat/starship/enhanced-pilot.js [import:dynamic]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/engine/combat/starship/enhanced-pilot.js [test-import]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/engine/combat/starship/enhanced-shields.js [import:dynamic]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/engine/combat/starship/enhanced-shields.js [test-import]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/engine/combat/starship/subsystem-engine.js [import:dynamic]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/engine/combat/starship/subsystem-engine.js [test-import]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/engine/combat/starship/vehicle-turn-controller.js [import:dynamic]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/engine/combat/starship/vehicle-turn-controller.js [test-import]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/engine/combat/vehicle/VehicleRules.js [import:dynamic]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/engine/combat/vehicle/VehicleRules.js [test-import]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/sheets/v2/vehicle-sheet/vehicle-rule-controls.js [import:dynamic]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> scripts/sheets/v2/vehicle-sheet/vehicle-rule-controls.js [test-import]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/vehicle-authority-feedback-fc030.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/sheets/v2/vehicle-sheet/vehicle-rule-controls.js`

