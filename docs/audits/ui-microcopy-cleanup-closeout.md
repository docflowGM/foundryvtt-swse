# UI Microcopy Cleanup — Close-out

Status: text-only initiative complete once PRs #1231, #1232 and #1233 are merged. Not FOUNDRY_TESTED (no Foundry runtime was available).

## Final KEEP-RULE wording (owner-approved)
| # | Result |
|---|---|
| 106 | "Preview only. Some of these choices may not be granted; final selections are checked against character requirements." |
| 155 | Unchanged (`certified` retained) |
| 157 | Heading "Current Status"; one sentence: "Published statistics are read-only. You can edit current hit points, current shields, and notes; edit the call sign in the sheet header." |
| 170 | "Optional scheduling for background HoloNews. Breaking News is never generated automatically; red alerts are GM-authored only." |
| 191 | Label "Trade Settlements"; "Trades are all-or-nothing. Failed settlements must not commit partial credits, items, or assets." |
| 212 | "Applied modifiers are calculated automatically and cannot be edited here. Add custom modifiers to override or supplement them." |
| 219 | Heading kept; "GM approves this mutation project. The GM decides lab access, target state, and scene requirements." |

## Remaining text candidates
| # | Decision | Reason |
|---|---|---|
| 35 | Applied: `Credits Ledger` → `Credits` | Consistent with the Phase 2 Ledger renames. Moving credits elsewhere is out of scope. |
| 94 | Applied: lang value `Build Metadata` → `Build Details` (key unchanged) | Label only. |
| 13 | Retained | The register treatment is conditional display; the line shows readiness and alignment. |
| 40 | Retained | The panel shows status chips, not an event history, so "Recent Events" would mislabel it. |
| 53 | Retained | It is the only explanation of Custom Skills; the register's replacement (help text) is new content. |
| 172 | Deferred | "Atom IDs" are an accepted input to the suppress control; removing the term changes instructions. Belongs with the engine-terminology register. |

## Deferred structural UX ideas (out of scope, not started)
Header consolidation, duplicate-counter merging, "More" menu, hiding empty panels, permission-gated controls (#48), boot-screen changes (#95–97, protected). Register of other engine terminology: `ui-microcopy-engine-references-register.md`. Unused lang keys: `ui-microcopy-phase1-unused-lang-keys.md`.

## Notes
- `tools/architecture-context/cli.mjs` (Architecture Context Graph v4) does not exist in this repo. `tools/check-architecture-boundaries.mjs` was run instead: 31 violations before and after (2 direct-actor-mutation, 29 progression-registry-bypass), none from this work.
