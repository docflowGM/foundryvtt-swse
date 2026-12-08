// PKG-E1 characterization matrix for the follower-talent repeatability behavior (decoration of registry entries + the max-count duplicate check).
export async function runMatrix({ TalentRegistry, TalentStep, FOLLOWER_TALENT_CONFIG }) {
  const names = [...Object.keys(FOLLOWER_TALENT_CONFIG), 'Weapon Focus', 'Dodge', ''];
  const out = { decorated: [], duplicate: [] };
  for (const name of names) {
    const doc = { _id: `id-${name}`, id: `id-${name}`, name, type: 'talent', system: { talentCategory: 'misc' } };
    // Registry build path: normalize, then (since the fold) the registered decorators. The removed patch wrapped _normalizeEntry itself, so for it the first call suffices.
    const normalized = TalentRegistry._normalizeEntry(doc);
    out.decorated.push(JSON.parse(JSON.stringify(TalentRegistry._decorateEntry ? TalentRegistry._decorateEntry(normalized) : normalized)));
  }
  const warns = [];
  globalThis.ui = { notifications: { warn: (m) => warns.push(m) } };
  for (const name of names) for (const owned of [0, 1, 2, 3, 4]) for (const pending of [0, 1, 3]) {
    const step = Object.create(TalentStep.prototype);
    step._slotType = 'class';
    step._getCommittedTalentSelections = () => Array.from({ length: pending }, () => ({ name }));
    step._entryMatchesCurrentSlot = () => false;
    step._getTalentIdentityKeys = (t) => [String(t?.name || '').toLowerCase()].filter(Boolean);
    step._getSelectedTalentKeys = () => new Set();
    step._getOwnedTalentKeys = () => new Set();
    const shell = { actor: { items: Array.from({ length: owned }, () => ({ type: 'talent', name })) } };
    warns.length = 0;
    const talent = { name, id: `id-${name}`, system: {} };
    let r; try { r = step._isTalentAlreadyTakenElsewhere(talent, shell); } catch (e) { r = `THROWS:${e.message}`; }
    out.duplicate.push({ name, owned, pending, r, warned: warns.length });
  }
  return out;
}
