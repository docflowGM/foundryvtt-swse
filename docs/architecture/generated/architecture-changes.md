# Architecture changes since the previous published snapshot

Previous source tree `94789f148c8dcab2…` → `f8ee1d111a405b3f…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 7 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 1 / 1 |
| Doctor findings new / resolved | 1 / 1 |

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/ui/shell/ShellHost.js`
- `tests/shipyard-legacy-retirement-d3.test.mjs`

## Dependency edges added

- `scripts/ui/shell/ShellHost.js -> scripts/applications/vehicle/vehicle-customization-router.js [import:dynamic]`

## Dependency edges removed

- `scripts/ui/shell/ShellHost.js -> scripts/ui/shell/canonical-shipyard-route.js [import:dynamic]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/applications/vehicle/vehicle-customization-router.js`

## Resolved Doctor findings

- `ORPHAN_CANDIDATE scripts/applications/vehicle/vehicle-customization-router.js`

