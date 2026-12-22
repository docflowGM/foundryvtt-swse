# Architecture changes since the previous published snapshot

Previous source tree `676cd7acca721850…` → `4938f77b9d527683…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 8 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 19 / 2 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/pr-1254-live-acceptance-checklist.md`
- `docs/audits/store-compendium-identity-investigation-2026-12-22.md`
- `tests/suggestion-pending-context.test.mjs`

## Files modified

- `docs/audits/shakedown-backlog-2026-12-22.md`
- `scripts/apps/progression-framework/steps/feat-step.js`
- `scripts/engine/store/credit-grant-settlement.js`
- `scripts/engine/suggestion/BuildIntent.js`
- `scripts/engine/suggestion/CandidatePoolBuilder.js`
- `scripts/engine/suggestion/SnapshotBuilder.js`
- `scripts/engine/suggestion/SuggestionEngineCoordinator.js`
- `tests/progression-credit-settlement.test.mjs`

## Dependency edges added

- `docs/audits/pr-1254-live-acceptance-checklist.md -> docs/audits/store-compendium-identity-investigation-2026-12-22.md [source-string-reference]`
- `docs/audits/shakedown-backlog-2026-12-22.md -> docs/audits/pr-1254-live-acceptance-checklist.md [source-string-reference]`
- `docs/audits/shakedown-backlog-2026-12-22.md -> docs/audits/store-compendium-identity-investigation-2026-12-22.md [source-string-reference]`
- `tests/suggestion-pending-context.test.mjs -> scripts/engine/abilities/AbilityEngine.js [import:dynamic]`
- `tests/suggestion-pending-context.test.mjs -> scripts/engine/abilities/AbilityEngine.js [test-import]`
- `tests/suggestion-pending-context.test.mjs -> scripts/engine/progression/talents/tree-authority.js [import:dynamic]`
- `tests/suggestion-pending-context.test.mjs -> scripts/engine/progression/talents/tree-authority.js [test-import]`
- `tests/suggestion-pending-context.test.mjs -> scripts/engine/suggestion/BuildIntent.js [import:dynamic]`
- `tests/suggestion-pending-context.test.mjs -> scripts/engine/suggestion/BuildIntent.js [test-import]`
- `tests/suggestion-pending-context.test.mjs -> scripts/engine/suggestion/CandidatePoolBuilder.js [import:dynamic]`
- `tests/suggestion-pending-context.test.mjs -> scripts/engine/suggestion/CandidatePoolBuilder.js [test-import]`
- `tests/suggestion-pending-context.test.mjs -> scripts/engine/suggestion/SnapshotBuilder.js [import:dynamic]`
- `tests/suggestion-pending-context.test.mjs -> scripts/engine/suggestion/SnapshotBuilder.js [test-import]`
- `tests/suggestion-pending-context.test.mjs -> scripts/engine/suggestion/SuggestionEngineCoordinator.js [import:dynamic]`
- `tests/suggestion-pending-context.test.mjs -> scripts/engine/suggestion/SuggestionEngineCoordinator.js [test-import]`
- `tests/suggestion-pending-context.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/suggestion-pending-context.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/suggestion-pending-context.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/suggestion-pending-context.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `docs/audits/shakedown-backlog-2026-12-22.md -> docs/audits/proposed-p5c-ratchet-amendment-24.md [source-string-reference]`
- `docs/audits/shakedown-backlog-2026-12-22.md -> docs/audits/store-catalog-fault-isolation-2026-12-21.md [source-string-reference]`

