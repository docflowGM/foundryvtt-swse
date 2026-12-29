# Architecture changes since the previous published snapshot

Previous source tree `f496721d427e90b3…` → `83d2160521dff142…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 4 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 1 / 1 |
| Doctor findings new / resolved | 0 / 0 |

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/ui/shell/ShellRouter.js`
- `scripts/ui/shell/store-launcher.js`

## Dependency edges added

- `scripts/ui/shell/ShellRouter.js -> scripts/ui/shell/gm/GMStoreBrowseApp.js [import:dynamic]`

## Dependency edges removed

- `scripts/ui/shell/store-launcher.js -> scripts/ui/shell/gm/GMStoreBrowseApp.js [import:dynamic]`

