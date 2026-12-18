# Core 26 — Gate 11: Ownership-versus-calculation diagnostic preflight

**Pinned source:** `aee4ed9d8f36b4bac50b32bc1e876a86a66df44a`. **26/26** source identities examined. No repository or Actor mutations.

## Results

- Class BAB arithmetic agrees with printed BAB for **24/26** NPCs.
- **2** BAB differences require source/rule adjudication; these are **not yet proven V2 engine defects**.
- Planned physical ownership: **64 weapon claims, 12 armor claims, 55 equipment claim rows** (not applied). Equipment quantity sums to 60 physical units; claim-row counts and unit counts must not be conflated.
- Full V2 Item ownership verified: **0/26**. V2 Actor-derived calculations executed: **0/26**.
- The 26-row matrix is a **preflight**, not full mechanical certification.

## Per-NPC BAB comparison

| NPC | Printed BAB | Class BAB | Difference |
|---|---:|---:|---:|
| Darth Vader (Episode IV) | +17 | +18 | +1 |
| Obi-Wan Kenobi (Episode III) | +14 | +14 | +0 |
| Senator Padmé Amidala (Episode III) | +7 | +7 | +0 |
| Luke Skywalker (Episode VI) | +9 | +9 | +0 |
| Leia Organa (Episode VI) | +8 | +8 | +0 |
| Han Solo (Episode VI) | +9 | +9 | +0 |
| Chewbacca (Episode VI) | +7 | +7 | +0 |
| Lando Calrissian (Episode VI) | +6 | +6 | +0 |
| Yoda (Episode III) | +20 | +20 | +0 |
| Emperor Palpatine (Episode III) | +18 | +18 | +0 |
| Boba Fett (Episode IV) | +14 | +14 | +0 |
| General Grievous | +13 | +14 | +1 |
| Stormtrooper | +3 | +3 | +0 |
| Scout Trooper | +4 | +4 | +0 |
| Heavy Stormtrooper | +6 | +6 | +0 |
| Imperial Officer | +6 | +6 | +0 |
| Rebel Trooper | +2 | +2 | +0 |
| Elite Rebel Trooper | +4 | +4 | +0 |
| Clone Trooper | +4 | +4 | +0 |
| Clone Trooper Commander | +7 | +7 | +0 |
| ARC Trooper | +10 | +10 | +0 |
| Assassin | +3 | +3 | +0 |
| Bounty Hunter | +8 | +8 | +0 |
| Crime Lord | +5 | +5 | +0 |
| Dark Side Marauder | +4 | +4 | +0 |
| Thug | +1 | +1 | +0 |

## Interpretation

Class BAB was recomputed from the printed multiclass line using class-by-class fast/medium progression and the pinned Nonheroic BAB table. The calculation is independent of the stored NPC Actor values, but it is **not an execution of the Foundry V2 BAB engine**. Differences may indicate a source exception, class-record error, transcription issue, or actual rules conflict; none should be patched by adding arbitrary modifiers.

## Ownership gate

The Gate 09 inventory is a source-backed plan, not verified embedded V2 Items. Gate 06 class/feat/talent/Force ownership data is not present in the uploaded Gate 08–10 changed-files packages. Therefore, no NPC passes the complete ownership gate. The remaining canonical Flight Suit Fortitude bonus, Grievous cyborg systems, and attachment installation relationships also remain unresolved.

## Next verification

Reconstruct 26 complete Actors using actual pinned canonical Items, class-level Items, scoped feat/talent choices, Force suite, and the Gate 09 physical plan. For each Actor: (1) certify ownership; (2) run the existing V2 BAB/defense/skill/attack authorities offline; (3) compare printed, V2, and independently established RAW values; (4) classify every difference. Preserve published HP as the initial resource and keep printed totals in audit-only data.

**No Foundry runtime certification or production compendium mutation was performed.**
