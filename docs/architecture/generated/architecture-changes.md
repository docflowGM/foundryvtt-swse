# Architecture changes since the previous published snapshot

Previous source tree `b2b4a6dce75ab768…` → `e82dc452ad342f33…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 6 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 10 / 1 |
| Doctor findings new / resolved | 1 / 0 |

## Files modified

- `docs/audits/functional-coverage/README.md`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/testing/live-ui-regression-matrix.md`
- `tools/functional-coverage/build.mjs`
- `tools/functional-coverage/findings.mjs`

## Dependency edges added

- `docs/audits/functional-coverage/functional-registry.json -> packs/combat-actions.db [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> packs/droids.db [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/npc/v2/partials/npc-header-dossier.hbs [source-string-reference]`
- `tools/functional-coverage/findings.mjs -> packs/combat-actions.db [source-string-reference]`
- `tools/functional-coverage/findings.mjs -> packs/droids.db [source-string-reference]`
- `tools/functional-coverage/findings.mjs -> templates/actors/npc/v2/partials/npc-header-dossier.hbs [source-string-reference]`
- `tools/functional-coverage/findings.mjs -> templates/actors/npc/v2/partials/npc-header-dossier.hbs [template-reference]`
- `tools/functional-coverage/findings.mjs -> templates/apps/gm-datapad/surfaces/store/transactions-tab.hbs [source-string-reference]`
- `tools/functional-coverage/findings.mjs -> templates/apps/theme-picker-dialog.hbs [source-string-reference]`
- `tools/functional-coverage/findings.mjs -> templates/apps/theme-picker-dialog.hbs [template-reference]`

## Dependency edges removed

- `docs/audits/functional-coverage/README.md -> docs/testing/live-ui-regression-matrix.md [source-string-reference]`

## New Doctor findings

- `IMPORT_OUTSIDE_GRAPH tools/functional-coverage/build.mjs ./audit-reports.mjs`

