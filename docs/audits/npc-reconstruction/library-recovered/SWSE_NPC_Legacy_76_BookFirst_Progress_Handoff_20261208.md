# SWSE NPC — Legacy Era book-first full census and reconciliation checkpoint

**Date:** 2026-12-08  
**Repository authority:** `docflowGM/foundryvtt-swse`, `main`, `560490975e8e71635d80c7b4492155d57f97bf89`  
**NPC book order:** *Threats of the Galaxy* (99), **Legacy Era Campaign Guide (76)**, *Knights of the Old Republic* (70), then descending through the other sourcebooks.  
**Scope:** non-droid only, no Foundry Actor mutation, no GitHub changes, live Foundry certification deferred by user.

## Current milestone

| Measurement | Result |
|---|---:|
| Known Legacy Era non-droid NPC identities and source records captured | **76/76** |
| First ten NPCs previously source PDF selected-fields verified | 10 |
| New characters receiving additional printed-PDF selected numeric + feat/talent visual review | **12** |
| Total Legacy Era NPCs now at the selected-field PDF visual tier | **22/76** |
| Remaining characters with OCR source capture pending detailed PDF review | **54** |
| Total expanded intended source feat/talent grants | **1,200** |
| Canonical compendium UUID links | **1,194** |
| Printed talent claims with no exact canonical ID | **6** |
| References from Core Rulebook and own Legacy Era publication | **1,191** |
| External-pack identity exceptions | **3** |
| Actual Actor embedded feat/talent items created | **0** |
| Full V2 choice/repeatability/prerequisite certification | **Not run** |
| Offline static regression | **35/35 PASS** |

**Identity matching is not final mechanical reconciliation.** The 54 pending PDF checks include accuracy of feat/talent wording and statblock fields; additional V2 choice semantics, printed repeats, actual source ownership and NPC statblock calculation suppression must be checked before item materialization. No live Foundry validation is required at this stage.

## Book-first source attribution

| Pack source | Source grant UUID links |
|---|---:|
| Saga Edition Core Rulebook | 1,170 |
| Legacy Era Campaign Guide | 21 |
| Force Unleashed Campaign Guide | 1 |
| Saga Edition Web Enhancement 1: The Tech Specialist | 2 |
| **Total linked** | **1,194** |

The two ordinary authorities account for **99.75% of successfully linked grants** (1,191/1,194). Sourcebook exceptions are recorded, never silently treated as Core or own-book rules.

## Six printed feature claims with no current compendium document

| NPC | Printed page | Talent claim | Required next action |
|---|---:|---|---|
| Galactic Alliance Core Fleet Covert Agent | 128 | Disinformation | Source rule/identity adjudication; do not synthesize mechanics. |
| Galactic Alliance Core Fleet Covert Agent | 128 | Shocking Revelation | Repository Phase 3E census notes statblock-only undefined reference. |
| Emperor Roan Fel | 177 | Band of Brothers | Inspect published rules/effect identity and determine whether it should be a talent. |
| Queen Jool | 203 | Social Engineering | Same. |
| Wheel Thug | 207 | Squad Fighter | Same; do not conflate with Squad Superiority. |
| Nei Rin | 216 | Master Shaper | Same; preserve Shaper class/source distinction. |

All six are **blocked source grants** with `canonicalItem: null`. They cannot become Foundry-owned feats or talents until individually adjudicated.

## Printed PDF corrections and variant adjudications

- **Hondo Karr, p.138:** two-column layout moved his speed, attacks, BAB, abilities and special qualities into the OCR after adjacent Nu Toreena. Manually verified printed BAB +10 and abilities Str 15, Dex 16, Con 14, Int 14, Wis 12, Cha 10. Raw OCR is retained separately.
- **Nu Toreena, p.138:** the OCR-derived abilities belonged to Hondo. Printed values are Str 8, Dex 8, Con 10, Int 14, Wis 14, Cha 15, and are corrected in structured source fields.
- **Antares Draco / Imperial Knight / Marasiah Fel / Emperor Roan Fel:** *Armor Mastery* resolves to the Legacy Era Imperial Knight tree identity, **not** the Core Armor Specialist talent with the same name.
- **Black Sun Vigo / Rav:** *Notorious* resolves to the Core Infamy/Crime Lord tree identity rather than the same-name Bounty Hunter talent.
- **Kol Skywalker, p.195:** the printed statblock names only *Multiattack Proficiency*. The Core Jedi Knight tree offers the lightsabers variant; the UUID link is recorded as **class/tree-derived with an explicit scope-adjudication warning**, not as a printed scoped choice.
- **Darth Wyyrlok, p.174:** explicitly cites *Illusion* from *Knights of the Old Republic*, p.52; a rendered KOTOR p.52 check confirms the core effect matches the pack's document. The current compendium document provenance labels *Force Unleashed Campaign Guide*, so that published-vs-compendium source mismatch remains visible while the identity link is retained.
- **"Bantha" Rawk and Kee:** *Tech Specialist* is linked to the Web Enhancement feat document. Its sourcebook exception is flagged because the Legacy statblocks name the feat but do not establish the pack's publication provenance.
- **Admiral Gar Stazi and other pilots/officers:** optional *Starships of the Galaxy* alternate talent/feat packages are retained in source prose only; they are **not** installed as simultaneous grants alongside the default printed build.
- OCR aliases `Martial Arts |`, `Dual Weapon Mastery Il`, `Inspire Fear Ill`, *Skilled Adviser* and similar are retained in their original printed-claim strings while the canonical candidate names are normalized for lookup. Underlying choices are not certified.

## New PDF selected-field visual comparison receipts

The twelve checked names and their independently entered numeric values are in `legacy_12_pdf_visual_receipts.json`. The page-images are excluded from the portable package; the provided sourcebook PDFs remain the final printed authority. The receipt explicitly covers headings, CL, defenses, HP, BAB, ability scores, and printed feat/talent clauses, **not** full combat/runtime legality or all narrative sidebars.

## Source schema and certification boundaries

- The original first 10 ledger records are retained unchanged; the 66 new records are additive. The older tranche and new source evidence use different raw clause shapes. They share the `sourceGrantReferences` contract, but any future importer should consume a validated common adapter rather than assume the raw clause objects are uniform.
- `printedScopeCandidate` and `printedRepeatCountCandidate` are source evidence, **not** a V2 authorized `system.selectedChoice` or number of owned items.
- Never blindly double-apply the feat/talent modifiers on `npcProfile.calculationMode='statblock'` Actors whose attack, skill and defense values are already printed totals.
- No placeholders, unverified new talents or compatibility fallback engines were created.
- `sourceReview.allRulesMechanicallyAdjudicated` remains false, and no item/effect runtime claim is made.

## Next work, descending book order

1. Finish selected numeric and feat/talent PDF verification on the remaining **54 Legacy Era NPCs**; resolve the six missing named talent identities against printed authority or leave documented blocked cases.
2. Reconcile scope/rank/repeatability and finish V2 source-to-actor item ownership preflight for the **Legacy Era 76**. This is not live Foundry certification.
3. Move to **Knights of the Old Republic Campaign Guide (70)** after source review closeout, then Clone Wars (58), Scum and Villainy (52), Force Unleashed (50), and other books in descending population order.
4. Maintain the pending **Threats of the Galaxy** 48 source-mechanics reviews and three printed Swoop Gang Member naming blockers; do not misrepresent that book as fully mechanics-certified.

**No GitHub pushes, no NPC Actor edits and no live Foundry test activity occurred in this checkpoint.**