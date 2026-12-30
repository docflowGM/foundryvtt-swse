# DRAFT protected-contract amendment P5C-RATCHET-AMEND-33: D9, ship fire at a declared target with no map or token

Wave 20 round 3. Base: main `d644fac87` (PR 1338). **DRAFT. Not approved. No protected file was changed.** Source: the D9 section (8) of `/mnt/project-files/post-1294/wave20/amendment-combat-tab-remainder-DRAFT.md`, narrowed by the binding rulings below. Evidence labels: source inspection of main and executed offline tests (production code under the Foundry shim). No FOUNDRY_TESTED claim.

## 1. Binding rulings (owner, 2026-12-29, D9)

A ship may fire at a declared target with no map or token through a GM-adjudicated workflow:

1. No map or token is required.
2. The GM declares the range band explicitly.
3. The GM adjudicates the firing arc and line of sight explicitly.
4. Canonical attack modifiers and action economy apply.
5. The target actor's identity and defense are recorded where available.
6. No optimistic default for range, cover or firing arc.
7. No automatic HP mutation without an authoritative target actor.
8. The chat output says the result is GM-adjudicated, not measured.
9. A caller-controlled `isGM` flag or an unverified client request never establishes authority.
10. Player-to-GM request transport stays gated by WP-41. This draft designs no relay.

CLAUDE.md: Claude is an implementer, not a rules adjudicator. Nothing here invents a range, cover, arc or penalty. The one open rules question is registered (section 8).

## 2. Verified state on main

Executed (`tests/pending-defects/wave20/d9-ship-fire-declared-target/d9-ship-fire-declared-target.mjs`, 22 checks: 11 PASS, 11 FAIL).

- `rollAttack` (`scripts/combat/rolls/attacks.js`, vehicle branch, about lines 960-985) runs three gates in order: `authorizeVehicleAttackBeforeCosts` (unprotected, `scripts/domain/vehicles/vehicle-attack-preflight.js`), `resolveVehicleAttackRange` (protected, `scripts/engine/combat/vehicle-attack-range.js`), then target resolution.
- A target with no token is refused first at the firing-arc gate (`TARGET_OUTSIDE_CERTIFIED_MOUNT_ARC`), because the arc test needs both tokens. A call with no target actor is refused with `TARGET_UNRESOLVED`. The range gate (`DISTANCE_UNRESOLVED`) is never reached.
- The refusal is correct for the automatic path and must stay. Controls G0, G4, G6 and G3c pass on main only because every token-less attack is refused; they must stay green.
- Authority today: `userMayOperate` (preflight) already reads the real `user.isGM`; `rollAttack` passes `globalThis.game.user`, never a caller field. The comment in `attacks.js` states "caller flags are never allowed to assert station resolution". The design keeps this stance.
- Damage is not part of `rollAttack`. `scripts/combat/rolls/damage.js` applies damage only through an explicit `applyDamage(token, amount)` call with a token. No HP write follows an attack roll today.

## 3. Proposed behavior

An explicit **GM-adjudicated attack** mode of the existing vehicle attack. It is never a silent fallback. The automatic path is untouched.

### 3.1 The declaration (all fields recorded with source `gm-declared`)

| Field | Required | Rule |
|---|---|---|
| Range band | yes | One of the Core band names (point blank, short, medium, long). The engine applies the canonical penalty through the existing band table, never a caller number. "Beyond long range" is refused. Missing is refused |
| Firing arc | yes (GM confirmation) | Replaces the geometry test. Missing is refused. Never defaults to "in arc" |
| Line of sight | yes (GM confirmation) | `clear` proceeds. `blocked` or missing is refused |
| Target label | yes unless a target actor is supplied | Free text recorded on the card |
| Target actor | optional | When supplied it is the authoritative actor: identity recorded, its real Reflex used, damage and HP follow the normal explicit damage path |
| Target Reflex Defense | optional | Used for hit and miss. Without a target actor and without a declared defense, the roll is recorded and **no hit or miss is claimed** |
| Cover | optional | Unstated cover is recorded as unknown (not considered), never "none", and adds no modifier. When declared, it uses the existing cover input |

Unknown never defaults favorably. Any missing required field is refused before any cost with a stable reason.

### 3.2 Calculation and cost

The attack is the canonical vehicle attack (`resolveVehicleAttackBonus` or the abstract-crew variant: 1d20, gunner BAB, vehicle INT, the declared band's range modifier, usual misc modifiers, subsystem and optional pilot/engineer penalties through their existing readers). Action economy, ammunition, weapon readiness and crew-station evidence go through the same preflight as an automated attack. Nothing in the formula is duplicated. The range ledger carries exactly one `range` entry equal to the canonical band penalty, labelled gm-declared.

### 3.3 Authority

Only a verified GM may submit the declaration. The check reads `globalThis.game.user.isGM` inside the helper that `rollAttack` calls. `isGM`, `gm` or any user object supplied in `rollOptions` or inside the declaration is ignored. A non-GM submission is refused. There is no request relay: a player who needs this asks the GM at the table (WP-41 gates any transport, which is out of scope here).

### 3.4 Result and chat output

The result carries `automation: 'gm-adjudicated'`, the recorded declared facts with their source, and, for AMEND-29 consumers, outcome status `adjudicated` with a `gmDecides` list (cover not considered, special rules, anything the GM supplied outside the declaration). The chat card carries a persistent GM-ADJUDICATED badge and flag. It never says "measured". An automated attack with measured tokens stays unbadged.

### 3.5 Outcome handling

- Authoritative target actor: hit and miss against its real Reflex unless the GM declared another defense (recorded). Damage stays an explicit follow-up through the existing damage path.
- No authoritative target actor: the roll, the declared facts and the hit or miss against the declared defense (if any) are recorded. No HP or shield of any actor is written. Damage may be shown as information only, with "GM applies the damage".

## 4. Protected files needed: exactly one

| File | sha256 (manifest, main) | Change |
|---|---|---|
| `scripts/combat/rolls/attacks.js` | `23f0513b1e52434a3308ca74a7b8258089554ef8140deb880fdd5a44548c4ba4` | In the vehicle branch, call the declared-adjudication helper before the arc gate and the range gate. When it returns ok, pass its declared arc and target evidence to the preflight, use its range object in place of `resolveVehicleAttackRange`, set `vehicleRange` from it, and stamp the result and chat flag. When it refuses, warn with its reason and return null. The automatic path is byte-for-byte unchanged when no declaration is present |

`scripts/engine/combat/vehicle-attack-range.js` (protected) is **not** needed. The declared-range helper lives in a new unprotected module (section 5), so the protected range authority is only consumed.

Why `attacks.js` cannot be avoided: the gate sequence and the result object are built there, and the draft must not trust a caller flag, so the decision to bypass the geometry gates has to be taken at the single call site that owns them.

## 5. Unprotected files (normal PR)

| File | Change |
|---|---|
| `scripts/engine/vehicles/vehicle-gm-adjudication.js` (new) | Pure helper: reads `game.user.isGM` itself, validates the declaration, returns `{ ok, range, arc, targetEvidence, adjudication }` or `{ ok:false, reason }`. Builds the range object in the same shape as `resolveVehicleRange` (band, bandLabel, squares null, source gm-declared) from the existing Table 10-2 data and the existing `RangeEngine` profile, so the ledger entry is identical. Placed under `scripts/engine/vehicles/` to avoid a new upward layer edge from `scripts/domain/vehicles/` |
| `scripts/domain/vehicles/vehicle-attack-preflight.js` | Accept a declared arc and a declared target label as evidence in place of the token geometry and `TARGET_UNRESOLVED`. Nothing is loosened when no declaration is passed |
| `scripts/domain/vehicles/vehicle-weapon-range.js` | A pure `resolveDeclaredBand(profile, scale, bandKey)` next to `bandForDistance` (band lookup, refuses beyond long) |
| Roll dialog and chat card templates and sheet wiring | Banner, the GM-only "GM adjudicated attack" entry, the badge. Interface needs are documented here and implemented in the UI refactor, not now |
| Tests | Promote the pending contract to `tests/*.test.mjs` form with fixed expectations |

## 6. Dependencies and ordering

- **AMEND-29** (`origin/claude/wave20r3-amend29`, outcome statuses resolved, adjudicated, manual, refused, cancelled): this draft reuses the `adjudicated` vocabulary and the `gmDecides` list. AMEND-33 does not edit the workflow registry, so it can merge before or after AMEND-29. If AMEND-29 merges first, the Fire Weapon workflow action maps this result to `CombatWorkflowResult.adjudicated`. If not, the result still carries `automation: 'gm-adjudicated'` and the mapping is added later.
- **AMEND-27** (Second Wind free-cost) and **AMEND-28** (personal energy shield projection): unrelated files. No ordering constraint. Only the manifest `exceptions` array and the generated architecture snapshot can textually conflict; each amendment re-hashes at merge time.
- **AMEND-30 and AMEND-31** (droid thread, combat size readers: `combat-stat-rules.js`, `grapple-legality-engine.js`, `unarmed-attack-helper.js`, `dual-wield-combat-shape-resolver.js`, `weapon-branch-resolver.js`, `combat-utils.js`, `derived-calculator.js` later): no file overlap with `attacks.js`. The vehicle branch uses no size reader. No ordering constraint; rebase the manifest entries only.
- FC-005 (ship action records in the HUD) is a separate amendment and consumes this attack path for Fire Weapon, Fire Linked Weapons, Autofire (Starship) and Aim (Starship). Ship actions with no recorded source stay GM-manual (see AMEND-34, section 7).
- WP-41 (player-to-GM transport): not designed here.

## 7. Tests (failing first)

`tests/pending-defects/wave20/d9-ship-fire-declared-target/d9-ship-fire-declared-target.mjs`. Run from the repo root. Exit 1 on main (11 FAIL, 11 PASS). The failures are the right reason: every declared-band case is refused at the arc gate (`TARGET_OUTSIDE_CERTIFIED_MOUNT_ARC`) or `TARGET_UNRESOLVED`.

| Case | Behavior pinned | On main |
|---|---|---|
| G0 | automatic token-less attack refused, not point blank | PASS (control) |
| G1a-f | rolls with no token; exactly one range entry of -2 at short; attack bonus equals the measured attack at the same band; labelled GM-adjudicated; declared facts recorded as `gm-declared`; chat says GM-adjudicated | FAIL |
| G2 | target actor with no token: identity and Reflex recorded | FAIL |
| G3a, b, d | label-only target rolls and is recorded; no hit or miss without a defense | FAIL |
| G3c | no HP or shield write without a target actor | PASS (wrong reason, must stay) |
| G4 x5 | missing band, arc or line of sight, "beyond long", blocked line of sight: refused | PASS (wrong reason, must stay) |
| G5 | undeclared cover is not "none" and adds no modifier | FAIL |
| G6a-d | non-GM refused; `isGM`/`gm` flags on options or inside the declaration grant nothing | PASS (wrong reason, must stay) |

The option name `gmAdjudication` and its field names are illustrative; each case pins behavior. To add with the implementation: a damage-step contract (no HP write after an adjudicated attack with no target actor, through `damage.js`), and a refusal-reason check once the reason codes are fixed.

## 8. Rules register

`D9-RQ-001` appended to `docs/audits/swse-rules-decisions-pending.md` (status `DEFERRED_RULES_REVIEW`, no recommended ruling): whether a GM may declare a band for a weapon whose Table 10-2 row is not identified. The draft refuses (fail closed) until ruled.

## 9. Not changed

`vehicle-attack-range.js`, `vehicle-attack-math.js`, the registry, damage resolution, ActorEngine, the automatic path, firing-arc geometry, crew authority. No relay. No default range, cover or arc.

## 10. Questions only the owner can answer

1. Approve the single-protected-file scope (`attacks.js` only) and the helper's location under `scripts/engine/vehicles/`.
2. D9-RQ-001: may a band be declared for a weapon with no identified range row?
3. **Settled for this draft (coordinator, pending Doc):** a GM-declared Reflex Defense applies only when no authoritative target actor exists; when an actor exists its real Reflex Defense is used and the declaration is recorded for audit only.


## Owner decisions of 2026-12-30 (appended; earlier text preserved)

This draft now builds on the merged PR 1341 outcome statuses (`resolved`, `adjudicated`, `manual`, `refused`, `cancelled`; `scripts/engine/combat/workflow/combat-workflow-result.js`). Amendment ids: 32 to 35 as named here; 36 droid size and 37/38 flanking are taken; 39 is the shield attack stop (docs PR 1354); WP-23 uses 40 and up. Register entries: `docs/audits/swse-rules-decisions-pending.md`, section "OWNER RULINGS OF 2026-12-30".

- Decision: D9-RQ-001 an unidentified weapon range profile is not permission to invent a band. Require a known published or explicitly GM-authorized custom range profile; declaring a band alone does not manufacture weapon data (a weapon with no profile is `refused`).
- Decision: with an authoritative target actor, its Reflex Defense is authoritative; a GM-declared Reflex applies only when there is no authoritative target. Never damage actors from a declared target name alone.
- Decision: GM-declared facts keep provenance (`gm-declared`); a declared-only resolution is reported as `adjudicated`.
