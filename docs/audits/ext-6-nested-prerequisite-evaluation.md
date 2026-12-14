# EXT-6 — Nested prerequisite evaluation (OFFLINE_VERIFIED; LIVE_TEST_PENDING)

Owner decision 2: implement EXT-6 in the existing `PrerequisiteEvaluator`; no new parser; unresolved leaves fail closed; no wholesale migration.

## What changed
- `prerequisite-evaluator.js`: `evalOr` no longer flattens `groups`. Each `groups` entry is an AND group; the OR passes when every member of any one group holds. New `all` / `any` handlers allow arbitrary nesting. Advisory/unresolved members never satisfy a group; empty groups/ORs fail closed. Flat `conditions` OR is unchanged.
- `build-canonical-prerequisite-index.mjs`: group types `all` + `any`; conditions may nest groups. Output is byte-identical for current data (index regenerated through the generator and verified: 1,540 entries, same state counts) because no shipped structure uses nesting yet.
- `canonical-prerequisite-index.js`: `compiledLeafToRequirement` maps `all`/`any`; any unmappable member nulls the whole group.
- PRQ contract grammar paragraph updated. Test: `tests/prerequisite-nested-groups.test.mjs`.

## Before/after eligibility
Compiled index: unchanged (all 395 compiled entries are flat `all`). Legacy `{type:'or', groups}` form (from `normalizePrerequisiteString`): 34 shipped feat/talent texts produce it. The test enumerates every combination of satisfied leaves for each and asserts AFTER implies BEFORE: the fix can only remove eligibility the flattened form wrongly granted, never add any. 22 of 34 are stricter than before; 12 (single-leaf groups) are unchanged.

## Finding for follow-up (not changed here; needs per-record source verification)
The legacy string normalizer splits on "or" first, then on commas/"and". That is correct for "(A and B) or (C and D)" (Ion Shielding) but wrong for OR-inside-AND text such as "Droid or Cyborg Hybrid, Trained in Mechanics" (Shield Surge) or "Double Attack or Dual Weapon Mastery I, BAB +6" (Rapid Assault), which it reads as an OR of AND groups. Such records were over-permissive before (any single leaf passed) and are still not exactly right after (precedence is mis-parsed), but never more permissive. The correct fix is to compile those records into nested `all`/`any` index structures through the existing generator with certified-source verification, which this change now permits. Affected texts: Pincer, Tool Frenzy, Rapid Assault, Turn and Burn, Erratic Target, Slammer, Staggering Attack, Shield Surge, Powerful Charge, Share Talent, Single Weapon Flourish I/II, Mandalorian Ferocity, True Betrayal ("Friend or Foe" is a talent name), Rising Panic, Rising Anger, Defensive Circle, Sheltering Stance, Master of Elegance, Supervising Droid, Just a Scratch. Powerful Charge, Squadron Maneuvers and Mandalorian Ferocity stay under PRQ-SRC rulings. No rules were interpreted.
