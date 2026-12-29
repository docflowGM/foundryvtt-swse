# FC-032 published-vehicle HP drift / rejected save (Wave 20, agent 16)

Evidence class: source inspection + executed offline test (no FOUNDRY_TESTED claim).

Status on main 39fc9f50: PARTIAL. The untouched-ship half of FC-032 is NOT reproduced; the real cause is FC-110 (same symptom).

## Chain
- Baseline: published `system.hp.max` and printed `original.durability.hitPoints` (universalVehicleSource flag).
- Guard: `guardVehicleProvenance` (scripts/actors/vehicle/vehicle-precreate-hooks.js) re-classifies the post-update copy with
  `classifyVehicleActorSource(..., {mode:'runtime'})`; `PUBLISHED_HP_DRIFT` fires when `hp.max !== printed` or `hp.value` is not a finite
  *number* in 0..max (`finite = typeof number`, vehicle-runtime-contract.js:12, :199-203).
- Save: `_onSubmitVehicleActorForm` collects DOM `.value` (always a string); `coerceVehicleFieldValue` only converted three nullable-int
  paths, so `system.hp.value` went out as "100" -> guard refuses the whole update (name, notes included) and logs only to console.

## Executed evidence (tests/vehicle-fc032-published-save-numeric.test.mjs, all 429 generated published ships)
- Before fix: rename-only update accepted (FC-032 untouched-ship hypothesis false); Save with string HP refused (2 failures).
- After fix: all 5 pass; over-max and negative HP still refused; blank/garbage HP not turned into 0; `system.hp.max` not writable.

## Fix (unprotected files)
`scripts/sheets/v2/vehicle-sheet/vehicle-edit-form-contract.js`: coerce `system.hp.value` / `system.shields.value` to Number.
Neither it, the guard, runtime contract nor the sheet is in protected-combat-contracts.json (0 matches).

## Remaining (not done)
- Refusal still console-only: guard returns false in preUpdate, sheet shows no notification. UI/feedback is a separate item (FC-110
  "show refusals"); D12/WP-21/22/45 gating per ledger. Needs live Foundry check that Foundry does not itself deliver strings
  (vehicles have no DataModel) - live test 19/32.
