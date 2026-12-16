#!/usr/bin/env node
/**
 * Import a run exported from the in-world QA Console (O-10: file import/export, no localhost bridge) and render it with
 * the shared reporter: run.json, report.md, junit.xml and traces/<scenarioId>.json.
 *
 *   node tools/playtest-bot/report/import-run.mjs <exported>.run.json [--out <dir>]
 *
 * TEST TOOLING ONLY. The import validates the bundle before rendering: the catalog is rebuilt from (runSeed, count) and
 * its fingerprint must match, every slot must be present exactly once, and no result may claim a certification its
 * layer cannot grant. A bundle that fails validation is rejected, never "repaired".
 */

import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildCatalog } from '../core/catalog.mjs';
import { CERTIFICATION, EXECUTION_LAYER, STATUS, SUITE } from '../core/scenario.mjs';
import { writeRun } from './reporter.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const LAYER_CERT = { [EXECUTION_LAYER.OFFLINE]: CERTIFICATION.OFFLINE_TESTED, [EXECUTION_LAYER.FAST]: CERTIFICATION.FOUNDRY_TESTED, [EXECUTION_LAYER.UI]: CERTIFICATION.UI_TESTED };

/** @returns {string[]} problems; empty means the bundle is consistent */
export function validateBundle(bundle) {
  const problems = [];
  if (!bundle?.catalog?.runSeed || !bundle?.catalog?.count) return ['bundle has no catalog (runSeed, count)'];
  const catalog = buildCatalog({ runSeed: bundle.catalog.runSeed, count: bundle.catalog.count });
  if (catalog.fingerprint !== bundle.catalog.fingerprint) problems.push(`catalog fingerprint ${bundle.catalog.fingerprint} does not match ${catalog.fingerprint} (catalog code changed, or the file was edited)`);
  for (const suite of Object.values(SUITE)) {
    const want = catalog.suites[suite].map((s) => s.scenarioId).sort();
    const have = (bundle.results ?? []).filter((r) => r.suite === suite).map((r) => r.scenarioId).sort();
    if (JSON.stringify(want) !== JSON.stringify(have)) problems.push(`${suite}: expected ${want.length} slots, found ${have.length} (missing ${want.filter((x) => !have.includes(x)).join(', ') || 'none'})`);
  }
  for (const r of bundle.results ?? []) {
    if (!r.certification) continue;
    if (r.status !== STATUS.PASS) problems.push(`${r.scenarioId}: certification ${r.certification} on a ${r.status} result`);
    if (r.certification !== LAYER_CERT[bundle.layer]) problems.push(`${r.scenarioId}: ${r.certification} cannot be granted by layer ${bundle.layer}`);
    if (bundle.mode === 'probe') problems.push(`${r.scenarioId}: probe runs never certify`);
  }
  return problems;
}

export function bundleToRun(bundle) {
  const traces = bundle.traces ?? {};
  const { traces: _t, ...rest } = bundle;
  return { ...rest, results: bundle.results.map((r) => ({ ...r, trace: traces[r.scenarioId] ?? null })) };
}

function main() {
  const argv = process.argv.slice(2);
  const file = argv.find((a) => !a.startsWith('--'));
  const outIdx = argv.indexOf('--out');
  if (!file) { process.stderr.write('usage: import-run.mjs <exported>.run.json [--out dir]\n'); return 2; }
  const bundle = JSON.parse(readFileSync(file, 'utf8'));
  const problems = validateBundle(bundle);
  if (problems.length) {
    process.stderr.write(`rejected ${file}:\n${problems.map((p) => `  - ${p}`).join('\n')}\n`);
    return 1;
  }
  const run = bundleToRun(bundle);
  const outDir = resolve(outIdx >= 0 ? argv[outIdx + 1] : join(ROOT, 'tools/playtest-bot/.runs', run.runId));
  run.outRel = relative(ROOT, outDir);
  writeRun(run, outDir);
  const chargen = run.results.filter((r) => r.suite === SUITE.CHARGEN);
  process.stdout.write(`${run.layer} ${run.mode ?? ''} chargen: ${chargen.filter((r) => r.status === STATUS.PASS).length}/${run.catalog.denominators[SUITE.CHARGEN]} PASS; reload verification ${run.reloadVerification?.status ?? 'n/a'}\n`);
  process.stdout.write(`report: ${join(run.outRel, 'report.md')}\n`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main());
