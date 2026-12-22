# Architecture changes since the previous published snapshot

Previous source tree `134854455d239d35…` → `3430cf8e4e43ccb6…`

| Change | Count |
|---|---:|
| Files added | 4 |
| Files removed | 0 |
| Files modified | 3 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 30 / 0 |
| Doctor findings new / resolved | 1 / 3 |

## Files added

- `data/audits/modification-v2-shakedown-status.json`
- `docs/testing/modification-v2-shakedown.md`
- `scripts/engine/customization/modification-v2-runtime/modification-shakedown-mode.js`
- `tests/modification-v2-shakedown.test.mjs`

## Files modified

- `data/audits/phase-5c-authority-classification.json`
- `data/audits/weapon-v2-3gate-field-consumers.json`
- `docs/audits/phase-5c-authority-classification.md`

## Dependency edges added

- `data/audits/phase-5c-authority-classification.json -> data/audits/modification-v2-shakedown-status.json [source-string-reference]`
- `docs/testing/modification-v2-shakedown.md -> data/audits/modification-v2-shakedown-status.json [source-string-reference]`
- `scripts/apps/customization/item-customization-workbench.js -> scripts/engine/customization/modification-v2-runtime/modification-shakedown-mode.js [import:static]`
- `scripts/engine/customization/modification-v2-runtime/modification-effects.js -> scripts/engine/customization/modification-v2-runtime/modification-shakedown-mode.js [import:static]`
- `scripts/engine/customization/modification-v2-runtime/modification-install-service.js -> scripts/engine/customization/modification-v2-runtime/modification-shakedown-mode.js [import:static]`
- `tests/modification-v2-shakedown.test.mjs -> data/audits/modification-v2-shakedown-status.json [source-string-reference]`
- `tests/modification-v2-shakedown.test.mjs -> scripts/apps/customization/item-customization-workbench.js [import:dynamic]`
- `tests/modification-v2-shakedown.test.mjs -> scripts/apps/customization/item-customization-workbench.js [test-import]`
- `tests/modification-v2-shakedown.test.mjs -> scripts/apps/customization/modification-v2-prompts.js [import:dynamic]`
- `tests/modification-v2-shakedown.test.mjs -> scripts/apps/customization/modification-v2-prompts.js [test-import]`
- `tests/modification-v2-shakedown.test.mjs -> scripts/engine/combat/resolvers/damage-reduction-resolver.js [import:dynamic]`
- `tests/modification-v2-shakedown.test.mjs -> scripts/engine/combat/resolvers/damage-reduction-resolver.js [test-import]`
- `tests/modification-v2-shakedown.test.mjs -> scripts/engine/customization/modification-v2-runtime/modification-data-store.js [import:dynamic]`
- `tests/modification-v2-shakedown.test.mjs -> scripts/engine/customization/modification-v2-runtime/modification-data-store.js [test-import]`
- `tests/modification-v2-shakedown.test.mjs -> scripts/engine/customization/modification-v2-runtime/modification-effects.js [import:dynamic]`
- `tests/modification-v2-shakedown.test.mjs -> scripts/engine/customization/modification-v2-runtime/modification-effects.js [test-import]`
- `tests/modification-v2-shakedown.test.mjs -> scripts/engine/customization/modification-v2-runtime/modification-install-service.js [import:dynamic]`
- `tests/modification-v2-shakedown.test.mjs -> scripts/engine/customization/modification-v2-runtime/modification-install-service.js [test-import]`
- `tests/modification-v2-shakedown.test.mjs -> scripts/engine/progression/utils/snapshot-manager.js [import:dynamic]`
- `tests/modification-v2-shakedown.test.mjs -> scripts/engine/progression/utils/snapshot-manager.js [test-import]`
- `tests/modification-v2-shakedown.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/modification-v2-shakedown.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/modification-v2-shakedown.test.mjs -> scripts/items/weapon-runtime/index.js [import:dynamic]`
- `tests/modification-v2-shakedown.test.mjs -> scripts/items/weapon-runtime/index.js [test-import]`
- `tests/modification-v2-shakedown.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/modification-v2-shakedown.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/modification-v2-shakedown.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/modification-v2-shakedown.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/modification-v2-shakedown.test.mjs -> tests/helpers/weapon-runtime-fixture.mjs [import:dynamic]`
- `tests/modification-v2-shakedown.test.mjs -> tests/helpers/weapon-runtime-fixture.mjs [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/customization/modification-v2-runtime/modification-shakedown-mode.js`

## Resolved Doctor findings

- `IMPORT_OUTSIDE_GRAPH scripts/apps/customization/item-customization-workbench.js /systems/foundryvtt-swse/scripts/engine/customization/modification-v2-runtime/modification-shakedown-mode.js`
- `IMPORT_OUTSIDE_GRAPH scripts/engine/customization/modification-v2-runtime/modification-effects.js /systems/foundryvtt-swse/scripts/engine/customization/modification-v2-runtime/modification-shakedown-mode.js`
- `IMPORT_OUTSIDE_GRAPH scripts/engine/customization/modification-v2-runtime/modification-install-service.js /systems/foundryvtt-swse/scripts/engine/customization/modification-v2-runtime/modification-shakedown-mode.js`

