# FC-087 "Custom skills cannot be rolled" (WP-27) - investigation only

Evidence labels: source inspection / static. No test executed, no production file changed. Base: main 39fc9f50.

## Status on main: OPEN (root cause confirmed, one correction to the audit)

Audit location (scripts/rolls/custom-skill-roller.js:30-35) is accurate. The audit omits that the SAME defect is in an unprotected file.

Defect: code reads `game.swse.utils.math.halfLevel(...)`. Nothing defines `game.swse.utils.math`. The only writer of `game.swse.utils` in the repo is `scripts/utils/skill-use-filter.js:645-649` (init hook; creates `utils = {}` and sets only `SkillUseFilter`). `utils.math` is therefore undefined and `utils.math.halfLevel` throws TypeError.

Throw sites (all three read the same missing namespace):
1. `scripts/rolls/custom-skill-roller.js:30,35` in `calculateCustomSkillBonus`, called from `rollCustomSkill` (line ~66) before RollCore. PROTECTED (glob `scripts/rolls/**`; also hashed at manifest line 766).
2. `scripts/sheets/v2/custom-skills-helpers.js:26,31` Handlebars `customSkillTotal` (the displayed total). NOT protected.
3. Same file, lines 41-42, Handlebars `halfLevel`. NOT protected.
Click path: `skills-tab.hbs` [data-action=roll-custom-skill] -> `scripts/sheets/v2/character-sheet/custom-skills-ui.js:182-187` -> `rollCustomSkill`. The handler's catch swallows to a console error, so the player sees nothing. Because sites 2 and 3 also throw, the sheet total for a custom skill likely fails to render too (audit says list works; unverified here, flag for live test).

The correct function already exists: `halfLevel` exported by `scripts/utils/math-utils.js:73` (`Math.trunc(level/2)`). Sibling code (`rolls/saves.js:20,53`, `rolls/defenses.js:102,104`) also uses `game.swse.utils.string/combat`, which are likewise undefined: same root-cause class (RC-12), out of this finding's scope but affected by the same missing namespace; do not claim fixed.

## Canonical owner

- Roll execution: RollCore (`engine/roll/roll-core.js`) + SWSEChat; already used correctly by `rollCustomSkill`. Not a Skill Engine V2 concern: custom skills are sheet-local data (`system.customSkills`, template.json:344), explicitly "no progression or legality integration"; the standard-skill Skill Engine (`scripts/engine/skills/*`) does not model them. Moving custom skills into Skill Engine V2 would be a feature/design change, not this fix.
- Half-level math: `scripts/utils/math-utils.js` (unprotected, shared utility).
- Namespace `game.swse.utils`: currently created ad hoc by skill-use-filter.js; no owner.

## Can an unprotected portion carry the fix? YES, completely

Because the protected roller resolves `game.swse.utils.math` at call time, defining that namespace in an unprotected file fixes all three throw sites with zero protected edits.

Proposed minimal change (for the implementing agent, not done here):
- File A (unprotected): `scripts/utils/math-utils.js` (or a small new unprotected init module imported from `index.js` - verify index.js is not hashed; it is not in the manifest globs I grepped). Add inside `Hooks.once('init')` (guarded for offline import):
  `game.swse ??= {}; game.swse.utils ??= {}; game.swse.utils.math = { ...(game.swse.utils.math||{}), halfLevel };`
  Must run before any roll/helper use; `init` ordering vs skill-use-filter is irrelevant because both use `??=`/guarded assignment (skill-use-filter only assigns `utils` if absent).
- File B (unprotected, optional hardening): `custom-skills-helpers.js` lines 26/31/41-42: import `halfLevel` from math-utils directly and drop `game.swse.utils` dependence (preferred; removes reliance on a global). Then the sheet total works even if File A is delayed.
- Protected file untouched: the roller works via File A.

Boundary note: the cleanest end state is also replacing lines 30/35 of the roller with the imported `halfLevel` (1-line protected edit). It is NOT required; see amendment below.

## Failing-first test plan (executed offline, production code, no source-string asserts)

New `tests/custom-skill-roll-fc087.test.mjs` using the foundry-shim preload (`tests/helpers/foundry-shim`):
1. Setup: fake `game.swse = {}` (no utils.math), stub actor with `system.level=5`, abilities giving int mod +2, `system.customSkills=[{id:'s1',label:'Lore',ability:'int',trained:true,focused:false,miscMod:1}]`; stub RollCore.execute/SWSEChat.postRoll via the shim's module-mapping or spy on `Roll` so the baseBonus is observable.
2. T1 (fails on main with TypeError): `calculateCustomSkillBonus(actor, skill)` === 2 + 5 + 0 + 2 (halfLevel 5 = 2) + 1 = 10.
3. T2 (fails on main): `rollCustomSkill(actor,'s1')` resolves non-null and calls RollCore.execute with domain `customSkill.s1`, baseBonus 10.
4. T3 (fails on main): the `customSkillTotal` and `halfLevel` helpers return 10 and 2 (call registered helper functions).
5. T4 guards: odd level (7 -> 3), level undefined/0 does not throw (NaN-safe: current `actor.system.level` may be undefined; decide expected value 0 via `Number(level)||0`), untrained/focused add 5 each, missing skill id warns and returns null.
6. T5: after running the init registration, `game.swse.utils.SkillUseFilter` still present (no clobber).
Run only: `node --test tests/custom-skill-roll-fc087.test.mjs` (check tools/run-rolling-tests.mjs for the exact preload flags; do not run the full suite).
Rules note: formula (+5 trained, +5 focus, half level, misc) is the sheet's existing behavior; the 5-point values and the stacking of trained+focus are already shipped, not newly decided. Custom skills have no printed rules, so no rules-authority issue arises; this is a pure defect fix. Whether DerivedCalculator/modifier effects should also apply to custom skills (RollCore already applies domain modifiers for `customSkill.<id>`) is a separate design question and not in scope.

## Protected-amendment proposal (only if the owner wants the clean end state)

Not needed for the fix. Optional, 1 file, 2 lines: `scripts/rolls/custom-skill-roller.js` add `import { halfLevel } from "/systems/foundryvtt-swse/scripts/utils/math-utils.js";`, delete `const utils = game.swse.utils;` (line 30), line 35 -> `halfLevel(actor.system.level)`. Requires the `phase-5c-ratchet-baseline-update` labelled PR with the manifest hash line 766 updated. Recommend deferring: Files A+B make it unnecessary.

## Proposed register entries
None (no rules question).

## Residual items
- Live Foundry confirmation of sheet total rendering and card posting (NOT_TESTED).
- `rolls-init.js initializeRolls` has no caller in scripts/index.js by grep (separate lead, unverified).
- `game.swse.utils.string` / `.combat` missing for saves.js/defenses.js: recommend a separate finding check.
