# DRAFT protected-contract amendment: personal energy shield item projection, energy-only mitigation and SR degradation (FC-083)

Wave 20 round 2, agent b01. Branch `claude/wave20r2-b01`, base main `39fc9f50`. **Documentation and pending tests only. No production file changed. Not approved; implementation needs the project owner's approval of this amendment (and a governance id).** Evidence labels: SI = source inspection, EX = executed offline test (Foundry shim, production code). No FOUNDRY_TESTED claim.

Inputs copied into this branch (read-only evidence): `fc083-personal-shield-source-review.md`, `fc083-shield-rules-decision-package.md`, `agent19-vehicle-defense-shields.md`, probe `tests/pending-defects/fc-083-personal-shield-item-projection.probe.mjs`.

## 0. Governance id

Highest id on main is `P5C-RATCHET-AMEND-25`; the FC-001 final draft provisionally takes `-26`. This amendment is provisionally `P5C-RATCHET-AMEND-27` (Doc assigns at approval).

## 1. Rulings this implements (owner, 2026-12-29, already recorded)

- **SHIELD-RQ-001.** A personal energy shield loses 5 SR when qualifying damage EXCEEDS current SR. Compared before shield mitigation. DR after SR. SR never below 0. Table: 10 vs SR10 -> 0 passes, SR 10; 15/10 -> 5, SR 5; 8/10 -> 0, SR 10; 20/15 -> 5, SR 10; 30/5 -> 25, SR 0. The droid shield generator keeps its separate "equal to or greater" rule. Shieldbuster exceptions retained. The resolver's global threshold is NOT changed.
- **SHIELD-RQ-002.** Only damage explicitly classified energy (sonic included, KOTOR CG) is stopped. Ion, fire, cold, acid, electricity, force are not energy by name. Non-energy bypasses SR entirely. Use the existing canonical damage classification and damage-packet authorities; no second registry. Mixed damage: only separable energy components; otherwise record for adjudication; no invented formula.
- NOT implemented, still `DEFERRED_RULES_REVIEW`: SHIELD-RQ-003 (multiple SR sources), -004 (recharge and restoring charges), -005 (equipment bonus).

## 2. Finding status on main: OPEN (EX)

The probe fails on main: a worn, activated shield item is never projected into `derived.shield`, so nothing absorbs. Re-confirmed by the new tests (section 7). Already present on main and NOT to be rebuilt (EX, tests A1-A4, P1-P4 pass): swift-action activation with action-economy rollback, equip-before-activate, charge check and spend, `currentSR` set to max on activation, active-only ACP / Max Dex / -5 Reflex / no Dex to Reflex (`armor-usage-resolver.js`, `DefenseCalculator`), no speed penalty, pack data carrying class by rating (light 5/10, medium 15/20, heavy 25/30).

Findings that differ from the earlier docs:
1. `expandDamageTypeAliases` (damage-type-rules.js:162) expands fire, cold, electricity, acid, sonic, ion and stun to also match `energy`. The shield qualification MUST NOT use `expandDamageTypeAliases`, `hasDamageType` or `damageTypesMatch` (all alias-expanding). It uses `normalizeDamageTypeKey` of a component's declared type only (existing authority), accepting exactly `energy` and `sonic`. Note `normalizeDamageTypeKey` itself maps `blaster`, `laser`, `lightsaber`, `lightsaber`-containing names to `energy`. That is the canonical normalizer's existing behavior for explicit declared strings; it is reused, not extended. Owner may wish to confirm that "explicitly classified" includes those normalizer aliases (question Q1).
2. The existing test `tests/energy-shield-defense-and-activation-authority.test.mjs` section 5 asserts that re-activation consumes a second charge. Once-per-encounter contradicts that assertion; the amendment's implementation PR must update that test (not weaken it: it keeps asserting the activation cycle across encounters).
3. `armor-talent-actions.js` `isActiveEnergyShield` treats `equipped` alone as active; `resolveArmorData().activated` treats `system.active` or `currentSR > 0` as active. Three notions of "active". The slice uses one predicate (section 3.2).
4. Droid generator `>=` threshold is not implemented anywhere on main (the shared resolver applies `>`). The owner says the generator "keeps" its rule; on main it behaves as `>`. Test G3 pins today's behavior. Implementing `>=` for generators is out of this slice (question Q2).

## 3. Ownership model

| Datum | Owner | Writer |
|---|---|---|
| max SR, class, charge capacity | the shield item (`system.shieldRating`, `system.armorProficiencyRequired`, `system.charges.max`) | item data / item sheet only |
| activated, current SR, remaining charges | the shield item (`system.activated`, `system.currentSR`, `system.charges.current`) | `InventoryEngine.setActivated` / depletion write-back, both via `ActorEngine.updateOwnedItems` |
| once-per-encounter marker | the shield item, proposed `system.activation.encounterId` (combat id when activated in a started combat) | `InventoryEngine.setActivated` in the same single update |
| actor effective SR | `system.derived.shield`, a READ-ONLY derived projection; the actor has no editable personal-SR field | `DerivedCalculator` only |

The actor's stored `system.shields` stays the authority for the droid generator and other non-item sources. No new `system.*` SR field is added to the actor.

### 3.1 Projection contract (derived.shield)
For a character-like actor with exactly one worn, active, charged shield item and no other SR source:
`derived.shield = { current: item.currentSR, max: item.shieldRating, source: item.name, kind: 'personal-item', itemId, stored: false, qualifying: ['energy','sonic'] }`.
`stored: false` keeps the existing `system.shields.value` write-back from firing. With no qualifying item the block is unchanged.

### 3.2 Single "active" predicate
Active = `isEnergyShieldItem && isArmorItemEquipped && resolveArmorData(item).activated`. Current SR 0 (depleted) projects nothing. Remaining charges do not gate absorption (a charge is spent at activation, not per hit). Armor Specialist `isActiveEnergyShield` is aligned to the same predicate in its own (unprotected) file.

### 3.3 Unsupported combinations (SHIELD-RQ-003 unresolved)
Two or more active item shields, or an active item shield together with an actor-level stored SR (droid generator, `system.shieldRating`, `system.currentSR`), project `derived.shield = { current: 0, max: 0, adjudication: { required: true, reason: 'multiple-sr-sources', sources: [...] } }`. Nothing absorbs automatically, no highest-only and no sum. The UI shows a GM prompt. This is deliberately conservative and carries no rules content; it expires when RQ-003 is ruled.

### 3.4 Not implemented (by instruction)
Recharge and charge restoration (RQ-004), Shield Expert, Field Detection, the equipment bonus (RQ-005; `resolveArmorData` already zeroes shield reflex/fort bonuses), the Shield Gauntlet (Rebellion Era device with no SR; activation is already refused for SR 0), automatic charge replenishment.

## 4. Exact change list

### 4.1 Unprotected files (no amendment needed)
- NEW `scripts/items/personal-shield-projection.js`: pure helper `projectPersonalShield(actor)` returning `{ status: 'none' | 'single' | 'conflict', shield }` (3.1, 3.3). Uses `armor-data-resolver` only.
- `scripts/engine/inventory/InventoryEngine.js` `setActivated`: refuse activation when `item.system.activation.encounterId === game.combat.id` for a started combat (`reason: 'already-activated-this-encounter'`); write the marker in the same `updateOwnedItems` patch as `activated/currentSR/charges`. Out of combat no marker is written and no restriction applies (question Q3). Deactivation unchanged.
- `scripts/items/armor-data-resolver.js`: when a shield item states no `armorProficiencyRequired`, derive class from the published bands only (SR 5 and 10 light, 15 and 20 medium, 25 and above heavy); any other rating stays "not established" (no class inferred; GM prompt). Pack items already carry the class, so this only covers custom items (tests C-15..C-30).
- `scripts/engine/talent/armor-talent-actions.js`: use the shared predicate (3.2). No talent behavior change (Shield Expert stays as is; talents paused).
- Sheet/Gear panel: show active/inactive, current/max SR, charges, encounter-used state, and the adjudication notice. Display only; reads `derived.shield`.

### 4.2 Protected files (amendment text)
Amendment text, per file; nothing else in the file changes.

1. **`scripts/actors/derived/derived-calculator.js`** (shield block, lines ~957-985). Before the existing actor-level projection, call `projectPersonalShield(actor)`. `single`: write the 3.1 object and skip the actor-level projection. `conflict`: write the 3.3 object. `none`: the existing code runs unchanged. Vehicles remain excluded.
2. **`scripts/engine/combat/resolvers/shield-mitigation-resolver.js`** `resolve`. Keep the pure `>`-degradation, `Math.max(0, ...)` floor and shieldbuster 10 exactly as written. Add: (a) read `derived.shield.adjudication`; if present return the empty result plus `adjudication`. (b) when `derived.shield.kind === 'personal-item'`, compute `qualifying` damage from the packet's components (declared type via `normalizeDamageTypeKey` in {`energy`,`sonic`}); apply SR and the existing degradation test to the qualifying amount only; non-qualifying amount is returned as `bypassed`. A component list is separable when every component has exactly one declared type; a component declaring several types (or an unclassified type) is not separable: it is bypassed (not favorable) and the result carries `adjudication: { required: true, reason: 'mixed-or-unclassified-damage' }`. (c) generator, vehicle and stored shields (`kind` absent) take the unchanged path. Return shape gains `shieldKind`, `qualifyingDamage`, `bypassedDamage`, `adjudication`; existing keys keep meaning.
3. **`scripts/engine/combat/damage-mitigation-manager.js`** stage 1 and **`damage-component-mitigation.js`** `resolveComponentMitigation`: pass the component list / damage types into the resolver `context` (already carried as `context.damageComponents`, `damageTypes`); in the component path distribute `srApplied` only over qualifying components (`distributeReduction` gains a component filter); copy `adjudication` into `shield` and the breakdown. Stage order (SR -> immunity -> DR -> temp HP) and the lightsaber DR bypass are untouched.
4. **`scripts/governance/actor-engine/damage-condition-orchestration.js`** (SR write-back, lines ~76-85). Keep the `stored === true` branch. Add: when `derived.shield.kind === 'personal-item'` and `degraded > 0`, write the item's `system.currentSR = remaining` through `ActorEngine.updateOwnedItems` (same engine, same call after the HP update). Failure of the item write is logged and surfaced; HP is not rolled back (the failure direction favors the target by one missed degradation, recorded as limitation L1).

No change to `actor-engine.js`, `damage-type-rules.js`, `canonical-damage-packet.js` or `defense-calculator.js`.

### 4.3 Re-hash list (baseline `protected-combat-contracts.json`; exceptions entries with `previousApprovalRef` and the new sha256)
- `scripts/actors/derived/derived-calculator.js` (`186da9f0...`)
- `scripts/engine/combat/resolvers/shield-mitigation-resolver.js` (`3f8927fc...`)
- `scripts/engine/combat/damage-mitigation-manager.js` (`3a1b5c04...`)
- `scripts/engine/combat/damage-component-mitigation.js` (`037c79b9...`)
- `scripts/governance/actor-engine/damage-condition-orchestration.js` (`9c8200e2...`)
Five hashed files. `personal-shield-projection.js` is new and unprotected (outside every protected glob). Interface-inventory entries for the resolver's return shape and `resolve` signature are updated in the same PR.

## 5. Impact analysis

| Area | Impact |
|---|---|
| Droid generator | `kind` absent, `stored: true`: identical path. Tests G1-G3 pin projection, absorption (including non-energy, since the energy-only rule is stated for personal shields only; Q2) and today's `>` behavior. A droid wearing an item shield AND a generator becomes a flagged conflict (G4, X1). |
| Vehicle shields | Vehicles stay excluded from projection (V1). Shieldbuster logic untouched. Starship `enhanced-shields.js` untouched. |
| Armor Specialist talents (`armor-talent-actions.js`) | Read/write item `currentSR`, which is now the single authority; predicate aligned; recharge amounts and flags unchanged. A recharge raises item current SR, so the projection follows. |
| `InventoryEngine.toggleActivated` | Gains the encounter gate; existing section-5 test of the energy-shield suite must be updated to span two encounters. |
| `ShieldMitigationResolver` | Additive; generic threshold unchanged (pin tests T-res-*). |
| `DerivedCalculator` shield block | Item-first, otherwise unchanged. Async-pass only (same pass as the probe). |
| Defense/ACP | Unchanged (existing authority). Only the class-by-rating default is added to `armor-data-resolver`. |
| Immunity/resistance adapter | `immunity-resistance-adapter.js` also reads actor `system.shields`; unchanged. |

## 6. What the first slice supports vs needs GM adjudication

Supported: item-owned max SR/class/charges; swift activation; active/inactive; current vs max SR; one charge per activation; once per encounter; energy and sonic absorbed; all other typed or untyped damage bypasses; SR degrades per RQ-001 table; DR after SR; floor 0; shieldbuster; lightsaber reduced by SR and ignoring DR; published proficiency penalties only while active; depletion persisted to the item.

Needs GM adjudication (flagged, nothing absorbed automatically): more than one SR source; a damage component declaring several types or an unclassified type against a personal shield; a shield rating outside the published class bands (no class inferred); out-of-combat once-per-encounter handling (Q3); charge restoration and recharge (RQ-004: the GM edits the item's charges by hand; nothing auto-replenishes); equipment bonus (RQ-005: not applied).

## 7. Failing-first behavioral tests (EX)

Location: `tests/pending-defects/wave20/fc083/` (not `tests/*.test.mjs`; the rolling suite does not discover them; no executable `.mjs` under `docs/`). Harness `_harness.mjs` imports production `DerivedCalculator`, `applyDerivedSnapshot`, `DefenseCalculator`, `ShieldMitigationResolver`, `DamageMitigationManager`, `InventoryEngine`, `ActorEngine`, `ActionEconomyConsumption` via the shim; only `ActorEngine.updateOwnedItems` and `ActionEconomyConsumption.spend` are stubbed (the same stub the existing toggle test uses). Run: `node tests/pending-defects/wave20/fc083/<file>.mjs` (exit 1 while any case fails). Results on main `39fc9f50`:

| File | Pass | Fail |
|---|---|---|
| `01-activation-and-state.mjs` | 9 | 3 |
| `02-mitigation.mjs` | 5 | 26 |
| `03-proficiency-droid-vehicle-combos.mjs` | 10 | 9 |
| total | 24 | 38 |

**Failing on main, with cause**
- A5 (once per encounter): `toggleActivated` re-activates and spends a second charge in the same combat; no encounter marker exists.
- A7, A8, T-item-* (5 table rows), T-floor, T-sb, E-energy, E-sonic, N-* (9), D1, D2, L1, U1, P5, X3: root cause is the FC-083 defect: `derived.shield` is not projected from the item (the bypass, DR, lightsaber and floor cases carry a precondition so they cannot pass vacuously). They become meaningful assertions once the projection exists.
- M1-M3 (mixed damage): resolver is type-blind; also needs the `adjudication` field (name proposed, section 4.2.2).
- C-15, C-20, C-25, C-30: an item with no stated class defaults to `light`, so a light-only character incurs no penalty at SR 15-30 (custom items only; pack items state their class).
- G4, X1, X2: no conflict detection; the proposed `derived.shield.adjudication.required` flag is absent.

**Passing on main (guards that must stay green):** A1-A4 (swift cost, rollback on denied action, no charges, unequipped), A6, A9-A12 (inactive/unequipped/depleted absorb nothing; no editable actor SR), T-res-* (resolver table, threshold unchanged), P1-P4 (proficiency penalties only while active, ACP), C-5, C-10, G1-G3 (generator unchanged), V1 (vehicle).

Tests that cannot be written without a protected API, described instead:
- **Depletion persistence:** ActorEngine.applyDamage -> `damage-condition-orchestration` -> item `currentSR` write. It needs the full ActorEngine apply chain (hook/guard context, HP write, `DamageResolutionEngine`); to be added with the implementation, asserting the `updateOwnedItems` patch `{ _id, 'system.currentSR': remaining }` and no `system.shields.value` write for `kind: 'personal-item'`, and the existing `stored` path unchanged.
- **Component-path distribution** (`distributeReduction` over qualifying components only) beyond M1/M2's totals: needs the component breakdown shape, which the amendment defines.
- Encounter expiry on combat end (auto-deactivate) is not specified here (Q3).

The `adjudication` field name, `kind: 'personal-item'` and `reason: 'already-activated-this-encounter'` are proposals. Tests assert the field `shield.adjudication.required` / `derived.shield.adjudication.required` and `ok === false` only.

## 8. Rollback plan

Single revert of the implementation commit restores the five protected files and the three unprotected edits; the manifest exception entries are reverted with it. Data: the only new persisted datum is the item's `system.activation.encounterId` (optional, ignored by main); no migration, nothing to clean up. Item `currentSR`/`activated`/`charges` keep their existing meaning, so rolled-back code reads them unchanged. If only the write-back (4.2.4) misbehaves it can be disabled alone: projection with `stored:false` simply leaves item SR undepleted (favors the target) and the draft's L1 applies in reverse.

## 9. Limitations and owner questions

- L1: HP and item-SR depletion are two writes (no cross-document transaction).
- L2: out-of-combat shields have no encounter boundary.
- Q1 (ANSWERED by owner decision 2, items 3 and 6; verified against code 2026-12-29): `normalizeDamageTypeKey` (damage-type-rules.js) maps blaster, laser and lightsaber to `energy`, ion, stun, sonic, fire, cold, electricity and acid to their own keys. Blaster and laser therefore qualify through the canonical classification. Lightsaber is mapped to energy by the same canonical classification but is not named in the ruling; the draft treats it as qualifying only through that classification, which the owner may confirm. Sonic qualifies by explicit ruling. Do not use `expandDamageTypeAliases`.
- Q2 (first half ANSWERED, second half open and non-blocking): decision 2 concerns personal shields, so the energy-only filter does not apply to the droid generator, which keeps its own rule. Whether to implement the generator's ">= SR" threshold (it behaves as ">" on main) is a separate existing-behavior question; this amendment leaves it unchanged and pins today's behavior with test G3.
- Q3: how once-per-encounter and "lasts through the end of the encounter" behave when no combat is started. Not established by the source text; slice leaves it unrestricted and unmarked.
- Q4: ratings between published class bands (e.g. 12): GM supplies the class.

## 10. Status vocabulary

`SOURCE_VERIFIED` (KOTOR CG, OCR, printed pages not established; see source review), `MECHANIC_SPECIFIED` (this draft), not `IMPLEMENTED`, not `OFFLINE_TESTED` (tests are pending, failing by design), not `FOUNDRY_TESTED`. RQ-003/-004/-005 remain `DEFERRED_RULES_REVIEW`.
