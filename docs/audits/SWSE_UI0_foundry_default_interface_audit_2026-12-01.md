# SWSE V2 UI-0: Foundry Default Interface Census

> Repository: `docflowGM/foundryvtt-swse` | Branch: `main` | Commit: `25052d6c576504ba014575c14cb973bb789054cb` | Audit date: 2026-12-01
> Read-only source investigation. No repository edits. No live Foundry runtime available.

## Objective and limits

Replace SWSE player/GM-facing default Foundry UI with consistent custom visual surfaces while retaining canonical V2 mechanics, Foundry document services, security, and ALL canvas behavior. UI-0 is a static source census and an acceptance specification, not a claim of runtime proof or a code-change phase.

## Method and baseline

- Verified main head through connected GitHub repository/branch APIs; repository tree has 8,662 tracked paths, 2,237 JS files, 515 HBS templates, and 231 CSS files.
- Queried GitHub code index for V1 `new Dialog`, `Dialog.confirm`, `Dialog.prompt`, direct Foundry `DialogV2`, `FilePicker`, `ui.notifications`, `game.settings.register`, `data-edit="img"`, and SWSEDialogV2; inspected matching implementation files with full source readbacks.
- GitHub index file totals: 9 JS files containing `new Dialog(`; approximately 160 JS files containing `ui.notifications` (157-165 across GitHub code-index queries); 58 JS files containing `SWSEDialogV2`; 10 JS files containing `FilePicker`; 30 JS files containing `game.settings.register`; 9 HBS files containing `data-edit="img"`.
- Exact code occurrence ledger covers confirmed source locations, not a count of unique live windows. Static symbol searches cannot establish runtime reachability or identify every dynamically created third-party/core window. Test/legacy/docs results were filtered or explicitly marked.

## Confirmed callsite census

| Class | Audited rows | Interpretation |
|---|---:|---|
| `V1_DIALOG` | 12 | Foundry V1 `new Dialog` constructors |
| `DIALOG_CONFIRM` | 19 | Global Dialog confirmation callsites (includes hybrid fallback) |
| `DIALOG_PROMPT` | 4 | Global Dialog prompts |
| `NATIVE_DIALOG_V2` | 22 | Foundry DialogV2 API calls and subclass declarations |
| `FILE_PICKER` | 3 | Direct/indirect native FilePicker opening |
| `CROSS_CUTTING` | 11 | Core-owned surfaces and shared wrapper issues |

### High-confidence interpretation

- Direct V1 Dialog usage remains in actual combat/feat/poison/customization/asset-grant code, although the Repair Panel appears orphaned and lightsaber hook registration has no identified caller. Do not migrate those dormant paths before verifying reachability.
- Global `Dialog.confirm` is used by Allies, NPC, Droid, Vehicle Import, workbench, skill challenge, and combat handlers. Some are destructive or spend funds/resources.
- Native V13 `DialogV2` persists in Store resale, Shipyard, vehicle ammo and certifications, approval operations, Force execution, NPC importer classes, governance dialogs and init-hook weapon prompts. Native V2 is not the same thing as a fully custom SWSE interface.
- FilePicker is explicitly opened for NPC portrait, GM bulletin images, and actor portrait; 9 template files additionally advertise `data-edit="img"`, requiring pathway verification to avoid double-opening or silent native reentry.
- Existing custom UI is significant: SWSEDialogV2 (58 indexed JS files), BaseSWSEAppV2, dedicated custom rolls, force dialogs, recovery session, entity create browser, GM datapad inline modal, themed secondary CSS. Reuse these patterns, not a blanket rewrite.


### Portrait image attributes that may invoke native selection

Nine Handlebars templates contain `data-edit="img"`, making them part of the native-picker cutover verification set (not necessarily nine independently reachable screens):

- `templates/v2/npc/panels/portrait-panel.hbs`
- `templates/sheets/partials/sheet-header.hbs`
- `templates/actors/character/v2/partials/portrait-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/portrait-panel.hbs`
- `templates/actors/npc/v2/partials/npc-header-dossier.hbs`
- `templates/partials/actor/persistent-header.hbs`
- `templates/actors/droid/v2/partials/frame/header-block.hbs`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs`
- `templates/actors/vehicle/v2/partials/vehicle-sheet-content.hbs`

## Critical correctness defects in shared confirmation architecture

1. `scripts/apps/dialogs/swse-dialog-v2.js:108-137`: `confirm()` defaults `defaultYes=true`; `wait()` resolves null when closed; final `Boolean(defaultYes)` can return approval on dismiss. A close, escape, and rejection must always be non-approval for safety-critical actions.
2. `scripts/apps/dialogs/swse-dialog-v2.js:203-223`: callback rejection is caught, but the method can still resolve the original action key and close, giving the appearance of success. Error/cancel must fail closed and preserve visible error information.
3. `scripts/apps/dialogs/swse-dialog-v2.js:193-200`: static `_buttonsToArray()` uses `this.data?.default`, but `data` is per instance; default-button presentation appears wrong.
4. `scripts/engine/combat/grapple-legality-engine.js:197-201`: when a requested global confirmation provider is unavailable, it returns `true`. This is an unsafe fail-open confirmation behavior; correct before any UI migration.

## Core-owned non-canvas UI coverage

| Surface | Source evidence | Current classification | Proposed treatment |
|---|---|---|---|
| Actor Directory | `directory-hooks.js`, `actor-sidebar-controls.js` inject buttons into native directory | MIXED | Optional custom SWSE browser + supported directory hooks; preserve document backend. |
| Compendium directory | `compendium-directory-click-repair.js` targets native compendium rows | NATIVE CORE | Custom Galactic Library presentation, do not replace pack backend. |
| Chat log chrome | `chat-surface-enhancer.js` explicitly avoids changing full chat log | MIXED | SWSE themed chat chrome, maintain core chat transport; test modules. |
| Game Settings | `game.settings.register` across 30 JS files; Holopad settings exists | MIXED | Custom system settings surface; keep settings registry and allow Foundry core config for admin interoperability. |
| File browsing | `FilePicker` + portrait `data-edit` | NATIVE CORE | SWSE image browser built on Foundry browse/upload APIs, with safe permissions and fallbacks. |
| Notifications | `ui.notifications` indexed in approximately 160 JS files | NATIVE CORE PRESENTATION | Theme notification container, optionally add a centralized SWSE notification adapter; preserve core accessibility/fallback. |
| Journals, scenes, playlists, roll tables, combat tracker, core configuration sheets | No complete SWSE replacement established by this targeted census | UNVERIFIED COVERAGE | Full live inventory before committing to custom replacements. |
| Canvas/token/scene controls | Explicitly outside UI program | EXCLUDED | Do not patch or restyle canvas DOM, token HUD, drag/drop, rulers, targeting, or scene rendering. |

## Migration strategy / authority guardrails

1. **UI-1, safety first:** fix SWSEDialogV2 null/close/escape/callback exceptions; tests for Cancel, Yes, No, typed prompts, nested dialogs, duplicate submit, async errors, keyboard/focus and player/GM permissions.
2. **UI-2, shared components:** confirmation, selection, numeric form, target/action choice, long form, GM approval, alerts; use actor-sheet/secondary surface theme tokens; support in-Holopad overlay and window mode without duplicate state machines.
3. **UI-3, gameplay cutover:** combat, Force, feats/species, progression, NPC, droid, vehicle, store; migrate the ledgers high-priority rows first; no mechanical reimplementation.
4. **UI-4, media + feedback:** custom media browser wrapping Foundry file service, SWSE notification surface/adapter; verify uploading, ownership and permission failures.
5. **UI-5, Foundry-owned non-canvas chrome:** directories, compendiums, chat, journal/rolltable/settings as justified by live QA. Prefer supported hooks and custom application shells over monkey-patching core UI internals.
6. **UI-6, runtime acceptance:** player and GM role matrix with both permission grants and denials, 1366x768 and narrow layouts, dark/light/theme variants, keyboard and screen reader paths, close/Escape defaults, async failures and no canvas regressions.

## Do-not-do list

- Do not globally monkey-patch `Dialog`, `DialogV2`, `FilePicker`, `ui.notifications`, or document stores to fake a migration; that can break modules and Foundry behavior.
- Do not replace V2 engine mutations, store pricing, approvals, crew/ship certification, or character progression with state held in UI components.
- Do not turn intentional manual-GM adjudication into automatic approval merely to streamline custom dialogs.
- Do not delete `RepairPanel` or the lightsaber prompt on grep alone; runtime/dependency verification comes first.
- Do not count custom HBS content inside a native DialogV2 as a complete custom window without testing its header, focus, stacking and resize behavior.

## Detailed confirmed callsites

| Priority | Kind | Source | Lines | What the user sees | Reachability | Disposition |
|---|---|---|---:|---|---|---|
| P2 | V1_DIALOG | [`scripts/ui/mobile-mode-prompt.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/mobile-mode-prompt.js#L38) | 38 | Touch-friendly mode onboarding | `BOOT_WIRED` | `MIGRATE` |
| P2 | V1_DIALOG | [`scripts/ui/repair/repair-panel.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/repair/repair-panel.js#L223) | 223 | Individual repair confirmation | `LIKELY_DORMANT` | `MIGRATE` |
| P2 | V1_DIALOG | [`scripts/ui/repair/repair-panel.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/repair/repair-panel.js#L250) | 250 | Bulk repair confirmation | `LIKELY_DORMANT` | `MIGRATE` |
| P2 | V1_DIALOG | [`scripts/ui/repair/repair-panel.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/repair/repair-panel.js#L283) | 283 | Repair suggestion | `LIKELY_DORMANT` | `MIGRATE` |
| P0 | V1_DIALOG | [`scripts/engine/feats/feat-action-listeners.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/feats/feat-action-listeners.js#L249) | 249 | Stay Up feat damage and condition choice | `BOOT_WIRED` | `MIGRATE` |
| P2 | V1_DIALOG | [`scripts/applications/lightsaber/lightsaber-router.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/applications/lightsaber/lightsaber-router.js#L64) | 64 | Eligible lightsaber-construction offer | `REGISTRATION_NOT_FOUND` | `MIGRATE` |
| P1 | V1_DIALOG | [`scripts/ui/shell/ShellHost.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/ShellHost.js#L802) | 802 | Grant asset to actor | `SHELL_LINKED` | `MIGRATE` |
| P1 | V1_DIALOG | [`scripts/engine/poison/poison-engine.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/poison/poison-engine.js#L76) | 76 | Malkite poison weapon choice | `RUNTIME_IMPORTED` | `MIGRATE` |
| P1 | V1_DIALOG | [`scripts/engine/poison/poison-engine.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/poison/poison-engine.js#L760) | 760 | Poison delivery/target selection | `RUNTIME_IMPORTED` | `MIGRATE` |
| P0 | V1_DIALOG | [`scripts/combat/multi-attack.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/combat/multi-attack.js#L1097) | 1097 | Full Attack options | `RUNTIME_IMPORTED` | `MIGRATE` |
| P0 | V1_DIALOG | [`scripts/combat/systems/grappling-system.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/combat/systems/grappling-system.js#L709) | 709 | Escape Grapple choice | `RUNTIME_IMPORTED` | `MIGRATE` |
| P1 | V1_DIALOG | [`scripts/engine/customization/tech-specialist-modification-service.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/customization/tech-specialist-modification-service.js#L492) | 492 | Tech Specialist modification | `WORKBENCH_LINKED` | `MIGRATE` |
| P1 | DIALOG_CONFIRM | [`scripts/ui/shell/AlliesSurfaceController.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/AlliesSurfaceController.js#L268) | 268 | Remove follower slot | `SHELL_LINKED` | `MIGRATE` |
| P1 | DIALOG_CONFIRM | [`scripts/ui/shell/AlliesSurfaceController.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/AlliesSurfaceController.js#L323) | 323 | Fire hired ally | `SHELL_LINKED` | `MIGRATE` |
| P1 | DIALOG_CONFIRM | [`scripts/ui/shell/AlliesSurfaceController.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/AlliesSurfaceController.js#L461) | 461 | Remove faction record | `SHELL_LINKED` | `MIGRATE` |
| P1 | DIALOG_CONFIRM | [`scripts/ui/shell/AlliesSurfaceController.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/AlliesSurfaceController.js#L517) | 517 | Remove base record | `SHELL_LINKED` | `MIGRATE` |
| P1 | DIALOG_CONFIRM | [`scripts/ui/shell/AlliesSurfaceController.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/AlliesSurfaceController.js#L567) | 567 | Remove organization | `SHELL_LINKED` | `MIGRATE` |
| P1 | DIALOG_CONFIRM | [`scripts/ui/shell/AlliesSurfaceController.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/AlliesSurfaceController.js#L804) | 804 | Unassign ally | `SHELL_LINKED` | `MIGRATE` |
| P0 | DIALOG_CONFIRM | [`scripts/sheets/v2/npc-actor-sheet.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/npc-actor-sheet.js#L320) | 320 | Revert NPC progression snapshot | `SHEET_LINKED` | `MIGRATE` |
| P0 | DIALOG_CONFIRM | [`scripts/sheets/v2/npc-actor-sheet.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/npc-actor-sheet.js#L389) | 389 | GM approve NPC overrides | `SHEET_LINKED` | `MIGRATE` |
| P0 | DIALOG_CONFIRM | [`scripts/apps/vehicle-import-wizard.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/vehicle-import-wizard.js#L281) | 281 | Replace existing vehicle data | `WIZARD_LINKED` | `MIGRATE` |
| P0 | DIALOG_CONFIRM | [`scripts/components/combat-action-bar.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/components/combat-action-bar.js#L344) | 344 | Edge of Exhaustion choice | `ACTION_BAR_LINKED` | `MIGRATE` |
| P1 | DIALOG_CONFIRM | [`scripts/engine/combat/features/combat-feature-ux-handlers.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/combat/features/combat-feature-ux-handlers.js#L79) | 79 | Combat feature detail confirmation | `RUNTIME_UI_LINKED` | `MIGRATE` |
| P0 | DIALOG_CONFIRM | [`scripts/sheets/v2/droid-actor-sheet.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/droid-actor-sheet.js#L257) | 257 | Confirm irreversible droid self-destruct | `SHEET_LINKED` | `MIGRATE` |
| P1 | DIALOG_CONFIRM | [`scripts/engine/combat/grapple-state-engine.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/combat/grapple-state-engine.js#L502) | 502 | Grappled action needs table confirmation | `RUNTIME_IMPORTED` | `MIGRATE` |
| P0 | DIALOG_CONFIRM | [`scripts/engine/combat/grapple-legality-engine.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/combat/grapple-legality-engine.js#L197) | 197 | Grapple legality confirmation | `RUNTIME_IMPORTED` | `MIGRATE` |
| P1 | DIALOG_CONFIRM | [`scripts/engine/combat/class-target-observation.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/combat/class-target-observation.js#L276) | 276 | Observe targeted opponent | `MIXED_PORT_FALLBACK` | `MIGRATE` |
| P1 | DIALOG_CONFIRM | [`scripts/engine/species/species-activated-ability-engine.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/species/species-activated-ability-engine.js#L536) | 536 | Species ability yes/no choice | `RUNTIME_IMPORTED` | `MIGRATE` |
| P0 | DIALOG_CONFIRM | [`scripts/apps/customization/item-customization-workbench.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/customization/item-customization-workbench.js#L3642) | 3642 | Apply paid customization | `WORKBENCH_LINKED` | `MIGRATE` |
| P0 | DIALOG_CONFIRM | [`scripts/ui/shell/gm/controllers/GMSkillChallengeSurfaceController.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/gm/controllers/GMSkillChallengeSurfaceController.js#L291) | 291 | Delete skill challenge | `GM_SURFACE_LINKED` | `MIGRATE` |
| P0 | DIALOG_CONFIRM | [`scripts/engine/customization/tech-specialist-modification-service.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/customization/tech-specialist-modification-service.js#L639) | 639 | Change signature device | `WORKBENCH_LINKED` | `MIGRATE` |
| P1 | DIALOG_PROMPT | [`scripts/rolls/skills.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/rolls/skills.js#L178) | 178 | Equipment bonus context | `RUNTIME_IMPORTED` | `MIGRATE` |
| P1 | DIALOG_PROMPT | [`scripts/engine/feats/team-feat-runtime-patches.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/feats/team-feat-runtime-patches.js#L124) | 124 | Team feat allied counts | `RUNTIME_IMPORTED` | `MIGRATE` |
| P1 | DIALOG_PROMPT | [`scripts/engine/species/species-activated-ability-engine.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/species/species-activated-ability-engine.js#L513) | 513 | Species ability numeric slider | `RUNTIME_IMPORTED` | `MIGRATE` |
| P1 | DIALOG_PROMPT | [`scripts/engine/species/species-activated-ability-engine.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/species/species-activated-ability-engine.js#L525) | 525 | Species ability option selector | `RUNTIME_IMPORTED` | `MIGRATE` |
| P0 | NATIVE_DIALOG_V2 | [`scripts/apps/store/resale-ui.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/store/resale-ui.js#L10) | 10 | Resale and appraisal confirmation | `STORE_LINKED` | `MIGRATE` |
| P1 | NATIVE_DIALOG_V2 | [`scripts/apps/store/resale-ui.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/store/resale-ui.js#L13) | 13 | Resale quantity | `STORE_LINKED` | `MIGRATE` |
| P1 | NATIVE_DIALOG_V2 | [`scripts/sheets/v2/vehicle-sheet/vehicle-stock-ammo-config-dialog.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/vehicle-sheet/vehicle-stock-ammo-config-dialog.js#L6) | 6 | Launcher payload config | `VEHICLE_SHEET_LINKED` | `MIGRATE` |
| P1 | NATIVE_DIALOG_V2 | [`scripts/sheets/v2/vehicle-sheet/vehicle-stock-ammo-config-dialog.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/vehicle-sheet/vehicle-stock-ammo-config-dialog.js#L25) | 25 | Gravity well 4x4 area | `VEHICLE_SHEET_LINKED` | `MIGRATE` |
| P1 | NATIVE_DIALOG_V2 | [`scripts/sheets/v2/vehicle-sheet/vehicle-stock-ammo-config-dialog.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/vehicle-sheet/vehicle-stock-ammo-config-dialog.js#L36) | 36 | Battery count certification | `VEHICLE_SHEET_LINKED` | `MIGRATE` |
| P1 | NATIVE_DIALOG_V2 | [`scripts/ui/shell/construction-designer-ui.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/construction-designer-ui.js#L47) | 47 | Custom starship design form | `SHIPYARD_LINKED` | `MIGRATE` |
| P0 | NATIVE_DIALOG_V2 | [`scripts/ui/shell/construction-designer-ui.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/construction-designer-ui.js#L89) | 89 | GM design review | `SHIPYARD_LINKED` | `MIGRATE` |
| P1 | NATIVE_DIALOG_V2 | [`scripts/ui/shell/construction-designer-ui.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/construction-designer-ui.js#L119) | 119 | Ship construction projects | `SHIPYARD_LINKED` | `MIGRATE` |
| P1 | NATIVE_DIALOG_V2 | [`scripts/ui/shell/construction-designer-ui.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/construction-designer-ui.js#L130) | 130 | Ship project name/value input | `SHIPYARD_LINKED` | `MIGRATE` |
| P1 | NATIVE_DIALOG_V2 | [`scripts/sheets/v2/vehicle-sheet/vehicle-shipyard-actions.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/vehicle-sheet/vehicle-shipyard-actions.js#L147) | 147 | Vehicle shipyard text/number values | `VEHICLE_SHEET_LINKED` | `MIGRATE` |
| P1 | NATIVE_DIALOG_V2 | [`scripts/sheets/v2/vehicle-sheet/vehicle-shipyard-actions.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/vehicle-sheet/vehicle-shipyard-actions.js#L159) | 159 | GM weapon mount certification | `VEHICLE_SHEET_LINKED` | `MIGRATE` |
| P2 | NATIVE_DIALOG_V2 | [`scripts/engine/vehicles/vehicle-errata-migration-service.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/vehicles/vehicle-errata-migration-service.js#L159) | 159 | Vehicle errata migration selection | `GM_MAINTENANCE` | `MIGRATE` |
| P1 | NATIVE_DIALOG_V2 | [`scripts/governance/ui/rebuild-orchestrator.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/governance/ui/rebuild-orchestrator.js#L60) | 60 | V2 issues/fix modal subclass | `GOVERNANCE_UI` | `REVIEW_SKIN` |
| P0 | NATIVE_DIALOG_V2 | [`scripts/governance/ui/rebuild-orchestrator.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/governance/ui/rebuild-orchestrator.js#L215) | 215 | Remove item from rebuild | `GOVERNANCE_UI` | `MIGRATE` |
| P1 | NATIVE_DIALOG_V2 | [`scripts/governance/ui/slot-resolution-flow.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/governance/ui/slot-resolution-flow.js#L159) | 159 | Slot overflow resolution modal subclass | `GOVERNANCE_UI` | `REVIEW_SKIN` |
| P1 | NATIVE_DIALOG_V2 | [`scripts/governance/enforcement/levelup-preflight-gate.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/governance/enforcement/levelup-preflight-gate.js#L67) | 67 | Cannot level up details | `PROGRESSION_GATE` | `MIGRATE` |
| P1 | NATIVE_DIALOG_V2 | [`scripts/apps/npc-template-importer.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/npc-template-importer.js#L17) | 17 | NPC template importer DialogV2 subclass | `NPC_UI_LINKED` | `REVIEW_SKIN` |
| P1 | NATIVE_DIALOG_V2 | [`scripts/apps/npc-import-customization-wizard.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/npc-import-customization-wizard.js#L14) | 14 | NPC importer customization DialogV2 subclass | `NPC_UI_LINKED` | `REVIEW_SKIN` |
| P0 | NATIVE_DIALOG_V2 | [`scripts/ui/shell/gm/GMApprovalOperationsService.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/gm/GMApprovalOperationsService.js#L303) | 303 | Authorize custom droid price | `GM_SURFACE_LINKED` | `MIGRATE` |
| P0 | NATIVE_DIALOG_V2 | [`scripts/ui/shell/gm/GMApprovalOperationsService.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/gm/GMApprovalOperationsService.js#L844) | 844 | Approve custom droid build | `GM_SURFACE_LINKED` | `MIGRATE` |
| P0 | NATIVE_DIALOG_V2 | [`scripts/engine/force/force-executor.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/force/force-executor.js#L1159) | 1159 | Valor Defense/Force Point choice | `RUNTIME_IMPORTED` | `MIGRATE` |
| P1 | NATIVE_DIALOG_V2 | [`scripts/infrastructure/hooks/init-hooks.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/infrastructure/hooks/init-hooks.js#L104) | 104 | Weapon special rules question provider | `BOOT_WIRED` | `MIGRATE` |
| P1 | FILE_PICKER | [`scripts/apps/npc-import-customization-wizard.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/npc-import-customization-wizard.js#L124) | 124 | NPC portrait file picker | `NPC_UI_LINKED` | `MIGRATE` |
| P1 | FILE_PICKER | [`scripts/ui/shell/gm/controllers/GMBulletinSurfaceController.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/gm/controllers/GMBulletinSurfaceController.js#L436) | 436 | Bulletin image file picker | `GM_SURFACE_LINKED` | `MIGRATE` |
| P1 | FILE_PICKER | [`scripts/sheets/v2/shared/PortraitUploadController.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/shared/PortraitUploadController.js#L148) | 148 | Actor portrait file picker on click | `SHEET_LINKED` | `MIGRATE` |
| P2 | CROSS_CUTTING | [`scripts/infrastructure/hooks/directory-hooks.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/infrastructure/hooks/directory-hooks.js#L15) | 15 | Native ActorDirectory with injected SWSE buttons | `SOURCE_VERIFIED` | `REVIEW_CORE_SURFACE` |
| P2 | CROSS_CUTTING | [`scripts/infrastructure/hooks/actor-sidebar-controls.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/infrastructure/hooks/actor-sidebar-controls.js#L446) | 446 | Foundry actor sidebar with SWSE launcher | `SOURCE_VERIFIED` | `REVIEW_CORE_SURFACE` |
| P2 | CROSS_CUTTING | [`scripts/core/compendium-directory-click-repair.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/core/compendium-directory-click-repair.js#L580) | 580 | Foundry compendium directory click repair | `SOURCE_VERIFIED` | `REVIEW_CORE_SURFACE` |
| P2 | CROSS_CUTTING | [`scripts/ui/chat/chat-surface-enhancer.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/chat/chat-surface-enhancer.js#L4) | 4 | Enhances SWSE chat cards, not Foundry chat chrome | `SOURCE_VERIFIED` | `REVIEW_CORE_SURFACE` |
| P2 | CROSS_CUTTING | [`scripts/core/settings.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/core/settings.js#L20) | 20 | Registered game settings render in core UI | `SOURCE_VERIFIED` | `REVIEW_CORE_SURFACE` |
| P2 | CROSS_CUTTING | [`scripts/settings/house-rules.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/settings/house-rules.js#L78) | 78 | Registered class-tree config menu | `SOURCE_VERIFIED` | `REVIEW_CORE_SURFACE` |
| P2 | CROSS_CUTTING | [`scripts/ui/shell/SettingsSurfaceService.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/SettingsSurfaceService.js#L1) | 1 | Holopad settings does not demonstrate full core settings replacement | `SOURCE_VERIFIED` | `REVIEW_CORE_SURFACE` |
| P2 | CROSS_CUTTING | [`scripts/ui/shell/gm/utils/gm-datapad-modal.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/gm/utils/gm-datapad-modal.js#L42) | 42 | Existing custom in-shell GM confirmation overlay | `SOURCE_VERIFIED` | `KEEP_AND_UNIFY_TOKENS` |
| P0 | CROSS_CUTTING | [`scripts/apps/dialogs/swse-dialog-v2.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/dialogs/swse-dialog-v2.js#L108) | 108 | SWSE confirm defaults to approval on window close | `SOURCE_VERIFIED` | `FIX_WRAPPER` |
| P1 | CROSS_CUTTING | [`scripts/apps/dialogs/swse-dialog-v2.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/dialogs/swse-dialog-v2.js#L193) | 193 | Default action marker appears to read static this.data | `SOURCE_VERIFIED` | `FIX_WRAPPER` |
| P0 | CROSS_CUTTING | [`scripts/apps/dialogs/swse-dialog-v2.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/dialogs/swse-dialog-v2.js#L203) | 203 | Callback failure caught; action still resolves | `SOURCE_VERIFIED` | `FIX_WRAPPER` |

## Outstanding runtime checks

- Launch real player and GM accounts in Foundry V13; record screenshots and app classes for every pathway. Static source findings are not visual confirmation.
- Determine whether orphan-like RepairPanel and lightsaber construction prompt are reachable, and whether a comparable custom successor already replaces them.
- Enumerate core non-canvas windows using a live UI walkthrough and Foundry hooks, including document creation/edit, folders, permissions, import/export, and module conflicts.
- Confirm which core notifications can be themed without intercepting global notification calls.
- Test SWSEDialogV2 on close/Escape and on callbacks throwing or rejecting before migrating any destructive action.

## Completion gate for UI-0

Static inventory, categorization, high-priority hazards, recommended component mapping and handoff are complete within connected GitHub indexed sources. End-to-end *live* reachability, third-party module windows and core UI discovery remain **UNVERIFIED**, explicitly deferred to the Foundry V13 test environment; this document does not claim total visual certification.

---

# Rolling Addendum 01 (2026-12-01): Existing SWSE UI Components and Reuse-First Convergence

> **Status:** Source-reviewed addendum; no implementation changes and no live Foundry V13 visual certification.  
> **Authority:** Same `main` commit as the UI-0 baseline: `25052d6c576504ba014575c14cb973bb789054cb`.  
> **Question:** What dialog, modal, prompt, picker, feedback, and neighboring interface infrastructure already exists, and which of those implementations should be reused before designing anything new?

## A1. Executive decision

**Do not build a new SWSE modal framework from zero.** The codebase already has three relevant hosting contexts, a generic dialog class, multiple fully custom purpose-built dialogs, canonical theme resolution, and several reusable selection, upload, and alert patterns. The rational path is **harden the existing contract, standardize its behavior and design tokens, then migrate native callsites according to interaction type.** Do not replace a mature, task-specific app with a poorer generic popup merely to obtain uniformity.

There should be **one dialog interaction contract** (cancel/failure/confirmation, choices, validation, focus, permissions, and result semantics), but it may use **several host presentations**: a standalone V13 SWSE ApplicationV2 window, a player actor-shell overlay, or a GM Datapad in-screen overlay. The view and mechanics must remain separate. The canvas remains excluded.

### Evidence / reuse legend

- `REUSE_AFTER_FIX`: implementation exists and is a strong reusable foundation, but confirmed safety/correctness defects must be fixed first.
- `REUSE_DIRECTED`: retain a working, specialized solution and reuse its presentation/interaction pattern where appropriate; verify runtime before generalized extraction.
- `REUSE_TOKENS`: design or UI-host infrastructure is reusable; it is not itself a complete prompt/result API.
- `PRESERVE_SPECIALIST`: existing purpose-built workflow is more suitable than a generic dialog; do not collapse it into a one-size-fits-all modal.
- `MIXED`: customized body with native Foundry window/API or native service; inspect the actual rendered chrome before calling it custom.
- `GAP`: no production-ready generic equivalent was demonstrated in source inspection.
- `VERIFY`: source evidence exists but registration, styling, reachability, or live functionality needs validation.

## A2. Shared foundations already in the repository

| Existing asset | Exact source | Existing behavior | Reuse decision | Required qualification |
|---|---|---|---|---|
| `SWSEApplicationV2` | `scripts/apps/base/swse-application-v2.js:7-55,160-225` | Handlebars/ApplicationV2 foundation, lifecycle support, tracked DOM listeners, standard `.swse` window class | `REUSE_DIRECTED` | Host/base class, not a dialog result contract. |
| `BaseSWSEAppV2` | `scripts/apps/base/base-swse-appv2.js:32-44,83-176` | Lifecycle contract tracking, safe render/event patterns, cleanup | `REUSE_DIRECTED` | Prefer for standalone SWSE app implementations; do not create another base class. |
| `SWSEDialogV2` | `scripts/apps/dialogs/swse-dialog-v2.js:19-231` | `wait`, `confirm`, `prompt`, button callbacks, custom HBS, V1-ish compatibility, `.swse-dialog-v2` classes | **`REUSE_AFTER_FIX`** | Cancellation and async errors are currently unsafe; see A7. |
| Generic dialog body | `templates/dialogs/swse-generic-dialog.hbs:1-14` | SWSE content region plus dialog action buttons | `REUSE_AFTER_FIX` | Very thin layout; no standardized severity, field errors, structured inputs, action hierarchy or focus model yet. |
| `DialogPort` and port registry | `scripts/utils/ui-ports.js:1-25` | Engine-side `prompt` / `confirm` / `wait` delegate to registered SWSE UI; avoids direct engine imports of presentation modules | **`REUSE_DIRECTED`** | Recommended authority boundary; expand intentionally rather than adding a competing generic service. |
| Existing helper facade | `scripts/utils/ui-utils.js:5-51` | Already routes confirm, text prompt and generic dialog through `SWSEDialogV2` | `REUSE_AFTER_FIX` | `notify()` still calls native `ui.notifications`; text values are embedded in string HTML and need appropriate escaping. |
| Canonical theme/motion | `scripts/ui/theme/theme-resolution-service.js:161-286`; `scripts/theme/actor-sheet-theme-registry.js`; `scripts/theme/actor-sheet-motion-registry.js` | Centralizes theme key, display and motion tokens, and applies them to DOM roots | **`REUSE_DIRECTED`** | No new parallel palette or modal-specific theme registry. |
| SWSE secondary-surface styling | `styles/system/secondary-surfaces.css:7-76,81-161` | Themed secondary window backgrounds, title bars, native selects, shared UI variables | **`REUSE_TOKENS`** | Present in `system.json` styles; scoped selectors should be audited for visual conflicts. |
| Existing themed dialog CSS | `styles/dialogs/holo-dialogs.css` | Holo dialog and specialized mentor/dialog styling, including modal-frame asset references | `VERIFY` | File exists but is **not directly listed** in `system.json` styles. Verify actual import/loading before relying on it. |
| Modal frame visual asset | `assets/ui/chargen/modal-frame.svg` | Pre-existing Star Wars-style decorative frame used by some dialog CSS | `REUSE_TOKENS` | Asset itself is a design option, not evidence the referencing CSS is loaded. |

**Implementation preference:** `DialogPort` -> hardened `SWSEDialogV2` for standalone compact requests; a **host adapter** for overlay-capable contexts. The caller should request a choice and receive a typed result; it should not need to know whether the choice appeared in a window or an in-Holopad layer.

## A3. Three existing modal hosts, with different reuse roles

### A3.1 Standalone ApplicationV2 window: `SWSEDialogV2`

This is the best **general-purpose** replacement for Foundry `Dialog`, `Dialog.confirm`, and straightforward `DialogV2.prompt` when the action must work outside an open Holopad. It has a themed template and already supplies much of the API surface. **It is not ready for blanket migration until A7 issues are fixed.** Keep specialized AppV2 dialogs for large forms and advanced choice handling.

Source: [`swse-dialog-v2.js`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/dialogs/swse-dialog-v2.js#L19).

### A3.2 Player Holopad/actor sheet: rendered overlays and drawers

- `scripts/ui/shell/ShellOverlayManager.js:16-76` already provides `openConfirmation`, `openWarning`, and `closeOverlay` routing through `ShellRouter`.
- `scripts/ui/shell/ShellSurfaceRegistry.js:79-103,542-563` already prepares confirmation and warning view models.
- `templates/shell/partials/shell-overlay-layer.hbs` renders an actual overlay, header, body, Confirm/Cancel buttons, warning presentation and more complex content; `templates/shell/shell-surface.hbs:179-243` places overlays/drawers over the surface or sheet.
- `scripts/ui/shell/ShellHost.js:1250-1274` and `scripts/sheets/v2/actor-sheet-base.js:556-570` bind the confirm/cancel actions and delegate to callbacks.
- `templates/shell/partials/shell-drawer-layer.hbs` provides item detail, choice detail, selection detail, modifier breakdown, filter, mentor advice, and **Holonet notifications**. It is not a second confirmation-window system.

**Reuse:** `REUSE_TOKENS` / `REUSE_DIRECTED` for in-actor-window confirmations, warnings, and details. **Not interchangeable** with `SWSEDialogV2.wait`: `openConfirmation()` returns a shell host, not the user's boolean decision. Supply an explicit result adapter if callers need Promise-based result semantics.

**Reachability caveat:** a repository symbol search found the `ShellOverlayManager.openConfirmation` helper but did not identify production callsites calling it by that name. The templates and action handlers exist; live use and keyboard behavior require verification. `ShellHost.openModal()` merely sets `_shellModal` state at lines 236-243; the inspected shell template renders `shellOverlay`, **not `shellModal`**, so **do not treat `openModal` as a ready-made visible dialog host** without separate proof.

**Error caveat:** the overlay handlers currently close the overlay even after a confirmation callback throws; the actor-sheet handler suppresses errors via `.catch(() => {})`. Do not standardize destructive prompts around silent failure. Show an error and allow recovery; do not report success without service confirmation.

### A3.3 GM Datapad: existing in-screen confirmation layer

`confirmGmDatapadModal(anchor, options)` in `scripts/ui/shell/gm/utils/gm-datapad-modal.js:42-109` is already a custom in-screen modal with danger/warning/info/success tones, an accessible dialog role, Cancel and Confirm buttons, backdrop cancellation, Escape cancellation, and initial Cancel focus. Its purpose is explicit: avoid Foundry dialog windows rendering behind the oversized GM Datapad.

- **Correct example:** `scripts/ui/shell/gm/controllers/GMIntelSurfaceController.js:325-340` passes the page anchor, `message`, `detail`, button labels and `danger` tone for Intel destruction.
- **Confirmed inconsistent caller:** `scripts/ui/shell/gm/controllers/GMFactionRelationshipSurfaceController.js:482` calls `confirmGmDatapadModal` with only an options object and supplies `content` instead of `message`. The helper expects `(anchor, options)` and reads `options.message`; therefore this call falls back to the generic prompt text and body-level mount rather than conveying the intended faction-deletion details. Repair the callsite before declaring this host ready for all GM confirmation flows.
- The helper listens for Escape and Ctrl+Enter, but source inspection does not prove focus trapping, focus return, multiple-modal stacking, or exactly-once settlement. Validate these before expanding usage.

**Reuse:** `REUSE_AFTER_FIX`. Do not replace it with a top-level native Foundry window just for standardization; share action semantics and theme tokens while preserving its in-Datapad placement.

## A4. Purpose-built SWSE dialogs and selectors that should be retained

| Existing family / specific files | What is already built | Best reuse |
|---|---|---|
| **Searchable portrait-card assignment:** `scripts/apps/allies/ally-assignment-modal.js`, `templates/apps/allies/ally-assignment-modal.hbs`, `styles/apps/allies/ally-assignment-modal.css` | Searchable actor cards, Assign as Ally / Convert to Follower, follower-slot selection, focus on an existing modal instead of duplicate creation, retained selection/error state | **Reference pattern for complex actor/target selection**. Reuse card/validation conventions rather than replacing with a plain select in a generic dialog. Source lines 41-79, 123-160. CSS is manifest-loaded. |
| **Feat choice:** `scripts/apps/choices/feat-choice-dialog.js`, `templates/apps/choices/feat-choice-dialog.hbs` | Dedicated AppV2 choice dialog and `FeatChoiceDialog.prompt` / `promptAndApply` facade | **Reference pattern for structured feat choices**, legality and choice metadata; keep `FeatChoiceResolver` as authority. Lines 45-100, 214-310. |
| **Background and progression choices:** `scripts/apps/progression-framework/dialogs/background-choice-dialog.js`, `custom-language-dialog.js`, `custom-planet-background-dialog.js`, `attribute-mentor-dialog.js`, `recovery-session-dialog.js` plus their templates | Custom radio/checkbox choice flow, text entry, planet background form, mentor attribute advice, recovery-session decision | **Preserve specialist dialogs**. Shared chrome/buttons/validation may converge; do not discard their step-specific state and content. |
| **Custom roll:** `scripts/apps/custom-roll/custom-roll-dialog.js`, `templates/apps/custom-roll/custom-roll-dialog.hbs`, `styles/apps/custom-roll-dialog.css` | AppV2 custom roll interface with single-instance/open behavior; delegates roll mechanics to `CustomRollEngine` | **Reference form/visual pattern** for roll requests. CSS is manifest-loaded. |
| **Combat roll configuration:** `scripts/rolls/roll-config.js:327+`, `scripts/sheets/v2/character-sheet/force-roll-dialog.js:274-534`, `styles/system/roll-configurator-v2.css` | Customized attack/skill/Force roll option flows already using SWSE dialogs; `ForceRollDialogPort` is registered in `ui-ports.js` | **Reuse directly for tactical roll options**; native one-off roll prompts should converge toward existing roll-specific UI, not become a new parallel roller. |
| **Force power and combat decisions:** `scripts/apps/dialogs/forceful-recovery-picker.js`, `scripts/apps/sith-lord-temptation-dialog.js`, `scripts/apps/jedi-master-serenity-dialog.js`, `scripts/apps/officer-share-talent-dialog.js`, `scripts/apps/enforcer-resource-delivery-dialog.js` | Existing SWSE `wait` / `prompt` based specialist actions over canonical service calls | **Retain mechanics and domain forms**; only standardize chrome and shared decision semantics. |
| **Force Tradition selector:** `scripts/apps/force-tradition/force-tradition-picker.js`, `styles/apps/force-tradition-picker.css` | Searchable/card-like tradition picker and custom-tradition creation action within SWSE dialog | **Reference selection pattern**, not a native combobox. CSS is manifest-loaded. |
| **Weapon/equipment choices:** `scripts/sheets/v2/weapon-posture-choice-dialog.js`, `scripts/sheets/v2/equipment-reconcile-dialog.js` | Exact `CHOICE_REQUIRED` posture selection and GM evidence-backed transaction reconciliation | **Preserve the coordinator/revalidation contract**. Generic modal may render choices, but it must never guess a legal posture or decide transaction outcomes. |
| **Destiny action:** `scripts/apps/destiny-spending-dialog.js`, `templates/apps/destiny-spending-dialog.hbs` | AppV2 resource-spending choice UI | **Preserve specialist workflow**; align visuals and cancel semantics. |
| **GM grant:** `scripts/apps/gm-grant-dialog.js`, `templates/apps/gm-grant-dialog.hbs` | AppV2 grant/approval form with explanatory fields | **Reuse GM form pattern** for detailed approvals; never duplicate grant business logic. |
| **NPC import:** `scripts/apps/npc-template-importer.js`, `npc-import-customization-wizard.js`, corresponding templates | Browsing NPC templates and post-import name/portrait/notes customization | `MIXED`: custom content **extends native `foundry.applications.api.DialogV2`**. Preserve form and import engine; adapt hosting/chrome and replace FilePicker presentation. |
| **Entity creation:** `scripts/dialogs/entity-dialog/entity-create-browser.js`, `templates/dialogs/entity/entity-create-browser.hbs` | Custom creator/browser for user-authored item types, delegating to safe item factory and existing SWSE item sheets | **Preserve specialist browser**; avoid a second generic item factory. |
| **Custom item forms:** `scripts/apps/custom-item-dialog.js` | SWSEDialogV2-based custom weapon, armor, equipment, feat, talent, Force-power forms | **Reuse form sections only after validation review**; these are long-form editor candidates, not compact Yes/No dialogs. |
| **Mentor dialogue:** `scripts/mentor/mentor-chat-dialog.js`, `scripts/apps/mentor/mentor-suggestion-dialog.js`, `mentor-suggestion-picker-dialog.js`, `templates/apps/mentor-*.hbs` | Character-voiced conversation, recommendation cards, pickers, and specialized visual presentation | **Preserve specialist dialogue UX**. This addresses in-character *dialogue*, which should not be flattened into utilitarian confirmations. |
| **First-use help:** `scripts/ui/discovery/feature-tour.js`, `scripts/core/first-run-experience.js`, `scripts/ui/discovery/index.js` | Player/GM first-launch guide, dedicated themed GM welcome dialog, tooltips and feature callouts | **Reuse onboarding/help patterns** for non-blocking explanations rather than spawning modal warnings for everything. |
| **Modification layout concept:** `styles/apps/modification-modal-shell.css` | Fixed header with art, scrollable dual-column body, fixed Cancel / Cost / Confirm footer | `VERIFY`: useful visual layout pattern, but CSS was **not directly listed** in `system.json`; inspect active imports and narrow selector scope before extracting as a shared component. |

**Distinction:** these are source-confirmed implementations and patterns, not a promise that every one of their buttons is currently reachable, correctly wired, loaded, or visually certified.

## A5. Existing non-dialog feedback and media building blocks

### A5.1 There is already a persistent Holonet notification center

- `scripts/holonet/subsystems/holonet-notice-center-service.js:53-158` builds notice previews, unread counts, category chips and a per-recipient view model.
- `scripts/ui/shell/ShellSurfaceRegistry.js:198-200,486-497` exposes the `holonet-notifications` drawer.
- `templates/shell/partials/shell-drawer-layer.hbs:134-166` renders notice cards and links to their associated Holonet content.
- `scripts/holonet/subsystems/messenger-notification-bridge.js` connects Messenger notice records to the Holonet alert model; `scripts/games/game-notification-service.js` emits game refresh signals and human-facing Messenger notices.

**Reuse:** retain this for persistent, navigable in-world alerts and communication. **Do not confuse it with ephemeral operation feedback.** `scripts/holonet/subsystems/holonet-notification-service.js:7-28` still delegates immediate success/warn/error/info to `ui.notifications`. A universal SWSE toast/banner component was **not demonstrated** by the files examined; this remains a `GAP` or scoped Foundry notification skin decision. New transient feedback should preserve screen-reader announcements and the emergency core fallback.

### A5.2 Upload/data handling exists; an all-purpose SWSE media browser does not

- `scripts/sheets/v2/shared/PortraitUploadController.js:26-170,189-323` already handles image validation, permission checks, upload, drag/drop, safe filename construction and actor-image updates through `ActorEngine`. **Reuse its data/permission flow**; replace only its native FilePicker browse presentation when appropriate.
- `scripts/ui/shell/gm/utils/gm-smart-form-drop-service.js:111-134,296-392` has drag/drop and image uploading for GM forms; reuse rather than writing a second uploader.
- `scripts/ui/shell/gm/controllers/GMBulletinSurfaceController.js:431-470` supports direct path/image drop as well as native FilePicker.
- `scripts/apps/npc-import-customization-wizard.js:122-133` still opens native FilePicker.

**Status:** reusable upload services exist, but a common **themed searchable/browsable media gallery** for Foundry data/world files was not demonstrated. Do not infer this missing screen requires another upload engine. Build only the selection/presentation layer on supported Foundry browse/upload services; preserve role-appropriate permissions.

### A5.3 Chat and tooltips also have reusable design conventions

- `scripts/ui/chat/chat-surface-enhancer.js` upgrades SWSE dialogue and OOC/roll cards but intentionally does **not** replace the full native Chat Log chrome.
- `scripts/ui/chat/chat-interaction-bridge.js` handles SWSE chat-card interaction routing.
- `scripts/ui/discovery/index.js` registers shared tooltips, callouts and tours. Small explanations and hover help should use these patterns before adding more blocking dialogs.

**Status:** preserve these systems. Full Foundry chat sidebar and other core-owned window visual replacement remains a separate, higher-risk program.

## A6. UI-0 native-callsite -> existing-component reuse crosswalk

| Existing UI-0 cluster | Preferred already-existing UI | Implementation constraint |
|---|---|---|
| Simple warnings, confirmations, repair approvals, touch-mode prompt | Hardened `SWSEDialogV2.confirm` / `wait` or shell confirmation overlay when already in actor Holopad | Dismiss = false; never silently accept an invalid/default action. |
| GM Datapad inline deletion/approval | `confirmGmDatapadModal` with correct page anchor, explicit message/detail and danger tone | Do not let native windows fall behind the GM Datapad; preserve GM permissions. |
| Full Attack, grappling, Stay Up, targeting, Force Point/Defense choices | Existing SWSE roll configurator, Force roll dialog, and domain-specific SWSE action dialogs | Only collect intent; engine retains action economy, legality, resource spend and resolution. |
| Feat/talent/species/background choices | `FeatChoiceDialog`, `BackgroundChoiceDialog`, Force Tradition picker, and Progression step UI | Preserve exact option metadata and source authority. |
| NPC/follower/ally selection | `AllyAssignmentModal` portrait-card/search pattern; existing NPC import and GM grant apps | Do not conflate selection with creation/import mutations; preserve identity and authorization. |
| Store resale, customization payment, droid approval | In-host confirmation or hardened standalone dialog; existing specialized approval/workbench forms for complex decisions | Pricing/quotes from the canonical store/transaction services, not view state. |
| Shipyard/vehicle setup, ammunition, weapon mount certification | Existing SWSE Shipyard/Vehicle sheet structures plus in-window forms; generic dialog only for trivial input | Display and preserve GM certification evidence and irreversible impact. |
| Character/weapon/item editing | Existing `EntityCreateBrowser`, item sheets, custom-item editors and workbench | Avoid a parallel editor/schema just to eliminate default dialog chrome. |
| Portrait/bulletin/NPC image choice | Reuse `PortraitUploadController` and `GMSmartFormDropService` for validation/upload; new themed media chooser only where needed | Native FilePicker remains the backend/service, not the final presented browser. |
| Transient success/failure feedback | Existing `ui.notifications` safety fallback plus current theme tokens; add a new SWSE notification presentation only if runtime skinning is insufficient | Do **not** route every informational toast into the persistent Holonet notice center. |
| Persistent communications and game notices | Existing `HolonetNoticeCenterService`, Messenger bridge and drawer | Preserve recipient state, unread counts and source-link navigation. |
| Detailed information / nonblocking inspections | Existing shell detail drawers, discovery tooltips, validation overlays | Avoid blocking confirmation windows for purely descriptive information. |
| Native ActorDirectory/compendium/chat chrome/settings | Existing SWSE launchers and custom shell surfaces, with core document services retained | Explicitly **not** solved by replacing `Dialog` calls; separate live acceptance and extension-point design. |

## A7. Repair-before-reuse gate (source-confirmed issues)

1. **`SWSEDialogV2.confirm` dismissal can approve:** at `swse-dialog-v2.js:108-137`, `defaultYes=true` plus a close/null result falls through to `Boolean(defaultYes)`. Require explicit affirmative selection for `true`. No, Cancel, Escape, X and close all return false for destructive actions.
2. **`SWSEDialogV2` callback rejection becomes apparent success:** at `:203-223`, errors are logged but the original action key remains a possible resolved result and the window closes. An exception must reject or return an explicit failure; the caller must not commit or infer success.
3. **`SWSEDialogV2` default-action metadata is wrong-shaped:** `_buttonsToArray` at `:193-200` uses `this.data` from static context, although `data` is an instance field. Review default-button semantics and keyboard behavior.
4. **Render/cleanup/duplicate-submit contract not certified:** `wait` at `:99-105` launches `render(true)` without awaiting/rejecting on render failure; `_handleAction` has no visible in-flight button guard. Add exactly-once, failure and close semantics before broad cutover.
5. **GM Faction confirmation call is malformed:** `GMFactionRelationshipSurfaceController.js:482` does not pass the anchor and passes `content` instead of `message`. The helper receives no descriptive deletion text. Fix callsite, then test dangerous action with real GM data.
6. **Shell overlay failures are swallowed/closed:** `ShellHost.js:1250-1274` and `actor-sheet-base.js:556-570` close despite failed callbacks and may silence exceptions. Errors should be visibly recoverable and must not report successful approval.
7. **Some CSS is only source-present:** `styles/dialogs/holo-dialogs.css`, `styles/apps/modification-modal-shell.css`, `styles/apps/progression-framework/dialogs/recovery-session-dialog.css` are absent from the **direct** `system.json` styles list. Do not treat attractive stylesheets as runtime assets until actual import resolution is checked. `styles/system/secondary-surfaces.css`, `styles/apps/allies/ally-assignment-modal.css`, `styles/apps/custom-roll-dialog.css`, and `styles/system/roll-configurator-v2.css` are directly listed.
8. **Core-level fail-open confirmation remains:** the parent UI-0 finding at `scripts/engine/combat/grapple-legality-engine.js:197-201` returns `true` when its provider is unavailable. Correct independently; a UI swap should never conceal an existing unsafe fallback.
9. **HTML trust contract:** `swse-generic-dialog.hbs` renders trusted `{{{content}}}`, and multiple callers interpolate names/values into HTML strings. Before expanding generic use, distinguish trusted generated markup from untrusted actor/user-entered text, escape interpolations, and enforce proper form validation.
10. **Accessibility verification:** theme changes, `aria-modal`, initial focus, focus trap/return, Escape, navigation, reduced motion, screen reader announcements, stacked windows, and 1366x768/narrow layouts need live tests. Existing single-context accessibility helpers are not full-system certification.

## A8. Revised reuse-first implementation sequence (proposal; no work authorized yet)

**UI-1A - Stabilize what exists.** Fix the 4 SWSEDialogV2 contract defects and the GM Faction malformed modal call; add unit tests (null/close, async callback throw, duplicate submit, cancel semantics, explicit Yes/No). Correct fail-open Grapple fallback through the appropriate combat authority workstream. Do not perform large visual redesign in this safety patch.

**UI-1B - Establish one interaction contract and two/three render hosts.** Keep `DialogPort` as the engine-facing gateway. Back simple requests with hardened standalone `SWSEDialogV2`, or player-shell overlay / GM in-screen modal when already in that host. Consolidate **behavior** (result types, severity, focus, error state, prevent duplicate commit), not every HTML template. Only add a new adapter where a host cannot return the result the caller needs.

**UI-1C - Standardize reusable visual primitives.** Derive title bar, severity tone, portrait cards, choice rows, form fields, costs/quotes, validation, progress/busy states and action footer from the current `ThemeResolutionService`, `secondary-surfaces.css`, AllyAssignmentModal, CustomRollDialog, Roll Configurator and specialist workbenches. Audit stylesheet loading; avoid global selectors that restyle Foundry canvas/core controls.

**UI-2 - Replace the parent UI-0 callsite ledger by clusters.** Start with safety-critical gameplay, destructive and financial prompts. For complex selectors preserve or adapt existing `FeatChoiceDialog`, `AllyAssignmentModal`, NPC import, Force and equipment dialogs. Convert native `DialogV2` *presentation* where still native, without rewriting store, feat, Force, vehicle or approval mechanics.

**UI-3 - Close genuine gaps only.** A custom reusable Foundry-media browser may be needed; transient toast presentation may be needed. Both should reuse existing upload/theme/notice services but must not create duplicate document, communications, or notification authorities.

**UI-4 - Core-owned non-canvas UI.** After live screenshot/reachability verification, decide whether to theme or provide custom alternatives for ActorDirectory, compendiums, chat chrome, journals and game settings. Canvas stays excluded. Third-party UI compatibility remains a requirement.

### Minimal implementation test matrix

| Contract | Required tests |
|---|---|
| Result semantics | Confirm/No/Cancel/close/Escape; `null` never approves; promise resolves once; callback exceptions never approve. |
| Player vs GM | Standard player, owner, nonowner, GM; disabled/unauthorized choices never call mutation services. |
| Host presentation | Standalone dialog, actor Holopad with open sheet, GM Datapad in-screen overlay; correct z-index and no hidden dialog behind host. |
| Interactive forms | Searchable lists, keyboard selection, radio/checkbox, numeric input validation, and disabled state; existing specialist legality preserved. |
| Mechanical handoff | Underlying V2 command/service called exactly once, with unchanged schema and transaction authority; costs/resources revalidated at commit. |
| Visual continuity | All supported themes and motion styles, 1366x768, narrow windows, overflow, high contrast, reduced motion, focus ring and announcements. |
| Native UI audit | No newly introduced direct `new Dialog`, `Dialog.confirm`, `Dialog.prompt`, raw `DialogV2` prompt/confirm, or FilePicker **presentation** without explicitly justified allowlist. |
| Canvas exclusion | No changes to scene renderer, targeting, token HUD, measurements, drag/drop controls or canvas DOM. |

## A9. Open investigations, explicit limitations and handoff

- `SOURCE_VERIFIED`: component classes, key helpers, templates, CSS files, existing registration/API references, and the specific correctness/callsite issues above were inspected on the pinned repository head.
- `NOT_RUNTIME_VERIFIED`: visual appearance, CSS import completeness, active entrypoint paths for every specialist dialog, module compatibility, window stacking, keyboard/focus, and render success under Foundry V13. These still need live Foundry checks.
- `NOT A NEW GREENFIELD DESIGN`: do not request a brand-new modal/selector framework from Claude before examining the components in A2-A5.
- `NOT A REPO CHANGE`: no source code, system metadata, CSS, tests, or GitHub branch was modified by this addendum. Only this rolling Markdown audit was appended locally.
- **Next recommended task:** a **reuse suitability and runtime acceptance pass** on the components identified as `REUSE_AFTER_FIX` and `VERIFY`, then a small safety-first UI-1 implementation package. Maintain the original UI-0 71-row callsite CSV as the parent migration ledger; this addendum augments its *reuse/disposition* decisions rather than silently changing its counts.


---

# Rolling Addendum 02 (2026-12-02): Generic Dialog Types — Concrete Reuse Blueprint

> **Purpose:** Preserve the follow-up design decision: before introducing new player/GM dialogs, use the existing SWSE components as the basis for a *small generic interaction catalog*. This addendum refines Addendum 01; it does not supersede the UI-0 census, authorize code changes, or imply that any proposed API is already implemented.
>
> **Evidence:** Existing component/source locations inspected during Addendum 01 and its follow-up. Repository baseline remains `main` at `25052d6c576504ba014575c14cb973bb789054cb`. Live Foundry V13 behavior still requires testing.

## B1. Decision: six core generic families, two specialized patterns

Keep the existing ApplicationV2, Shell, and GM Datapad hosts. Standardize *interaction intent and results*, not a forced one-size-fits-all window. The following catalog is a proposed end-state:

| Type / proposed contract | Primary existing reusable implementation | What is reusable | Adoption status |
|---|---|---|---|
| **1. Confirm** (`confirm`) — Yes/No, optionally danger/destructive | `SWSEDialogV2.confirm`; `ShellOverlayManager.openConfirmation`; `confirmGmDatapadModal` | Button labels, themed modal layout, in-host placement, severity styling | **REPAIR FIRST:** confirm close/callback behavior; reconcile host results. |
| **2. Choose one** (`chooseOne`) — radio/single card | `FeatChoiceDialog`; `BackgroundChoiceDialog` | Structured choices, radio/card visual language, validation and option metadata | **REUSE/ADAPT:** preserve the relevant rules/progression selector's authority. |
| **3. Choose many** (`chooseMany`) — checkboxes / multi-target selection | `BackgroundChoiceDialog` multi-choice mode; `AllyAssignmentModal`; Officer Share Talent UI | Checkbox/card selection state, count constraints, item descriptions | **REUSE/ADAPT:** extract presentational selection patterns, not gameplay logic. |
| **4. Searchable choice** (`searchChoice`) — catalog/actor/power picker | `AllyAssignmentModal`; Force Tradition picker; `FeatChoiceDialog` where appropriate | Search input, portrait cards, filtered lists, disabled/warning states, duplicate-open guard | **STRONG REFERENCE:** share UI patterns, not one actor-specific component class for every dataset. |
| **5. Data entry** (`input`) — text, number, select, small form | `SWSEDialogV2.prompt`; `CustomLanguageDialog`; `CustomRollDialog` | Form layout, typed entry, action footer, localized feedback | **REUSE/ADAPT:** add typed validation, clear cancellation, and async/busy behavior. |
| **6. Inform / warn** (`inform`) — acknowledgment, errors, blocked actions | Shell warning overlay; Discovery tooltips and callouts; `SWSEDialogV2.wait` | Non-destructive warning panels, inline hints, dismiss action | **REUSE:** informational-only surfaces should never imply permission to mutate. |
| **7. Consequence review** (`reviewConsequences`) — cost, risk, irreversible effect | GM Datapad confirmation; Shell confirm overlay; Force Alchemy workbench; `GMGrantDialog` | Danger tone, cost/reason text, review before final confirmation | **SPECIALIZED VARIANT** of Confirm; may need rich content and refreshed quotes, not a separate mechanics authority. |
| **8. Complex form / wizard** (`configure` / specialist app) | `GMGrantDialog`; `CustomItemDialog`; NPC import customization wizard; dedicated progression and vehicle workbenches | Multi-field editor, steps, summaries, review, validation | **KEEP SPECIALIZED:** reuse form primitives and hosting contract without forcing large workflows into a generic pop-up. |

The six **core primitives** are Confirm, Choose One, Choose Many, Searchable Choice, Data Entry, and Inform. Consequence Review and Complex Form/Wizard are *compositions or specialist variants* of those primitives. This avoids creating eight competing frameworks.

## B2. Reuse examples and real source ownership

### B2.1 Confirm / Yes-No-Cancel

- `scripts/apps/dialogs/swse-dialog-v2.js` — `SWSEDialogV2.confirm()`, `wait()`, `prompt()`; generic Handlebars template at `templates/dialogs/swse-generic-dialog.hbs`.
- `scripts/ui/shell/ShellOverlayManager.js` — `openConfirmation(actor, params)` routes to `ShellRouter.openOverlay`; `scripts/ui/shell/ShellSurfaceRegistry.js` supplies `confirm-*` and `warning-*` VMs; `templates/shell/partials/shell-overlay-layer.hbs` renders the confirmation/notice frame.
- `scripts/ui/shell/gm/utils/gm-datapad-modal.js` — `confirmGmDatapadModal(anchor, options)` renders an in-screen GM modal with danger/warning/info/success tone, Cancel/Confirm buttons, Escape cancellation, and backdrop cancellation.
- **Contract:** only an explicit authorized affirmative action is `true`. No, Cancel, Escape, window X, backdrop, render failure and callback exception are **never** approval. Preserve result distinction where a caller truly needs three-way choices; do not silently map closing to a default Yes.
- **Reuse examples:** delete Skill Challenge, replace vehicle data, approve a purchase, confirm actor reversion. Validate the authorization again in the canonical service at commit time.

### B2.2 Single choice

- `scripts/apps/choices/feat-choice-dialog.js` — custom `FeatChoiceAppV2` + `FeatChoiceDialog.prompt` for structured feat choices.
- `scripts/apps/progression-framework/dialogs/background-choice-dialog.js` — custom AppV2 radio-style single choice and selectable multi-choice.
- **Contract:** accepts a caller-supplied options array with stable IDs, labels, optional descriptions/disabled reasons; returns a chosen **ID** or `null` on cancel. It does not calculate allowed feats/backgrounds or write actor fields.
- **Reuse examples:** select an escape method, a combat option, one damage-delivery mode, or a single weapon from a filtered list.

### B2.3 Multiple selection

- `BackgroundChoiceDialog` demonstrates checkbox-based multiple-choice input and validation.
- `scripts/apps/allies/ally-assignment-modal.js` demonstrates richer controlled choice flows, actor cards, and selection state; `scripts/apps/officer-share-talent-dialog.js` demonstrates feature-specific multi-target input.
- **Contract:** caller supplies available IDs and min/max/exact-count rules; UI returns `string[]` only after validating quantity and disabled entries, or `null` when canceled. Revalidate against current authoritative options before executing.
- **Reuse examples:** choose two trained skills, multiple targets, selected recipients, GM grant candidates. Do not reuse feature-specific selection mutations as a generic control.

### B2.4 Searchable selection

- `AllyAssignmentModal` (`templates/apps/allies/ally-assignment-modal.hbs`, `styles/apps/allies/ally-assignment-modal.css`) contains the strongest searchable portrait-card pattern. Its `wait` method deduplicates repeated opens for the same owner Actor and preserves state on failed submission.
- `scripts/apps/force-tradition/force-tradition-picker.js` provides a themed searchable option-card pattern.
- **Contract:** search/filter/sort state, keyboard-selectable option cards, optional portrait/icon, caption and disabled reason; simple mode returns an ID, multi-mode returns IDs. Generic layer should not import actor-specific or Force-tradition rule services.
- **Reuse examples:** choose NPC/ally, crew member, target, Force tradition, available item, power or catalog entry.

### B2.5 Text, number, and small configuration input

- `SWSEDialogV2.prompt` provides a common starting point; `scripts/apps/progression-framework/dialogs/custom-language-dialog.js` offers a dedicated small-text entry reference.
- `scripts/apps/custom-roll/custom-roll-dialog.js` plus `styles/apps/custom-roll-dialog.css` demonstrates a more complete themed configuration form where roll execution remains with `CustomRollEngine`.
- `scripts/sheets/v2/weapon-posture-choice-dialog.js` is a useful pattern for presenting *only choices returned by a coordinator*, and passing the selection back for revalidation.
- **Contract:** accept declarative field metadata (type, default, bounds, labels, required, error text); return validated typed data or `null`. Keep autofocus, keyboard behavior, async validation, field errors and Cancel semantics consistent.
- **Reuse examples:** choose weapon quantity, ammunition count, skill modifier, entry label, number of battery weapons, GM reason. Do not derive certification rules inside the view.

### B2.6 Informational notice and non-blocking detail

- `ShellOverlayManager.openWarning` / `warning-*` overlay and `templates/shell/partials/shell-overlay-layer.hbs` serve blocking warnings needing acknowledgment.
- `templates/shell/partials/shell-drawer-layer.hbs` and `ShellSurfaceRegistry.buildDrawerVm` serve **nonblocking** item detail, prerequisite/choice detail, selection detail, modifier breakdown, filters and mentor advice.
- `scripts/ui/discovery/index.js` and its tooltip/callout system serve short-context guidance without interrupting gameplay.
- **Contract:** a notice resolves only `acknowledged` / closed; never executes a game action. Prefer nonblocking drawer or tooltip for explanatory content; use warning overlay only for genuinely blocked or important workflow interruptions.

### B2.7 Consequence / cost review

- Adapt the danger-tone treatment of the GM Datapad modal and the `isDangerous` Shell overlay; borrow rich cost/decision layout from `scripts/apps/force-alchemy/force-alchemy-workbench-app.js`, `scripts/apps/gm-grant-dialog.js`, and the existing equipment/workbench patterns.
- **Contract:** clear *what changes*, *resource cost*, *target*, *reversibility*, and *who is authorizing*. Return approval intent only; canonical V2 service rechecks prices, eligibility, resources, permissions and target identity before committing. These are richer Confirm displays, **not** a new transaction engine.

### B2.8 Complex editor / wizard

- Keep `GMGrantDialog`, `CustomItemDialog`, NPC import customization wizard, progression framework dialogs and specialized workbenches as dedicated apps. Reuse shared headers, buttons, field presentations, review summaries, validation and pending state.
- **Contract:** caller opens an existing workflow with its own domain state; its final commit stays in the established V2 service. A generic confirm wrapper should not replace a multi-step state machine.

## B3. One contract, three existing presentation hosts

```text
Game/engine-facing UI request (intent only)
            |
            v
  DialogPort / dedicated UI adapter
            |
    +-------+----------------------+-------------------+
    |                              |                   |
    v                              v                   v
Standalone ApplicationV2   Player actor Holopad   GM Datapad in-screen
SWSEDialogV2 + template    Shell overlays/drawers confirmGmDatapadModal
    |                              |                   |
    +------------------------------+-------------------+
                                   |
                                   v
                     Normalized explicit user result
                                   |
                                   v
                    Existing V2 authority validates
                    and executes (only if authorized)
```

**Proposed logical API**, not an assertion that these methods exist today:

```js
// Illustrative desired interface; no production implementation in this audit.
await UI.confirm({ title, message, confirmLabel, cancelLabel, danger, host }); // boolean; close => false
await UI.chooseOne({ title, options, host });                               // selected ID | null
await UI.chooseMany({ title, options, min, max, host });                     // selected IDs[] | null
await UI.searchChoice({ title, options, multiple, host });                  // ID | IDs[] | null
await UI.input({ title, fields, validate, host });                           // typed object | null
await UI.inform({ title, message, tone, host });                             // acknowledged | dismissed
```

- Maintain `scripts/utils/ui-ports.js` (`DialogPort` / port registration) as the engine/UI boundary. Extend **only where needed** rather than importing UI widgets into canonical rule engines.
- Prefer an **in-host** overlay while the user is already in a player or GM Holopad; standalone ApplicationV2 windows are appropriate when launched from sheets, chat or other exterior contexts.
- Keep `ThemeResolutionService`, actor theme/motion registries and `styles/system/secondary-surfaces.css` as visual foundations; derive choice cards and form patterns from existing specialist CSS. Check runtime stylesheet imports before copying styles that exist only on disk.
- Distinguish transient system feedback (`ui.notifications`, or future SWSE toast presentation) from persistent in-world communication (`HolonetNoticeCenterService` and its notification drawer).

## B4. Parent UI-0 findings -> first reusable migrations

| Existing native interaction | Reuse target | Priority / acceptance note |
|---|---|---|
| Stay Up damage tradeoff, Edge of Exhaustion, NPC revert, Droid self-destruct | **Confirm** | P0: cancel/close never applies; resource/damage math unchanged. |
| Full Attack settings, escape-grapple method, poison delivery, Force power options | **Choose One / Data Entry**, or existing specialized roll config | P0: preserve action economy, validation and targeting authority. |
| Feat / talent / background choices, skill and species follow-ups | **Choose One / Choose Many** | P1: preserve printed eligibility and current progression engine. |
| Actor/ally/NPC/crew/target lookup | **Searchable Choice** | P1: reuse card/search patterns; validate actor identity and permissions. |
| Shipyard weapon mount, launcher ammo, numeric store resale quantity | **Data Entry / Complex Form** | P1: retain GM evidence, quote and stock/transaction authority. |
| Vehicle replacement, droid prices, custom-item costs, tech modifications | **Consequence Review** | P0-P1: fresh quote and explicit permission before mutation. |
| Invalid action / prerequisite notices | **Inform / Warning** | P1: prefer unobtrusive guidance when action is not blocked. |
| NPC import, character creation, advanced workbench | **Existing specialist wizard/app** | Retain; only standardize common visual and result behaviors. |
| Portrait, bulletin and NPC image selection | **Future SWSE Media Picker** | Separate genuine gap; keep current `PortraitUploadController` upload/permission authority. |
| Success/error toasts | **Future shared transient-feedback skin/provider** | Separate genuine gap; do not substitute persistent Holonet messages. |

## B5. Repair-before-reuse and implementation constraints

1. **Fix `SWSEDialogV2.confirm()` fail-open closure** (`scripts/apps/dialogs/swse-dialog-v2.js:108-137`) and callback-failure resolution (`:203-223`) **before** migrating any dangerous/financial/combat confirmation. Fix default-button metadata (`:193-200`) and duplicate submission/render-failure behavior while stabilizing the base class.
2. **Fix the malformed GM faction deletion confirmation call** (`scripts/ui/shell/gm/controllers/GMFactionRelationshipSurfaceController.js`, delete-registry): pass the required **anchor** and the helper's `message` field; eliminate any inappropriate browser-native confirm fallback. The existing GM Intel call is the valid reference pattern.
3. **Fix or explicitly handle overlay callback failure:** `ShellHost` and `actor-sheet-base` overlay handlers currently close/suppress errors on failure. Keep dialog open or fail safely with visible error, and prevent duplicate commits.
4. **Separate frontend validation from mechanical authority:** selected IDs, counts and entered values are untrusted intent. The existing V2 engine, service or transaction coordinator must revalidate on submit. Never create new pricing, feat eligibility, skill math or action-economy logic in generic controls.
5. **Preserve host layering:** a Foundry dialog launched behind the GM Holopad is not an acceptable substitute for `confirmGmDatapadModal`; don't force player shell overlays into standalone windows without cause.
6. **Preserve keyboard/accessibility:** initial and return focus, focus trap, Escape to cancel, button semantics, semantic radio/checkbox groups, reduced motion, high contrast and visible errors. Existing UI patterns are starting points, not live-certified accessibility.
7. **CSS loading is a gate:** `styles/dialogs/holo-dialogs.css`, `styles/apps/modification-modal-shell.css`, and the recovery dialog CSS were not found in the *direct* `system.json` styles list; verify indirect imports before treating those visual rules as active. Prefer directly loaded theme foundations over copying inactive CSS.
8. **Keep canvas excluded:** no work on scene controls, token placement, targeting, token HUD, rendered map/scene DOM, or combat canvas internals. Read-only canvas state as existing services already require is different from changing canvas behavior.
9. **No new 'mega dialog':** use one contract and common visual primitives, but allow distinct hosting, custom advanced forms, and existing progression/mentor experiences.
10. **Do not silently migrate apparently dormant source:** check reachability of legacy repair panel and lightsaber-construction prompt before spending effort on presentation replacement.

## B6. Suggested incremental acceptance batches (future Claude work, not authorized here)

| Batch | Scope | Exit criterion |
|---|---|---|
| 0 — Contract safety | Repair `SWSEDialogV2` confirm/wait/prompt, GM anchor call, overlay error treatment, fail-open Grapple UI fallback | Explicit Yes is the only approval; failures/close/CANCEL never mutate; relevant unit tests added. |
| 1 — Shared choices | Factor non-rule-specific choice rows/cards/search and typed inputs from Background, Feat and Ally patterns | `chooseOne`, `chooseMany`, search and input pass keyboard/count/disabled-option tests in at least one standalone and one in-host context. |
| 2 — Critical callsites | Move combat, destructive and financial native prompts to already approved components | All migrated interactions invoke the original V2 authority **once**, with no change to mechanics and correct cancellation. |
| 3 — Specialized workflows | Bring shipyard, NPC, progression, workbench and approvals onto common styling where warranted | No duplicate editor, engine or transaction model; existing workflow tests remain green. |
| 4 — Genuine gaps and core chrome | Evaluate transient toast and media-picker presentation; then review other Foundry-owned noncanvas surfaces | Every core override justified with runtime evidence; Canvas untouched. |

**Required test scenarios:** confirm/no/X/Escape/outside click, async callback error, double-click, open/render failure, empty results, min/max selection, keyboard search and choice, invalid number/text, stale actor/options, unauthorized GM/player, refresh while dialog is open, narrow Holopad, multiple themes/motion styles, proper notification destination, and no regression in V2 command dispatch.

## B7. Handoff decision to preserve

**Adopt a reuse-first, six-primitive SWSE generic dialog library (Confirm, Choose One, Choose Many, Searchable Choice, Data Entry, Inform), plus two composition/specialist patterns (Consequence Review and Complex Form/Wizard).** Build on `SWSEDialogV2`, `BackgroundChoiceDialog`, and `AllyAssignmentModal` as the three principal source examples; retain actor Holopad and GM Datapad in-host presentation. Do not create a parallel framework, a new rules authority, or a canvas modification. Only add truly missing transient-feedback and media-selection presentation after runtime verification.

**Status:** Design recommendation documented for future work. No SWSE repository changes made by this addendum.


---

## Addendum 03 — Repo-wide attachment map for reusable dialog contracts (2026-12-02)
> Implementation baseline: `main` **`25052d6c576504ba014575c14cb973bb789054cb`** (rechecked 2026-12-02). Read-only connected GitHub source inspection. Existing UI-0 audit and addenda remain unchanged. No live Foundry instance; no migration or runtime result certified.
### C1. Scope and method
This attachment pass traces the **60 previously confirmed native UI entry points** (12 V1 dialogs, 19 global confirms, 4 global prompts, 22 native DialogV2 sites, 3 FilePicker openers) to their intended generic/reusable contracts, host placement and V2 caller. It adds **5 browser-native `globalThis.confirm()` callsites** not counted in UI-0. These are static **locations**, not a claim of 65 distinct reachable windows. The earlier 11 cross-cutting ledger rows are infrastructure/coverage findings, not additional dialog openings.
Sources were reopened at the pinned repository ref and checked around each opening. Target choices below are **proposed cutover design**, not claims that the target integration is already implemented. Some review-only/native subclass sites are intentionally retained as specialized apps. The search also inspected existing SWSEDialogV2 consumers and in-host overlay implementations.
### C2. Attachment decision: caller → UI port → correct host → authoritative service
1. **Engine/roll service:** request user intent through `scripts/utils/ui-ports.js` or an existing feature-specific port; no direct imports of presentation modules from rules engines. Keep typed result, null/false distinctions, and service-side validation.
2. **Player Holopad:** prefer `ShellOverlayManager`/`ShellRouter` with the existing `shell-overlay-layer.hbs` confirmation and warning presentation, but **build a promise/result adapter** first. Current `openConfirmation()` returns a shell host, not a `Promise<boolean>`. Do not blindly replace `await Dialog.confirm()` with `await ShellOverlayManager.openConfirmation()`; this would treat a host object as consent.
3. **GM Datapad:** mount `confirmGmDatapadModal(anchor, {title,message,detail,tone,...})` inside the actual page/screen. Avoid detached Foundry popups that can appear behind the GM Datapad. Add shared typed choice/form presentation as needed; the existing helper covers **boolean confirmation only**.
4. **Standalone sheet, chat, toolbar and importer:** use a hardened `SWSEDialogV2` for small choices/inputs, or retain a dedicated AppV2 for multistep/forms/live preview. Keep application-specific session/state where it is already owned.
5. **Persistent and transient feedback:** do not route ordinary errors through Holonet; Holonet notices are in-world persistent records. Use existing native notification transport until a separately verified UI skin/provider exists.
6. **Media:** reuse `PortraitUploadController` for upload and ActorEngine mutation. New presentation should be a browser/picker over supported Foundry browse/upload APIs, not a new storage backend.
### C3. Exhaustive mapped native callsites (original 60)
| Priority | Existing trigger | Generic family / composition | Recommended host | Attachment / correctness note |
|---|---|---|---|---|
| P2 | [`scripts/ui/mobile-mode-prompt.js:38`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/mobile-mode-prompt.js#L38) — Touch-friendly mode onboarding | Decision (3 actions) | Standalone startup | Preserve Enable / Not Now / Never as distinct outcomes; do not convert to a boolean. |
| P2 | [`scripts/ui/repair/repair-panel.js:223`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/repair/repair-panel.js#L223) — Individual repair confirmation | Confirm | Legacy repair panel | Gate behind reachability; no new UI until constructor/launcher is verified. |
| P2 | [`scripts/ui/repair/repair-panel.js:250`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/repair/repair-panel.js#L250) — Bulk repair confirmation | Consequence Review | Legacy repair panel | Present multi-repair list and explicit Apply All; gate behind reachability. |
| P2 | [`scripts/ui/repair/repair-panel.js:283`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/repair/repair-panel.js#L283) — Repair suggestion | Inform/Warning | Legacy repair panel | Read-only repair suggestion; gate behind reachability. |
| P0 | [`scripts/engine/feats/feat-action-listeners.js:249`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/feats/feat-action-listeners.js#L249) — Stay Up feat damage and condition choice | Consequence Review | Standalone via UI port | Stay Up shows half damage and condition-track penalty; explicit opt-in, never close=accept. |
| P2 | [`scripts/applications/lightsaber/lightsaber-router.js:64`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/applications/lightsaber/lightsaber-router.js#L64) — Eligible lightsaber-construction offer | Decision (Proceed/Later) | Progression-adjacent | Keep two flag-writing outcomes and launch to existing workbench; verify hook registration. |
| P1 | [`scripts/ui/shell/ShellHost.js:802`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/ShellHost.js#L802) — Grant asset to actor | Composite (Choose Many + Choose One) | Actor Asset Bay / GM workflow | Checked recipient actors plus single primary owner; do not replace with a bare confirm. Use eligible actors and AssetGrantService. |
| P1 | [`scripts/engine/poison/poison-engine.js:76`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/poison/poison-engine.js#L76) — Malkite poison weapon choice | Choose One | Standalone via UI port | Malkite weapon picker; eligible slashing/piercing weapon list comes from existing engine. |
| P1 | [`scripts/engine/poison/poison-engine.js:760`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/poison/poison-engine.js#L760) — Poison delivery/target selection | Composite (Choose One + Decision) | Standalone via UI port | Select poison delivery and optionally weapon; Apply Target / Expose / Coat are distinct actions. |
| P0 | [`scripts/combat/multi-attack.js:1097`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/combat/multi-attack.js#L1097) — Full Attack options | Specialized configuration | Standalone combat app | Reuse common select/footer, preserve dynamically computed Full Attack preview and legal sequence planner. |
| P0 | [`scripts/combat/systems/grappling-system.js:709`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/combat/systems/grappling-system.js#L709) — Escape Grapple choice | Choose One | Standalone via UI port | Opposed Grapple / Acrobatics / Strength DC choice; preserve escapeOptionsFor and never silently choose on missing UI. |
| P1 | [`scripts/engine/customization/tech-specialist-modification-service.js:492`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/customization/tech-specialist-modification-service.js#L492) — Tech Specialist modification | Composite (Choose One + Consequence Review) | Workbench-linked / standalone | Trait radio cards + Take 10 + cost/DC warning. Credits-at-risk semantics must remain visible. |
| P1 | [`scripts/ui/shell/AlliesSurfaceController.js:268`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/AlliesSurfaceController.js#L268) — Remove follower slot | Confirm | Player Holopad overlay | Remove empty manually granted follower slot; use ShellOverlayManager/openConfirmation with async result adapter. |
| P1 | [`scripts/ui/shell/AlliesSurfaceController.js:323`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/AlliesSurfaceController.js#L323) — Fire hired ally | Confirm | Player Holopad overlay | Fire hired ally; explain moves to Previously Hired, not deletion. |
| P1 | [`scripts/ui/shell/AlliesSurfaceController.js:461`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/AlliesSurfaceController.js#L461) — Remove faction record | Confirm | Player Holopad overlay | Remove actor-local faction record without affecting world faction or reputation history. |
| P1 | [`scripts/ui/shell/AlliesSurfaceController.js:517`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/AlliesSurfaceController.js#L517) — Remove base record | Confirm | Player Holopad overlay | Remove actor-local base record without deleting actual world assets. |
| P1 | [`scripts/ui/shell/AlliesSurfaceController.js:567`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/AlliesSurfaceController.js#L567) — Remove organization | Confirm | Player Holopad overlay | Remove organization record; preserve GM authority. |
| P1 | [`scripts/ui/shell/AlliesSurfaceController.js:804`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/AlliesSurfaceController.js#L804) — Unassign ally | Confirm | Player Holopad overlay | Unassign actor relationship, preserving the NPC document. |
| P0 | [`scripts/sheets/v2/npc-actor-sheet.js:320`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/npc-actor-sheet.js#L320) — Revert NPC progression snapshot | Consequence Review | NPC sheet-local / standalone | Revert to progression snapshot; preserve SnapshotManager, use destructive styling. |
| P0 | [`scripts/sheets/v2/npc-actor-sheet.js:389`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/npc-actor-sheet.js#L389) — GM approve NPC overrides | Consequence Review | NPC sheet-local / standalone | GM override acknowledgment; explicitly says legality is NOT recalculated. |
| P0 | [`scripts/apps/vehicle-import-wizard.js:281`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/vehicle-import-wizard.js#L281) — Replace existing vehicle data | Consequence Review | Inside existing import wizard | Replace vehicle data with existing preview/step state; no new wizard or bypass of VehicleImportEngine. |
| P0 | [`scripts/components/combat-action-bar.js:344`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/components/combat-action-bar.js#L344) — Edge of Exhaustion choice | Consequence Review | Standalone tactical | Edge of Exhaustion: -1 condition step for +1 Second Wind use; default non-approval. |
| P1 | [`scripts/engine/combat/features/combat-feature-ux-handlers.js:79`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/combat/features/combat-feature-ux-handlers.js#L79) — Combat feature detail confirmation | Inform + optional Open Source | Standalone or detail drawer | This is not a yes/no: informational description and action to open source Item sheet. |
| P0 | [`scripts/sheets/v2/droid-actor-sheet.js:257`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/droid-actor-sheet.js#L257) — Confirm irreversible droid self-destruct | Destructive Confirm | Droid sheet-local / standalone | Self-destruct irreversibly destroys droid; obtain explicit approval before roll/template/mutation. |
| P1 | [`scripts/engine/combat/grapple-state-engine.js:502`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/combat/grapple-state-engine.js#L502) — Grappled action needs table confirmation | Confirm | Standalone via UI port | Soft grapple ruling; null/unavailable must not be treated as consent. |
| P0 | [`scripts/engine/combat/grapple-legality-engine.js:197`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/combat/grapple-legality-engine.js#L197) — Grapple legality confirmation | Confirm | Standalone via UI port | Current helper defaults true when dialog missing; fix fail-open and preserve adjudication. |
| P1 | [`scripts/engine/combat/class-target-observation.js:276`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/combat/class-target-observation.js#L276) — Observe targeted opponent | Consequence Review | Standalone via existing DialogPort | Spends a full-round action to observe exactly one opponent; already tries dialogV2 port. |
| P1 | [`scripts/engine/species/species-activated-ability-engine.js:536`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/species/species-activated-ability-engine.js#L536) — Species ability yes/no choice | Confirm | Standalone via UI port | Species power opt-in; no unprompted activation on unavailable UI. |
| P0 | [`scripts/apps/customization/item-customization-workbench.js:3642`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/customization/item-customization-workbench.js#L3642) — Apply paid customization | Consequence Review | Existing customization workbench | Display verified current total cost; keep existing draft validation, safety guard and pricing authority. |
| P0 | [`scripts/ui/shell/gm/controllers/GMSkillChallengeSurfaceController.js:291`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/gm/controllers/GMSkillChallengeSurfaceController.js#L291) — Delete skill challenge | Destructive Confirm | GM Datapad in-screen | Delete challenge tracker state; anchor confirmGmDatapadModal to the skill-challenge page. |
| P0 | [`scripts/engine/customization/tech-specialist-modification-service.js:639`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/customization/tech-specialist-modification-service.js#L639) — Change signature device | Consequence Review | Workbench-linked / standalone | Signature Device replacement removes benefits and does not refund credits. |
| P1 | [`scripts/rolls/skills.js:178`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/rolls/skills.js#L178) — Equipment bonus context | Composite Data Entry (2 optional selects) | Standalone via UI port | Choose applicable item and terrain; null means no supplemental context, never invent bonuses. |
| P1 | [`scripts/engine/feats/team-feat-runtime-patches.js:124`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/feats/team-feat-runtime-patches.js#L124) — Team feat allied counts | Data Entry (repeated integer fields) | Standalone via UI port | One nonnegative allied-count field per feat rule; preserve resolver and input validation. |
| P1 | [`scripts/engine/species/species-activated-ability-engine.js:513`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/species/species-activated-ability-engine.js#L513) — Species ability numeric slider | Data Entry (number/range) | Standalone via UI port | Species range slider with exact min/max/step and explicit apply/cancel. |
| P1 | [`scripts/engine/species/species-activated-ability-engine.js:525`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/species/species-activated-ability-engine.js#L525) — Species ability option selector | Choose One | Standalone via UI port | Species option select; preserve current valid options and default value. |
| P0 | [`scripts/apps/store/resale-ui.js:10`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/store/resale-ui.js#L10) — Resale and appraisal confirmation | Consequence Review | Store / Asset Bay flow | GM appraisal and verified offer approval; ResaleService still re-quotes and TransactionEngine commits. |
| P1 | [`scripts/apps/store/resale-ui.js:13`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/store/resale-ui.js#L13) — Resale quantity | Data Entry (integer) | Store / Asset Bay flow | Sell quantity 1..owned; cancel=null, preserve quote refresh on price change. |
| P1 | [`scripts/sheets/v2/vehicle-sheet/vehicle-stock-ammo-config-dialog.js:6`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/vehicle-sheet/vehicle-stock-ammo-config-dialog.js#L6) — Launcher payload config | Specialized typed form | Vehicle sheet / GM | Launcher payload, counts, ammunition, reason; distinguish unprinted GM facts from canonical book data. |
| P1 | [`scripts/sheets/v2/vehicle-sheet/vehicle-stock-ammo-config-dialog.js:25`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/vehicle-sheet/vehicle-stock-ammo-config-dialog.js#L25) — Gravity well 4x4 area | Data Entry (two integers) | Vehicle sheet / GM | 4x4 gravity-well area upper-left col/row; no changes to actual targeting/canvas controls. |
| P1 | [`scripts/sheets/v2/vehicle-sheet/vehicle-stock-ammo-config-dialog.js:36`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/vehicle-sheet/vehicle-stock-ammo-config-dialog.js#L36) — Battery count certification | Data Entry (integer + reason) | Vehicle sheet / GM | Battery 2..6 identical weapons and rationale; do not infer from gunner count. |
| P1 | [`scripts/ui/shell/construction-designer-ui.js:47`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/construction-designer-ui.js#L47) — Custom starship design form | Specialized form/wizard | Existing Shipyard / Asset Bay | Name/frame/crew quality/multiple certified systems and live cost/legality preview; preserve existing service. |
| P0 | [`scripts/ui/shell/construction-designer-ui.js:89`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/construction-designer-ui.js#L89) — GM design review | Searchable choice + decision | GM Shipyard review | Select pending project and approve/reject/log days/complete, with status-specific available actions. |
| P1 | [`scripts/ui/shell/construction-designer-ui.js:119`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/construction-designer-ui.js#L119) — Ship construction projects | Choose One + contextual action | Shipyard project list | Select project for design check; keep conditional readiness and result messages. |
| P1 | [`scripts/ui/shell/construction-designer-ui.js:130`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/construction-designer-ui.js#L130) — Ship project name/value input | Data Entry (text / number) | Shipyard review | Follow-on reason or design days; remain subordinate to CustomVehicleConstructionService. |
| P1 | [`scripts/sheets/v2/vehicle-sheet/vehicle-shipyard-actions.js:147`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/vehicle-sheet/vehicle-shipyard-actions.js#L147) — Vehicle shipyard text/number values | Data Entry (reason, units, days) | Vehicle sheet / Shipyard | Use one typed-input pattern with scenario-specific validation; retain service dependencies. |
| P1 | [`scripts/sheets/v2/vehicle-sheet/vehicle-shipyard-actions.js:159`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/vehicle-sheet/vehicle-shipyard-actions.js#L159) — GM weapon mount certification | Specialized typed form | Vehicle sheet / GM | Mount key, firing arc, operator role, GM certification reason; never auto-certify. |
| P2 | [`scripts/engine/vehicles/vehicle-errata-migration-service.js:159`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/vehicles/vehicle-errata-migration-service.js#L159) — Vehicle errata migration selection | Choose Many + consequence review | Standalone GM maintenance app | Affected-vehicle checkboxes, per-ship shield attestation, source fingerprint revalidation; keep safety preview. |
| P1 | [`scripts/governance/ui/rebuild-orchestrator.js:60`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/governance/ui/rebuild-orchestrator.js#L60) — V2 issues/fix modal subclass | Specialist governance window | Existing rebuild UI | Keep issue tracker custom app; review native DialogV2 subclass chrome/style only. |
| P0 | [`scripts/governance/ui/rebuild-orchestrator.js:215`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/governance/ui/rebuild-orchestrator.js#L215) — Remove item from rebuild | Destructive Confirm | Inside rebuild modal | Remove item requires explicit approval; current bespoke Promise has no settled-on-close path. |
| P1 | [`scripts/governance/ui/slot-resolution-flow.js:159`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/governance/ui/slot-resolution-flow.js#L159) — Slot overflow resolution modal subclass | Choose Many + specialist resolution | Existing governance slot-resolution modal | Exact excess count per slot category, selection and revalidation; keep existing flow, review native subclass skin. |
| P1 | [`scripts/governance/enforcement/levelup-preflight-gate.js:67`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/governance/enforcement/levelup-preflight-gate.js#L67) — Cannot level up details | Inform + Fix Issues action | Progression blocking gate | Cannot Level Up is not affirmative consent; show violation count and optional launch RebuildOrchestrator. |
| P1 | [`scripts/apps/npc-template-importer.js:17`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/npc-template-importer.js#L17) — NPC template importer DialogV2 subclass | Specialist searchable browser | Existing NPC importer | Keep custom HBS category/template browser; review DialogV2 subclass frame, focus and stacking. |
| P1 | [`scripts/apps/npc-import-customization-wizard.js:14`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/npc-import-customization-wizard.js#L14) — NPC importer customization DialogV2 subclass | Specialized typed form/wizard | Existing NPC importer | Name, portrait and notes; keep custom HBS editor; review native frame, focus and picker trigger. |
| P0 | [`scripts/ui/shell/gm/GMApprovalOperationsService.js:303`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/gm/GMApprovalOperationsService.js#L303) — Authorize custom droid price | Consequence Review | GM Datapad in-screen | Approve declared droid cost with explicit GM-price authority; keep TransactionEngine transaction. |
| P0 | [`scripts/ui/shell/gm/GMApprovalOperationsService.js:844`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/gm/GMApprovalOperationsService.js#L844) — Approve custom droid build | Consequence Review | GM Datapad in-screen | Approve independently re-quoted droid build; preserve verification, ledger and purchase transaction. |
| P0 | [`scripts/engine/force/force-executor.js:1159`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/engine/force/force-executor.js#L1159) — Valor Defense/Force Point choice | Choose Many + optional spend | Standalone via UI port | Resist Force defense checkboxes or Valor target plus Force Point checkbox; preserve power contract and resource authority. |
| P1 | [`scripts/infrastructure/hooks/init-hooks.js:104`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/infrastructure/hooks/init-hooks.js#L104) — Weapon special rules question provider | Confirm with tri-state result | Standalone via registered question provider | Weapon special unknown fact: true/false/unanswered; close must stay null, not false/true. |
| P1 | [`scripts/apps/npc-import-customization-wizard.js:124`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/npc-import-customization-wizard.js#L124) — NPC portrait file picker | Media Picker | NPC import wizard | Replace picker presentation only; retain selected-path callback, preview and NPC import flow. |
| P1 | [`scripts/ui/shell/gm/controllers/GMBulletinSurfaceController.js:436`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/gm/controllers/GMBulletinSurfaceController.js#L436) — Bulletin image file picker | Media Picker | GM Datapad in-screen | Image selection inside bulletin editor; preserve input/change dispatch and media drop support. |
| P1 | [`scripts/sheets/v2/shared/PortraitUploadController.js:148`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/shared/PortraitUploadController.js#L148) — Actor portrait file picker on click | Media Picker | Actor sheet / shared portrait controller | Keep upload, permission, MIME checks and ActorEngine update; replace native browse surface only. |

### C4. Additional browser-native GM confirmations (5 newly found)
| Trigger | Type | Recommended host | What must be preserved |
|---|---|---|---|
| [`scripts/ui/shell/gm/controllers/GMFactionRelationshipSurfaceController.js:467`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/gm/controllers/GMFactionRelationshipSurfaceController.js#L467) | Destructive Confirm | GM Datapad in-screen | Delete faction contact; replace synchronous browser prompt with anchored async GM Datapad modal. |
| [`scripts/ui/shell/gm/controllers/GMFactionRelationshipSurfaceController.js:482`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/gm/controllers/GMFactionRelationshipSurfaceController.js#L482) | Destructive Confirm | GM Datapad in-screen | Delete faction registry; existing confirmGmDatapadModal call incorrectly supplies options without anchor and uses content rather than message. |
| [`scripts/ui/shell/gm/controllers/GMFactionRelationshipSurfaceController.js:523`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/gm/controllers/GMFactionRelationshipSurfaceController.js#L523) | Confirm | GM Datapad in-screen | Remove actor-faction relationship; preserve exact relationshipId and service authority. |
| [`scripts/ui/shell/gm/controllers/GMJobBoardSurfaceController.js:1156`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/gm/controllers/GMJobBoardSurfaceController.js#L1156) | Consequence Review | GM Datapad in-screen | Delete job objective; explain that future reward calculation changes. Retain HolonetMessengerService/threadAction. |
| [`scripts/ui/shell/gm/controllers/GMJobBoardSurfaceController.js:1242`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/gm/controllers/GMJobBoardSurfaceController.js#L1242) | Consequence Review | GM Datapad in-screen | Delete job faction-consequence row; existing applied history preserved; future calculations change. |

**Updated attachment-target subtotal:** 65 candidate native-opening source occurrences (60 original native + 5 `globalThis.confirm`). This subtotal excludes the 11 original cross-cutting findings and does **not** cover existing SWSE themed dialogs that merit contract convergence. No new runtime-reachability claim.
### C5. Already-custom dialog attachment points — converge behavior; do not rebuild
| Existing source | Current behavior | Generic reuse opportunity |
|---|---|---|
| [`scripts/apps/dialogs/swse-dialog-v2.js:108`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/dialogs/swse-dialog-v2.js#L108) | Common wait/confirm/prompt wrapper | Harden first; cancel/close not approval, callback errors cannot settle success; fix default marker. |
| [`scripts/utils/ui-ports.js:20`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/utils/ui-ports.js#L20) | Engine-facing `DialogPort` | Keep boundary; add typed primitives in port implementation only when consumers need them. |
| [`scripts/apps/choices/feat-choice-dialog.js:100`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/choices/feat-choice-dialog.js#L100) | Feat choice AppV2 | Reference for chooseOne with explicit settle/cancel and unique option keys. |
| [`scripts/apps/progression-framework/dialogs/background-choice-dialog.js:68`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/progression-framework/dialogs/background-choice-dialog.js#L68) | Background radio/checkbox AppV2 | Reference for chooseOne + chooseMany; current requiredCount is exact count, not generic min/max. |
| [`scripts/apps/allies/ally-assignment-modal.js:129`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/allies/ally-assignment-modal.js#L129) | Searchable, guarded actor assignment AppV2 | Reference for search/card/grouped decisions and open-instance deduplication. |
| [`scripts/sheets/v2/vehicle-sheet/vehicle-crew-assignment-controls.js:99`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/vehicle-sheet/vehicle-crew-assignment-controls.js#L99) | Crew actor prompt already uses SWSEDialogV2 | Replace only the select presentation with searchable choice after verifying crew UUID/eligibility logic. |
| [`scripts/apps/proficiency-selection-dialog.js:174`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/proficiency-selection-dialog.js#L174) | Category buttons inside custom dialog | Use common chooseOne and remove bespoke button resolution/inline CSS; ensure engine legality untouched. |
| [`scripts/sheets/v2/actor-sheet-base.js:595`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/actor-sheet-base.js#L595) | Reset Character destructive SWSE confirm | P0 regression target for shared wrapper fail-closed behavior. |
| [`scripts/apps/levelup/npc-levelup-entry.js:188`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/levelup/npc-levelup-entry.js#L188) | NPC statblock conversion and undo confirms | P0: several confirm calls omit `defaultYes:false`; all close paths must fail closed. |
| [`scripts/drag-drop/drop-handler.js:69`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/drag-drop/drop-handler.js#L69) | Apply NPC template confirm | P0: irreversible data replacement already uses custom wrapper with defaultYes omitted; test cancel/close. |
| [`scripts/apps/follower-creator.js:1186`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/follower-creator.js#L1186) | Delete Follower SWSE confirm | P0: existing destructive confirmation needs same repaired semantics; preserve follower mutation transaction. |
| [`scripts/governance/actor-engine/damage-condition-orchestration.js:286`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/governance/actor-engine/damage-condition-orchestration.js#L286) | Spend Force Point to avoid death/destruction | P0: explicitly passes `defaultYes:true`; close must not mean spend. |
| [`scripts/apps/force-tradition/force-tradition-picker.js:302`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/force-tradition/force-tradition-picker.js#L302) | Searchable primary plus adopted traditions | Strong chooseOne+chooseMany composition; keep multiple-tradition persisted semantics. |
| [`scripts/apps/customization/modification-v2-prompts.js:66`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/customization/modification-v2-prompts.js#L66) | Install/remove typed forms with GM rulings | Keep validation/readForm functions and service authority; share form/footer visuals. |
| [`scripts/sheets/v2/character-sheet/force-roll-dialog.js:365`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/character-sheet/force-roll-dialog.js#L365) | Force roll options as custom V2 dialog | Keep domain roll configuration; share chrome/theme only. |
| [`scripts/apps/progression-framework/steps/prophet-vision-decision.js:55`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/progression-framework/steps/prophet-vision-decision.js#L55) | Prophet choice with three distinct actions | Preserve explicit Keep Points / Sacrifice Point / Cancel; a null result blocks level-up. |
| [`scripts/sheets/v2/droid-actor-sheet.js:320`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/droid-actor-sheet.js#L320) | Inspect Conversion + other read-only prompts | Promote passive description-only prompts to Inform/Warning, not input prompts. |
| [`scripts/apps/levelup/npc-levelup-entry.js:313`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/levelup/npc-levelup-entry.js#L313) | Undo NPC level-up snapshot | Use same destructive review contract as NPC sheet snapshot revert. |
| [`scripts/components/combat-action-bar.js:384`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/components/combat-action-bar.js#L384) | Weapon selection SWSE prompt | Convert presentation to chooseOne using existing eligible weapons; preserve selected Item identity. |
| [`scripts/apps/force-alchemy/force-alchemy-workbench-app.js:62`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/apps/force-alchemy/force-alchemy-workbench-app.js#L62) | Alchemical consequence confirm | Keep detailed consequence preview and existing alchemy service. |
| [`scripts/ui/shell/gm/controllers/GMIntelSurfaceController.js:326`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/gm/controllers/GMIntelSurfaceController.js#L326) | In-Datapad Destroy Intel confirm | Valid reference call with pageElement anchor and `message`/`detail`/`tone` options. |
| [`scripts/ui/shell/gm/controllers/GMFactionRelationshipSurfaceController.js:482`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/gm/controllers/GMFactionRelationshipSurfaceController.js#L482) | Malformed Datapad confirm | Fix anchor and `message`; current call can render generic text or mount outside datapad. |
| [`scripts/ui/shell/ShellOverlayManager.js:44`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/ShellOverlayManager.js#L44) | Shell confirmation overlay API | Already exists but returns host rather than boolean; needs typed result integration and failure lifecycle. |
| [`scripts/ui/shell/ShellHost.js:1251`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/ui/shell/ShellHost.js#L1251) | Overlay confirm handler | Catches callback rejection then closes overlay anyway; safe failure should stay open / report. |
| [`scripts/sheets/v2/actor-sheet-base.js:558`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/sheets/v2/actor-sheet-base.js#L558) | Parallel overlay confirm handler | Swallows callback error and closes; align with shell host and prevent double-submit. |
| [`scripts/holonet/subsystems/holonet-notice-center-service.js:53`](https://github.com/docflowGM/foundryvtt-swse/blob/25052d6c576504ba014575c14cb973bb789054cb/scripts/holonet/subsystems/holonet-notice-center-service.js#L53) | Holonet notice VM | Retain for persisted in-world notices; not a generic transient toast adapter. |

### C6. Prioritized integration batches and test ownership
| Batch | First attachment candidates | Technical prerequisites and acceptance |
|---|---|---|
| **P0-A: outcome safety** | `SWSEDialogV2.confirm/wait/prompt`, `DialogPort`, player overlay adapter, GM modal helper, grapple missing-provider fallback | Distinguish yes/no/cancel/close/render-error/callback-error; no approval unless an explicit legal action is selected; no double commit. Test existing irreversible SWSE confirms as well as new ones. |
| **P0-B: destructive GM and gameplay** | GM Job Board objectives/consequences, Faction contact/registry/relationship, Skill Challenge delete, NPC/Droid reset/revert/self-destruct, Full Attack, Stay Up | Anchored in-Datapad modal; full-action and damage previews preserved; source/actor IDs unchanged; service calls once. |
| **P1-A: everyday binary actions** | Allies six confirmations; Edge of Exhaustion, grapple soft ruling, observation, species opt-in | Standardize label/danger and keyboard handling; preserve `true/false/null` only as specified by each provider. |
| **P1-B: structured selection & input** | Vehicle crew picker, proficiency choice, Malkite and poison, skills contextual item/terrain, team-feat counts, species numeric choices | Use Background/Feat/Ally patterns; never change generated valid options, result shape, count validation or V2 resolvers. |
| **P1-C: economic and specialized review** | Resale, Shipyard/vehicle GM certification, custom-droid approval, Tech Specialist, item workbench, Force maintenance | Fresh quote and transaction verification; GM-attested facts distinguish printed data; async failures keep user in review. |
| **P2: specialized/dormant/media** | Vehicle importer/designer, NPC wizard, errata bulk tool, rebuild/slot resolution, mobile onboarding, Repair Panel, lightsaber prompt; FilePicker surfaces | Keep live previews and wizard state; confirm reachability before dormant migration; separate media-picker engineering from simple dialogs. |

**Minimum tests to write or extend:** cancel via Cancel/X/Escape/backdrop, `rejectClose:false`, closed-window promise settlement, callback throw/reject, delayed async callback/double-click, wrong/removed actor, stale quote/selection, null/unanswered weapon special, default focus/keyboard and accessibility, correct in-Holopad z-order, no accidental duplicate engine mutation, player-vs-GM authority, deferred dynamic UI imports, both wide and narrow viewport, multiple themes, and no Canvas changes. Related existing tests include `tests/ui-ports.test.mjs`, `tests/gm-npc-assignment-modal.test.mjs`, `tests/skill-roll-dialog-base-authority.test.mjs` and `tests/attack-dialog-context-authority.test.mjs` (actual coverage must be inspected before extending them).

### C7. Verify before a Claude implementation pass
- The player shell `ShellOverlayManager.openConfirmation()` currently returns the host; use a new typed async adapter rather than treating that return value as the decision. `ShellHost` and `actor-sheet-base` overlay listeners both handle confirm/cancel; check whether they can double-bind on the same rendered sheet.
- `SWSEDialogV2.confirm()` currently resolves dismiss with `Boolean(defaultYes)`; this is a **confirmed dangerous behavior**, aggravated by callers omitting defaultYes and a Force Point rescue caller explicitly setting true.
- The GM modal helper takes `(anchor, options)` and **`message`**, not `{title, content}` alone. The Faction registry deletion call at `:482` fails that contract; two other Faction operations and two Job Board operations still use synchronous native browser confirms.
- GrappleStateEngine currently interprets `confirmed !== false`, permitting a null response; grapple-legality helper returns true if provider absent. Recheck semantics when moving to typed port.
- Foundry `DialogV2` subclass windows for NPC importer, rebuild, slot resolution are not necessarily default-looking; they contain substantial custom content. Prioritize review of styling and lifecycle instead of blindly replacing them with tiny generic boxes.
- No major app/engine migration is authorized here; this is an attachment and routing plan only. Verify live paths in Foundry V13 with player and GM accounts before declaring cutover complete.

**Decision:** Route to **six generic primitives** (Confirm, Choose One, Choose Many, Searchable Choice, Data Entry, Inform) and use **Consequence Review / Specialized Form** as compositions. Preserve three host adapters (standalone AppV2, player Holopad, GM Datapad) and domain-native validators. Start with safety, then real native callsites, then harmonize already-custom dialogs.
