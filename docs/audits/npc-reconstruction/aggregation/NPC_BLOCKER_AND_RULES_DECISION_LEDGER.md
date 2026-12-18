# NPC blocker and rules-decision ledger (append-only; Phase A entries)

| ID | Item | Status |
|---|---|---|
| NPC-A-001 | Census is 479 heroic / 76 nonheroic / 4 special-unit vs historical 482/77. The 4 special units (2 holocron gatekeepers, 1 force spirit, 1 non-droid ground unit) are carved out of Heroic/Nonheroic per their `subjectKind`; the 559 total is unchanged. | Reported; special units need an owner classification before Phase D |
| NPC-A-002 | 148 source identities have no exact-name pack record (65 have unadjudicated alias candidates, e.g. curly quotes, "(Episode IV)", ", subtitle"). Aliases are NOT applied. | Open — owner/Phase B adjudication |
| NPC-A-003 | 436 heroic/nonheroic pack records have no source identity in the 559 census. Preserved as `orphan-unmatched`; not deleted. | Open — classify historical/homebrew/duplicate/unknown |
| NPC-A-004 | `npc.db` = heroic ∪ nonheroic ∪ beasts exactly; it must be generated, never an independent authority. | Established |
| NPC-A-005 | Rolling archive lacks a recorded archive hash (member-manifest verification used). | Documented |
| NPC-A-006 | 8 historical Library ZIPs are unrecoverable by bytes; private sourcebook PDFs are not in Git. Source checks needing them stay `pending`. | Documented |

No game-rules question was decided in this phase; nothing was added to `docs/audits/swse-rules-decisions-pending.md`.
