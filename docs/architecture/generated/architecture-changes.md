# Architecture changes since the previous published snapshot

Previous source tree `5fdea3136b744325…` → `c3af074dc945c6e7…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 8 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 6 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/combat/systems/enhanced-combat-system.js`
- `scripts/engine/combat/CombatEngine.js`
- `scripts/engine/combat/damage-engine.js`
- `tests/refused-damage-settles-nothing.test.mjs`

## Dependency edges added

- `tests/refused-damage-settles-nothing.test.mjs -> scripts/chat/swse-chat.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/chat/swse-chat.js [test-import]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/combat/rolls/enhanced-rolls.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/combat/rolls/enhanced-rolls.js [test-import]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/combat/systems/enhanced-combat-system.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/combat/systems/enhanced-combat-system.js [test-import]`

