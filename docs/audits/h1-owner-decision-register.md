# H1 owner decision register (status ledger)

Owner rulings D-01..D-24 were given on 2026-12-05 against `docs/audits/h1-owner-decision-docket.md` (checkpoint `0a06c2a8a`). The authoritative ruling text is the owner's decision register; this file tracks **status only**, so that a settled policy is never reported as an implemented, tested or certified change. Implementation was authorized on 2026-12-05 in phases (see the queue). Statuses move only with evidence (commit + exact-commit CI).

Status vocabulary: `POLICY SETTLED` (ruled) · `IMPLEMENTED` (code/data change committed) · `OFFLINE_TESTED` (automated regression exists and passes in the local mirror and GitHub CI) · `FOUNDRY_TESTED` (live result recorded) · `CERTIFIED` (source/rules verified where the decision is rules-bearing) · `BLOCKED(<why>)` · `TODO_ONLY`.

| ID | Ruling (short) | Policy | Implemented | Offline tested | Foundry tested | Certified | Gate / blocker | Commit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-01 | Technique/Secret choice in the existing pre-roll Force dialog (`promptForcePowerRollOptions` → `ForceExecutor.executeForcePower`) | SETTLED | no | no | no | no | BLOCKED(printed rules per Technique/Secret; Unified Dialogue coordination; Foundry confirmation of the dialog) | |
| D-02 | Destiny spending desired; dormant until effects verified | SETTLED | no | no | no | no | BLOCKED(printed-rules review, Auto Crit) | |
| D-03 | Keep lock metadata; no new deletion restriction | SETTLED | n/a | n/a | n/a | no | BLOCKED(source proof before any enforcement) | |
| D-04 | Existing executors own use limits; canonical declarations | SETTLED | no | no | no | no | BLOCKED(ownership/double-deduction characterization, rules) | |
| D-05 | Only certified deterministic lifecycle automation | SETTLED | no | no | no | no | BLOCKED(per-effect source + Foundry turn test) | |
| D-06 | Variants through HouseRuleService only | SETTLED | no | no | no | no | BLOCKED(per-variant ruling, with D-07) | |
| D-07 | Correct untrue `wired` statuses; hub stays inactive | SETTLED | no | no | no | n/a | IN PROGRESS (Phase 1) | |
| D-08 | Retire the parallel compiler after proof | SETTLED | no | no | no | n/a | CONDITIONAL(consumer/parity proof) | |
| D-09 | Keep current chargen; certified additions via finalizer + TransactionEngine | SETTLED | no | no | no | no | BLOCKED(sourcebook mapping) | |
| D-10 | Canonical multiclass; no ENHANCED/legacy follower steps | SETTLED | no | no | no | no | BLOCKED(source + V2 entitlement audit) | |
| D-11 | Resolve the 31 by domain, integrity first | SETTLED | no | no | no | n/a | domain audits | |
| D-12 | ModifierEngine only; dormant extensions stay dormant | SETTLED | n/a | n/a | n/a | no | Phase 5C coordination | |
| D-13 | Phased family retirement of 49 candidates | SETTLED | no | no | no | n/a | CONDITIONAL(macro/template check, parity); species trio after D-21; mentor family after D-16; vehicle normalizers held for D-19 | |
| D-14 | No new blocking; read-only guidance | SETTLED | n/a | n/a | n/a | n/a | UI coordination | |
| D-15 | Retain GM tactical producer/monitors dormant for Holopad | SETTLED | n/a | n/a | n/a | n/a | do not retire, do not wire | |
| D-16 | Mentor selection + full narrative reflection in unified UI | SETTLED | no | no | no | n/a | OTHER WORKSTREAM (contract handoff only here) | |
| D-17 | Optional what-if forecast via PrerequisiteChecker | SETTLED | no | no | no | n/a | specification first | |
| D-18 | Limited `game.swse.rolls` facade + permission-checked slash commands | SETTLED | no | no | no | n/a | contract spec before registration | |
| D-19 | Future import of vehicles from another game/JSON | SETTLED | TODO_ONLY | | | | do not implement | |
| D-20 | Retain 150 generators as advisory library | SETTLED | n/a | n/a | n/a | n/a | content review before consumption | |
| D-21 | Species drop applies canonical species with confirmation/rollback | SETTLED | no | no | no | no | OTHER WORKSTREAM (species) | |
| D-22 | S-1: (a) customization retirements after live parity; (b) emitters; (c) docs/tools | SETTLED | no | no | no | n/a | (a) live Foundry; (b)(c) Phase 1 | |
| D-23 | One Spent / Discarded control on `system.discarded` | SETTLED | yes | yes | no | n/a | see commit | pending |
| D-24 | HP-only registrar after Foundry evidence | SETTLED | no | no | no | n/a | BLOCKED(live HP acceptance) | |

## Applied corrections to the earlier queue and docket

- D-15: the GM suggestion/insight rows are retained dormant for Holopad, not retired (docket D-15 recommendation superseded).
- D-18: a limited facade and slash commands are approved, subject to a contract (docket D-18 default superseded).
- D-19: TODO only; the wizard and the legacy vehicle normalizers are not retired or wired now.
- D-13: the mentor-rail REPLACE family waits for D-16; the species-drop trio waits for D-21; vehicle-normalizer family waits for the D-19 preservation boundary.

## Future TODO log

- D-19 (TODO only): import user vehicles from another game or from a JSON file, with format mapping, validation/provenance, preview/dry run and rollback to be designed when scheduled.
