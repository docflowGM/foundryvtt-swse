# Architecture changes since the previous published snapshot

Previous source tree `f137a8cf71644ed9…` → `8c765b1457a473ec…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 3 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 1 / 0 |
| Doctor findings new / resolved | 1 / 1 |

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/macros/item-macro.js`

## Dependency edges added

- `scripts/macros/item-macro.js -> scripts/macros/use-item-from-hotbar.js [import:static]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/macros/item-macro.js`

## Resolved Doctor findings

- `ORPHAN_CANDIDATE scripts/macros/use-item-from-hotbar.js`

