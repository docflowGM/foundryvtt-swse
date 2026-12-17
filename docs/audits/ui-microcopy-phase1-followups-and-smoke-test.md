# UI Microcopy Cleanup — Phase 1 follow-ups and Foundry smoke test

Companion to `ui-microcopy-phase1-unused-lang-keys.md`. Nothing here is implemented; these items need separate owner review.

## Technical debt (not part of PR #1231)
- `templates/actors/character/v2-concept/partials/panels/abilities-summary-panel.hbs` still iterates `conceptLayout.abilitiesTab.summaryCards`, which Phase 1 removed. It is not included by any live template (preload entry in `scripts/load-templates.js` only), so it renders nothing. Reconcile (delete the partial and its preload entry together) in a dead-code cleanup, not a template refactor.

## Proposed-removal register additions (separate review; not yet approved)
| ID | Source | Copy | Notes |
|---|---|---|---|
| P1-NEW-A | `templates/actors/character/v2-concept/partials/frame/hud-bar.hbs:3` | `FIELD ACTIVE` (the `{{else}}` of the status tag) | Default decorative HUD status. **`PROMOTION READY` (the `xpLevelReady` branch) is meaningful and must stay.** Removal requires making the tag conditional, so confirm treatment before editing. |
| P1-NEW-B | `.../panels/action-economy-indicator.hbs:5` | `Live turn-state telemetry from the combat action engine.` | developer language |
| P1-NEW-C | `.../panels/resources-panel.hbs:5` | `Engine-owned combat telemetry and heroic resource pools.` | developer language |
| P1-NEW-D | `.../panels/combat-features-panel.hbs:7` | `Phase 10 Preview` | build-phase label |
| P1-NEW-E | `templates/apps/vehicle-import-wizard.hbs:107` | `This uses the Vehicle Import Engine and ActorEngine update pathway.` | developer language |
| P1-NEW-F | `templates/apps/unified-customization-workbench.hbs:7` | tag `engine-authority` | developer label |
| P1-NEW-G | `templates/apps/gm-datapad/surfaces/locations.hbs:694` | `Answer the steps. No blank dropdowns, no hidden popup windows.` | mixed instruction; review |
Also reviewed and left for Phase 2/3: NPC sheet note `NPC sheet fields save directly; statblock authority…` (npc-concept-content.hbs:238), Datapad `Monitoring session telemetry` empty state, progression intro boot tags.

## Foundry v13 manual smoke test (Phase 1) — NOT YET RUN
Open each sheet with the browser console visible; expect no Handlebars/partial errors.
1. **Character sheet:** HUD shows battery + `HP n%` and the status tag; no `LINK`/`CHAR-REC`/centre title; title strip still shows `Character Dossier`; no `Verified` over portrait. Sidebar headings (Attributes, Defenses, Quick Stats) have no subtitles. Tabs: Summary (no Mission Profile eyebrow/hints), **Abilities** (no card row; ability cards roll via d20 button and sidebar buttons), Skills, Talents (`Talent Trees` heading intact, no hint), Biography (Dark Side Score chip/track clickable, no subtitle; editing note still present).
2. **Droid:** same sheet path; Abilities tab shows five attributes, no hint; check whether `Verified` still appears (droid header partial was not edited).
3. **NPC:** Abilities card has no subhead; fields editable.
4. **Vehicle:** open sheet, confirm abilities panel renders without its hint and nothing is broken.
5. **Progression (chargen/level-up):** phase banner shows `Training Matrix` only; species/background search shows `Search Results` header + count, no hint.
6. **Holopad Home:** battery 78% and signal bars present; `Welcome back` header with no kicker/subtitle; **Asset Bay** shows subtitle but not the property line; Allies contacts note still present.
7. **GM Datapad:** sidebar, Workspace, Bulletin, Factions, Jobs (all tabs), Locations (New Location card), Settings, Store (heading strip intact), Transactions, Trade board — no layout gaps or console errors.
8. **GM Store Dashboard** and **Force Alchemy workbench:** subtitle gone, footer status (`Ready to apply`/`Selection incomplete`) still aligned.
Record results and screenshots (before/after) on the PR.
