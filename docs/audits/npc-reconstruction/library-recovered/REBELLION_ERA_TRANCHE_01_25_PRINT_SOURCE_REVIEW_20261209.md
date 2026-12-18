# Rebellion Era Campaign Guide — 25-NPC printed-source review

**Checkpoint:** 2026-12-09  
**Source:** User-supplied *Rebellion Era Campaign Guide* PDF and corresponding searchable DJVU-derived TXT.  
**Scope:** Selected numeric fields and printed feat/talent clauses from first 25 non-droid statblocks, not mechanically certified V2 grants.  
**GitHub/Actor changes:** None.  

## Source-review outcome

- **25/39** NPCs against inherited population census (**14 unreviewed against inherited total; not a certified complete-book census**).
- **21** heroic or mixed-class records; **4** pure Nonheroic records.
- **169 printed feat clauses** and **82 printed talent clauses**; 174 expanded feat references + 82 talent references = **256** references.
- **220** Core identity links provisionally reused; **36** require full canonical lookup (not confirmed missing).
- **9** asterisk-marked expanded grant claims; **2** printed tier/rank candidates; all need V2 entitlement handling.
- **0** V2-mechanically-certified grants; **0** owned Foundry Actor items.
- Previous Legacy Era 76, KOTOR 74, Clone Wars 57, Scum and Villainy 52, and Force Unleashed 58 review files preserved byte-for-byte.

## First 25 non-droid NPCs — printed evidence census

| # | NPC | Printed page(s) | CL | HP | Class line | Feat clauses | Talent clauses |
|---:|---|---|---:|---:|---|---:|---:|
| 1 | Rebel Cell Member | 93 | 1 | 5 | Medium Human nonheroic 2 | 3 | 0 |
| 2 | Rebel Honor Guard | 94 | 5 | 41 | Medium Human nonheroic 6/soldier 3 | 7 | 2 |
| 3 | Rebel Marksman | 94 | 4 | 27 | Medium Human nonheroic 3/scout 3 | 7 | 2 |
| 4 | Resistance Leader | 95 | 5 | 32 | Medium Human noble 3/scoundrel 2 | 5 | 3 |
| 5 | Rogue Squadron Pilot | 95 | 8 | 60 | Medium Human scoundrel 3/soldier 4/ace pilot 1 | 10 | 5 |
| 6 | SpecForce Guerrilla | 96 | 5 | 33 | Medium Human nonheroic 3/scout 4 | 8 | 2 |
| 7 | SpecForce Infiltrator | 96 | 7 | 62 | Medium Human scout 4/scoundrel 3 | 9 | 4 |
| 8 | SpecForce Marine | 97 | 4 | 41 | Medium Human nonheroic 3/soldier 3 | 7 | 2 |
| 9 | SpecForce Officer | 98 | 7 | 56 | Medium Human nonheroic 3/scout 1/soldier 3/officer 2 | 7 | 4 |
| 10 | Admiral Ackbar (Episode VI) | 99 | 11 | 61 | Medium Mon Calamari noble 5/soldier 2/officer 4 | 6 | 6 |
| 11 | Wedge Antilles (Episode VI) | 99 | 9 | 56 | Medium Human scoundrel 1/soldier 6/ace pilot 2 | 9 | 5 |
| 12 | Tycho Celchu (Episode VI) | 100 | 8 | 103 | Medium Human soldier 7/ace pilot 1 | 8 | 5 |
| 13 | Airen Cracken (Episode VI) | 101 | 10 | 53 | Medium Human noble 3/scout 1/scoundrel 5/soldier 1 | 9 | 7 |
| 14 | Nera Dantels (Episode V) | 101 | 5 | 55 | Medium Human scoundrel 5 | 6 | 3 |
| 15 | Biggs Darklighter (Episode IV) | 102 | 4 | 41 | Medium Human scout 1/soldier 3 | 6 | 3 |
| 16 | Wes Janson (Episode VI) | 102 | 8 | 103 | Medium Human soldier 7/ace pilot 1 | 8 | 5 |
| 17 | Derek "Hobbie" Klivian (Episode VI) | 103 | 8 | 74 | Medium Human soldier 6/scoundrel 1/ace pilot 1 | 9 | 5 |
| 18 | Nien Nunb (Episode VI) | 103 | 8 | 56 | Medium Sullustan scout 7/ace pilot 1 | 7 | 5 |
| 19 | General Carlist Rieekan (Episode V) | 104 | 12 | 74 | Medium Human noble 7/officer 5 | 8 | 7 |
| 20 | Deena Shan (Episode V) | 105 | 5 | 36 | Medium Human scoundrel 1/scout 4 | 6 | 3 |
| 21 | Wicket (Episode VI) | 105 | 3 | 33 | Small Ewok scout 3 | 4 | 2 |
| 22 | Winter (Episode VI) | 105 | 3 | 27 | Medium Human noble 1/scout 2 | 5 | 2 |
| 23 | Blackhole Stormtrooper | 121 | 1 | 12 | Medium Human nonheroic 5 | 4 | 0 |
| 24 | Novatrooper | 122 | 3 | 22 | Medium Human nonheroic 9 | 6 | 0 |
| 25 | Seatrooper | 122–123 | 2 | 21 | Medium Human nonheroic 6 | 5 | 0 |

## Mechanics-sensitive source findings

- **Printed-page mapping:** The PDF zero-based page index equals the printed page number (for example, printed page 93 is PDF page index 93). Do not import the previous books’ mappings without verification.
- **Resistance Leader vs Rogue Squadron Pilot, p95:** The OCR interleaves the two columns. The printed left-character Ref 18 / HP 32 and right-character Ref 24 / HP 60 were transcribed independently.
- **SpecForce Marine, p97:** The artwork breaks the printed statblock across the bottom of two columns. The OCR severely corrupts the ability scores, talent headings, and feat list. The source-selected values come from the visual PDF, including Ref 16, Fort 17, Will 13 and Armored Defense / Devastating Attack (rifles).
- **Admiral Ackbar, p99:** Printed CL 11, Ref 24 (flat-footed 23), Fort 23, Will 27. OCR drops or misplaces these fields. His shared Assault Tactics / Deployment Tactics are *special qualities*, not additional owned grants.
- **Wedge Antilles, p99:** Printed vehicle dodge +1 remains special quality, separate from an owned Dodge feat and base Ref 27.
- **Wes Janson, p102:** Printed CL 8; source OCR reads `cLs`. Tier and class semantics are not inferred from OCR.
- **Biggs Darklighter, p102:** Printed statblock continues across columns on the same page. Talent/feat clauses correspond to Biggs, not Wes Janson.
- **Rieekan, p104:** `Coordinate +1` is a printed talent-tier candidate, not an invented additional ranked Actor item. Shared talents are also separate from owned grants.
- **SpecForce Infiltrator, p96:** `Sneak Attack +1d6` is retained as a printed benefit tier. Martial Arts II is corrected from OCR Roman-numeral confusion.
- **Airen Cracken, p101:** Nested `Knowledge [tactics, technology]` Skill Focus clause is retained as a nested bracket scope. `Tech Specialist` requires full canonical sourcebook lookup.
- **Imperial personnel pp121–123:** Blackhole Stormtrooper, Novatrooper, and Seatrooper are distinct. Seatrooper crosses the page boundary; armor and underwater movement are not converted into grants.
- **Printed H asterisks:** Asterisk markers for Human bonus feat or trained-skill annotations are preserved as source flags, but no additional feat is automatically granted.

## Evidence and integrity

Each record preserves source identity, original OCR text window and SHA-256, printed page span, selected CL/HP/Threshold/Reflex/flat-footed/Fortitude/Will/BAB/ability scores/class line, feats and talents as separate clauses, scoped grant references, partial Core links, and unresolved lookup status. The visual receipts include source-PDF hashes and one raster sample hash per printed page. PDF page images and the original copyrighted books are *not* included in the rolling ZIP.

**Local offline regressions:** 1,623/1,623 PASS = 72 Legacy + 285 KOTOR + 306 Clone Wars + 335 Scum + 488 Force Unleashed + 137 Rebellion. These only test evidence and historic preservation, not game runtime or mechanical legality.

## Remaining work

Continue the remaining *Rebellion Era Campaign Guide* non-droid printed NPCs after Seatrooper on p123 (Spacetrooper, Storm Commando, Swamptrooper, named Imperial officers, and the Chapter VIII fringe). Reconcile the complete observed print population against inherited 39 source identities rather than assuming the total. Resolve 36 queued full Core/Rebellion lookup references and scope/tier/asterisk decisions independently. Do not grant Actor items before mechanical certification.

**No GitHub changes without explicit user authorization.**