# SWSE NPC Threats of the Galaxy - Tranche 04 selected-field source review (2026-11-30)

Authority: scanned *Threats of the Galaxy* PDF. Fifty previously staged non-droid NPC records have been checked against printed statblocks, printed pp. 31-81 (PDF physical pages 32-82).

## Active-catalog progress

| Metric | Before | After |
|---|---:|---:|
| Threats selected-field PDF checked | 21 | 71 |
| Threats pending (existing 90 records) | 69 | 19 |
| Global selected-field PDF checked (existing 550 records) | 324 | 374 |
| Global pending (existing 550 records) | 226 | 176 |

**Scope:** printed identity, CL, class split, defenses, HP, damage threshold, BAB, and six abilities. No full feat/talent/Force/equipment/attack-mode or Foundry runtime certification.

## Source corrections

- OCR name **Dector** corrected to printed **Doctor** (p.36). Existing sourceCandidateId kept stable; alias is retained.
- OCR name **Master of Terads Kasi** corrected to printed **Master of Teräs Käsi** (p.53). Existing sourceCandidateId kept stable; alias retained.
- **Jedi Sage Master** (p.47) has printed **damage threshold 28**, previously missing from the working mechanical record.
- **Mercenary Captain** (p.58) has printed **Will Defense 18**, previously missing.
- **Saboteur** (p.72) has printed **Strength 13**, previously missing.
- **Sector Ranger** (p.74) has printed **Intelligence 14**, previously missing.
- Jerec statblock spans printed pp.31-32; both pages carry selected field evidence.

## Four printed statblocks absent from the active source catalog

| Printed NPC | Page | CL | Printed classes | Proposed category |
|---|---:|---:|---|---|
| The Reborn | 29 | 2 | Nonheroic 6 | nonheroic |
| Dark Jedi Master | 30 | 17 | Jedi 9 / Jedi Knight 5 / Jedi Master 3 | heroic |
| Jedi Duelist | 44 | 13 | Jedi 7 / Jedi Knight 6 | heroic |
| Mercenary Scout | 55 | 3 | Nonheroic 3 / Scout 2 | heroic |

These are confirmed printed **non-droid class-bearing** statblocks on scanned pages, but are **not yet** added to the 550 active catalogs. The working 550 count is therefore not an exhaustive census. Under the current boundary rules, these four imply at least 554 possible active identities after a deliberate reconciliation. No same-name substitutions or fake Foundry IDs were created. See `SWSE_NPC_Threats_Uncataloged_Statblocks_Discovered_20261130.json`.

## Fifty individual reviewed records

| # | Printed page | Printed NPC | Corrections |
|---:|---:|---|---|
| 1 | 31 | Jerec | Selected fields match existing stage |
| 2 | 32 | Dark Side Adept | Selected fields match existing stage |
| 3 | 33 | Primitive Dark Side Adept | Selected fields match existing stage |
| 4 | 33 | Desann | Selected fields match existing stage |
| 5 | 35 | Diplomat | Selected fields match existing stage |
| 6 | 36 | Doctor | printed_name: Dector -> Doctor |
| 7 | 37 | Emergency Crew Member | Selected fields match existing stage |
| 8 | 38 | Engineer | Selected fields match existing stage |
| 9 | 39 | Gambler | Selected fields match existing stage |
| 10 | 40 | Infiltrator | Selected fields match existing stage |
| 11 | 41 | Information Broker | Selected fields match existing stage |
| 12 | 42 | Jedi Knight | Selected fields match existing stage |
| 13 | 43 | Jedi Refugee | Selected fields match existing stage |
| 14 | 45 | Imperial Knight | Selected fields match existing stage |
| 15 | 46 | Jedi Master | Selected fields match existing stage |
| 16 | 47 | Jedi Sage Master | damageThreshold: None -> 28 |
| 17 | 48 | Jedi Battlemaster | Selected fields match existing stage |
| 18 | 49 | Jedi Sentinel Master | Selected fields match existing stage |
| 19 | 50 | Jedi Padawan | Selected fields match existing stage |
| 20 | 51 | Jensaarai Defender | Selected fields match existing stage |
| 21 | 52 | Martial Artist | Selected fields match existing stage |
| 22 | 53 | Master of Teräs Käsi | printed_name: Master of Terads Kasi -> Master of Teräs Käsi |
| 23 | 54 | Medic | Selected fields match existing stage |
| 24 | 55 | Mercenary Soldier | Selected fields match existing stage |
| 25 | 56 | Mercenary Heavy Infantry | Selected fields match existing stage |
| 26 | 58 | Mercenary Captain | willDefense: None -> 18 |
| 27 | 59 | Mystic | Selected fields match existing stage |
| 28 | 60 | Officer | Selected fields match existing stage |
| 29 | 61 | Intelligence Officer | Selected fields match existing stage |
| 30 | 62 | Outlaw Tech | Selected fields match existing stage |
| 31 | 63 | Pilot | Selected fields match existing stage |
| 32 | 64 | Ace Pilot | Selected fields match existing stage |
| 33 | 65 | Elite Pilot | Selected fields match existing stage |
| 34 | 66 | Pirate | Selected fields match existing stage |
| 35 | 67 | Privateer | Selected fields match existing stage |
| 36 | 68 | Pirate Captain | Selected fields match existing stage |
| 37 | 69 | Police Officer | Selected fields match existing stage |
| 38 | 70 | Politician, Veteran | Selected fields match existing stage |
| 39 | 71 | Bail Organa | Selected fields match existing stage |
| 40 | 72 | Saboteur | abilities.str: None -> 13 |
| 41 | 73 | Twi'lek Saboteur | Selected fields match existing stage |
| 42 | 74 | Sector Ranger | abilities.int: None -> 14 |
| 43 | 75 | Special Enforcement Officer | Selected fields match existing stage |
| 44 | 76 | Security Personnel | Selected fields match existing stage |
| 45 | 76 | Security Specialist | Selected fields match existing stage |
| 46 | 77 | Royal Handmaiden | Selected fields match existing stage |
| 47 | 78 | Ship Captain | Selected fields match existing stage |
| 48 | 79 | Ship Gunner | Selected fields match existing stage |
| 49 | 80 | Sith Apprentice | Selected fields match existing stage |
| 50 | 81 | Darth Maul | Selected fields match existing stage |

## Next source checkpoint

Continue with **Fallen Jedi Sith Lord** (printed p.82) and the remaining 18 currently cataloged Threats NPCs, while reconciling the four newly discovered missing identities in a separate census gate. Preserve the KOTOR Untrained 3 / Scout 7 import-blocking exception. No GitHub or Foundry write has occurred.