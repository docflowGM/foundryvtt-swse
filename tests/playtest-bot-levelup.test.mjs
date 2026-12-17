/**
 * Playtest Bot Mode B (level-up) contracts: class-intent pools, the level-up oracle, level-up persistence checks, and the
 * offline level-up chains (real LevelupShell steps on production mannequin projections).
 *
 * Offline chain results are OFFLINE_TESTED evidence only; the Mode B acceptance gate requires the real LevelupShell,
 * finalization and persistence in a Foundry world. Names below are placeholders on purpose (feat-mechanical-matrix.mjs
 * counts top-level tests that name a feat as evidence for it).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { classPoolForIntent, offeredClasses } from '../tools/playtest-bot/drivers/levelup-adapters.mjs';
import { checkLevelup, levelupEvidence } from '../tools/playtest-bot/oracle/levelup-oracle.mjs';
import { levelupPreviewVsPersisted } from '../tools/playtest-bot/live/live-verify.mjs';
import { ORACLE_COVERAGE, STATUS, SUITE } from '../tools/playtest-bot/core/scenario.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const offered = offeredClasses({ classes: [
  { id: 'a', name: 'Alpha', isPrestige: false, isLocked: false },
  { id: 'b', name: 'Beta', isPrestige: false, isLocked: false },
  { id: 'p', name: 'Prestige One', isPrestige: true, isLocked: false },
  { id: 'l', name: 'Locked One', isPrestige: true, isLocked: true }
] });

test('offered classes exclude anything production marks locked', () => {
  assert.deepEqual(offered.map((c) => c.name), ['Alpha', 'Beta', 'Prestige One']);
});

test('class pool follows the intent: continue an owned class, or take a new base class (never prestige, never owned)', () => {
  assert.deepEqual(classPoolForIntent({ offered, owned: ['Alpha'], intent: { takeNewClassThisLevel: false } }).pool.map((c) => c.name), ['Alpha']);
  assert.deepEqual(classPoolForIntent({ offered, owned: ['Alpha'], intent: { takeNewClassThisLevel: true } }).pool.map((c) => c.name), ['Beta']);
  assert.equal(classPoolForIntent({ offered, owned: ['Alpha', 'Beta'], intent: { takeNewClassThisLevel: true } }).reason, 'COVERAGE_UNREACHED');
  assert.equal(classPoolForIntent({ offered, owned: ['Gamma'], intent: { takeNewClassThisLevel: false } }).reason, 'NO_LEGAL_CANDIDATES');
});

const actorLike = (level, classes, hp, extra = []) => ({
  system: { level, hp: { max: hp } },
  items: [...Object.entries(classes).map(([name, l]) => ({ type: 'class', name, system: { level: l } })), ...extra.map((n) => ({ type: 'feat', name: n }))]
});

test('level-up oracle: a correct same-class transition passes every structural claim and lists rules claims as NOT_VERIFIED', () => {
  const r = checkLevelup({
    scenario: { intent: { fromLevel: 2, toLevel: 3, takeNewClassThisLevel: false } },
    before: levelupEvidence(actorLike(2, { Alpha: 2 }, 20, ['x'])),
    after: levelupEvidence(actorLike(3, { Alpha: 3 }, 26, ['x', 'y']))
  });
  assert.equal(r.failures.length, 0, JSON.stringify(r.failures));
  assert.equal(r.counts.crossCheckPassed, 6);
  assert.equal(r.counts.independentPassed, 0, 'no owner-verified progression table yet');
  assert.ok(r.claims.filter((c) => c.oracleCoverage === ORACLE_COVERAGE.NOT_VERIFIED).length >= 6);
});

test('level-up oracle detects deliberately wrong transitions', () => {
  const scen = (take = false) => ({ intent: { fromLevel: 2, toLevel: 3, takeNewClassThisLevel: take } });
  const before = levelupEvidence(actorLike(2, { Alpha: 2 }, 20, ['x']));
  const ids = (r) => r.failures.map((f) => f.id);
  assert.ok(ids(checkLevelup({ scenario: scen(), before, after: levelupEvidence(actorLike(4, { Alpha: 4 }, 30, ['x'])) })).includes('levelup.level-incremented'));
  assert.ok(ids(checkLevelup({ scenario: scen(true), before, after: levelupEvidence(actorLike(3, { Alpha: 3 }, 26, ['x'])) })).includes('levelup.class-intent'), 'multiclass intent but same class raised');
  assert.ok(ids(checkLevelup({ scenario: scen(), before, after: levelupEvidence(actorLike(3, { Alpha: 3 }, 26, [])) })).includes('levelup.prior-items-retained'));
  assert.ok(ids(checkLevelup({ scenario: scen(), before, after: levelupEvidence(actorLike(3, { Alpha: 3 }, 20, ['x'])) })).includes('levelup.hp-increased'));
  assert.ok(ids(checkLevelup({ scenario: scen(), before, after: levelupEvidence(actorLike(3, { Alpha: 2 }, 26, ['x'])) })).includes('levelup.class-levels-sum'));
});

test('level-up preview vs persisted: missing and duplicated grants are failures', () => {
  const plan = { set: { 'system.level': 3, 'system.hp.max': 26 }, add: { items: [{ type: 'feat', name: 'y' }] } };
  const before = { items: [{ type: 'class', name: 'Alpha' }, { type: 'feat', name: 'x' }] };
  const ok = levelupPreviewVsPersisted(plan, before, { system: { level: 3, hp: { max: 26 } }, items: [...before.items, { type: 'feat', name: 'y' }] });
  assert.ok(ok.every((c) => c.passed !== false), JSON.stringify(ok));
  const missing = levelupPreviewVsPersisted(plan, before, { system: { level: 3, hp: { max: 26 } }, items: [...before.items] });
  assert.equal(missing.find((c) => c.id === 'persist.added-items-present').passed, false);
  const dup = levelupPreviewVsPersisted(plan, before, { system: { level: 3, hp: { max: 26 } }, items: [...before.items, { type: 'feat', name: 'y' }, { type: 'feat', name: 'y' }] });
  assert.equal(dup.find((c) => c.id === 'persist.no-duplicate-grants').passed, false);
});

test('offline level-up chains: every base and deep slot runs through real LevelupShell steps; single-slot replay reproduces', () => {
  const dir = mkdtempSync(join(tmpdir(), 'playtest-levelup-'));
  try {
    const runner = join(ROOT, 'tools/playtest-bot/offline/run-offline.mjs');
    execFileSync(process.execPath, [runner, '--seed', '20261216', '--count', '5', '--levelup', '--out', dir], { cwd: ROOT, stdio: 'pipe', timeout: 600000 });
    const run = JSON.parse(readFileSync(join(dir, 'run.json'), 'utf8'));
    assert.equal(run.levelupOffline.ran, true);
    for (const suite of [SUITE.LEVELUP_BASE, SUITE.LEVELUP_DEEP]) {
      const rs = run.results.filter((r) => r.suite === suite);
      assert.equal(rs.length, run.catalog.denominators[suite], `${suite} denominator`);
      for (const r of rs) {
        assert.equal(r.status, STATUS.PASS, `${r.scenarioId} ${r.reason} ${r.detail}`);
        assert.equal(r.certification, 'OFFLINE_TESTED', 'offline level-up never earns FOUNDRY_TESTED');
      }
    }
    const multi = run.results.filter((r) => r.intent?.takeNewClassThisLevel);
    assert.ok(multi.length >= 1);
    for (const r of multi) assert.equal(Object.keys(r.classAfter).length, 2, `${r.scenarioId} took a second class`);
    const replay = JSON.parse(execFileSync(process.execPath, [runner, '--replay', join(dir, 'run.json'), '--scenario', multi[0].scenarioId], { cwd: ROOT, stdio: 'pipe', timeout: 600000 }).toString());
    assert.equal(replay.comparison.identical, true, JSON.stringify(replay.comparison));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
