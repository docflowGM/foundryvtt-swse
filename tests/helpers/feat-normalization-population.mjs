// AUD-RQ-FEA-003 pack-vs-hook population: the historical baseline and every owner-authorized expansion. The baseline (93 differing feats,
// owner ruling 2026-12-03) is preserved as written; an expansion is valid only with an owner decision and the exact identities it admits.
export const BASELINE_DIFFERING_FEATS = 93;
export const AUTHORIZED_EXPANSIONS = Object.freeze([
  {
    id: 'AUD-RQ-FEA-003/EXP-1',
    decided: '2026-12-05',
    authority: 'project owner (Phase 5C batch 2a review)',
    reason: 'Galaxy at War team feats gain the declarative TEAM_FEAT_SKILL_BONUS pack rule (scaling skill bonus); team-feat-normalization-hooks.js is an orphan hook with a different shape',
    names: Object.freeze(['Aquatic Specialists', 'Ascension Specialists', 'Covert Operatives', 'Medical Team', 'Mounted Regiment', 'Nimble Team', 'Slicer Team', 'Technical Experts', 'Tireless Squad', 'Unhindered Approach', 'Unified Squadron', 'Wary Sentries', 'Wilderness Specialists'])
  }
]);
export const AUTHORIZED_NAMES = new Set(AUTHORIZED_EXPANSIONS.flatMap((e) => e.names));
export const AUTHORIZED_TOTAL = BASELINE_DIFFERING_FEATS + AUTHORIZED_NAMES.size;
/** Asserts a differing-feat list is exactly the baseline plus the authorized expansions (count and identities). */
export function checkPopulation(assert, names, label) {
  const extra = names.filter((n) => AUTHORIZED_NAMES.has(n)).sort();
  assert.deepEqual(extra, [...AUTHORIZED_NAMES].sort(), `${label}: every authorized expansion identity is present`);
  assert.equal(names.length - extra.length, BASELINE_DIFFERING_FEATS, `${label}: the historical baseline population is unchanged (${BASELINE_DIFFERING_FEATS})`);
  assert.equal(names.length, AUTHORIZED_TOTAL, `${label}: baseline ${BASELINE_DIFFERING_FEATS} + authorized ${AUTHORIZED_NAMES.size}`);
}
export const populationNote = () => `Population: historical baseline ${BASELINE_DIFFERING_FEATS} differing feats (AUD-RQ-FEA-003, 2026-12-03) + ${AUTHORIZED_EXPANSIONS.map((e) => `${e.names.length} owner-authorized (${e.id}, ${e.decided}: ${e.names.join(', ')})`).join(' + ')} = ${AUTHORIZED_TOTAL}.`;
