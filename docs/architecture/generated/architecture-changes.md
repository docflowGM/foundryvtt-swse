# Architecture changes since the previous published snapshot

Previous source tree `505bef3038b52414…` → `19ca9fef92e6bef7…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 1 |
| Files modified | 10 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 2 / 6 |
| Doctor findings new / resolved | 0 / 1 |

## Files removed

- `scripts/engine/encumbrance/movement-resolver.js`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/proposed-p5c-ratchet-amendment-24.md`
- `scripts/actors/derived/derived-calculator.js`
- `scripts/engine/effects/modifiers/ModifierEngine.js`
- `scripts/engine/encumbrance/EncumbranceEngine.js`
- `tests/spd-rd-001-movement-encumbrance.test.mjs`
- `tests/talent-f14-equipment-talents.test.mjs`

## Dependency edges added

- `scripts/engine/encumbrance/EncumbranceEngine.js -> scripts/items/armor-data-resolver.js [import:static]`
- `scripts/engine/encumbrance/EncumbranceEngine.js -> scripts/species/species-movement.js [import:static]`

## Dependency edges removed

- `scripts/actors/derived/derived-calculator.js -> scripts/engine/encumbrance/movement-resolver.js [import:static]`
- `scripts/engine/encumbrance/movement-resolver.js -> scripts/engine/encumbrance/EncumbranceEngine.js [import:static]`
- `scripts/engine/encumbrance/movement-resolver.js -> scripts/items/armor-data-resolver.js [import:static]`
- `scripts/engine/encumbrance/movement-resolver.js -> scripts/species/species-movement.js [import:static]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> scripts/engine/encumbrance/movement-resolver.js [import:dynamic]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> scripts/engine/encumbrance/movement-resolver.js [test-import]`

## Resolved Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/encumbrance/movement-resolver.js`

