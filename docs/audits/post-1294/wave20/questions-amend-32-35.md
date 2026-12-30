# Questions still open for AMEND-32 to 35 (checked against the extracted book text and earlier rulings)
Sources: OCR text of the Core Rulebook in the project folder (section headings only; printed page numbers not checked against the PDF). Drafts copied alongside: amendment-FC-032-coup-de-grace-DRAFT.md, amendment-33-D9-tokenless-ship-fire-DRAFT.md, amendment-34-FC030-vehicle-authority-feedback-DRAFT.md, amendment-35-aid-another-attack-side-DRAFT.md. Registry: docs/audits/swse-rules-decisions-pending.md (PR 1344). No recommended rulings; options are what the text supports.

## A. Answered already (no Doc decision needed)
- Helpless +5 / Dex 0 Reflex with no attack roll (AMEND-32 q4): Doc's R-1 says no attack roll, so no roll bonus applies. Treated as answered by R-1.
- Keep the swse.coupDeGrace payload stable vs versioned (q8) and retire the twin after parity (q9): engineering choices, my call: stable payload, retire after parity (Doc's section 5 already says no two engines).
- Aid Another sheet adapter: Doc said not to register the old monkey-patching adapter; keeping it unregistered is settled. Whether to delete or relocate it later is engineering.

## B. Checked against the books: still genuinely open
1. **Aid Another stacking (AID-ATTACK-RQ-001).** Core, Aid Another: "you grant a +2 bonus on a single ally's [next attack] roll against that opponent"; aiding a vehicle attack is the same +2 (gunner vs Reflex 10, sensor operator DC 10 Use Computer, commander DC 10 Knowledge (tactics)). The Noble talent Coordinate adds +1 to aid another for allies in line of sight. The extracted general text states no rule for several aiders on one roll or for aid stacking with other untyped bonuses. Scavenger's Guide to Droids, HKB-3 "Simultaneous Fire": multiple HKB-3 droids using aid another "stack their attack bonuses" (the damage bonus applies once). That is a droid-specific ability, so it is evidence of a specific exception, not a general rule. Options: (a) the +2 applies once per roll, (b) multiple aiders each add +2, (c) GM declares the total. Blocks: AMEND-35 numeric consumer for more than one aider; one aider works regardless.
2. **Force Point to avoid death vs Coup de Grace (CDG-RD-005).** Core, Damage and Death: "If you are reduced to 0 hit points by an attack that deals damage equal to or greater than your damage threshold, you can avoid death by immediately spending a Force Point ... remains at 0 hit points, moves -5 steps, and falls unconscious." Core, Coup de Grace: a defender reduced to 0 HP by it "dies instantly"; an unconscious or disabled defender hit "also dies or is destroyed instantly". The Force Point text names threshold-damage attacks; it does not mention Coup de Grace. Options: (a) Force Point allowed only where the printed condition holds (0 HP from an attack at or over threshold), (b) allowed against any Coup de Grace death, (c) never. Blocks: the death branch of AMEND-32; automatic death can still be built with a GM prompt.
3. **Stun or ion damage with Coup de Grace (CDG-RD-006).** Core: stun damage that equals or exceeds threshold moves -2 steps; a creature knocked unconscious by stun "does not die" on a failed Constitution check; ion damage affects droids, vehicles and objects (ion damage section). Coup de Grace text says double damage and death for an unconscious defender and does not mention damage type. Options: (a) Coup de Grace always kills regardless of damage type, (b) stun or ion damage is excluded or only applies as stun/ion, (c) GM decides. Blocks: weapons set to stun and ion weapons only; kill-damage weapons can be built.
4. **Unidentified weapon range for D9 (D9-RQ-001).** The ranged attack tables key range bands to a named weapon row. The books supply no band for a weapon with no identified row, so nothing in the text answers it. Options: (a) refuse until a row is identified, (b) GM declares the band and it is recorded as GM-declared, (c) use the vehicle weapon's own recorded range. Blocks: D9 for unidentified weapons only; identified weapons are unaffected.

## C. Open questions that are Doc's calls (no book text applies)
5. Which state a creature's death writes (CDG draft q2; dead is computed today but only droid destruction persists). Also covers existing threshold deaths. Blocks: the persistence part of AMEND-32.
6. Condition-track bottom step (CDG-RD-007), answered by text for creatures. Core, Reflex Defense: "If you are helpless (for example, knocked unconscious)"; Core, The Condition Track: a creature on the last step "falls unconscious". So a bottom-step creature is unconscious and therefore helpless per the printed text; the engine may treat it as eligible and as the unconscious-dies case. Droids: Core says a droid on the last step is "disabled until repaired", and the text checked does not call a disabled droid helpless, so GM confirmation stays for droids. (Bound/sleeping targets still need GM declaration.)
7. D9: GM-declared Reflex applies only when no target actor exists; a real actor's Reflex is used (draft built that way; D9 can ship with this).
8. FC-030: ship structured feedback without costs; house-rule costs stay deferred.
9. AMEND-35: include the vehicle-gunner recipient (adds attacks.js) now or later.
10. (Removed: ids and file lists are settled per protected PR review.)


## Owner decisions of 2026-12-30 (appended; earlier text preserved)

This draft now builds on the merged PR 1341 outcome statuses (`resolved`, `adjudicated`, `manual`, `refused`, `cancelled`; `scripts/engine/combat/workflow/combat-workflow-result.js`). Amendment ids: 32 to 35 as named here; 36 droid size and 37/38 flanking are taken; 39 is the shield attack stop (docs PR 1354); WP-23 uses 40 and up. Register entries: `docs/audits/swse-rules-decisions-pending.md`, section "OWNER RULINGS OF 2026-12-30".

Status of the open questions in sections B and C above (history kept; each is now decided by the owner, 2026-12-30):
- Decision (B1, AID-ATTACK-RQ-001): option (a), the +2 applies once per recipient roll; published exceptions (HKB-3) and aid-modifying talents still apply. Owner adjudication.
- Decision (B2, CDG-RD-005): Force Point avoidance only under its printed condition; evaluated before death is finalized; no extra Force Point.
- Decision (B3, CDG-RD-006): stun and ion do not auto-kill; their effects resolve instead; auto hit, auto critical and x2 stay for lethal attacks.
- Decision (B4, D9-RQ-001): require a known published or explicitly GM-authorized range profile; no invented band.
- Decision (C5): persist death as a single dead status effect through the canonical actor condition/status authority via ActorEngine; no computed-only value or competing flag.
- Decision (C6, CDG-RD-007): bottom-step creature is unconscious and helpless; disabled droid needs confirmation.
- Decision (C7): an authoritative target actor's Reflex is used; GM-declared Reflex only when no authoritative target.
- Decision (C8): FC-030 returns structured responses with no house-rule costs; update every caller.
- Decision (C9): character attack-side first; vehicle-gunner recipient is a separate follow-up.
- Decision (Coup de Grace event): keep `swse.coupDeGrace`; retire the legacy implementation after parity tests.
- Flanking (recorded only): declared-only, no token geometry; authenticated GM declaration is `gm-confirmed`; player declaration stays an unverified request; engine still evaluates Uncanny Dodge II, cannot-be-flanked traits, Watch Your Back, weapon/size restrictions; undefined Half Damage Reduction and +1 AC Penalty retired from the UI with saved values kept (PR 1351).
- Shield class/rating (AMEND-28, PR 1347): published SR band decides class; a contradiction blocks activation until GM reconciliation; the GM override is recorded separately; an already-active contradictory shield is "unresolved", not nonproficient; the attack halt against its Reflex is the AMEND-39 draft (PR 1354).
