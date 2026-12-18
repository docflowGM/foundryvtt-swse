# SWSE NPC Reconstruction - Phase 3, Tranche 05

**Checkpoint:** 2026-12-08 (local only)  
**Source authority:** *Threats of the Galaxy*, `SAGA EDITION - Threats of the Galaxy.pdf`, SHA-256 `63e62aa5acca70469b22a957c4e72a0a099d57fa99f7023a915ed5f584d1d62f`.  
**Item-identity authority read-only:** `docflowGM/foundryvtt-swse`, `main` commit `560490975e8e71635d80c7b4492155d57f97bf89`; feat pack SHA `86914179da7acd4641c314612508cb05e0941557`; talent pack SHA `a912f37e3611e65426cd337d60bd562c4f1545c8`.  
**Mutation boundary:** Local source evidence, review queue, manifest and audit files only. No GitHub commit/push, production compendium edit, generated Actor, or Foundry runtime claim.

## Result

Eleven more *Threats of the Galaxy* non-droid NPCs have visually verified complete printed statblock-field transcriptions. The source-population census remains **99 known Threats identities** and **559 global non-droid identities** (482 Heroic, 77 Nonheroic). The 154 excluded droids remain unchanged.

| Sourcebook progress | Before | After |
|---|---:|---:|
| Printed full-statblock source transcriptions, Threats | 22/99 | **33/99** |
| Pending full-statblock source transcriptions, Threats | 77 | **66** |
| Known Threats initial selected-field checks | 99 | 99 |
| Global known initial selected-field checks | 559 | 559 |
| V2 Actor runtime imports certified | 0 | 0 |

**This tranche recorded 84 feat clauses, 48 talent clauses, 35 Force-power clauses, 8 Force-technique clauses, 4 Force-secret clauses, 26 printed attack alternatives, 70 equipment/possession clauses, and 56 skill entries.** All 132 feat/talent clauses have read-only base-pack document identity candidates. None is certified as an owned V2 instance or functioning runtime effect.

## Eleven printed-source NPCs

| NPC | Printed page | Source-specific mechanical caveat |
|---|---:|---|
| Doctor | 36 | Nonheroic 3, no printed talents. Corrected Knowledge (life sciences) OCR punctuation. |
| Emergency Crew Member | 37 | Nonheroic 4, no printed talents. Combined printed light/medium Armor Proficiency clause requires distinct canonical documents. Heat sensor sidebar is equipment rules, not an NPC talent. |
| Engineer | 38 | Nonheroic 3 / Scoundrel 1, with Gimmick. Preserved two separate printed `fusion lantern` possession clauses and `Tech Specialist (SG 21)` reference. |
| Gambler | 39 | Force 7, talents Fool's Luck and Gambler; special actions retained separately. |
| Infiltrator | 40 | Five talents, including Total Concealment, and mandatory second-result Stealth reroll. |
| Information Broker | 41 | Five printed attack rows; four pistol configurations are normal and Rapid Shot variants of two weapons, not four separate pistols. |
| Jedi Knight | 42 | Two +12 lightsaber strikes for Double Attack; battle strike (2) and surge (2); conditional Lightsaber Defense +1. |
| Jedi Refugee | 43 | Two staged-OCR omissions restored: Force Haze and Shii-Cho talents. Force Haze special action is not an extra talent grant. |
| Imperial Knight | 45 | Two starred conditional melee options; printed note explicitly says they include four points of Power Attack. Battle armor, cortosis gauntlet and Deflect kept distinct. |
| Jedi Master | 46 | Double Attack, printed repeat Force powers, two Force secrets, and conditional Lightsaber Defense +1 kept distinct. |
| Jedi Sage Master | 47 | Nine talents, two Force techniques and two Force secrets; no invented multiattack; Knowledge skill specializations retained separately. |

*Printed page 44 contains Jedi Duelist, already source-transcribed in Tranche 03. It is not counted again.*

## Compendium identity crosswalk

The `SWSE_NPC_Threats_Tranche_05_Pack_Identity_Crosswalk_20261208.json` file has one row per printed feat/talent clause, with verified base-pack document IDs read from the current GitHub main packs. It is intentionally **not a Foundry UUID assignment, V2 feat-choice validation, or Actor item-grant contract**.

- Two printed combined `Armor Proficiency (light, medium)` clauses (Emergency Crew Member, Imperial Knight) map to distinct base-pack Light and Medium feat documents. They must not silently become a made-up combined feat.
- Engineer prints `Tech Specialist (SG 21)`, whereas the matching repository base-pack feat currently identifies its source as *Saga Edition Web Enhancement 1: The Tech Specialist*. This difference is a provenance reconciliation lead, not a reason to rewrite the printed NPC or autogrant the feat.
- Sourcebook-only statblock attack bonuses, equipment labels, power repetitions and item effects remain unbound until V2-authority, conditional-execution and Actor import tests are conducted.
- `Point Blank Shot` (book) versus `Point-Blank Shot` (pack), class-choice-dependent Weapon Proficiency and Skill Focus/Training, and Force Training multiplicity must remain explicit.

## Validation and integrity

`SWSE_NPC_Mechanical_Tranche_05_Independent_QA_20261208.json` reports **41 passing baseline checks**, comparing the new files with the immutable preceding Tranche 04 ZIP. It confirms that only the eleven intended Threats evidence and queue rows changed, all 99 source identities are preserved, all 33 complete-source evidence rows agree with their review-queue flags, 132 crosswalk rows align with published feat/talent claims, and no actor UUIDs or V2 certifications were fabricated. Source-column PNGs for these eleven statblocks are included in the local full checkpoint as inspection evidence. No original sourcebook image is uploaded to GitHub.

The two active Heroic/Nonheroic catalogs, all excluded droids, and other-book evidence are unchanged. The previously separated two Black Sun Vigo identities on page 26 remain intact.

## Next pass

Continue with *Threats* printed **p.48 onward**, beginning with Jedi Battlemaster, Jedi Sentinel Master, Jedi Padawan, Jensaarai Defender and subsequent combat-heavy statblocks. Preserve multiattack rolls, conditional defenses, class splits and equipment modifiers. All remaining 66 require full printed source transcription; downstream V2 owned-item/instance legality, mechanics execution, Foundry import validation and book-wide unindexed-identity completeness remain open.