# Wave 20 / Agent 19: FC-078 (ship Reflex) and FC-083 (personal shield absorption)

Investigation only. Base main 39fc9f50, branch claude/wave20-agent19. No production file changed. Evidence labels: SI = source inspection, EX = executed offline test (Foundry shim harness, production code), no FOUNDRY_TESTED claim.

## Status on main

| Finding | Status | Evidence |
|---|---|---|
| FC-078 | OPEN (confirmed by EX) | probe fails: sync pass publishes Reflex 12/Fort 20, after the async merge attacks read 8 (Reflex) |
| FC-083 | OPEN (confirmed by EX) | probe fails: derived.shield undefined, 12 damage stays 12 |

## FC-078

### Owners
- Vehicle derived stats: `scripts/actors/v2/vehicle-derived-builder.js` buildVehicleDerived (via vehicle-actor.js computeVehicleDerived), sync pass in `_performDerivedCalculation` (base-actor.js:90-106). Not protected.
- Generic derived pass: `DerivedCalculator.computeAll` (protected glob) -> `DefenseCalculator.calculate` (protected), merged in `SWSEV2BaseActor._computeDerivedAsync` (base-actor.js ~129-185) via `applyDerivedSnapshot` (derived-generation.js:89). base-actor.js and derived-generation.js are NOT in protectedGlobs or the hashed protectedFiles list (SI of protected-combat-contracts.json).
- Attack consumer: attacks.js getTargetDefenseValue -> `SchemaAdapters.getDefenseTotalIfPrepared` = `system.derived.defenses.<key>.total`. Mines and ion bombs (vehicle-mine-service.js:31, vehicle-ion-bomb-service.js:27) read the same path.

### Failure mechanism (EX + SI)
1. Sync pass writes `derived.defenses.{ref,reflex,fort,fortitude,will,flatFooted}` from published/stored vehicle values.
2. Async pass: computeAll runs the character formula for every actor type. Only damage threshold (derived-calculator.js:898) and shield (957) are gated with `actor.type !== 'vehicle'`; the defenses block (~lines 272, 407-480) is not.
3. `applyDerivedSnapshot` assigns `system.derived.defenses` as a single object, so the whole vehicle defenses object is replaced by `{fortitude, reflex, will, flatFooted}` character totals (base 10 + size/ability formulas). Probe observed keys after merge: fortitude, reflex, will, flatFooted (vehicle `ref`/`fort` gone) and attack Reflex 8 instead of 12. This also explains Fortitude 10 on every ship.
4. The vehicle sheet reads stored `system.reflexDefense` first (vehicle-context-builder.js:410, 539), so it keeps showing 12. This is the sheet/attack split.
5. Adjacent, same mechanism, not in scope: computeAll also emits hp, initiative, bab, skills, speed for vehicles. Record only; DT precedent test `tests/derived-calculator-vehicle-dt-skip.test.mjs`.

### Proposed fix options (nothing applied)
- A (unprotected, smallest): in base-actor.js `_computeDerivedAsync`, for `this.type === 'vehicle'` drop `system.derived.defenses` (and, if the owner agrees, other vehicle-owned keys) from `updates` before `applyDerivedSnapshot`. Engineering decision only, no rules content. Residual risk: character-pass flags/provenance for vehicles unused today.
- B (protected, matches DT precedent): gate the defense assignment in derived-calculator.js for vehicles. Needs a protected amendment (AMEND) plus re-hash.
- Recommended engineering path: A, then regression via the probe promoted to a `tests/*.test.mjs`. No amendment needed. If the owner prefers the calculator to own the skip, B.

### Regression plan
Promote `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs` to `tests/vehicle-derived-defense-async-merge.test.mjs` after the fix. Add: characters unchanged (defenses still replaced), vehicle with published origin keeps printed values, installed-effect Reflex (getEffectiveVehicleDerived) reaches `getTargetDefenseValue`, mine/ion-bomb readers see 12. Live check stays with lifecycle-live-test-plan.

## FC-083

### Owners
- Stored SR authority (per calculator comment, Phase 3B): `actor.system.shields {value,max,rating}`; projected to `derived.shield` in derived-calculator.js:949-985 (protected). Consumer: ShieldMitigationResolver (protected, reads `derived.shield.current`). Depletion writer: damage-condition-orchestration.js:78-85 writes `system.shields.value` only when `derived.shield.stored === true` (protected).
- Item-side writer: InventoryEngine.toggleActivated (InventoryEngine.js:~198-215, unprotected) writes ITEM `system.currentSR` and `system.charges.current`. Armor Specialist talent actions (armor-talent-actions.js) also read/write item currentSR.
- The only item->actor carrier is the droid shieldGenerator hook (actor-hooks.js:233-246, 455-465) which writes actor `system.shields`. Nothing does this for armor-type personal energy shields.

### Failure mechanism (EX + SI)
The projection reads only actor `system.shields`, `system.shieldRating`, `system.currentSR`. A worn, activated shield item sets none of them. Probe: derived.shield undefined; resolver returns damageAfter 12, mitigated false. Even if absorbed, depletion would target actor `system.shields.value`, not the item's currentSR that the Gear tab and talent code display, so the two states would drift.

### Options (engineering; the choice of state owner is architectural, rules content unchanged)
- A (protected, amendment): derived-calculator.js shield block also reads active shield items on the actor (via resolveArmorData/isEnergyShieldItem, same predicate as armor-talent-actions isActiveEnergyShield), sets `derived.shield` with a `source: item` marker and item id; orchestration depletion writes item currentSR through ActorEngine.updateOwnedItems when the marker is item. Needs amendments to both protected files.
- B (unprotected): InventoryEngine.toggleActivated / equip / unequip mirrors rating and current into actor `system.shields` through ActorEngine, like the droid hook. No protected edit, but two stores (item currentSR and actor shields.value) must be kept in sync with the talent recharge and depletion paths. Higher drift risk.
- Reuse: existing "highest only" behavior in the resolver comment is not changed here.

### Regression plan
Promote the fc-083 probe to `tests/personal-shield-item-projection.test.mjs`: activated shield absorbs; deactivated or zero charges does not; unequipped does not; depletion persists to the owning store; droid generator path unchanged; the existing shield-mitigation-resolver-authority test unchanged. Also lift FC-026 before any live test (Gear panel blank when worn, per audit).

## Probes (executed, currently failing by design)
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs`
- `tests/pending-defects/fc-083-personal-shield-item-projection.probe.mjs`
Run with `node <file>`; each exits non-zero with an assertion message while the defect exists. They sit outside `tests/*.test.mjs`, which run-rolling-tests.mjs discovers (readdir non-recursive, `.test.mjs` suffix), so the rolling suite is unaffected; KNOWN_EXCLUDED_TESTS is empty by repo convention so no exclusion was added.

## Protected-boundary check
Changed files: this document and the two probes only. None is in protected globs or the hashed list.
Dependencies on protected files: FC-083 option A (derived-calculator.js, damage-condition-orchestration.js); FC-078 option B (derived-calculator.js).

## Proposed register entries (not applied; register not edited)
1. DECISION-PROPOSAL (engineering/architecture, not rules): Which authority owns personal-shield SR state: item (currentSR) projected into derived.shield (A) or actor system.shields mirrored from items (B)? Decision authority: project owner. Recommended ruling: none.
2. RULES QUESTIONS (DEFERRED_RULES_REVIEW; do not implement until ruled): (a) Does an activated personal energy shield apply to all damage types or only some (resolver currently ignores type; the audit's "12 energy damage" fixture does not settle it)? (b) What counts as active: equipped, activated flag, or charges (armor-talent-actions treats equipped OR activated OR currentSR>0 as active)? (c) With several shields or a shield plus a droid generator, is highest-only the ruling (resolver comment says so; source page needs confirmation). Source book/page not verified in this investigation.
3. ENGINEERING (no rules): approve option A in base-actor.js for FC-078, and whether other vehicle-owned keys (hp, initiative, bab, speed) should be protected from the async merge in the same change.
