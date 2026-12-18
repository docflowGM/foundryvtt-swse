# SWSE NPC / Threats of the Galaxy — V2 Source Grant Preflight (Next Pass)

**Date:** 2026-12-08  
**Mode:** Local changed-file package, no GitHub mutation, no live Foundry Actor mutation  
**Verified repository snapshot:** `docflowGM/foundryvtt-swse`, `main` commit `560490975e8e71635d80c7b4492155d57f97bf89`  
**Pack authority:** `packs/feats.db` Git blob `86914179da7acd4641c314612508cb05e0941557`; `packs/talents.db` Git blob `a912f37e3611e65426cd337d60bd562c4f1545c8`  
**Source authority:** Already source-checked 44 full *Threats of the Galaxy* NPC statblocks, PDF SHA256 `63e62aa5acca70469b22a957c4e72a0a099d57fa99f7023a915ed5f584d1d62f`.

## Status and boundaries

This is a **read-only feature materialization preflight**, not a migration of embedded Actor Items. The previous Notorious identity adjudication is carried forward. Original page, printed feat/talent clauses, attacks, defenses, Force powers, equipment and source identities are retained. The printed NPC's possession of an ability is distinct from a canonical V2 owned Item or a functioning effect.

A live GitHub connector lookup at the specified repository commit confirmed **48/48 distinct feat IDs and 97/97 distinct talent IDs exist** in their respective packs. The exact names and `choiceMeta` for the 13 unique required-choice records were also inspected. The local regression run uses compact immutable **test snapshots**, built from these verified 145 ID/name pairs and a small `choiceMeta` projection, because a full repository checkout is not available in this container. This is an important verification boundary: the test fixture does not replace running the CLI with real `packs/feats.db` and `packs/talents.db` in the repository.

## Data findings

| Finding | Result |
| --- | ---: |
| NPCs with full statblock evidence | **44** |
| Expanded feat grants | **429** |
| Expanded talent grants | **211** |
| Expanded feat + talent grants | **640** |
| Linked UUIDs after previous Notorious pass | **640** |
| Distinct canonical feat documents confirmed live | **48** |
| Distinct canonical talent documents confirmed live | **97** |
| Grants with no known *static* materialization gate (actor-context validation still required) | **360** |
| Grants held for additional V2 validation | **280** |
| Embedded Actor items created | **0** |
| Live Foundry functionality certified | **0** |

**Hold reasons overlap. Do not sum this table to calculate held grants.**

| Hold reason | Grant occurrences |
| --- | ---: |
| Printed choice requires V2 choice resolver (includes talent scopes) | **242** |
| Deferred grant-pool entitlement (Force Training / Linguist) | **29** |
| Explicit Force Training copy count requires repeatability and downstream entitlement adjudication | **13** |
| Generic-vs-scoped talent representation must be resolved | **10** |
| Printed numeric talent rank / damage dice must not be translated into item count | **7** |
| One printed compound Skill Training clause split into two scope intents; legality pending | **2** |

The 16 grant-pool references without an explicit printed scope are **expected deferred entitlements**, not missing weapon scopes. They must be resolved through the Force power or language-grant authority. The one actual missing weapon-group selection was `Devastating Attack (rifles)` (now fixed as a source choice intent, **not** `system.selectedChoice`).

## Exact additive corrections to the carried-forward source ledger

Only six local source-ledger field values changed, plus a top-level audit metadata object:

1. **Three Notorious grants** on Black Sun Vigo (Rodian), Crime Lord, Hutt Crime Lord: canonical `packName` changed from `Notorious (Infamy)` to the actual live document name `Notorious`. Their correct Infamy identity stays represented by UUID `Compendium.foundryvtt-swse.talents.Item.09744041cdcc9e22`. No talent is replaced; this fixes an earlier audit-label/data-label mismatch.
2. **Two Jedi Battlemaster scoped talent records**: compendium `packName` now matches actual casing `Greater Weapon Focus (Lightsabers)` and `Greater Weapon Specialization (Lightsabers)`. Printed source clause and UUIDs remain unchanged. Generic-vs-scoped adjudication remains **held**.
3. **One Mercenary Heavy Infantry talent grant**: the unchanged printed clause `Devastating Attack (rifles)` is now explicitly represented by `printedSelection: {raw: 'rifles', normalized: 'rifles', requiresV2ChoiceBinding: true}`. The V2 choice resolver and provider/prerequisite state have NOT yet validated it.

The script asserts these six and no other field corrections. All 44 identities, 352 printed feat clauses, 211 printed talent clauses, 640 source grant references, and previous 0 Actor mutations remain.

## Current importer authority gap (confirmed source inspection)

`scripts/engine/import/npc-template-importer-engine.js` currently uses `_createFeatItem()` and `_createTalentItem()` to construct imported source-reference items. It does not consume this ledger to clone a canonical feat/talent document by full UUID. Even where it populates a feat's `system.selectedChoice` from a parenthetical, this is not a substitute for V2 choice validation against available actor options.

The canonical progression-owned path already has useful parts to reuse: `FeatChoiceResolver`, `ProgressionContentAuthority`, `FeatTalentPlanBuilder`, `ActorEngine` and the NPC calculation-mode guard. **Do not create a second permanent source of feat/talent rules**. The new preflight module is read-only and its compact pack fixtures exist solely for independent tests.

## Acceptance gates for the following runtime pass

1. Validate source statblock ID, unique grant keys, current pack IDs, exact `Compendium.<pack>.Item.<id>` and pack document names; fail closed if a candidate is absent, duplicated or stale.
2. For immediate choices, call the actual V2 feat/talent choice authority with actor context, class permissions, trained skills, inventories, feat selections, prerequisites, and provider choices. The printed choice is a candidate, not permission or persistence.
3. Handle Force Training and Linguist as grant-pool entitlements; preserve printed Force Training repetitions, but do not infer or fabricate the choices of individual Force powers/languages from the feat count alone.
4. Adjudicate `Demolitionist (2)`, `Attract Minion (2)`, `Lightsaber Defense (2)` and `Sneak Attack +1d6/+2d6` under published repeatability mechanics. Avoid multiplying embedded items from numeric ranks.
5. Resolve the ten generic-vs-scoped talent variants without creating both versions.
6. Source statblock attack bonuses, defenses, skills and damage are still source-authoritative. Before embedding live passive items, prove the V2 derived/effect pipeline suppresses duplicate statblock bonuses on all relevant runtime paths. The existing attack-only flat-bonus tests do not prove skill/defense/effect safety.
7. Use canonical compendium clones, preserve `flags.core.sourceId`, add source-statblock and grant-key provenance, ensure idempotent import, and commit through ActorEngine. Handle mid-import failure transactionally, not by claiming a partial Actor is complete.
8. Run regression for all 44 NPCs and then live Foundry v13 acceptance for item ownership, prerequisites, scope, quantities, active modifiers, combat actions, equipment, and Force powers. Source-only checks do not certify any of those behaviors.

## Local files

- `data/audits/SWSE_NPC_Threats_V2_Feat_Talent_Source_Grant_Ledger_20261208_Choice_Preflight.json`: entire 44-NPC source ledger with six precise corrections and appended audit metadata.
- `data/audits/npc-source-grant-six-field-corrections-20261208.json`: six field-level changes (filename retained from initial draft; contents are authoritative).
- `tools/npc-source-grant-preflight.mjs`: pure analysis CLI; pass **actual** repo packs for independent validation.
- `tests/npc-source-grant-preflight.test.mjs`: 12 regression tests with fail-closed cases.
- `tests/fixtures/npc-source-grant-{feat,talent}-pack-audit-snapshot.db`: compact reference-only test fixtures, **not** canonical packs.
- `data/audits/npc-source-grant-preflight-20261208.json`: full per-grant and per-NPC gate decisions.

### Command after placing this package in the repository

```sh
node tools/npc-source-grant-preflight.mjs \
  --ledger data/audits/SWSE_NPC_Threats_V2_Feat_Talent_Source_Grant_Ledger_20261208_Choice_Preflight.json \
  --feats packs/feats.db \
  --talents packs/talents.db \
  --out data/audits/npc-source-grant-preflight-20261208.json
node --test tests/npc-source-grant-preflight.test.mjs
```

**STOP after this preflight** if pack metadata drift or any unresolved grant prevents the intended atomic import strategy. A preflight candidate is not a certified runtime grant. No Github commit or Actor mutation occurred in this pass.