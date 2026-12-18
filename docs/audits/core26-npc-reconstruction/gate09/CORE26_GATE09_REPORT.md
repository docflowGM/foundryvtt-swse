# Core 26 — Gate 09: Source-verified gear and mounted ownership

**Repository reference:** `docflowGM/foundryvtt-swse`, pinned commit `aee4ed9d8f36b4bac50b32bc1e876a86a66df44a`.  
**Mode:** local source correction, canonical-item ownership planning and synthetic offline fixture testing.  
**No GitHub commits, no production pack edits, no Foundry runtime certification.**

## Acceptance principle

A Core NPC dropped from a compendium should own the same canonical V2 items a player-owned character would own. The NPC's printed attack variants are never extra weapons. Statblock totals are source observations, not extra equipment bonuses to apply twice. Installed droid components and weapon accessories must use their actual V2 installation authorities rather than extra cloned armor/weapon Items.

## Gate 09 delta from Gate 08

| Measure | Gate 08 | Gate 09 |
|---|---:|---:|
| Core NPC identities | 26 | 26 |
| Physical weapon claims | 64 | 64 |
| Armor claims | 12 | 12 |
| Equipment claims | 54 | **55** |
| Source-backed attachment relationships | Unstructured | **8** |
| Grievous printed droid-system categories recorded | 0 | **7** |
| NPCs with unresolved mechanical ownership/metadata questions | 2 | **2** |
| Real compendium packs staged | No | **No** |
| NPCs certified for live V2 combat | 0 | **0** |

The 7 Grievous category rows represent more than seven physical parts because the printed six hand appendages are one category with a quantity of six.

## Printed source decisions

### Luke Skywalker, printed Core p264 / equipment p137

The printed `flight suit` is the ordinary **Flight Suit**, not `Flight Suit, Padded` armor. The source equipment rule expressly grants **+1 equipment bonus to Fortitude Defense**, and life support benefits. The pinned catalog contains exactly the suitable `packs/equipment.db` record `life-flight-suit`. Gate 09 therefore plans one owned and worn canonical **equipment** Item and carries the source reference.

**Still blocked mechanically:** the pinned `life-flight-suit` Item has the life-support metadata but does **not** currently encode the printed +1 equipment Fortitude bonus. An owned catalog clone is not yet mechanically complete; the canonical equipment data and its V2 equipment-modifier consumption contract need a targeted repair. Do not substitute Padded Flight Suit (+3 armor) or hand-adjust Luke's already-published Fortitude total.

### General Grievous, printed Core p271

The printed `Systems` line is distinct from `Possessions`. Grievous owns **four physical lightsabers**, a **heavy blaster pistol**, and a **cloak**, and his cyborg chassis has: walking locomotion, climbing claws, jump servos, six hand appendages (legs may be used as hands), **unique armor (+8 armor)**, improved sensor package, and darkvision.

The Gate 08 `UNIQUE_ARMOR_SCHEMA_REVIEW` label was too narrow. His unique armor is an **installed droid/cyborg system**, not a generic suit of Battle Armor to clone. The Gate 09 plan records all seven printed system categories as unresolved installed-system claims. The pinned repository's `scripts/data/droid-systems.js` explicitly separates structural, non-inventory systems from installable Items; `scripts/domain/droids/droid-installed-component-resolver.js` describes `system.installedSystems` as the authoritative installed-component ledger. Actual cyborg-system adaptation to an NPC Actor is a later integration gate. Do not add generic Battle Armor or inherit its +2 Fortitude.

The printed Grievous Reflex Defense is **30**, not 35; the pinned heroic Actor's stored 35 remains an independent source/statblock reconciliation issue. The Gate 09 equipment stager does not rewrite Actor statistics.

### Exact attachment relationships

Source-backed `sourceAttachment` intents now link eight owned Item instances:

- Vader's Helmet Package -> custom Armored Flight Suit.
- Han Solo's Targeting Scope -> heavy blaster pistol.
- Boba Fett's Helmet Package -> Battle Armor; grenade launcher -> blaster carbine.
- Scout Trooper's Helmet Package -> Combat Jumpsuit; targeting scope -> blaster rifle.
- Assassin's enhanced targeting scope -> blaster rifle.
- Bounty Hunter's Helmet Package -> Corellian Powersuit.

The stager validates exact owned claim IDs and correct host category. These are **relationship intents**, not claimed installed-upgrade mutations; wiring into the canonical V2 installation/occupancy service is still required. Avoid duplicate effects from an accessory and its host.

### Vader's custom armor mirrored fields

The armored Flight Suit canonical Item is copied as an owned armor Item. For Vader's printed custom +8 armor variant, the stager now keeps `system.defenseBonus`, `system.reflexBonus`, and `system.defense.reflexBonus` consistent at **8**. The prior stager updated only two of those mirrors, risking contradictory armor reads. Worn armor now sets the already-existing top-level and nested `equippable.equipped` Item state, without writing new schema fields.

## Gate 09 changed files

- `data/CORE26_COMBAT_OWNERSHIP_GATE09_PLAN.json` — 26 actor ownership plans, updated source claims, link IDs, and unresolved installed-system ledger.
- `tools/build_core26_gate09_plan.py` — deterministic overlay from unchanged Gate 08 plan.
- `tools/stage_core26_canonical_inventory.mjs` — mirror-safe armor override, worn equipment handling, attachment referential integrity, detailed unresolved reporting. Same fail-closed SHA guards.
- `tests/test_inventory_gate08.py` — synthetic catalogs now represent the required existing nested armor/equippable schema fields.
- `tests/test_inventory_gate09.py` — Gate 09 synthetic staging and source-claim tests.
- `data/CORE26_GATE09_SUMMARY.json`, `CORE26_GATE09_REPORT.md`, `README_CORE26_GATE09.md` — gate outcome and instructions.

This package depends on **Gate 08's unchanged `data/CORE26_COMBAT_OWNERSHIP_PLAN.json`**. It contains only added or updated Gate 09 files, not the prior Gate 08 source plan or entire repository.

## Validation limits and next integration work

1. Fix the one canonical Flight Suit item authority, not a one-off Luke actor modifier. Assert its +1 Fortitude bonus and avoid double application under statblock calculation mode.
2. Resolve Grievous's installed-system claims through V2 droid-part IDs, canonical installable Items, and the single installed-component ledger; preserve his six appendages without manufacturing extra attacks.
3. Convert the eight relationship intents through the existing V2 attachment/upgrade authority. Do not treat the source-intent flag as a completed installation.
4. **Merge the earlier Gate 06 class/feat/talent/Force ownership manifest** into the same 26 Actor compendium output and validate exact choices, repeats, power counts, and source IDs. Gate 06 inputs are not contained in the uploaded Gate 08 archive, so this has not been simulated or declared complete here.
5. Run the updated stager on the exact pinned repository checkout. No live pack mutation has been done; the local tests run synthetic data only.
6. The user's later live Foundry certification gate remains deferred.

**Status: source-backed physical inventory hardening progressed; no complete V2-owned NPC Actor is certified.**
