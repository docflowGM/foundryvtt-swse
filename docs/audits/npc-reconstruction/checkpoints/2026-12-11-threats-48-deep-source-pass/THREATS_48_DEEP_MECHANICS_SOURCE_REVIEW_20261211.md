# Threats of the Galaxy — 48 selected deep-mechanics source reviews

**Checkpoint:** 2026-12-11. **Source:** `SAGA EDITION - Threats of the Galaxy.pdf`, printed page scans cross-checked against supplied OCR. **Repository:** `docflowGM/foundryvtt-swse`. **Scope:** source audits only; no Foundry runtime, compendium, NPC Actor or mechanical legality modification.

## What was actually reviewed

- 48 distinct, named, class-bearing non-droid NPC statblock identities: printed pages 36–80 and 98–99. Each has an OCR statblock source window, PDF page render/hash receipt, class and Challenge Level, primary numeric fields, attacks, feats, talents, skill/equipment fields, and explicit unresolved-choice annotations.
- Six contact sheets were visually surveyed across all 46 unique printed pages; eight-plus high-resolution corrections were manually checked. Individual feat/talent/attack numbers have not all been independently certified against each printed page at full zoom.
- **356** parsed feat clauses, **193** parsed talent clauses, **124** parsed attack row candidates. These are source claims, not canonical compendium UUID bindings or executable V2 grants.
- **21** of the 48 statblocks retain a specific unresolved interpretation or OCR flag. Several have multiple flags; ordinary flat-footed defenses were not artificially treated as blockers.
- Historical **312-file** rolling checkpoint preserved byte-for-byte; historical offline tests rerun.

## Corrected printed-source issues

| Source NPC | Printed page | Resolution / constraint |
|---|---:|---|
| Doctor | 36 | OCR heading spelling corrected by visual PDF page. |
| Imperial Knight | 45 | Actual printed statblock is on p45; p44 begins only the flavor text. Cortosis gauntlet mechanic is equipment, not owned feat. |
| Jedi Sentinel Master | 49 | Actual statblock p49; printed Strong in the Force; Force power rank parenthetical counts preserved. |
| Master of Teräs Käsi | 53 | Actual printed statblock p53; 3 martial arts tiers and unarmed-counterstrike talents, DR3 innate quality, Double Attack and Rapid Strike are separate options. |
| Privateer | 67 | Page 66 has narrative, actual printed NPC statblock page 67. |
| Mercenary Scout | 55 | OCR omitted hp 18/threshold13 and read Improved Stealth as [mproved Stealth. PDF p55 corrects both. |
| Swoop Gang Leader | 98 | The adjacent modified R-2000 Raptor speeder bike statblock is a separate vehicle, not a new owned feat/item or NPC. |
| Swoop Gang Member | 99 | PDF literally prints Weapon Training, not Weapon Proficiency. Do not silently map or import. Nebulon-Q swoop is separate vehicle. V2 identity adjudication blocked. |
| Sith Apprentice | 80 | Darth Maul heading at bottom p80 is not part of this Sith Apprentice statblock. |

## 48 statblock identity and clause census

| # | NPC | Page | CL | Feat clauses | Talent clauses | Attack rows | Issues |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | Doctor | 36 | 1 | 5 | 0 | 1 | 2 |
| 2 | Emergency Crew Member | 37 | 1 | 4 | 0 | 2 | 1 |
| 3 | Engineer | 38 | 2 | 6 | 1 | 1 | 0 |
| 4 | Gambler | 39 | 4 | 6 | 2 | 2 | 0 |
| 5 | Infiltrator | 40 | 9 | 10 | 5 | 2 | 0 |
| 6 | Information Broker | 41 | 5 | 8 | 2 | 5 | 0 |
| 7 | Jedi Knight | 42 | 12 | 9 | 7 | 3 | 1 |
| 8 | Jedi Refugee | 43 | 12 | 9 | 7 | 2 | 1 |
| 9 | Jedi Duelist | 44 | 13 | 9 | 7 | 4 | 4 |
| 10 | Imperial Knight | 45 | 10 | 9 | 6 | 4 | 0 |
| 11 | Jedi Master | 46 | 15 | 9 | 9 | 3 | 1 |
| 12 | Jedi Sage Master | 47 | 15 | 4 | 9 | 2 | 1 |
| 13 | Jedi Battlemaster | 48 | 15 | 10 | 8 | 3 | 0 |
| 14 | Jedi Sentinel Master | 49 | 16 | 9 | 9 | 1 | 1 |
| 15 | Jedi Padawan | 50 | 5 | 6 | 3 | 2 | 0 |
| 16 | Jensaarai Defender | 51 | 8 | 7 | 5 | 2 | 1 |
| 17 | Martial Artist | 52 | 7 | 7 | 4 | 2 | 0 |
| 18 | Master of Teräs Käsi | 53 | 14 | 9 | 8 | 4 | 1 |
| 19 | Medic | 54 | 3 | 5 | 1 | 3 | 0 |
| 20 | Mercenary Soldier | 55 | 3 | 3 | 1 | 3 | 0 |
| 21 | Mercenary Scout | 55 | 3 | 5 | 1 | 3 | 2 |
| 22 | Mercenary Heavy Infantry | 56 | 4 | 6 | 2 | 5 | 0 |
| 23 | Mercenary Captain | 58 | 5 | 7 | 3 | 3 | 1 |
| 24 | Mystic | 59 | 4 | 8 | 2 | 1 | 1 |
| 25 | Officer | 60 | 8 | 8 | 4 | 2 | 0 |
| 26 | Intelligence Officer | 61 | 10 | 9 | 6 | 2 | 0 |
| 27 | Outlaw Tech | 62 | 4 | 6 | 2 | 2 | 0 |
| 28 | Pilot | 63 | 5 | 8 | 2 | 2 | 0 |
| 29 | Ace Pilot | 64 | 14 | 9 | 8 | 2 | 0 |
| 30 | Elite Pilot | 65 | 10 | 9 | 6 | 2 | 0 |
| 31 | Pirate | 66 | 6 | 7 | 2 | 2 | 1 |
| 32 | Privateer | 67 | 9 | 9 | 4 | 3 | 1 |
| 33 | Pirate Captain | 68 | 11 | 10 | 0 | 5 | 2 |
| 34 | Police Officer | 69 | 2 | 5 | 0 | 2 | 1 |
| 35 | Veteran Politician | 70 | 11 | 12 | 5 | 2 | 0 |
| 36 | Bail Organa | 71 | 9 | 11 | 5 | 2 | 0 |
| 37 | Saboteur | 72 | 8 | 7 | 3 | 3 | 0 |
| 38 | Twi'lek Saboteur | 73 | 6 | 6 | 3 | 2 | 0 |
| 39 | Sector Ranger | 74 | 7 | 10 | 5 | 3 | 0 |
| 40 | Special Enforcement Officer | 75 | 13 | 2 | 7 | 2 | 0 |
| 41 | Security Personnel | 76 | 2 | 5 | 0 | 2 | 1 |
| 42 | Security Specialist | 76 | 5 | 6 | 2 | 4 | 0 |
| 43 | Royal Handmaiden | 77 | 6 | 8 | 4 | 2 | 0 |
| 44 | Ship Captain | 78 | 13 | 11 | 8 | 3 | 0 |
| 45 | Ship Gunner | 79 | 7 | 8 | 4 | 4 | 0 |
| 46 | Sith Apprentice | 80 | 13 | 9 | 7 | 2 | 1 |
| 47 | Swoop Gang Leader | 98 | 7 | 7 | 3 | 4 | 3 |
| 48 | Swoop Gang Member | 99 | 2 | 4 | 1 | 2 | 5 |

## Historical reconciliation — do not overclaim

An earlier published NPC audit snapshot (2026-12-07) shows **99 selected-field source NPC checks** for the book but only **22 explicit full-statblock printed transcriptions**. The separate 2026-12-08 handoff says 48 deeper reviews remained, but the latest local sourcebook archive contains **no authoritative enumeration of which 48 record IDs that shorthand intended**. This new pass deliberately names and records its 48 reviewed identities and does not overlap the 22 prior mechanically transcribed pages.

Accordingly, the explicit evidence demonstrated by these two non-overlapping snapshots is **at least 70 / 99** source records with extensive transcription tiers. The other **29** could have been reviewed elsewhere later but are *not* certified by this checkpoint. Do not describe the entire Threats book as full-statblock source-verified until a record-by-record crosswalk proves that remaining scope, and do not call any of the 99 V2 mechanically certified.

## V2 blocker policy

1. **Swoop Gang Member, p99:** Published Feats literally prints `Weapon Training (advanced melee weapons, pistols, simple weapons)`; this is not automatically substituted with `Weapon Proficiency`. The adjacent Nebulon-Q is a vehicle, not a second NPC or personal attack.
2. **Swoop Gang Leader, p98:** `Martial Arts I` OCR bar vs roman numeral is corrected by the printed page. `Sneak Attack +2d6` requires correct talent/rank accounting, and the modified R-2000 Raptor has separate vehicle stats.
3. **Repeatable/ranked feats and talents:** No automatic item duplication from `Force Training (3)`, `Martial Arts I/II/III`, damage-dice rank annotations, or extra attack rows. Choices and prerequisite legality require published feat/talent/sourcebook authority and V2 tests.
4. **Conditional modifiers:** Separate flat-footed/conditional defenses and precomputed skill/attack bonuses from the effects of eventually owned embedded Items to avoid double application.
5. **Page/column OCR:** Actual statblock pages for Imperial Knight, Jedi Sentinel Master, Master of Teräs Käsi, and Privateer were corrected to pp45, 49, 53, and 67. Mercenary Scout (p55) PDF confirms HP 18, Threshold 13 and Improved Stealth after OCR omissions.

## Evidence and reproducibility

- `THREATS_48_DEEP_REVIEW_LEDGER_20261211.json`: one record per identity, full raw OCR source window, parsed feat/talent/attack and other selected fields, printed page image hash, exceptions and strict no-Actor/no-UUID flags.
- `threats_48_receipts_20261211.json`, `threats_48_issue_queue_20261211.json`, `THREATS_48_HIGH_RISK_PDF_CORRECTIONS_20261211.json`: PDF provenance and unresolved cases.
- `test_threats48.py`: 60 offline evidence tests including 48 per-statblock checks and 12 cross-record checks.
- `run_readonly_tests.py`: historical six-plus sourcebook suites and new tests with no runtime writes.
- Local cumulative test result: **2,974/2,974** (2,914 historical + 60 new). This is *not* a declaration of Foundry execution, prereq, duplicate-name, combat or equipment compatibility.
- Primary source page rasters have been used for inspection but are not distributed in this archive; user already has the book.

**Next actual certification steps:** reconcile the 48-ID historical backlog and remaining 29 explicit full-statblock tiers; resolve original 99 identities and the Swoop unknown feat name against canonical feat/talent authorities; validate all grants/abilities through V2 contracts and compile legal NPC Actor documents. No V2 runtime source was altered in this checkpoint.
