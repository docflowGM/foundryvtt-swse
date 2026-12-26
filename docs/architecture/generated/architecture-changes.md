# Architecture changes since the previous published snapshot

Previous source tree `b1b92905656ab9ef…` → `69729888dc4e2132…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 4 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 8 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/wp05-levelup-entry-and-rollout.test.mjs`

## Files modified

- `scripts/apps/progression-framework/chargen-shell.js`
- `scripts/apps/progression-framework/levelup-shell.js`
- `scripts/apps/progression-framework/rollout/rollout-controller.js`
- `scripts/engine/progression/rollout-settings.js`

## Dependency edges added

- `tests/wp05-levelup-entry-and-rollout.test.mjs -> scripts/apps/progression-framework/levelup-shell.js [import:dynamic]`
- `tests/wp05-levelup-entry-and-rollout.test.mjs -> scripts/apps/progression-framework/levelup-shell.js [test-import]`
- `tests/wp05-levelup-entry-and-rollout.test.mjs -> scripts/apps/progression-framework/shell/progression-shell.js [import:dynamic]`
- `tests/wp05-levelup-entry-and-rollout.test.mjs -> scripts/apps/progression-framework/shell/progression-shell.js [test-import]`
- `tests/wp05-levelup-entry-and-rollout.test.mjs -> scripts/engine/progression/rollout-settings.js [import:dynamic]`
- `tests/wp05-levelup-entry-and-rollout.test.mjs -> scripts/engine/progression/rollout-settings.js [test-import]`
- `tests/wp05-levelup-entry-and-rollout.test.mjs -> tests/helpers/session-harness.mjs [import:static]`
- `tests/wp05-levelup-entry-and-rollout.test.mjs -> tests/helpers/session-harness.mjs [test-import]`

