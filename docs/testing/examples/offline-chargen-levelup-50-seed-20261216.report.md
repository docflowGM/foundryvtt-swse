# SWSE Playtest Bot — OFFLINE run offline-20261216-50-2026-12-16T23-44-18-264Z

> Layer **OFFLINE**. Offline results certify OFFLINE_TESTED only. They are not Foundry evidence: nothing was materialized, persisted, reloaded or rendered.

| Field | Value |
|---|---|
| gitSha | `7f3b72b1f7a72a7823c8a99daa9b0dadede784b4` |
| swseVersion | `4.3.0` |
| foundry | `none (offline, Node shims)` |
| node | `v22.23.5` |
| prng | `sfc32+xmur3@1` |
| hash | `cyrb53@1` |
| houseRuleProfile | `{"profileId":"offline-code-defaults","source":"scripts/utils/settings-defaults.js (no world)","fingerprint":"cyrb53@1:1844f7086bc660"}` |
| attributeMethods | `point-buy (O-3); species-fixed when the species requires it` |
| featChoiceRegistry | `preloaded` |
| runSeed | `20261216` |
| catalog fingerprint | `cyrb53@1:19ff18bd6a232c` |

## Acceptance gates (fixed denominators)

| Suite | Denominator | PASS | Statuses | Reasons |
|---|---:|---:|---|---|
| chargen | 50 | 49 | PASS 49, FAIL 1 | FAIL_ELIGIBILITY 1 |
| levelup-base | 200 | 196 | PASS 196, BLOCKED 4 | BLOCKED_UPSTREAM 4 |
| levelup-deep | 75 | 75 | PASS 75 | — |

Each suite is a separate gate. A chargen PASS never implies a level-up PASS.

## Coverage targets

- `prestige-eligibility-positive` — **UNREACHED** — At least one actor becomes eligible for a prestige class through legal advancement
- `prestige-progression-positive` — **UNREACHED** — At least one actor takes and finalizes a prestige class level
- `near-human-builder` — **EXCLUDED_UNTESTED** — Near-Human builder workflow (excluded by O-5)
- `custom-entry` — **EXCLUDED_UNTESTED** — Custom-entry options (excluded by O-5)
- `rolled-attributes` — **EXCLUDED_UNTESTED** — Rolled attribute methods (excluded by O-3; production uses Math.random)

## Chargen scenarios

| Scenario | Class | Species | Status | Reason | Oracle (indep ✓ / cross ✓ / not verified / fail / disagree) | Cert |
|---|---|---|---|---|---|---|
| A-001 | Jedi | Kerkoiden | PASS |  | 0 / 6 / 10 / 0 / 2 | OFFLINE_TESTED |
| A-002 | Noble | Bith | PASS |  | 0 / 6 / 10 / 0 / 1 | OFFLINE_TESTED |
| A-003 | Scoundrel | Trianii | PASS |  | 0 / 6 / 10 / 0 / 1 | OFFLINE_TESTED |
| A-004 | Scout | Neimoidian | PASS |  | 0 / 6 / 10 / 0 / 3 | OFFLINE_TESTED |
| A-005 | Soldier | Kubaz | PASS |  | 0 / 6 / 10 / 0 / 0 | OFFLINE_TESTED |
| A-006 | Jedi | Aleena | PASS |  | 0 / 6 / 10 / 0 / 2 | OFFLINE_TESTED |
| A-007 | Noble | Ithorian | PASS |  | 0 / 6 / 10 / 0 / 1 | OFFLINE_TESTED |
| A-008 | Scoundrel | Yuzzem | PASS |  | 0 / 6 / 10 / 0 / 1 | OFFLINE_TESTED |
| A-009 | Scout | Altiri | PASS |  | 0 / 6 / 10 / 0 / 3 | OFFLINE_TESTED |
| A-010 | Soldier | Pau'an | PASS |  | 0 / 6 / 10 / 0 / 0 | OFFLINE_TESTED |
| A-011 | Jedi | Polis Massan | PASS |  | 0 / 6 / 10 / 0 / 2 | OFFLINE_TESTED |
| A-012 | Noble | Iktotchi | PASS |  | 0 / 6 / 10 / 0 / 1 | OFFLINE_TESTED |
| A-013 | Scoundrel | Lugubraa | PASS |  | 0 / 6 / 10 / 0 / 3 | OFFLINE_TESTED |
| A-014 | Scout | Polis Massan | PASS |  | 0 / 6 / 10 / 0 / 3 | OFFLINE_TESTED |
| A-015 | Soldier | Noghri | PASS |  | 0 / 6 / 10 / 0 / 1 | OFFLINE_TESTED |
| A-016 | Jedi | Muun | PASS |  | 0 / 6 / 10 / 0 / 2 | OFFLINE_TESTED |
| A-017 | Noble | Besalisk | PASS |  | 0 / 6 / 10 / 0 / 1 | OFFLINE_TESTED |
| A-018 | Scoundrel | Chistori | PASS |  | 0 / 6 / 10 / 0 / 1 | OFFLINE_TESTED |
| A-019 | Scout | Nosaurian | PASS |  | 0 / 6 / 10 / 0 / 3 | OFFLINE_TESTED |
| A-020 | Soldier | Anarrian | PASS |  | 0 / 6 / 10 / 0 / 1 | OFFLINE_TESTED |
| A-021 | Jedi | Miraluka | PASS |  | 0 / 6 / 10 / 0 / 1 | OFFLINE_TESTED |
| A-022 | Noble | Houk | PASS |  | 0 / 6 / 10 / 0 / 1 | OFFLINE_TESTED |
| A-023 | Scoundrel | Anx | PASS |  | 0 / 6 / 10 / 0 / 1 | OFFLINE_TESTED |
| A-024 | Scout | Vurk | PASS |  | 0 / 6 / 10 / 0 / 3 | OFFLINE_TESTED |
| A-025 | Soldier | Duros | PASS |  | 0 / 6 / 10 / 0 / 0 | OFFLINE_TESTED |
| A-026 | Jedi | Caamasi | PASS |  | 0 / 6 / 10 / 0 / 2 | OFFLINE_TESTED |
| A-027 | Noble | Zygerrian | PASS |  | 0 / 6 / 10 / 0 / 2 | OFFLINE_TESTED |
| A-028 | Scoundrel | Nagai | PASS |  | 0 / 6 / 10 / 0 / 2 | OFFLINE_TESTED |
| A-029 | Scout | Geonosian | PASS |  | 0 / 6 / 10 / 0 / 3 | OFFLINE_TESTED |
| A-030 | Soldier | Kessurian | PASS |  | 0 / 6 / 10 / 0 / 0 | OFFLINE_TESTED |
| A-031 | Jedi | Skakoan | PASS |  | 0 / 6 / 10 / 0 / 3 | OFFLINE_TESTED |
| A-032 | Noble | Replica Droid | PASS |  | 0 / 6 / 10 / 0 / 1 | OFFLINE_TESTED |
| A-033 | Scoundrel | Falleen | PASS |  | 0 / 6 / 10 / 0 / 2 | OFFLINE_TESTED |
| A-034 | Scout | Yevetha | PASS |  | 0 / 6 / 10 / 0 / 3 | OFFLINE_TESTED |
| A-035 | Soldier | Anzati | PASS |  | 0 / 6 / 10 / 0 / 0 | OFFLINE_TESTED |
| A-036 | Jedi | Wroonian | PASS |  | 0 / 6 / 10 / 0 / 2 | OFFLINE_TESTED |
| A-037 | Noble | Anomid | PASS |  | 0 / 6 / 10 / 0 / 1 | OFFLINE_TESTED |
| A-038 | Scoundrel | Rodian | PASS |  | 0 / 6 / 10 / 0 / 2 | OFFLINE_TESTED |
| A-039 | Scout | Mantellian Savrip | PASS |  | 0 / 6 / 10 / 0 / 3 | OFFLINE_TESTED |
| A-040 | Soldier | Yarkora | PASS |  | 0 / 6 / 10 / 0 / 0 | OFFLINE_TESTED |
| A-041 | Jedi | Gundark | PASS |  | 0 / 6 / 10 / 0 / 2 | OFFLINE_TESTED |
| A-042 | Noble | Gen'Dai | PASS |  | 0 / 6 / 10 / 0 / 1 | OFFLINE_TESTED |
| A-043 | Scoundrel | Whiphid | PASS |  | 0 / 6 / 10 / 0 / 2 | OFFLINE_TESTED |
| A-044 | Scout | Draethos | PASS |  | 0 / 6 / 10 / 0 / 3 | OFFLINE_TESTED |
| A-045 | Soldier | Shard | PASS |  | 0 / 6 / 10 / 0 / 0 | OFFLINE_TESTED |
| A-046 | Jedi | Gungan | PASS |  | 0 / 6 / 10 / 0 / 2 | OFFLINE_TESTED |
| A-047 | Noble | Yuuzhan Vong | PASS |  | 0 / 6 / 10 / 0 / 1 | OFFLINE_TESTED |
| A-048 | Scoundrel | Killik | FAIL | FAIL_ELIGIBILITY: general-feat: production offered "Adaptable Talent" as available, but committing it changed nothing | — | — |
| A-049 | Scout | Yuuzhan Vong | PASS |  | 0 / 6 / 10 / 0 / 3 | OFFLINE_TESTED |
| A-050 | Soldier | Gran | PASS |  | 0 / 6 / 10 / 0 / 0 | OFFLINE_TESTED |

## Unverified-oracle disagreements (need owner review)

The expected value comes from a source entry the owner has not yet verified against the printed book. These are not passes and not confirmed defects.

- A-001 `credits.formula`: expected `"1d4×100"`, actual `"3d4×100"`
- A-001 `credits.roll-in-range`: expected `"1..4"`, actual `9`
- A-002 `feats.starting-class-feats`: expected `["Linguist","Weapon Proficiency (Pistols)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Pistols)","Weapon Proficiency (Simple Weapons)"]` — missing: Linguist
- A-003 `credits.formula`: expected `"2d4×250"`, actual `"3d4×250"`
- A-004 `feats.starting-class-feats`: expected `["Shake It Off","Weapon Proficiency (Pistols)","Weapon Proficiency (Rifles)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Pistols)","Weapon Proficiency (Rifles)","Weapon Proficiency (Simple Weapons)"]` — missing: Shake It Off
- A-004 `credits.formula`: expected `"1d4×250"`, actual `"3d4×250"`
- A-004 `credits.roll-in-range`: expected `"1..4"`, actual `6`
- A-006 `credits.formula`: expected `"1d4×100"`, actual `"3d4×100"`
- A-006 `credits.roll-in-range`: expected `"1..4"`, actual `6`
- A-007 `feats.starting-class-feats`: expected `["Linguist","Weapon Proficiency (Pistols)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Pistols)","Weapon Proficiency (Simple Weapons)"]` — missing: Linguist
- A-008 `credits.formula`: expected `"2d4×250"`, actual `"3d4×250"`
- A-009 `feats.starting-class-feats`: expected `["Shake It Off","Weapon Proficiency (Pistols)","Weapon Proficiency (Rifles)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Pistols)","Weapon Proficiency (Rifles)","Weapon Proficiency (Simple Weapons)"]` — missing: Shake It Off
- A-009 `credits.formula`: expected `"1d4×250"`, actual `"3d4×250"`
- A-009 `credits.roll-in-range`: expected `"1..4"`, actual `6`
- A-011 `credits.formula`: expected `"1d4×100"`, actual `"3d4×100"`
- A-011 `credits.roll-in-range`: expected `"1..4"`, actual `9`
- A-012 `feats.starting-class-feats`: expected `["Linguist","Weapon Proficiency (Pistols)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Pistols)","Weapon Proficiency (Simple Weapons)"]` — missing: Linguist
- A-013 `feats.chosen-count`: expected `1`, actual `2` — chosen feats: Improved Damage Threshold, Long Haft Strike; species Lugubraa not in source table
- A-013 `credits.formula`: expected `"2d4×250"`, actual `"3d4×250"`
- A-013 `credits.roll-in-range`: expected `"2..8"`, actual `11`
- A-014 `feats.starting-class-feats`: expected `["Shake It Off","Weapon Proficiency (Pistols)","Weapon Proficiency (Rifles)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Pistols)","Weapon Proficiency (Rifles)","Weapon Proficiency (Simple Weapons)"]` — missing: Shake It Off
- A-014 `credits.formula`: expected `"1d4×250"`, actual `"3d4×250"`
- A-014 `credits.roll-in-range`: expected `"1..4"`, actual `7`
- A-015 `feats.starting-class-feats`: expected `["Armor Proficiency (Light)","Armor Proficiency (Medium)","Weapon Proficiency (Pistols)","Weapon Proficiency (Rifles)","Weapon Proficiency (Simple Weapons)"]`, actual `["Armor Proficiency (Light)","Armor Proficiency (Medium)","Weapon Proficiency (Simple Weapons)"]` — missing: Weapon Proficiency (Pistols), Weapon Proficiency (Rifles)
- A-016 `credits.formula`: expected `"1d4×100"`, actual `"3d4×100"`
- A-016 `credits.roll-in-range`: expected `"1..4"`, actual `5`
- A-017 `feats.starting-class-feats`: expected `["Linguist","Weapon Proficiency (Pistols)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Pistols)","Weapon Proficiency (Simple Weapons)"]` — missing: Linguist
- A-018 `credits.formula`: expected `"2d4×250"`, actual `"3d4×250"`
- A-019 `feats.starting-class-feats`: expected `["Shake It Off","Weapon Proficiency (Pistols)","Weapon Proficiency (Rifles)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Pistols)","Weapon Proficiency (Rifles)","Weapon Proficiency (Simple Weapons)"]` — missing: Shake It Off
- A-019 `credits.formula`: expected `"1d4×250"`, actual `"3d4×250"`
- A-019 `credits.roll-in-range`: expected `"1..4"`, actual `7`
- A-020 `feats.chosen-count`: expected `1`, actual `2` — chosen feats: Bantha Herder, Skill Challenge: Catastrophic Avoidance; species Anarrian not in source table
- A-021 `credits.formula`: expected `"1d4×100"`, actual `"3d4×100"`
- A-022 `feats.starting-class-feats`: expected `["Linguist","Weapon Proficiency (Pistols)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Pistols)","Weapon Proficiency (Simple Weapons)"]` — missing: Linguist
- A-023 `credits.formula`: expected `"2d4×250"`, actual `"3d4×250"`
- A-024 `feats.starting-class-feats`: expected `["Shake It Off","Weapon Proficiency (Pistols)","Weapon Proficiency (Rifles)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Pistols)","Weapon Proficiency (Rifles)","Weapon Proficiency (Simple Weapons)"]` — missing: Shake It Off
- A-024 `credits.formula`: expected `"1d4×250"`, actual `"3d4×250"`
- A-024 `credits.roll-in-range`: expected `"1..4"`, actual `8`
- A-026 `credits.formula`: expected `"1d4×100"`, actual `"3d4×100"`
- A-026 `credits.roll-in-range`: expected `"1..4"`, actual `9`
- A-027 `feats.starting-class-feats`: expected `["Linguist","Weapon Proficiency (Pistols)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Pistols)","Weapon Proficiency (Simple Weapons)"]` — missing: Linguist
- A-027 `feats.chosen-count`: expected `1`, actual `2` — chosen feats: Martial Arts I, Powerful Charge; species Zygerrian not in source table
- A-028 `credits.formula`: expected `"2d4×250"`, actual `"3d4×250"`
- A-028 `credits.roll-in-range`: expected `"2..8"`, actual `9`
- A-029 `feats.starting-class-feats`: expected `["Shake It Off","Weapon Proficiency (Pistols)","Weapon Proficiency (Rifles)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Pistols)","Weapon Proficiency (Rifles)","Weapon Proficiency (Simple Weapons)"]` — missing: Shake It Off
- A-029 `credits.formula`: expected `"1d4×250"`, actual `"3d4×250"`
- A-029 `credits.roll-in-range`: expected `"1..4"`, actual `6`
- A-031 `feats.chosen-count`: expected `1`, actual `2` — chosen feats: Armor Proficiency (Light), Disabler; species Skakoan not in source table
- A-031 `credits.formula`: expected `"1d4×100"`, actual `"3d4×100"`
- A-031 `credits.roll-in-range`: expected `"1..4"`, actual `8`
- A-032 `feats.starting-class-feats`: expected `["Linguist","Weapon Proficiency (Pistols)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Pistols)","Weapon Proficiency (Simple Weapons)"]` — missing: Linguist
- A-033 `credits.formula`: expected `"2d4×250"`, actual `"3d4×250"`
- A-033 `credits.roll-in-range`: expected `"2..8"`, actual `9`
- A-034 `feats.starting-class-feats`: expected `["Shake It Off","Weapon Proficiency (Pistols)","Weapon Proficiency (Rifles)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Pistols)","Weapon Proficiency (Rifles)","Weapon Proficiency (Simple Weapons)"]` — missing: Shake It Off
- A-034 `credits.formula`: expected `"1d4×250"`, actual `"3d4×250"`
- A-034 `credits.roll-in-range`: expected `"1..4"`, actual `8`
- A-036 `credits.formula`: expected `"1d4×100"`, actual `"3d4×100"`
- A-036 `credits.roll-in-range`: expected `"1..4"`, actual `7`
- A-037 `feats.starting-class-feats`: expected `["Linguist","Weapon Proficiency (Pistols)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Pistols)","Weapon Proficiency (Simple Weapons)"]` — missing: Linguist
- A-038 `credits.formula`: expected `"2d4×250"`, actual `"3d4×250"`
- A-038 `credits.roll-in-range`: expected `"2..8"`, actual `9`
- A-039 `feats.starting-class-feats`: expected `["Shake It Off","Weapon Proficiency (Pistols)","Weapon Proficiency (Rifles)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Simple Weapons)"]` — missing: Shake It Off, Weapon Proficiency (Pistols), Weapon Proficiency (Rifles)
- A-039 `credits.formula`: expected `"1d4×250"`, actual `"3d4×250"`
- A-039 `credits.roll-in-range`: expected `"1..4"`, actual `6`
- A-041 `credits.formula`: expected `"1d4×100"`, actual `"3d4×100"`
- A-041 `credits.roll-in-range`: expected `"1..4"`, actual `7`
- A-042 `feats.starting-class-feats`: expected `["Linguist","Weapon Proficiency (Pistols)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Pistols)","Weapon Proficiency (Simple Weapons)"]` — missing: Linguist
- A-043 `credits.formula`: expected `"2d4×250"`, actual `"3d4×250"`
- A-043 `credits.roll-in-range`: expected `"2..8"`, actual `9`
- A-044 `feats.starting-class-feats`: expected `["Shake It Off","Weapon Proficiency (Pistols)","Weapon Proficiency (Rifles)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Pistols)","Weapon Proficiency (Rifles)","Weapon Proficiency (Simple Weapons)"]` — missing: Shake It Off
- A-044 `credits.formula`: expected `"1d4×250"`, actual `"3d4×250"`
- A-044 `credits.roll-in-range`: expected `"1..4"`, actual `7`
- A-046 `credits.formula`: expected `"1d4×100"`, actual `"3d4×100"`
- A-046 `credits.roll-in-range`: expected `"1..4"`, actual `5`
- A-047 `feats.starting-class-feats`: expected `["Linguist","Weapon Proficiency (Pistols)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Simple Weapons)"]` — missing: Linguist, Weapon Proficiency (Pistols)
- A-049 `feats.starting-class-feats`: expected `["Shake It Off","Weapon Proficiency (Pistols)","Weapon Proficiency (Rifles)","Weapon Proficiency (Simple Weapons)"]`, actual `["Weapon Proficiency (Simple Weapons)"]` — missing: Shake It Off, Weapon Proficiency (Pistols), Weapon Proficiency (Rifles)
- A-049 `credits.formula`: expected `"1d4×250"`, actual `"3d4×250"`
- A-049 `credits.roll-in-range`: expected `"1..4"`, actual `9`

## Failures

### A-048 — FAIL_ELIGIBILITY
- detail: general-feat: production offered "Adaptable Talent" as available, but committing it changed nothing
- seed: `c982736eba99ab97`; failed step: `general-feat`
- replay: `node tools/playtest-bot/offline/run-offline.mjs --replay <run-dir>/run.json --scenario A-048`
- trace: `traces/A-048.json`

## Level-up suites

> Offline level-up runs real LevelupShell steps on production mannequin projections of the previous level. It is OFFLINE_TESTED evidence only and never counts toward the Mode B gate, which needs the real LevelupShell, finalization and persistence in Foundry.

### levelup-base (196/200 PASS)

| Scenario | Transition | Classes after | Status | Reason | Oracle (cross ✓ / not verified / fail) | Cert |
|---|---|---|---|---|---|---|
| B-001 | A-001 L1->2 same-class | Jedi 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-002 | A-001 L2->3 same-class | Jedi 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-003 | A-001 L3->4 same-class | Jedi 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-004 | A-001 L4->5 same-class | Jedi 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-005 | A-002 L1->2 same-class | Noble 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-006 | A-002 L2->3 same-class | Noble 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-007 | A-002 L3->4 same-class | Noble 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-008 | A-002 L4->5 same-class | Noble 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-009 | A-003 L1->2 multiclass | Scoundrel 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-010 | A-003 L2->3 multiclass | Scoundrel 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-011 | A-003 L3->4 multiclass (new class) | Scoundrel 3, Soldier 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-012 | A-003 L4->5 multiclass | Scoundrel 3, Soldier 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-013 | A-004 L1->2 same-class | Scout 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-014 | A-004 L2->3 same-class | Scout 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-015 | A-004 L3->4 same-class | Scout 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-016 | A-004 L4->5 same-class | Scout 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-017 | A-005 L1->2 multiclass | Soldier 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-018 | A-005 L2->3 multiclass (new class) | Soldier 2, Scoundrel 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-019 | A-005 L3->4 multiclass | Soldier 2, Scoundrel 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-020 | A-005 L4->5 multiclass | Soldier 2, Scoundrel 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-021 | A-006 L1->2 same-class | Jedi 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-022 | A-006 L2->3 same-class | Jedi 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-023 | A-006 L3->4 same-class | Jedi 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-024 | A-006 L4->5 same-class | Jedi 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-025 | A-007 L1->2 multiclass (new class) | Noble 1, Scout 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-026 | A-007 L2->3 multiclass | Noble 1, Scout 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-027 | A-007 L3->4 multiclass | Noble 2, Scout 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-028 | A-007 L4->5 multiclass | Noble 2, Scout 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-029 | A-008 L1->2 multiclass | Scoundrel 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-030 | A-008 L2->3 multiclass (new class) | Scoundrel 2, Scout 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-031 | A-008 L3->4 multiclass | Scoundrel 3, Scout 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-032 | A-008 L4->5 multiclass | Scoundrel 3, Scout 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-033 | A-009 L1->2 multiclass | Scout 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-034 | A-009 L2->3 multiclass | Scout 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-035 | A-009 L3->4 multiclass | Scout 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-036 | A-009 L4->5 multiclass (new class) | Scout 4, Noble 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-037 | A-010 L1->2 multiclass | Soldier 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-038 | A-010 L2->3 multiclass | Soldier 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-039 | A-010 L3->4 multiclass (new class) | Soldier 3, Scout 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-040 | A-010 L4->5 multiclass | Soldier 4, Scout 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-041 | A-011 L1->2 multiclass (new class) | Jedi 1, Noble 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-042 | A-011 L2->3 multiclass | Jedi 1, Noble 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-043 | A-011 L3->4 multiclass | Jedi 2, Noble 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-044 | A-011 L4->5 multiclass | Jedi 3, Noble 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-045 | A-012 L1->2 same-class | Noble 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-046 | A-012 L2->3 same-class | Noble 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-047 | A-012 L3->4 same-class | Noble 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-048 | A-012 L4->5 same-class | Noble 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-049 | A-013 L1->2 same-class | Scoundrel 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-050 | A-013 L2->3 same-class | Scoundrel 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-051 | A-013 L3->4 same-class | Scoundrel 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-052 | A-013 L4->5 same-class | Scoundrel 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-053 | A-014 L1->2 multiclass (new class) | Scout 1, Jedi 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-054 | A-014 L2->3 multiclass | Scout 1, Jedi 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-055 | A-014 L3->4 multiclass | Scout 1, Jedi 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-056 | A-014 L4->5 multiclass | Scout 1, Jedi 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-057 | A-015 L1->2 same-class | Soldier 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-058 | A-015 L2->3 same-class | Soldier 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-059 | A-015 L3->4 same-class | Soldier 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-060 | A-015 L4->5 same-class | Soldier 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-061 | A-016 L1->2 multiclass | Jedi 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-062 | A-016 L2->3 multiclass | Jedi 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-063 | A-016 L3->4 multiclass (new class) | Jedi 3, Scoundrel 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-064 | A-016 L4->5 multiclass | Jedi 3, Scoundrel 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-065 | A-017 L1->2 same-class | Noble 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-066 | A-017 L2->3 same-class | Noble 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-067 | A-017 L3->4 same-class | Noble 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-068 | A-017 L4->5 same-class | Noble 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-069 | A-018 L1->2 same-class | Scoundrel 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-070 | A-018 L2->3 same-class | Scoundrel 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-071 | A-018 L3->4 same-class | Scoundrel 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-072 | A-018 L4->5 same-class | Scoundrel 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-073 | A-019 L1->2 same-class | Scout 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-074 | A-019 L2->3 same-class | Scout 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-075 | A-019 L3->4 same-class | Scout 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-076 | A-019 L4->5 same-class | Scout 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-077 | A-020 L1->2 same-class | Soldier 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-078 | A-020 L2->3 same-class | Soldier 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-079 | A-020 L3->4 same-class | Soldier 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-080 | A-020 L4->5 same-class | Soldier 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-081 | A-021 L1->2 same-class | Jedi 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-082 | A-021 L2->3 same-class | Jedi 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-083 | A-021 L3->4 same-class | Jedi 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-084 | A-021 L4->5 same-class | Jedi 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-085 | A-022 L1->2 same-class | Noble 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-086 | A-022 L2->3 same-class | Noble 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-087 | A-022 L3->4 same-class | Noble 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-088 | A-022 L4->5 same-class | Noble 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-089 | A-023 L1->2 same-class | Scoundrel 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-090 | A-023 L2->3 same-class | Scoundrel 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-091 | A-023 L3->4 same-class | Scoundrel 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-092 | A-023 L4->5 same-class | Scoundrel 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-093 | A-024 L1->2 same-class | Scout 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-094 | A-024 L2->3 same-class | Scout 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-095 | A-024 L3->4 same-class | Scout 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-096 | A-024 L4->5 same-class | Scout 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-097 | A-025 L1->2 same-class | Soldier 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-098 | A-025 L2->3 same-class | Soldier 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-099 | A-025 L3->4 same-class | Soldier 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-100 | A-025 L4->5 same-class | Soldier 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-101 | A-026 L1->2 multiclass | Jedi 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-102 | A-026 L2->3 multiclass | Jedi 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-103 | A-026 L3->4 multiclass (new class) | Jedi 3, Scoundrel 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-104 | A-026 L4->5 multiclass | Jedi 4, Scoundrel 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-105 | A-027 L1->2 multiclass (new class) | Noble 1, Soldier 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-106 | A-027 L2->3 multiclass | Noble 1, Soldier 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-107 | A-027 L3->4 multiclass | Noble 2, Soldier 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-108 | A-027 L4->5 multiclass | Noble 3, Soldier 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-109 | A-028 L1->2 same-class | Scoundrel 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-110 | A-028 L2->3 same-class | Scoundrel 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-111 | A-028 L3->4 same-class | Scoundrel 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-112 | A-028 L4->5 same-class | Scoundrel 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-113 | A-029 L1->2 same-class | Scout 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-114 | A-029 L2->3 same-class | Scout 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-115 | A-029 L3->4 same-class | Scout 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-116 | A-029 L4->5 same-class | Scout 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-117 | A-030 L1->2 same-class | Soldier 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-118 | A-030 L2->3 same-class | Soldier 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-119 | A-030 L3->4 same-class | Soldier 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-120 | A-030 L4->5 same-class | Soldier 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-121 | A-031 L1->2 same-class | Jedi 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-122 | A-031 L2->3 same-class | Jedi 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-123 | A-031 L3->4 same-class | Jedi 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-124 | A-031 L4->5 same-class | Jedi 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-125 | A-032 L1->2 multiclass | Noble 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-126 | A-032 L2->3 multiclass | Noble 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-127 | A-032 L3->4 multiclass | Noble 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-128 | A-032 L4->5 multiclass (new class) | Noble 4, Soldier 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-129 | A-033 L1->2 same-class | Scoundrel 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-130 | A-033 L2->3 same-class | Scoundrel 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-131 | A-033 L3->4 same-class | Scoundrel 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-132 | A-033 L4->5 same-class | Scoundrel 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-133 | A-034 L1->2 same-class | Scout 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-134 | A-034 L2->3 same-class | Scout 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-135 | A-034 L3->4 same-class | Scout 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-136 | A-034 L4->5 same-class | Scout 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-137 | A-035 L1->2 same-class | Soldier 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-138 | A-035 L2->3 same-class | Soldier 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-139 | A-035 L3->4 same-class | Soldier 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-140 | A-035 L4->5 same-class | Soldier 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-141 | A-036 L1->2 same-class | Jedi 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-142 | A-036 L2->3 same-class | Jedi 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-143 | A-036 L3->4 same-class | Jedi 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-144 | A-036 L4->5 same-class | Jedi 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-145 | A-037 L1->2 multiclass | Noble 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-146 | A-037 L2->3 multiclass | Noble 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-147 | A-037 L3->4 multiclass (new class) | Noble 3, Jedi 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-148 | A-037 L4->5 multiclass | Noble 4, Jedi 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-149 | A-038 L1->2 multiclass | Scoundrel 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-150 | A-038 L2->3 multiclass | Scoundrel 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-151 | A-038 L3->4 multiclass | Scoundrel 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-152 | A-038 L4->5 multiclass (new class) | Scoundrel 4, Jedi 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-153 | A-039 L1->2 multiclass | Scout 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-154 | A-039 L2->3 multiclass | Scout 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-155 | A-039 L3->4 multiclass | Scout 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-156 | A-039 L4->5 multiclass (new class) | Scout 4, Jedi 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-157 | A-040 L1->2 multiclass (new class) | Soldier 1, Noble 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-158 | A-040 L2->3 multiclass | Soldier 2, Noble 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-159 | A-040 L3->4 multiclass | Soldier 3, Noble 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-160 | A-040 L4->5 multiclass | Soldier 4, Noble 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-161 | A-041 L1->2 same-class | Jedi 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-162 | A-041 L2->3 same-class | Jedi 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-163 | A-041 L3->4 same-class | Jedi 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-164 | A-041 L4->5 same-class | Jedi 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-165 | A-042 L1->2 same-class | Noble 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-166 | A-042 L2->3 same-class | Noble 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-167 | A-042 L3->4 same-class | Noble 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-168 | A-042 L4->5 same-class | Noble 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-169 | A-043 L1->2 multiclass | Scoundrel 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-170 | A-043 L2->3 multiclass | Scoundrel 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-171 | A-043 L3->4 multiclass | Scoundrel 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-172 | A-043 L4->5 multiclass (new class) | Scoundrel 4, Noble 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-173 | A-044 L1->2 multiclass | Scout 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-174 | A-044 L2->3 multiclass (new class) | Scout 2, Scoundrel 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-175 | A-044 L3->4 multiclass | Scout 3, Scoundrel 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-176 | A-044 L4->5 multiclass | Scout 4, Scoundrel 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-177 | A-045 L1->2 multiclass (new class) | Soldier 1, Scoundrel 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-178 | A-045 L2->3 multiclass | Soldier 2, Scoundrel 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-179 | A-045 L3->4 multiclass | Soldier 3, Scoundrel 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-180 | A-045 L4->5 multiclass | Soldier 3, Scoundrel 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-181 | A-046 L1->2 multiclass | Jedi 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-182 | A-046 L2->3 multiclass | Jedi 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-183 | A-046 L3->4 multiclass | Jedi 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-184 | A-046 L4->5 multiclass (new class) | Jedi 4, Soldier 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-185 | A-047 L1->2 same-class | Noble 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-186 | A-047 L2->3 same-class | Noble 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-187 | A-047 L3->4 same-class | Noble 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-188 | A-047 L4->5 same-class | Noble 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-189 | A-048 L1->2 same-class | — | BLOCKED | BLOCKED_UPSTREAM: chargen actor A-048 did not pass | — | — |
| B-190 | A-048 L2->3 same-class | — | BLOCKED | BLOCKED_UPSTREAM: chargen actor A-048 did not pass | — | — |
| B-191 | A-048 L3->4 same-class | — | BLOCKED | BLOCKED_UPSTREAM: chargen actor A-048 did not pass | — | — |
| B-192 | A-048 L4->5 same-class | — | BLOCKED | BLOCKED_UPSTREAM: chargen actor A-048 did not pass | — | — |
| B-193 | A-049 L1->2 same-class | Scout 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-194 | A-049 L2->3 same-class | Scout 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-195 | A-049 L3->4 same-class | Scout 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-196 | A-049 L4->5 same-class | Scout 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-197 | A-050 L1->2 same-class | Soldier 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-198 | A-050 L2->3 same-class | Soldier 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-199 | A-050 L3->4 same-class | Soldier 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| B-200 | A-050 L4->5 same-class | Soldier 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |

### levelup-deep (75/75 PASS)

| Scenario | Transition | Classes after | Status | Reason | Oracle (cross ✓ / not verified / fail) | Cert |
|---|---|---|---|---|---|---|
| D-001 | A-009 L5->6 multiclass | Scout 5, Noble 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-002 | A-009 L6->7 multiclass | Scout 6, Noble 1 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-003 | A-009 L7->8 multiclass | Scout 6, Noble 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-004 | A-009 L8->9 multiclass | Scout 6, Noble 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-005 | A-009 L9->10 multiclass | Scout 6, Noble 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-006 | A-009 L10->11 multiclass | Scout 7, Noble 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-007 | A-009 L11->12 multiclass | Scout 8, Noble 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-008 | A-009 L12->13 multiclass | Scout 9, Noble 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-009 | A-009 L13->14 multiclass | Scout 10, Noble 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-010 | A-009 L14->15 multiclass | Scout 10, Noble 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-011 | A-010 L5->6 multiclass | Soldier 4, Scout 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-012 | A-010 L6->7 multiclass | Soldier 5, Scout 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-013 | A-010 L7->8 multiclass | Soldier 6, Scout 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-014 | A-010 L8->9 multiclass | Soldier 6, Scout 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-015 | A-010 L9->10 multiclass | Soldier 7, Scout 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-016 | A-017 L5->6 same-class | Noble 6 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-017 | A-017 L6->7 same-class | Noble 7 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-018 | A-017 L7->8 same-class | Noble 8 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-019 | A-017 L8->9 same-class | Noble 9 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-020 | A-017 L9->10 same-class | Noble 10 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-021 | A-017 L10->11 same-class | Noble 11 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-022 | A-017 L11->12 same-class | Noble 12 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-023 | A-017 L12->13 same-class | Noble 13 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-024 | A-017 L13->14 same-class | Noble 14 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-025 | A-017 L14->15 same-class | Noble 15 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-026 | A-028 L5->6 same-class | Scoundrel 6 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-027 | A-028 L6->7 same-class | Scoundrel 7 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-028 | A-028 L7->8 same-class | Scoundrel 8 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-029 | A-028 L8->9 same-class | Scoundrel 9 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-030 | A-028 L9->10 same-class | Scoundrel 10 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-031 | A-028 L10->11 same-class | Scoundrel 11 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-032 | A-028 L11->12 same-class | Scoundrel 12 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-033 | A-028 L12->13 same-class | Scoundrel 13 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-034 | A-028 L13->14 same-class | Scoundrel 14 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-035 | A-028 L14->15 same-class | Scoundrel 15 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-036 | A-036 L5->6 same-class | Jedi 6 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-037 | A-036 L6->7 same-class | Jedi 7 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-038 | A-036 L7->8 same-class | Jedi 8 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-039 | A-036 L8->9 same-class | Jedi 9 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-040 | A-036 L9->10 same-class | Jedi 10 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-041 | A-041 L5->6 same-class | Jedi 6 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-042 | A-041 L6->7 same-class | Jedi 7 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-043 | A-041 L7->8 same-class | Jedi 8 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-044 | A-041 L8->9 same-class | Jedi 9 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-045 | A-041 L9->10 same-class | Jedi 10 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-046 | A-041 L10->11 same-class | Jedi 11 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-047 | A-041 L11->12 same-class | Jedi 12 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-048 | A-041 L12->13 same-class | Jedi 13 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-049 | A-041 L13->14 same-class | Jedi 14 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-050 | A-041 L14->15 same-class | Jedi 15 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-051 | A-043 L5->6 multiclass | Scoundrel 4, Noble 2 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-052 | A-043 L6->7 multiclass | Scoundrel 4, Noble 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-053 | A-043 L7->8 multiclass | Scoundrel 5, Noble 3 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-054 | A-043 L8->9 multiclass | Scoundrel 5, Noble 4 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-055 | A-043 L9->10 multiclass | Scoundrel 5, Noble 5 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-056 | A-047 L5->6 same-class | Noble 6 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-057 | A-047 L6->7 same-class | Noble 7 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-058 | A-047 L7->8 same-class | Noble 8 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-059 | A-047 L8->9 same-class | Noble 9 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-060 | A-047 L9->10 same-class | Noble 10 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-061 | A-049 L5->6 same-class | Scout 6 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-062 | A-049 L6->7 same-class | Scout 7 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-063 | A-049 L7->8 same-class | Scout 8 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-064 | A-049 L8->9 same-class | Scout 9 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-065 | A-049 L9->10 same-class | Scout 10 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-066 | A-050 L5->6 same-class | Soldier 6 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-067 | A-050 L6->7 same-class | Soldier 7 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-068 | A-050 L7->8 same-class | Soldier 8 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-069 | A-050 L8->9 same-class | Soldier 9 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-070 | A-050 L9->10 same-class | Soldier 10 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-071 | A-050 L10->11 same-class | Soldier 11 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-072 | A-050 L11->12 same-class | Soldier 12 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-073 | A-050 L12->13 same-class | Soldier 13 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-074 | A-050 L13->14 same-class | Soldier 14 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |
| D-075 | A-050 L14->15 same-class | Soldier 15 | PASS |  | 6 / 6 / 0 | OFFLINE_TESTED |

