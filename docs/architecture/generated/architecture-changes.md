# Architecture changes since the previous published snapshot

Previous source tree `074dc3f63a64f354…` → `df8ccbe31248fba8…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 11 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 6 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/dice-console-launchers.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/dice-console-contract.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/apps/custom-roll/custom-roll-dialog.js`
- `scripts/commands/command-definitions.js`
- `scripts/commands/command-parser.js`
- `scripts/infrastructure/hooks/custom-roll-sidebar-control.js`
- `scripts/scene-controls/swse-canvas-tools.js`
- `styles/apps/custom-roll-dialog.css`
- `styles/system/scene-controls.css`
- `tests/command-registration.test.mjs`

## Dependency edges added

- `scripts/scene-controls/swse-canvas-tools.js -> scripts/apps/custom-roll/custom-roll-dialog.js [import:static]`
- `styles/system/scene-controls.css -> assets/icons/swse-d20.svg [source-string-reference]`
- `tests/dice-console-launchers.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/dice-console-launchers.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/dice-console-launchers.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/dice-console-launchers.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

