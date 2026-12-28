# Architecture changes since the previous published snapshot

Previous source tree `65ced70f6a55c0ae…` → `94dfa30015de59a8…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 21 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 3 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/wp08-appv2-declarations.test.mjs`
- `tools/check-appv2-declarations.mjs`

## Files modified

- `.github/workflows/rolling-system-validation.yml`
- `scripts/apps/adopt-or-add-dialog.js`
- `scripts/apps/combat-action-browser.js`
- `scripts/apps/damage-app.js`
- `scripts/apps/gm-grant-dialog.js`
- `scripts/apps/house-rules-app.js`
- `scripts/apps/mentor-notes/mentor-notes-app.js`
- `scripts/apps/modifier-inspector-app.js`
- `scripts/apps/npc-import-customization-wizard.js`
- `scripts/apps/npc-template-importer.js`
- `scripts/apps/progression-framework/dialogs/recovery-session-dialog.js`
- `scripts/houserules/houserule-menus.js`
- `scripts/houserules/houserules-config.js`
- `scripts/mentor/mentor-chat-dialog.js`
- `scripts/mentor/mentor-reflective-dialog.js`
- `scripts/settings/house-rules.js`
- `templates/apps/adopt-or-add-dialog.hbs`
- `templates/apps/class-tree-access-form.html`
- `templates/apps/npc-import-customization-wizard.hbs`
- `templates/apps/npc-template-importer.hbs`
- `templates/apps/theme-picker-dialog.hbs`

## Dependency edges added

- `scripts/apps/damage-app.js -> templates/apps/damage-app.hbs [template-reference]`
- `scripts/apps/modifier-inspector-app.js -> templates/apps/modifier-inspector.hbs [template-reference]`
- `tools/check-appv2-declarations.mjs -> templates/apps/progression-framework/utility-bar.hbs [source-string-reference]`

