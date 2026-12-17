# Legacy Era Campaign Guide - Non-droid NPC source verification closeout

Date: 2026-11-30. Primary authority: scanned *Star Wars Saga Edition - Legacy Era Campaign Guide.pdf* (SHA256 `344d172e21daa7fdb3e0b032671e6833122f95d1175cf943bb1bb4a8110c561d`).

## Verified result

- **76 / 76** known non-droid source-catalog identities: selected fields visually checked against the printed statblocks.
- **73 newly verified** this pass; 3 previously checked retained without double counting.
- **No changes to existing NPC identity keys or active record counts:** global 558 = 480 Heroic + 78 Nonheroic.
- Global selected-field print checks: **474**; remaining source checks: **84** (Force Unleashed 36; Clone Wars 48).
- The printed character/creature appendix (printed pp. 222-223) was visually reconciled. Printed beasts/vehicles/starships/droids remain outside active non-droid NPC catalogs. Known page-132 *Galactic Alliance Navy Crew* retains its stable statblock identity; index alias *Galactic Alliance Navy Crew Member* is captured.

## Material mechanical corrections

| NPC | Printed page | Corrective finding |
|---|---:|---|
| Hondo Karr | 138 | Restored previously missing Str 15, Dex 16, Con 14, Int 14, Wis 12, Cha 10 and BAB +10. |
| Nu Toreena | 138 | Corrected wrongly interleaved ability line to Str 8, Dex 8, Con 10, Int 14, Wis 14, Cha 15. |
| Nei Rin | 216 | Corrected Noble 7 **/ Shaper 5**; previous parser omitted five class levels, so Heroic total is 12, not 7. Shaper class mapping must be separately certified before Actor imports. |
| Galactic Alliance Army Trooper | 130 | Preserved previously printed-corrected Con 10; OCR staging wrongly said 12. |
| Alliance Navy Junior Officer | 131 | Preserved previously printed-corrected Con 12; OCR staging wrongly said 10. |
| Commander Jhoram Bey | 135-136 | Retained the previously recovered Soldier 7 / Ace Pilot 5 and corrected raw evidence Charisma 15; OCR class line was truncated. |
| Galactic Alliance Navy Crew | 132 | Recovered missing printed statblock page and index alias. |

The print-verified numerical field set per character is: CL, printed class levels, Reflex/Fortitude/Will, HP, damage threshold, BAB, and six ability scores. The original OCR-stage claims remain in the reconciliation file for provenance, but verified printed values take precedence in the mechanical evidence.

## Outstanding work

- **Source selected-field checks remaining:** 84 across Force Unleashed (36) and Clone Wars (48).
- **Legacy feat crosswalk queue:** 122 unresolved feat-reference leads, retained for the separate full-mechanics pass.
- Feat/talent/Force power mechanics, each attack profile, equipped item instances, and Foundry v13 V2 Actor-import behavior remain **uncertified**.
- Printed appendix identities and the scoped known statblock pages were checked. Book-wide exhaustive exclusion of additional unindexed sidebars has **not** been independently proven; do not overstate census closure.
- **KOTOR class ambiguity** (Republic Army Recon Commando, printed Untrained 3 / Scout 7) remains import-blocked.
- **Droid NPCs**: all 154 remain excluded and owned by Droid V2. No GitHub or Foundry mutations.

## Files and independent validation

Updated Heroic/Nonheroic catalogs, Legacy mechanical evidence, Legacy source reconciliation, Legacy queue, and global manifest. New `SWSE_NPC_Legacy_Book_Closeout_Independent_QA_20261130.json` records exact counts, integrity invariants, source SHA, and retained certification boundaries.