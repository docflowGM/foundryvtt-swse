# Functional coverage and player journey audit

Phase 1 audited `ffddb35` on 2026-12-23. Phases 2 and 3 examined the same game code on 2026-12-24. **No game code was changed in any phase.**

**Question:** when a player says "I want to do X", can they start it, finish it and keep the result?

**Answer:** of 68 activities, 6 finish by every route recorded, 1 by every route tested, 32 by some routes only, 23 by none, and 6 have no control on screen. None has been checked in Foundry itself. **The definitive report is [consolidated-report.md](consolidated-report.md), the Comprehensive Functional Audit.** Read it first.

The evidence for phases 2 and 3 comes from a browser emulator that runs the real modules, templates and styles with one GM client and one or two player clients. It can prove that code fails. It cannot prove that Foundry behaves the same way.

## Fifteen problems that matter most

| Problem | Stops |
|---|---|
| **FC-026:** the sheet deletes anything its data mentions twice, so buttons and lists vanish | Fight Defensively, Full Defense, every game table, every job card |
| **FC-002, FC-024:** weapons cannot be drawn: by players at all, or by anyone for a published NPC | Most armed combat |
| **FC-001, FC-003, FC-029:** a player's damage does not reach a target they do not own, and the card or power is used up | Unarmed attacks, Force attacks |
| **FC-025, FC-027:** requests to the GM, and new actors, need Foundry permissions players lack | Selling, approvals, droids, followers |
| **FC-063:** every click on a job payout pays the full amount again | Campaign money and experience |
| **FC-073:** the older Store that followers open can push its checkout button off the screen | Follower and NPC purchases |
| **FC-099:** picking a feat or talent from the compendium freezes the character sheet until the page is reloaded; so do a dropped background and Force Training | Adding abilities from the sheet |
| **FC-095:** when two changes hit one actor at the same moment, one is lost | Hit points, credits, conditions, Force Points |
| **FC-114:** active effects count twice after a reload, until the character next changes | Attack rolls, defenses, damage thresholds |
| **FC-107:** saved Biography text comes back as an empty box after a reload, and typing in the box erases it | Character stories and campaign logs |
| **FC-110:** Save on a published ship's sheet is always refused, with no message | Ship names, hit points and notes |
| **FC-070:** when a purchase fails halfway, undoing it fails too | Credits, on a hosting GM's computer |
| **FC-085, FC-086:** in a fight, Second Wind is always refused, and at least a dozen other actions, such as Aim, Reload and Grapple, cannot be recorded | Combat |
| **FC-083, FC-084:** personal shields absorb nothing; ship fuel and supplies can never be bought | Protection, ship upkeep |
| **FC-060, FC-076, FC-066:** paid weapon templates and droid armor have no effect; the Asset Bay, Garage and Shipyard are dead screens on a sheet | Upgrades of weapons, ships and droids |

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
| Every way in, and whether it works | [entry-point-inventory.md](entry-point-inventory.md) |
| The full report, in fifteen parts | [consolidated-report.md](consolidated-report.md) |
| All 146 findings, one record each | [lifecycle-defects.md](lifecycle-defects.md) |
| What to test in Foundry, most important first | [lifecycle-live-test-plan.md](lifecycle-live-test-plan.md); then by [journey](player-journey-live-test-plan.md) and by [route](contextual-live-test-checklist.md) |
| Totals, and which functions to resume with | [lifecycle-certification-summary.md](lifecycle-certification-summary.md) |

Machine-readable: `functional-registry.json`, `player-journey-registry.json`, `contextual-entry-point-registry.json`.

## Repairs

None are planned here. The owner asked for facts first. The full report describes a proposed order (Part XIII); nothing in it is approved.

## Owner decisions pending

Recorded only. The investigation does not wait for them.

1. **Player to GM route.** Recommended: one shared relay over the existing Holonet socket for drawing, damage, effects, approvals and new actors. The alternative is that the GM performs each step, with a button and clear wording.
2. **Combat Action Browser.** Retire it in favor of the Combat tab? Recommended, after checking its 30 ship actions.
3. **Droid sizes.** None of the 194 published droids has one. May they be added from the printed stat blocks?
4. **Natural and integrated weapons.** Schedule the planned identity work (WP7) now?
5. **Defaults.** Should a vehicle have a Store button at all? Should the recovery house rule, off by default, stay off?
6. **Atlas.** Was it hidden on purpose?
7. **Destiny effects, Force techniques and secrets.** Automate them, or certify them as resolved at the table?
8. **Force Point spending without a certified rule.** The lock is deliberate (FC-059). Should a screen let the GM approve it?
9. **Weapon templates.** They are sold, but have no effect (FC-060). Automate them, or label them as resolved at the table?
10. **Typed commands and canvas tools** that were never switched on (FC-067, FC-068). Were they meant to stay?

None of these asks for a new rules interpretation, so nothing was added to the rules register.

## Corrections to phase 1

- Phase 1 listed store checkout, the four minigames and Combat tab actions under "leave alone". Each has a defect: FC-041 and FC-042, FC-026, and FC-033.
- Many functions phase 1 found no gap in have a defect now; [lifecycle-certification-summary.md](lifecycle-certification-summary.md) lists them. Their phase 1 states are kept in the registry; the new result is in each record's `certification`.
- `WelcomeDialog` does open, so it does not belong in FC-019.

## Leave alone

Character creation, level-up, experience, hit points and condition, Second Wind, Force Points, buying gear from Home, messaging and bulletins completed in the emulator. Test them live; do not rework them.

## Old code

- **Safe to delete now:** nothing.
- **After rerouting:** the separate Store window (FC-042); the Combat Action Browser and its Aid Another patch (FC-005); the old vehicle customization path for published ships (FC-031).
- **Keep:** the Destiny dialog, droid status card, Atlas and vehicle importer. Each holds value to recover.
- **Uncertain:** the remaining FC-019 apps and the templates nothing draws. Settle them through `docs/audits/h1-module-disposition-review.md`.

## Limits

Part XII of the [full report](consolidated-report.md) lists them. In short: nothing was seen in Foundry, and most runs used a sample of characters and published items.

## Keeping it current

`node tools/functional-coverage/build.mjs` rebuilds everything here except this file; add `--check` to verify only. The data is in `tools/functional-coverage/`: `catalog.mjs` (functions), `findings.mjs` and `findings-phase3.mjs`, `certification.mjs` (evidence per function), `journeys.mjs` (activities and routes) `entry-points.mjs` (launchers), `finding-notes.mjs` (application, expected behavior and work group per finding), `live-tests.mjs` (the Foundry campaign) and `master-report.template.md` (the text of the full report). The existing `tests/functional-coverage-registry.test.mjs` also fails when a function has no evidence record or belongs to no activity.

When a finding is repaired, add `resolved` to its record with the pull request and the live result. The catalog then shows it, and the original evidence stays.

The nine application sweeps and their summary are in `application-sweep-summary.md` and `application-sweeps/`.
