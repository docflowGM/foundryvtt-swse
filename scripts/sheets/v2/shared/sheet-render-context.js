/**
 * Pure, self-contained helpers shared by the V2 actor sheets (action-economy view model and the render-context sanitizer).
 *
 * They used to be duplicated verbatim in vehicle-actor-sheet.js and character-like-sheet.js (F-UIS-002 / F-VEH-011) because importing one sheet from
 * the other would create a Vehicle -> Character dependency. Living here, neither sheet depends on the other. No shared state, no actor-type behaviour.
 */

export function toActionStateLabel(state, fallback = 'Available') {
  const key = String(state || '').toLowerCase();
  if (key === 'used' || key === 'spent' || key === 'unavailable') return 'Spent';
  if (key === 'degraded') return 'Degraded';
  if (key === 'readonly') return 'Read Only';
  if (key === 'reference') return 'Reference';
  return fallback;
}

export function buildActionPips(count = 1, current = count) {
  const max = Math.max(1, Number(count) || 1);
  const onCount = Math.max(0, Math.min(max, Number(current) || 0));
  return Array.from({ length: max }, (_unused, index) => ({ on: index < onCount }));
}

export function buildSheetActionEconomyContext({ turnState = null, state = null, breakdown = [], enforcementMode = 'loose', active = false } = {}) {
  const visual = state ?? {
    full: 'available',
    standard: 'available',
    move: 'available',
    swift: 'available'
  };
  const remaining = turnState?.remaining ?? {};
  const reactions = turnState?.reactions ?? {};
  const reactionMax = Math.max(1, Number(reactions.max ?? 1) || 1);
  const reactionCurrent = active ? Math.max(0, Math.min(reactionMax, Number(reactions.current ?? reactionMax) || 0)) : reactionMax;
  const freeStep = {
    key: 'free',
    label: 'Free',
    cssClass: 'is-free is-available',
    state: 'always',
    stateLabel: 'Always',
    canSpend: false,
    infinite: true,
    pips: [],
    tooltip: 'Free actions are unlimited, subject to GM discretion.'
  };

  const actionSteps = [
    { key: 'full-round', stateKey: 'full', label: 'Full-Round', fallbackAvailable: active ? ((remaining.standard ?? 1) > 0 && (remaining.move ?? 1) > 0) : true },
    { key: 'standard', stateKey: 'standard', label: 'Standard', fallbackAvailable: active ? (remaining.standard ?? 1) > 0 : true },
    { key: 'move', stateKey: 'move', label: 'Move', fallbackAvailable: active ? (remaining.move ?? 1) > 0 : true },
    { key: 'swift', stateKey: 'swift', label: 'Swift', fallbackAvailable: active ? (remaining.swift ?? 1) > 0 : true }
  ].map((step) => {
    const stateValue = active ? (visual[step.stateKey] || (step.fallbackAvailable ? 'available' : 'used')) : 'reference';
    const available = stateValue === 'available' || stateValue === 'degraded';
    return {
      key: step.key,
      label: step.label,
      state: stateValue,
      cssClass: `is-${stateValue}${available ? ' is-available' : ' is-spent'}`,
      stateLabel: active ? toActionStateLabel(stateValue) : 'Available',
      canSpend: active && available,
      infinite: false,
      pips: buildActionPips(1, available ? 1 : 0),
      tooltip: active ? `${step.label} action is ${toActionStateLabel(stateValue).toLowerCase()}.` : `${step.label} action is normally available on your turn.`
    };
  });

  const reactionStep = {
    key: 'reaction',
    label: 'Reactions',
    state: reactionCurrent > 0 ? 'available' : 'used',
    cssClass: `is-reaction ${reactionCurrent > 0 ? 'is-available' : 'is-spent'}`,
    stateLabel: active ? `${reactionCurrent} Left` : `${reactionMax} Left`,
    canSpend: active && reactionCurrent > 0,
    infinite: false,
    pips: buildActionPips(reactionMax, reactionCurrent),
    tooltip: active ? `${reactionCurrent} reaction(s) remaining this round.` : 'Reactions refresh on your turn.'
  };

  const summaryParts = [];
  for (const step of actionSteps) {
    if (!active || step.canSpend) summaryParts.push(step.label.replace('-Round', ''));
  }
  summaryParts.push('Free');
  if (!active || reactionCurrent > 0) summaryParts.push(`RX ${reactionCurrent}`);

  return {
    active,
    state: visual,
    turnState,
    breakdown: Array.isArray(breakdown) ? breakdown : [],
    enforcementMode,
    enforcementModeLabel: String(enforcementMode || 'loose').toUpperCase(),
    steps: [...actionSteps, freeStep, reactionStep],
    summary: summaryParts.length ? summaryParts.join(' · ') : 'No actions remaining',
    canUndo: active && Array.isArray(turnState?.history) && turnState.history.length > 0,
    canReset: active,
    reactionCurrent,
    reactionMax,
    readOnlyReason: active ? '' : 'Reference mode: add this actor to the current combat tracker to spend actions.'
  };
}

export function duplicateDataForContext(value, fallback = {}) {
  if (value == null) return value;
  try {
    return foundry?.utils?.duplicate?.(value) ?? structuredClone(value);
  } catch (_err) {
    try {
      return structuredClone(value);
    } catch (_cloneErr) {
      try {
        return JSON.parse(JSON.stringify(value));
      } catch (_jsonErr) {
        return fallback;
      }
    }
  }
}

export function documentToTemplateData(doc) {
  if (!doc || typeof doc !== 'object') return doc;
  const type = doc.type ?? doc.documentName ?? doc.constructor?.documentName ?? '';
  const system = duplicateDataForContext(doc.system ?? {}, {});
  const flags = duplicateDataForContext(doc.flags ?? {}, {});
  const ownership = duplicateDataForContext(doc.ownership ?? {}, {});
  const out = {
    id: doc.id ?? doc._id ?? null,
    _id: doc.id ?? doc._id ?? null,
    uuid: doc.uuid ?? null,
    name: doc.name ?? '',
    type,
    img: doc.img ?? '',
    system,
    flags,
    ownership,
    isOwner: doc.isOwner === true,
    limited: doc.limited === true
  };

  // Some legacy/partial templates still read actor.items directly. Provide a
  // safe item list instead of the live Collection/Document graph.
  if ((doc.documentName === 'Actor' || doc.constructor?.documentName === 'Actor' || doc.items) && doc.items) {
    try {
      out.items = Array.from(doc.items ?? []).map(item => documentToTemplateData(item));
    } catch (_err) {
      out.items = [];
    }
  }

  if ((doc.documentName === 'Actor' || doc.constructor?.documentName === 'Actor' || doc.effects) && doc.effects) {
    try {
      out.effects = Array.from(doc.effects ?? []).map(effect => documentToTemplateData(effect));
    } catch (_err) {
      out.effects = [];
    }
  }

  return out;
}

export function sanitizeSheetRenderContext(value, options = {}) {
  // FC-026: `seen` holds only the CURRENT ancestor chain (added on entry, removed on
  // exit), so a shared non-circular object may appear many times; only a true
  // cycle is dropped.
  const seen = new WeakSet();
  const skipKeys = new Set(options.skipKeys || []);
  const stubDocuments = options.documentMode === 'stub';
  const rootKey = options.rootKey || 'context';

  const sanitize = (entry, key = rootKey) => {
    if (entry == null) return entry;

    const type = typeof entry;
    if (type === 'string' || type === 'number' || type === 'boolean') return entry;
    if (type === 'bigint') return String(entry);
    if (type === 'function' || type === 'symbol') return undefined;

    if (entry instanceof Date) return entry.toISOString();
    if (typeof window !== 'undefined' && entry === window) return undefined;
    if (typeof globalThis !== 'undefined' && entry === globalThis) return undefined;
    if (typeof Window !== 'undefined' && entry instanceof Window) return undefined;
    if (typeof Document !== 'undefined' && entry instanceof Document) return undefined;
    if (typeof HTMLElement !== 'undefined' && entry instanceof HTMLElement) return undefined;
    if (typeof Node !== 'undefined' && entry instanceof Node) return undefined;
    if (typeof AbortController !== 'undefined' && entry instanceof AbortController) return undefined;
    if (typeof AbortSignal !== 'undefined' && entry instanceof AbortSignal) return undefined;

    if (entry?.documentName || entry?.constructor?.documentName) {
      if (stubDocuments) {
        return {
          id: entry.id ?? entry._id ?? null,
          uuid: entry.uuid ?? null,
          name: entry.name ?? '',
          type: entry.type ?? entry.documentName ?? entry.constructor?.documentName ?? key
        };
      }
      return sanitize(documentToTemplateData(entry), key);
    }

    if (seen.has(entry)) return undefined;
    seen.add(entry);
    try {
      return sanitizeContainer(entry, key);
    } finally {
      seen.delete(entry);
    }
  };

  const sanitizeContainer = (entry, key) => {
    if (Array.isArray(entry)) {
      return entry.map((child, index) => sanitize(child, `${key}[${index}]`)).filter(child => child !== undefined);
    }

    if (entry instanceof Map) {
      return Object.fromEntries(
        Array.from(entry.entries())
          .map(([mapKey, mapValue]) => [String(mapKey), sanitize(mapValue, String(mapKey))])
          .filter(([, mapValue]) => mapValue !== undefined)
      );
    }

    if (entry instanceof Set) {
      return Array.from(entry.values()).map((child, index) => sanitize(child, `${key}<${index}>`)).filter(child => child !== undefined);
    }

    const out = {};
    for (const [entryKey, entryValue] of Object.entries(entry)) {
      if (entryKey === 'app' || entryKey === 'document' || entryKey === 'shellHost') continue;
      if (skipKeys.has(entryKey)) continue;
      if (entryKey === 'window' || entryKey === 'ownerDocument' || entryKey === 'defaultView' || entryKey === 'view') continue;
      if (entryKey === 'element' || entryKey === 'html' || entryKey === 'form' || entryKey === 'listeners') continue;
      if (entryKey.startsWith('_') && entryKey !== '_id') continue;
      const clean = sanitize(entryValue, entryKey);
      if (clean !== undefined) out[entryKey] = clean;
    }
    return out;
  };

  return sanitize(value, rootKey);
}
