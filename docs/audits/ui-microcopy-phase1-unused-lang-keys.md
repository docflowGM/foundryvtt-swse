# UI Microcopy Cleanup — Phase 1: localization keys left in place

Phase 1 removed the visible UI elements only. Per owner direction, no localization keys were deleted. These keys are now unreferenced by any template or script, and are candidates for a later dead-code cleanup (every locale file carries them).

| Decision | Key | en.json line (at time of change) | Formerly rendered by |
|---|---|---|---|
| #86 | `SWSE.Progression.Shell.TrainingMatrixSubtitle` | 1041 | `progression-shell.hbs` phase banner subtitle |
| #117 | `SWSE.ShellUI.ACTIVEDATAPADNODEREADYFORDEPLOYMENT` | 7251 | `surface-home.hbs` page kicker |
| #118 | `SWSE.ShellUI.DATAPADHOMEAPPDRAWERTIER4ACCESS` | 7396 | `surface-home.hbs` page subtitle |
| #119 | `SWSE.ShellUI.SEC2TIER4` | 7767 | `surface-home.hbs` HUD tag |
| #200 | `SWSE.PlayerUI.CombatRoll.ExecutionNote` | 3929 | nothing (already unreferenced before Phase 1) |

Also orphaned by #45–47: `templates/actors/character/v2-concept/partials/panels/abilities-summary-panel.hbs` still iterates `conceptLayout.abilitiesTab.summaryCards`, which no longer exists. It is not included by any live template (preload entry only), so it renders nothing; left in place to avoid touching preload contracts.
