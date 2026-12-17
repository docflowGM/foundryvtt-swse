#!/usr/bin/env python3
"""Create deterministic per-NPC ownership/readiness report, no repo writes."""
from pathlib import Path
import json,csv,collections
ROOT=Path(__file__).resolve().parents[1]
PLAN=json.loads((ROOT/'data/CORE26_COMBAT_OWNERSHIP_PLAN.json').read_text())
rows=[]
for a in PLAN['actors']:
    blockers=[n['classification'] for n in a['sourceNotes'] if n['severity']=='blocker']
    row={
        'name':a['printedName'], 'compendiumPack':a['actorPack'],
        'compendiumName':a['existingActorName'], 'existingActorId':a['existingActorId'],
        'physicalWeaponItems':a['physicalWeapons'],'armorItems':a['armors'],
        'equipmentItems':a['otherEquipment'],'unresolvedPhysicalInventoryBlocks':len(blockers),
        'blockerCodes':'; '.join(blockers),
        'ownershipPlanStatus':'REVIEW' if blockers else 'SOURCE_PLAN_READY',
        'runtimeStatus':'NOT_TESTED', 'repoModified':'NO',
    }
    rows.append(row)
p=ROOT/'data/CORE26_COMBAT_OWNERSHIP_MATRIX.csv'
with p.open('w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
counts=PLAN['counts']
assert len(rows)==26 and sum(r['physicalWeaponItems'] for r in rows)==counts['weapons']
assert sum(r['armorItems'] for r in rows)==counts['armor']
assert sum(r['equipmentItems'] for r in rows)==counts['equipment']
assert sum(r['unresolvedPhysicalInventoryBlocks'] for r in rows)==2

summary={
    'schema':'swse.core26.combat-derived-physical-ownership-gate/1.0',
    'pinnedCommit':PLAN['pinnedGitCommit'],
    'actors':26,
    'physicalCanonicalWeaponItemsPlanned':counts['weapons'],
    'physicalCanonicalArmorItemsPlanned':counts['armor'],
    'physicalCanonicalEquipmentItemsPlanned':counts['equipment'],
    'sourceInventoryBlockerActors':counts['blockedNPCs'],
    'sourceInventoryBlockerCodes':{r['name']:r['blockerCodes'] for r in rows if r['blockerCodes']},
    'canonicalAmmoClaimResolved':['Boba Fett (Episode IV)','ARC Trooper'],
    'attackVariantItemsNeeded':0,
    'virtualUnarmedEmbeddedItemNeeded':0,
    'featTalentExecutionTested':False,
    'currentRepositoryUpdated':False,
    'realCompendiumPackStagingPerformed':False,
    'regressionExecution':'isolated fixture stager, not Foundry',
}
(ROOT/'data/CORE26_COMBAT_OWNERSHIP_GATE08_SUMMARY.json').write_text(json.dumps(summary,indent=2)+'\n')
report='''# Core 26 - Gate 08: Combat-derived attack ownership

## Acceptance standard

NPC compendium Actors must contain canonical owned **physical weapons**, **armor**, and **equipment**. A feat/talent such as Double Attack is a feat/talent ownership fact, **not** an additional attack-profile weapon. The combat engine supplies legal actions and computes attack/damage values using the same paths as player Actors. We do not test or implement the combat/feat/talent runtime here.

The target is one canonical Item for each **physical weapon**. A character with two separate blaster pistols has two owned blaster pistol Items. A character with one blaster rifle and Rapid Shot has one blaster rifle and the feat, NOT two rifle Items. Grenades are distinct consumable weapons and are counted as physical items here because the pinned weapon schema has no item `quantity` field. Unarmed is virtual and is **never** copied from old statblock placeholders into new owned Items. A genuinely species-created natural weapon is retained only with `speciesGranted=true`, `isNaturalWeapon=true` and `system.source=species-natural-weapon`.

## Verified source-to-schema findings

- All 26 historical Core NPC identities are represented in the target ownership plan.
- The target contains **64** physical canonical weapon Items, **12** canonical armor Items, and **54** canonical equipment Items. These are projected from source possession claims, not presently certified imported compendium contents.
- Darth Vader gets **one** canonical `Lightsaber` while keeping his owned feat Items (including Double Attack). General Grievous gets **four** distinct canonical `Lightsaber` Item copies, not one for each printed attack variant.
- Boba Fett gets **one** flamethrower, one missile launcher, one grenade launcher mounted as a separate physical item, and four stun grenade Items. The source's four missiles match the **pinned canonical Missile Launcher ammunition** (`type: missile-magazine`, `current: 4`, `max: 4`), so no invented missile equipment Items are necessary. The same applies to the ARC Trooper; the staging script checks the ammo schema explicitly and fails closed if it drifts.
- The staged physical Items are clones of exact, pinned canonical catalog entries, retaining their complete `system` schema, ammunition, type, weapon properties and canonical compendium `flags.core.sourceId`. Source customization is only allowed via an explicit source-backed exception, and unknown cases remain blocked.
- The staging script **discards old attack-variant weapon Items** and does not persist an `originalAttackProfiles` array, attack math, or extra combat actions. Original printed attack strings are available in the preserved historical import source for audit purposes only.
- All feat, talent, species, class and Force Items are kept **byte-equivalent in object content** in this equipment-only stage. Updating their provenance/owned selections is a separate ownership task using the earlier Gate 06 manifest, not a claim that old owned Items are fully V2-ready.

## Remaining source-specific inventory blockers

1. **Luke Skywalker**: The printed Flight Suit grants +1 Fortitude. It cannot be silently substituted with a Padded Flight Suit that has additional armor characteristics.
2. **General Grievous**: The unique printed +8 Reflex armor needs a specifically reviewed schema-compatible owned variant without inventing a Fortitude bonus.

These two are explicitly `SOURCE_PLAN_REVIEW`, not completed/approved. Other nonblocking garments, mounts, custom weapon attachments and linked companions still require scoped review; they are listed in the plan's `sourceNotes`.

## Offline test and staging limits

The included 24 unit tests run on a synthetic repository fixture (and do **not** attest that live Foundry or actual compiled world Actors work). Tests include: 26 distinct actor targets, Vader single lightsaber, Grievous four, no feat-derived attack weapons, no stored printed attack override, true species natural preservation, virtual unarmed omission, ammo schema fail-closed behavior, staged output idempotence, input immutability, catalogue presence and pinned SHA protection.

**No source GitHub repository or production compendium was modified.** A full `--repo` staging operation requires a local checkout with exact pinned Git blob hashes; on any drift it fails closed. The tool does not auto-commit, does not update other sourcebooks, and does not claim any feat/talent runtime certification.

## Next ownership-only steps

Complete the two exceptional armor source models and relationship metadata for mounted weapons and attachments, then combine the exact pinned **Gate 06 feat/talent/class/Force ownership** stage with this physical-inventory stage into a single 26-Actor compendium output. Assert class and power ownership counts and equip/held state on the output. Test in the Foundry world only once the user is ready.
'''
(ROOT/'CORE26_GATE08_REPORT.md').write_text(report)
print(json.dumps(summary,indent=2))
