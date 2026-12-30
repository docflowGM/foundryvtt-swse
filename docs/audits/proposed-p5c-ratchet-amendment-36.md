# P5C-RATCHET-AMEND-36: an actor with no recorded size never gets a finished-looking size term (FC-028 / FC-144, part 2)

Status: built on top of PR 1343 (AMEND-31), OFFLINE VERIFIED, LIVE VALIDATION PENDING. Needs the owner's final review before merge.
Authority: Doc, 2026-12-29: "The second protected repair must eliminate the remaining invented size modifiers. No RESOLVED_OFFLINE status for the overall finding until those paths are corrected and tested." Items 1 to 8 of section 7 of the AMEND-31 document.

## Design route chosen (not an owner ruling; Doc may change it at review)
Route A: Reflex Defense, damage threshold and grapple are derived numbers read by dozens of files, so they keep their number but the number is **marked incomplete** (`sizeUnresolved`) when the actor has no recorded size. The sheet shows the number as incomplete, and the operations that truly depend on them refuse or go to GM adjudication. The alternatives (null values, or requiring a size before combat) were rejected in the coordinator note because null silently becomes 0 in arithmetic and a size requirement blocks the 23 stock droids Doc ruled must stay playable.

## What changes
| Item | File (protected unless noted) | With no recorded size |
|---|---|---|
| 1 | `combat-stat-rules.js` `getActorCombatSize` | returns null (never Medium) and now reads `droidSystems.size` / `droidSize` too, so a droid whose size is recorded only there is no longer treated as Medium |
| 2 | `defense-calculator.js` | Reflex carries `sizeUnresolved` on the defense and its breakdown |
| 3 | `derived-calculator.js` | `damageThresholdParts.sizeUnresolved` |
| 4 | `derived-calculator.js` | `grappleBonusParts.sizeUnresolved` |
| 3b | `threshold-engine.js` `getDamageThreshold` | result carries `sizeUnresolved` |
| attack | `attacks.js` `getTargetDefenseValue` | an incomplete Reflex of a character, npc or droid target yields no defense value and shows the Size Unresolved notice, so the attack is resolved as a GM-adjudicated one (the existing no-defense path), never as a hit or miss |
| 6 | `combat-stat-rules.js` `canonicalKind` | the light-weapon test is no longer given a fixed Medium wielder |
| 7 | `grapple-legality-engine.js` | `getReachSquares` returns null (not 1); `validateReach` warns and asks the GM; `normalizeSize` returns null instead of Medium |
| attack (engine) | `CombatEngine.resolveAttack`, `enhanced-combat-system.js` card | returns `hit: null, adjudicated: true` before any hit, miss, damage or condition-track change; the attack card says "GM ADJUDICATES" instead of HIT or MISS |
| attack (legacy readers) | `enhanced-rolls.js`, `combat-utils.js resolveAttackAgainstTarget`, `weapon-control-effects.js` (shock-whip second attack, tractor hurl), `roll-config.js` (target picker, preview bar) | an incomplete Reflex is no defense value: no verdict, the picker offers none, the preview shows no hit chance |
| grapple roll | `grappling-system.js _rollGrappleBonus` | refuses (error code SIZE_UNRESOLVED, notice shown) instead of rolling an incomplete bonus; every grapple, escape and tractor caller goes through it |
| display | `PanelContextBuilder.js`, `defense-breakdown-tooltip.hbs`, `combat-stats-tooltip.js` (unprotected) | the damage threshold, grapple and Reflex breakdowns say "Size Unresolved: not included" instead of showing a published-looking size term |

## Deliberately not done
- Item 5, `scale-engine.js getActorScale`: whether an unsized creature is character scale is a rules question (not inferable from the data). Registered as DROID-SIZE-SCALE-001 (`DEFERRED_RULES_REVIEW`) in `docs/audits/swse-rules-decisions-pending.md`; unchanged.
- Item 8, the dead `_getCharacterSizeModifier` in `threshold-engine.js`: left in place; deleting dead code needs the owner's approval under the orphan-preservation policy.
- Item 9, the vehicle initiative size default: different subject.
- Pre-existing and out of scope: several of these readers still default a MISSING (not unsized) defense to 10. That is a separate invention-of-data issue, noted for the owner, not changed here.
- Integration with the PR 1341 outcome statuses (done): `CombatEngine.resolveAttack` and `resolveAttackAgainstTarget` return `CombatWorkflowResult.adjudicated(...)` (success true, effectApplied false, `gmDecides` names the decision), and keep the legacy `hit: null, adjudicated: true` fields so existing callers read them unchanged.

## Owner condition: an incomplete value is never consumed as an authoritative number
Proven by `tests/droid-size-amend-d-incomplete-not-authoritative.test.mjs` (5 cases, failing before): `CombatEngine.resolveAttack` yields no hit, miss, damage or applied damage against an incomplete Reflex; `resolveAttackAgainstTarget` returns a null verdict; the Grapple bonus is refused for an unsized actor and still rolls for a sized one; a **reviewed-consumer registry** fails the build when any file that reads a target's Reflex in a decision path is neither size-aware nor on a short reviewed list with its reason (derived-override plumbing, UI intent catalog, vehicle targets, area-explosives which already fails closed on a non-number defense); and the sheet, tooltip, derived parts and attack card all say the value is incomplete.

## Tests: `tests/droid-size-amend-d-derived-sizes.test.mjs` (8 cases, all fail before the change)
Reader and helpers on blank, missing, junk and droidSystems-only sizes; the real DefenseCalculator on sized and unsized actors; the real `resolveTargetContext` (no defense value and the notice for an unsized target, the Reflex for a sized one); reach and `normalizeSize`; a **guard test** that fails if any file under `scripts/` applies a size modifier to an actor without handling the unresolved case; and the derived markers.
Two existing fixtures (`target-defense-shared-authority`, the shared feat probe actor) gained `size: 'medium'`, as every real character has one; all stock NPCs and beasts in the packs have sizes (956 and 117 of 956 and 117).

## How many actors this reaches (counted 2026-12-30)
Shipped records (`packs/*.db`, every record of type character, npc or droid): beasts 117, heroic 405, nonheroic 434, npc 956, droids 194. **Unsized: 0 of 1,912 non-droid records; 23 of 194 droids** (the 23 stock droids whose size no source gives). Every shipped species (161) carries a size. A new actor of any type starts at `medium` from the `templates/base` default in `template.json`, and chargen/species application overwrites it with the species size. So the ways an actor ends up unsized are all deliberate or legacy: (1) the 23 unresolved stock droids when imported or bought (blank by design); (2) a follower droid chassis created without a chosen size (PR 1338, by design); (3) a world actor whose size field was cleared or holds an unrecognised label before this change; (4) a GM clearing the field. The attack-verdict refusal therefore reaches those, not ordinary NPCs, beasts or characters.

## Consumers affected
Every attack against an unsized character, npc or droid target now goes to GM adjudication instead of an automatic hit or miss; the 23 unsized stock droids are the real-world case. The sheet breakdowns for those actors gain the unresolved label. Sized actors are unchanged.

## Governance
Thirteen exception entries (AMEND-36; previous hash and approval recorded for each; three are new protected-file entries from the baseline), the ratchet doc section, `APPROVED_AMENDMENTS`. Needs the `phase-5c-ratchet-baseline-update` label, code-owner review and a separate merge approval. Note `derived-calculator.js` is also changed by the shield amendment (PR 1347): its exception entry must be rebased onto whichever lands first.


## Correction after independent review: wielder size for the light-weapon test (combat-stat-rules.js)

The first AMEND-36 head changed `canonicalKind` to pass `wielderSize: null`, which made `isLightMeleeWeapon` false for every canonical weapon and wielder
(a regression: a Medium wielder's two-handed vibrodagger doubled Strength). Fixed in this amendment, not by restoring a Medium default:
- `isLightMeleeWeapon(weapon, wielderSize = null)` passes the wielder's size to the descriptor; the two-handed Strength line passes `resolveActorSizeOrNull(actor)`.
- A wielder with no recorded size leaves the light question unanswered (not light), the same behavior AMEND-31 already has on the canonical hands path (line ~950). So an unsized wielder two-handing a canonical weapon through the legacy fallback still doubles positive Strength; this is recorded as a remaining unresolved-size path, not settled behavior.
- Only the `light` token reads the wielder size in `descriptorMatchesAny`; every other `canonicalKind` caller (advanced-melee, pistols, lightsabers, thrown/grenade) is unaffected.
- Rules effect for Doc: on main this legacy two-handed fallback always classified against a Medium wielder. It now classifies against the actual wielder (the printed rule: light is relative to the wielder). For Medium wielders nothing changes. Of 203 canonical weapons, 75 have a size-dependent light status; they differ from main only for non-Medium wielders on this fallback path (for example the Short and Guard Shoto lightsaber chassis are no longer light for a Small or smaller wielder, and the Dueling and Archaic chassis become light for a Large or larger wielder). The canonical hands path already used the actual wielder size since AMEND-31.
- Test: `tests/droid-size-amend-d-light-weapon-wielder.test.mjs` (5, failing before the fix).
