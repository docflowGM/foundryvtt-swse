# FC-088 Hotbar Actions: investigation (Agent 13)

Evidence labels: SI = source inspection, EXEC = executed offline test, LIVE = Foundry (none yet; nothing here is FOUNDRY_TESTED).

## Status on main (39fc9f50): OPEN (SI + EXEC)
`scripts/macros/item-macro.js` is unchanged since PR #1232. The ledger's "no causal file changed" holds.

## Expected v13 API (from core behavior as understood; verify live, see test)
- `Hooks.call("hotbarDrop", hotbar, data, slot)`: core treats a synchronous `=== false` return as "handled, skip default". Item drag data carries `{type:"Item", uuid}`.
- `game.user.assignHotbarMacro(macro, slot)` exists in v13 (User method); `Macro.create({type:"script", command})` commands run as async functions, so `await` in the command is valid.
- v13 compatibility in system.json: min 13, verified 14, max 14.

## Root causes
- D1 (SI+EXEC, `scripts/infrastructure/hooks/ui-hooks.js` `handleHotbarDrop`): the handler is `async`, so Hooks.call receives a Promise, never `false`. Core's default drop handling is not prevented and can run in parallel with ours (possible duplicate/competing slot assignment, or a failed default for Item data). Needs a synchronous return: start the async work un-awaited and `return false` synchronously, for Item drops only.
- D2 (SI+EXEC, ledger-confirmed cause): the macro command calls `item.actor.useItem(item)`. `SWSEV2BaseActor.useItem` (`scripts/actors/v2/base-actor.js:289`) handles `poison` only and otherwise calls `SWSEActorBase.useItem` (`scripts/actors/base/swse-actor-base.js:470`), a stub returning `null` with no message. Also `SWSEItem.roll()` (`scripts/items/base/swse-item-base.js:150`) delegates to `actor.useItem`, so it is circular for weapons.
- Secondary (SI): the command embeds a world-global `item.actor` lookup via `fromUuid`; for unlinked-token actors the UUID is a synthetic-actor path, which `fromUuid` resolves only when that token's scene is loaded. The macro should warn when the lookup fails (currently silent).

## Implementation-ready correction (unprotected files only)
1. `ui-hooks.js` (not protected): 
   ```js
   function handleHotbarDrop(bar, data, slot) {
     if (data?.type !== 'Item') return;          // let core handle others
     createItemMacro(data, slot).catch(err => ui.notifications?.error?.(`Hotbar macro failed: ${err.message}`));
     return false;                               // synchronous
   }
   ```
2. `item-macro.js`: command becomes `const item = await fromUuid(uuid); if (!item?.actor) return ui.notifications.warn(...); return game.swse?.useHotbarItem?.(item) ...` OR simply call a new unprotected module `scripts/macros/use-item-from-hotbar.js` exporting `useHotbarItem(item)`; avoid long inline strings. Also dedupe by `flags.foundryvtt-swse.itemUuid` rather than comparing command text.
3. `useHotbarItem(item)` routing (reuse, no new engine):
   - `poison`: `actor.useItem(item)` (existing).
   - `weapon`: reuse the sheet's canonical path, `actor.sheet._runCanonicalAttackWithPreroll(item, {source:'hotbar'})` (actor-sheet-base.js:1917). It includes the grapple confirm and `_applyActionEconomy`, which a direct `SWSERoll.rollAttack` call would skip. Open question for implementer: whether the sheet instance methods work when the sheet is not rendered (`_applyActionEconomy` references only actor + modules per SI; confirm live). If not, fall back to rendering the sheet first.
   - Other types (consumable/medpac, armor, equipment): there is NO existing use path to route to. Do not invent one; show `ui.notifications.warn("<name> has no hotbar use yet; open the sheet")` so it is no longer silent. Medpac/consumable effects are rules mechanics: record as pending decision below.
4. Replace the stub's silent `null` with a warning in a follow-up only if `swse-actor-base.js` is unprotected (verify against the manifest).

Protected boundary: none of ui-hooks.js, item-macro.js, base-actor.js, swse-actor-base.js, actor-sheet-base.js are in the combat/rolls globs; confirm against `data/audits/phase-5c-ratchet/protected-combat-contracts.json` hashes before editing. `SWSERoll.rollAttack` (scripts/rolls) is protected and is only called through the sheet, never modified.

## Tests
- Added: `tests/fc-088-hotbar-item-macro.test.mjs` (EXEC offline, passes): runs production `createItemMacro`, executes the generated command, and statically pins D1 and D2. It is a characterization test; after the fix it must be inverted (handler returns `false` synchronously; weapon routes to sheet attack; unsupported types warn).
- Live test (reproducible, console in a GM world with an actor owning a weapon, a Medpac and a poison; paste in the F12 console):
```js
const a = game.actors.getName("<ACTOR>"); const w = a.items.find(i=>i.type==="weapon");
// 1. hook return type
const r = Hooks.call("hotbarDrop", ui.hotbar, {type:"Item", uuid:w.uuid}, 9);
console.log("hook result", r, "slot9", game.user.hotbar[9]);   // expect false and a macro id; today: undefined result + possible double handling
// 2. press
const m = game.macros.get(game.user.hotbar[9]); await m.execute();   // expect attack roll dialog/chat; today: no chat, no warning
// 3. direct
console.log(await a.useItem(w));   // today: null
// 4. player: repeat as a player-owned actor; repeat with unlinked token actor (token.actor.items) 
```
  Then manual: drag a weapon from the actor sheet to a hotbar slot, press it with a target selected, in v13 and v14; repeat for Medpac and poison. Record pass/fail per type.

## Proposed owner decisions (for Doc)
- What a hotbar press must do for non-weapon, non-poison items (Medpac/consumables). Needs source-backed use rules (First Aid/Treat Injury Medpac use is a rules mechanic; do not infer). Until ruled, the correction only warns.
- Whether hotbar weapon attacks must go through sheet action-economy (recommended by consistency, not a rule).

## Remaining blockers
Live v13/v14 verification (no Foundry here); behavior of un-rendered sheet instances.
