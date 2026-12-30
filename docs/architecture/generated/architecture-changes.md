# Architecture changes since the previous published snapshot

Previous source tree `2010587f98a02d84…` → `87d0be7f7204abe7…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 16 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 16 / 0 |
| Doctor findings new / resolved | 1 / 3 |

## Files added

- `scripts/utils/weapon-damage-type-declared.js`
- `tests/amend-43-attack-path-damage-type.test.mjs`
- `tests/untyped-weapon-attack-card-notice.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/engine/combat/CombatEngine.js`
- `scripts/ui/chat/chat-surface-enhancer.js`
- `tests/amend-28-39-shield-integration.test.mjs`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `scripts/engine/combat/CombatEngine.js -> scripts/engine/combat/damage-packet-builder.js [import:static]`
- `scripts/ui/chat/chat-surface-enhancer.js -> scripts/utils/weapon-damage-type-declared.js [import:static]`
- `tests/amend-43-attack-path-damage-type.test.mjs -> tests/helpers/fc083-shield-harness.mjs [import:static]`
- `tests/amend-43-attack-path-damage-type.test.mjs -> tests/helpers/fc083-shield-harness.mjs [test-import]`
- `tests/amend-43-attack-path-damage-type.test.mjs -> tests/helpers/real-force-point-engine.mjs [import:static]`
- `tests/amend-43-attack-path-damage-type.test.mjs -> tests/helpers/real-force-point-engine.mjs [test-import]`
- `tests/untyped-weapon-attack-card-notice.test.mjs -> scripts/engine/combat/damage-packet-builder.js [import:dynamic]`
- `tests/untyped-weapon-attack-card-notice.test.mjs -> scripts/engine/combat/damage-packet-builder.js [test-import]`
- `tests/untyped-weapon-attack-card-notice.test.mjs -> scripts/ui/chat/chat-surface-enhancer.js [import:dynamic]`
- `tests/untyped-weapon-attack-card-notice.test.mjs -> scripts/ui/chat/chat-surface-enhancer.js [test-import]`
- `tests/untyped-weapon-attack-card-notice.test.mjs -> scripts/utils/weapon-damage-type-declared.js [import:dynamic]`
- `tests/untyped-weapon-attack-card-notice.test.mjs -> scripts/utils/weapon-damage-type-declared.js [test-import]`
- `tests/untyped-weapon-attack-card-notice.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/untyped-weapon-attack-card-notice.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/untyped-weapon-attack-card-notice.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/untyped-weapon-attack-card-notice.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## New Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/amend-43-attack-path-damage-type.test.mjs`

## Resolved Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-multiclass-q6.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-multiclass.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-prestige-q1q3.test.mjs`

