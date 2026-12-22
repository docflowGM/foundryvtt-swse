/**
 * Replacing a background: withdraw what the previous one granted, keep everything else.
 *
 * The background materializer writes a field only when the new background has a value for it, and Foundry merges object fields on update, so
 * the previous background's bonuses, abilities and labels stayed behind. These helpers are pure and run only while a background is being
 * applied; nothing here scans or repairs saved characters.
 */

const FLAGS = 'flags.foundryvtt-swse.';
const LABEL_FIELD = Object.freeze({ occupation: 'profession', planet: 'planetOfOrigin', event: 'event' });
/** Flags only the background materializer writes. The occupation bonus and the class skills are reconciled where they are written. */
const LIST_FLAGS = Object.freeze(['backgroundPassiveEffects', 'backgroundLanguages', 'backgroundLanguageEntitlements', 'backgroundClassSkillChoices']);
const BONUS_LISTS = Object.freeze(['untrained', 'flat', 'conditional']);

const asArray = (value) => (Array.isArray(value) ? value : []);
const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

/** Updates that clear what the previous background left and `mutations` does not replace. */
export function staleBackgroundResets(actor, mutations) {
  const flags = actor?.flags?.['foundryvtt-swse'] || {};
  const resets = {};
  for (const flag of LIST_FLAGS) {
    if (!(FLAGS + flag in mutations) && asArray(flags[flag]).length) resets[FLAGS + flag] = [];
  }

  // Foundry merges this object, so each list the new background lacks has to be emptied by name.
  const bonusKey = `${FLAGS}backgroundBonuses`;
  const stale = BONUS_LISTS.filter((list) => asArray(flags.backgroundBonuses?.[list]).length && !mutations[bonusKey]?.[list]);
  if (stale.length) resets[bonusKey] = { ...mutations[bonusKey], ...Object.fromEntries(stale.map((list) => [list, []])) };

  // The label fields can be typed on the sheet, so one is cleared only while it still names the previous background.
  for (const previous of asArray(flags.backgroundLedger?.selectedBackgrounds)) {
    for (const field of ['background', LABEL_FIELD[previous?.category]]) {
      const key = `system.${field}`;
      if (field && previous?.name && !(key in mutations) && sameName(actor.system?.[field], previous.name)) resets[key] = '';
    }
  }
  return resets;
}

/**
 * The languages known after a background is applied. `owned` records the ones only the background added, which is the proof needed to
 * withdraw them later. A language known from another source is never owned. A character saved before this record existed owns none, so
 * none of its languages is ever removed.
 *
 * @param {string[]} known     languages the character knows now
 * @param {string[]} owned     languages the previous background added
 * @param {string[]} granted   languages the new background grants
 */
export function reconcileBackgroundLanguages({ known = [], owned = [], granted = [] }) {
  const has = (list, name) => list.some((entry) => sameName(entry, name));
  const removed = known.filter((name) => has(owned, name) && !has(granted, name));
  const kept = known.filter((name) => !has(removed, name));
  const added = granted.filter((name) => !has(kept, name));
  return { languages: [...kept, ...added], owned: [...kept.filter((name) => has(owned, name)), ...added], added, removed };
}
