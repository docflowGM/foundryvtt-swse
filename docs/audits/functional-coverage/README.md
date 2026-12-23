# Functional coverage audit

Audited at `ffddb35` on 2026-12-23. No game code was changed.

**Question:** of everything SWSE is meant to let a person do, how much can they do from beginning to end?

**Answer:** none of it is proven yet, because no function has a recorded test in Foundry. On offline evidence:

| | All 136 functions | The 119 players use |
|---|---:|---:|
| No known gap, and tests run the code behind it | 83 (61%) | 75 (63%) |
| No known gap, but no test runs the code behind it | 27 (20%) | 22 (18%) |
| Known gap | 26 (19%) | 22 (18%) |

"Tests run the code" is not proof that the rules result is correct. It means the module that owns the outcome is executed by at least one test.

## The two problems to fix first

**FC-001 (P0): a failed "Apply Damage" click locks that damage for everyone.** The chat card records "already applied" even when nothing was applied. Two ordinary mistakes trigger it: clicking with no token selected, or a player clicking on an enemy they do not own. After that, the GM's click is refused too. This was reproduced by running the real code:

```
click with no token selected       -> warning, nothing applied, receipt written
select a token and click again     -> "Damage from this attack has already been applied"
damage applied                     -> none
```

**FC-002 (P0): players cannot draw a weapon, so they cannot attack with it.** Drawing, stowing and igniting run only on a GM's client. The attack check then refuses a weapon that is not in hand. A player can fight only unarmed or with a weapon the GM drew for them. The player route is written but switched off, waiting for a live identity test that only the owner can run.

## What is broken, by kind

| Kind | Findings |
|---|---|
| Players can reach it, but it fails | FC-001 apply damage, FC-002 draw and attack, FC-005 Token HUD action browser, FC-006 eight Mentor buttons, FC-008 natural and integrated weapons |
| It exists, but nobody can open it | FC-007 stock droid conversion, FC-009 Destiny Points, FC-010 Atlas, FC-016 languages and temporary hit points, FC-018 vehicle import |
| It starts, then a later step is missing | FC-003 effects on other people's actors, FC-012 Sith Poison, FC-020 credit grant receipt, FC-023 Customization Bay drafts and quotes |
| A setting that breaks something or does nothing | FC-004 rollout mode, FC-013 feint skill, FC-014 other house rules, FC-015 four visible settings |
| Not automated, and not yet certified as manual | FC-011 Force techniques and secrets |

Each finding, with its evidence and fix, is in `functional-registry.json`. The full list by domain is in `functional-matrix.md`.

## Shared causes

| Cause | Findings |
|---|---|
| Player clients have no route for changes that need a GM | FC-002, FC-003 |
| The sheet redesign moved panels but left their controls behind | FC-007, FC-009, FC-016 |
| Code listens for events nobody sends | FC-009, FC-012, FC-013, FC-020, FC-022 |
| Finished screens were never given a way in | FC-006, FC-010, FC-018, FC-019, FC-021 |
| Settings outlived the feature they controlled | FC-004, FC-014, FC-015 |
| Tests read the source text instead of running it | FC-001, FC-006, FC-021 |

## Suggested order

| Step | Work | Needs from the owner |
|---|---|---|
| 1 | FC-001: write the receipt only after damage lands, with a test that runs the handler | Approval to start |
| 2 | FC-002 and FC-003: choose how a player's change reaches a protected actor | Decisions 1 and 2 |
| 3 | FC-004, FC-006, FC-007, FC-016: small wiring fixes to finished features | Approval to start |
| 4 | FC-005, FC-010: retire the HUD browser, open the Atlas | Decisions 3 and 4 |
| 5 | FC-008, FC-009, FC-011: weapons, Destiny, techniques | Decisions 5 and 6 |
| 6 | FC-012, FC-013, FC-020, FC-021: missing events and filters | Approval to start |
| 7 | FC-014, FC-015, FC-017, FC-018, FC-019, FC-022, FC-023: settings, commands and older apps | One review pass |

## Decisions for the owner

1. **Drawing weapons.** Run the Gate 1 identity probe and enable the GM route, or let players change posture on actors they own without a GM?
2. **Effects on actors a player does not own.** Build one shared GM relay, or make "the GM applies it" the rule and give every effect a button?
3. **Combat Action Browser.** Retire it in favor of the Combat tab? Recommended, after checking its 30 ship actions against the vehicle sheet.
4. **Atlas.** Was it hidden on purpose? If not, it needs a Home tile.
5. **Natural and integrated weapons.** Schedule the planned identity work (WP7) now?
6. **Destiny effects, Force techniques and secrets.** Automate them, or certify them as resolved at the table?

None of these asks for a new rules interpretation, so nothing was added to the rules register.

## Leave alone

These were traced or have tests that run them, and show no fault: combat actions from the Combat tab, reload, store checkout, trades and credit transfers, skill rolls, Force power use and recovery, Galactic Profiles, vehicle crew stations, GM healing and rest, factions, intel, locations, and the four minigames.

## Old code

- **Safe to delete now:** nothing. Being unreachable does not prove code is useless.
- **After a replacement is wired:** the Combat Action Browser and its Aid Another patch; old sheet panels once their controls are back (FC-016).
- **Keep:** the Destiny dialog, droid status card, Atlas and vehicle importer. Each holds value to recover.
- **Uncertain:** the apps in FC-019 and the 232 templates nothing draws. Settle them through `docs/audits/h1-module-disposition-review.md`.

## Keeping it current

`tests/functional-coverage-registry.test.mjs` runs with the normal suite. It fails when a new control is drawn that no code answers, when a control belongs to no function, or when an entry point disappears. Fixing a known gap does not fail it.

```
node tools/functional-coverage/build.mjs           rebuild the registry and matrix
node tools/functional-coverage/build.mjs --check   check only
```

- **Functions:** edit `tools/functional-coverage/catalog.mjs`.
- **Findings:** edit `tools/functional-coverage/findings.mjs`.
- **Live results:** record them in `docs/testing/live-ui-regression-matrix.md`, which now has rows for the P0 and P1 paths.

## Limits

- The scan reads source text. "Answered" means live code names the control; it does not mean the click works. A handler that only shows a "not available" message counts as answered; a separate search for such messages found FC-023.
- It checks whether a control exists, not whether it is visible, enabled or readable on screen.
- 13 functions had their whole lifecycle traced. The rest were traced from the control to the module that owns the outcome.
- FC-003 depends on Foundry's permission check and is suspected until tested live.
- Some faults will appear only in Foundry. FC-001 was found by running code, not by scanning it, so expect more like it in the 27 functions without such tests.
