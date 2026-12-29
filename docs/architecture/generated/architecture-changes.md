# Architecture changes since the previous published snapshot

Previous source tree `64dc2f74e289462e…` → `b0a53eafd2c05bc5…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 14 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 7 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/proposed-p5c-ratchet-amendment-26.md`
- `tests/fc001-damage-receipt.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/ui/chat/chat-interaction-bridge.js`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`
- `tests/phase4-damage-application-receipt.test.mjs`

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/proposed-p5c-ratchet-amendment-26.md [source-string-reference]`
- `tests/fc001-damage-receipt.test.mjs -> scripts/combat/damage-system.js [import:dynamic]`
- `tests/fc001-damage-receipt.test.mjs -> scripts/combat/damage-system.js [test-import]`
- `tests/fc001-damage-receipt.test.mjs -> scripts/ui/chat/chat-interaction-bridge.js [import:dynamic]`
- `tests/fc001-damage-receipt.test.mjs -> scripts/ui/chat/chat-interaction-bridge.js [test-import]`
- `tests/fc001-damage-receipt.test.mjs -> tests/helpers/foundry-shim/preload.mjs [import:dynamic]`
- `tests/fc001-damage-receipt.test.mjs -> tests/helpers/foundry-shim/preload.mjs [test-import]`

