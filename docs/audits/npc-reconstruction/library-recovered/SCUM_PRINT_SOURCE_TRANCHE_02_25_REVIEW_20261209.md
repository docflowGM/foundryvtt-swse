# SWSE NPC audit — Scum and Villainy, printed-source tranche 02 (NPCs 26–50)

**Date:** 2026-12-09  
**Authoritative source:** *Scum and Villainy*, scanned PDF, printed pp. 140–214 for the added characters. PDF zero-based page index equals printed page number.  
**PDF SHA-256:** `74f222e9b10c17b6c8dae13fe4c97edb49d6d3c1fc278c3653ad72050db41399`  
**OCR text SHA-256:** `3621af76a89cbc5070d4516a243cb7e4520e9c26ce9a8ca8749b6ac4df86414e`  
**Review tier:** Printed identity, selected numeric fields, feat/talent source clauses, and raw OCR provenance; not V2 mechanical or Foundry certification.

## Tranche results

- **25 newly reviewed distinct non-droid character statblocks** (records 26–50), cumulative **50/52 against provisional inherited census**. More printed identities may be discovered; 52 is not independently certified.
- **272 new expanded source-grant references**, cumulative **634** (401 feat, 233 talent).
- **216 new provisional Core links**, cumulative **477**. **56 newly queued full Core/Scum identity lookups**, cumulative **157** (not known missing).
- **283/283 Scum offline tests pass** (128 prior + 155 new). Combined with 72 Legacy Era, 285 KOTOR and 306 Clone Wars: **946/946 passing**.
- Prior 25 NPC records including original grant identities are preserved unchanged, tested against the source ledger and the 25/52 rolling archive.
- **0** Foundry Actor items created, **0** V2 mechanically certified grants, **0** GitHub writes.

## Printed-source records in order

| # | NPC identity | Printed p. | CL | HP | Feat clauses | Talent clauses | Expanded grants |
|---:|---|---:|---:|---:|---:|---:|---:|
| 26 | Zietta the Hutt | 140 | 9 | 66 | 9 | 6 | 15 |
| 27 | Tis Dolan | 141 | 13 | 64 | 10 | 9 | 19 |
| 28 | Anjiliac Clan Thugs | 141 | 3 | 33 | 4 | 1 | 5 |
| 29 | Liash Keane | 142–143 | 10 | 66 | 9 | 7 | 16 |
| 30 | Yissk | 143 | 8 | 92 | 8 | 4 | 13 |
| 31 | Virec Xan | 145 | 14 | 100 | 7 | 10 | 17 |
| 32 | Sable Dawn Assassin | 145 | 9 | 62 | 11 | 5 | 17 |
| 33 | Zan Dane, Pirate | 150 | 8 | 56 | 8 | 5 | 13 |
| 34 | Taarna Renay | 150 | 8 | 50 | 10 | 4 | 14 |
| 35 | Fetwin Porlo | 152 | 6 | 28 | 6 | 3 | 9 |
| 36 | Yalpor Waar | 154 | 5 | 45 | 6 | 3 | 9 |
| 37 | Ferrika Lazerra | 155 | 6 | 17 | 8 | 3 | 11 |
| 38 | Vordell | 166 | 6 | 35 | 6 | 2 | 8 |
| 39 | Bythen Forral | 170 | 8 | 69 | 6 | 5 | 11 |
| 40 | Moff Zerex | 182 | 7 | 33 | 7 | 4 | 11 |
| 41 | Solvek | 186 | 10 | 107 | 9 | 6 | 16 |
| 42 | Pol Virten | 190 | 9 | 52 | 7 | 4 | 11 |
| 43 | Prello the Hutt | 196 | 6 | 41 | 7 | 4 | 11 |
| 44 | Puzell | 201 | 5 | 34 | 5 | 3 | 8 |
| 45 | Olev Trevina | 206 | 1 | 4 | 3 | 0 | 3 |
| 46 | Sable Dawn Thug | 207 | 3 | 36 | 7 | 2 | 10 |
| 47 | Cel N'ero | 210 | 3 | 31 | 4 | 2 | 6 |
| 48 | Hooligan | 211 | 2 | 15 | 5 | 1 | 6 |
| 49 | Epsis Sentry | 212 | 2 | 34 | 3 | 2 | 6 |
| 50 | Barin Trevina | 214 | 3 | 31 | 5 | 2 | 7 |

## Source-sensitive findings

- **Olev Trevina (p.206):** Print explicitly says `Medium Balosar nonheroic 3`, HP 4 and BAB +2. Do not infer heroic class levels from CL.
- **Cel N’ero (p.210):** Print flat-footed Reflex **15**; do not silently import an OCR value of 17.
- **Hooligan (p.211):** Printed Constitution **13**; one reusable source NPC record represents the four hooligans in the encounter.
- **Epsis Sentry (p.212):** Both **Armored Defense** and **Evasion** are explicitly printed owned talents. The eight sentries are encounter quantity, not eight source NPC records.
- **Sable Dawn Thug (pp.207–208):** Same statblock appears in two encounters. Exactly one source identity; encounter population is separate from source-grant ownership. **Sable Dawn Assassin** (p.145) is a distinct source NPC.
- **Vordell (p.166):** Retain the unusual printed threshold **8** pending mechanical audit.
- **Liash Keane (pp.142–143):** One continued character statblock with entry and feat/talent pagination preserved.
- **Point Nadir NPCs:** Conditional cover, armor/species defenses, Force powers, encounter effects, and species equipment are not independent feat/talent Actor grants. Preserve these in side notes without double calculation.
- **Exclusions:** Starships and vehicles on pp.125–130 are not organic character NPCs; droids around pp.156–157 stay in the separate droid ledger; Energy Spider p.184 is a beast, not forced into the non-droid character census.

## Canonical identity and implementation limits

- Core UUID links are **provisional identity reuse**, not proof of published prerequisites, legal class/tree membership, weapon/skill scopes, item duplication, choice resolution, stacking, or V2 runtime application.
- Null canonicalItem references are explicitly pending **full Core + Scum and Villainy lookup**; they are not a declaration that a feat or talent is missing.
- Preserve raw OCR as immutable source evidence; PDF visual corrections live in structured printed clauses and receipts, with the scanned page as the authority.
- Do not materialize new embedded items, apply source grants twice, change existing imported statblock values, or touch Foundry Actor code until separately approved.

## Reproducible local artifacts

- `SWSE_NPC_Scum_Source_Grant_Ledger_Tranche_02_50_20261209.json` — authoritative 50-record Scum PDF-tier ledger.
- `scum_50_pdf_visual_receipts_20261209.json` — 25 prior + 25 new print review receipts.
- `scum_50_unresolved_lookup_queue_20261209.json` — source-keyed outstanding canonical item identities.
- `scum_50_census_20261209.csv` — 50-row review and source page census.
- `build_scum_tranche02.py` — reproducible audit-ledger builder from original local scanned PDF, OCR TXT and prior ledger.
- `test_scum_tranche02.py` — 155 new preservation/identity/field tests.
- `run_all_local_regressions_scum50.py` and `scum_50_cumulative_offline_qa_results_20261209.txt` — four-book 946-test run and receipt.

**Source prerequisites:** User-provided local PDF and OCR text are not embedded into the rolling ZIP. Set `SWSE_NPC_SOURCE_DIR` to the folder containing them.

## Next step

Continue after Barin Trevina p.214, inspecting the remaining printed statblocks and reconciling the inherited 52-person count before declaring sourcebook closeout. Maintain 25 records per batch except when fewer distinct records remain.

**No GitHub upload until the user expressly authorizes it.**