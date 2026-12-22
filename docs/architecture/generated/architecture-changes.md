# Architecture changes since the previous published snapshot

Previous source tree `16f1e0702debbc61…` → `54338b94786df35c…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 16 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 22 / 2 |
| Doctor findings new / resolved | 2 / 0 |

## Files added

- `docs/audits/proposed-p5c-ratchet-amendment-24.md`
- `scripts/engine/encumbrance/movement-resolver.js`
- `tests/spd-rd-001-movement-encumbrance.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/proposed-mechanical-amendment-speed-penalties.md`
- `docs/audits/shakedown-backlog-2026-12-22.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `docs/audits/unified-misc-display-coverage-2026-12-21.md`
- `scripts/actors/derived/derived-calculator.js`
- `scripts/engine/effects/modifiers/ModifierEngine.js`
- `scripts/engine/encumbrance/EncumbranceEngine.js`
- `scripts/sheets/v2/context/PanelContextBuilder.js`
- `scripts/sheets/v2/context/misc-column.js`
- `scripts/utils/math-utils.js`
- `tests/equipment-weight-convergence.test.mjs`
- `tests/talent-f14-armor-talents.test.mjs`
- `tests/talent-f14-equipment-talents.test.mjs`
- `tests/unified-misc-column.test.mjs`

## Dependency edges added

- `docs/audits/proposed-mechanical-amendment-speed-penalties.md -> docs/audits/proposed-p5c-ratchet-amendment-24.md [source-string-reference]`
- `docs/audits/shakedown-backlog-2026-12-22.md -> docs/audits/proposed-p5c-ratchet-amendment-24.md [source-string-reference]`
- `scripts/actors/derived/derived-calculator.js -> scripts/engine/encumbrance/movement-resolver.js [import:static]`
- `scripts/engine/encumbrance/EncumbranceEngine.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/encumbrance/movement-resolver.js -> scripts/engine/encumbrance/EncumbranceEngine.js [import:static]`
- `scripts/engine/encumbrance/movement-resolver.js -> scripts/items/armor-data-resolver.js [import:static]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> scripts/actors/derived/derived-calculator.js [import:dynamic]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> scripts/actors/derived/derived-calculator.js [test-import]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> scripts/engine/effects/modifiers/ModifierEngine.js [import:dynamic]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> scripts/engine/effects/modifiers/ModifierEngine.js [test-import]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> scripts/engine/encumbrance/EncumbranceEngine.js [import:dynamic]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> scripts/engine/encumbrance/EncumbranceEngine.js [test-import]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> scripts/engine/encumbrance/movement-resolver.js [import:dynamic]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> scripts/engine/encumbrance/movement-resolver.js [test-import]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> scripts/sheets/v2/context/misc-column.js [import:dynamic]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> scripts/sheets/v2/context/misc-column.js [test-import]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> scripts/utils/math-utils.js [import:dynamic]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> scripts/utils/math-utils.js [test-import]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/spd-rd-001-movement-encumbrance.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `docs/audits/shakedown-backlog-2026-12-22.md -> docs/audits/proposed-mechanical-amendment-speed-penalties.md [source-string-reference]`
- `scripts/sheets/v2/context/misc-column.js -> docs/audits/shakedown-backlog-2026-12-22.md [source-string-reference]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/encumbrance/EncumbranceEngine.js`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/encumbrance/movement-resolver.js`

