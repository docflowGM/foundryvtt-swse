# Architecture changes since the previous published snapshot

Previous source tree `19ca9fef92e6bef7…` → `2d2d1f537681b8e0…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 8 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 4 / 0 |
| Doctor findings new / resolved | 0 / 1 |

## Files modified

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/proposed-p5c-ratchet-amendment-24.md`
- `docs/audits/shakedown-backlog-2026-12-22.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/actors/v2/character-actor.js`
- `scripts/engine/encumbrance/EncumbranceEngine.js`
- `scripts/species/species-movement.js`
- `tests/spd-rd-001-movement-encumbrance.test.mjs`

## Dependency edges added

- `tests/spd-rd-001-movement-encumbrance.test.mjs -> scripts/actors/v2/character-actor.js [import:dynamic]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> scripts/actors/v2/character-actor.js [test-import]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> scripts/species/species-movement.js [import:dynamic]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> scripts/species/species-movement.js [test-import]`

## Resolved Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/species/species-movement.js`

