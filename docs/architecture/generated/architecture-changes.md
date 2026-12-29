# Architecture changes since the previous published snapshot

Previous source tree `d2683821616f209c…` → `4bf0df57a7d55e92…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 5 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 3 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files modified

- `scripts/sheets/v2/character-sheet/concept-context.js`
- `scripts/ui/shell/ShellHost.js`
- `scripts/ui/shell/shell-redraw-rules.js`
- `templates/actors/character/v2-concept/partials/panels/feats-panel.hbs`
- `tests/shell-redraw-rules.test.mjs`

## Dependency edges added

- `templates/actors/character/v2-concept/partials/panels/feats-panel.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:resolve-feat-choice]`
- `tests/shell-redraw-rules.test.mjs -> templates/actors/character/v2-concept/partials/panels/feats-panel.hbs [source-string-reference]`
- `tests/shell-redraw-rules.test.mjs -> templates/actors/character/v2-concept/partials/panels/feats-panel.hbs [template-reference]`

