/**
 * Independent chargen oracle (Directive v2 §5; owner safeguard 2).
 *
 * TEST TOOLING ONLY. Expected values come from oracle/sources/*.source.json (transcribed published rules, owner-verified)
 * and from the scenario's own intent. Nothing here imports production code, so a defect in a production calculator
 * cannot also appear in the expectation.
 *
 * Each claim records: id, expected (with its source citation), actual, and oracleCoverage:
 *   INDEPENDENT_SOURCE_BACKED  source entry is owner-verified against the printed book
 *   CROSS_CHECK_ONLY           internal consistency between two independently recorded facts (no rules value involved)
 *   NOT_VERIFIED               source entry exists but is not yet owner-verified, or the check could not be evaluated
 *
 * Outcome policy: a mismatch on an INDEPENDENT_SOURCE_BACKED or CROSS_CHECK_ONLY claim is FAIL_MECHANICS. A mismatch on a
 * NOT_VERIFIED claim is reported as an unverified-oracle disagreement (a warning that needs the owner), never as a pass
 * and never silently dropped.
 */

import { ORACLE_COVERAGE } from '../core/scenario.mjs';

export const CORE_SOURCE_URL = new URL('./sources/core-heroic-classes.source.json', import.meta.url);

/**
 * Load the transcribed source table. Works in Node (synchronous file read) and in the Foundry client, where the live
 * runner must first call `await loadCoreSourceAsync()` (fetch) and then pass the result as `source`. No static node:
 * import, so this module also loads in a browser.
 */
export function loadCoreSource() {
  const fs = globalThis.process?.getBuiltinModule?.('node:fs');
  if (!fs) throw new Error('loadCoreSource() is Node-only; in the browser use loadCoreSourceAsync()');
  return JSON.parse(fs.readFileSync(CORE_SOURCE_URL, 'utf8'));
}

export async function loadCoreSourceAsync() {
  if (globalThis.process?.getBuiltinModule?.('node:fs')) return loadCoreSource();
  const res = await fetch(CORE_SOURCE_URL);
  if (!res.ok) throw new Error(`could not load oracle source (${res.status})`);
  return res.json();
}

const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const mod = (score) => (Number.isFinite(score) ? Math.floor((score - 10) / 2) : null);

function claim(list, { id, expected, actual, coverage, citation = null, compare = (a, b) => a === b, note = null }) {
  const evaluable = expected !== undefined && expected !== null && actual !== undefined && actual !== null;
  const passed = evaluable ? compare(expected, actual) : null;
  list.push({ id, expected, actual, oracleCoverage: evaluable ? coverage : ORACLE_COVERAGE.NOT_VERIFIED, passed, citation, note: evaluable ? note : (note ?? 'not evaluable from this evidence') });
}

/**
 * @param {{ scenario: object, evidence: object, source?: object }} args
 * @returns {{ claims: object[], failures: object[], disagreements: object[], counts: object }}
 */
export function checkChargen({ scenario, evidence, source = loadCoreSource() }) {
  const verified = source.verification?.sourceVerified === true;
  const SRC = verified ? ORACLE_COVERAGE.INDEPENDENT_SOURCE_BACKED : ORACLE_COVERAGE.NOT_VERIFIED;
  const cite = (c) => ({ ...source.citationDefaults, ...(c ?? {}) });
  const cls = source.classes[scenario.intent.startingClass];
  const claims = [];

  // --- Consistency checks (no rules value involved) -------------------------------------------------------------
  claim(claims, { id: 'class.single-record', expected: 1, actual: evidence.classItems?.length, coverage: ORACLE_COVERAGE.CROSS_CHECK_ONLY, note: 'exactly one class item is granted by a level-one chargen' });
  claim(claims, { id: 'class.identity', expected: norm(scenario.intent.startingClass), actual: evidence.classItems?.[0] ? norm(evidence.classItems[0]) : null, coverage: ORACLE_COVERAGE.CROSS_CHECK_ONLY, note: 'class item matches the catalog-assigned class' });
  claim(claims, { id: 'level', expected: 1, actual: evidence.level, coverage: ORACLE_COVERAGE.CROSS_CHECK_ONLY });
  if (evidence.credits) {
    const c = evidence.credits;
    claim(claims, { id: 'credits.amount-consistent', expected: (c.rollTotal ?? NaN) * (c.multiplier ?? NaN) + (c.backgroundCredits ?? 0) + (c.wealthBonus ?? 0), actual: c.amount, coverage: ORACLE_COVERAGE.CROSS_CHECK_ONLY, note: `recorded amount = roll ${c.rollTotal} × ${c.multiplier} + background ${c.backgroundCredits ?? 0} + wealth ${c.wealthBonus ?? 0} (the background/wealth amounts themselves are production data, not source-checked)` });
    claim(claims, { id: 'credits.settlement-matches', expected: evidence.credits.amount, actual: evidence.creditSettlementAmount, coverage: ORACLE_COVERAGE.CROSS_CHECK_ONLY, note: 'credit settlement carries the resolved starting credits exactly once' });
  }

  // --- Source-backed rules values -------------------------------------------------------------------------------
  if (!cls) {
    claims.push({ id: 'class.source-entry', expected: scenario.intent.startingClass, actual: null, oracleCoverage: ORACLE_COVERAGE.NOT_VERIFIED, passed: null, note: 'no source entry for class' });
  } else {
    const final = (k) => (Number.isFinite(evidence.abilities?.[k]?.base) ? evidence.abilities[k].base + (evidence.abilities[k].racial ?? 0) : null);
    const conMod = mod(final('con'));
    const intMod = mod(final('int'));
    const speciesEntry = source.species[evidence.speciesName] ?? null;

    claim(claims, { id: 'hp.max.level1', expected: conMod === null ? null : cls.firstLevelHp + conMod, actual: evidence.hpMax, coverage: SRC, citation: cite(source.rules.hitPointsAtLevel1.citation), note: `${cls.firstLevelHp} + Con mod ${conMod}` });
    claim(claims, { id: 'hp.current-equals-max', expected: evidence.hpMax, actual: evidence.hpValue, coverage: ORACLE_COVERAGE.CROSS_CHECK_ONLY });
    claim(claims, { id: 'force-points.max.level1', expected: source.rules.forcePointsBase.value, actual: evidence.forcePointsMax, coverage: SRC, citation: cite(source.rules.forcePointsBase.citation) });

    const missing = cls.startingFeats.filter((f) => !(evidence.featNames ?? []).some((n) => norm(n) === norm(f)));
    claim(claims, { id: 'feats.starting-class-feats', expected: cls.startingFeats, actual: evidence.featNames ? cls.startingFeats.filter((f) => !missing.includes(f)) : null, coverage: SRC, citation: cite(), compare: () => missing.length === 0, note: missing.length ? `missing: ${missing.join(', ')}` : null });

    // Feats beyond the class starting set: 1 general feat, +1 for Humans. Other species with bonus-feat traits have no
    // source entry yet, so the check is NOT_VERIFIED for them rather than guessed.
    const extra = (evidence.featNames ?? []).filter((n) => !cls.startingFeats.some((f) => norm(f) === norm(n)));
    const expectedExtra = source.rules.generalFeatsAtLevel1.value + (speciesEntry?.bonusFeats ?? 0);
    claim(claims, { id: 'feats.chosen-count', expected: expectedExtra, actual: extra.length, coverage: speciesEntry ? SRC : ORACLE_COVERAGE.NOT_VERIFIED, citation: cite(source.rules.generalFeatsAtLevel1.citation), note: `chosen feats: ${extra.join(', ') || 'none'}; species ${evidence.speciesName} ${speciesEntry ? 'in' : 'not in'} source table` });

    const dupes = (evidence.featNames ?? []).filter((n, i, a) => a.findIndex((x) => norm(x) === norm(n)) !== i);
    claim(claims, { id: 'feats.no-duplicates', expected: 0, actual: dupes.length, coverage: ORACLE_COVERAGE.NOT_VERIFIED, note: dupes.length ? `duplicates: ${dupes.join(', ')} (repeatability needs a source ruling)` : 'repeatability not source-checked' });

    const expectedSkills = intMod === null ? null : Math.max(1, cls.trainedSkills + intMod) + (speciesEntry?.bonusTrainedSkills ?? 0);
    claim(claims, { id: 'skills.trained-count', expected: expectedSkills, actual: evidence.trainedSkills?.length, coverage: speciesEntry ? SRC : ORACLE_COVERAGE.NOT_VERIFIED, citation: cite(source.rules.trainedSkillsAtLevel1.citation), note: `${cls.trainedSkills} + Int mod ${intMod}${speciesEntry?.bonusTrainedSkills ? ` + ${speciesEntry.bonusTrainedSkills} species` : ''}; species without a source entry may grant more (reported, not assumed)` });

    claim(claims, { id: 'talents.count.level1', expected: source.rules.talentsAtLevel1.value, actual: evidence.talentNames?.length, coverage: SRC, citation: cite(source.rules.talentsAtLevel1.citation) });

    if (evidence.credits) {
      const [n, faces] = cls.startingCredits.dice.split('d').map(Number);
      claim(claims, { id: 'credits.formula', expected: `${cls.startingCredits.dice}×${cls.startingCredits.multiplier}`, actual: `${evidence.credits.diceFormula}×${evidence.credits.multiplier}`, coverage: SRC, citation: cite(), compare: () => norm(evidence.credits.diceFormula) === norm(cls.startingCredits.dice) && evidence.credits.multiplier === cls.startingCredits.multiplier });
      claim(claims, { id: 'credits.roll-in-range', expected: `${n}..${n * faces}`, actual: evidence.credits.rollTotal, coverage: SRC, citation: cite(), compare: () => evidence.credits.rollTotal >= n && evidence.credits.rollTotal <= n * faces });
    }

    // Point-buy budget: the allocation must not exceed the pool (source rule), computed from the base scores.
    const bases = ['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => evidence.abilities?.[k]?.base);
    if (bases.every(Number.isFinite)) {
      const pb = source.rules.pointBuy;
      const spent = bases.reduce((s, v) => s + (v === pb.startScore ? 0 : (pb.costs[String(v)] ?? Infinity)), 0);
      claim(claims, { id: 'attributes.point-buy-within-pool', expected: `<= ${pb.pool}`, actual: spent, coverage: SRC, citation: cite(pb.citation), compare: () => spent <= pb.pool, note: `bases ${bases.join('/')}` });
    }

    if (evidence.derived) {
      claim(claims, { id: 'bab.level1', expected: cls.babAtLevel1, actual: evidence.derived.bab, coverage: SRC, citation: cite() });
    }
  }

  const failures = claims.filter((c) => c.passed === false && c.oracleCoverage !== ORACLE_COVERAGE.NOT_VERIFIED);
  const disagreements = claims.filter((c) => c.passed === false && c.oracleCoverage === ORACLE_COVERAGE.NOT_VERIFIED);
  const counts = {
    total: claims.length,
    evaluated: claims.filter((c) => c.passed !== null).length,
    independentPassed: claims.filter((c) => c.passed === true && c.oracleCoverage === ORACLE_COVERAGE.INDEPENDENT_SOURCE_BACKED).length,
    crossCheckPassed: claims.filter((c) => c.passed === true && c.oracleCoverage === ORACLE_COVERAGE.CROSS_CHECK_ONLY).length,
    notVerified: claims.filter((c) => c.oracleCoverage === ORACLE_COVERAGE.NOT_VERIFIED).length,
    failures: failures.length,
    disagreements: disagreements.length
  };
  return { claims, failures, disagreements, counts, sourceVerified: verified };
}

