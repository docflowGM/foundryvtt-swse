# FC-083 personal energy shield: rules-decision package (for the project owner)

Status: DEFERRED_RULES_REVIEW. Prepared 2026-12-29 under the owner's rulebook-evidence directive (no PDFs will be supplied). Evidence is OCR text from the project's sourcebook files; **no printed page numbers are cited and no PDF verification is claimed.** Registered as SHIELD-RQ-001 to 005 in `swse-rules-decisions-pending.md` (PR 1325). The owner's six questions map to those five rows: questions 4 (Mechanics recharge) and 5 (charge restoration) are both in SHIELD-RQ-004; the equipment-bonus question is SHIELD-RQ-005. Full citations are in `fc083-personal-shield-source-review.md`. Recommended rulings: none.

## 1. Explicit published rules (established)
- Core Rulebook, Shield Rating: SR applies to characters, devices, droids and vehicles; SR reduces the damage first, damage reduction then applies to the remainder; under the general rule damage that exceeds the current SR lowers it by 5 (never below 0); devices and vehicles recharge with 3 swift actions and a DC 20 Mechanics check for +5 SR (up to the maximum); droids use an Endurance check instead; lightsabers ignore DR but not SR.
- KOTOR Campaign Guide, Energy Shields: worn on the forearm/upper arm; swift action to activate; typically 5 charges; one charge per activation; activatable once per encounter; lasts to the end of the encounter; only energy damage is stopped (any other damage type bypasses the SR); sonic counts as energy; light/medium/heavy classes tied to SR (5-10 light, 15-20 medium, 25+ heavy); active use without the matching proficiency gives -5 Reflex Defense and loses the Dex bonus to Reflex but the shield still works; the armor check penalty applies while active; Max Dex applies only while active; can be added to armor as an accessory; armor templates apply only when they say so and only while active.
- Shield Expert (KOTOR soldier talent): swift action, once per encounter, regain 10 SR on an active personal shield up to its maximum. Field Detection (KOTOR): reduces a personal shield's SR by 5 against the user's attacks until the end of the user's turn. Neither is implemented here (talent work is paused).

## 2. Rule-specific exceptions already in the text
- Droid shield generator (Core): degrades when damage is equal to or greater than SR, and recharges by Endurance. This is specific to droid generators; it is not stated to govern personal shields.
- Starships of the Galaxy shieldbuster torpedoes: degrade 10 instead of 5 (the resolver already honors this).

## 3. Unresolved questions (focused, none answered here)
1. SHIELD-RQ-001: for a personal energy shield, does the general "exceeds SR" or the droid generator's "equal to or greater" degradation threshold apply? (KOTOR says it works "exactly as vehicle and starship shields", which points to the general rule, but that does not name the threshold.)
2. SHIELD-RQ-002: which damage types beyond energy and sonic count as energy for the shield?
3. SHIELD-RQ-003: how multiple SR sources interact (stacking is not covered).
4. SHIELD-RQ-004 (two parts): do personal shields use the general Mechanics recharge, and how are the 5 depleted activation charges restored?
5. SHIELD-RQ-005: does the table's equipment bonus apply while worn but inactive (and to which defense; the OCR column heading is garbled)?

## 4. Existing V2 engine behavior (source inspection, `shield-mitigation-resolver.js`, `derived-calculator.js`, `InventoryEngine.js`)
- The resolver subtracts SR from damage, then degrades SR by 5 (10 for a shieldbuster) **when damage > SR** (the "exceeds" rule), never below 0. It applies no damage-type test and does not distinguish personal, droid or vehicle shields. The droid threshold ">=" is not represented.
- It reads `derived.shield.current`, projected from actor `system.shields`, `system.shieldRating` or `system.currentSR`. A worn, activated shield item sets none of these (probe fails on main), so a personal shield never absorbs (FC-083). Item activation (`InventoryEngine.toggleActivated`) writes the item's own `currentSR` and charges, and nothing carries them to the actor except the droid-generator hook.
- Nothing models the once-per-encounter limit, 5 charges, proficiency penalty, or energy-only filter.

## 5. Ownership design constraints (owner directive; engineering, not rules)
Shield item = source of equipment-defined properties (maximum SR, class, charges capacity); no second editable SR authority on the actor; effective SR computed through the existing derived/mitigation architecture; activation state, remaining charges and current SR need explicit single ownership, with maximum SR kept separate from currently available SR; all writes through the approved ActorEngine mutation boundary; no parallel shield engine. Protected files involved (derived-calculator.js, the resolver, damage orchestration) need an amendment and are not authorized.

## 6. Smallest owner rulings needed
To unblock a first implementation slice that needs only established rules (activation as a swift action, energy-only, proficiency penalty, SR reduces damage using the engine's existing "exceeds" threshold): rule on questions 1 and 2. Question 3 is needed before a creature can carry two SR sources. Questions 4 and 5 can wait: they affect recharge, charges and the inactive equipment bonus only.
Implementation sequence once ruled, none started: (a) amendment for the shield-projection source, (b) behavioral tests for the established mechanics (items below), (c) code.

## 7. Executable tests prepared (established rules only, pending, not in the rolling suite)
`tests/pending-defects/fc-083-personal-shield-item-projection.probe.mjs` (activated shield absorbs; fails on main). To add with the fix: SR reduces damage before DR; degrade-by-5 on the chosen threshold (blocked on question 1); not below 0; energy damage only (blocked on question 2 beyond energy and sonic: tests can cover blaster energy, sonic and a clearly non-energy type only if the owner lists the non-energy type); lightsaber damage still reduced by SR; inactive or zero-charge shield does nothing; proficiency penalty applies only while active; Shield Expert and Field Detection excluded.
