# Architecture changes since the previous published snapshot

Previous source tree `1922ce959918d7d7…` → `2204cb9a9c5035c7…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 11 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 6 / 1 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `scripts/domain/followers/follower-state-compare.js`
- `tests/follower-reconciliation-render-storm.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/apps/follower-manager.js`
- `scripts/apps/minion-manager.js`
- `scripts/infrastructure/hooks/actor-hooks.js`
- `scripts/infrastructure/hooks/follower-hooks.js`
- `scripts/patches/follower-repeatable-entitlement-hotfix.js`
- `scripts/ui/shell/AlliesSurfaceService.js`
- `system.json`

## Dependency edges added

- `scripts/apps/follower-manager.js -> scripts/domain/followers/follower-state-compare.js [import:static]`
- `scripts/apps/minion-manager.js -> scripts/domain/followers/follower-state-compare.js [import:static]`
- `tests/follower-reconciliation-render-storm.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/follower-reconciliation-render-storm.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/follower-reconciliation-render-storm.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/follower-reconciliation-render-storm.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `scripts/ui/shell/AlliesSurfaceService.js -> scripts/infrastructure/hooks/follower-hooks.js [import:dynamic]`

