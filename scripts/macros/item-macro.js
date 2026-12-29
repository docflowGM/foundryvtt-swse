/**
 * Item Macro functionality for SWSE
 * Creates macros from item drops on the hotbar
 */

// Static import keeps the hotbar-use module reachable from the runtime graph; the generated macro command
// loads the same module by URL at press time.
import { useHotbarItem } from './use-item-from-hotbar.js';

const SYSTEM_FLAG = 'foundryvtt-swse';

export { useHotbarItem };

/**
 * Create (or reuse) a macro from an item drop and assign it to a hotbar slot.
 * @param {Object} data - The drop data containing item UUID
 * @param {number} slot - The hotbar slot number
 */
export async function createItemMacro(data, slot) {
  if (!data?.uuid) {return;}

  const item = await fromUuid(data.uuid);
  if (!item) {return;}

  const command = `
    const item = await fromUuid(${JSON.stringify(data.uuid)});
    if (!item) {
      ui.notifications.warn("Hotbar item could not be found.");
    } else {
      const { useHotbarItem } = await import("/systems/foundryvtt-swse/scripts/macros/use-item-from-hotbar.js");
      return useHotbarItem(item);
    }
  `;

  let macro = game.macros.find(m => m.getFlag?.(SYSTEM_FLAG, 'itemUuid') === data.uuid
    || m.flags?.[SYSTEM_FLAG]?.itemUuid === data.uuid);

  if (!macro) {
    macro = await Macro.create({
      name: item.name,
      type: 'script',
      img: item.img,
      command,
      flags: { [SYSTEM_FLAG]: { itemMacro: true, itemUuid: data.uuid } }
    });
  }

  game.user.assignHotbarMacro(macro, slot);
}
