/**
 * Reporter: run.json (machine), report.md (human), junit.xml (CI/tracker), traces/<scenarioId>.json.
 *
 * TEST TOOLING ONLY. Denominators come from the catalog and are never recomputed from results: every slot appears in
 * every report, including NOT_IMPLEMENTED and BLOCKED_UPSTREAM slots. "N/N successful" is printed only from PASS counts
 * against the fixed denominator.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { STATUS, SUITE } from '../core/scenario.mjs';

const SUITE_ORDER = [SUITE.CHARGEN, SUITE.LEVELUP_BASE, SUITE.LEVELUP_DEEP];

export function summarize(run) {
  const suites = {};
  for (const suite of SUITE_ORDER) {
    const results = run.results.filter((r) => r.suite === suite);
    const byStatus = {};
    for (const r of results) byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
    const byReason = {};
    for (const r of results) if (r.reason) byReason[r.reason] = (byReason[r.reason] ?? 0) + 1;
    suites[suite] = {
      denominator: run.catalog.denominators[suite],
      reported: results.length,
      pass: byStatus[STATUS.PASS] ?? 0,
      byStatus,
      byReason,
      certification: results.filter((r) => r.certification).reduce((acc, r) => { acc[r.certification] = (acc[r.certification] ?? 0) + 1; return acc; }, {})
    };
    if (results.length !== suites[suite].denominator) suites[suite].denominatorMismatch = true;
  }
  return suites;
}

function escapeXml(s) {
  return String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
}

export function toJUnit(run) {
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', `<testsuites name="swse-playtest ${escapeXml(run.runId)}">`];
  for (const suite of SUITE_ORDER) {
    const results = run.results.filter((r) => r.suite === suite);
    const failures = results.filter((r) => r.status === STATUS.FAIL).length;
    const skipped = results.filter((r) => r.status !== STATUS.PASS && r.status !== STATUS.FAIL).length;
    lines.push(`  <testsuite name="${suite} [${run.layer}]" tests="${results.length}" failures="${failures}" skipped="${skipped}">`);
    for (const r of results) {
      const name = `${r.scenarioId} ${r.label ?? ''}`.trim();
      lines.push(`    <testcase classname="${suite}" name="${escapeXml(name)}" time="${((r.durationMs ?? 0) / 1000).toFixed(3)}">`);
      if (r.status === STATUS.FAIL) lines.push(`      <failure type="${escapeXml(r.reason)}" message="${escapeXml(r.detail)}"/>`);
      else if (r.status !== STATUS.PASS) lines.push(`      <skipped message="${escapeXml(`${r.status}${r.reason ? `/${r.reason}` : ''}: ${r.detail ?? ''}`)}"/>`);
      lines.push('    </testcase>');
    }
    lines.push('  </testsuite>');
  }
  lines.push('</testsuites>');
  return lines.join('\n');
}

export function toMarkdown(run) {
  const s = summarize(run);
  const out = [];
  out.push(`# SWSE Playtest Bot — ${run.layer} run ${run.runId}`);
  out.push('');
  const layerNote = run.layer === 'OFFLINE'
    ? 'Offline results certify OFFLINE_TESTED only. They are not Foundry evidence: nothing was materialized, persisted, reloaded or rendered.'
    : run.layer === 'FAST'
      ? `Fast Mode drove the real rendered progression shell in a Foundry world. A PASS earns FOUNDRY_TESTED only when Confirm finalized, the actor persisted and verification passed; it is never UI_TESTED. Mode: **${run.mode ?? 'unknown'}**${run.mode === 'probe' ? ' (Confirm was not pressed; nothing certifies)' : ''}.`
      : '';
  out.push(`> Layer **${run.layer}**. ${layerNote}`);
  out.push('');
  if (run.reloadVerification) {
    out.push(`Reload verification: **${run.reloadVerification.status}**${run.reloadVerification.detail ? ` — ${run.reloadVerification.detail}` : ''}${run.reloadVerification.checked ? ` (${run.reloadVerification.checked.filter((c) => c.identical).length}/${run.reloadVerification.checked.length} identical)` : ''}`);
    out.push('');
  }
  out.push('| Field | Value |');
  out.push('|---|---|');
  for (const [k, v] of Object.entries(run.environment)) out.push(`| ${k} | \`${typeof v === 'object' ? JSON.stringify(v) : v}\` |`);
  out.push(`| runSeed | \`${run.catalog.runSeed}\` |`);
  out.push(`| catalog fingerprint | \`${run.catalog.fingerprint}\` |`);
  out.push('');
  out.push('## Acceptance gates (fixed denominators)');
  out.push('');
  out.push('| Suite | Denominator | PASS | Statuses | Reasons |');
  out.push('|---|---:|---:|---|---|');
  for (const suite of SUITE_ORDER) {
    const x = s[suite];
    out.push(`| ${suite} | ${x.denominator} | ${x.pass} | ${Object.entries(x.byStatus).map(([k, v]) => `${k} ${v}`).join(', ')} | ${Object.entries(x.byReason).map(([k, v]) => `${k} ${v}`).join(', ') || '—'} |`);
  }
  out.push('');
  out.push('Each suite is a separate gate. A chargen PASS never implies a level-up PASS.');
  out.push('');
  out.push('## Coverage targets');
  out.push('');
  for (const t of run.catalog.coverageTargets) out.push(`- \`${t.id}\` — **${t.state}** — ${t.description}`);
  out.push('');
  out.push('## Chargen scenarios');
  out.push('');
  out.push('| Scenario | Class | Species | Status | Reason | Oracle (indep ✓ / cross ✓ / not verified / fail / disagree) | Cert |');
  out.push('|---|---|---|---|---|---|---|');
  for (const r of run.results.filter((x) => x.suite === SUITE.CHARGEN)) {
    const o = r.oracle?.counts;
    out.push(`| ${r.scenarioId} | ${r.startingClass} | ${r.species ?? '—'} | ${r.status} | ${r.reason ?? ''}${r.detail ? `: ${String(r.detail).replace(/\|/g, '/')}` : ''} | ${o ? `${o.independentPassed} / ${o.crossCheckPassed} / ${o.notVerified} / ${o.failures} / ${o.disagreements}` : '—'} | ${r.certification ?? '—'} |`);
  }
  const disagreements = run.results.flatMap((r) => (r.oracle?.disagreements ?? []).map((d) => ({ scenarioId: r.scenarioId, ...d })));
  if (disagreements.length) {
    out.push('');
    out.push('## Unverified-oracle disagreements (need owner review)');
    out.push('');
    out.push('The expected value comes from a source entry the owner has not yet verified against the printed book. These are not passes and not confirmed defects.');
    out.push('');
    for (const d of disagreements) out.push(`- ${d.scenarioId} \`${d.id}\`: expected \`${JSON.stringify(d.expected)}\`, actual \`${JSON.stringify(d.actual)}\`${d.note ? ` — ${d.note}` : ''}`);
  }
  const failures = run.results.filter((r) => r.status === STATUS.FAIL);
  if (failures.length) {
    out.push('');
    out.push('## Failures');
    for (const r of failures) {
      out.push('');
      out.push(`### ${r.scenarioId} — ${r.reason}`);
      out.push(`- detail: ${r.detail}`);
      out.push(`- seed: \`${r.seed}\`; failed step: \`${r.failedStep ?? '—'}\``);
      if (run.layer === 'FAST') out.push(`- replay: QA Console → seed \`${run.catalog.runSeed}\`, characters ${run.catalog.count}, scenario \`${r.scenarioId}\` → "Reproduce scenario by seed"`);
      else out.push(`- replay: \`node tools/playtest-bot/offline/run-offline.mjs --replay ${run.outRel ?? '<run-dir>'}/run.json --scenario ${r.scenarioId}\``);
      if (r.actorId) out.push(`- actor: \`${r.actorId}\` (retained, tagged)`);
      out.push(`- trace: \`traces/${r.scenarioId}.json\``);
    }
  }
  const findings = run.results.flatMap((r) => (r.findings ?? []).map((f) => ({ scenarioId: r.scenarioId, ...f })));
  if (findings.length) {
    out.push('');
    out.push('## Defect-candidate observations');
    out.push('');
    for (const f of findings) out.push(`- ${f.scenarioId} **${f.id}**: ${f.detail}`);
  }
  out.push('');
  out.push('## Level-up suites');
  out.push('');
  const ran = run.results.some((r) => (r.suite === SUITE.LEVELUP_BASE || r.suite === SUITE.LEVELUP_DEEP) && r.status !== STATUS.NOT_IMPLEMENTED);
  if (!ran) {
    out.push(`Mode B (level-up) did not run in this ${run.layer} run: all ${s[SUITE.LEVELUP_BASE].denominator} base and ${s[SUITE.LEVELUP_DEEP].denominator} deep slots are listed as NOT_IMPLEMENTED, or BLOCKED_UPSTREAM where their chargen actor did not pass.`);
  } else {
    if (run.layer === 'OFFLINE') out.push('> Offline level-up runs real LevelupShell steps on production mannequin projections of the previous level. It is OFFLINE_TESTED evidence only and never counts toward the Mode B gate, which needs the real LevelupShell, finalization and persistence in Foundry.');
    for (const suite of [SUITE.LEVELUP_BASE, SUITE.LEVELUP_DEEP]) {
      out.push('');
      out.push(`### ${suite} (${s[suite].pass}/${s[suite].denominator} PASS)`);
      out.push('');
      out.push('| Scenario | Transition | Classes after | Status | Reason | Oracle (cross ✓ / not verified / fail) | Cert |');
      out.push('|---|---|---|---|---|---|---|');
      for (const r of run.results.filter((x) => x.suite === suite)) {
        const o = r.oracle?.counts;
        out.push(`| ${r.scenarioId} | ${r.label ?? ''} | ${r.classAfter ? Object.entries(r.classAfter).map(([k, v]) => `${k} ${v}`).join(', ') : '—'} | ${r.status} | ${r.reason ?? ''}${r.detail ? `: ${String(r.detail).replace(/\|/g, '/')}` : ''} | ${o ? `${o.crossCheckPassed} / ${o.notVerified} / ${o.failures}` : '—'} | ${r.certification ?? '—'} |`);
      }
    }
  }
  out.push('');
  return out.join('\n');
}

export function writeRun(run, outDir) {
  mkdirSync(join(outDir, 'traces'), { recursive: true });
  for (const r of run.results) {
    if (r.trace) writeFileSync(join(outDir, 'traces', `${r.scenarioId}.json`), `${JSON.stringify(r.trace, null, 2)}\n`);
  }
  const slim = { ...run, results: run.results.map(({ trace, plan, session, ...rest }) => ({ ...rest, traceFile: trace ? `traces/${rest.scenarioId}.json` : null })) };
  writeFileSync(join(outDir, 'run.json'), `${JSON.stringify(slim, null, 2)}\n`);
  writeFileSync(join(outDir, 'report.md'), `${toMarkdown(run)}\n`);
  writeFileSync(join(outDir, 'junit.xml'), `${toJUnit(run)}\n`);
}
