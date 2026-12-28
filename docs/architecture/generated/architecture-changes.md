# Architecture changes since the previous published snapshot

Previous source tree `65c13eafb69bebc4…` → `2a79cbb34dd2a26e…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 0 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 4 / 0 |
| Doctor findings new / resolved | 0 / 2 |

## Files added

- `scripts/ui/shell/shell-redraw-rules.js`
- `tests/shell-redraw-rules.test.mjs`

## Dependency edges added

- `scripts/apps/gm-datapad.js -> scripts/ui/shell/shell-redraw-rules.js [import:static]`
- `scripts/ui/shell/ShellHost.js -> scripts/ui/shell/shell-redraw-rules.js [import:static]`
- `tests/shell-redraw-rules.test.mjs -> scripts/ui/shell/shell-redraw-rules.js [import:dynamic]`
- `tests/shell-redraw-rules.test.mjs -> scripts/ui/shell/shell-redraw-rules.js [test-import]`

## Resolved Doctor findings

- `IMPORT_OUTSIDE_GRAPH scripts/apps/gm-datapad.js /systems/foundryvtt-swse/scripts/ui/shell/shell-redraw-rules.js`
- `IMPORT_OUTSIDE_GRAPH scripts/ui/shell/ShellHost.js /systems/foundryvtt-swse/scripts/ui/shell/shell-redraw-rules.js`

