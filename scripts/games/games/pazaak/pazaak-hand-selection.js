/**
 * Pazaak Player Hand selection (UI-only state). A hand card is selected first; one play panel then offers the choices that card needs
 * (none / plus-or-minus / +1,+2,-1,-2). Nothing here decides legality: `canPlay` comes from the view model and the engine stays the
 * authority when the play action is submitted.
 */
export function choiceModeFor(card = {}) {
  if (card.signAndValue === true) return 'range';
  if (card.signOnly === true) return 'sign';
  return 'plain';
}

/** Selection state for the panel. An unknown or absent id clears the selection. */
export function selectionState(cards = [], selectedId = null) {
  const list = Array.isArray(cards) ? cards : [];
  const card = list.find((c) => c && String(c.id) === String(selectedId)) ?? null;
  if (!card) return { selectedId: null, mode: null, canPlay: false, label: 'Select a card from your hand.', preview: '', reason: '' };
  return {
    selectedId: String(card.id),
    mode: choiceModeFor(card),
    canPlay: card.canPlay === true,
    label: card.canPlay === true ? `Selected: ${card.label}` : `${card.label} cannot be played right now.`,
    preview: card.preview ?? '',
    reason: card.canPlay === true ? '' : (card.disabledReason ?? '')
  };
}

/** Arrow / Home / End movement between hand cards (wraps). Returns the new id or null for other keys. */
export function nextHandCardId(cards = [], currentId = null, key = '') {
  const ids = (Array.isArray(cards) ? cards : []).map((c) => String(c.id));
  if (!ids.length) return null;
  const i = Math.max(0, ids.indexOf(String(currentId)));
  switch (key) {
    case 'ArrowRight': case 'ArrowDown': return ids[(i + 1) % ids.length];
    case 'ArrowLeft': case 'ArrowUp': return ids[(i - 1 + ids.length) % ids.length];
    case 'Home': return ids[0];
    case 'End': return ids[ids.length - 1];
    default: return null;
  }
}
