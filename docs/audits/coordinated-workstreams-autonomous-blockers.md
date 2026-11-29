# Autonomous backlog completion: blockers

Grouped by decision type. A blocker never stops other workstreams. Nothing here is silently treated as done.

## Owner decisions (rules / architecture)
| ID | Workstream | Blocking condition | Investigated | Alternatives | Recommended next action |
| --- | --- | --- | --- | --- | --- |
| FP-RD-016 | Force V2 | 19 of 28 defense-gated powers state no comparator in the certified corpus; explicit entries disagree | corpus scan, resolver implemented for explicit ones | at-least / strictly-greater / per-power | owner ruling (register: swse-rules-decisions-pending.md) |
| FP-RD-011 | Force V2 | Force Grip / Move Object maintenance action cost not legible in repo sources | see register | n/a | owner ruling or errata PDF |
| HULL-HP | Vehicle | `system.hull.*` vs `system.hp.*` canonical vehicle HP | derived builder reads hp first; Edit tab writes hull | repoint Edit tab to hp / retire hull | owner/architecture ruling |
| PZ-08 | Games | Pazaak duplicate-card + variant rules | unique-card rule kept | duplicates with instance ids | owner ruling |
| REG | Realignment | TPS-RD-001, WEALTH-Q1, DC-A02/A03/A05, PRG-RD-001, PRQ-SRC-001..005, AUD-RQ-01..31 | see register | | owner rulings |

| VC-05 | Vehicle | System Operator role: Core p.169 makes shields, sensors and communications ONE role, but the sheet exposes `shields` as the base station and `sensor` / `communications` only as organizational custom stations | crew-resolver BASE_STATIONS, custom-station-service roles | (a) rename/alias base `shields` to System Operator and map sensor/comms to it; (b) keep labels but forbid a second concurrent holder per vehicle | architecture/UX ruling, then implement (stored data uses `shields` keys) |
| VC-RECHARGE | Vehicle | Recharge Shields and Reroute Power are 3 swift actions over one or consecutive turns (Core p.172); no cross-turn swift-progress store exists | ActionEconomyConsumption is per turn | add a per-actor progress record on the action-economy authority | design decision on where the progress lives; until then the actions are labelled and not charged |

| DJ-ART | Games | The Dejarik board PNG (12 sectors x 3 rings + hub) cannot be aligned with the engine board (8 rays x 4 rings, 32 spaces): measured, not assumed | assets/games/dejarik/dejarik-board.png, dejarik-board.js | new art for 8x4 / change engine geometry (rules/design change) | owner decision; art is not restored until then |
| SAB-SMOKE | Games | `tools/sabacc-dejarik-rules-smoke-test.mjs` expects 76 cards and Idiot's Array; the engine implements the 62-card Corellian Spike deck (code header + card assets agree) | corrected count still fails at the Idiot's Array assertion | rewrite for Spike rules | owner confirmation of the variant; Dejarik half kept as a passing test |
| FV2-DMG | Force V2 | Applying damage from the comparison: several definitions state damage type unspecified in the printed entry; 19 powers lack a comparator (FP-RD-016) | resolver + executor integration | report-only (current) | owner rulings FP-RD-016; per-power damage type |

## Foundry runtime dependencies
Everything marked OFFLINE_TESTED. Layout/CSS tasks additionally need computed-style measurement in a live Foundry window.

- Games launcher (GC-LIB-10): app-responsive-games.css applies `.is-shell-compact` overrides with many `!important`; whether they defeat the new launcher grid in a real Foundry shell window could not be tested offline.

## Missing assets / external input
- **Pazaak card art: RESOLVED.** The owner clarified the SVG is the artwork and supplied reference screenshots; faces are now generated SVGs (`tools/build-pazaak-card-faces.mjs`). Not implemented: the owned-copies count shown bottom-right in the reference (no card inventory exists; ties to PZ-08).

## Blocked by another task
(appended as encountered)

## VC-12 — source-accurate dogfight entry point
- Blocked on: verified printed dogfight rules (Core p.171 as quoted in the vehicle-crew audit) and a design for an actor-aware (assigned pilot) entry; not on a rules ruling yet, but the details (adjacency, scale eligibility, restriction list, disengagement) must be source-verified before code. The legacy non-Core path is isolated and deprecated, not removed (macro/global compatibility policy undecided).

## VC-08 — published operator groups into the station model
- Blocked on a design decision, not code: certified mounts seal to `operatorRole` (e.g. `gunner`), the attack preflight forces that exact station, and `tests/vehicle-universal-phase4e-p4c-crew.test.mjs` pins "no dynamic gunner stations from published attack groups" across 429 imported identities. Projecting multi-gunner batteries would require certified mounts to be able to seal to `gunner-N` (and a source-verified station count), which is a model change plus source verification. Not guessed.

## UI-11-18-SPEC — vehicle sheet UI-11/12/14/15/16/18
- The original audit entries (IA/disclosure, responsive, modularity, performance, naming) are not present in the repository, in `docs/audits`, or in the readable session transcript, so their acceptance criteria cannot be reconstructed without inventing them. Needs the original vehicle-sheet audit text.

## HOLOCOM-UX — player and GM Holocom redesign
- Discovery: tracked files contain no player-facing inbox/conversation surface (only the GM datapad `messages-panel.hbs`, the Allies surface, and `HolonetMessengerService`/related services). The directive's list (inbox/conversations, empty-inbox, recipient discovery, party channels, job board, personas, attachments, transfers, secret comms, drafts/unread/refresh) is a new surface and flows on top of the preserved messenger authority. Needs owner design direction and the originally assigned designs; not started.

## DJ-PVP-DRAFT — Dejarik PvP team selection
- Observed (code + tests/dejarik-pvp-gm-relay-draft.test.mjs): `buildDraftState` makes the FIRST human seat the only drafting seat. In a two-human match the second human is refused ("Only the drafting seat can choose Dejarik holomonsters") and, when the first deploys, is dealt a randomly assembled four-monster team (`randomDejarikTeam`). The AI-opponent flow is the design this was built for.
- Blocked on a design/rules decision, not code: whether each PvP player drafts their own team, whether drafting is simultaneous or alternating, and how a random team should be used (if at all) in PvP. Not changed; the test pins today's behavior as a characterization, not a ruling.
