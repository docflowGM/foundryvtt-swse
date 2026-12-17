# SWSE NPC four-book source reconciliation — 2026-11-27

## Scope and result

The preceding 70-file local ZIP was used as the authoritative baseline. No droids entered the Heroic or Nonheroic catalogs and no GitHub changes were made.

| Book | Active NPCs | Selected-field PDF checked | Still pending | New printed-index identities |
|---|---:|---:|---:|---:|
| Threats of the Galaxy | 90 | 13 | 77 | 0 |
| Legacy Era Campaign Guide | 76 | 3 | 73 | 14 |
| Force Unleashed Campaign Guide | 50 | 14 | 36 | 0 |
| Clone Wars Campaign Guide | 58 | 10 | 48 | 19 |
| **Four-book subtotal** | **274** | **40** | **234** | **33** |

### Global cumulative

**550 non-droid NPC identities: 474 Heroic / 76 Nonheroic.** 316 have selected fields checked against printed pages and 234 remain pending. Previously excluded droids: 154. The 276 NPCs outside these four books remain unchanged.

## Provenance tiers

**Printed appendix index:** supports indexed NPC name, page and CL, not full mechanics. Identity and CL in the recovered Legacy and Clone Wars records are index-checked; most class splits and numerical fields remain OCR-staged until a statblock-page PDF check.

**Selected-field PDF visual check:** for 14 records in this tranche. Recorded explicitly under `selectedPrintFields`. For the seven previously cataloged NPCs this corrected omitted class levels; seven new NPCs also received selected-field checks. Earlier print-checked sources are retained.

**Full mechanical and Foundry runtime certification:** none of these four books is fully certified. Unresolved 234 selected-field PDF checks, then feats/talents/Force powers, all attack variants, equipment instances, special actions and Actor imports.

## Source-specific findings

- **Threats:** Lumiya includes Soldier 5, Scoundrel 3, Ace Pilot 3, Force Adept 3, Sith Apprentice 3 and Sith Lord 2 (19 levels); earlier OCR dropped Sith prestige levels.
- **Legacy:** Commander Jhoram Bey is Soldier 7/Ace Pilot 5, not Soldier 7 alone. Index reconciliation added 14 identities. The Galactic Alliance Navy Junior Officer index and statblock heading differ in prefix, so both forms are retained as aliases.
- **Clone Wars:** MedCorps Worker has Nonheroic 6/Jedi 1 and is **Heroic**. Clone Fighter Pilot has six Nonheroic levels preceding its Scoundrel/Ace Pilot levels; Merumeru has Noble 1; Plo Koon, Quinlan Vos had omitted Jedi Knight levels. Index reconciliation added 19 class-bearing non-droid claims, including Clone Trooper Battalion, a specialized Colossal ground unit that cannot import as ordinary humanoid.
- **Force Unleashed:** 50 existing staged candidates preserved; 14 previous selected-field printed checks preserved. None of the 36 remaining was independently elevated in this pass.
- **Excluded from appendix-based NPC population:** printed beasts Kybuck, Dactillion, Horax, Shaped Gundark, Vanx and Vanx Alpha, plus the classless defensive follower Gamma-383 "Trench". The 154 already excluded droid NPCs remain outside the working NPC registries.

## Known blockers

- The Republic Army Recon Commando in **KOTOR** still has printed “untrained 3/scout 7” not resolved to a canonical class type. Its total 10 levels includes 3 unclassified levels; remain import-blocked.
- No fake or speculative Foundry UUIDs were written.
- Book-wide unindexed-statblock exhaustiveness is not fully certified for these four books.

## Files

The package includes the updated Heroic and Nonheroic JSON catalogs, 4 source-reconciliation JSONs, 4 updated evidence JSONs and queues, source-boundary decisions, rolling Markdown audit, refreshed manifest and this QA report. The additional check report `SWSE_NPC_Four_Book_Validation_20261127.json` specifies every count and exception.