/**
 * Live verification helpers (pure; no production imports — testable in Node).
 *
 * TEST TOOLING ONLY.
 * - previewVsPersisted: the compiled plan the finalizer was about to apply (dryRun preview) against what the world
 *   actor actually holds after Confirm. These are CROSS_CHECK_ONLY claims: agreement proves persistence fidelity, not
 *   rules correctness (that is the oracle's job).
 * - persistedSnapshot / compareSnapshots: a normalized view of a persisted actor, taken after finalization and compared
 *   again after a world reload (directive step 14). Volatile fields (document ids, timestamps) are excluded.
 */

import { ORACLE_COVERAGE } from '../core/scenario.mjs';

const sorted = (list) => [...(list ?? [])].map(String).sort();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function claim(id, expected, actual, note = null) {
  const evaluable = expected !== null && expected !== undefined && actual !== null && actual !== undefined;
  return {
    id,
    expected,
    actual,
    oracleCoverage: evaluable ? ORACLE_COVERAGE.CROSS_CHECK_ONLY : ORACLE_COVERAGE.NOT_VERIFIED,
    passed: evaluable ? same(expected, actual) : null,
    citation: null,
    note: note ?? (evaluable ? 'dryRun preview vs persisted world actor' : 'not evaluable from this evidence')
  };
}

/** @returns {object[]} claims; any passed === false is a FAIL_PERSISTENCE finding */
export function previewVsPersisted(preview, persisted) {
  const abil = (ev) => Object.fromEntries(Object.entries(ev?.abilities ?? {}).map(([k, v]) => [k, v?.base ?? null]));
  return [
    claim('persist.level', preview?.level, persisted?.level),
    claim('persist.class-items', sorted(preview?.classItems), sorted(persisted?.classItems)),
    claim('persist.feats', sorted(preview?.featNames), sorted(persisted?.featNames)),
    claim('persist.talents', sorted(preview?.talentNames), sorted(persisted?.talentNames)),
    claim('persist.trained-skills', sorted(preview?.trainedSkills), sorted(persisted?.trainedSkills)),
    claim('persist.ability-base', abil(preview), abil(persisted)),
    claim('persist.hp-max', preview?.hpMax, persisted?.hpMax),
    claim('persist.force-points-max', preview?.forcePointsMax, persisted?.forcePointsMax),
    claim('persist.credits', preview?.creditSettlementAmount, persisted?.creditSettlementAmount,
      'plan credit settlement vs persisted system.credits (fresh actor starts at 0)')
  ];
}

/** Plain, prepared view of a live actor for evidenceFromActor (prepared system data includes derived values). */
export function actorView(actor) {
  return {
    name: actor?.name ?? null,
    type: actor?.type ?? null,
    system: JSON.parse(JSON.stringify(actor?.system ?? {})),
    // Class items keep their level: the level-up oracle checks class levels against the character level.
    items: [...(actor?.items ?? [])].map((i) => (i.type === 'class' ? { type: i.type, name: i.name, system: { level: i.system?.level ?? null } } : { type: i.type, name: i.name })),
    flags: { playtest: actor?.flags?.['foundryvtt-swse']?.playtest ?? null }
  };
}

/** Normalized persisted state for reload comparison. */
export function persistedSnapshot(view, evidence) {
  const itemCounts = {};
  for (const i of view?.items ?? []) itemCounts[i.type] = (itemCounts[i.type] ?? 0) + 1;
  return {
    name: view?.name ?? null,
    type: view?.type ?? null,
    level: evidence?.level ?? null,
    species: evidence?.speciesName ?? null,
    classItems: sorted(evidence?.classItems),
    feats: sorted(evidence?.featNames),
    talents: sorted(evidence?.talentNames),
    itemCounts: Object.fromEntries(Object.entries(itemCounts).sort()),
    abilities: evidence?.abilities ?? null,
    hpMax: evidence?.hpMax ?? null,
    hpValue: evidence?.hpValue ?? null,
    forcePointsMax: evidence?.forcePointsMax ?? null,
    credits: evidence?.creditSettlementAmount ?? null,
    trainedSkills: sorted(evidence?.trainedSkills),
    derived: evidence?.derived ?? null,
    completedSessionId: view?.system?.progression?.completedSessionId ?? null
  };
}

/** @returns {{ identical: boolean, differences: Array<{key: string, before: any, after: any}> }} */
export function compareSnapshots(before, after) {
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])].sort();
  const differences = keys.filter((k) => !same(before?.[k] ?? null, after?.[k] ?? null)).map((k) => ({ key: k, before: before?.[k] ?? null, after: after?.[k] ?? null }));
  return { identical: differences.length === 0, differences };
}

/**
 * Level-up: the compiled plan the finalizer was about to apply vs what the world actor holds afterwards.
 * CROSS_CHECK_ONLY: persistence fidelity of this transition, not rules correctness.
 * @param {object} plan     dryRun plan of the level-up session
 * @param {object} before   actorView() before Confirm
 * @param {object} after    actorView() after Confirm
 */
export function levelupPreviewVsPersisted(plan, before, after) {
  const set = plan?.set ?? {};
  const count = (items, key) => items.filter((i) => `${i.type}::${i.name}` === key).length;
  const added = (plan?.add?.items ?? []).map((i) => `${i.type}::${i.name}`);
  const beforeItems = before?.items ?? [];
  const afterItems = after?.items ?? [];
  const missing = [];
  const duplicated = [];
  for (const key of [...new Set(added)]) {
    const want = count(beforeItems, key) + added.filter((k) => k === key).length;
    const have = count(afterItems, key);
    if (have < want) missing.push(key);
    if (have > want) duplicated.push(key);
  }
  return [
    claim('persist.level', Object.prototype.hasOwnProperty.call(set, 'system.level') ? set['system.level'] : null, after?.system?.level ?? null),
    claim('persist.hp-max', Object.prototype.hasOwnProperty.call(set, 'system.hp.max') ? set['system.hp.max'] : null, after?.system?.hp?.max ?? null),
    claim('persist.added-items-present', [], missing, 'every item the plan adds exists on the persisted actor'),
    claim('persist.no-duplicate-grants', [], duplicated, 'no planned item was created more than once'),
    claim('persist.item-count', beforeItems.length + added.length - (plan?.delete?.items?.length ?? 0), afterItems.length, 'items before + added - deleted')
  ];
}
