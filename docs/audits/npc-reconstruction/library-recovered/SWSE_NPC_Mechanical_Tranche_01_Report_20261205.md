# SWSE non-droid NPC mechanical-source tranche 01 — 2026-12-05

## Result

**Current active census: 559 non-droid NPCs (482 Heroic / 77 Nonheroic).** All 559 have selected-field PDF checks. The prior 558 figure was a known-catalog denominator, not a book-wide exhaustive census.

**Five complete printed-statblock source transcriptions** are newly certified as *published source facts only* (all listed feats/talents, attacks and variants, possessions, skills, abilities, options, qualities). **Zero** newly canonical item mappings or runtime-certified NPC actors. Separate droid scope remains 154 excluded.

## Critical source identity repair: two Black Sun Vigos

The scanned printed *Threats of the Galaxy* page 26 (PDF page 27 one-based) visibly contains two different statblocks with the identical title **Black Sun Vigo**.

| Printed variant | Classes | CL | HP | Ref/Fort/Will | Source identity |
|---|---|---:|---:|---|---|
| Rodian (left) | Soldier 6 / Scoundrel 1 / Crime Lord 7 | 14 | 92 | 29 / 26 / 29 | pre-existing p26/textline2465 key |
| Bith (right) | Scoundrel 7 / Crime Lord 5 / Gunslinger 2 | 14 | 65 | 30 / 24 / 30 | new p26-Bith/textline2475 key |

**Earlier audit error:** on 2026-11-30, the original Rodian row was overwritten with the right-column Bith fields under the Rodian's textline2465 ID. This was incorrectly called a class correction. We have restored the original candidate key to its Rodian printed subject and assigned the Bith its own stable source key; the latter's previously verified numerical fields were retained. All prior source identity keys still exist, but the contents of this one key have been corrected: any downstream consumer that reused the erroneous Bith-at-Rodian-key mapping must be reconciled.

No name-based merge is allowed for these two entries; both need species/source-column disambiguation in APIs and any UI selector. The source prints attack/equipment naming differences that are left as anomalies for canonical item resolution.

## Page-certified source-mechanical fields

| Source | Page | Distinct printed elements recovered |
|---|---:|---|
| Commando Squad Leader | 23, left | 7 feat clauses, 5 talents, 6 attack clauses, 4 possessions, class skills and qualities; prior OCR had zero mechanics |
| Elite Commando | 23, right | 12 feat clauses, 6 talent clauses, 5 attack alternatives, 10 possessions; previous cross-record OCR quarantine replaced |
| Malkite Poisoner | 13, left | 12 feats, 7 talents, 3 attacks and 10 possessions; excluded adjacent talent-tree rule definitions from the NPC's talent list |
| Black Sun Vigo (Rodian) | 26, left | 11 feats, 10 talent clauses, 3 attacks, 5 possession groups, skills and command cover |
| Black Sun Vigo (Bith) | 26, right | 10 feats, 10 talent clauses, 2 attacks, 6 possession groups, Bith abilities and special qualities |

The machine-readable full source lists and references are in `SWSE_NPC_Threats_Full_Statblock_Source_Tranche_01_20261205.json`. The updated mechanical evidence embeds source snapshots. Historical OCR-stage claims remain for audit only, separate from the newly verified source assertions. This tranche does **not** certify that printed build choices satisfy all rules, map to current canonical feats/talents/Force powers, or execute correctly in Foundry.

## Integrity

The independent comparison against `SWSE_NPC_Force_Clone_Two_Book_Closeout_20261130.zip` confirms 558 previous identity keys retained, one new Bith key, exactly four existing source catalog records modified, 99 Threats evidence/reconciliation/queue identities matched, no changes to droid ledger or other books' evidence. No fabricated UUIDs were added. `SWSE_NPC_Mechanical_Tranche_01_Independent_QA_20261205.json` contains machine-checkable results.

## Next mechanical work

1. Continue reviewing published feats/talents/Force powers, attack variations, skills and possessions in source-page tranches, prioritizing mixed-column OCR and missing/contaminated claims, before claiming full source-mechanical coverage.
2. Reconcile all source-checked claims to the **current** repository's canonical V2 item identities; verified printed source is not permission to synthesize parallel feat/talent/weapon definitions or guess UUIDs.
3. Resolve per-instance equipment and conditional attack/defense actions using existing V2 authority, then test nonheroic/multiclass legality, actor creation, imports, and live combat actions in Foundry v13.
4. Independently scan each book for unindexed and duplicate-name class-bearing statblocks. The new Rodian discovery proves the prior book-level census was not exhaustive.
5. Keep the Republic Army Recon Commando `Untrained 3` class interpretation and Clone Trooper Battalion ordinary-actor import blocked.

**GitHub/Foundry mutations: none.** Local evidence checkpoint only.

## Mechanical readiness inventory

`SWSE_NPC_Mechanical_Readiness_Census_20261205.json` enumerates all 559 active NPCs by sourcebook. Four books have 283 rolling mechanical evidence rows (Threats 99, Legacy 76, Force Unleashed 50, Clone Wars 58). Prior printed-verification files exist for several other books, but are often selected-field snapshots rather than complete printed/mechanical certification. The new tranche certifies five additional full printed source field sets; **0** full V2-mechanical or runtime actors are certified. Eleven previously staged OCR-risk flags appear in the triage inventory; those are review leads, not independently established remaining defects. The read-only `verify_npc_checkpoint_20261205.py` reruns structural invariants after extraction.