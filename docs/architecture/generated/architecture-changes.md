# Architecture changes since the previous published snapshot

Previous source tree `fefa460e88955d20…` → `8877bfb6ee34de16…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 11 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 11 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/proposed-p5c-ratchet-amendment-31.md`
- `tests/droid-size-amend-b-chat-bridge.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/post-1294/droid-size-followup-fc028-fc144.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/ui/chat/chat-interaction-bridge.js`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/proposed-p5c-ratchet-amendment-31.md [source-string-reference]`
- `scripts/ui/chat/chat-interaction-bridge.js -> scripts/domain/droids/droid-size-presentation.js [import:static]`
- `scripts/ui/chat/chat-interaction-bridge.js -> scripts/domain/droids/droid-size-rules.js [import:static]`
- `tests/droid-size-amend-b-chat-bridge.test.mjs -> scripts/combat/rolls/enhanced-rolls.js [import:dynamic]`
- `tests/droid-size-amend-b-chat-bridge.test.mjs -> scripts/combat/rolls/enhanced-rolls.js [test-import]`
- `tests/droid-size-amend-b-chat-bridge.test.mjs -> scripts/domain/droids/droid-size-presentation.js [import:dynamic]`
- `tests/droid-size-amend-b-chat-bridge.test.mjs -> scripts/domain/droids/droid-size-presentation.js [test-import]`
- `tests/droid-size-amend-b-chat-bridge.test.mjs -> scripts/ui/chat/chat-interaction-bridge.js [import:dynamic]`
- `tests/droid-size-amend-b-chat-bridge.test.mjs -> scripts/ui/chat/chat-interaction-bridge.js [test-import]`
- `tests/droid-size-amend-b-chat-bridge.test.mjs -> tests/helpers/foundry-shim/preload.mjs [import:dynamic]`
- `tests/droid-size-amend-b-chat-bridge.test.mjs -> tests/helpers/foundry-shim/preload.mjs [test-import]`

