/**
 * Records WHEN a feat, talent or Force item was acquired: the character level for every item this event creates, and the class and class
 * level for items that came from a class (a class feat slot, a talent, an automatic class grant). A general feat has no class, so its class
 * fields stay null on purpose. Only empty fields are filled; an entry that already names its level keeps it.
 */
const STAMPED_TYPES = new Set(['feat', 'talent', 'force-power', 'force-regimen', 'force-technique', 'force-secret']);
const FIELDS = ['classId', 'className', 'classLevel', 'characterLevel'];

function isClassSourced(item, meta) {
  const slot = String(meta.slotType || '').toLowerCase();
  const source = String(meta.source || meta.grantSource || '').toLowerCase();
  if (item.type === 'talent') return !/heroic|general|species|background/.test(slot);
  return /^class\b/.test(slot) || /^(class|multiclass)\b/.test(source) || /^class-/.test(String(meta.selectionKey || ''));
}

/** Mutates the plan's new item specs in place; owned items are never touched. */
export function stampAcquisitionLevels(items, event) {
  const characterLevel = Number(event?.characterLevel);
  if (!Number.isInteger(characterLevel) || characterLevel < 1) return items;
  for (const item of items ?? []) {
    if (!STAMPED_TYPES.has(item?.type)) continue;
    const flags = item.flags?.['foundryvtt-swse']?.progression;
    const meta = { ...(flags ?? {}), ...Object.fromEntries(Object.entries(item.system?.acquisition ?? {}).filter(([, v]) => v !== null && v !== undefined)) };
    const values = { characterLevel };
    if (isClassSourced(item, meta)) Object.assign(values, { classId: event.classId ?? null, className: event.className ?? null, classLevel: event.classLevel ?? null });
    for (const target of [item.system?.acquisition, flags].filter(Boolean)) {
      for (const field of FIELDS) target[field] = target[field] || values[field] || null;
    }
  }
  return items;
}
