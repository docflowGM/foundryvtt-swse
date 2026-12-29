# Droid size: Medium-fallback inventory and amendment proposals (FC-028 / FC-144 remaining)

Evidence class: source inspection of main 39fc9f50 plus one executed offline test. No FOUNDRY_TESTED claim. Nothing in this document is applied; every proposal needs owner approval.

Owner rule (Doc, Store rule): the 23 stock droids with no published size stay purchasable, labelled "Size Unresolved"; a GM override is recorded as an override; size-dependent operations fail closed; no size is defaulted.

## Implemented in this branch (unprotected, presentation only)
- `scripts/domain/droids/droid-size-presentation.js` (new): `resolveDroidSizePresentation()`; unknown maps to `UNRESOLVED` / "Size Unresolved", never Medium.
- Store: `store-catalog.js` droid listings carry `droidSizeStatus` / `droidSizeLabel`; `StoreSurfaceService.js` detail panel shows a Size row and `droidSizeUnresolved`.
- Sheet: `droid-sheet/context-builder.js` summary panel exposes `sizeStatus/sizeLabel/sizeUnresolved` (uses `droidSystems.size`, then `system.size`, then `system.droidSize`); both droid summary templates render `sizeLabel`, so an unsized droid shows "Size Unresolved" instead of a blank chip.
- Test: `tests/droid-size-unresolved-presentation.test.mjs` (4 pass).
- Not done: GM override provenance. It needs a write path to `system.size` through ActorEngine (`governance/actor-engine/**` is protected) plus a provenance record; no existing unprotected authority was found for it. See Proposal G.

## Medium-fallback inventory

| # | Location | Fallback | Protected? | Affects |
|---|---|---|---|---|
| 1 | `scripts/engine/encumbrance/EncumbranceEngine.js:39` | `actor.system.size \|\| 'medium'` | no, but owner said do not change encumbrance | carrying capacity |
| 2 | `scripts/ui/chat/chat-interaction-bridge.js:87` | `... ?? 'medium'` | YES | chat-action size |
| 3 | `scripts/engine/combat/unarmed-attack-helper.js:47`, `dual-wield-combat-shape-resolver.js:137`, `combat-stat-rules.js:78,91,928`, `threshold-engine.js:286`, `scale-engine.js:57`, `combat-option-resolver.js:221` | `'medium'` | YES (engine/combat/**) | attack, damage, damage threshold, scale |
| 4 | `scripts/items/weapon-branch-resolver.js:297` | `normKey(size) \|\| 'medium'` | YES | weapon size branch |
| 5 | `scripts/combat/utils/combat-utils.js:140` | `\|\| 'medium'` | YES (scripts/combat/**) | combat utils |
| 6 | `scripts/engine/progression/droids/droid-trait-rules.js:363` `getDroidSizePackage`, and :495 | `DROID_SIZE_PACKAGES[size] \|\| ...['medium']`, `size \|\| 'medium'` | no | builder stat package |
| 7 | `scripts/data/droid-part-schema.js:844` `getSelfDestructDamage` | `slug(size \|\| 'medium')` and `?? damageBySize.medium` | no (damage-adjacent) | self-destruct damage and burst |
| 8 | `scripts/sheets/v2/droid-actor-sheet.js:19` `getDroidActorSize` | `... ?? 'medium'` | no (damage-adjacent) | self-destruct damage/template |
| 9 | `scripts/apps/progression-framework/steps/droid-builder-step.js:136,298,725,1711` | `\|\| 'medium'` | no (Agent 06 touched only its merge function; avoid) | builder |
| 10 | `.../steps/final-droid-configuration-step.js:230,486` | `\|\| 'medium'` | no | builder |
| 11 | `.../steps/droid-builder-adapter.js:46` | `characterData.droidSize \|\| 'medium'` | no | builder |
| 12 | `.../adapters/default-subtypes.js:114,212,259` | `\|\| 'medium'` | no | builder defaults |
| 13 | `.../steps/droid-builder-view-model.js:280,845` | `\|\| 'medium'` | no | builder view model |
| 14 | `scripts/apps/gm-datapad.js:998` | `droidData.size \|\| 'Medium'` | no | GM datapad droid record |

Note on 6, 9-13: these are droid-builder (chargen) paths where the builder selects a size. A "Medium" initial UI selection is a rules/UX decision for the owner; for stock/imported droids they would misreport an unresolved size.

## Proposals (explicit amendments; none applied)

**A. EncumbranceEngine (1).** Replace `actor.system.size || 'medium'` with a resolver result; when unresolved, return a status `SIZE_UNRESOLVED` (no capacity numbers, sheet shows "Size Unresolved") instead of computing capacity. Requires owner lifting the "do not change encumbrance" restriction and a ruling on what the sheet shows (blocked capacity vs GM-declared size).

**B. chat-interaction-bridge (2) [protected].** `getActorSize` returns `''` when no size is set; callers must treat `''` as fail-closed (refuse the size-dependent action with "Size Unresolved"). Needs protected-manifest hash update and owner approval.

**C. engine/combat/* and weapon-branch-resolver, combat-utils (3-5) [protected].** Introduce one shared `resolveActorSizeOrNull(actor)` (no default) in the combat-stat-rules authority; every listed site consumes it and fails closed (no size modifier, no threshold/scale adjustment, attack action reports "size unresolved") rather than assuming Medium. Open rules question for the owner: for a size-dependent calculation with no size, is the correct behaviour to block the roll, or to apply no size modifier? This is a rules decision, not an engineering one. Proposed register entry: DROID-SIZE-FAILCLOSED-SEMANTICS, domain combat/droids, unresolved question as above, status DEFERRED_RULES_REVIEW, recommended ruling none.

**D. getDroidSizePackage / droid-trait-rules (6).** Return `null` for an unknown size; builder callers must require a chosen size before computing. Unprotected; deferred only because builder UX (is a size always selected before this call?) needs owner confirmation and Agent 06's builder branch overlaps.

**E. Self-destruct (7, 8).** Return `null` damage/burst for unresolved size and have the sheet decline the action with a "Size Unresolved" notice. Held back here because the brief forbids changing size/damage.

**F. Builder paths (9-13) and gm-datapad (14).** Remove the `'medium'` coalescing in favour of the new presentation helper for display and an explicit "size required" validation for the builder. Needs Agent 06 merge sequencing.

**G. GM override provenance.** Proposed record: `flags.foundryvtt-swse.droidSizeOverride = { size, setBy, setAt, reason, source: 'GM_OVERRIDE' }` written via ActorEngine alongside `system.size`; the sheet/Store label then reads "Large (GM override)". Blocked on ActorEngine being protected; also needs owner approval of the flag shape and whether players may request an override.

## Proposed register entry (for the integrator; not added to the append-only register here)
- Decision ID: DROID-SIZE-FAILCLOSED-SEMANTICS
- Feature: size-dependent operations for the 23 unsized stock droids (attack/damage size modifiers, damage threshold, scale, encumbrance, self-destruct)
- Confirmed: Doc ruled operations fail closed; no default.
- Unresolved: exact fail-closed behaviour per operation (block vs no modifier) and whether a GM override unlocks them.
- Status: DEFERRED_RULES_REVIEW. Recommended ruling: none.
