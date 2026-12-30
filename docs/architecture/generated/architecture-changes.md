# Architecture changes since the previous published snapshot

Previous source tree `760441ebea76a356…` → `8ea7a629471f0f03…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 13 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 5 / 0 |
| Doctor findings new / resolved | 1 / 3 |

## Files added

- `tests/amend-43-attack-path-damage-type.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/engine/combat/CombatEngine.js`
- `tests/amend-28-39-shield-integration.test.mjs`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `scripts/engine/combat/CombatEngine.js -> scripts/engine/combat/damage-packet-builder.js [import:static]`
- `tests/amend-43-attack-path-damage-type.test.mjs -> tests/helpers/fc083-shield-harness.mjs [import:static]`
- `tests/amend-43-attack-path-damage-type.test.mjs -> tests/helpers/fc083-shield-harness.mjs [test-import]`
- `tests/amend-43-attack-path-damage-type.test.mjs -> tests/helpers/real-force-point-engine.mjs [import:static]`
- `tests/amend-43-attack-path-damage-type.test.mjs -> tests/helpers/real-force-point-engine.mjs [test-import]`

## New Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/amend-43-attack-path-damage-type.test.mjs`

## Resolved Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-multiclass-q6.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-multiclass.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-prestige-q1q3.test.mjs`

