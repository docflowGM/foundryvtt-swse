# SWSE Playtest Bot — OFFLINE run offline-20261216-50-2026-12-16T20-20-34-048Z

> Layer **OFFLINE**. Offline results certify OFFLINE_TESTED only. They are not Foundry evidence: nothing was materialized, persisted, reloaded or rendered.

| Field | Value |
|---|---|
| gitSha | `b896bc52a3e70626f956d90d1b11b0b2b96319de` |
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
| levelup-base | 200 | 0 | NOT_IMPLEMENTED 196, BLOCKED 4 | NOT_IMPLEMENTED 196, BLOCKED_UPSTREAM 4 |
| levelup-deep | 75 | 0 | NOT_IMPLEMENTED 75 | NOT_IMPLEMENTED 75 |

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
- replay: `node tools/playtest-bot/offline/run-offline.mjs --replay ../../../tmp/claude-0/s/099341014272/scratchpad/run50/run.json --scenario A-048`
- trace: `traces/A-048.json`

## Level-up suites

Mode B (level-up) runs only through the real `LevelupShell` in a Foundry world (Phase B). In this OFFLINE run all 200 base and 75 deep slots are listed in run.json as NOT_IMPLEMENTED, or BLOCKED_UPSTREAM where their chargen actor did not pass.

