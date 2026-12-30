# Shipyard retirement (D3 / D12.1) and ship HP single source (D4 / D12.2): status

Evidence: OFFLINE VERIFIED, LIVE VALIDATION PENDING. Source inventory: store-shipyard-retirement-inventory.md Part 2/3 (project files).

## Entry points re-verified against main, and their disposition

| Entry point | Was | Now |
|---|---|---|
| Vehicle sheet `customize-vehicle` buttons (header, overview callout, subsystem panel, systems browser) | `setSurface('customization', {bayMode:'shipyard'})` (legacy Bay) | `focusShipyardPanel(root)`: shows the tab holding this sheet's canonical Shipyard panel (VehicleInstallationService) |
| Asset Bay "Modify in Shipyard" (ShellHost `modify`, vehicles) | inline legacy Bay | `_openShipyardForAsset` -> `openCanonicalShipyard` (opens the ship sheet, focuses the panel); label now "Open Shipyard (ship sheet)". Droid Garage unchanged |
| Home tile `shipyard` on a vehicle | `_openShipyardForAsset` -> VehicleCustomizationRouter -> Bay | same call, now canonical |
| Character Home tile `ship` (Asset Bay, ship filter) | Asset Bay | unchanged (Asset Bay itself is not retired) |
| `VehicleCustomizationRouter` | `openSurface(...,'customization',{mode:'shipyard'})` | opens the canonical Shipyard |
| Any other `setSurface('customization', {bayMode|mode:'shipyard'})` | legacy Bay | redirected centrally in `ShellHost.setSurface` |
| Bay shipyard-mode Apply | `VehicleCustomizationEngine.applyVehicleCustomization` (charged, effects never applied: FC-126) | refused with a notice; nothing charged or written |
| `UpgradeService` vehicle-actor branch | dead call into the legacy engine | returns `[]`; import removed |

## Kept (needs owner approval or still referenced)

`vehicle-customization-engine.js` and its three pinning tests, the Bay's Shipyard-mode context builder and templates (read-only residue), `vehicle-system-definitions.js` / `vehicle-slot-governance.js` (ModifierEngine, protected, imports them), `legacyInstalledSystemsMayModify`, stored `installedSystems` data. Deleting the engine/Bay vehicle branch is the destructive step (orphan policy) and waits for approval.

## Open questions
- Q-H1 (confirm GM-homebrew/`scratch` hull Shipyard edits are retired): applied as the owner's D3 "remove the competing execution path"; those hulls can still be edited directly by the GM. Owner to confirm; no rules involved.
- Q-H2 (target of "Modify in Shipyard" / Home tile): implemented as the vehicle sheet Shipyard panel (existing). A new inline holopad Shipyard surface is not built (would be a new surface; not authorized).
- Q-H3 (stored legacy `installedSystems` / ledger records): untouched; the writer is retired, data stays readable. Migration/deletion needs a decision.
- Q-D4 (may ship max HP change by modification?): not answered here. `system.hp.max` is writable only by `ActorEngine.recomputeHP` (protected HP SSOT), so the sheet now shows max read-only and `vehicle-derived-builder.js:203` is unchanged.

## D3 (ship purchase with the character's credits)
No unprotected change was made: payer is already the purchasing character per the inventory; execution is gated on WP-41/WP-23 and TransactionEngine/credits are out of scope.

## D4 changes (unprotected)
Edit form "Hull current" now writes `system.hp.value`; `system.hull.value|max` removed from the writable contract; custom-path `VehicleFactory` writes `system.hp` beside the hull mirror; drop-handler vehicle template no longer writes a number into `system.hull` (writes `system.hp.value` when the template has a hull value).

## Protected files: amendment AMEND-41 (draft, approval pending)
`threshold-engine.js` (Last Grasp read, death-prevention write via ActorEngine) and `enhanced-commander.js` (display) now use `system.hp`; see the ratchet doc section P5C-RATCHET-AMEND-41 and `tests/amend-41-ship-hp-single-source.test.mjs`. A legacy hull-only vehicle (no `system.hp.value`) fails closed: Last Grasp refused with nothing charged, death prevention refused with nothing written and a GM warning, Battle Analysis shows `?/?`. Not applied or claimed approved until the owner approves the amendment.

## Remaining `system.hull` readers/writers in scripts (all unprotected, none a competing writer)
Fallback-only readers that prefer `system.hp` and consult hull solely for legacy records, left as the documented compatibility path: `vehicle-derived-builder.js` (hp > hull > number), `vehicle-import-normalizer.js` (coercion; also emits the hull mirror), `vehicle-context-builder.js`, `HomeSurfaceService.js`, `healing-emitter.js`. Template/reference reads: `store-main.js` (statblock hull), `vehicle-factory.js` (template hull seeds hp and the mirror). Retiring the mirror itself needs a migration decision (Q-H3 family); not done here.
