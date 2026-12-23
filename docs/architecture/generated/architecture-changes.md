# Architecture changes since the previous published snapshot

Previous source tree `df8ccbe31248fba8…` → `64182363d4bb6485…`

| Change | Count |
|---|---:|
| Files added | 4 |
| Files removed | 0 |
| Files modified | 5 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 6 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/testing/live-ui-regression-matrix.md`
- `tests/mentor-notes-render-does-not-write.test.mjs`
- `tools/architecture-census/render-write-audit.mjs`
- `tools/architecture-census/render-write-reviewed.mjs`

## Files modified

- `.github/workflows/rolling-system-validation.yml`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/command-dice-foundry-acceptance.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/apps/mentor-notes/mentor-notes-app.js`

## Dependency edges added

- `docs/testing/live-ui-regression-matrix.md -> docs/INSTALL_AND_UPDATE.md [source-string-reference]`
- `docs/testing/live-ui-regression-matrix.md -> docs/audits/command-dice-foundry-acceptance.md [source-string-reference]`
- `tests/mentor-notes-render-does-not-write.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/mentor-notes-render-does-not-write.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/mentor-notes-render-does-not-write.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/mentor-notes-render-does-not-write.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

