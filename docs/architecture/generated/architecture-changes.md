# Architecture changes since the previous published snapshot

Previous source tree `551b9cc29fa5fb8a…` → `2a5b4cddcb6f8171…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 1 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 32 / 1 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/unarmed-strike-dialog-provenance.test.mjs`

## Files modified

- `scripts/sheets/v2/actor-sheet-base.js`

## Dependency edges added

- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/chat/swse-chat.js [import:dynamic]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/chat/swse-chat.js [test-import]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/combat/rolls/attacks.js [import:dynamic]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/combat/rolls/attacks.js [test-import]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/engine/combat/action/action-economy-consumption.js [import:dynamic]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/engine/combat/action/action-economy-consumption.js [test-import]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/engine/combat/combat-option-resolver.js [import:dynamic]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/engine/combat/combat-option-resolver.js [test-import]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/engine/combat/fire-state-store.js [import:dynamic]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/engine/combat/fire-state-store.js [test-import]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/engine/combat/unarmed-attack-helper.js [import:dynamic]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/engine/combat/unarmed-attack-helper.js [test-import]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/engine/equipment/combat-readiness.js [import:dynamic]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/engine/equipment/combat-readiness.js [test-import]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/engine/equipment/equipment-transaction-journal.js [import:dynamic]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/engine/equipment/equipment-transaction-journal.js [test-import]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/engine/equipment/intent-fingerprint.js [import:dynamic]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/engine/equipment/intent-fingerprint.js [test-import]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/engine/inventory/ammo-system.js [import:dynamic]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/engine/inventory/ammo-system.js [test-import]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/engine/roll-engine.js [import:dynamic]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/engine/roll-engine.js [test-import]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/patches/attack-dialog-combat-corrections-hotfix.js [import:dynamic]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> scripts/patches/attack-dialog-combat-corrections-hotfix.js [test-import]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> tests/helpers/ready-weapon-fixture.mjs [import:dynamic]`
- `tests/unarmed-strike-dialog-provenance.test.mjs -> tests/helpers/ready-weapon-fixture.mjs [test-import]`

## Dependency edges removed

- `scripts/sheets/v2/actor-sheet-base.js -> scripts/combat/rolls/attack-readiness-gate.js [import:static]`

