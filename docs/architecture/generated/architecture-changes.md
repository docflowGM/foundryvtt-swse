# Architecture changes since the previous published snapshot

Previous source tree `f022937a0d0279d0…` → `3417ad3d46b22f5f…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 18 |
| Possible moves (identical content) | 1 |
| Directories added / removed | 0 / 1 |
| Dependency edges added / removed | 5 / 6 |
| Doctor findings new / resolved | 1 / 1 |

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/consolidated-report.md`
- `docs/audits/functional-coverage/entry-point-inventory.md`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/gm.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/sheets/v2/actor-sheet-base.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `tests/fc143-character-reset-repair.test.mjs`
- `tests/shell-wp13-reset-containment.test.mjs`
- `tools/functional-coverage/catalog.mjs`

## Possible moves (candidates, not proof of intent)

- `scripts/engine/progression/reset/character-reset-service.js` → `scripts/sheets/v2/character-sheet/character-reset-service.js` (identical content id)

## Directories removed

- `scripts/engine/progression/reset/`

## Dependency edges added

- `scripts/sheets/v2/actor-sheet-base.js -> scripts/sheets/v2/character-sheet/character-reset-service.js [import:static]`
- `scripts/sheets/v2/character-like-sheet.js -> scripts/sheets/v2/character-sheet/character-reset-service.js [import:static]`
- `scripts/sheets/v2/character-sheet/character-reset-service.js -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/fc143-character-reset-repair.test.mjs -> scripts/sheets/v2/character-sheet/character-reset-service.js [import:static]`
- `tests/fc143-character-reset-repair.test.mjs -> scripts/sheets/v2/character-sheet/character-reset-service.js [test-import]`

## Dependency edges removed

- `scripts/engine/progression/reset/character-reset-service.js -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `scripts/sheets/v2/actor-sheet-base.js -> scripts/apps/dialogs/swse-dialog-v2.js [import:static]`
- `scripts/sheets/v2/actor-sheet-base.js -> scripts/engine/progression/reset/character-reset-service.js [import:static]`
- `scripts/sheets/v2/character-like-sheet.js -> scripts/engine/progression/reset/character-reset-service.js [import:static]`
- `tests/fc143-character-reset-repair.test.mjs -> scripts/engine/progression/reset/character-reset-service.js [import:static]`
- `tests/fc143-character-reset-repair.test.mjs -> scripts/engine/progression/reset/character-reset-service.js [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/sheets/v2/character-sheet/character-reset-service.js`

## Resolved Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/progression/reset/character-reset-service.js`

