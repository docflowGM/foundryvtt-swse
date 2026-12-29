/**
 * Canonical Store launcher (WP-32 / S-1).
 *
 * Every launcher (follower Gear button, header control, sidebar control,
 * game.swse.openStore) resolves a purchasing actor here and opens the Holopad
 * Store through ShellRouter. It never opens the legacy SWSEStore window and never
 * infers a purchaser: a missing purchasing character is chosen explicitly by the
 * user, never defaulted (and never defaulted to Party Fund credits).
 *
 * Owner rulings: a player without a character is prompted to select one; a GM
 * with no purchasing character must choose a valid purchase context. A true
 * browse-only (non-checkout) Holopad state: a GM with no purchasing character opens the GM-only
 * GMStoreBrowseApp window, which hosts the same Store surface with no checkout; its "choose purchaser"
 * control calls back here with { choosePurchaser: true } to pick a character explicitly.
 */
import { ShellRouter } from '/systems/foundryvtt-swse/scripts/ui/shell/ShellRouter.js';

const PURCHASER_TYPES = new Set(['character']);

function isPurchaser(actor, allowTypes) {
  return !!actor && allowTypes.has(actor.type);
}

async function defaultChooseActor(candidates, { isGM }) {
  const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
  if (!DialogV2?.prompt) return null;
  const options = candidates.map(a => `<option value="${a.id}">${foundry.utils?.escapeHTML?.(a.name) ?? a.name}</option>`).join('');
  const label = isGM ? 'Choose the purchasing character for this store session.' : 'Select a character to shop with.';
  const id = await DialogV2.prompt({
    window: { title: 'Select Purchasing Character' },
    content: `<p>${label}</p><select name="actorId">${options}</select>`,
    ok: { label: 'Open Store', callback: (_e, button) => button.form.elements.actorId.value },
    rejectClose: false,
  });
  return candidates.find(a => a.id === id) ?? null;
}

/**
 * @param {Actor|null} actor Explicit actor from the launching surface, if any.
 * @param {object} [options]
 * @param {object} [options.deps] test seams: router, user, actors, chooseActor, notify
 * @param {Set<string>} [options.allowTypes] actor types accepted as purchasers
 * @returns {Promise<object|null>} the shell, or null when no store was opened
 */
export async function openStoreForActor(actor = null, options = {}) {
  const deps = options.deps ?? {};
  const router = deps.router ?? ShellRouter;
  const user = deps.user ?? globalThis.game?.user;
  const notify = deps.notify ?? globalThis.ui?.notifications;
  const allowTypes = options.allowTypes ?? PURCHASER_TYPES;
  const chooseActor = deps.chooseActor ?? defaultChooseActor;
  const routeOptions = options.routeOptions ?? {};

  if (isPurchaser(actor, allowTypes)) {
    return router.openSurface(actor, 'store', routeOptions);
  }

  // No explicit purchaser. Never infer one, except a player's own assigned character.
  const isGM = !!user?.isGM;
  if (!isGM && isPurchaser(user?.character, allowTypes) && user.character.isOwner !== false) {
    return router.openSurface(user.character, 'store', routeOptions);
  }

  // A GM with no explicit purchaser opens the non-checkout browse window first (no purchaser inferred).
  if (isGM && !options.choosePurchaser) {
    const openBrowse = deps.openBrowse ?? (async () => (await import('/systems/foundryvtt-swse/scripts/ui/shell/gm/GMStoreBrowseApp.js')).openGMStoreBrowse());
    return openBrowse();
  }

  const all = deps.actors ?? Array.from(globalThis.game?.actors?.contents ?? []);
  const candidates = all.filter(a => isPurchaser(a, allowTypes) && (isGM || a.isOwner));
  if (!candidates.length) {
    notify?.warn?.(isGM
      ? 'No purchasing character exists. Create a character to open the Holopad Store and check out.'
      : 'You have no character to shop with. Ask your GM to assign one.');
    return null;
  }
  const chosen = await chooseActor(candidates, { isGM });
  if (!isPurchaser(chosen, allowTypes)) {
    notify?.warn?.('Select a purchasing character to open the Holopad Store.');
    return null;
  }
  return router.openSurface(chosen, 'store', routeOptions);
}

export default openStoreForActor;
