# Core 26 — Gate 10: Calculated mechanical authority policy

Pinned baseline: `docflowGM/foundryvtt-swse` at `aee4ed9d8f36b4bac50b32bc1e876a86a66df44a`.

## Decision

For reconstructed Core NPCs, V2 owns BAB, defenses, skills, attacks, damage, and equipment-derived modifiers. Printed numbers are immutable audit observations, never synthetic modifiers. Preserve printed HP as an initial assigned resource; preserve abilities and source class history as authored. Explicit printed special abilities must become canonical owned mechanical facts or remain blocked.

## Implementation boundary

`tools/core26-calculated-authority.mjs` supplies a pure, fail-closed transition function for a *fully assembled* Core NPC. It stamps `system.npcProfile.calculationMode='progression'` without changing `mode='play'`, `sourceAuthority='statblock'`, or the legacy NPC level-up flag. This intentionally distinguishes **calculation authority** from **NPC advancement/workflow mode**; the existing `resolveNpcCalculationMode()` already prioritizes the explicit calculation mode. It switches off BAB/defense/skill/attack override intent and retains HP override intent. It retains a copy of the published source values and discrepancy ledger.

The function requires external, independently certified ownership evidence, complete class Items, and no unresolved choices/equipment. A caller must not manufacture `ownershipCertified=true` merely to pass the gate. It does not claim that `computeNpcDerived()` and all other consumers already honor these fields, nor does it alter the repository or compendium.

## Required follow-on integration

1. Merge Gate 06 full feat/talent/class/Force ownership with Gate 09 physical inventory and finish the outstanding equipment/cyborg/attachment blockers.
2. Validate source-specific ownership, class progression and printed exceptions, then provide an independently produced readiness verdict for each Actor.
3. Audit every V2 NPC derived-stat consumer to confirm that `calculationMode` controls all BAB, defenses, skills and attack calculations. Remove competing statblock overrides where calculated authority is selected.
4. Preserve published HP and source reference; verify damage and temporary effects still use the shared V2 engines.
5. Produce a separate changed-files pack for the real 26 Actor records after these checks. Live Foundry runtime testing remains deferred by request.

No production NPC has been converted in this package. Do not deploy this helper as a substitute for completing ownership integration.
