# Jedi Academy Training Manual: non-droid NPC source review, tranche 01

**Date:** 2026-12-09. **Scope:** Printed pages 94-104, first 11 non-droid Jedi instructors and alumni. **Local-only.** No Github pushes or Foundry Actor writes.

## Print-first coverage

All 11 records have PDF-visually-checked selected numeric statblock fields, printed feat and talent clauses, original OCR windows and hashes, rendered-page content receipts, source-grant references, page provenance, and open lookup queue entries. Printed page N corresponds to PDF zero-based page index N for this edition. This is NOT a V2 rules legality, equipment, Force powers, talent entitlement, prerequisites, choice, or Actor runtime certification.

| # | Printed NPC | Page | CL | HP |
|---:|---|---:|---:|---:|
| 1 | Anoon Bondara | 94 | 16 | 119 |
| 2 | Arca Jeth | 95 | 15 | 137 |
| 3 | Cay Qel-Droma | 96 | 9 | 92 |
| 4 | Cilghal | 97 | 13 | 112 |
| 5 | Corran Horn | 98 | 13 | 95 |
| 6 | Dace Diath | 99 | 8 | 75 |
| 7 | Grand Master Luke Skywalker | 100 | 20 | 167 |
| 8 | Kieran Halcyon | 101 | 9 | 90 |
| 9 | Kyle Katarn, Jedi Battlemaster | 102 | 14 | 151 |
| 10 | Mara Jade Skywalker | 103 | 17 | 160 |
| 11 | Nomi Sunrider | 104 | 9 | 77 |

## Source claims and pending identity work

- **103 printed feat clauses, 84 talent clauses**, expanded into **106 feat grant references and 84 talent references, 190 total**. Separately scoped Armor Proficiency is expanded; other choices are pending V2 authority.
- **154 provisional Core compendium UUID links**, reused from a *partial* Legacy-derived index, not full compendium lookup. **36 references remain pending**. None is certified missing.
- **11 printed repeat-count references** are candidates, NOT permission to duplicate items or infer stacking.
- **No V2 mechanically certified items or embedded Actor items**.

## Mechanics-sensitive printed issues

1. **Anoon Bondara**: printed `Dual Weapon Proficiency I/II` and `Force Sensitive` instead of expected canonical names; printed `Lightsaber Defense (2)` and `Force Training (2)` are repeat candidates; base vs conditional Lightsaber Defense are separate.
2. **Arca Jeth**: printed Share Force Technique also occurs under special actions, not a second owned talent; Flash of Genius is a special quality.
3. **Corran Horn**: printed Force Training has no numeric repeat count. Do not infer additional selections from class levels.
4. **Dace Diath**: printed challenge level 8; OCR mistakes the numeral. No Force power duplication into owned grants.
5. **Grand Master Luke Skywalker**: Force Training (3) needs repeat entitlement; vehicle dodge, Force secrets, and techniques remain outside feat/talent ownership.
6. **Kieran Halcyon**: printed `Force Sensitive` is preserved without normalization; printed Reflex 22 vs conditional Lightsaber Defense 23; Halcyon bloodline restriction tracked as exceptional context.
7. **Kyle Katarn**: Multiattack Proficiency (lightsabers) retains its printed scope pending V2 choice-kind validation.
8. **Mara Jade Skywalker**: printed **Double Attack (lightsabers) under Talents**, not Feats. Source kind is preserved and explicitly flagged for canonical adjudication. Printed Weapon Specialization `(lightsaber, pistols)` uses singular lightsaber.
9. **Nomi Sunrider**: Jedi Quarry appears as a printed talent and special action; do not double-own the grant.

## Cumulative checks

- Prior *Rebellion Era Campaign Guide* is now **39/39 observed non-droid character statblocks**, matching the printed Character index after excluding two droids (4-LOM and IG-88). Its full source-identity crosswalk remains pending.
- **25 NPCs added this round**: Rebellion Era closeout +14, Jedi Academy +11.
- **Seven-book selected-field reviews: 367 observed NPC statblocks** (Legacy 76, KOTOR 74, Clone Wars 57, Scum 52, Force Unleashed 58, Rebellion 39, Jedi Academy 11).
- **1,884/1,884 offline source-evidence tests pass**: 72 Legacy, 285 KOTOR, 306 Clone Wars, 335 Scum, 488 Force Unleashed, 282 Rebellion, and 116 Jedi Academy.
- **223 prior Rebellion closeout files** other than the replaceable rolling handoff and manifest are verified byte-for-byte identical against the previous ZIP. No sourcebook PDFs or whole copyrighted TXT books are shipped.

## Deliverables / continuation

- Ledger: `jedi_academy_bookfirst/phase1/SWSE_NPC_Jedi_Academy_Source_Grant_Ledger_Tranche_01_11_20261209.json`
- PDF receipt: `jedi_academy_bookfirst/phase1/jedi_academy_11_pdf_visual_receipts_20261209.json`
- Open lookup queue: `jedi_academy_bookfirst/phase1/jedi_academy_11_pending_lookup_queue_20261209.json`
- Census CSV: `jedi_academy_bookfirst/phase1/jedi_academy_11_census_20261209.csv`
- Reproduction: `jedi_academy_bookfirst/phase1/jedi_academy_tranche01_spec.py`, `build_jedi_academy_tranche01.py`, and `test_jedi_academy_tranche01.py`.
- Combined tests: `jedi_academy_bookfirst/phase1/run_all_local_regressions_jedi11.py` and `jedi_academy_11_cumulative_offline_qa_results_20261209.txt`.

Continue with next printed Jedi Academy statblock after **Nomi Sunrider, page 104**, starting around page 105, and distinguish named profiles from art captions, vehicles, droids and repeated writeups. Inherited count of **37 Jedi Academy non-droid identities** is preliminary, with **26 remaining against that inherited number**. Preserve all prior records, OCR contexts, page receipts and historical checkpoint files. Do not modify GitHub until explicitly authorized.
