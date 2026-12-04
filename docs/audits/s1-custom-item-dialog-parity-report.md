# S-1 field-parity report — `CustomItemDialog` vs `EntityCreateBrowser` (read-only evidence)

Prepared for the project owner's S-1 disposition decision. **Nothing was modified or deleted**; the staged deletions in the primary checkout are untouched. Evidence is from the committed tree at the verified HEAD (where `scripts/apps/custom-item-dialog.js`, its CSS and the customization wrappers still exist) plus the staged diff of `tests/equipment-e4c1-wp1-wp2-foundation.test.mjs`.

## 1. Reachability of the staged-deletion set

| File | Live importers / launchers | Note |
| --- | --- | --- |
| `scripts/apps/custom-item-dialog.js` (1000 lines, `CustomItemDialog`) | none under `scripts/`, `templates/`, `index.js`, `system.json` | Only a test reads its source text (the staged edit to `tests/equipment-e4c1-wp1-wp2-foundation.test.mjs` replaces that read with an `existsSync` assertion that the file stays deleted). |
| `styles/apps/custom-item-dialog.css` | not referenced by `system.json`, any CSS import or any template | Styles the `.dialog.custom-item-dialog` class used only by the dialog above. |
| `scripts/apps/customization/index.js` | none (only re-exports) | Re-exports the router API plus three deprecated wrappers. After it is deleted, `unified-customization-workbench.js` (still in HEAD, not in the staged set) has no importer either. |
| `customization-workbench-app.js`, `raw-customization-workbench-app.js`, `unified-workbench-integration.js` | only `index.js` | Each is a header-labelled DEPRECATED COMPATIBILITY WRAPPER that delegates to `item-customization-router.js` (`openItemCustomization*`). They hold no behavior of their own. |

Not established from the repository (D-2 / S-1 owner questions): whether any world macro, module or external script calls `CustomItemDialog`, `CustomizationWorkbenchApp`, `RawCustomizationWorkbenchApp` or `integrateUnifiedCustomizationWorkbench`. Only a Foundry world can show that.

## 2. Creation-type coverage

| Item type | `CustomItemDialog` | `EntityCreateBrowser` (`CREATE_TYPES`) |
| --- | --- | --- |
| weapon | yes | yes |
| armor | yes | yes |
| energy shield (armor, shieldMode) | yes (`shield` / `energy-shield`) | yes (`shield`, `shieldMode: true`) |
| equipment / gear | yes | yes |
| feat | yes | yes |
| talent | yes | yes |
| force power | yes | yes |
| custom skill | no | yes (`skill`) |
| maneuver | no | yes (`maneuver`) |

## 3. Behavioral differences (facts, no ruling)

- **Creation flow.** `CustomItemDialog` collects field values in a modal, builds `createSafeItemData(kind, {...})` and writes with `ActorEngine.createEmbeddedDocuments`. `EntityCreateBrowser` creates a default-named item through `createSafeEmbeddedItem` (which also writes through `ActorEngine.createEmbeddedDocuments`) and opens `SWSEItemSheet` in `_entityDialogMode = 'create'`, where the entity-dialog body templates (`templates/dialogs/entity/parts/body-*.hbs`) edit the fields after creation. So values are entered after creation, not before.
- **Validation / prerequisites.** The entity dialog adds `validation.js`, `prereq-engine.js`, an effects tab and a DC-chart part that `CustomItemDialog` lacks (it only stores prerequisite text).
- **Defaults.** `CustomItemDialog` hard-codes defaults and an icon per type (e.g. weapon damage `1d8`, `upgradeSlots` 1, force power `useTheForce` 15 / range `6 squares`, `sourcebook` "Homebrew"); `EntityCreateBrowser` relies on `createSafeItemData` defaults and the `options.name` of each create type. Whether the defaults are identical was not exercised (no runtime); it is a checkable offline comparison if the owner wants it.
- **Equip state.** The dialog's only equip write was `equipped: false` on the armor path (the F-EQP-003 test edit documents this).

## 4. Field-by-field matrix

A dialog field is "present" when an `<input name="system.…">` for the same system path exists in the entity-dialog body template for that item type (or the shared description / prerequisite / DC-chart part).

| Type | Dialog field | System path written | Editable in entity dialog | Where |
| --- | --- | --- | :-: | --- |
| weapon | `name` | `name` | yes | header.hbs |
| weapon | `damage` | `system.damage` | yes | body-weapon.hbs |
| weapon | `damageType` | `system.damageType` | yes | body-weapon.hbs |
| weapon | `range` | `system.range` | yes | body-weapon.hbs |
| weapon | `attackAttribute` | `system.attackAttribute` | yes | body-weapon.hbs |
| weapon | `attackBonus` | `system.attackBonus` | yes | body-weapon.hbs |
| weapon | `weight` | `system.weight` | yes | body-weapon.hbs |
| weapon | `cost` | `system.cost` | yes | body-weapon.hbs |
| weapon | `properties` | `system.properties` | yes | body-weapon.hbs |
| weapon | `ammoType` | `system.ammunition.type` | yes | body-weapon.hbs |
| weapon | `ammoCurrent` | `system.ammunition.current` | yes | body-weapon.hbs |
| weapon | `ammoMax` | `system.ammunition.max` | yes | body-weapon.hbs |
| weapon | `upgradeSlots` | `system.upgradeSlots` | yes | body-weapon.hbs |
| weapon | `description` | `system.description` | yes | description.hbs |
| armor | `armorType` | `system.armorType` | yes | body-armor.hbs |
| armor | `defenseBonus` | `system.defenseBonus` | yes | body-armor.hbs |
| armor | `fortBonus` | `system.fortitudeBonus` | yes | body-armor.hbs |
| armor | `equipmentBonus` | `system.equipmentBonus` | **NO** | — |
| armor | `maxDexBonus` | `system.maxDexBonus` | yes | body-armor.hbs |
| armor | `armorCheckPenalty` | `system.armorCheckPenalty` | yes | body-armor.hbs |
| armor | `speedPenalty` | `system.speedPenalty` | yes | body-armor.hbs |
| armor | `weight` | `system.weight` | yes | body-armor.hbs |
| armor | `cost` | `system.cost` | yes | body-armor.hbs |
| armor | `upgradeSlots` | `system.upgradeSlots` | yes | body-armor.hbs |
| equipment | `weight` | `system.weight` | yes | body-item.hbs |
| equipment | `cost` | `system.cost` | yes | body-item.hbs |
| equipment | `upgradeSlots` | `system.upgradeSlots` | yes | body-item.hbs |
| feat | `featType` | `system.featType` | yes | body-feat.hbs |
| feat | `prerequisite` | `system.prerequisite(s)` | yes | prereqs.hbs + prereq-engine.js |
| feat | `benefit` | `system.benefit` | yes | body-feat.hbs |
| feat | `special` | `system.special` | yes | body-feat.hbs |
| feat | `normalText` | `system.normalText` | yes | body-feat.hbs |
| feat | `bonusFeatFor` | `system.bonusFeatFor` | **NO** | — |
| feat | `usesMax` | `system.uses.max` | **NO** | — (only in another type's body) |
| feat | `usesPerDay` | `system.uses.perDay` | **NO** | — (only in another type's body) |
| talent | `tree` | `system.talentTree` | yes | body-talent.hbs |
| talent | `prerequisite` | `system.prerequisite(s)` | yes | prereqs.hbs + prereq-engine.js |
| talent | `benefit` | `system.benefit` | yes | body-talent.hbs |
| talent | `special` | `system.special` | yes | body-talent.hbs |
| talent | `usesMax` | `system.uses.max` | yes | body-talent.hbs |
| talent | `usesPerEncounter` | `system.uses.perEncounter` | yes | body-talent.hbs |
| talent | `usesPerDay` | `system.uses.perDay` | yes | body-talent.hbs |
| force-power | `powerLevel` | `system.powerLevel` | yes | body-force-power.hbs |
| force-power | `discipline` | `system.discipline` | yes | body-force-power.hbs |
| force-power | `useTheForce` | `system.useTheForce` | yes | body-force-power.hbs |
| force-power | `time` | `system.time` | yes | body-force-power.hbs |
| force-power | `range` | `system.range` | yes | body-force-power.hbs |
| force-power | `target` | `system.target` | yes | body-force-power.hbs |
| force-power | `duration` | `system.duration` | yes | body-force-power.hbs |
| force-power | `effect` | `system.effect` | yes | body-force-power.hbs |
| force-power | `special` | `system.special` | yes | body-force-power.hbs |
| force-power | `tags` | `system.tags` | yes | body-force-power.hbs |
| force-power | `dcChart` | `system.dcChart` | yes | dc-chart.hbs |
| force-power | `maintainable` | `system.maintainable` | yes | body-force-power.hbs |
| force-power | `forcePointCost` | `system.forcePointCost` | **NO** | — |
| force-power | `forcePointEffect` | `system.forcePointEffect` | **NO** | — |
| force-power | `sourcebook` | `system.sourcebook` | **NO** | — (only in another type's body) |
| force-power | `page` | `system.page` | **NO** | — (only in another type's body) |
| force-power | `usesMax` | `system.uses.max` | yes | body-force-power.hbs |

**59 dialog fields compared; 8 have no editor in the entity dialog:**

- armor: `equipmentBonus` → `system.equipmentBonus`
- feat: `bonusFeatFor` → `system.bonusFeatFor`
- feat: `usesMax` → `system.uses.max`
- feat: `usesPerDay` → `system.uses.perDay`
- force-power: `forcePointCost` → `system.forcePointCost`
- force-power: `forcePointEffect` → `system.forcePointEffect`
- force-power: `sourcebook` → `system.sourcebook`
- force-power: `page` → `system.page`

Each gap field still exists in the item data defaults (`safe-item-factory.js` / the item data models) and can be set by other means (compendium data, scripts); only the creation-time editor is missing. For armor, `armor-data-resolver.js` maps `equipmentBonus` to `system.equipmentBonus` while the entity armor body edits `system.equipmentPerceptionBonus`; whether those are two fields or an alias was not resolved here.

## 5. What the owner needs to decide (no recommendation)

1. May `CustomItemDialog` and its CSS be retired (zero repository callers, EntityCreateBrowser covers all seven of its types), accepting the creation-flow change (create-then-edit instead of fill-then-create)?
2. Must the 8 editor gaps above be closed in the entity dialog first (a small, rules-neutral UI addition) or are those fields intentionally not hand-authored?
3. Do any world macros or modules call the deprecated customization wrappers / `CustomItemDialog`? (Needs a Foundry-world check; retire only after.)
4. `unified-customization-workbench.js` becomes importer-less once `index.js` is deleted: retire it in the same change?
