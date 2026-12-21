# Galactic Profiles — final static correctness and draft/plan equivalence pass (2026-12-21)

**Contract.** A Galactic Profile is a predefined character build. Applying it must have the same mechanical result as a
player making those exact choices through ordinary V2 chargen. The profile supplies selections; V2 validates and
finalizes them (one ProgressionSession, one finalizer plan, one ActorEngine transaction). Evidence below is offline
(Node, production code, real pack data through the pack shim). **Nothing here is FOUNDRY_TESTED.**

## Answer

> Can every applicable Galactic Profile be applied as ordinary V2 player selections, without accidental differences,
> stale choices, duplicate grants, or hidden missing selections?

**Normalized draft and mutation-plan equivalence: yes, for the 39 applicable profiles, offline.**
`tests/galactic-profile-manual-equivalence.test.mjs` commits each applied profile's compiled draft into a fresh session
through ordinary `commitSelection` calls (normal step-commit semantics, no profile bookkeeping) and compiles both
sessions with the production finalizer. The plans show **no mechanical difference** (class, species, attributes,
skills, feats incl. automatic grants, talents, Force powers, languages, background, droid build). The only differences
are intentional: the authored kit and exact final wallet, the class starter lightsaber that a kit lightsaber
supersedes (never two), and timestamps.

**What this does not prove.** The manual side receives the already-compiled, normalized selections; it does not drive
the step interfaces. It therefore does not show that a player could reach every selection through each step's UI,
pass every step-level validation, and finalize the character. Full manual-UI and finalization equivalence remains a
live Foundry acceptance item, and the `NEEDS_PLAYER_CHOICES` classifications keep their meaning.

16 profiles are fully canned; 23 apply a verified portion and leave the listed choices to the player (labelled
`NEEDS_PLAYER_CHOICES`, never certified as canned). 2 remain unsupported. Live Foundry v13/v14 acceptance is still
outstanding.

## Code defects fixed

| # | Defect | Fix | Test |
|---|---|---|---|
| 1 | Profile switch: a retained player edit was left out of `owned`, so the new profile's lock hid its step | Locks for retained keys are dropped from the new application; the traversal filter also honours `overrides` | final-correctness 1a, 2.6 |
| 2 | Retained edits were never revalidated (`applyForShell` passed no `revalidate`) | `revalidateRetainedSelections` uses the compiler's own resolvers: feats/talents via AbilityEngine prerequisites (+ class tree access for talents), skills via the skill registry and V2 allowance; class/species/droid edits are replaced by the new preset (no mixed presets); a failed evaluation is illegal | final-correctness 1b–1d |
| 3 | Apply was not transactional: observers and the autosave queue (which compiles its snapshot when queued) saw intermediate states; a failed step rebuild left the session half-transitioned | `ProgressionSession` selection transaction (deferred watchers + one persistence pass on commit, exact restore on rollback); the service spans draft writes **and** `_initializeSteps`, rolls back on either failure and reports `draftRestored` / `stepsRestored` honestly; snapshot persistence failure stays recoverable (`persisted:false`) | final-correctness 2.1–2.7 |
| 4 | Item identity was not pack-accurate: the resolver echoed the authored pack unverified and the finalizer searched every equipment/weapons/armor pack | Resolver requires the document in the declared pack (`ITEM_PACK_MISMATCH` / `ITEM_PACK_MISSING`, never re-homed); finalizer loads `(pack, id)` only | final-correctness 3c, 3d |
| 5 | A Force entitlement resolver failure became `{ slots: 0 }` | The service evaluates the same authority as the manual Force Power step (`resolveForcePowerEntitlements`) and returns `{ok:false}` when it cannot be evaluated; the compiler holds powers as `FORCE_ENTITLEMENT_UNAVAILABLE` (not `FORCE_TRAINING_REQUIRED`) | final-correctness 4 |

## Data identity corrections

- `weapon-lightsaber` in `jedi_guardian`, `jedi_consular`, `jedi_defender`, `jedi_sentinel` was authored in
  `foundryvtt-swse.weapons-simple`, which does not contain it. The canonical weapons corpus places it in category pack
  `lightsabers` (`production.categoryPack`), and the Store SSOT lists only category packs ("aggregate master packs …
  have no fallback role"). Corrected to `foundryvtt-swse.weapons-lightsabers` through `AUTHORING_CORRECTIONS.itemPacks`
  in `tools/build-galactic-profiles.mjs` and a regenerated `galactic-profiles.json` (not hand-edited). Note: the review
  suggested `weapons.db`; that is the aggregate mirror, so the category pack was used.
- All other 155 authored item references exist in their declared pack (final-correctness 3a).

## Exceptions (every non-canned profile)

| Profile(s) | Source location | Reason | Remaining action |
|---|---|---|---|
| jedi_guardian, jedi_consular, jedi_sentinel, noble_diplomat, noble_aristocrat, noble_duelist, scoundrel_skill_monkey, scoundrel_knuckledragger, scoundrel_outlaw, scoundrel_brigand, scout_sniper, scout_engineer, scout_survivalist, scout_infiltrator, soldier_rifleman, soldier_tank, soldier_commando (+ beast-wolf, beast-bear) | `SWSE_Galactic_Profiles_v3.json` `build.attributes.scores`; `tools/build-galactic-profiles.mjs` `AUTHORING_CORRECTIONS.attributeBasis` | GP-RD-009: base vs post-species basis unproven; array not committed, player generates scores in the Attributes step | Owner ruling per profile |
| jedi_guardian, jedi_consular, jedi_defender, jedi_sentinel | profile `choices.forcePowers` vs authored feats | GP-RD-003: authored Force powers without legal Force Training; held as intent, never granted | Owner ruling (GP-RD-003) |
| jedi_consular | `choices.talents` | talent outside the class's registered trees; held for the V2 talent step | Player choice in Talent step |
| jedi_sentinel | `choices.forcePowers` | one authored Force power has no canonical document | Data identity |
| noble_duelist, soldier-guard, scout-pathfinder, laborer-worker, soldier_brawler | `choices.feats` | GP-RD-015: weapon-group feat label does not match exactly one V2 option | Owner ruling (GP-RD-015) |
| laborer-worker | `choices.unresolved` (Athletics) | GP-RD-005: no V2 skill key | Owner ruling (GP-RD-005) |
| scoundrel_knuckledragger | `choices.feats` (Weapon Finesse) | GP-RD-016: V2 prerequisite rejects the authored feat | Owner ruling (GP-RD-016) |
| soldier_rifleman | `choices.talents` | GP-RD-017: name-keyed talent prerequisite authority collision | Owner ruling (GP-RD-017) |
| scoundrel_brigand ("Clips x2"), soldier_rifleman ("Clips x10") | `SWSE_Galactic_Profiles_v3.json` `startingPackage.items` (id null, no pack) | GP-RD-013: no canonical item named Clips (Power Pack is a different item; not substituted) | Owner ruling (GP-RD-013) |
| scout_pistoleer ("FC-20 Speeder Bike (Used)") | `startingPackage.items` (authored pack `foundryvtt-swse.vehicles`, not a declared pack; the document is in `vehicles-speeders`) | GP-RD-013: a vehicle actor is not an inventory item; the only V2 vehicle-ownership path is the Store purchase (a post-chargen credit transaction), not the chargen plan. Not forced into the equipment list | Owner decision on a chargen vehicle-ownership contract |
| beast-wolf, beast-bear | `RULING_BLOCKS` | GP-RD-001 / GP-RD-010: beast creation authority unresolved | Owner ruling |

## Not changed

- No rules decision was made. GP-RD-005/009/013/015/016/017 and GP-RD-003 stay `DEFERRED_RULES_REVIEW`.
- The class starter lightsaber loader (`_loadStarterLightsaberItemData`, used for manual Jedi chargen) keeps its own
  candidate list; it is not a profile path.
- In-flight sessions saved before this change carry the old `weapons-simple` pack in `profileApplication.economy`;
  the strict loader refuses them at finalization ("could not be loaded … aborted before any mutation"). Re-applying
  the profile (new digest) writes the corrected pack.
- The Force-entitlement failure markers in `force-suite-resolution.js` are byte-identical to PR #1251's.
- This PR includes the regenerated architecture snapshots (`docs/architecture/generated/`), as the repository workflow requires; they will need regenerating again when combined with #1251 (generated-file conflicts only).
