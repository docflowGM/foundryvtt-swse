# UI Microcopy Cleanup — Phase 2 (renaming only): record

Owner approval: "Approve with defaults" on the Phase 2 matrix. Visible label text only: no keys, selectors, `data-*`, ids, data or mechanics changed. `lang/en.json` changed by **value** only.

## Implemented (79-row register; ids are register ids)
14 Class Track→Class · 30 Live Dossier Brief→Overview · 32 Dossier Summary→Character Details · 37 Current Conditions & Effects→Conditions & Effects · 43 Ability Matrix→Ability Scores · 50 Skill Ledger→Skills · 54 Feat Ledger→Feats · 66 Cover, stance & defense formulas→Defensive Options · 68 Experience Track→XP / Level Progress · 73 Ritual State→Active Rituals · 78 Identity Record→Identity / Details · 80 Background & History→Background · 81 Profile & Beliefs→Personality & Goals · 82 General Notes→Notes (Biography tab only) · 87 Progression Pipeline→Steps · 88 Engine-Unlocked→Available (lang + footer-explanation.js) · 89 // TALENT MATRIX→// TALENT TREES · 90 // TREE DOSSIER→// TALENT DETAILS · 91 Talent Nodes→Talents (lang values) · 93 locked-by-prerequisite text→Requirements not met. · 98 Ability Calibration→Ability Scores (default branch) · 99 Droid Assembly Registry→Droid Class · 102 Advancement Packet→Level-Up Summary (level-up branch) · 104 Rules reconciliation notes→Remaining Choices (label only) · 105, 108, 110, 111, 112 · 115 Finalization Required→Finish Character (chargen branch) · 122, 123, 124 · 134 Research Available→Research Leads · 141 Select Bucket→Select a vehicle category · 142 NPC Sheet Status→NPC Status · 144 Source Authority→Stat Sources (labels only) · 145 Legal State→Rules Validation · 148 · 150 · 151 · 154 Printed Armament (reference only)→Published Weapons (read-only) · 165 · 166 (the "summary packet" phrase) · 169 · 186 · 188 · 189 · 190 · 193 · 195 · 196 · 197 · 203 · 205 · 208 · 211 · 215.

## Not implemented (still open)
- OWNER_CHOICE with no default given / needs logic or a content check: #75 Possessions, #85 Training Matrix (mode conditional), #114 Progression Recovery, #152 No certified installations (data check), #153 Installation Work, #181 Astrogation Registry, #220 Armory // Customization (brand).
- DEFER (Phase 3-coupled): #63, #159, #216, #171.
- NOT_LIVE / UNVERIFIED (no edit): #136, #137, #139, #140, #199, #201, #202, #207.
- Not in register, left alone: "Ability Increase Calibration" variant (#98); remaining wording that still uses old terms inside sentences: `queue.hbs:166` ("…as summary packets."), `npc-mode-panel.hbs:12` ("Source authority only describes…"), `final-droid-configuration-details.hbs:38` ("Dedicated Budget:"), `factions.hbs:340` (unrelated GM field "Dossier Summary").

## Later owner decisions
- **#72 Force Suite:** keep the exact name; no change (owner decision).
- **#92 Suggestion Engine → Suggestions** (`SWSE.Progression.Talent.Tree.SuggestionEngine` value only) and **`{mentor}'s Read` → `{mentor}'s Advice`** (`…Tree.MentorReadTitle` value only) on the Talent Tree details screen. Other engine references: see `ui-microcopy-engine-references-register.md`.
