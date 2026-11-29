# Autonomous backlog completion: closeout (PARTIAL CHECKPOINT)

Branch `refactor/coordinated-backlog-completion` from `main` 25052d6c5. **This is a partial checkpoint, not a complete closeout:** the backlog (274 tracker findings plus the Games, Vehicle, Force V2, Holocom and chargen work orders) is far larger than one session can finish. Nothing here is FOUNDRY_TESTED. Resume from `coordinated-workstreams-autonomous-execution-log.md`.

## Completed in this pass (offline-tested)
| Area | Work | Evidence |
| --- | --- | --- |
| Games | Recent Results from a terminal-inclusive listing; shelves filter before capping (GC-LIB-05) | tests/games-recent-results-shelf.test.mjs |
| Games | Hintaro layout contract: dedicated scoped stylesheet, constrained avatar, rules/ranks drawer (HIN-01..07) | tests/hintaro-layout-contract.test.mjs |
| Games | Pazaak turn-loop outcome tests (auto-20, bust, one side card, Stand, draw gate) | tests/pazaak-turn-loop-outcomes.test.mjs |
| Games | Credit buy-in disabled reason; practice chips vs campaign credits labelling (S-03/S-04) | tests/games-rules-modes.test.mjs |
| Games | Dejarik board rules smoke preserved as a passing test (stale fixture fixed) | tests/dejarik-board-rules-smoke.test.mjs |
| Vehicle | Crew action catalog: Core action vs roll helper, printed costs/pages; per-actor charging (shared across roles); unknown Crew Quality fails closed (VC-06/07/09) | tests/vehicle-crew-action-catalog.test.mjs |
| Force V2 | 212-definition coverage matrix derived from engine evidence | tests/force-v2-coverage-matrix.test.mjs |
| Games | Landing page recomposed: 2x2 gallery + featured panel + activity shelf, developer copy removed, per-game blurbs and CSS identity, shelf overflow shown (GC-LIB-01..04, 06, 07, 08, 12) | tests/games-library-launcher-contract.test.mjs + headless render check (1200x760, 800x600) |
| Games | Hintaro betting limits follow engine costs; Sabacc raise bound fixed; bet/raise inputs labelled (HIN-12, S-05) | tests/hintaro-betting-affordability.test.mjs, tests/sabacc-raise-bound.test.mjs |
| Vehicle sheet | Tab semantics + keyboard navigation (UI-10); a11y fixes (UI-13 partial); systems-browser failures visible (UI-17); stations staffed vs crew complement (UI-03) | tests/vehicle-tab-navigation, vehicle-sheet-accessibility, vehicle-systems-browser-error-visibility, vehicle-crew-summary-concepts |
| CI | Fixed a flaky Pazaak test (scenarios shared one match) that failed CI on 03a308d78 | cb6b527ad |
| Tracker | F-ACT-006 set OFFLINE_TESTED with its original commit | tracker.json |
| Games | Pazaak game space rebuilt to the owner's references: arcade layout, reference card faces (translucent bands, solid border), opponent face-down hand, dark-void empty slots, selectable Player Hand, drag-and-drop to play (PZ-10) | tests/pazaak-arcade-layout, pazaak-card-faces, pazaak-side-card-turn-lifecycle |
| Games | Sabacc table layout: scoped stylesheet, in-flow player dock, scrolling felt, bounded avatars, visible log strip (S-01/02/05/06/07) | tests/sabacc-layout-contract.test.mjs |
| Vehicle | VC-10 one role-and-weapon predicate shared by resolver, sheet selector and mapping service | tests/vehicle-weapon-operator-predicate.test.mjs |
| Vehicle | VC-11 dead crew helpers and an unsourced level-5 multi-position rule removed | tests/vehicle-crew-legacy-cleanup.test.mjs |
| Vehicle | VC-12 legacy non-Core dogfight isolated and deprecated (not replaced); VC-13 optional rules proven inert when off and labelled | tests/vehicle-dogfight-legacy-isolation, vehicle-optional-rules-isolation |
| Tracker | F-GAM-003 player-pool cashouts cannot exceed the escrowed pot (failing-first); F-HOL-004 emitters read Foundry's expanded diff (partial: owner fields blocked); F-MEN-003 verified no storage defect; F-DAT-001 reviewed, not changed | tests/game-escrow-cashout-conservation, holonet-emitter-change-diff, suggestion-state-flag-scope-bridge |

| Games | Pazaak set resolution: a finalized bust ends the set, nine cards win before the exact-20 stand and keep the real total, a locked side deck is frozen | tests/pazaak-set-resolution-rules.test.mjs (fails against the previous engine) |
| Games | Pazaak opening sequence per owner rulings PZ-RD-001/002/003: no pre-deal or high-card contest; solo human starts, PvP starter random; starters alternate every set including ties | tests/pazaak-opening-sequence.test.mjs |
| Games | Pazaak deck exhaustion per PZ-RD-009: explicit `PazaakDeckExhaustedError`, no silent replacement deck, stored session untouched | tests/pazaak-deck-exhaustion.test.mjs |
| Games | Pazaak AI Phase B (owner approved): AI keeps the turn after its side card and chooses Stand/End Turn; rejected automated action falls back to End Turn; stale delayed AI action is dropped | tests/pazaak-ai-turn-parity.test.mjs |
| Games | Sabacc results banner (S-09): winner, pots paid, final standings, folded seats | tests/sabacc-results-presentation.test.mjs |
| Games | Hintaro fresh-roll cube animation (only changed cubes; reduced-motion safe) | tests/hintaro-roll-animation.test.mjs |
| Games | Dejarik GM-relay and PvP draft tests (DJ-03/08) | tests/dejarik-pvp-gm-relay-draft.test.mjs |
| Transactions | F-ACT-002: actor-to-actor item move creates before it deletes and rolls back (ratchet-neutral: one shared delete helper) | tests/actor-engine-move-embedded-atomic.test.mjs |
| Tracker | F-GAM-003 cashout cannot exceed the pot; F-HOL-004 emitters read the expanded diff (partial); F-NPC-004 follower authority moved under engine/; F-TAL-012 shared Dark Side writer (F-FRC-004 partial); F-MEN-003 verified; F-DAT-001 and F-STO-002 reviewed | see the tracker notes for each |

## Verification record (read this before relying on "CI is green")
- A completed, passing Rolling System Validation run exists for `3432bdf44` and `8dedd24be`, which together cover everything on the branch up to the Hintaro change. Most intermediate heads did NOT get a completed rolling run: each push cancelled the previous run, and an earlier "no failing suites" notice was wrongly read as success. Only completed runs with conclusion `success` are counted here.
- A real regression was caught by the local architecture ratchet (not by CI): an extra direct delete site in `ActorEngine.moveEmbeddedDocuments` (172 against a limit of 171). It was fixed before the final passing runs.
- A tracker bookkeeping failure (an OFFLINE_TESTED status without its commit) failed one rolling run and was fixed; tracker updates now carry their commit in the same change.
- Nothing is FOUNDRY_TESTED.

## Key finding
Force V2 per-definition runtime logic is missing for 56/58 techniques, 15/15 secrets, 11/11 overlays, 24/24 lightsaber forms and 27/27 starship maneuvers (28 powers have handler references, 28 only the generic check resolver, 7 maintenance contracts). A first pass of the matrix over-counted until display-only name lists were excluded.

## Blocked / deferred (details: coordinated-workstreams-autonomous-blockers.md)
VC-05 System Operator model; DJ-PVP-DRAFT (Dejarik PvP team selection design); Pazaak PZ-RD-004..008 (owner rulings); Pazaak AI Phases C-F and the gmControlled / Force insight / droid / thinking-delay questions; VC-08 (needs a station-model decision); UI-11/12/14/15/16/18 (original audit text unavailable); VC-12 source-accurate dogfight (needs source verification); Holocom UX (no player inbox surface exists; needs owner direction); F-TAL-003 (needs live V13 hook order); F-HOL-004 owner fields; F-DAT-001 (needs one BAB authority); Recharge/Reroute multi-turn swift tracking; DJ-ART (board art geometry 12x3 vs engine 8x4); SAB-SMOKE (retired 76-card deck); FV2-DMG and FP-RD-016; HULL-HP; PZ-08; the realignment owner-decision set.

## Not started
Sabacc results presentation (S-09), Hintaro dice animation and reroll-cube UX; Holocom UX; chargen/Galactic Profile follow-ups; store/droid/ship/NPC/skills follow-ups; the 173 OPEN tracker findings (mostly dead-module and doc items needing per-item evidence); held-PR reconciliation (#1184 needs census regeneration).

## Foundry acceptance
Pending for everything above. Layout work (Hintaro, launcher) additionally needs computed-style measurement in a live window; Foundry's `.is-shell-compact` `!important` overrides could defeat the launcher grid and were not testable offline.
