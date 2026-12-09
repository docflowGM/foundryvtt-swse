# SWSE NPC audit — Clone Wars Jedi source tranche 01

**Checkpoint:** 2026-12-09  
**Authority:** *The Clone Wars Campaign Guide*, printed pp. 122–130, primary-source scanned PDF plus raw DJVU text retained for audit.  
**Scope:** Book-first NPC printed-statblock selected-numeric-field and feat/talent-claim verification. **Not** full mechanical, prerequisite, entitlement, V2, or Foundry Actor certification.  
**Mutations:** No GitHub commit, no Actor creation, no compendium changes.

## Source and inherited population

- Inherited source-census baseline: **58 non-droid NPC identities** (53 heroic, 5 nonheroic). It is a **provisional identity queue**, not a freshly reconciled print census for this sourcebook.
- **12 statblock identities** on printed pp. 122–130 now reviewed against the actual printed pages. The earlier inherited census has not been crossed against these twelve identifiers.
- The printed **Kybuck** beast on p. 129 is captured in `clone_wars_kybuck_beast_sidecar_20261209.json` separately pending a clear decision on inclusion in the non-droid NPC population census. Do not silently include or discard it.
- OCR text often interleaves adjacent columns, especially on pp. 123, 127, and 130. Its byte-equivalent source windows and checksums are preserved, but fields and clauses in this tranche were transcribed from page images.

## Twelve reviewed NPCs

| No. | Printed NPC | Page | CL | HP | Class history |
|---:|---|---:|---:|---:|---|
| 1 | AgriCorps Worker | 122 | 2 | 27 | Nonheroic 6 / Jedi 1 |
| 2 | EduCorps Worker | 123 | 1 | 20 | Nonheroic 6 / Jedi 1 |
| 3 | ExplorCorps Worker | 123 | 2 | 27 | Nonheroic 6 / Jedi 1 |
| 4 | MedCorps Worker | 124 | 1 | 13 | Nonheroic 6 / Jedi 1 |
| 5 | Jedi Archivist | 124 | 10 | 89 | Jedi 7 / Jedi Knight 3 |
| 6 | Jedi Healer | 125 | 9 | 74 | Jedi 7 / Jedi Knight 2 |
| 7 | Jedi Instructor | 125 | 9 | 74 | Jedi 7 / Jedi Knight 2 |
| 8 | Anakin Skywalker | 127 | 14 | 141 | Jedi 7 / Jedi Knight 5 / ace pilot 2 |
| 9 | Obi-Wan Kenobi | 127 | 14 | 129 | Jedi 7 / Jedi Knight 5 / Jedi Master 2 |
| 10 | Yoda | 128 | 20 | 134 | Jedi 8 / Jedi Knight 7 / Jedi Master 5 |
| 11 | Mace Windu | 129 | 19 | 167 | Jedi 8 / Jedi Knight 6 / Jedi Master 5 |
| 12 | Ahsoka Tano | 130 | 4 | 47 | Jedi 4 |

All numerical fields include CL, HP, damage threshold, Reflex and flat-footed Reflex, Fortitude, Will, BAB, and six ability scores. No values were recalculated from class levels.

## Feat/talent source ledger

| Measure | Result |
|---|---:|
| Printed feat clauses | **90** |
| Printed talent clauses | **58** |
| Expanded feat source references | **98** |
| Expanded talent source references | **58** |
| **Expanded source-grant references** | **156** |
| Provisional Core item links reused from existing PDF-audited Legacy index | **141** |
| Open **full** Core/Clone Wars identity lookups; not proven missing | **15** |
| Repeat/rank candidates retained, not materialized | **8** |
| V2 mechanically certified grants | **0** |
| Foundry embedded grant items created | **0** |

The partial Core index was originally extracted from the Legacy audit and reused during the KOTOR review. Only names with verified Core index records have UUID references. None of the 15 null links is described as an absent compendium document.

## Important source-fidelity and future V2 review cases

1. **Four Jedi Service Corps workers (pp. 122–124):** All have a printed `nonheroic 6/Jedi 1` class line, despite their CL 1 or CL 2. A mixed class history is preserved rather than treating CL as the class level or assuming entirely Nonheroic mechanics. The printed human bonus feat/trained skill `H` markers remain in the raw source evidence and in normalization notes, not appended to canonical names.
2. **EduCorps Worker (p. 123):** The printed feat punctuation for `Skill Training` and `Weapon Proficiency` is irregular. A provisional grouped scope transcription is recorded without claiming how V2 will materialize individual choices. The source uses singular `lightsaber` in this instance; no automatic correction to `lightsabers` was made.
3. **Jedi Instructor (p. 125):** A compound `Skill Focus` line includes `Knowledge [life sciences, physical sciences, social sciences]` and `Use Computer` with a Human mark. It is preserved as one *printed clause* pending legal scoped-choice adjudication. A clause is not necessarily a single V2 item entitlement.
4. **Anakin (p. 127):** The printed talent is **Djem So** (OCR incorrectly reads `Diem So`). The +1 vehicle dodge modifier is a conditional value, not base Reflex. His Force Powers and Force Techniques are not extra Talent line claims.
5. **Obi-Wan (p. 127):** The text for Obi-Wan and Anakin is column-interleaved in OCR. The feat/talent clauses were checked visually against the correct printed columns. Quicken Power is a Force Secret, not a Talent line grant.
6. **Yoda (p. 128):** `Multiattack Proficiency (lightsabers x2)` is one printed talent clause with a repeat/scope candidate of two; no second item or effect is fabricated. `Force Point Recovery (2)` belongs to Force Techniques, not talent ownership.
7. **Mace (p. 129):** `Greater Weapon Focus` and `Greater Weapon Specialization` retain their lightsaber scopes, while Juyo/Vaapad remain distinct talent identities. The adjacent Kybuck beast statblock is not merged into Mace's feat/talent evidence.
8. **Ahsoka (p. 130):** The source prints base Reflex **18**, with conditional `Lightsaber Defense 19`. Keep them separate. `pack hunter`, `sneaky` and `spatial awareness` are species/special qualities, not extra owned feats or talents.

## Files and reproduction

**Authoritative current Clone Wars ledger:** `clone_wars_bookfirst/phase1/SWSE_NPC_Clone_Wars_Source_Grant_Ledger_Tranche_01_20261209.json`.

Supporting material in the same directory:

- `build_clone_wars_tranche01.py`: manual PDF-verified source definitions and deterministic generation script. Does not edit sourcebook files.
- `clone_wars_12_pdf_visual_receipts_20261209.json`: per-NPC primary-source review receipts.
- `clone_wars_12_census_20261209.csv`: selected-field summary.
- `clone_wars_12_lookup_queue_20261209.json`: 15 blocked full-lookups, none labeled missing.
- `clone_wars_kybuck_beast_sidecar_20261209.json`: separate printed beast statblock census finding.
- `test_clone_wars_tranche01.py`: 62 local integrity/source-regression tests.
- `clone_wars_12_offline_qa_results_20261209.txt`: latest test output.

Source PDFs/text are **not included** in the checkpoint archive. For local tests, set `SWSE_NPC_SOURCE_DIR` to the directory containing both original source files.

```bash
cd clone_wars_bookfirst/phase1
SWSE_NPC_SOURCE_DIR=/path/to/sourcebooks python -m unittest -q test_clone_wars_tranche01.py
```

**Regression checkpoint:** Clone Wars **62/62**, Legacy Era **72/72**, KOTOR **285/285**, combined **419/419** pass locally; this is offline evidence integrity, not gameplay certification.

## Continuation

Continue the Clone Wars Jedi chapter with **Kit Fisto (entry p.130, continuing on p.131)**, then Nahdar Vebb and Ki-Adi-Mundi. Maintain per-NPC printed source page provenance including spillover pages. Continue through remaining Jedi, then Republic, Separatist and other non-droid sections. Reconcile the inherited 58 identities against the complete sourcebook before certifying a new population total, especially the separately observed beast statblock. **Do not modify prior Legacy or KOTOR records, or the 559-person inherited census, without a source identity crosswalk.**