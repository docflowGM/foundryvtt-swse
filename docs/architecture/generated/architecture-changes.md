# Architecture changes since the previous published snapshot

Previous source tree `841ab342ef4f2d2a…` → `54e1a58fa5e78869…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 7 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 6 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/shell-wp11-template-variables.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/sheets/v2/character-sheet/concept-context.js`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs`
- `templates/actors/npc/v2/partials/npc-header-dossier.hbs`
- `templates/actors/shared/v2-concept/partials/panels/abilities-panel.hbs`

## Dependency edges added

- `tests/shell-wp11-template-variables.test.mjs -> templates/actors/character/v2-concept/partials/frame/header-block.hbs [source-string-reference]`
- `tests/shell-wp11-template-variables.test.mjs -> templates/actors/character/v2-concept/partials/frame/header-block.hbs [template-reference]`
- `tests/shell-wp11-template-variables.test.mjs -> templates/actors/npc/v2/partials/npc-header-dossier.hbs [source-string-reference]`
- `tests/shell-wp11-template-variables.test.mjs -> templates/actors/npc/v2/partials/npc-header-dossier.hbs [template-reference]`
- `tests/shell-wp11-template-variables.test.mjs -> templates/actors/shared/v2-concept/partials/panels/abilities-panel.hbs [source-string-reference]`
- `tests/shell-wp11-template-variables.test.mjs -> templates/actors/shared/v2-concept/partials/panels/abilities-panel.hbs [template-reference]`

