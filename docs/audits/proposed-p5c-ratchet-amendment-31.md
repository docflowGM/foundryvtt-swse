# P5C-RATCHET-AMEND-31: size-dependent operations refuse when the actor has no recorded size (FC-028 / FC-144, droid draft C, first slice)

Owner approval: Doc, 2026-12-29 ("DROID DRAFT C — APPROVED TO IMPLEMENT: strict fail-closed semantics for every operation that genuinely depends on size ... Do not silently assume Medium or substitute a zero size modifier. Do not prohibit size-independent actions. An incomplete roll may be presented for explicit GM adjudication, but never as an authoritative completed mechanical result. Minimize the protected-file changes, use the existing canonical size resolver, and prepare production-path regression tests."). Code-owner review, label and merge approval stay with Doc. Independent of AMEND-30 (draft B) and of 26-29. Evidence: source inspection and executed offline tests; no FOUNDRY_TESTED claim.

## 1. What this slice changes (seven protected files)
One strict reader: `resolveActorSizeOrNull(actor)` in `combat-stat-rules.js` (nine published sizes or null; reads `system.size`, `actor.size`, `traits.size`, `droidSystems.size`, `droidSize`). The recorded size of a droid after a GM override is `system.size`, so an override works with no further plumbing.

| Operation | File | With no recorded size |
|---|---|---|
| Grapple (initiate and existing-grapple checks) | `grapple-legality-engine.js` | `validateSize` hard-refuses with the Size Unresolved reason; `sizeDelta` is null. Covers attemptGrab, grappleCheck, pin and the maneuvers (all call validateInitiate/validateExistingGrapple). |
| Unarmed damage | `unarmed-attack-helper.js` | No damage row: damage is null, no virtual unarmed weapon, no attack context. Sheets already tolerate a null unarmed attack. |
| Dual wielding light-weapon check | `dual-wield-combat-shape-resolver.js`, `combat-stat-rules.js` | The descriptor authority is given no wielder size (null) instead of 'medium', so a weapon cannot qualify as light by size. |
| Weapon sizing (light / two-handed by size) | `weapon-branch-resolver.js`, `combat-utils.js` | The size comparison is not made; the explicit flags and name evidence are the only evidence left. |
| Damage threshold check | `threshold-engine.js` | `evaluateThreshold` makes no check and applies no condition-track shift for a non-vehicle target with no recorded size; the result carries `sizeUnresolved: true` and the GM is told. Vehicles unchanged. |
| Flanking house rule (unprotected) | `houserule-flanking.js` | An unresolved target is not flanked and the GM is told; unknown sizes are never "the same size". |

## 2. Not changed here (part 2, needs its own design and sequencing)
- **Derived values**: Reflex size modifier (`defense-calculator.js`), damage-threshold size bonus and grapple size modifier (`derived-calculator.js`) still add 0 for an unknown size. A strict result needs a data contract (an `unresolved` marker on the derived record, `null` DT, and about 40 DT consumers: sheets, threshold engine, tooltips). The wave's AMEND-28 also edits `derived-calculator.js`, so this is sequenced after it merges. Until then those displayed numbers are provisional for an unsized actor and must not be read as authoritative.
- `scale-engine.js:57` (character vs starship scale), `combat-option-resolver.js:221` (a rule's own weapon-size option, not an actor size): same part 2.
- `swse-combat.js:93` reads a vehicle's size, left out.
- A size-less ordinary ranged attack is not refused: attack rolls do not depend on the attacker's size (the Doc ruling keeps size-independent actions available).
- Pre-existing, noted: the flanking 'mediumOrSmaller' list is `tiny, small, medium` and omits fine and diminutive.

## 3. Tests (production modules): `tests/droid-size-amend-c-size-readers.test.mjs`
6 cases; all 6 fail on main, all pass here. Existing grapple, unarmed and combat-stat suites pass unchanged.

## 4. Consumers affected
Grapple actions, the Unarmed Strike entry on character and droid sheets, dual-wield eligibility, light and two-handed classification, the flanking house rule. Sized actors behave as before.

## 5. Governance
Seven exception entries (new, previous = baseline hash), approvalRef AMEND-31, label `phase-5c-ratchet-baseline-update` and code-owner review by Doc, separate merge approval. No overlap with the wave's amendments 27-29 files (`derived-calculator.js` is deliberately left for part 2).

## 6. Finding: the flanking house rule is not wired in
`scripts/houserules/houserule-flanking.js` (FlankingMechanics) is dead today, for three separate reasons:
1. Its only importer is `houserule-mechanics.js` (HouseruleMechanics), which nothing imports or initializes.
2. Even if initialized, `Hooks.on('preRollAttack', (actor, target, roll) => ...)` never fires: the attack pipeline calls `swse.preRollAttack` through `callPreRollHook` with a single context object, and `roll.addBonus` is not that object's API.
3. The `flankingEnabled` setting and its UI are live, but the only flanking an attack actually receives comes from `enhanced-combat-system.js`, which adds a flat +2 whenever its own `_checkFlanking` says so, without consulting `CombatRules.flankingEnabled()`.
Wiring it up would mean choosing ONE flanking authority (route the attack through CombatRules and one resolver rather than two), reading the `flankingBonus` setting variants, and deciding how the table declares flanking without a canvas (hybrid policy). That is a design decision, not done here. The section 1 change in this file is correct but inert until then. Per the orphan-preservation policy the module is neither deleted nor reconnected.
