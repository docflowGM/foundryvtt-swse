/**
 * Level-up oracle (Mode B): checks one transition, before -> after, independently of production code.
 *
 * TEST TOOLING ONLY. Imports nothing from production (enforced by tests/playtest-bot-oracle.test.mjs).
 *
 * Coverage today:
 * - CROSS_CHECK_ONLY structural claims that need no rules table: exactly one level gained, class levels add up to the
 *   character level, the class change matches the scenario intent, HP rose, every previously owned item is kept, no
 *   duplicate class item. A failed structural claim fails the transition.
 * - Rules claims (BAB, defenses, talent/feat cadence, ability-increase levels, HP gain by hit die) are NOT_VERIFIED until a
 *   level-progression source table is transcribed and owner-verified, exactly like the chargen table. They are listed so
 *   the gap is visible in every report, never counted as passes.
 */

import { ORACLE_COVERAGE } from '../core/scenario.mjs';

const asNumber = (v) => (Number.isFinite(Number(v)) ? Number(v) : null);

/** Normalize an actor-like object (persisted actor view or offline mannequin) for the level-up oracle. */
export function levelupEvidence(actorLike) {
  const items = [...(actorLike?.items ?? [])].map((i) => ({ type: String(i?.type ?? ''), name: String(i?.name ?? ''), level: asNumber(i?.system?.level) }));
  const classes = items.filter((i) => i.type === 'class');
  return {
    level: asNumber(actorLike?.system?.level),
    classLevels: Object.fromEntries(classes.map((c) => [c.name, c.level])),
    classItemCount: classes.length,
    hpMax: asNumber(actorLike?.system?.hp?.max),
    itemKeys: items.map((i) => `${i.type}::${i.name}`).sort()
  };
}

function claim(list, id, { expected, actual, passed, coverage = ORACLE_COVERAGE.CROSS_CHECK_ONLY, note = null }) {
  const evaluable = passed !== null && passed !== undefined;
  list.push({ id, expected, actual, oracleCoverage: evaluable ? coverage : ORACLE_COVERAGE.NOT_VERIFIED, passed: evaluable ? passed : null, citation: null, note });
}

const RULE_CLAIMS_NOT_YET_SOURCED = ['levelup.bab', 'levelup.defenses', 'levelup.hp-gain-by-hit-die', 'levelup.feat-cadence', 'levelup.talent-cadence', 'levelup.ability-increase-levels'];

/**
 * @param {{ scenario: object, before: object, after: object }} args  before/after from levelupEvidence()
 * @returns {{ claims: object[], failures: object[], counts: object }}
 */
export function checkLevelup({ scenario, before, after }) {
  const claims = [];
  const intent = scenario?.intent ?? {};

  claim(claims, 'levelup.level-incremented', { expected: intent.toLevel ?? null, actual: after.level, passed: after.level === (intent.toLevel ?? (before.level ?? 0) + 1) && after.level === (before.level ?? 0) + 1 });

  const sum = Object.values(after.classLevels).reduce((a, b) => a + (b ?? 0), 0);
  const allKnown = Object.values(after.classLevels).every((v) => v !== null);
  claim(claims, 'levelup.class-levels-sum', { expected: after.level, actual: allKnown ? sum : null, passed: allKnown ? sum === after.level : null, note: allKnown ? null : 'a class item carries no level' });

  const beforeNames = Object.keys(before.classLevels);
  const afterNames = Object.keys(after.classLevels);
  const added = afterNames.filter((n) => !beforeNames.includes(n));
  const raised = beforeNames.filter((n) => (after.classLevels[n] ?? 0) === (before.classLevels[n] ?? 0) + 1);
  if (intent.takeNewClassThisLevel) {
    claim(claims, 'levelup.class-intent', { expected: 'one new class at level 1, existing classes unchanged', actual: { added, raised }, passed: added.length === 1 && after.classLevels[added[0]] === 1 && raised.length === 0 });
  } else {
    claim(claims, 'levelup.class-intent', { expected: 'no new class; exactly one owned class +1', actual: { added, raised }, passed: added.length === 0 && raised.length === 1 });
  }
  claim(claims, 'levelup.no-duplicate-class-items', { expected: afterNames.length, actual: after.classItemCount, passed: after.classItemCount === new Set(afterNames).size && after.classItemCount === afterNames.length });

  claim(claims, 'levelup.hp-increased', { expected: `> ${before.hpMax}`, actual: after.hpMax, passed: before.hpMax !== null && after.hpMax !== null ? after.hpMax > before.hpMax : null });

  const remaining = [...after.itemKeys];
  const missing = [];
  for (const key of before.itemKeys) {
    const at = remaining.indexOf(key);
    if (at >= 0) remaining.splice(at, 1); else missing.push(key);
  }
  claim(claims, 'levelup.prior-items-retained', { expected: 'every previously owned item still present', actual: missing.length ? { missing } : 'all present', passed: missing.length === 0 });

  for (const id of RULE_CLAIMS_NOT_YET_SOURCED) {
    claims.push({ id, expected: null, actual: null, oracleCoverage: ORACLE_COVERAGE.NOT_VERIFIED, passed: null, citation: null, note: 'no owner-verified level-progression source table yet' });
  }

  const failures = claims.filter((c) => c.passed === false);
  return {
    claims,
    failures,
    disagreements: [],
    counts: {
      independentPassed: claims.filter((c) => c.passed === true && c.oracleCoverage === ORACLE_COVERAGE.INDEPENDENT_SOURCE_BACKED).length,
      crossCheckPassed: claims.filter((c) => c.passed === true && c.oracleCoverage === ORACLE_COVERAGE.CROSS_CHECK_ONLY).length,
      notVerified: claims.filter((c) => c.oracleCoverage === ORACLE_COVERAGE.NOT_VERIFIED).length,
      failures: failures.length,
      disagreements: 0
    }
  };
}
