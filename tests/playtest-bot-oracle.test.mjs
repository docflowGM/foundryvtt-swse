/**
 * Playtest Bot oracle contracts (test tooling only): independence from production code, honest coverage labelling,
 * and detection of deliberately wrong values.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { checkChargen, loadCoreSource } from '../tools/playtest-bot/oracle/chargen-oracle.mjs';
import { ORACLE_COVERAGE } from '../tools/playtest-bot/core/scenario.mjs';

const ORACLE_DIR = new URL('../tools/playtest-bot/oracle/', import.meta.url);

test('oracle modules import nothing from production (scripts/, packs/, data/)', () => {
  const files = readdirSync(ORACLE_DIR).filter((f) => f.endsWith('.mjs'));
  assert.ok(files.length >= 2);
  for (const f of files) {
    const src = readFileSync(new URL(f, ORACLE_DIR), 'utf8');
    const specifiers = [...src.matchAll(/(?:import|from)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
    for (const s of specifiers) {
      assert.ok(!/scripts\/|packs\/|\/data\/|systems\/foundryvtt-swse/.test(s), `${f} imports production module ${s}`);
    }
  }
});

test('oracle source is transcribed for owner verification, not taken from repository data', () => {
  const src = loadCoreSource();
  assert.equal(src.verification.sourceVerified, false, 'flip only after the owner checks the printed book');
  assert.match(src.citationDefaults.book, /Core Rulebook/);
  for (const name of ['Jedi', 'Noble', 'Scoundrel', 'Scout', 'Soldier']) assert.ok(src.classes[name], name);
});

const soldierScenario = { scenarioId: 'A-005', intent: { startingClass: 'Soldier' } };
// Feat names come from the oracle's own source table and neutral placeholders, so this file never names a real feat
// (tools/architecture-census/feat-mechanical-matrix.mjs counts any top-level test naming a feat as evidence for that feat).
const SOLDIER_STARTING_FEATS = () => loadCoreSource().classes.Soldier.startingFeats.map((f) => f.name ?? f);
const goodEvidence = () => ({
  level: 1,
  speciesName: 'Kubaz',
  classItems: ['Soldier'],
  featNames: [...SOLDIER_STARTING_FEATS(), 'placeholder-chosen-feat-1'],
  talentNames: ['Melee Brute'],
  abilities: { str: { base: 10, racial: 0 }, dex: { base: 10, racial: 2 }, con: { base: 13, racial: -2 }, int: { base: 16, racial: 0 }, wis: { base: 12, racial: 0 }, cha: { base: 10, racial: 0 } },
  hpMax: 30,
  hpValue: 30,
  forcePointsMax: 5,
  trainedSkills: ['a', 'b', 'c', 'd', 'e', 'f'],
  credits: { diceFormula: '3d4', multiplier: 250, rollTotal: 10, amount: 2500, backgroundCredits: 0, wealthBonus: 0 },
  creditSettlementAmount: 2500,
  derived: null
});

test('a correct Soldier build raises no failures; unverified source claims are never counted as independent passes', () => {
  const r = checkChargen({ scenario: soldierScenario, evidence: goodEvidence() });
  assert.equal(r.failures.length, 0);
  assert.equal(r.counts.independentPassed, 0, 'source not yet owner-verified');
  assert.ok(r.counts.notVerified > 0);
  assert.ok(r.counts.crossCheckPassed >= 5);
});

test('deliberately wrong values are detected: disagreement while unverified, failure once verified', () => {
  const bad = { ...goodEvidence(), hpMax: 31, hpValue: 31 };
  const unverified = checkChargen({ scenario: soldierScenario, evidence: bad });
  assert.ok(unverified.disagreements.some((d) => d.id === 'hp.max.level1'));
  assert.equal(unverified.failures.length, 0);

  const verifiedSource = structuredClone(loadCoreSource());
  verifiedSource.verification.sourceVerified = true;
  const verified = checkChargen({ scenario: soldierScenario, evidence: bad, source: verifiedSource });
  assert.ok(verified.failures.some((f) => f.id === 'hp.max.level1' && f.oracleCoverage === ORACLE_COVERAGE.INDEPENDENT_SOURCE_BACKED));
});

test('internal-consistency failures fail regardless of source verification', () => {
  const twoClasses = { ...goodEvidence(), classItems: ['Soldier', 'Soldier'] };
  assert.ok(checkChargen({ scenario: soldierScenario, evidence: twoClasses }).failures.some((f) => f.id === 'class.single-record'));
  const doubleSettled = { ...goodEvidence(), creditSettlementAmount: 5000 };
  assert.ok(checkChargen({ scenario: soldierScenario, evidence: doubleSettled }).failures.some((f) => f.id === 'credits.settlement-matches'));
  const overspent = { ...goodEvidence(), abilities: { ...goodEvidence().abilities, str: { base: 18, racial: 0 } } };
  const r = checkChargen({ scenario: soldierScenario, evidence: overspent });
  assert.ok([...r.failures, ...r.disagreements].some((c) => c.id === 'attributes.point-buy-within-pool'));
});

test('species without a source entry make species-dependent counts NOT_VERIFIED rather than guessed', () => {
  const r = checkChargen({ scenario: soldierScenario, evidence: { ...goodEvidence(), speciesName: 'Unlisted' } });
  for (const id of ['skills.trained-count', 'feats.chosen-count']) {
    assert.equal(r.claims.find((c) => c.id === id).oracleCoverage, ORACLE_COVERAGE.NOT_VERIFIED, id);
  }
  const verifiedSource = structuredClone(loadCoreSource());
  verifiedSource.verification.sourceVerified = true;
  const human = checkChargen({ scenario: soldierScenario, evidence: { ...goodEvidence(), speciesName: 'Human', trainedSkills: Array(7).fill('x').map((x, i) => x + i), featNames: [...goodEvidence().featNames, 'placeholder-chosen-feat-2'] }, source: verifiedSource });
  assert.equal(human.claims.find((c) => c.id === 'skills.trained-count').passed, true);
  assert.equal(human.claims.find((c) => c.id === 'feats.chosen-count').passed, true);
});

test('oracle source file lives with the oracle (no hidden production fixture)', () => {
  assert.ok(readFileSync(join(ORACLE_DIR.pathname, 'sources/core-heroic-classes.source.json'), 'utf8').includes('"sourceVerified": false'));
});
