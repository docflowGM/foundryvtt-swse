# Core 26 - Gate 12 ownership reconciliation queue

**Baseline:** pinned repository `aee4ed9d8f36b4bac50b32bc1e876a86a66df44a`. **Scope:** source-backed ownership reconciliation; not Foundry runtime testing or production mutation.

## Acceptance policy

- Printed NPC possessions and grants are the ownership contract. Never delete a published feat or talent solely because its prerequisite is missing; flag the printed legality exception.
- All derived BAB, defenses, skills and attacks must come from the shared V2 calculation authorities once canonical owned Items and choices are complete.
- Printed statistics are immutable observations, not overrides or target values for synthetic adjustment bonuses.
- Preserve published initial HP. Distinguish printed/source error, ownership defect, V2 engine defect, and genuine special-rule exception; classify only after independently establishing RAW.

## Verified reconciliation baseline

- **26/26** historical Core source IDs cross-referenced between Gate 09 physical ownership plan and Gate 11 BAB matrix; no identity dropped.
- Planned inventory: **64 physical weapons**, **12 armor**, **55 equipment claim rows / 60 physical equipment units**, **8 attachment intents**. No production Actor ownership has been certified.
- **1 equipment claim** remains in explicit inventory review status (Luke's Flight Suit). **26 source notes** remain across the 26 NPCs; notes are not automatically missing Items or blocking defects.
- Gate 11 class BAB preflight: **24/26 match**; Vader +18 class-derived vs +17 printed, Grievous +14 vs +13 printed. These are **not proven V2 runtime defects**.
- Known grant-identity exceptions carried from earlier Core mechanical rolling evidence: Padme Wanted Alive, Yoda/Palpatine Multiattack Proficiency, Boba Fett Multiattack Proficiency, Crime Lord Minion. They require authoritative classification (talent vs class feature vs other), not invented replacement Items.
- Full canonical feat/talent/class/Force ownership, scoped selections, and executable V2-derived stats: **0/26 certified**. Do not count projected physical Items as embedded Items.

## Priority order

1. **Recover the actual Gate 06 grant/choice ownership artifacts** and compare their pinned IDs/hashes with the current canonical packs. Do not reconstruct grant selections from names alone.
2. **Resolve 5 feature-identity exceptions** and all required scoped/repeatable grants, retaining source-proven legality exceptions.
3. **Materialize canonical physical inventory** from Gate 09, preserving attachment host relationships, quantity, equipped state, Luke's Flight Suit bonus and Grievous cyborg structural system ownership.
4. **Assemble each NPC's canonical class, feat, talent, species, Force and equipment Items**, with strict provenance and no synthetic attack-variant weapons.
5. **Run offline V2 authorities** and compare against independently derived RAW and published values, classifying all differences. Defer Foundry runtime testing per user instruction.

## Boundaries

This package is a reproducible per-NPC work queue, not an implementation or certification claim. It does not contain the Gate 06 artifacts, does not execute the Foundry V2 calculation engines, and makes no GitHub or production Actor mutations. The report deliberately avoids reclassifying the two BAB discrepancies as publication errors before independent RAW adjudication.

## Outputs

- `CORE26_GATE12_OWNERSHIP_QUEUE.csv`: 26-row sortable blocker/readiness view.
- `CORE26_GATE12_OWNERSHIP_QUEUE.json`: full 26-Actor physical claim records, source notes, and BAB preflight evidence.
- `build_gate12.py`: deterministic builder from the supplied Gate 09 and Gate 11 packages.
