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
// Approved expansions keyed by canonical identity that are not yet active: the identity enters the population only when a machine
// declaration exists (canonical vocabulary + consumer contract). EXP-2's display name ("Staggering Attack") is already in the baseline
// as the Galaxy at War identity 192923f60db38831; the two identities are never merged and the census, which is name-keyed, must not
// count the Scum and Villainy identity until it differs on its own record. Activation is a separate, documented change.
export const PENDING_IDENTITY_EXPANSIONS = Object.freeze([
  {
    id: 'AUD-RQ-FEA-003/EXP-2',
    decided: '2026-12-07',
    authority: 'project owner (Phase 5C batches 2c/3a review)',
    reason: 'Scum and Villainy Staggering Attack (forgo feat-granted extra dice, AUD-RQ-FEA-006) may gain a typed machine declaration under the ECG-014 part C contract; the orphan name-matched hook stays unregistered',
    canonicalIds: Object.freeze(['c9c4130a55761330']),
    distinctFrom: Object.freeze(['192923f60db38831']),
    status: 'APPROVED_PENDING_MACHINE_DECLARATION'
  }
]);
// Baseline identities that left the population because the hook module that produced their divergence was retired (it was never
// registered). The baseline count above stays as written; a retirement is valid only with an owner direction and the exact identities.
export const RETIRED_HOOK_RESOLUTIONS = Object.freeze([
  {
    id: 'SKL-CUT-5B',
    decided: '2026-12-08',
    authority: 'project owner (Skill Engine hard cutover: delete dormant modules after transfer or out-of-scope classification)',
    reason: 'skill-feat-normalization-hooks.js and rebellion-species-skill-feat-normalization-hooks.js were deleted (docs/audits/skill-engine-hard-cutover.md, step 5b); each feat keeps its shipped pack rules, which the live readers consume',
    names: Object.freeze(['Fast Swimmer', 'Increased Agility', 'Keen Scent', 'Master Tracker', 'Nature Specialist', 'Sharp Senses', 'Sure Climber'])
  }
]);
export const RETIRED_NAMES = new Set(RETIRED_HOOK_RESOLUTIONS.flatMap((e) => e.names));
export const AUTHORIZED_NAMES = new Set(AUTHORIZED_EXPANSIONS.flatMap((e) => e.names));
export const AUTHORIZED_TOTAL = BASELINE_DIFFERING_FEATS - RETIRED_NAMES.size + AUTHORIZED_NAMES.size;
/** Asserts a differing-feat list is exactly the baseline, less the recorded retirements, plus the authorized expansions (count and identities). */
export function checkPopulation(assert, names, label) {
  const extra = names.filter((n) => AUTHORIZED_NAMES.has(n)).sort();
  assert.deepEqual(extra, [...AUTHORIZED_NAMES].sort(), `${label}: every authorized expansion identity is present`);
  assert.deepEqual(names.filter((n) => RETIRED_NAMES.has(n)), [], `${label}: no retired-hook identity remains in the population`);
  assert.equal(names.length - extra.length + RETIRED_NAMES.size, BASELINE_DIFFERING_FEATS, `${label}: the historical baseline population is unchanged (${BASELINE_DIFFERING_FEATS}, of which ${RETIRED_NAMES.size} resolved by hook retirement)`);
  assert.equal(names.length, AUTHORIZED_TOTAL, `${label}: baseline ${BASELINE_DIFFERING_FEATS} - retired ${RETIRED_NAMES.size} + authorized ${AUTHORIZED_NAMES.size}`);
}
export const populationNote = () => `Population: historical baseline ${BASELINE_DIFFERING_FEATS} differing feats (AUD-RQ-FEA-003, 2026-12-03)${RETIRED_HOOK_RESOLUTIONS.map((e) => ` - ${e.names.length} resolved by hook retirement (${e.id}, ${e.decided}: ${e.names.join(', ')})`).join('')} + ${AUTHORIZED_EXPANSIONS.map((e) => `${e.names.length} owner-authorized (${e.id}, ${e.decided}: ${e.names.join(', ')})`).join(' + ')} = ${AUTHORIZED_TOTAL}.${PENDING_IDENTITY_EXPANSIONS.map((e) => ` Approved, not yet active: ${e.id} (${e.decided}, canonical ${e.canonicalIds.join(', ')}; ${e.status}).`).join('')}`;
