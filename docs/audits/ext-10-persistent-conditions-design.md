# EXT-10 (persistent Condition Track conditions) — design, migration protocol and specification

Status: DESIGN FOR OWNER REVIEW, reconciled against `main` at 10a00fde3 (2026-12-15). No code, data, protected file or manifest is changed by this document. Carried over from PR #1202 (superseded; see `engine-contract-extension-disposition.md`); it replaces the EXT-10 section of the earlier wave-3 proposal. Implementation stays held until the owner approves the schema and migration protocol. **Amendment id:** the provisional `P5C-RATCHET-AMEND-11` reserved for EXT-10 was later used by the weapon-proficiency gate (#1213). Other drafts hold provisional ids (AMEND-15, 16 and 17 for the A3, species Part A and ECG-003 Part B drafts), so this design claims no number; the owner assigns the final id at authorization.

Evidence labels: **CORE** = Core Rulebook text the owner verified against the printed book (Persistent Conditions, p.149; Endurance, Treat Injury); **OCR** = searchable TXT of the other books (line references are to `All Books_djvu.txt`), which the project treats as discovery material that must be verified against the printed page before certification.

## 1. Owner decisions incorporated
Individual persistent-condition records; `persistentSteps` keeps its house-rule meaning; the four-value `removal.kind` is dropped; source-specific removal conditions; manual adjudication when a requirement cannot be evaluated; legacy `persistent: true` stays effective until explicitly cleared or migrated; migration atomic and idempotent; every reader and writer audited; removing one record preserves every other; removing the persistent designation never moves the Condition Track; other ways of improving the track keep working; Indomitable (AUD-RQ-TAL-001) and Shake It Off (AUD-RQ-FEA-015) rulings stay unresolved.

## 2. What the printed rules establish (CORE p.149)
- While a condition is persistent you cannot use the Recover action and you regain no hit points from natural healing.
- Once the persistent condition is removed by satisfying the requirements in its description, you can move up the track and heal normally. The removal itself does not move you up.
- Persistent conditions do not stop other ways of moving up the track (example printed: an unconscious creature that makes the Constitution check to regain consciousness still moves +1 step).
- With several persistent conditions you must satisfy the requirements for removing ALL of them before you can move up the track.

## 3. Inventory of printed removal requirements
Every row is a distinct requirement shape the model must express. "Eval" is how a first version can handle it: AUTO (engine has the inputs), DECLARED (player/GM states that it happened, per the hybrid adjudication policy), MANUAL (resolved at the table).

| # | Source (book) | Printed removal requirement | Shape | Eval |
|---|---|---|---|---|
| 1 | Endurance: Force March (Core) | "only remove this persistent condition by resting for 8 hours" | rest, fixed duration | DECLARED (rest event) |
| 2 | Endurance: Ignore Hunger (Core) | "only remove ... by eating a nutritious meal" | food | DECLARED |
| 3 | Endurance: Ignore Thirst (Core) | "only remove ... by drinking at least 1 liter of water", scaled by size (x10 per size above Medium, /10 below) | water, size-scaled quantity | DECLARED (quantity shown) |
| 4 | Endurance: Run (Core) | "resting for the same length of time that you [ran]; ... you can only move your speed" | rest, duration = activity duration, movement-limited | DECLARED with duration from the record |
| 5 | Endurance: Sleep in Armor (Core) | "sleeping for 8 hours" | rest, fixed duration | DECLARED |
| 6 | Endurance: Swim/Tread Water (Core) | "resting (not swimming or treading water) for the same length of time that you were swimming" | rest, duration = activity duration | DECLARED |
| 7 | Treat Injury: Treat Disease / Poison / Radiation (Core) | treated successfully against the hazard's DC; "no longer suffers any ill effects (including persistent conditions ...)" | treatment, DC from the hazard | AUTO if the treat check is a Skill Engine result, else DECLARED |
| 8 | Disease (Core p.254 text, OCR 25618) | "cannot be removed until the disease is cured ... or until the disease fails its attack roll against you twice" | treatment OR counted event | DECLARED (counter) |
| 9 | Radiation, other (OCR 25916) | "cannot be removed without a DC 20 Treat Injury check, or after eight hours, whichever comes first" | treatment OR elapsed time | DECLARED |
| 10 | Zero-gravity exposure (OCR 25940) | not removable unless the character spends "at least ..." (text truncated by OCR; verify on page) | time in normal gravity | MANUAL until verified |
| 11 | Failed Constitution check to regain consciousness (Core p.149 / OCR 14866) | persistent injury; a successful check later still moves +1 step | alternate track improvement | n/a: shows requirement 'other ways still work' |
| 12 | Wookiee rage, Rakata rage and the Force Unleashed rage (Core, Threats; OCR 3457, 35363, 81290) | "persist until the Wookiee takes at least 10 minutes" / "until you take at least 20 minutes to recuperate" (remaining wording to be read from the page) | rest/recuperation, duration differs by source | DECLARED |
| 13 | Surgery-gated conditions (KOTOR CG OCR 38426: DC 20 Treat Injury surgery; Clone Wars OCR 60738: surgery for living beings or repairs for droids, objects, vehicles) | surgery or repairs, by target type | treatment/repair, target-type dependent | DECLARED |
| 14 | Treat Injury DC 15 or rest 8 hours (KOTOR CG OCR 39328) | "removed with a DC 15 Treat Injury check or by resting for 8 hours" | treatment OR rest | DECLARED |
| 15 | Legacy: surgery or 8 hours of rest (OCR 119587); dark transfer rest 8 hours (OCR 120072) | alternative removal paths | OR of rest and treatment | DECLARED |
| 16 | Death sticks (OCR 120397) | "can only be removed by the death stick" | consumable item | MANUAL |
| 17 | Bio-implant rejection (OCR 121204) | "8 hours of uninterrupted rest" | rest, interrupted-sensitive | DECLARED |
| 18 | Hotwiring / power surge (droid talents, OCR 81974, 81994) | "until you receive repairs (repair droid application of Mechanics)" | repair | DECLARED |
| 19 | Vehicle hit/ion effects (OCR 102036) | "can be removed only if the vehicle receives repairs" | repair | DECLARED |
| 20 | Talent costs (OCR 85665) | "removed by resting for 1 minute" | rest, short duration | DECLARED |
| 21 | Units (Scavenger's Guide OCR 64425) | "The persistent condition cannot be removed from the unit." | not removable | n/a (no removal) |
| 22 | Maintenance neglect (OCR 124325) | -1 persistent step per day without maintenance (removal not stated in the extract) | repair/maintenance | MANUAL until verified |

Rows marked "verify" are OCR extracts; the exact printed wording and page must be confirmed before a record is certified. Nothing here chooses a ruling: where text is ambiguous (rows 10, 22) the record stays MANUAL.

## 4. Revised data model
New optional array `system.conditionTrack.persistentConditions` (one record per source; additive, absent on every existing actor):
```
{ id,                       // stable per application
  source: { kind, identity, name },   // kind is an open catalogue: 'poison' | 'disease' | 'radiation' | 'endurance' | 'species-trait' | 'talent' | 'damage' | 'other' | 'legacy'
  stepsImposed,             // informational only: what the source did to the track at application time
  appliedAt, appliedBy,     // time, actor id/execution id
  removal: {
    mode: 'any' | 'all',    // 'any' = alternatives (rows 9, 14, 15); 'all' = every requirement (rows 1-6 once; item 17 "furthermore")
    requirements: [ { id, kind, params, printed, eval: 'auto'|'declared'|'manual', satisfiedAt: null|{at, by, how} } ]
  } }
```
- `requirement.kind` is an OPEN catalogue (`rest`, `treatment`, `food`, `water`, `repair`, `surgery`, `elapsed-time`, `counted-event`, `item`, `recuperate`, ...), each with its own params (duration, DC, quantity, size scaling) and `printed` text. An unknown kind is MANUAL and still removable by the GM; nothing is lossy.
- Removing a record is the only way it stops counting. `satisfiedAt` on every requirement of an 'all' record, or on any one of an 'any' record, makes the record removable; satisfaction by itself changes nothing else.
- The Condition Track position `system.conditionTrack.current` and `persistentSteps` (the house-rule cap, `persistentDTPenalty`) are never read or written by this model. Removing a record does NOT improve the track; it only stops that source blocking the Recover action and natural healing. Whether anything moves the track afterwards is the existing, separate decision (Recover action, rest rules, Treat Injury, a talent).
- Effective persistence is derived, never stored twice: `isConditionPersistent(actor)` = legacy boolean `persistent === true` OR any record present. All readers move to this one helper.

## 5. Legacy and migration protocol
1. Phase 1 (additive, no migration): add the array, the helper `scripts/engine/conditions/persistent-conditions.js` (outside protected globs) and the mutation functions routed through ActorEngine (`addPersistentCondition`, `satisfyRequirement`, `removePersistentCondition`). The stored boolean stays exactly as today. Adding or removing a record NEVER writes the boolean, and the boolean's writers never touch the array. An actor with `persistent: true` and no records stays persistent until someone explicitly clears it (the existing sheet toggle keeps its meaning and still zeroes `persistentSteps` when turned off).
2. Phase 2: move readers to the helper (list in section 6). Behavior is identical for every existing actor because the helper returns the boolean when the array is empty.
3. Phase 3: convert writers one at a time to add a record with its printed requirement (poison-engine.js first, it already tracks `persistentConditionSource` and `flags.foundryvtt-swse.conditionTrack.poisonSources`). A converted writer may keep setting the boolean during the transition only if its removal path clears exactly its own record and the boolean is cleared only when no other record and no legacy marker remains; the safer form is that a converted writer stops touching the boolean entirely.
4. Optional explicit migration action (GM/owner initiated, never automatic, never on prepareData): `migrateLegacyPersistent(actor)` converts a bare `persistent: true` into one record `{ source.kind: 'legacy', removal: { mode: 'any', requirements: [ { kind: 'manual' } ] } }` and clears the boolean in the SAME ActorEngine update. Idempotent: a second call finds the `legacy` record and writes nothing. If the update fails nothing changed (single write). It cannot make a persistent actor non-persistent and cannot drop another record.
5. Rollback: the array is additive, so removing the code leaves the boolean path working. A migrated actor would then show persistence only through the array; for that reason step 4 is optional and held until step 2 is live and tested.

## 6. Audit of every reader and writer (static, this branch)
Writers of the boolean: `setConditionPersistentImpl` (ActorEngine; off also zeroes `persistentSteps`); damage orchestration (`conditionPersistent` from threshold results; Edge of Exhaustion trade); `ConditionEngine.setPersistent`; `threshold-engine` (persistence after threshold shifts); `combat-target-effect-adapter`; `grapple-feat-actions` (Slammer); `lightsaber-talent-actions` (Severing Strike writes the boolean directly through `updateActor`); `rage-engine` (writes the boolean and a note flag; also `flags.rageAftereffectActive`); `scripts/engine/poison/poison-engine.js` (`setPersistent(false)` when its own source list empties); the sheet checkbox (`character-like-sheet.js`, `condition-track.js`, `form.js`); `BaseActor.setConditionTrackPersistent`.
Writers of `persistentSteps`: `incrementPersistentConditionStepsImpl` and the threshold engine's house-rule cap (`persistentDTPenalty`); meaning unchanged.
Readers: `recoverConditionStepImpl` (blocks Recover), `ConditionEngine` (`canImprove`), `combat-automation.js` Recover warning, `condition-track-feat-actions.js` (`isPersistentCondition`, `ignorePersistent` option), `effect-card-utils.isPersistentCondition` (also reads `rageAftereffectActive` and `derived.damage.conditionPersistent`), `condition-track-adapter.js`, `poison-effect-adapter.js` (text), `PanelContextBuilder`, `gm-combat-recovery-service.js` (surgery option "removes persistent condition metadata"), `GMCampaignContextService`, `hp-condition-panel` templates, `BaseActor` derived `derived.damage.conditionPersistent`. **Three different persistence representations exist today** (the boolean, `rageAftereffectActive`, derived `conditionPersistent`); the helper must be the single answer, and the rage flag is migrated into a record in Phase 3, not silently merged.
Natural-healing / rest: no code path was found that withholds natural healing for persistent conditions (rest handling lives in the GM recovery tools); that is a separate, rules-clear gap (CORE p.149) to schedule after Phase 2.
Alternate improvement: Constitution-check recovery and other non-Recover improvements go through `applyConditionShift`, which does not read the flag; they keep working and are covered by a regression spec.

## 7. Failure-first specification (owner review before any code)
`tests/contract-gap-specs/ext10-persistent-conditions.spec.mjs` is carried with this document. It describes the proposed helper API and fails today at import. It pins: (1) legacy boolean stays persistent and is untouched by adding or removing records; (2) removing one record preserves the others and the legacy marker; (3) removing the last record does not change `conditionTrack.current` or `persistentSteps`; (4) several records: all must be satisfied (printed); (5) 'any' vs 'all' modes; (6) manual requirements are removable only by an explicit GM action and never by evaluation; (7) Recover refused while any record or the boolean exists; (8) a +1 step from an alternate source still applies while persistent; (9) migration is atomic, idempotent and never drops a record; (10) records survive reload (serializable) and unknown requirement kinds degrade to manual.

## 8. Open items for the owner
- Approve or amend the record shape (section 4), the Phase 1 to 4 protocol (section 5) and the open requirement catalogue.
- Confirm whether the zero-gravity (row 10) and maintenance (row 22) extracts should be verified against the printed pages before records are written for them.
- Indomitable (AUD-RQ-TAL-001) and Shake It Off (AUD-RQ-FEA-015) remain `DEFERRED_RULES_REVIEW`; this design does not choose between their options.
- Protected files touched at implementation: `damage-condition-orchestration.js` (and possibly `ConditionEngine.js`, `threshold-engine.js`, `combat/**` readers), under its own amendment (id assigned by the owner; see the status line), one governance PR.

## 9. Reconciliation against main (2026-12-15)
- Every file and function named in section 6 still exists on `main` (checked by path and symbol search). `damage-condition-orchestration.js` now also carries the EXT-7 rider hook and the EXT-9 `hp.bonus` removal (one exception, citing AMEND-10); EXT-10 would be a third change in that file, so its amendment must reconcile the single per-path exception reason.
- `scripts/engine/conditions/persistent-conditions.js` does not exist on `main`; no `persistentConditions` field is read or written anywhere in `scripts/`.
- AUD-RQ-TAL-001 (Indomitable) and AUD-RQ-FEA-015 (Shake It Off) are still open in `swse-rules-decisions-pending.md`; this design still does not choose between their options.
- The 2026-12-15 owner review lists the persistent-condition model as remaining design work, not an approved implementation.
- Re-checked after the #1201 merge (`main` 10a00fde3): the same files and symbols exist and no `persistentConditions` field is used in `scripts/`. The owner's 2026-12-15 Amendment A (route rider Condition Track movement through `ActorEngine.applyConditionShift`, implant-aware) concerns how steps move, not persistence; it touches `combat-target-effect-adapter.js`, which this design also lists as a writer of the persistent boolean, so the two amendments must be sequenced to avoid colliding manifest exceptions.
