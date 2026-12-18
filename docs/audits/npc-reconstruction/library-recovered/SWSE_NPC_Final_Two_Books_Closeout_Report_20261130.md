# SWSE non-droid NPC source-selected-fields closeout: Force Unleashed + Clone Wars

**Date:** 2026-11-30  
**Authority:** scanned original PDFs; TXT/OCR used only as staging and search aids.

## Checkpoint result

| Scope | Previously PDF-checked | New print-page checks | Now checked | Pending known source rows |
|---|---:|---:|---:|---:|
| Force Unleashed Campaign Guide | 14 | 36 | 50 / 50 | 0 |
| Clone Wars Campaign Guide | 10 | 48 | 58 / 58 | 0 |
| **Both books** | **24** | **84** | **108 / 108** | **0** |

- The **558 known non-droid NPC identities** are now selected-field PDF checked; **558 / 558** checked in the active catalogs.
- Global catalogs: **481 Heroic / 77 Nonheroic**. This differs from the prior 480/78 because Drexl Roosh has **Nonheroic 6 / Scoundrel 3**, not only Nonheroic 6, and therefore belongs to the Heroic catalog under the owner-approved rule.
- Excluded droid NPCs: **154**, unchanged.
- These checks cover the printed statblock title, CL, class composition, HP, damage threshold, BAB, Reflex/Fortitude/Will, and six ability scores. They are **not** complete feats, talents, Force powers, attack variants, equipment, canonical UUID, or Foundry runtime certification.

## High-impact print corrections

**Force Unleashed**:

- **Drexl Roosh**, printed p. 222: Nonheroic 6 / Scoundrel 3, class total 9, reclassified to Heroic. Provisional sourceCandidateId unchanged.
- **Imperial Inquisitor**, printed p. 184: corrected misassigned abilities to Str 10, Dex 12, Con 10, Int 13, Wis 14, Cha 14.
- **Imperial Dungeoneer**, printed p. 183: restored missing abilities Str 16, Dex 12, Con 12, Int 9, Wis 10, Cha 9.
- Two **Stormtrooper** source occurrences (pp. 141 and 145) remain separately traced with their existing textline IDs rather than merged solely by display name.

**Clone Wars**:

- **ExplorCorps Worker**, printed p. 123: replaced contaminated EduCorps-derived numbers with Ref 12, Fort 13, Will 13, HP 27, Threshold 13, BAB +5; Str 10, Dex 10, Con 12, Int 11, Wis 13, Cha 8.
- **ARC Trooper Alpha-17**, printed p. 156: Will Defense is **18**, not OCR 48.
- **Admiral Wullf Yularen**, printed p. 156: Strength is **10**, not OCR 0; statblock starts one page after index biography reference.
- **Captain Argyus**, printed p. 157: BAB +9 (not OCR +3), Str 12 (not OCR +2), Int 10 (not OCR 19).
- **Clone Shadow Trooper**, printed p. 153: BAB +8 and six missing ability values recovered.
- **Galactic Marine**, printed p. 154: recovered all six missing ability values; base Str 12 (Str 14 only while wearing spacetrooper armor).
- **Senate Commando**, printed p. 155: HP 68 and Threshold 21 recovered.
- **Nahdar Vebb**, printed p. 131: six missing ability scores restored.
- **Sly Moore**, printed p. 160: six missing ability scores restored, with the statblock on the page after the index's biography reference.
- **Geonosian Warrior**, printed p. 181: ordinary Fortitude 10, with +5 only against radiation; restored missing ability scores.
- **Count Dooku**, printed p. 184: six missing ability scores restored.
- **Asajj Ventress**, printed p. 185: Fortitude 26 restored; OCR had lost the field.
- **Durge**, printed p. 186: Ref 32, Fort 38, Will 24 and all six missing ability scores restored.
- **Whorm Loathsom**, printed p. 187: Threshold 16 restored.
- **Cavik Toth**, printed p. 214: six ability scores restored.
- **Salporin**, printed p. 217: corrected Fortitude 20 (OCR grabbed an adjacent statblock), recovered six missing abilities.
- **Boba Fett (Episode III)** and **Chewbacca (Episode III)**: fixed OCR-damaged name suffixes while preserving sourceCandidateIds.

## Scope and imports

The printed **Clone Trooper Battalion** is a Colossal ground unit, not a humanoid NPC Actor; its ordinary-NPC import remains **blocked**, notwithstanding its verified printed numerical snapshot. The **Republic Army Recon Commando** KOTOR `Untrained 3 / Scout 7` class ambiguity remains separately blocked.

Book-wide unindexed-source census exhaustiveness has *not* been independently certified. The source-catalog-selected-field phase is complete for 558 existing candidates, **not** a claim that all mechanical references or every potential uncataloged sidebar in all books are production-certified.

No GitHub or Foundry changes were made. The package is a local review-data checkpoint.

## Artifacts

The package contains updated Heroic/Nonheroic catalogs, two sourcebook reconciliations and mechanical evidence files, both separate review queues (deeper mechanics still pending), the refreshed cross-book validation and manifest, and `SWSE_NPC_Final_Two_Books_Independent_QA_20261130.json` with all per-record source pages, corrections and invariant checks.