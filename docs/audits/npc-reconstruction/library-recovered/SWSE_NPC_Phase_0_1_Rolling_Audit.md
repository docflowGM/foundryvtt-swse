# SWSE NPC Canonicalization — Active Rolling Source and Mechanical Audit
> **Current rolling checkpoint (2026-11-27, Scum and Villainy index-plus-statblock pass completed):** 511 active non-droid NPC publication claims (441 Heroic, 70 Nonheroic); 276 have selected-field PDF checks, 235 remain OCR discovery candidates. Scum and Villainy: 51 printed-index characters plus omitted Tyber Zann, 52 source-checked. All droids excluded; full feat/talent/attack and Foundry runtime certification pending. **Local only; no GitHub mutations.**


**Local working corpus. No repository or Foundry runtime mutations.**

## Governing owner decisions (CURRENT)

1. **Exclude ALL droid NPCs from this project**, whether they have Heroic, Nonheroic, mixed class levels, are present or absent from the dedicated droid census, or have a published CL. The dedicated droid refactor owns them. The earlier conditional inclusion rule is superseded.
2. **A single heroic class level makes a NON-DROID NPC Heroic.** Its separate Nonheroic class steps remain untouched, not converted into Heroic levels.
3. **Two active NPC JSON catalogs only**: `SWSE_NPC_Heroic_Rolling.json` and `SWSE_NPC_Nonheroic_Rolling.json`. There is no active mixed-category JSON.
4. **Canonical SSOT asset reuse**: match feats, talents, weapons, armor, gear, Force powers, and ship/vehicle Actor identities to existing V2 authority documents; never synthesize duplicate definitions. UUIDs must be verified, not guessed. Ship/vehicle links are Actor relationships.
5. **Source fidelity**: preserve the printed CL and attack formula, class split, page, and source-specific discrepancies; OCR is discovery evidence, not published rules authority.
6. **No production mutation**: no Actor creation, compendium writes, GitHub commits, or push. All source claims remain provisional until the required gates pass.

### Superseded prior checkpoints

Previous work contained **579** discovery entries including **153** droid-tagged entries and **1** misclassified `Cold Assault Battle Droid`. The **154** excluded droid records are no longer in the active NPC catalogs, mechanical evidence, or print tranches. Prior catalogs, droid mechanical transcriptions, and the old rolling MD are preserved **outside the active package** in `SWSE_NPC_Pre_Droid_Exclusion_Audit_Archive.zip` for historical provenance only. `SWSE_NPC_Excluded_Droid_Identity_Ledger.json` holds just excluded identities, class splits, and locators (not working NPC mechanics).

Older provisional statements that included droids in NPC mechanics, especially the conditional KOTOR rule, are **not authoritative** and must not be resurrected by a future generator or importer.

## Current cumulative non-droid source census

| Measure | Working records |
|---|---:|
| Heroic (including mixed class) | **441** |
| Nonheroic-only | **70** |
| **Total non-droid NPC publication claims** | **511** |
| Known source identities with selected-field PDF checks | **276** |
| OCR source-text candidates pending PDF verification | **235** |
| Fully mechanically certified | 0 |
| Live Foundry runtime certified | 0 |
| Excluded droid NPC records | 154 |

### Current working counts by book

| Sourcebook | Heroic | Nonheroic | Active total | Excluded droid identities |
|---|---:|---:|---:|---:|
| Threats of the Galaxy | 82 | 8 | 90 | 25 |
| Knights of the Old Republic Campaign Guide | 62 | 8 | 70 | 13 |
| Legacy Era Campaign Guide | 56 | 6 | 62 | 12 |
| Scum and Villainy | 50 | 2 | 52 | 0 |
| Force Unleashed Campaign Guide | 31 | 19 | 50 | 6 |
| Clone Wars Campaign Guide | 34 | 5 | 39 | 26 |
| Rebellion Era Campaign Guide | 33 | 6 | 39 | 7 |
| Jedi Academy Training Manual | 36 | 1 | 37 | 0 |
| Star Wars Roleplaying Game: Saga Edition Core Rulebook | 19 | 7 | 26 | 13 |
| Galaxy of Intrigue | 20 | 6 | 26 | 5 |
| The Unknown Regions | 12 | 0 | 12 | 2 |
| Galaxy at War | 6 | 2 | 8 | 21 |

*These counts reflect current catalogs, superseding older OCR-only census snapshots. “Source-checked” does not mean mechanically certified.*

## Proposed shared NPC source schema (architecture approved; no production migration yet)

Use exactly one schema for both active catalogs with a category discriminator derived from class breakdown:

```json
{
  "sourceStatblockId": "<book+page+printed-entry+variant stable identity>",
  "name": "<exact printed NPC name>",
  "category": "heroic | nonheroic",
  "subjectKind": "organic_or_cyborg",
  "levels": {
    "heroic": 0, "nonheroic": 0, "total": 0,
    "classBreakdown": [{"className": "Nonheroic", "levels": 0}]
  },
  "challengeLevel": null,
  "provenance": {"bookId": "<book>", "printedPage": null, "pdfPage": null},
  "printedStatistics": {"abilities": {}, "hp": null, "defenses": {}, "bab": null},
  "canonicalAssetRefs": {
    "feats": [{"raw": "Point Blank Shot", "canonicalId": null, "verifiedUuid": null, "choice": null}],
    "talents": [], "forcePowers": [], "inventory": [], "relationships": []
  },
  "printedAttackProfiles": [{"raw": "<printed attack clause>", "weaponRef": null, "publishedBonus": null, "publishedDamage": null}],
  "audit": {"sourceVerification": "pending", "itemReferenceResolution": "pending", "runtimeVerification": "not-tested"}
}
```

**No competing implementations.** The canonical compendium document is the definition. The NPC owns an embedded instance for mutable inventory state, but that instance is derived from the canonical item. A printed attack is a distinct sourced profile and does not rewrite the base weapon definition. Talent, feat, equipment, species, power, ship and class relationships use their respective canonical V2 registries.

**Fail closed:** a same-name collision, missing canonical record, ambiguous scoped feat, or source discrepancy stays unresolved. Do not manufacture a second feat/weapon/ship or assume the runtime UUID from a name. Printed statblock mode and progression-legal mode remain separate, with explicit GM-governed conversion.

### Certification gates

1. **Book/page provenance and printed facts:** verify exact name, class steps, CL, core statistics, feats, talents, attacks and possessions against the printed PDF; the source book overrides OCR.
2. **Canonical identities:** verify item/talent/feat names, variants and scoped selections against existing V2 registries and actual Foundry pack UUIDs, including duplicate-name handling.
3. **Actor/runtime:** test final embedded items, attacks, defenses, feat/talent effects, skills, action economy and both NPC modes in Foundry v13. A PDF-verified row alone cannot pass this gate.

## Active mechanical checkpoints (non-droid only)


### Scum and Villainy — 52 known non-droid printed statblocks (source pass complete for known census)

- **Independent printed index:** page 223 lists **51 character statblock identities**. PDF page 224 (one-based). The book prints a **52nd full statblock, Tyber Zann**, on printed page 113 but omits him from that index.
- **Baseline:** 20 Heroic, 0 Nonheroic. **New:** 30 Heroic and 2 Nonheroic. **Now:** **50 Heroic + 2 Nonheroic = 52** book NPC identities.
- **All 52 known entries:** printed CL, class steps and selected statistics (six abilities, HP, damage threshold, BAB, Reflex/Fortitude/Will) visually checked against original pages. Distinguish this from exhaustive certification of attack rows, feats, talents, gear or live runtime.
- **Class fixes to earlier entries:** Jodo Kast is **Soldier 3 / Scout 4 / Gunslinger 3** (CL 10, p109); Zardra is **Scout 5 / Scoundrel 2 / Bounty Hunter 1** (CL 8, p115). Earlier wrong splits are documented in QA.
- **Printed/Index naming:** statblock **Zan Dane** (index “Zan Dare”); plural index entries **Sable Dawn Thugs / Assassins** and **Security Specialists** are one reusable printed source block each.
- **Notable mixed-class Heroic NPCs:** Moff Zerex, Hooligan, Ferrika Lazerra, Fetwin Porlo, Yalpor Waar, and Anjiliac Clan Thugs retain all Nonheroic levels in their separate class breakdowns.
- **Source anomaly:** Vordell prints **HP 35 and Threshold 8**, pending mechanical reconciliation; never silently overwrite the printed value.
- **Publication:** credits page 2 says **First Printing: November 2008**.
- **Canonical references:** checked selected feat manifest IDs and existing weapons/equipment/armor aggregate records in the connected repository; **no verified Foundry LevelDB UUIDs**, no new duplicate base items.
- **Files:** `SWSE_NPC_Scum_and_Villainy_Character_Index_Census.json`, `SWSE_NPC_Scum_and_Villainy_Print_Verified_Mechanics_Complete.json`, `SWSE_NPC_Scum_and_Villainy_Canonical_References_Working.json`, `SWSE_NPC_Scum_and_Villainy_Mechanical_Review_Queue.json`, `SWSE_NPC_Scum_and_Villainy_Completion_QA.json`.
- **Census limitation:** 51 index identities plus one unindexed statblock have been accounted for; do not claim no further unindexed statblocks exist without independent exhaustive page-by-page detection. **Full mechanical and runtime certification not completed.**

### Threats of the Galaxy

- Active staged non-droid mechanical evidence records: **90**.
- PDF-checked selected-field tranche rows retained: **12**.
- Outstanding printed PDF verification and real UUID resolution remains open.
- Evidence: `SWSE_NPC_Threats_Mechanical_Evidence_Rolling.json`; related Nonheroic/Heroic rows live only in the two source catalogs.

### Legacy Era Campaign Guide

- Active staged non-droid mechanical evidence records: **62**.
- PDF-checked selected-field tranche rows retained: **0**.
- Outstanding printed PDF verification and real UUID resolution remains open.
- Evidence: `SWSE_NPC_Legacy_Mechanical_Evidence_Rolling.json`; related Nonheroic/Heroic rows live only in the two source catalogs.

### Clone Wars Campaign Guide

- Active staged non-droid mechanical evidence records: **39**.
- PDF-checked selected-field tranche rows retained: **0**.
- Outstanding printed PDF verification and real UUID resolution remains open.
- Evidence: `SWSE_NPC_Clone_Wars_Mechanical_Evidence_Rolling.json`; related Nonheroic/Heroic rows live only in the two source catalogs.

### Force Unleashed Campaign Guide

- Active staged non-droid mechanical evidence records: **50**.
- PDF-checked selected-field tranche rows retained: **14**.
- Outstanding printed PDF verification and real UUID resolution remains open.
- Evidence: `SWSE_NPC_Force_Unleashed_Mechanical_Evidence_Rolling.json`; related Nonheroic/Heroic rows live only in the two source catalogs.

### Knights of the Old Republic Campaign Guide — 70 active non-droid entries

| Name | Catalog | Heroic / Nonheroic / Total | Printed CL | Page | Evidence |
|---|---|---|---:|---:|---|
| Gray Jedi | heroic | 5 / 0 / 5 | 5 | 131 | PDF |
| Jedi Covenanter | heroic | 7 / 0 / 7 | 7 | 131 | PDF |
| Jedi Shadow | heroic | 10 / 0 / 10 | 10 | 132 | PDF |
| Jedi Battlemaster | heroic | 12 / 0 / 12 | 12 | 133 | PDF |
| Jedi Watchman | heroic | 14 / 0 / 14 | 14 | 134 | PDF |
| Ulic Qel-Droma (Redeemed) | heroic | 17 / 0 / 17 | 17 | 135 | PDF |
| Lucien Draay | heroic | 15 / 0 / 15 | 15 | 136 | PDF |
| Zayne Carrick (as of the Padawan Massacre) | heroic | 7 / 0 / 7 | 7 | 136 | PDF |
| Bastila Shan (Jedi Civil War) | heroic | 17 / 0 / 17 | 17 | 137 | PDF |
| Jolee Bindo (Jedi Civil War) | heroic | 11 / 0 / 11 | 11 | 138 | PDF |
| Juhani (Jedi Civil War) | heroic | 8 / 0 / 8 | 8 | 139 | PDF |
| Vandar Tokare (Dark Wars) | heroic | 17 / 0 / 17 | 17 | 139 | PDF |
| The Jedi Exile (Dark Wars) | heroic | 15 / 0 / 15 | 15 | 140 | PDF |
| Visas Marr (Dark Wars) | heroic | 9 / 0 / 9 | 9 | 141 | PDF |
| Atris (Dark Wars) | heroic | 15 / 0 / 15 | 15 | 142 | PDF |
| Celeste Morne | heroic | 12 / 0 / 12 | 12 | 142 | PDF |
| Sith Commando | nonheroic | 0 / 8 / 8 | 2 | 148 | PDF |
| Sith Pilot | nonheroic | 0 / 6 / 6 | 2 | 148 | PDF |
| Sith Trooper | nonheroic | 0 / 4 / 4 | 1 | 148 | PDF |
| Sith Officer | heroic | 4 / 6 / 10 | 6 | 149 | PDF |
| Sith Student | heroic | 4 / 0 / 4 | 4 | 149 | PDF |
| Sith Assassin | heroic | 6 / 0 / 6 | 6 | 150 | PDF |
| Bladeborn | heroic | 10 / 0 / 10 | 10 | 151 | PDF |
| Sith Mage | heroic | 8 / 0 / 8 | 8 | 151 | PDF |
| Dark Lord of the Sith | heroic | 14 / 0 / 14 | 14 | 152 | PDF |
| Shadow Hand | heroic | 12 / 0 / 12 | 12 | 152 | PDF |
| Exar Kun (Great Sith War) | heroic | 20 / 0 / 20 | 20 | 153 | PDF |
| High Lady Brezwalt III (Restoration) | heroic | 16 / 0 / 16 | 16 | 154 | PDF |
| Darth Revan (Jedi Civil War) | heroic | 20 / 0 / 20 | 20 | 155 | PDF |
| Darth Bandon | heroic | 10 / 0 / 10 | 10 | 156 | PDF |
| Darth Malak (Jedi Civil War) | heroic | 20 / 0 / 20 | 20 | 156 | PDF |
| Saul Karath | heroic | 16 / 0 / 16 | 16 | 157 | PDF |
| Darth Traya (Dark Wars) | heroic | 20 / 0 / 20 | 20 | 158 | PDF |
| Darth Nihilus (Dark Wars) | heroic | 19 / 0 / 19 | 19 | 160 | PDF |
| Darth Sion (Dark Wars) | heroic | 19 / 0 / 19 | 19 | 160 | PDF |
| Republic Navy Admiral | heroic | 14 / 4 / 18 | 15 | 172 | PDF |
| Republic Navy Captain | heroic | 9 / 4 / 13 | 10 | 172 | PDF |
| Republic Navy Lieutenant | heroic | 4 / 4 / 8 | 5 | 173 | PDF |
| Republic Army Brigadier | heroic | 11 / 6 / 17 | 13 | 174 | PDF |
| Republic Army Officer | heroic | 5 / 3 / 8 | 6 | 174 | PDF |
| Elite Republic Army Trooper | nonheroic | 0 / 8 / 8 | 2 | 175 | PDF |
| Republic Army Recon Commando | heroic | 7 / 0 / 10 (3 unclassified printed) | 8 | 175 | PDF |
| Republic Army Trooper | nonheroic | 0 / 3 / 3 | 1 | 175 | PDF |
| Bao-Dur (Dark Wars) | heroic | 9 / 0 / 9 | 9 | 176 | PDF |
| Senator Haydel Goravvus | heroic | 12 / 3 / 15 | 13 | 177 | PDF |
| Mandalorian Crusader | heroic | 3 / 0 / 3 | 3 | 192 | PDF |
| Mandalorian Neo-Crusader Rally Master | heroic | 5 / 3 / 8 | 6 | 193 | PDF |
| Mandalorian Neo-Crusader Soldier | nonheroic | 0 / 4 / 4 | 1 | 193 | PDF |
| Mandalorian Neo-Crusader Marshal | heroic | 9 / 3 / 12 | 10 | 194 | PDF |
| Mandalorian Neo-Crusader Shock Trooper | heroic | 3 / 6 / 9 | 5 | 194 | PDF |
| Bendak Starkiller | heroic | 12 / 0 / 12 | 12 | 195 | PDF |
| Demagol | heroic | 15 / 0 / 15 | 15 | 196 | PDF |
| Rohlan Dyre | heroic | 13 / 0 / 13 | 13 | 197 | PDF |
| Cassus Fett | heroic | 17 / 0 / 17 | 17 | 198 | PDF |
| Mandalore the Indomitable | heroic | 19 / 0 / 19 | 19 | 199 | PDF |
| Mandalore the Ultimate | heroic | 18 / 0 / 18 | 18 | 200 | PDF |
| Lord Arkoh Adasca (Mandalorian Wars) | heroic | 13 / 0 / 13 | 13 | 209 | PDF |
| Brianna, the Last Handmaiden (upon joining the Exile) | heroic | 10 / 0 / 10 | 10 | 210 | PDF |
| Calo Nord | heroic | 13 / 0 / 13 | 13 | 211 | PDF |
| Marn “The Gryph” Hierogryph | heroic | 8 / 2 / 10 | 8 | 211 | PDF |
| Jarael | heroic | 8 / 0 / 8 | 8 | 214 | PDF |
| Mira (Dark Wars) | heroic | 6 / 0 / 6 | 6 | 214 | PDF |
| Mission Vao (in Taris Undercity) | heroic | 4 / 0 / 4 | 4 | 215 | PDF |
| Czerka Associate | nonheroic | 0 / 3 / 3 | 1 | 217 | PDF |
| Zaalbar (Jedi Civil War) | heroic | 4 / 0 / 4 | 4 | 217 | PDF |
| Czerka Scientist | heroic | 1 / 5 / 6 | 2 | 218 | PDF |
| Genoharadan Assassin | heroic | 10 / 0 / 10 | 10 | 218 | PDF |
| Krath Adept | heroic | 4 / 0 / 4 | 4 | 218 | PDF |
| Krath Commander | heroic | 6 / 0 / 6 | 6 | 219 | PDF |
| Krath Warrior | nonheroic | 0 / 5 / 5 | 1 | 219 | PDF |

### Clone Wars Campaign Guide — 39 active non-droid entries

| Name | Catalog | Heroic / Nonheroic / Total | Printed CL | Page | Evidence |
|---|---|---|---:|---:|---|
| Admiral Wullf Yularen | heroic | 4 / 0 / 4 | 4 | ? | OCR |
| Ahsoka Tano | heroic | 4 / 0 / 4 | 4 | ? | OCR |
| An’ya Kuro (The Dark Woman) | heroic | 16 / 0 / 16 | 16 | ? | OCR |
| ARC Trooper Alpha-17 | heroic | 8 / 6 / 14 | 10 | ? | OCR |
| Asajj Ventress | heroic | 13 / 0 / 13 | 13 | ? | OCR |
| Boba Fett (Episode Il!) | heroic | 7 / 0 / 7 | 7 | ? | OCR |
| Captain Argyus | heroic | 9 / 0 / 9 | 9 | ? | OCR |
| Chewbacca (Episode II!) | heroic | 6 / 0 / 6 | 6 | ? | OCR |
| Clone Blaze Trooper | heroic | 3 / 6 / 9 | 5 | ? | OCR |
| Clone Commando | heroic | 6 / 6 / 12 | 8 | ? | OCR |
| Clone Fighter Pilot | heroic | 4 / 0 / 4 | 6 | ? | OCR |
| Clone Jet Trooper | heroic | 2 / 6 / 8 | 4 | ? | OCR |
| Clone Naval Officer | heroic | 1 / 6 / 7 | 3 | ? | OCR |
| Clone Pilot | heroic | 2 / 6 / 8 | 4 | ? | OCR |
| Clone Shadow Trooper | heroic | 5 / 6 / 11 | 7 | ? | OCR |
| Commander Rex | heroic | 10 / 0 / 10 | 10 | ? | OCR |
| EduCorps Worker | heroic | 1 / 6 / 7 | 1 | ? | OCR |
| ExplorCorps Worker | heroic | 1 / 6 / 7 | 2 | ? | OCR |
| Galactic Marine | heroic | 4 / 6 / 10 | 6 | ? | OCR |
| Geonosian Elite Warrior | heroic | 2 / 3 / 5 | 3 | ? | OCR |
| Jedi Healer | heroic | 9 / 0 / 9 | 9 | ? | OCR |
| Jedi Instructor | heroic | 9 / 0 / 9 | 9 | ? | OCR |
| Mace Windu | heroic | 19 / 0 / 19 | 19 | ? | OCR |
| Merumeru | heroic | 5 / 0 / 5 | 6 | ? | OCR |
| Nahdar Vebb | heroic | 8 / 0 / 8 | 8 | ? | OCR |
| Plo Koon | heroic | 7 / 0 / 7 | 15 | ? | OCR |
| Quinlan Vos | heroic | 7 / 0 / 7 | 12 | ? | OCR |
| Saesee Tiin | heroic | 16 / 0 / 16 | 16 | ? | OCR |
| Salporin | heroic | 5 / 0 / 5 | 5 | ? | OCR |
| Sly Moore | heroic | 11 / 0 / 11 | 9 | ? | OCR |
| Tarfful | heroic | 12 / 0 / 12 | 12 | ? | OCR |
| Trandoshan Bounty Hunter | heroic | 5 / 3 / 8 | 6 | ? | OCR |
| Trandoshan Mercenary | heroic | 12 / 0 / 12 | 12 | ? | OCR |
| Whorm Loathsom | heroic | 5 / 6 / 11 | 7 | ? | OCR |
| Clone Scout Trooper | nonheroic | 0 / 6 / 6 | 2 | ? | OCR |
| Clone Shocktrooper | nonheroic | 0 / 4 / 4 | 1 | ? | OCR |
| Clone Subtrooper | nonheroic | 0 / 6 / 6 | 2 | ? | OCR |
| Geonosian Warrior | nonheroic | 0 / 3 / 3 | 1 | ? | OCR |
| MedCorps Worker | nonheroic | 0 / 6 / 6 | 1 | ? | OCR |

### Jedi Academy Training Manual — 37 active non-droid entries

| Name | Catalog | Heroic / Nonheroic / Total | Printed CL | Page | Evidence |
|---|---|---|---:|---:|---|
| Jedi Master Holocron Gatekeeper | heroic | 15 / 0 / 15 | 5 | 66 | PDF |
| Sith Lord Holocron Gatekeeper | heroic | 19 / 0 / 19 | 6 | 66 | PDF |
| Anoon Bondara | heroic | 16 / 0 / 16 | 16 | 94 | PDF |
| Arca Jeth | heroic | 15 / 0 / 15 | 15 | 95 | PDF |
| Cay Qel-Droma | heroic | 9 / 0 / 9 | 9 | 96 | PDF |
| Cilghal | heroic | 13 / 0 / 13 | 13 | 97 | PDF |
| Corran Horn | heroic | 13 / 0 / 13 | 13 | 98 | PDF |
| Dace Diath | heroic | 8 / 0 / 8 | 8 | 99 | PDF |
| Grand Master Luke Skywalker | heroic | 20 / 0 / 20 | 20 | 100 | PDF |
| Kieran Halcyon | heroic | 9 / 0 / 9 | 9 | 101 | PDF |
| Kyle Katarn, Jedi Battlemaster | heroic | 14 / 0 / 14 | 14 | 102 | PDF |
| Mara Jade Skywalker | heroic | 17 / 0 / 17 | 17 | 103 | PDF |
| Nomi Sunrider | heroic | 9 / 0 / 9 | 9 | 104 | PDF |
| Odan-Urr | heroic | 16 / 0 / 16 | 16 | 105 | PDF |
| Ooroo | heroic | 15 / 0 / 15 | 15 | 106 | PDF |
| Oss Willum | heroic | 10 / 0 / 10 | 10 | 107 | PDF |
| Shoaneb Culu | heroic | 7 / 0 / 7 | 7 | 108 | PDF |
| Thon | heroic | 15 / 0 / 15 | 15 | 109 | PDF |
| Tott Doneeta | heroic | 9 / 0 / 9 | 9 | 110 | PDF |
| Azrakel | heroic | 6 / 0 / 6 | 6 | 114 | PDF |
| Blackguard Minion | nonheroic | 0 / 3 / 3 | 1 | 115 | PDF |
| Blackguard Wilder | heroic | 3 / 3 / 6 | 4 | 115 | PDF |
| Brakiss | heroic | 11 / 0 / 11 | 11 | 116 | PDF |
| Carnor Jax | heroic | 16 / 0 / 16 | 16 | 117 | PDF |
| Freedon Nadd, Dark Side Spirit | heroic | 15 / 0 / 15 | 15 | 119 | PDF |
| Hethrir | heroic | 7 / 0 / 7 | 7 | 120 | PDF |
| Irek Ismaren (as Lord Nyax) | heroic | 12 / 0 / 12 | 12 | 121 | PDF |
| Kueller | heroic | 9 / 0 / 9 | 9 | 122 | PDF |
| Massassi Abomination | heroic | 10 / 0 / 10 | 10 | 123 | PDF |
| Nightsister of Dathomir | heroic | 12 / 0 / 12 | 12 | 124 | PDF |
| Prophet of the Dark Side | heroic | 9 / 0 / 9 | 9 | 125 | PDF |
| Sedriss | heroic | 14 / 0 / 14 | 14 | 126 | PDF |
| Junior Student of the Shadow Academy | heroic | 2 / 0 / 2 | 2 | 127 | PDF |
| Senior Student of the Shadow Academy | heroic | 6 / 0 / 6 | 6 | 127 | PDF |
| Sorcerer of Tund | heroic | 11 / 0 / 11 | 11 | 128 | PDF |
| Tamith Kai | heroic | 10 / 0 / 10 | 10 | 129 | PDF |
| Xanatos | heroic | 9 / 0 / 9 | 9 | 130 | PDF |

### Rebellion Era Campaign Guide — 27 active non-droid entries

| Name | Catalog | Heroic / Nonheroic / Total | Printed CL | Page | Evidence |
|---|---|---|---:|---:|---|
| Airen Cracken (Episode VI) | heroic | 10 / 0 / 10 | 10 | ? | OCR |
| Bib Fortuna (Episode VI) | heroic | 5 / 0 / 5 | 5 | ? | OCR |
| Biggs Darklighter (Episode IV) | heroic | 4 / 0 / 4 | 4 | ? | OCR |
| Deena Shan (Episode V) | heroic | 5 / 0 / 5 | 5 | ? | OCR |
| General Carlist Rieekan (Episode V) | heroic | 12 / 0 / 12 | 12 | ? | OCR |
| Grand Moff Trachta | heroic | 5 / 6 / 11 | 7 | ? | OCR |
| Jabba the Hutt (Episode VI) | heroic | 12 / 0 / 12 | 12 | ? | OCR |
| Janek Sunber | heroic | 1 / 2 / 3 | 6 | ? | OCR |
| Lobot (Episode V) | heroic | 6 / 0 / 6 | 6 | ? | OCR |
| Nera Dantels (Episode V) | heroic | 5 / 0 / 5 | 5 | ? | OCR |
| Nien Nunb (Episode VI) | heroic | 8 / 0 / 8 | 8 | ? | OCR |
| Rebel Honor Guard | heroic | 3 / 6 / 9 | 5 | ? | OCR |
| Rebel Marksman | heroic | 3 / 3 / 6 | 4 | ? | OCR |
| Resistance Leader | heroic | 5 / 0 / 5 | 5 | ? | OCR |
| Rogue Squadron Pilot | heroic | 8 / 0 / 8 | 8 | ? | OCR |
| SpecForce Infiltrator | heroic | 7 / 0 / 7 | 7 | ? | OCR |
| SpecForce Officer | heroic | 6 / 3 / 9 | 7 | ? | OCR |
| Storm Commando | heroic | 7 / 6 / 13 | 9 | ? | OCR |
| Swamptrooper | heroic | 4 / 4 / 8 | 5 | ? | OCR |
| Wicket (Episode VI) | heroic | 3 / 0 / 3 | 3 | ? | OCR |
| Wing Guard (Episode V) | heroic | 3 / 3 / 6 | 4 | ? | OCR |
| Winter (Episode VI) | heroic | 3 / 0 / 3 | 3 | ? | OCR |
| Zann Consortium Defiler | heroic | 6 / 0 / 6 | 6 | ? | OCR |
| Gamorrean Guard (Episode VI) | nonheroic | 0 / 6 / 6 | 2 | ? | OCR |
| Novatrooper | nonheroic | 0 / 9 / 9 | 3 | ? | OCR |
| Rebel Cell Member | nonheroic | 0 / 2 / 2 | 1 | ? | OCR |
| Seatrooper | nonheroic | 0 / 6 / 6 | 2 | ? | OCR |

### Star Wars Roleplaying Game: Saga Edition Core Rulebook — 26 active non-droid entries

| Name | Catalog | Heroic / Nonheroic / Total | Printed CL | Page | Evidence |
|---|---|---|---:|---:|---|
| ARC Trooper | heroic | 6 / 6 / 12 | 8 | 282 | PDF |
| Assassin | heroic | 5 / 0 / 5 | 5 | 282 | PDF |
| Boba Fett (Episode IV) | heroic | 15 / 0 / 15 | 15 | 270 | PDF |
| Bounty Hunter | heroic | 6 / 4 / 10 | 7 | 283 | PDF |
| Chewbacca (Episode VI) | heroic | 10 / 0 / 10 | 10 | 266 | PDF |
| Clone Trooper Commander | heroic | 3 / 6 / 9 | 5 | 282 | PDF |
| Crime Lord | heroic | 8 / 0 / 8 | 8 | 283 | PDF |
| Dark Side Marauder | heroic | 4 / 0 / 4 | 4 | 284 | PDF |
| Darth Vader (Episode IV) | heroic | 19 / 0 / 19 | 19 | 261 | PDF |
| Emperor Palpatine (Episode III) | heroic | 20 / 0 / 20 | 20 | 269 | PDF |
| General Grievous | heroic | 14 / 0 / 14 | 14 | 271 | PDF |
| Han Solo (Episode VI) | heroic | 12 / 0 / 12 | 12 | 265 | PDF |
| Imperial Officer | heroic | 4 / 4 / 8 | 5 | 280 | PDF |
| Lando Calrissian (Episode VI) | heroic | 8 / 0 / 8 | 8 | 267 | PDF |
| Leia Organa (Episode VI) | heroic | 10 / 0 / 10 | 10 | 264 | PDF |
| Luke Skywalker (Episode VI) | heroic | 11 / 0 / 11 | 11 | 264 | PDF |
| Obi-Wan Kenobi (Episode III) | heroic | 14 / 0 / 14 | 14 | 262 | PDF |
| Senator Padmé Amidala (Episode III) | heroic | 10 / 0 / 10 | 10 | 263 | PDF |
| Yoda (Episode III) | heroic | 20 / 0 / 20 | 20 | 268 | PDF |
| Clone Trooper | nonheroic | 0 / 6 / 6 | 2 | 281 | PDF |
| Elite Rebel Trooper | nonheroic | 0 / 6 / 6 | 2 | 281 | PDF |
| Heavy Stormtrooper | nonheroic | 0 / 8 / 8 | 2 | 279 | PDF |
| Rebel Trooper | nonheroic | 0 / 3 / 3 | 1 | 280 | PDF |
| Scout Trooper | nonheroic | 0 / 6 / 6 | 2 | 279 | PDF |
| Stormtrooper | nonheroic | 0 / 4 / 4 | 1 | 279 | PDF |
| Thug | nonheroic | 0 / 2 / 2 | 1 | 284 | PDF |

### Galaxy of Intrigue — 22 active non-droid entries

| Name | Catalog | Heroic / Nonheroic / Total | Printed CL | Page | Evidence |
|---|---|---|---:|---:|---|
| Amar Cros | heroic | 10 / 0 / 10 | 10 | ? | OCR |
| Ananah Kragana | heroic | 10 / 0 / 10 | 10 | ? | OCR |
| Corporate Sector Assassin | heroic | 5 / 0 / 5 | 5 | ? | OCR |
| Corporate Sector Assassin (A) | heroic | 5 / 0 / 5 | 5 | ? | OCR |
| Corporate Sector Commando | heroic | 4 / 0 / 4 | 4 | ? | OCR |
| Deluge Facility Guard (G) | heroic | 1 / 6 / 7 | 3 | ? | OCR |
| Duros Officials (2) | heroic | 7 / 0 / 7 | 7 | ? | OCR |
| Finvarra | heroic | 3 / 0 / 3 | 3 | ? | OCR |
| Frizz (F) | heroic | 2 / 0 / 2 | 2 | ? | OCR |
| Ghia Preyssola | heroic | 6 / 0 / 6 | 6 | ? | OCR |
| Kal Jorek (J) | heroic | 3 / 0 / 3 | 3 | ? | OCR |
| Karvas Toll (K) | heroic | 8 / 0 / 8 | 8 | ? | OCR |
| Loodux (L) | heroic | 9 / 0 / 9 | 9 | ? | OCR |
| Malvina Clan Scout (S) | heroic | 3 / 0 / 3 | 3 | ? | OCR |
| Sith Descendant (S) | heroic | 1 / 3 / 4 | 2 | ? | OCR |
| Yrssk (Y) | heroic | 5 / 0 / 5 | 5 | ? | OCR |
| Zerik | heroic | 8 / 0 / 8 | 8 | ? | OCR |
| Corporate Sector Mine Guard (G) | nonheroic | 0 / 6 / 6 | 2 | ? | OCR |
| Corporate Sector Miner (M) | nonheroic | 0 / 3 / 3 | 1 | ? | OCR |
| Deluge Facility Technician (T) | nonheroic | 0 / 4 / 4 | 1 | ? | OCR |
| Joruba Consortium Troubleshooter Team Member | nonheroic | 0 / 6 / 6 | 2 | ? | OCR |
| Teviun | nonheroic | 0 / 4 / 4 | 1 | ? | OCR |

### Scum and Villainy — 20 active non-droid entries

| Name | Catalog | Heroic / Nonheroic / Total | Printed CL | Page | Evidence |
|---|---|---|---:|---:|---|
| Blockade Runner | heroic | 8 / 0 / 8 | 8 | 117 | PDF |
| Booster Terrik | heroic | 12 / 0 / 12 | 12 | 107 | PDF |
| BoShek | heroic | 8 / 0 / 8 | 8 | 106 | PDF |
| Boushh | heroic | 10 / 0 / 10 | 10 | 108 | PDF |
| Brawler | heroic | 5 / 0 / 5 | 5 | 117 | PDF |
| Data Slicer | heroic | 7 / 0 / 7 | 7 | 118 | PDF |
| Enforcer | heroic | 5 / 0 / 5 | 5 | 119 | PDF |
| Expert Assassin | heroic | 8 / 0 / 8 | 8 | 120 | PDF |
| Fixer | heroic | 7 / 0 / 7 | 7 | 120 | PDF |
| Jodo Kast | heroic | 10 / 0 / 10 | 10 | 109 | PDF |
| Jorj Car'das | heroic | 12 / 0 / 12 | 12 | 110 | PDF |
| Mirax Terrik Horn | heroic | 10 / 0 / 10 | 10 | 111 | PDF |
| Moxin Tark | heroic | 11 / 0 / 11 | 11 | 111 | PDF |
| Notorious Outlaw | heroic | 8 / 0 / 8 | 8 | 121 | PDF |
| Prince Xizor | heroic | 16 / 0 / 16 | 16 | 112 | PDF |
| Snoova | heroic | 10 / 0 / 10 | 10 | 112 | PDF |
| Space Transport Pilot | heroic | 7 / 0 / 7 | 7 | 121 | PDF |
| Tyber Zann | heroic | 13 / 0 / 13 | 13 | 113 | PDF |
| Zam Wesell | heroic | 10 / 0 / 10 | 10 | 114 | PDF |
| Zardra | heroic | 8 / 0 / 8 | 8 | 115 | PDF |

### The Unknown Regions — 12 active non-droid entries

| Name | Catalog | Heroic / Nonheroic / Total | Printed CL | Page | Evidence |
|---|---|---|---:|---:|---|
| 2 Sando’s Hired Blasters (H) | heroic | 1 / 9 / 10 | 6 | ? | OCR |
| 4 Eeook Security Agent | heroic | 6 / 0 / 6 | 6 | ? | OCR |
| 4 Sando's Boys (B) | heroic | 5 / 9 / 14 | 8 | ? | OCR |
| 5 Thugs | heroic | 6 / 0 / 6 | 6 | ? | OCR |
| Blessed Toxmalb | heroic | 16 / 0 / 16 | 16 | ? | OCR |
| Captain Ness | heroic | 10 / 0 / 10 | 10 | ? | OCR |
| Lorgrombo | heroic | 3 / 15 / 18 | 8 | ? | OCR |
| Master Cult Adept (M) | heroic | 4 / 3 / 7 | 5 | ? | OCR |
| O'reenian Military Supervisor (M) | heroic | 8 / 0 / 8 | 8 | ? | OCR |
| Sando (S) | heroic | 13 / 0 / 13 | 13 | ? | OCR |
| Vagaari Infiltrator | heroic | 3 / 6 / 9 | 5 | ? | OCR |
| Verinos | heroic | 8 / 0 / 8 | 8 | ? | OCR |

### Galaxy at War — 8 active non-droid entries

| Name | Catalog | Heroic / Nonheroic / Total | Printed CL | Page | Evidence |
|---|---|---|---:|---:|---|
| Army Soldier | heroic | 2 / 3 / 5 | 3 | ? | OCR |
| Black Sun Pirate (P) | heroic | 4 / 6 / 10 | 6 | ? | OCR |
| Braxus Lyn | heroic | 3 / 3 / 6 | 4 | ? | OCR |
| Commander Zolghast | heroic | 3 / 6 / 9 | 5 | ? | OCR |
| Geonosian Bodyguard | heroic | 2 / 3 / 5 | 3 | ? | OCR |
| Pleth Juun | heroic | 4 / 0 / 4 | 4 | ? | OCR |
| Ambusher | nonheroic | 0 / 6 / 6 | 2 | ? | OCR |
| Field Medic | nonheroic | 0 / 6 / 6 | 2 | ? | OCR |

## Quality gate and exclusions

- Historical non-droid working census was **438** before tranche 03, after nine additional KOTOR print-discovered identities (previous non-droid baseline: 429; earlier all-types baseline: 579). **154** previous rows excluded; the original full research baseline is available in `SWSE_NPC_Pre_Droid_Exclusion_Audit_Archive.zip`.
- No active source catalog, mechanical evidence, print tranche, or droid ownership crosswalk creates or retains a droid NPC mechanic.
- Non-droid entries in the active catalogs have passed structural identity uniqueness and class-total/category checks; source OCR claims remain provisional.
- Each printed-page and UUID certification stage must be rerun against this revised non-droid population. Previous droid-only tranches do not count toward active printed mechanics.
- External SSOT registries for droids, ships, feats, talents, equipment and weapons are **not** changed.
- This local checkpoint contains **no new Foundry runtime validation**. Nothing was pushed to GitHub.


## KOTOR Checkpoint 5 — Remaining 12 active non-droid candidates (local, 2026-11-27)

- **Selected-field print-check completion:** 70/70 currently catalogued KOTOR non-droid NPC entries now have PDF page, published CL, class line, abilities, HP, DT, BAB, defenses and selected attacks checked. This is an **active-census checkpoint**, not proof of an exhaustive full-book census or complete mechanical certification.
- 12 sourcebook checks in `SWSE_NPC_KOTOR_Print_Verified_Mechanics_Tranche_05.json`: Recon Commando (p175), Lord Arkoh Adasca (p209), Marn (p211), Jarael (p214), Mission Vao (p215), Zaalbar and Czerka Associate (p217), Czerka Scientist, GenoHaradan Assassin and Krath Adept (p218), Krath Commander and Krath Warrior (p219).
- **Corrections:** Lord Arkoh Adasca's missing Corporate Agent 6 levels restored (Noble 7 / Corporate Agent 6); OCR name `Zaalbar VJedi Civil War)` corrected to `Zaalbar (Jedi Civil War)`. The printed class line for Republic Army Recon Commando is `untrained 3/scout 7`, explicitly **not** auto-translated into Nonheroic; three levels stored as `unclassifiedPrintedLevels`, total printed level 10, and import remains blocked.
- Canonical weapon IDs matched against repository `packs/weapons.db` (repository-only; actual Foundry v13 document UUID resolution not live tested). Printed attack formulas and NPC-specific equipment instance state remain separate.
- **Next gates:** exact feat/talent/Force identity resolution, full attack alternative and possessions transcription, V2 formulas vs printed exceptions, full-book source completeness, and live Foundry tests. No production writes or GitHub pushes.


## Jedi Academy Training Manual — Checkpoint 1 (local, 2026-11-27)

The next sourcebook in descending **active non-droid candidate count** is the *Jedi Academy Training Manual*. Its preliminary 31 OCR candidates became **33** after inspecting printed pages 94–102: **Dace Diath**, Jedi 7 / Jedi Knight 1, CL 8, p99, and **Kieran Halcyon**, Jedi 7 / Jedi Knight 2, CL 9, p101, were missing. Both are distinct non-droid heroic statblocks.

- **9 selected-field PDF-checked records:** Anoon Bondara (p94), Arca Jeth (p95), Cay Qel-Droma (p96), Cilghal (p97), Corran Horn (p98), Dace Diath (p99), Grand Master Luke Skywalker (p100), Kieran Halcyon (p101), Kyle Katarn (p102). 24 active candidates remain pending PDF checks; the full-book census could still grow.
- Selected printed fields: name, class levels, CL, six abilities, HP, damage threshold, BAB, three defenses, and selected printed attack alternatives. Not all feats, talents, Force powers, possessions, spell effects, or variants have been fully certified.
- Canonical feat/weapon identities recorded as repository ID candidates. **Dual-phase and short lightsabers:** the repository entries seen are chassis records; the inventory item must use the authoritative complete weapon contract. Do not silently treat a chassis item as a complete lightsaber UUID.
- Reuse existing V2 feat, item, equipment, and character engines. No invented feats, replacement weapon mechanics, droid records, GitHub writes, or live Foundry imports.

### KOTOR source-versus-canonical weapon exception

The *printed* KOTOR attack rows for Republic Army Recon Commando (p175) and Krath Warrior (p219) say **heavy blaster pistol 3d6**, while the existing canonical Blaster Pistol, Heavy repository entry (`weapon-heavy-blaster-pistol`) has **3d8**. This is **not** permission to alter the shared weapon or silently rewrite the published attack: retain both sources with a mechanical discrepancy requiring adjudication.


## Jedi Academy Training Manual — Checkpoint 2 Closeout (2026-11-27, supersedes Checkpoint 1 counts)

- **37/37 currently identified NON-DROID actor statblocks:** printed-page selected-field review completed. 36 Heroic (including the mixed-class Blackguard Wilder), 1 Nonheroic (Blackguard Minion). This is a full pass over the *known population*, **not** full mechanical certification or proof of exhaustive identification across every book page.
- Recovered four omitted identities: **Azrakel** (Jedi* 6, CL 6, p114), **Blackguard Minion** (Nonheroic 3, CL 1, p115), **Brakiss** (Noble 1/Jedi 7/Force Adept 3, CL 11, p116), **Sorcerer of Tund** (Noble 7/Force Adept 4, CL 11, p128). Earlier Checkpoint 1 had already recovered Dace Diath and Kieran Halcyon.
- Repaired missing printed **Jedi*** levels: **Blackguard Wilder** Nonheroic 3/Jedi* 3, **Hethrir** Noble 2/Jedi* 5, **Irek Ismaren (as Lord Nyax)** Scoundrel 1/Jedi* 6/Force Adept 5, and **Sedriss** Soldier 6/Jedi* 2/Force Adept 6. This asterisk is a story/rules annotation about training without formal Jedi Order membership. It does not change the Jedi class level's heroic status. The OCR `lrek` spelling was corrected to `Irek` with the original sourceCandidateId retained as historical evidence.
- **Nonstandard actor models deliberately unresolved:** the two holocron gatekeepers on p66–67 have no physical HP/Ref/Fort/BAB/STR/DEX/CON and have printed CL 5 and 6 despite longer class histories. Freedon Nadd p119 is a dark side spirit using a template, with no CON. These cannot be passed through ordinary humanoid actor hydrators without explicit runtime contracts.
- **Canonical reuse:** printed items are linked only to repository-confirmed weapon IDs when unambiguous. Actual Foundry document UUIDs are NOT live-verified. Weapon chassis are not automatically fully assembled lightsabers. The feat crosswalk is an identity candidate layer, and scoped/repeat feats, talent tree identities, Force powers, item upgrades and attack alternatives still require dedicated certification.
- `SWSE_NPC_Jedi_Academy_Print_Verified_Mechanics_Tranche_01.json` retains the initial nine; `...Tranche_02.json` adds 28 checked entries. Selected printed statistics are separated from unverified working OCR transcriptions for feats/talents/possessions. `SWSE_NPC_Jedi_Academy_Mechanical_Review_Queue.json` still lists 37 rows for the **next certification gate**, not re-review of their identity and selected numbers.
- **Scope:** all droids remain excluded. No repository/Foundry writes or actor imports. All data local.



## Rebellion Era Campaign Guide — completed non-droid selected-field source pass (2026-11-27)

The printed character index (41 entries) is the independent census boundary for this pass: **39 non-droid NPCs** and **two excluded droids (4-LOM, IG-88)**. The original OCR discovery had 27 non-droid candidates; **12 complete statblocks were missing** and have now been restored. All 39 have unique book/page source identities, an exact printed CL, a heroic/nonheroic class split, and selected printed numerical mechanics derived from page-by-page visual review. Printed page and one-based PDF page are both stored and do not use the same offset. This is *not* full feat/talent/gear/action certification.

### Recovered book identities

| NPC | Printed class split | CL | Printed page |
|---|---|---:|---:|
| Blackhole Stormtrooper | Nonheroic 5 | 1 | 121 |
| Espo Trooper | Nonheroic 6 | 2 | 155 |
| SpecForce Marine | Nonheroic 3/Soldier 3 | 4 | 97 |
| SpecForce Guerrilla | Nonheroic 3/Scout 4 | 5 | 96 |
| Espo Elite Trooper | Nonheroic 6/Soldier 5 | 7 | 155 |
| Spacetrooper | Nonheroic 6/Soldier 4/Scoundrel 1 | 7 | 123 |
| Derek "Hobbie" Klivian (Episode VI) | Soldier 6/Scoundrel 1/Ace Pilot 1 | 8 | 103 |
| Tycho Celchu (Episode VI) | Soldier 7/Ace Pilot 1 | 8 | 100 |
| Wes Janson (Episode VI) | Soldier 7/Ace Pilot 1 | 8 | 102 |
| Wedge Antilles (Episode VI) | Scoundrel 1/Soldier 6/Ace Pilot 2 | 9 | 99 |
| Admiral Ackbar (Episode VI) | Noble 5/Soldier 2/Officer 4 | 11 | 99 |
| Dengar | Scout 5/Scoundrel 1/Soldier 1/Bounty Hunter 4 | 11 | 145 |

### Corrections and exceptional mechanics

- **Janek Sunber:** source says **Nonheroic 2 / Soldier 5 / Officer 1**, CL 6, printed p.126. OCR read `soldier S`; the prior catalog lost five levels. The correct total is 8 levels (6 heroic and 2 Nonheroic). No invented class progression was used.
- **Rogue Squadron Pilot and Resistance Leader:** the TXT's two-column extraction combined the statblocks. Their distinct published BAB, HP, defenses and ability scores are restored from printed p.95.
- **Spacetrooper and Storm Commando:** printed p.123; TXT crossed the two NPCs' numbers. Spacetrooper is Nonheroic 6/Soldier 4/Scoundrel 1 with hp 30, Ref 23/Fort 23/Will 16. Storm Commando is Nonheroic 6/Soldier 3/Scout 4 with hp 62, Ref 22/Fort 19/Will 18. Complex equipment/attack modes remain separate certification work.
- **Blackhole Stormtrooper:** printed p.121 CL **1** (OCR corrupted the CL label). Nonheroic 5.
- **Lobot:** included as an organic/cyborg human, **not a droid**; AJ-6 computer-linked augment requires the existing cybernetics authority.
- **Dengar:** published attack modes and damage must not rewrite the shared Blaster Rifle's base record.
- **Equipment/feat provenance:** all canonical candidate IDs are traced to the aggregate weapon/armor/equipment packs or the 353-feat identity manifest. A syntactically plausible `Compendium...` UUID is a *candidate*, not a runtime-validated document UUID. No NPC-owned duplicate weapon base records are created.

The Rebellion source pass is **complete for the 39 character-index-grounded non-droid statblocks**. Full feat choice parsing, all attack variants, talent and special ability execution, item hydration, and live Foundry v13 import are **not yet mechanically certified**.

### Rebellion package documents

- `SWSE_NPC_Rebellion_Print_Verified_Mechanics_Complete.json` — 39 source-book identities, class splits, CL, stats, limited attack examples, provenance and status.
- `SWSE_NPC_Rebellion_Character_Index_Census.json` — independent 41→39 book index census reconciliation.
- `SWSE_NPC_Rebellion_Canonical_References_Working.json` — exact repository-backed item and feat IDs, with live-UUID gate.
- `SWSE_NPC_Rebellion_Mechanical_Review_Queue.json` — outstanding full-certification issues, no pending source identity/CL/class candidates.
- `SWSE_NPC_Rebellion_Completion_QA.json` — before/after counts, PDF checksum, exclusions and structural QA.


## Galaxy of Intrigue — Character Index Source Pass Complete (2026-11-27)

**Publication:** First printing January 2010 (PDF credits, PDF page 3).

**Scope:** Non-droid NPCs with Heroic or Nonheroic class levels, independent of the droid, beast, and vehicle systems. This is a **printed source and selected-numerical-field checkpoint**, not complete Foundry V13 mechanical certification. No repository changes.

- **Printed character index:** 26 entries on printed p223, excluding independently indexed droids, creatures, and starships. All 26 are represented by one non-droid NPC source identity. The Joruba Consortium Troubleshooter Team Member entry is indexed at p159 but its actual printed statblock is on p158.
- **Prior source-text catalog:** 22 candidates, one duplicate Corporate Sector Assassin (A) lead. The printed character index has just one Corporate Sector Assassin statblock (p207). Encounter references to two individual assassins do not create a second source statblock. Preserve excluded OCR sourceCandidateId in this book's JSON evidence.
- **Recovered missing statblocks (5):** Assassin (male Zabrak), Joruba Consortium Technician (CL 0, Nonheroic 2), Koon Odan, Mon Calamari Radical, Tehlan Aleece. These are separate printed character statblocks.
- **Corrected identity:** `Teviun` OCR -> **Tevlun**; encounter map labels `(G)`, `(A)`, `(S)` and numerical combatant counts denote placements/multiplicity, not distinct published record identities. Original candidate IDs preserved.
- **Heroic classification:** 20 Heroic; 6 Nonheroic-only. Mixed Nonheroic 3/Scout 1 Sith Descendant and Nonheroic 6/Soldier 1 Deluge Facility Guard remain Heroic.
- **PDF selected fields reviewed for all 26:** name, source printed page (with actual PDF page locator), Challenge Level, class-level split, six abilities, HP, threshold, BAB, Reflex/Fortitude/Will. Printed attacks, skills, feats, talents and possessions are staged separately; they are **not** fully certified and actor item UUIDs are not live-tested.
- **Canonical reuse candidates:** verified against repository aggregate weapon/armor/equipment files and 353-feat canonical identity manifest; retain exact canonical IDs and unresolved live UUIDs. No invented NPC-only base items.
- **Source anomaly:** Corporate Sector Commando attack row has an editorial note attached to the second blaster-pistol mode; do not guess the missing mode qualifier.
- **Cumulative non-droid working census:** **479 NPCs (411 Heroic / 68 Nonheroic)**; **244** selected-field PDF-checked, **235** awaiting selected-field PDF review. Excluded droids unchanged: **154**. All full mechanical and runtime import certifications remain outstanding.
- **Data:** `SWSE_NPC_Galaxy_of_Intrigue_Print_Verified_Mechanics_Complete.json`, `SWSE_NPC_Galaxy_of_Intrigue_Canonical_References_Working.json`, `SWSE_NPC_Galaxy_of_Intrigue_Mechanical_Review_Queue.json`, `SWSE_NPC_Galaxy_of_Intrigue_Completion_QA.json`.


## Galaxy at War — 11-indexed-NPC source checkpoint (2026-11-27)

- **Source authority:** *Galaxy at War* printed character index p223 (PDF p224), and rendered source statblocks at printed pp174, 178, 182–183, 190, 194, 208–209, and 220 (PDF +1). Credits page PDF p3 says **First Printing: September 2009**. TXT discovery and its corrupted OCR do not establish mechanical certification.
- **Census:** 11 printed non-droid character entries, **8 Heroic** (including mixed-class), **3 Nonheroic-only**, all 11 with name, CL, complete class split, STR/DEX/CON/INT/WIS/CHA, HP, damage threshold, BAB, Reflex/Fortitude/Will checked against page images.
- **Three missing records recovered:** Varan Cormin (CL 1; Nonheroic 4; p178), Ambusher Officer (CL 5; Nonheroic 4/Noble 3/Officer 1; p183), and Malva Greeku (CL 10; Scoundrel 6/Noble 3/Gunslinger 1; p194).
- **Identity discipline:** Commander Zolghast is printed on pp208 and 220 but is one NPC identity; repeated appearances or multiple battlefield instances do not create duplicate source actors. Droids, creatures, vehicles and ships remain out of scope.
- **Source-specific items and effects to finish:** Varan's welding torch is explicitly treated as a stun baton and coveralls as blast helmet/vest. The Geonosian bodyguard electro-staff is not a double weapon, and sonic damage cannot be deflected by a lightsaber. Commander Zolghast has a +5 scoped Fortitude/Will bonus against Use the Force checks, not general immunity. Braxus Lyn's Force Thrust/Rebuke and Malva Greeku's Double Attack each require dedicated actor effect modeling.
- **Reuse-only references:** Existing V2 pack IDs for blaster pistols/rifles/carbines, armor, medical gear and canonical feat identities were checked against GitHub source aggregates and canonical 353-feat manifest. These are candidate source IDs, **not verified installed LevelDB UUIDs**. Any unproven variant remains unresolved.
- **Cumulative:** **514** active non-droid NPC candidates (**443 Heroic / 71 Nonheroic**), **287** selected-field PDF-checked, **227** awaiting PDF review; **154** excluded droid historical entries. **0** full mechanical certifications and **0** runtime-tested Foundry Actor imports.
- **Artifacts:** `SWSE_NPC_Galaxy_at_War_Character_Index_Census.json`, `SWSE_NPC_Galaxy_at_War_Print_Verified_Mechanics_Complete.json`, `SWSE_NPC_Galaxy_at_War_Canonical_References_Working.json`, `SWSE_NPC_Galaxy_at_War_Mechanical_Review_Queue.json`, `SWSE_NPC_Galaxy_at_War_Completion_QA.json`.
- **Status:** All 11 indexed, non-droid character records have selected-field source checks; full sourcebook exhaustive unindexed-discovery check, mechanical certification, and Foundry v13 runtime validation remain separate gates. **LOCAL ONLY — no GitHub mutation.**


## The Unknown Regions — Known Class-Bearing Non-Droid NPC Source Pass (2026-11-27)

**Publication:** First Printing: March 2010, as printed on PDF page 3 of *The Unknown Regions*. PDF source SHA-256: `43a69aa7974ed4aeb52b57ba28b3466c2ed9f54bd73fe5d5295b744bfe1bd55b`.

**Source discovery:** The book has no independent printed character-statblock index. A complete searchable-PDF page scan located 21 class-bearing statblock presentations: **15 leveled non-droid NPC source identities** and **6 droid records outside this NPC project**. All 15 non-droid entries have been inspected against the printed pages, including continued statblocks and OCR-confusable 8/B, 0/O, and 5/S numerals. This is a strong class-line census checkpoint but does **not** prove that an otherwise OCR-obscured or unindexed NPC cannot exist; broader exhaustiveness is a separately recorded gate.

- **Census reconciliation:** Prior Unknown Regions working list 12, recovered **Elder Ruthic**, **Dilta**, and **Cult Acolytes**, now **15** (13 Heroic, 2 Nonheroic-only). The new records have source IDs and page locators. Historical candidate identifiers for the prior 12 were preserved.
- **Special classifications:** Elder Ruthic is Noble 4 / Soldier 3, CL 7 (p142); Dilta is Nonheroic 1, **CL 0** (p193); six Cult Acolytes use one Nonheroic 8, CL 2 printed source template (pp202–203). Lorgrombo (Nonheroic 15/Noble 3), Vagaari Infiltrator (Nonheroic 6/Scoundrel 3), and Sando's Boys (Nonheroic 9/Noble 5) are Heroic due to their heroic levels.
- **Squad handling:** Two Large Human squads of Sando's Hired Blasters use **one** source identity, with a squad's special area attacks, damage rules and grab/grapple immunity retained for dedicated actor behavior. Do not flatten it to a normal individual or duplicate its statblock.
- **Book-page continuation:** Captain Ness (p129), Blessed Toxmalb (p145), Cult Acolytes (pp202–203), Sando (p222), and Sando's Boys (pp222–223) require preservation of two-column or cross-page text context.
- **Canonical reuse gate:** Existing feat and weapon/armor/equipment document IDs were matched against `docflowGM/foundryvtt-swse`, branch `refactor/v2-architectural-realignment`. Reuse candidate base documents; do not invent a shrapnel-pistol base weapon, shadow crown, ceremonial armor base, or duplicate canonical feat. Actual Foundry Compendium UUIDs were **not** live verified.
- **Mechanical exceptions:** Printed shrapnel pistol is treated as slugthrower pistol; ceremonial gloves as combat gloves; Sando's Hired Blasters require squad mechanics; Blessed Toxmalb requires darkflies, immunity and shadow crown custom effects; full feat/talent and action rules remain pending.

### Selected-field source identities

| NPC | Printed classes | CL | Source page |
|---|---|---:|---:|
| Captain Ness | 5 Noble / 2 Soldier / 3 Officer | 10 | 129 |
| Lorgrombo | 15 Nonheroic / 3 Noble | 8 | 136 |
| Elder Ruthic | 4 Noble / 3 Soldier | 7 | 142 |
| Blessed Toxmalb | 7 Noble / 5 Force Adept / 4 Force Disciple | 16 | 145 |
| Vagaari Infiltrator | 6 Nonheroic / 3 Scoundrel | 5 | 155 |
| Dilta | 1 Nonheroic | 0 | 193 |
| Master Cult Adept | 3 Nonheroic / 4 Noble | 5 | 202 |
| Cult Acolytes | 8 Nonheroic | 2 | 202–203 |
| O'reenian Military Supervisor | 4 Soldier / 3 Noble / 1 Officer | 8 | 206 |
| Verinos | 4 Noble / 4 Scoundrel | 8 | 210 |
| Thugs | 6 Soldier | 6 | 210 |
| Eeook Security Agent | 6 Scout | 6 | 215 |
| Sando | 9 Soldier / 4 Scoundrel | 13 | 222 |
| Sando's Boys | 9 Nonheroic / 5 Noble | 8 | 222–223 |
| Sando's Hired Blasters | 9 Nonheroic / 1 Scout | 6 | 223 |

### Cumulative non-droid working status

- **517 active NPC candidates**: 444 Heroic, 73 Nonheroic. Prior baseline 514 (443/71).
- **302 selected-field PDF-checked**: prior 287 + 15 printed verified, including the 12 previously indexed OCR candidates. **215 source-text candidates** still require their source-page numerical checks.
- **154 historical droid NPC rows remain excluded** from the active catalogs. Six printed droid statblocks in *The Unknown Regions* remain droid-system source claims, not newly imported NPCs.
- Full feat/talent/power/action/equipment rules, LevelDB item UUIDs, V2 Actor import and Foundry v13 runtime mechanics are **not certified**, and the class-bearing scan is not a perfect book-wide census guarantee.
- The previous **502 non-Unknown-Regions** NPC source records are bitwise-identical after normalized JSON serialization; the cumulative IDs remain unique, the 15 Unknown Regions class totals pass validation, and the pre-existing KOTOR Recon Commando class-line anomaly remains unresolved (not changed). Local only; no GitHub changes.

**Output files:** `SWSE_NPC_Unknown_Regions_Print_Verified_Mechanics_Complete.json`, `SWSE_NPC_Unknown_Regions_Source_Census.json`, `SWSE_NPC_Unknown_Regions_Canonical_References_Working.json`, `SWSE_NPC_Unknown_Regions_Mechanical_Review_Queue.json`, `SWSE_NPC_Unknown_Regions_Completion_QA.json`.