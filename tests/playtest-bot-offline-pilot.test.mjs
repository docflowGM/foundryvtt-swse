/**
 * Playtest Bot Phase A offline pilot (test tooling only).
 *
 * Runs the five-character offline pilot (one per heroic class) twice in separate processes and checks: fixed
 * denominators, OFFLINE_TESTED as the only certification, identical normalized decisions across runs, single-scenario
 * replay from the recorded recipe, and the negative controls (illegal feat refused at the step and at finalization).
 *
 * Offline evidence only: no world, no persistence, no rendering. Never FOUNDRY_TESTED.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { normalizeForComparison } from '../tools/playtest-bot/core/scenario.mjs';

const RUNNER = fileURLToPath(new URL('../tools/playtest-bot/offline/run-offline.mjs', import.meta.url));
const CONTROLS = fileURLToPath(new URL('../tools/playtest-bot/offline/negative-controls.mjs', import.meta.url));

function run(args) {
  const r = spawnSync(process.execPath, [RUNNER, ...args], { encoding: 'utf8', timeout: 300000 });
  return r;
}

const work = mkdtempSync(join(tmpdir(), 'swse-playtest-'));
test.after(() => rmSync(work, { recursive: true, force: true }));

const dirA = join(work, 'a');
const dirB = join(work, 'b');
let runA;
let runB;

test('offline pilot: 5 of 5 chargen scenarios PASS, denominators fixed, OFFLINE_TESTED only', () => {
  const r = run(['--seed', '20261216', '--count', '5', '--out', dirA]);
  assert.equal(r.status, 0, r.stderr);
  runA = JSON.parse(readFileSync(join(dirA, 'run.json'), 'utf8'));
  assert.deepEqual(runA.catalog.denominators, { chargen: 5, 'levelup-base': 20, 'levelup-deep': 10 });
  const chargen = runA.results.filter((x) => x.suite === 'chargen');
  assert.equal(chargen.length, 5);
  assert.deepEqual(chargen.map((x) => x.startingClass), ['Jedi', 'Noble', 'Scoundrel', 'Scout', 'Soldier']);
  for (const x of chargen) {
    assert.equal(x.status, 'PASS', `${x.scenarioId}: ${x.reason} ${x.detail}`);
    assert.equal(x.certification, 'OFFLINE_TESTED');
    assert.equal(x.preflight.ok, true);
    assert.ok(x.coverageSnapshot, 'coverage snapshot persisted for replay');
  }
  const levelup = runA.results.filter((x) => x.suite !== 'chargen');
  assert.equal(levelup.length, 30);
  assert.ok(levelup.every((x) => x.status === 'NOT_IMPLEMENTED' && x.certification === null), 'level-up is not claimed offline');
  assert.ok(runA.results.every((x) => x.certification !== 'FOUNDRY_TESTED' && x.certification !== 'UI_TESTED'));
  assert.equal(runA.environment.featChoiceRegistry, 'preloaded');
});

test('offline pilot is deterministic: a second run makes identical normalized decisions', () => {
  const r = run(['--seed', '20261216', '--count', '5', '--out', dirB]);
  assert.equal(r.status, 0, r.stderr);
  runB = JSON.parse(readFileSync(join(dirB, 'run.json'), 'utf8'));
  for (const id of ['A-001', 'A-002', 'A-003', 'A-004', 'A-005']) {
    const ta = JSON.parse(readFileSync(join(dirA, 'traces', `${id}.json`), 'utf8'));
    const tb = JSON.parse(readFileSync(join(dirB, 'traces', `${id}.json`), 'utf8'));
    assert.deepEqual(normalizeForComparison(tb), normalizeForComparison(ta), id);
  }
  assert.equal(runB.catalog.fingerprint, runA.catalog.fingerprint);
});

test('a single scenario replays from its recorded recipe without the scenarios before it', () => {
  const r = run(['--replay', join(dirA, 'run.json'), '--scenario', 'A-004']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.comparison.identical, true);
  assert.equal(out.replayStatus, 'PASS');
});

test('negative controls: an illegal feat is refused at the step and blocked at finalization', () => {
  const r = spawnSync(process.execPath, [CONTROLS], { encoding: 'utf8', timeout: 300000 });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const results = JSON.parse(r.stdout);
  const nc1 = results.find((x) => x.id === 'NC-1');
  const nc2 = results.find((x) => x.id === 'NC-2');
  assert.equal(nc1.draftChanged, false);
  assert.equal(nc2.legalBuildPreflightOk, true);
  assert.equal(nc2.tamperedPreflightOk, false);
});
