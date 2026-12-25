import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildRegistry } from '../tools/functional-coverage/build.mjs';
import { ROOT_CAUSES } from '../tools/functional-coverage/findings.mjs';

const { registry, problems } = await buildRegistry();
const committed = JSON.parse(await readFile(new URL('../docs/audits/functional-coverage/functional-registry.json', import.meta.url), 'utf8'));

test('every drawn control belongs to a function and is answered by live code', () => {
  assert.deepEqual(problems, [], 'Fix the link, or add the control to tools/functional-coverage/catalog.mjs.');
});

test('the scan still sees the system (an empty scan would pass everything)', () => {
  assert.ok(registry.totals.namedControls > 600, `only ${registry.totals.namedControls} controls found`);
  assert.ok(registry.totals.liveModules > 1200, `only ${registry.totals.liveModules} live modules found`);
});

test('nothing claims to work in Foundry on offline evidence', () => {
  for (const f of registry.functions) assert.deepEqual(f.live, { v13Gm: 'NOT_TESTED', v13Player: 'NOT_TESTED' }, f.id);
});

test('a function that is not ready names its finding, and every finding is explained', () => {
  for (const f of registry.functions) if (!['OFFLINE_READY', 'THIN_EVIDENCE'].includes(f.state)) assert.ok(f.findings.length, `${f.id} is ${f.state} without a finding`);
  const ids = new Set(registry.findings.map((f) => f.id));
  assert.equal(ids.size, registry.findings.length, 'finding ids are unique');
  for (const f of registry.findings) assert.ok(/^P[0-3]$/.test(f.severity) && f.where.length && f.fix && ['reproduced', 'traced', 'suspected'].includes(f.evidence), f.id);
  for (const c of ROOT_CAUSES) for (const id of c.findings) assert.ok(ids.has(id), `${c.id} names ${id}`);
});

test('the committed registry lists the functions in the catalog', () => {
  const row = (f) => `${f.id} ${f.state}`;
  assert.deepEqual(committed.functions.map(row), registry.functions.map(row), 'Run: node tools/functional-coverage/build.mjs');
});
