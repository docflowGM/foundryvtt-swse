# Architecture changes since the previous published snapshot

Previous source tree `64dc2f74e289462e…` → `72085d3416f73988…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 17 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 0 / 7 |
| Doctor findings new / resolved | 5 / 0 |

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `index.js`
- `scripts/infrastructure/hooks/actor-sidebar-controls.js`
- `scripts/infrastructure/hooks/store-sheet-hooks.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/sheets/v2/npc/follower-sheet-parity.js`

## Dependency edges removed

- `index.js -> scripts/apps/store/store-main.js [import:static]`
- `scripts/infrastructure/hooks/actor-sidebar-controls.js -> scripts/apps/store/store-main.js [import:static]`
- `scripts/infrastructure/hooks/actor-sidebar-controls.js -> scripts/ui/shell/ShellRouter.js [import:static]`
- `scripts/infrastructure/hooks/store-sheet-hooks.js -> scripts/apps/store/store-main.js [import:static]`
- `scripts/infrastructure/hooks/store-sheet-hooks.js -> scripts/ui/shell/ShellRouter.js [import:static]`
- `scripts/sheets/v2/character-like-sheet.js -> scripts/apps/store/store-main.js [import:static]`
- `scripts/sheets/v2/npc/follower-sheet-parity.js -> scripts/apps/store/store-main.js [import:static]`

## New Doctor findings

- `IMPORT_OUTSIDE_GRAPH index.js ./scripts/ui/shell/store-launcher.js`
- `IMPORT_OUTSIDE_GRAPH scripts/infrastructure/hooks/actor-sidebar-controls.js /systems/foundryvtt-swse/scripts/ui/shell/store-launcher.js`
- `IMPORT_OUTSIDE_GRAPH scripts/infrastructure/hooks/store-sheet-hooks.js /systems/foundryvtt-swse/scripts/ui/shell/store-launcher.js`
- `IMPORT_OUTSIDE_GRAPH scripts/sheets/v2/npc/follower-sheet-parity.js /systems/foundryvtt-swse/scripts/ui/shell/store-launcher.js`
- `UNUSED_EXPORT_CANDIDATE scripts/apps/store/store-main.js`

