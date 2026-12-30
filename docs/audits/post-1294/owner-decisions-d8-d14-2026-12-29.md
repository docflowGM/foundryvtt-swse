# Owner decisions D8 to D14 (project owner, 2026-12-29)

Recorded verbatim in substance. These are owner policy and architecture decisions, not new rules interpretations. They authorize independently repairable, unprotected work; they do not authorize protected changes, bypass WP-23/WP-41, or remove the live-validation requirement. Protected portions: draft an amendment and failing-first tests, record the blocker, move on.

| # | Decision | Mapping | Status |
|---|---|---|---|
| 1 | Retire the standalone Store; the Holopad Store is the only Store UI; redirect all entry points; retire the legacy window after verifying nothing needed is lost; no two competing Stores | D8.1 / WP-32 | approved |
| 2 | Players buy ships with the purchasing character's credits (not the Party Fund), through canonical ownership, inventory and transaction authorities; player-initiated execution stays gated on WP-41 and WP-23; no credits deducted unless the purchase can be durably completed or recovered | D8.2 / WP-44 | approved, gated |
| 3 | Retire the legacy Shipyard; verify the replacement; route every entry point to the canonical Shipyard; remove the competing execution path | D12.1 | approved |
| 4 | Ship canonical system data owns current and maximum HP; published statblock values are immutable reference only; all HP changes use canonical mutation authorities | D12.2 | approved |
| 5 | New player-created droids default to Medium with walking locomotion as an editable starting selection; never applied to existing characters, stock droids, NPCs or unresolved sizes; keep the Core Small-droid option (tracked, speed 4) | D-E | approved |
| 6 | On a droid size change keep the chosen locomotion, revalidate compatibility, speed, cost and constraints, reprice by canonical rules; block finalization with an explanation if invalid or unpriceable; never silently replace locomotion | D-E | approved |
| 7 | Support minimize/restore on frameless sheets, ApplicationV2-compatible; keep window state; no lost form data or duplicate render; do not remove the control | D14.1 | approved |
| 8 | Hide unfinished features from ordinary users (12 unavailable chat commands, 7 disabled canvas tools, legacy apps with no launcher); keep development records; do not remove working features or deliberate manual workflows | FC-017/018/019/067/068 | approved |
| 9 | Ships may fire at declared targets without a map or token through an explicit GM-adjudicated targeting workflow: GM supplies range, defenses, cover, line of sight; canonical vehicle attack math and action economy; unknown facts never default favorably; with no authoritative target actor, record the roll and do not mutate an unidentified target's HP; the UI distinguishes adjudicated from automated attacks | D12.3 | approved |
| 10 | Manual resolution only where genuine GM adjudication is needed or tactical information is missing (improvised actions, narrative environment interactions, situational actions such as Aid Another); it must say what the GM decides and never report an unperformed effect as succeeded. Coup de Grace is not manual-only: automate the defined mechanics (full-round, helpless target, automatic critical, death/destruction) through canonical combat authorities and ask the GM to confirm helplessness when it cannot be established. Published determinable actions (attack, damage, healing, Reload, Second Wind) are implemented, not manual | D-H | approved |

Also settled 2026-12-29: SHIELD-RQ-001 and SHIELD-RQ-002 (see the register); 1333 conditions; FC-085 drafting authorized.
