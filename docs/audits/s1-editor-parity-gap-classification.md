# S-1 — Classification of the 8 editor parity gaps (read-only analysis)

Companion to `s1-custom-item-dialog-parity-report.md`. Static repository evidence only; no Foundry runtime. **No code, template or data was changed; nothing here retires `CustomItemDialog`.** Classes: REQUIRED / OPTIONAL / SUPERSEDED / OWNER_DECISION_REQUIRED. Rules-bearing fields are never given a ruling here (CLAUDE.md).

| # | Gap (dialog field → path) | Who reads the path today | Class | Smallest safe correction |
| --- | --- | --- | --- | --- |
| 1 | armor `equipmentBonus` → `system.equipmentBonus` | `armor-data-resolver.js` treats it as the *ambiguous legacy* field (`legacyEquipmentBonus`, preserved on write, line ~416/457); the entity body edits `equipmentPerceptionBonus`, which the resolver normalizes as the canonical perception bonus. | SUPERSEDED | None. The dialog wrote an ambiguous legacy field; the entity editor's field is the resolver's canonical one. Do not add an editor for the legacy path. Whether the two are an alias is a data-model question already acknowledged in the resolver; flag to owner only if a world still depends on it. |
| 2 | feat `bonusFeatFor` → `system.bonusFeatFor` | `feat-data-resolver.js` (list), `feat-shape.js`, `feat-registry.js`; suggestion engine reads the legacy `bonus_feat_for` | OPTIONAL | Compendium/data-driven (class bonus-feat lists are published data). Hand-authoring a custom feat's class list is a convenience; add a tags/list input to `body-feat.hbs` only if owners want custom bonus-feat feats. No rules content in the change. |
| 3 | feat `usesMax` → `system.uses.max` | `feat-data-resolver.js` reads `uses.current/max` for display | OPTIONAL | Add `system.uses.max` / `perDay` inputs to `body-feat.hbs` (the talent body already has the markup to copy). Display/tracking only; whether feats get use-limits at all is published-rules data, so custom authoring stays GM-discretion. |
| 4 | feat `usesPerDay` → `system.uses.perDay` | same; `item-defaults.js` | OPTIONAL | Same change as #3. |
| 5 | force-power `forcePointCost` → `system.forcePointCost` | `safe-item-factory` default 0; the live ability pipeline reads `abilityMeta.forcePointCost` (force-power-adapter.js 57/115), not `system.forcePointCost`; reactions take a caller-supplied cost | OWNER_DECISION_REQUIRED | The dialog field maps to a path the V2 pipeline does not consume, so adding an editor would create an input with no effect, and routing it to `abilityMeta` would define a Force Point cost mechanic. Owner/rules ruling needed on the authoring path before any editor. |
| 6 | force-power `forcePointEffect` → `system.forcePointEffect` | `enhanced-rolls.js:1984` parses it (`_parseFPMechanics`) when a Force Point is spent | OWNER_DECISION_REQUIRED | The field is live and drives roll mechanics through a free-text parser; exposing it for hand authoring is a rules-surface decision (what text grammar is supported). Defer to owner; do not add an editor silently. |
| 7 | force-power `sourcebook` → `system.sourcebook` | provenance/filtering (force registry, resolvers) | REQUIRED (low) | Add the two provenance inputs (`system.sourcebook`, `system.page`) to `body-force-power.hbs`, copying the markup `body-feat.hbs` lines 30–35 already use. Rules-neutral, no engine change; keeps custom powers filterable by source. |
| 8 | force-power `page` → `system.page` | `force-power-data-resolver.js` | REQUIRED (low) | Same change as #7. |

## Findings that change the S-1 picture

- Of 8 gaps, 1 is SUPERSEDED (#1), 3 are OPTIONAL (#2–4), 2 are REQUIRED but rules-neutral (#7–8), and 2 need an owner ruling (#5–6). None blocks retiring the dialog **from a data-loss standpoint** except through owner policy on #5–6.
- The 2 REQUIRED items are a single template edit (markup already exists in `body-feat.hbs`) plus a regression assertion in the existing entity-dialog template tests. That edit touches `templates/dialogs/entity/parts/body-force-power.hbs`, a file outside the 11 pre-staged owner-gated files; it is therefore actionable once the owner confirms the REQUIRED classification. It is **not** applied here because the user asked for analysis and recommendations, and the editor surface is S-1-gated.
- Owner policy still required (unchanged from the parity report): macro/world callers of `CustomItemDialog` and the three wrappers (Foundry-world check), and the create-then-edit flow change.

## Suggested order once owner answers
1. Rule on #5/#6 (Force Point authoring path) and on #1 aliasing.
2. Apply the #7–8 template edit with a test; optionally #3–4 and #2.
3. Foundry-world macro check, then retire `CustomItemDialog`, its CSS, the three wrappers and `unified-customization-workbench.js` together (whole-surface removal).

## Status update

- Gaps 7–8 (force-power `sourcebook`, `page`) **implemented** in `templates/dialogs/entity/parts/body-force-power.hbs` (markup copied from `body-feat.hbs`; the view-model in `force-power-data-resolver.js` already supplied both values) with `tests/entity-dialog-force-power-provenance-editor.test.mjs`. No owner-gated S-1 file was touched.
- Gaps 5–6 (Force Point authoring): recommendation, no implementation. Do **not** expose the legacy `system.forcePointCost` path: the live ability pipeline reads `system.abilityMeta.forcePointCost` (`force-power-adapter.js` lines 57/115, `force-power-ability-meta.js`, `force-power-contract.js`), so an editor on the legacy path would be inert. Any authoring control should write the `abilityMeta` contract through the existing contract validator. `system.forcePointEffect` is parsed as free text by `enhanced-rolls.js` (`_parseFPMechanics`); do not add a free-text editor until the owner approves a grammar and a validator for it. Both are rules-surface decisions and stay OWNER_DECISION_REQUIRED.
- Gaps 2–4 (feat fields): deferred to the Phase 5C workstream to avoid overlapping feat-schema ownership.
