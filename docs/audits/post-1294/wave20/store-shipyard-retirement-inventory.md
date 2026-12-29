# Store and Shipyard retirement inventory (owner decisions D1, D2, D3, D4)

Wave 20 round 2, agent b06. Investigation only: no production code, template, style or manifest was changed.
Evidence class: source inspection plus Architecture Context Graph query (static). Nothing here is FOUNDRY_TESTED. Worktree HEAD `bef3f2872`.
Related plan items: WP-32 (Store launcher consolidation, FC-021/042/049/073), WP-44 (vehicle purchase, FC-041), WP-21 (Shipyard to VehicleInstallationService, FC-031/079/125/126/135), WP-22 (published-vehicle save and hit point SSOT, FC-032/110/111). Plan and ledger were read only.

Protected boundary: `data/audits/phase-5c-ratchet/protected-combat-contracts.json` globs plus 227 hashed files. Files below marked **[PROTECTED]** must not be edited by the Store/Shipyard retirement PRs. `scripts/engine/store/**`, `scripts/apps/store/**`, `scripts/ui/shell/**`, `scripts/sheets/**`, `scripts/engine/customization/**`, `scripts/engine/vehicles/**` and `scripts/domain/vehicles/**` are NOT protected (checked against the manifest paths list: only `scripts/engine/combat/**`, `effects/modifiers/**`, `governance/actor-engine/**` and similar match).

---

## Part 1. D1: retire the standalone Store window

### 1.1 Key structural finding: `SWSEStore` is not only a window

`scripts/apps/store/store-main.js` (2066 lines, `class SWSEStore extends BaseSWSEAppV2`, id `swse-store`) is **also the headless catalog/cart model of the Holopad Store**. `StoreSurfaceService.getOrCreateInstance` (`scripts/ui/shell/StoreSurfaceService.js:577-600`) dynamically imports it, constructs one per actor, runs `_initialize()` and caches it; `StoreSurfaceController` and `StoreSurfaceService` then read `storeInventory`, `itemsById`, `cart` and call `store-checkout.js` functions on it. `store-checkout.js` (1082 lines) and `store-shared.js` (1230 lines) are shared by both UIs. So "delete the legacy Store" cannot mean deleting `store-main.js`. The retirement is: (a) stop rendering `SWSEStore` as a window (remove `open()`, `DEFAULT_OPTIONS.window`, `PARTS`, `_prepareContext`, `_onRender` bindings, `close()` callbacks, the AppV2 base), and (b) preferably extract the surviving model into a non-Application class (for example `StoreSession`/`StoreCatalogModel`) that the shell keeps using. Doing (a) without (b) leaves an ApplicationV2 subclass that is never rendered, which is misleading but safe; doing (b) is the cleaner end state. Either way this is a refactor of ~2000 lines and must be split (Part 1.7).

Graph: `store-main.js` is `reachable-static` (store-economy, presentation). Static importers outside `scripts/apps/store/`: `index.js:14`, `scripts/infrastructure/hooks/store-sheet-hooks.js:10`, `actor-sidebar-controls.js:15`, `scripts/sheets/v2/character-like-sheet.js:39` (import only, never called: dead import, see 1.2), `scripts/sheets/v2/npc/follower-sheet-parity.js:7`; dynamic: `StoreSurfaceService.js:589`, `confirm-step.js:570`, `vehicle-ammunition-shortcuts.js:40`.

### 1.2 Entry points to the legacy window (all callers of `SWSEStore.open` or `new SWSEStore`)

| # | Entry point | File:line | Who sees it | Disposition |
|---|---|---|---|---|
| E1 | Follower/NPC sheet Gear-tab "Store" button (`data-action="open-follower-store"`, injected DOM button) | `scripts/sheets/v2/npc/follower-sheet-parity.js:326-343` (`SWSEStore.open(sheet.actor,{entryOrigin:'follower-npc-gear',onCheckoutComplete,onClose})`) | Owner follower report; FC-042/FC-073 | Reroute to `ShellRouter.openSurface(actor,'store')`. Callbacks only re-render the sheet: replace with the shell's own refresh. **Primary WP-32 target.** |
| E2 | Header control "Store" with no actor / non-character actor | `scripts/infrastructure/hooks/store-sheet-hooks.js:28` (`SWSEStore.open()` fallback). The control is only pushed for `actor.type==='character'` (line 40), so the fallback branch is unreachable today | none | Remove the fallback; keep the character route |
| E3 | Sidebar action-bar/header "Store" with no character (generic store) | `scripts/infrastructure/hooks/actor-sidebar-controls.js:72` (`SWSEStore.open()`); `visible: !actor \|\| actor.type==='character'` at ~line 400 | GMs and players with no sheet open (FC-049) | Needs a no-actor rule (Q-S2 below): GM -> GM Datapad store surface or actor chooser; player -> use their assigned character or a notice. The Holopad Store has no no-actor mode (`StoreSurfaceService.buildViewModel` returns `error:'No actor selected'`, line ~701) |
| E4 | `game.swse.openStore` global | `index.js:299` `actor => SWSEStore.open(actor ?? null)` (import at `index.js:14`) | macros, console | Reimplement as `ShellRouter.openSurface(actor,'store')`; keep the name (API surface), change the body |
| E5 | Chargen/level-up Confirm step "Open Shop" (`enter-store`) | `scripts/apps/progression-framework/steps/confirm-step.js:566-600` `enterStore()`: opens `SWSEStore.open(actor,{closeAfterCheckout:true,...onClose})` and returns a Promise that resolves on close | every new character; templates `summary-business-details.hbs:32`, `confirm-work-surface.hbs:403,408` | **Hardest.** The progression shell is itself the active surface; `ShellRouter.openSurface(actor,'store')` would replace it. Needs an overlay/return-surface design (Q-S3). Do not retire until designed. |
| E6 | Vehicle sheet "Buy Ammunition/Fuel/Supplies" shortcuts | `scripts/sheets/v2/vehicle-sheet/vehicle-ammunition-shortcuts.js:32-41` -> `Store.open(payer,{vehicleAmmunition:{...}})`; wired from `vehicle-actor-sheet.js:15,591` | ship owners | **Parity gap**: the Holopad Store has no vehicle-ammunition view (1.3 G1). Cannot reroute before the view is ported. |
| E7 | `/shop` chat command | declared `scripts/commands/command-definitions.js:73` (authority `StoreEngine`); **no handler exists anywhere** (`grep` over `scripts/commands`) | players | Dead declaration. Either hide (D8 decision 8: 12 unavailable commands) or route to E4. Not a window launch today. |

Already routed to the Holopad Store (no action): sheet `cmd-store` button (`character-like-sheet.js:3279-3284`, `ShellRouter.openSurface(this.actor,'store')`), header control for characters (`store-sheet-hooks.js:21`), sidebar control for characters (`actor-sidebar-controls.js:62`), Home tiles (`HomeSurfaceService.js:871,978`), HoloNet notices (`ShellHost.js:810`).

`character-like-sheet.js:39` imports `SWSEStore` and `initiateResale` but only `initiateResale` is used (the symbol `SWSEStore` appears once, at the import): dead import, safe to drop in the first PR. `ShellHost.js:507` imports `resale-ui.js` (resale UI), which is NOT part of the window and must stay.

### 1.3 Parity gap table: what the legacy window does that the Holopad Store does not

Compared `templates/apps/store/store-card-grid.hbs` data-actions and `store-main.js` handlers against `templates/shell/partials/surface-store.hbs` and `StoreSurfaceController.js`.

| # | Capability | Legacy evidence | Holopad evidence | Gap? |
|---|---|---|---|---|
| G1 | **Vehicle ammunition / fuel / supplies purchase view** (`currentView='vehicle-ammunition'`, `show-vehicle-ammunition`, `vehicle-ammo-confirm/cancel`, Party Fund request path) | `store-vehicle-ammunition.js` (init/view/confirm/bind, imported at `store-main.js:69`, rendered `store-card-grid.hbs:36,50+`) | `grep -i ammunition` over `templates/shell` and `scripts/ui/shell/Store*` returns nothing. GM approvals side exists (`GMApprovalsSurfaceService.js:650+`, `GMApprovalOperationsService.js:598+`) but not the buyer UI | **YES. Blocks E6.** The business logic is already in `VehicleAmmunitionPurchaseService` and `VehicleLogisticsService`; only the view/controller must be ported. |
| G2 | Stage a customized item into the cart ("Customize" in product detail; `openItemCustomization(...mode:'store-stage',applyMode:'stage-to-cart')`) | `store-main.js:1457-1474`; workbench side `item-customization-workbench.js:427,857,862` | No `customize` action in `surface-store.hbs` | **YES.** Feature loss unless ported or explicitly retired. Owner decision needed (Q-S4): this is a feature, not a launcher. |
| G3 | "Save for later" | `store-main.js:1476-1495` writes `flags.foundryvtt-swse.storeSavedForLater` via `ActorEngine.updateActorFlags` | none | **Write-only**: no reader of `storeSavedForLater` exists anywhere in `scripts/` (grep). The legacy button stores data nothing shows. Treat as unfinished feature (D8 decision 8) not as loss; record, do not port. |
| G4 | Completion callbacks (`onCheckoutComplete`, `onClose`, `closeAfterCheckout`) used by E1, E5, E6 | `store-main.js:179-181,207-245` | Shell instance is created with `onCheckoutComplete:null,onClose:null` (`StoreSurfaceService.js:593-595`) | Needed by E5 (resolve a Promise on close) and E1/E6 (sheet refresh). Replaced by shell surface events/return-surface for E1/E6; E5 needs design |
| G5 | Purchase history tab | `show-history`, `store-main.js:408-482` | `surface-store.hbs:674-695` same projection | no gap |
| G6 | Browse/filter/cart/checkout/droid and vehicle "build from scratch" | `store-main.js` | `store-build-from-scratch`, cart, checkout actions in `surface-store.hbs` (lines 274,280,449-478), `StoreSurfaceController` | no gap (shared `store-checkout.js`) |
| G7 | Resale | `resale-ui.js` | `ShellHost.js:507` imports same | shared, no gap |
| G8 | Window shell: resizable 1200x800, escape key, standalone | `DEFAULT_OPTIONS.window` (V13 ignores `window.width/height`, FC-073) | n/a | intentionally dropped |
| G9 | No-actor browse (GM or player with no character) | `SWSEStore.open()` | `buildViewModel` -> `error:'No actor selected'` | Policy gap, FC-049 says checkout without an actor already refuses (`tests/store-checkout-no-actor-fc049.test.mjs`, executes production `checkout`). Browse-only mode is a product question (Q-S2). |

### 1.4 Dead vs referenced (whole legacy surface)

| Artifact | Referenced by | Verdict |
|---|---|---|
| `scripts/apps/store/store-main.js` | shell model (live), E1-E6, `index.js` | **Referenced (shared model).** Split, do not delete |
| `store-checkout.js`, `store-shared.js`, `store-description-resolver.js`, `store-glyph-map.js`, `review-thread-assembler.js`, `store-card-interactions.js`, `dialogue/rendarr-dialogue.js`, `resale-ui.js` | shell and/or `store-main.js` | Shared, keep until `store-main.js` split is done. `store-card-interactions.js` and `review-thread-assembler.js` are only imported by `store-main.js` (window card float/expand and review threads): verify the shell does not use them (graph says reachable only through `store-main`) -> **candidates for removal in the window-removal PR**, subject to audit per orphan policy |
| `store-splash.js` | shell: `StoreSurfaceController.js:24` imports `initRendarrStoreSplash` | Keep. Contains `SWSEStoreSplashV2` (window class) used by legacy path only: check before trimming |
| `store-vehicle-ammunition.js` | `store-main.js:69` only | Port (G1) then retire with the window |
| `templates/apps/store/store-card-grid.hbs` | `SWSEStore.PARTS` only | Legacy window template -> delete with the window |
| `templates/apps/store/store.hbs` (993 lines) | nothing; only `scripts/validate-store.mjs:289` ("dead file audit") | Already orphan |
| `templates/apps/store/store-splash.hbs` | `load-templates.js:334`; `surface-store.hbs:39` comment says deliberately bypassed | Shell-adjacent; leave (separate decision) |
| `styles/apps/store.css`, `styles/apps/store-cards.css` | nothing loads them (`system.json` styles list has neither; `validate-store.mjs:287-288` lists them as dead) | Already orphan; `STORE_VISUAL_CONTRACT.md:115` documents `store-cards.css` |
| `styles/apps/store-card-grid.css` (896 lines) | `system.json:126` (loaded) | Styles the legacy window **but** its class names (`.store-card`, `.store-tab`, `.history-*`, `.checkout-ledger-row`, `.detail-section`, `.nav-count`) also appear in shell templates/JS (`StoreSurfaceController.js:242,540` selects `.store-card`; `surface-store.hbs` uses `store-tab`). Do a class-by-class usage diff before deleting; this is the main CSS-regression risk |
| `styles/system/app-responsive-store.css`, `store-surface.css`, `store-splash.css` | shell (`shell-responsive-observer.js:28`, `system.json:131-132`) | Shell styles: keep |
| `scripts/validate-store.mjs` | manual validator; paths at lines 61,122,144,200,289-290 | Update, do not leave stale |
| `tools/check-appv2-declarations.mjs:36` | `'size::scripts/apps/store/store-main.js::SWSEStore'` allowlist ("FC-073 ... deferred to D8") | Remove the exception in the same PR that removes the window; otherwise the gate fails or hides |
| `docs/.../STORE_VISUAL_CONTRACT.md`, `VISUAL_CONSISTENCY_AUDIT.md` (in `scripts/apps/store/`) | docs | Preserve (audit documents), update status |
| Settings: `storeSkipLoadingOverlay` (`core/settings.js:631`) | read only by `store-main.js:172` | Dead after window removal; follow settings-retirement rule (keep registration one release to avoid orphan world-setting warnings, or remove with note) |
| Hooks: `getHeaderControlsApplicationV2` (`store-sheet-hooks.js`, registered `ui-hooks.js:23,69`), sidebar controls | live for the character route | Keep; delete only the fallback branches |
| Chat: `store-receipt-chat.js`, receipt template | shell and window | Shared |
| i18n `SWSE.Store.*` keys (`lang/en.json:187,317,3507`) | shared with `store-checkout.js` | Keep |
| Preload (`load-templates.js`) | has `store-splash.hbs`, `surface-store.hbs`, `chat/store-receipt.hbs`; does NOT list `store-card-grid.hbs`/`store.hbs` | Nothing to remove from preload for the window |
| `system.json` | only `styles/apps/store-card-grid.css` (line 126) | See CSS row |
| Macros/globals | `game.swse.openStore` (E4) only; no macro compendium entry found | Reimplement, do not remove |
| Tests referencing `store-main.js`/`SWSEStore` | `tests/vehicle-universal-phase4e-p52-ammunition-shortcuts.test.mjs:122-131` (stubs `SWSEStore.open`), `store-v2-s8-architecture.test.mjs`, `store-v2-s8-query.test.mjs`, `store-v2-purchase-integrity.test.mjs`, `store-v2-s2-*`, `store-v2-droid-construction.test.mjs`, `store-v2-s9-resale-authority.test.mjs`, `vehicle-universal-phase4e-p0/p3/p5*`, `store-catalog-foundry-index-identity.test.mjs`, `architecture-combat-authority.test.mjs`, `store-checkout-no-actor-fc049.test.mjs` | Most touch `store-checkout.js`/engine, not the window; each must be re-read when its target moves. Source-string architecture tests (`store-v2-s8-*`) pin file lists and need updating with the PR |
| GM Store Dashboard (`scripts/apps/gm-store-dashboard.js`, `gm-store-dashboard.hbs/css`) | settings menu `core/settings.js:498-507` ("Open Store Dashboard"), sidebar button `actor-sidebar-controls.js:331,428` (the click handler already opens `GMDatapad.open('store')`, line ~55-65 `onClickGMDashboard`); tests `ti4c0-g21`, `ti4c0-g24` | **Adjacent, separate legacy window.** The decision says "standalone Store"; the GM dashboard is a GM tool with its own tests and a live settings-menu entry. Not retired by D1 as worded. Record as Q-S5. |

### 1.5 Blast radius and protected dependencies (Store)

- No Store UI file is protected. `store-checkout.js` -> `StoreEngine.purchase` -> `TransactionEngine`/`ActorEngine.applyMutationPlan` (ActorEngine is protected, only called, never edited).
- Transaction paths are shared, not duplicated: both UIs call the same `checkout()`; deleting the window removes no commerce authority. WP-23 (transaction integrity, PR 1314 design-only) concerns `credit-settlements.js` etc., which the retirement does not touch.
- Highest risk: E5 (progression Confirm step), E6 (ship ammunition), CSS class collisions, and the `StoreSurfaceService` instance cache depending on `SWSEStore` constructor/`_initialize` behavior.

### 1.6 D2 (players buy ships with the character's credits)

Current state on main (source): vehicles are purchasable through the one shared checkout. `addVehicleToCart` (`store-checkout.js:171-207`) requires `isStoreItemPurchasable` and a positive `finalCostNew|Used`; `createVehiclePlans` (`:617-677`) resolves the canonical published source by exact `sourceEntryKey`, re-evaluates `evaluateVehicleMerchantPurchase`, builds `VehicleFactory.buildMutationPlan`, and stages the plans **before** debiting; `StoreEngine.purchase` -> `TransactionEngine` charges `actor` (the buyer) and delivers via `itemGrantCallback`; ownership is applied by `StoreAcquisitionService.buildActorOwnership(ownerActor,...)` (`acquisition-service.js:103,163,275`). The payer is therefore already the purchasing character, not the Party Fund (D2 satisfied for the credit source by construction). Ship Party-Fund purchases do not exist for vehicles themselves (Party Fund appears only for vehicle ammunition/logistics).

What D2 still requires and where it is blocked:
- **FC-041 (why vehicles appear unbuyable) remains UNEXPLAINED**: refusal is `isValidVehicleConditionCost(finalCost)` false for missing published new/used price (price-state rules in `vehicle-store-eligibility.js`: `PRICE_NOT_STATED_IN_SOURCE`, `USED_PRICE_NOT_PUBLISHED`, etc.) or a policy refusal, both reported with a generic `VehicleCannotPurchase` warning. Cheapest unprotected fix: surface the refusal reason (`evaluateVehiclePurchase` already returns reason codes) in the warning, then diagnose with real pack data (offline: iterate the 429 published ships through `buildCanonicalVehicleCostRecord` -> `resolveVehicleStoreCosts` and count purchasable per condition). Executable offline, no protected file.
- **Player-initiated execution is gated on WP-41 and WP-23.** Source reading: a player cannot create an Actor document (the delivered vehicle is an Actor create plus ownership update); how that is relayed is exactly the WP-41 trust/relay question. Nothing in this inventory implements it. "No credits deducted unless the purchase can be durably completed or recovered" is the WP-23 requirement; today staging-before-debit protects only the validation half, and `restoreVerified` is whole-actor (`agent20-transaction-dependency-map.md`, FC-070/FC-106).
- GM-initiated vehicle purchase through the Holopad Store is not gated by WP-41 (GM can create actors) and is the shape the "GM half does not wait" note in the plan describes.
- Proposed (not authorized) test: executed offline test that a GM checkout of one priced published ship debits exactly the buyer, creates exactly one canonical vehicle with the buyer as recorded owner, and that an unpriced ship is refused before any debit.

### 1.7 Proposed order of Store PRs (each small, unprotected; reroute before delete)

1. **S-1 Reroute simple launchers + visible reasons (WP-32 core).** E1 follower Gear button -> `ShellRouter.openSurface`; E4 `game.swse.openStore` -> shell route (actor required; no-actor per Q-S2); remove E2 unreachable fallback and the dead `SWSEStore` import in `character-like-sheet.js`. Tests: executed offline handler tests asserting `SWSEStore.open` is not called. Leaves E3, E5, E6 on the window.
2. **S-2 Port vehicle ammunition view to the Holopad Store** (G1) as a shell surface section reusing `VehicleAmmunitionPurchaseService`/`VehicleLogisticsService`; then reroute E6; update `p52` test.
3. **S-3 No-actor policy (E3) after Q-S2** (GM -> GM Datapad store / actor chooser; player -> notice or their character).
4. **S-4 Progression Confirm-step store (E5)** after Q-S3 design (return-to-progression). May be the longest pole; only this keeps the window alive for characters creation.
5. **S-5 Retire the window**: remove `SWSEStore.open`/window options/PARTS/`_prepareContext`/`_onRender`, delete `store-card-grid.hbs`, `store.hbs`, orphan `store.css`/`store-cards.css`, trim/verify `store-card-grid.css` by class diff, remove the `check-appv2-declarations` exception, update `validate-store.mjs` and source-string tests. Optionally extract the model class (S-6).
6. **S-6 Extract headless `StoreSession` model** (rename, no behavior change) and delete the AppV2 base from it.
Owner approval for deletions (CLAUDE.md orphan policy): S-5 and S-6 are destructive and need the explicit go-ahead; D1 is the owner decision but the orphan-preservation policy still asks for approval before destructive cleanup.

Recommended first PR: **S-1** (below, files).

---

## Part 2. D3: retire the legacy Shipyard (`VehicleCustomizationEngine` path)

### 2.1 What "legacy Shipyard" is on main

- Engine: `scripts/engine/customization/vehicle-customization-engine.js` (363 lines): `getNormalizedVehicleProfile`, `getVehicleCustomizationState`, `previewVehicleCustomization`, `applyVehicleCustomization`. Prices and applies `VEHICLE_SYSTEM_DEFINITIONS` into `system.installedSystems` through `TransactionEngine.executeAssetCustomizationTransaction` with `payerAuthorization`.
- UI: the **Shipyard mode of the Customization Bay**: `CustomizationBayApp` (`scripts/apps/customization/customization-bay-app.js`, `MODE.SHIPYARD`, `#buildVehicleContext` at 584-650, apply at ~1148) rendered inline by `CustomizationSurfaceAdapter` (`bayMode:'shipyard'`) and `ShellSurfaceRegistry.js:366`. The same app also serves the **Droid Garage**, so only the vehicle branch retires; the app, adapter and droid engine stay.
- Entry points that reach it: vehicle sheet `customize-vehicle` button (`vehicle-actor-sheet.js:593-607`), Asset Bay "Modify in Shipyard" (`ShellHost.js:475-500`, `AssetBaySurfaceService.js` `modifyLabel`), Home tile `id:'shipyard'` (`HomeSurfaceService.js:774-778,1029`), `scripts/applications/vehicle/vehicle-customization-router.js` (referenced by `ShellHost.js`).
- Canonical replacement: `VehicleInstallationService` (`scripts/engine/vehicles/vehicle-installation-service.js`, 451 lines: jobs, work-days, checks, GM complete/instant install, uninstall, ammunition, sealed ledger `vehicle-installation-ledger.js`, EP budget, owner/payer authorization) with its UI in the **vehicle sheet's own Shipyard panel** (`vehicle-shipyard-actions.js` `bindShipyardActions`, bound `vehicle-actor-sheet.js:590`; catalog loaded `:131`). Custom-hull construction uses `CustomVehicleConstructionService` + `construction-designer-ui.js` (also calls `VehicleInstallationService.loadCatalog`).

### 2.2 Why the legacy path is already dead for most ships and ineffective for the rest

- `canonicalBlock()` (`vehicle-customization-engine.js:40-48`) refuses every published (`canonical`/`invalid-canonical`) vehicle with `VEHICLE_CUSTOMIZATION_CANONICAL_REQUIRES_INSTALLATION_SERVICE` (this is FC-031). `VehicleInstallationService.#source` accepts only `canonical` (`:80-86`). So the Shipyard screen of the Bay is dead for every published ship, and the working canonical panel sits on the sheet.
- For the remaining kinds (`custom`, `scratch`, no source claim): the legacy engine writes `system.installedSystems`, but `ModifierEngine`'s `vehicle-mods` collector is registered `awaited:false` (`ModifierEngine.js:44` comment: "legacy installedSystems modifiers never apply") **[PROTECTED]**, and `legacyInstalledSystemsMayModify` (`vehicle-legacy-modifier-gate.js`) is the only remaining consumer gate. So on those hulls the legacy Shipyard charges credits and records a system whose statistics do not apply (this is FC-126). Re-verify with the existing pinned test (`tests/modifier-engine-source-registry.test.mjs`) before relying on this statement.
- `UpgradeService` already refuses vehicles (`:148` comment, `:643-646` `VEHICLE_WORKSHOP_REFUSAL`, N-01). `UpgradeService.js:15,287` still imports and calls `VehicleCustomizationEngine.getVehicleCustomizationState` in a branch for `sourceType==='vehicle-actor'`, but `UpgradeService` never emits such records (comment at `:148`), so that call is unreachable: dead import.

### 2.3 Exact callers of `VehicleCustomizationEngine`

| Caller | File:line | Live? |
|---|---|---|
| Bay vehicle context (profile/state/preview) | `customization-bay-app.js:587,588,607` | live when the Bay is opened on a vehicle, but yields a blocked-state for published ships |
| Bay apply | `customization-bay-app.js:1148` | live for custom/scratch only |
| `UpgradeService` state | `UpgradeService.js:15,287` | dead branch |
| docs/comments | `upgrade-catalog.js:92`, `customization-bay-app.js:10,220,658` | n/a |
| Tests pinning the engine | `customization-bay-foundation-contract.test.mjs` (lines 125-229, 394), `vehicle-postcondition.test.mjs:25-65` (legacy lane charged-but-unpersisted restore), `vehicle-universal-phase4e-p2-installation-ledger.test.mjs:203` (evals the engine source) | must be retired or rewritten together with the engine |

### 2.4 Parity gap table (legacy Shipyard vs canonical Shipyard)

| # | Capability | Legacy | Canonical | Gap |
|---|---|---|---|---|
| H1 | Published ships | refused (FC-031) | `VehicleInstallationService` | none (canonical wins) |
| H2 | Custom (rules-legal, sealed `vehicleConstruction`) hulls | refused? `classifyVehicleActorSource` -> `custom`; legacy engine proceeds unless `canonical` | sealed installation authority via `getEffectiveVehicleDerived`; construction designer | legacy path should not apply; canonical covers (verify `#source` accepts only `canonical`, so custom hulls get installs only via construction service) -> **check** |
| H3 | GM-created homebrew/`scratch` hulls with `installedSystems` | add/remove, priced from `VEHICLE_SYSTEM_DEFINITIONS`, charged | not supported (`VEHICLE_NOT_SOURCE_BACKED:custom`) | **Yes functionally**, but effects never applied (2.2). Owner confirmation needed (Q-H1): retiring means GM-homebrew hulls can no longer be "modified" through the Shipyard; they can be edited directly by the GM. |
| H4 | Remove / refund | remove with resale (50% default `resaleMultiplier`, invented value: cannot be preserved without a source) | `uninstall` with ledger; legacy refunds were never source-backed (FC-135) | n/a (legacy values uncertified) |
| H5 | Jobs, work-days, skill checks, EP budget, nonstandard determination, GM complete | none | yes (`startJob`, `logWorkDays`, `recordCheck`, `gmCompleteJob`, `gmInstantInstall`) | canonical superset |
| H6 | Payer authorization | `authorizePayer`/`payerAuditRecord` | `#ownerAssociated` + `resolveAssetOwner` | equivalent |
| H7 | Entry through Asset Bay / Home "Shipyard" tile / sheet button as an *inline holopad surface* | yes (customization surface) | **no inline holopad surface**: the canonical Shipyard UI exists only as a panel in the vehicle's own sheet | **Yes, UI-level**: after retirement the Asset Bay "Modify in Shipyard" and Home tile need a new target (open the vehicle sheet at its Shipyard panel, or a new inline surface that reuses `bindShipyardActions`). Reroute design needed (Q-H2). |
| H8 | `nonstandard` determination prompt (FC-079) | n/a | sheet panel calls service without supplying it | existing canonical gap, tracked under WP-21 (not caused by retirement) |
| H9 | Consumers of `VEHICLE_SYSTEM_DEFINITIONS` / `vehicle-slot-governance.js` | engine + `ModifierEngine` **[PROTECTED]** | n/a | **Do not delete** `vehicle-system-definitions.js`/`vehicle-slot-governance.js`: `ModifierEngine.js:1781` imports the definitions lazily |

### 2.5 Whole-surface retirement order

1. **Reroute first (no deletion):** repoint the three entry points (sheet `customize-vehicle`, Asset Bay `modify` for `targetActor.type==='vehicle'`, Home tile `shipyard`) to the canonical Shipyard (vehicle sheet Shipyard panel) via `ShellRouter.openSurface(vehicle,'sheet')` plus a scroll/anchor to the panel, preserving `returnSurface:'asset-bay'`. Pin with executed handler tests.
2. **Stop the legacy execution path:** in `CustomizationBayApp` make Shipyard mode non-executing (read-only notice linking to the canonical panel), remove `applyVehicleCustomization` call at `:1148`. Keep the droid Garage path untouched.
3. **Delete** `vehicle-customization-engine.js`, the `#buildVehicleContext` branch and `MODE.SHIPYARD` plumbing in the Bay and `CustomizationSurfaceAdapter`/`ShellSurfaceRegistry` shipyard-customization wiring, the dead `UpgradeService` branch/import, `vehicle-customization-router.js` if unreferenced after step 1, and the three legacy-engine tests (replace with tests that assert the retired entry points route to the canonical panel). Templates: `templates/apps/customization/partials/*` vehicle sections (verify per partial; shared with droid), styles (`styles/apps/*customization*` vehicle classes), `app-responsive-customization-bay.css` (shared). Orphan policy: requires owner approval for the deletion step.
4. Stored legacy data: worlds may hold `system.installedSystems` entries and `owned-customization` ledger records written by the legacy engine (FC-126 recorded charge records). Retire the **writer**, leave stored data readable (the `legacyInstalledSystemsMayModify` gate stays). Do not migrate/delete stored entries without a decision (Q-H3).

### 2.6 Blast radius (Shipyard)

Unprotected: all Bay/adapter/registry/UI files, `vehicle-customization-engine.js`, tests. Protected and untouched: `ModifierEngine` (reads definitions), `threshold-engine`, `damage-condition-orchestration` etc. `TransactionEngine.executeAssetCustomizationTransaction` stays (droid Garage, Workbench use it). The risk is the Asset Bay/Home route behavior and the shell `returnSurface` flow, not data.

---

## Part 3. D4: ship HP canonical ownership (current state)

Decision: the ship's canonical system data owns current and max HP; published statblock values are immutable reference only; all changes through canonical mutation authorities.

### 3.1 Canonical field

`system.hp.{value,max,temp}` is the schema field (`template.json:444-448`, default 100/100) and the combat-damage field: `DamageEngine`/`ActorEngine.applyDamage` -> `SchemaAdapters.setHPUpdate` write only `system.hp.value` (`damage-condition-orchestration.js:66,386`; confirmed by the comment block `vehicle-derived-builder.js:50-72`). `system.hull.*` is NOT in the schema; it is an import-time legacy mirror.

### 3.2 Writers of ship current/max HP

| Writer | File:line | Field | Via authority? | Verdict |
|---|---|---|---|---|
| Combat damage | `damage-condition-orchestration.js:66,386` **[PROTECTED]** | `system.hp.value` | ActorEngine | canonical |
| Sheet edit (published ship) | `vehicle-edit-form-contract.js:31` (`system.hp.value`, numeric coercion fixed for FC-032, see `FC-032-published-vehicle-hp-drift.md`) | `system.hp.value` | `_onSubmitVehicleActorForm` -> ActorEngine, guarded by `guardVehicleProvenance` | canonical |
| Sheet edit (custom/homebrew ship) | `vehicle-edit-form-contract.js:14` (`system.hull.value`, `system.hull.max`); template `vehicle-sheet-content.hbs:309-310` | `system.hull.*` | via ActorEngine | **competing field**: displayed value comes from `hp ?? hull` (`vehicle-context-builder.js:392,568`) and derived reads `hp` first, so editing "Hull" has **no effect** while `system.hp` exists (always, schema default). Header comment of the contract admits the fork is "an open engineering decision" |
| Death-prevention rule | `threshold-engine.js:659` **[PROTECTED]** (`hpField = isVehicle ? 'system.hull.value' : 'system.hp.value'`) | `system.hull.value` | ActorEngine.updateActor | **competing writer**: writes the stale mirror, so the ship is not actually dropped to 0 HP. Needs amendment |
| Last Grasp eligibility | `threshold-engine.js:510` **[PROTECTED]** reads `vehicle.system.hull.value` | reader | n/a | **reads the stale mirror** (hull never changes in combat), so "ship at 0 hull" is never true except for hulls edited by hand: rule effectively dead for vehicles. Needs amendment |
| Commander "Battle Analysis" | `enhanced-commander.js:226` **[PROTECTED]** reads `system.hull` for chat text | reader | n/a | displays stale hull. Needs amendment |
| Vehicle factory (custom/stock builds) | `vehicle-factory.js:326` writes both `hp` and `hull` identical; `:444` writes `hull` only from a template (custom path) | create-time | MutationPlan | creates the mirror; the `:444` branch creates ships with `hull` but template-default `hp` 100/100 -> mismatch -> **must also write `hp`** |
| Import normalizer | `vehicle-import-normalizer.js:124-141,699-701` | writes both | import path | creates mirror deliberately ("preserve legacy hull") |
| Drop handler vehicle template | `drop-handler.js:462` `'system.hull': template.system.hull \|\| 0` | **writes a number to an object field** | `globalThis.SWSE.ActorEngine.updateActor` | latent bug: replaces `system.hull` object with a number (or 0); also never touches `hp`. Unprotected |
| Published-ship creation guard | `vehicle-runtime-contract.js:199-203` (`PUBLISHED_HP_DRIFT`: `hp.max` must equal printed, `hp.value` in 0..max) | validation | preUpdate guard | canonical enforcement of "published max immutable" |

### 3.3 Readers and where the published statblock competes

- `vehicle-derived-builder.js:198-203`: `coerceVehicleHp` (hp > hull > nothing) then `if (published?.hpMax != null) hp.max = published.hpMax` (`getEffectiveVehicleDerived` -> `durability.hitPoints`, `vehicle-published-derived.js:32,102`). So **derived max HP for a published ship comes from the immutable statblock record, not from `system.hp.max`**; for published ships the two are forced equal by the runtime contract (so no visible conflict), but the derived builder is where a future "ship HP is modifiable" decision (D4: runtime data owns max) would conflict (a modification that raises max HP would be overridden every `prepareData`). Per D4 the derived max should read the canonical field and the statblock be used only to seed/validate. Unprotected file (`scripts/actors/v2/vehicle-derived-builder.js`, not in the manifest; `DerivedCalculator` is protected, the vehicle builder is a separate file; verify its hash is not listed).
- `vehicle-context-builder.js:392,568` (`system.hp ?? system.hull`), `HomeSurfaceService.js:397-398,751-752,1230-1231,1341-1342` (`hp` -> `hitPoints` -> `hull` chains), `healing-emitter.js:69`, `ship-emitter.js:43` (watches `hp.*`), `GMBulletinSurfaceService`/`GMWorkspaceSurfaceService` (`hp`). All prefer `hp`; the `hull` fallbacks are redundant fallbacks that hide mismatches.
- `vehicle-runtime-contract.js:309` `current.hitPoints = copy(sys.hp)` alongside `published` (read-only published projection): the model D4 asks for already exists for published ships.

### 3.4 Minimal fixes

Unprotected (can be done now, executed offline tests):
1. **Edit form**: for non-canonical ships map the editable "Hull current/max" inputs to `system.hp.value/max` (template `vehicle-sheet-content.hbs:309-310` and `VEHICLE_WRITABLE_EXACT`), keep `system.hull.*` accepted-but-ignored or drop it. Test: the sheet submit changes `derived.hp`.
2. `vehicle-factory.js:444` write `hp` with `hull`; `drop-handler.js:462` write `system.hp` instead of numeric `system.hull`.
3. `vehicle-derived-builder.js`: stop overriding `hp.max` from the statblock once a canonical max exists (seed-only), only if D4's "max may change by modification" is confirmed; otherwise leave (published max is already enforced equal). Needs the Q-D4 answer below.
4. Add a GM-visible/diagnostic test that fails if `hull` and `hp` diverge on a created ship (guard against drift).
Needs a protected-file amendment (document only, do not edit): `threshold-engine.js:510` (Last Grasp reads `hull.value`), `:659` (death prevention writes `hull.value`), `enhanced-commander.js:226` (display). Proposed amendment: replace all three with `system.hp.value`/`system.hp.max` (single-line changes), plus tests. No new rules involved, but protected hashes and the combat invariant goldens must be re-baselined by the owner.

Not needed: any change to `ActorEngine`, `DerivedCalculator`, `ModifierEngine`.

---

## Part 4. Questions and proposed register entries (no rulings assumed)

- **Q-S1 (engineering, not rules)**: split `SWSEStore` model from the window (S-6) or keep an unrendered AppV2 subclass. Recommend split; owner may choose.
- **Q-S2 (product)**: what do the sidebar "Store" button and `game.swse.openStore(null)` do with no character (GM, or player with no assigned character)? Options supported by source: GM -> GM Datapad store surface (exists, `GMDatapad.open('store')`); chooser of owned characters; notice. Checkout already refuses without an actor (`NO_ACTOR`, FC-049).
- **Q-S3 (design)**: how does the progression Confirm step keep its optional shop step without a second Store? Needs an overlay or return-surface in the shell; until decided E5 keeps the window alive.
- **Q-S4 (feature)**: port or retire "Customize in store" (stage-to-cart via workbench), and "Save for later" (write-only flag, nothing reads it; recommend treating as unfinished, per D8).
- **Q-S5**: is the legacy `GMStoreDashboard` window (settings-menu entry plus sidebar launcher, with live tests) within D1's "standalone Store", or a separate GM tool retired later by D8 item 8?
- **Q-H1**: confirm retiring GM-homebrew/`scratch` hull Shipyard edits (they never applied statistics, and no certified catalog exists for them).
- **Q-H2**: target of "Modify in Shipyard" from Asset Bay and the Home tile after retirement: vehicle sheet Shipyard panel (exists) vs a new inline holopad surface reusing `bindShipyardActions`.
- **Q-H3**: leave stored `installedSystems`/legacy ledger entries untouched (recommended) or migrate.
- **Q-D4**: may a ship's max HP legitimately change at runtime (installation/modification), or is max fixed at the published value? This determines whether `vehicle-derived-builder.js:203` is changed. Not a rules call by me; the runtime guard currently enforces published max.
- **Q-D2**: confirm the shape of the player-initiated half (WP-41 relay for Actor creation) stays blocked and only the GM-initiated ship purchase is advanced now.

Proposed register entries (for the owner to append; I did not edit the register): none are `DEFERRED_RULES_REVIEW` (all are architecture/product questions). If Q-D4's answer is "max HP can change", the source of that rule must be cited first (no printed page was consulted here).

## Part 5. Recommended first PR

**S-1 "Route follower and global Store launchers to the Holopad Store (WP-32 core)"**, unprotected, no deletions:
- `scripts/sheets/v2/npc/follower-sheet-parity.js` (E1 -> `ShellRouter.openSurface`)
- `scripts/infrastructure/hooks/store-sheet-hooks.js` (drop unreachable generic fallback)
- `index.js` (E4 body; import of `SWSEStore` stays only if still used elsewhere in that file)
- `scripts/sheets/v2/character-like-sheet.js` (remove dead import)
- new test `tests/store-launcher-routing-wp32.test.mjs` (executed handler tests: follower button and `game.swse.openStore` call `ShellRouter.openSurface(actor,'store')` and never `SWSEStore.open`)
- `tools/functional-coverage` findings are generated/tracking: leave.
Prerequisite for the E1 callbacks: confirm the shell Store re-renders the follower sheet after checkout (live-test 14, the owner's follower report; offline test can only pin routing).

Second candidate (independent, can run in parallel): **D4 unprotected fixes** (edit form -> `system.hp`, `vehicle-factory.js:444`, `drop-handler.js:462`, divergence test) plus a protected-amendment draft for `threshold-engine.js:510,659` and `enhanced-commander.js:226`.
