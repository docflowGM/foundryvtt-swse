# Unified Misc display: coverage (2026-12-21)

**Owner contract.** Every applicable modifier without a dedicated column or row appears in Misc, with an inspectable breakdown.
Misc is a presentation projection of the authoritative calculation, never a mechanical authority. The manual value stays separately
editable and is never written by automation. A row whose columns do not reconcile is flagged, never balanced.

Shared code:
- `scripts/sheets/v2/context/misc-column.js` (pure projector);
- `templates/actors/character/v2-concept/partials/panels/misc-column-cell.hbs` (shared cell).

| Statistic | Dedicated | Misc source (authoritative) | Surface | Status |
|---|---|---|---|---|
| Ability scores | Base | Derived components: `racial` (permanent species), `enhancement`, `temp`, named with the active effects that write them | Ability cards (character, shared droid/vehicle panel) | Done |
| Skills | Ability, ½ level, Trained, Focus | Skill-ledger receipts: species, background/occupation, feats, talents, equipment, effects, armor check, condition, manual; suppressed entries listed | Skills tab and skills panel | Done (includes Initiative, a skill) |
| Defenses | Base 10, heroic level / armor, ability, class | DefenseCalculator components: species (with provenance), rules/effects, size, condition, implant, manual | Defenses panel; Combat-tab effective defenses | Done |
| Attack | BAB, ability (or published statblock / NPC flat total) | Loadout-preview composition components (talents, state, Rage, conditions, penalties, ...) | Attack card "To hit" tooltip | Done (tooltip) |
| Damage | Weapon dice, ½ level, ability | Composition bonus components | Attack card "Damage" tooltip | Done (tooltip) |
| Grapple | Core (BAB + Str/Dex + size + species) | Static grapple modifiers (`grappleBonusParts.staticModifiers`) | Grapple stat tooltip | Done (tooltip). The core is one stored value; splitting it would need a protected DerivedCalculator change. |
| Damage Threshold | Fortitude basis (Will when a feat substitutes it) | Size, typed modifiers (per-source ledger), feat flat bonus, house-rule level (`damageThresholdParts`) | Damage Threshold tooltip | Done (tooltip). Needs approval of protected amendment 23. |
| Speed | Base movement | DERIVED_OVERRIDE contributions (`speedContributions`) | Speed tooltip | Done (tooltip). Needs approval of protected amendment 23. Armor and heavy-load restrictions come from the single movement resolver (SPD-RD-001): one applied, the other listed as not stacking. The overloaded mode is shown. |

Rage (`scripts/engine/species/rage-engine.js`) grants melee attack and damage bonuses only. It appears in attack/damage Misc and never as a
Strength score change.
