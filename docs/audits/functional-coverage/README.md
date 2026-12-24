# Functional coverage and player journey audit

Phase 1 audited `ffddb35` on 2026-12-23. Phase 2 examined the same game code on 2026-12-24. **No game code was changed in either phase.**

**Question:** when a player says "I want to do X", can they start it, finish it and keep the result?

**Answer:** 10 of 66 activities were completed from start to finish. 25 are blocked, 10 work only in part and 21 are unproven. None has been checked in Foundry itself. Start with [the executive summary](player-journey-executive-summary.md).

Phase 2 evidence comes from a browser emulator that runs the real modules, templates and styles with one GM client and one player client. It can prove that code fails. It cannot prove that Foundry behaves the same way.

## Four problems that stop play

| Problem | Stops |
|---|---|
| **FC-026:** the sheet deletes anything its data mentions twice, so buttons and lists vanish | Fight Defensively, Full Defense, every game table, every job card |
| **FC-002, FC-024:** weapons cannot be drawn: by players at all, or by anyone for a published NPC | Most armed combat |
| **FC-001, FC-003, FC-029:** a player's damage does not reach a target they do not own, and the card or power is used up | Unarmed attacks, Force attacks |
| **FC-025, FC-027:** requests to the GM, and new actors, need Foundry permissions players lack | Selling, approvals, droids, followers |

## Where to look

| To see | Open |
|---|---|
| Each activity and whether it can be finished | [player-journey-completion-matrix.md](player-journey-completion-matrix.md) |
| Costs, deliveries and double clicks | [player-journey-transaction-audit.md](player-journey-transaction-audit.md) |
| Where chains break, and causes ranked | [player-journey-cross-system-gaps.md](player-journey-cross-system-gaps.md) |
| The same activity as character, follower, droid, NPC, vehicle or GM | [contextual-journey-matrix.md](contextual-journey-matrix.md) |
| The follower Store report, and who pays and receives | [cross-application-context-integrity.md](cross-application-context-integrity.md) |
| Routes that cannot finish | [context-specific-transaction-gaps.md](context-specific-transaction-gaps.md) |
| Each function's evidence | [lifecycle-certification-matrix.md](lifecycle-certification-matrix.md), with traces in `lifecycle-traces/` |
| All 48 defects | [lifecycle-defects.md](lifecycle-defects.md) |
| What to test in Foundry, most important first | [lifecycle-live-test-plan.md](lifecycle-live-test-plan.md); then by [journey](player-journey-live-test-plan.md) and by [route](contextual-live-test-checklist.md) |
| Totals, and which functions to resume with | [lifecycle-certification-summary.md](lifecycle-certification-summary.md) |

Machine-readable: `functional-registry.json`, `player-journey-registry.json`, `contextual-entry-point-registry.json`.

## Suggested repair order (not started)

| Step | Fix together | Why together | Needs from the owner |
|---|---|---|---|
| 1 | FC-026 | One small shared change restores stances, games and jobs | Approval |
| 2 | FC-024 | One reader fix restores every published NPC's weapons | Approval |
| 3 | FC-001 | Stop the lockout, whatever is chosen in step 4 | Approval |
| 4 | FC-002, FC-003, FC-025, FC-027, FC-029, FC-048 | All need the same thing: a way for a player's action to reach the GM | Decision 1 |
| 5 | FC-037 | Every multi-step change depends on a working undo; do it before step 4 ships | Approval |
| 6 | FC-034, FC-036, FC-038 | Calls and templates that do not match Foundry v13 | Approval |
| 7 | FC-031, FC-042, FC-043, FC-005 | Send old routes to the current screens | Decision 2 for FC-005 |
| 8 | FC-007, FC-008, FC-028 | Droid data, then droid weapons and systems | Decisions 3 and 4 |
| 9 | FC-030, FC-033, FC-039 to FC-041, FC-044 to FC-047 | Explain or remove buttons that cannot work | Decision 5 for FC-041 and FC-045 |
| 10 | FC-004, FC-006, FC-009, FC-010, FC-016 and the remaining phase 1 findings | Missing ways in, dead settings | Decisions 6 and 7 |

## Decisions for the owner

1. **Player to GM route.** Recommended: one shared relay over the existing Holonet socket for drawing, damage, effects, approvals and new actors. The alternative is that the GM performs each step, with a button and clear wording.
2. **Combat Action Browser.** Retire it in favor of the Combat tab? Recommended, after checking its 30 ship actions.
3. **Droid sizes.** None of the 194 published droids has one. May they be added from the printed stat blocks?
4. **Natural and integrated weapons.** Schedule the planned identity work (WP7) now?
5. **Defaults.** Should a vehicle have a Store button at all? Should the recovery house rule, off by default, stay off?
6. **Atlas.** Was it hidden on purpose?
7. **Destiny effects, Force techniques and secrets.** Automate them, or certify them as resolved at the table?

None of these asks for a new rules interpretation, so nothing was added to the rules register.

## Corrections to phase 1

- Phase 1 listed store checkout, the four minigames and Combat tab actions under "leave alone". Each has a defect: FC-041 and FC-042, FC-026, and FC-033.
- 31 of the 110 functions phase 1 found no gap in have a defect now. Their phase 1 states are kept in the registry; the new result is in each record's `certification`.
- `WelcomeDialog` does open, so it does not belong in FC-019.

## Leave alone

Character creation, level-up, experience, hit points and condition, Second Wind, Force Points, buying gear from Home, messaging and bulletins completed in the emulator. Test them live; do not rework them.

## Old code

- **Safe to delete now:** nothing.
- **After rerouting:** the separate Store window (FC-042); the Combat Action Browser and its Aid Another patch (FC-005); the old vehicle customization path for published ships (FC-031).
- **Keep:** the Destiny dialog, droid status card, Atlas and vehicle importer. Each holds value to recover.
- **Uncertain:** the remaining FC-019 apps and the templates nothing draws. Settle them through `docs/audits/h1-module-disposition-review.md`.

## Limits

- 55 functions were only read, not run. The summary lists them.
- Not tested: two people acting at once, an interrupted connection, finishing any minigame, the final job payout, reactions, turn-by-turn effects, and whether attacks use a Workbench upgrade.
- Most runs used one level 5 character. Other builds may differ.
- Contexts are the entry points found and judged important, not every combination.

## Keeping it current

`node tools/functional-coverage/build.mjs` rebuilds everything here except this file; add `--check` to verify only. The data is in `tools/functional-coverage/`: `catalog.mjs` (functions), `findings.mjs`, `certification.mjs` (evidence per function) and `journeys.mjs` (activities and routes). The existing `tests/functional-coverage-registry.test.mjs` also fails when a function has no evidence record or belongs to no activity.
