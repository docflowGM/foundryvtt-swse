# Rebellion Era Campaign Guide — non-droid NPC printed-source review complete

**Checkpoint:** 2026-12-09  
**Status:** 39/39 non-droid published NPCs selected-field and printed feat/talent clauses visually reviewed from the user-supplied PDF. No GitHub or Foundry Actor changes.  
**Authority:** Rebellion Era sourcebook PDF (printed page N = zero-based PDF index N); DJVU TXT is searchable support only.  

## Census reconciliation

- The printed end-of-book Character index holds **41** character entries; 4-LOM and IG-88 are printed droids and are excluded from this non-droid NPC ledger.
- Thus the book provides **39 indexed non-droid character identities**, agreeing with the inherited **39-record** count. The published index is source evidence, not yet a full crosswalk to repository Actor identities.
- The 25 initial Rebel/Imperial records and their raw OCR, source grant keys, and print receipts remain unchanged. The 14 new entries cover five remaining Imperial profiles and nine Fringe profiles.
- Starships, vehicles, the Dark Trooper droids, other droids, and separately printed beast statblocks are excluded from the non-droid character total.

## Final 14 NPCs

| # | Printed NPC | Page | CL | Class line | Feat refs | Talent refs |
|---:|---|---:|---:|---|---:|---:|
| 26 | Spacetrooper | 123 | 7 | Large Human nonheroic 6/soldier 4/scoundrel 1 | 9 | 3 |
| 27 | Storm Commando | 123 | 9 | Medium Human nonheroic 6/soldier 3/scout 4 | 11 | 4 |
| 28 | Swamptrooper | 124 | 5 | Medium Human nonheroic 4/scout 4 | 7 | 2 |
| 29 | Grand Moff Trachta | 125 | 7 | Medium Human nonheroic 6/noble 4/officer 1 | 5 | 3 |
| 30 | Janek Sunber | 126 | 6 | Medium Human nonheroic 2/soldier 5/officer 1 | 8 | 4 |
| 31 | Dengar | 145 | 11 | Medium Human scout 5/scoundrel 1/soldier 1/bounty hunter 4 | 8 | 7 |
| 32 | Lobot (Episode V) | 149 | 6 | Medium Human scoundrel 5/noble 1 | 7 | 4 |
| 33 | Wing Guard (Episode V) | 149 | 4 | Medium Human nonheroic 3/soldier 3 | 8 | 2 |
| 34 | Jabba the Hutt (Episode VI) | 150 | 12 | Large Hutt noble 3/scoundrel 4/crime lord 5 | 5 | 9 |
| 35 | Bib Fortuna (Episode VI) | 150 | 5 | Medium Twi'lek noble 2/scoundrel 3 | 5 | 3 |
| 36 | Gamorrean Guard (Episode VI) | 151 | 2 | Medium Gamorrean nonheroic 6 | 5 | 0 |
| 37 | Zann Consortium Defiler | 152 | 6 | Medium Human scoundrel 4/noble 1/soldier 1 | 8 | 4 |
| 38 | Espo Trooper | 155 | 2 | Medium Human nonheroic 6 | 3 | 0 |
| 39 | Espo Elite Trooper | 155 | 7 | Medium Human nonheroic 6/soldier 5 | 4 | 3 |

## Source-grant accounting

- Final totals: **256 feat clauses**, **130 talent clauses**, **267 expanded feat refs** + **130 talent refs** = **397 grant references**.
- **344** provisional partial-Core UUID links; **53** pending full cross-book item lookups. Unlinked does NOT mean missing.
- **33** heroic/mixed class records and **6** pure Nonheroic records. **Zero** V2 mechanically certified grants and **zero** Foundry Actor item modifications.

## Mechanics-sensitive printed observations

- **Spacetrooper/Storm Commando p123:** Two printed columns; Spacetrooper is Large, CL7, HP30, Reflex23. Storm Commando is Medium, CL9, HP62, Reflex22. Do not cross-contaminate feats or talents.
- **Swamptrooper p124:** Statblock continues around illustration; camouflage Stealth and underwater breather are equipment effects, not owned talents.
- **Grand Moff Trachta p125:** Cybernetic eye benefits and poison immunity are printed special/equipment features. `Coordinate +1` is a printed tier candidate; it has not been made a duplicate item.
- **Janek Sunber p126:** The class line is `nonheroic 2/soldier 5/officer 1`; OCR misreads 5 as S.
- **Dengar p145:** Printed `Skill Training (Knowledge [gather information], Stealth, Survival)` is unusual/possibly a source error. Preserve exactly until independent printed-rules adjudication; do not silently substitute another feat scope. `familiar foe +2` is a special quality, not a talent grant.
- **Lobot p149:** Source prints `Weapon Proficiencies` (plural) and a cybernetic linked-computer bonus. Preserve source spelling/benefit; item identity lookup cannot assume a match by automatic rewrite. `Coordinate +1` is a tier candidate.
- **Jabba p150:** The nine printed talent clauses include tiered `Impel Ally I/II` and `Inspire Fear I/II/III`; neither tier nor rank entitlement is certified. Force resistance and command cover are special qualities.
- **Bib Fortuna p150–151:** A page-spanning NPC, not duplicate characters. Gamorrean Guard p151 has no printed talents.
- **Zann Consortium Defiler p152:** `Far Shot` has the printed H bonus feat note; this is not another separate item. `Disruptive` appears under both Special Actions and Talents but is owned only once.
- **Espo Trooper vs Espo Elite Trooper p155:** Separate printed identities and class progressions. OCR omits portions of numeric lines; both records use visual PDF values.

## Validation and limitations

All **1,768/1,768** local offline tests pass: Legacy Era 72, KOTOR 285, Clone Wars 306, Scum and Villainy 335, Force Unleashed 488, Rebellion Era 282 (137 prior + 145 closeout). These test source-evidence integrity, printed scalar fixtures, receipts, prior-checkpoint preservation and fail-closed semantics, **not** the V2 selection/stacking/prequisite engine or Foundry runtime.

Every record retains original OCR line window and hash, source PDF hashes and printed-page receipts, selected numeric/class fields, individual feat/talent printed clauses, expanded grant references, identity-link status and unresolved choices. Source PDFs and page-image renders are not packaged in the cumulative ZIP.

## Next book and open work

- Next sourcebook in established queue: **Jedi Academy Training Manual** (inherited provisional 37 non-droid NPC identities). Start with a printed page census; do not assume the inherited number is the final observed print count.
- Open prior census differences remain KOTOR (+4), Clone Wars (−1), Force Unleashed (+8). Rebellion count reconciles at 39 but original registry identity crosswalk is pending.
- Resolve Rebellion’s 53 full Core/Rebellion canonical lookups and every scoped, repeated, unusual, and tiered grant before any Actor materialization.
- **No GitHub uploads, commits, Foundry Actor creation, production pack changes, or V2 runtime modifications were made.**
