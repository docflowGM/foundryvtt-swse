/**
 * Functional coverage registry: build and check.
 *
 *   node tools/functional-coverage/build.mjs           write docs/audits/functional-coverage/{functional-registry.json,functional-matrix.md}
 *                                                      and the lifecycle, journey and context reports beside them
 *   node tools/functional-coverage/build.mjs --check   fail on a newly broken link; writes nothing
 *
 * The check gates only new breakage: a control no function claims, a control or button no code answers, an entry point or authority that
 * vanished or stopped loading. Known gaps are reviewed below. Fixing one never fails the check.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, scan } from './scan.mjs';
import { DOMAINS } from './catalog.mjs';
import { certify, renderReports } from './audit-reports.mjs';
import { AUDITED_COMMIT, AUDITED_ON, FINDINGS, LIFECYCLES, ROOT_CAUSES } from './findings.mjs';

const OUT = 'docs/audits/functional-coverage';
const readFile = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Controls the scan cannot connect, each read by hand. `finding` marks a real defect; the others are answered in a way the scan cannot see. */
export const REVIEWED_CONTROLS = {
  'data-action=change-skill-ability': 'answered through a change listener on the select, not by action name',
  'data-action=change-custom-skill-ability': 'answered through a change listener on the select, not by action name',
  'data-action=decrement-quantity': 'answered by the progression surface adapter',
  'data-action=increment-quantity': 'answered by the progression surface adapter',
  'data-mentor-ui-action=roster': 'finding FC-006',
  'data-mentor-ui-action=open-topics': 'finding FC-006',
  'data-mentor-ui-action=close-topics': 'finding FC-006'
};
for (const v of ['acknowledge', 'dismiss', 'read', 'unread']) REVIEWED_CONTROLS[`data-bulletin-preview-delivery-action=${v}`] = 'forwarded to gm-datapad.js by the bulletin controller';
for (const v of ['game-mark-reconciled', 'game-refund-escrow', 'game-reopen-settlement', 'select-trade']) REVIEWED_CONTROLS[`data-economy-action=${v}`] = 'forwarded to gm-datapad.js by the trade controller';

/** Buttons and links with no hook for code, per file: how many are known, and why. Form fields with a name are read on submit and are not counted. */
export const REVIEWED_UNWIRED = {
  'templates/shell/partials/surface-mentor.hbs': { count: 8, reason: 'finding FC-006' },
  'templates/apps/gm-store-dashboard.hbs': { count: 2, reason: 'finding FC-021' },
  'templates/shell/partials/surface-messenger.hbs': { count: 1, reason: 'decorative attach icon; the choices beside it work' },
  'scripts/ui/discovery/callout-manager.js': { count: 1, reason: 'answered through a class name built at run time' }
};

/** What each outcome means. LIVE is absent on purpose: only a session in Foundry can grant it. */
export const STATES = {
  OFFLINE_READY: 'Reachable, answered by live code, and its authority is run by automated tests. Not proven in Foundry.',
  THIN_EVIDENCE: 'Reachable and answered by live code, but no automated test runs its authority.',
  PARTIAL: 'Works in part; a verified gap leaves some of it incomplete.',
  MANUAL: 'Text only: the table applies it. Awaiting certification as manual.',
  BLOCKED_FOR_PLAYERS: 'Works for a GM; a player is refused.',
  BROKEN: 'Reachable, but it fails or does nothing.',
  UNREACHABLE: 'The code exists, but nobody can get to it.'
};

function matcher(entry) {
  const key = entry.includes('=') ? `data-${entry}` : `data-action=${entry}`;
  return new RegExp(`^${key.split('*').map(esc).join('.*')}$`);
}

export async function buildRegistry() {
  const s = scan(); const problems = [];
  const byId = new Map(FINDINGS.map((f) => [f.id, f]));
  const tests = fs.readdirSync(path.join(ROOT, 'tests')).filter((f) => f.endsWith('.test.mjs')).map((f) => ({ name: f, text: readFile(`tests/${f}`) }));
  const testsFor = (authority) => {
    const rel = esc(authority.replace(/^scripts\//, ''));
    const runs = new RegExp(`(?:\\bfrom|\\bimport)\\b[^;\\n]*${rel}`); const names = new RegExp(rel);
    return { run: tests.filter((t) => runs.test(t.text)).map((t) => t.name), read: tests.filter((t) => names.test(t.text) && !runs.test(t.text)).map((t) => t.name) };
  };

  const claimed = new Map(); const functions = [];
  for (const d of DOMAINS) for (const f of d.functions) {
    const controls = []; const otherEntries = [];
    for (const e of f.entry) {
      if (e.startsWith('@')) {
        const [file, text] = [e.slice(1, e.indexOf('#')), e.slice(e.indexOf('#') + 1)];
        const loaded = file === 'index.js' || s.live.has(file) || s.rendered.has(file);
        if (!fs.existsSync(path.join(ROOT, file)) || !readFile(file).includes(text)) problems.push(`${f.id}: entry point "${text}" is gone from ${file}`);
        else if (!loaded) problems.push(`${f.id}: entry point ${file} is no longer loaded or drawn`);
        otherEntries.push({ file, text }); continue;
      }
      const re = matcher(e); const hit = s.controls.filter((c) => re.test(c.key));
      if (!hit.length) problems.push(`${f.id}: no rendered control matches "${e}"`);
      for (const c of hit) {
        const owner = claimed.get(c.key); if (owner === f.id) continue;
        if (owner) problems.push(`${c.key} is claimed by both ${owner} and ${f.id}`);
        claimed.set(c.key, f.id); controls.push(c);
      }
    }
    for (const a of f.authority) {
      if (!fs.existsSync(path.join(ROOT, a))) problems.push(`${f.id}: authority ${a} is gone`);
      else if (!s.live.has(a) && f.state !== 'UNREACHABLE') problems.push(`${f.id}: authority ${a} is no longer loaded`);
    }
    for (const id of f.findings ?? []) if (!byId.has(id)) problems.push(`${f.id}: unknown finding ${id}`);
    const evidence = f.authority.map(testsFor);
    const run = new Set(evidence.flatMap((x) => x.run)); const read = new Set(evidence.flatMap((x) => x.read).filter((t) => !run.has(t)));
    const state = f.state ?? (run.size ? 'OFFLINE_READY' : 'THIN_EVIDENCE');
    const passive = f.kind === 'passive'; const linked = (f.findings ?? []).map((id) => byId.get(id));
    functions.push({
      id: f.id, domain: d.key, name: f.name, role: f.role, kind: f.kind, state,
      dimensions: {
        exists: 'YES',
        exposed: passive ? 'NOT_APPLICABLE' : controls.length || otherEntries.length ? 'YES' : 'NO',
        reachable: passive ? 'NOT_APPLICABLE' : state === 'UNREACHABLE' ? 'NO' : 'YES',
        executable: { BROKEN: 'NO', BLOCKED_FOR_PLAYERS: 'GM_ONLY', UNREACHABLE: 'NO', PARTIAL: 'PARTIAL', MANUAL: 'AT_THE_TABLE' }[state] ?? 'TRACED',
        correct: run.size ? 'TESTS_RUN_IT' : read.size ? 'TESTS_READ_SOURCE_ONLY' : 'NO_TESTS',
        complete: linked.length ? 'KNOWN_GAP' : LIFECYCLES[f.id] ? 'TRACED' : 'NOT_TRACED'
      },
      live: { v13Gm: 'NOT_TESTED', v13Player: 'NOT_TESTED' },
      authority: f.authority, controls: controls.map((c) => c.key), entryPoints: otherEntries,
      sites: [...new Set(controls.flatMap((c) => c.sites))].sort(), handlers: [...new Set(controls.flatMap((c) => c.handlers.slice(0, 3)))].sort(),
      tests: { run: run.size, readSourceOnly: read.size, examples: [...run].slice(0, 5) },
      lifecycle: LIFECYCLES[f.id] ?? null, findings: f.findings ?? [],
      severity: linked.map((x) => x.severity).sort()[0] ?? null, ...(f.note ? { note: f.note } : {})
    });
  }

  for (const c of s.controls) {
    if (!claimed.has(c.key)) problems.push(`${c.key} (${c.sites[0]}) belongs to no function in catalog.mjs`);
    if (!c.handlers.length && !REVIEWED_CONTROLS[c.key]) problems.push(`${c.key} (${c.sites[0]}) is drawn but no live code answers it`);
  }
  const unwired = {};
  for (const u of s.unwired) if (!(u.element.startsWith('<select') && /\bname=/.test(u.element))) (unwired[u.file] ??= []).push(u.element);
  for (const [file, list] of Object.entries(unwired)) if (list.length > (REVIEWED_UNWIRED[file]?.count ?? 0)) problems.push(`${file} draws ${list.length} buttons or lists that no code can find (reviewed: ${REVIEWED_UNWIRED[file]?.count ?? 0}): ${list.at(-1)}`);

  const { ALL_COMMANDS, LAUNCHER_ALIASES } = await import(pathToFileURL(path.join(ROOT, 'scripts/commands/command-definitions.js')).href);
  const handlerText = s.code['scripts/commands/command-handlers.js'];
  const launchers = Object.values(LAUNCHER_ALIASES);
  const commands = ALL_COMMANDS.map((c) => ({ id: c.id, role: c.audience, name: c.path, state: handlerText.includes(`'${c.id}'`) ? 'AVAILABLE' : launchers.some((l) => c.id.endsWith(l)) ? 'LAUNCHER' : 'UNAVAILABLE', blocker: handlerText.includes(`'${c.id}'`) ? null : c.blocker }));
  const pack = (f) => readFile(f).split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const combatActions = [...pack('packs/combat-actions.db').map((r) => ['character', r]), ...pack('packs/ship-combat-actions.db').map((r) => ['ship', r])]
    .map(([scope, r]) => ({ id: r.system?.key ?? r._id, name: r.name, scope, actionType: r.system?.actionType ?? null, resolution: r.system?.resolutionMode ?? null, reachedFrom: scope === 'ship' ? 'Combat Action Browser only (FC-005)' : 'Combat tab' }));

  const tally = (list, key) => list.reduce((o, x) => { o[x[key]] = (o[x[key]] ?? 0) + 1; return o; }, {});
  const result = {
    problems, staleReviews: { controls: Object.keys(REVIEWED_CONTROLS).filter((k) => !s.controls.some((c) => c.key === k && !c.handlers.length)), unwired: Object.entries(REVIEWED_UNWIRED).filter(([f, r]) => (unwired[f]?.length ?? 0) < r.count).map(([f]) => f) },
    registry: {
      schema: 1, auditedCommit: AUDITED_COMMIT, auditedOn: AUDITED_ON,
      evidence: 'Static analysis, automated tests and a browser emulator. No function here has been run in Foundry, so none is certified as working.',
      states: STATES,
      totals: { functions: functions.length, byState: tally(functions, 'state'), byRole: tally(functions, 'role'), liveVerified: 0, commands: tally(commands, 'state'), combatActions: tally(combatActions, 'scope'), ...s.counts, unrenderedTemplates: s.unrenderedTemplates.length },
      domains: DOMAINS.map((d) => ({ key: d.key, title: d.title })),
      functions, findings: FINDINGS, rootCauses: ROOT_CAUSES, commands, combatActions,
      controls: s.controls.map((c) => ({ key: c.key, function: claimed.get(c.key) ?? null, answered: c.handlers.length > 0, ...(REVIEWED_CONTROLS[c.key] && !c.handlers.length ? { reviewed: REVIEWED_CONTROLS[c.key] } : {}) })),
      handlersWithoutControl: s.undrawn, unrenderedTemplates: s.unrenderedTemplates
    }
  };
  problems.push(...certify(result.registry));
  return result;
}

/** One record per line, so a change to one function is a one-line diff. */
function toJson(registry) {
  const lines = Object.entries(registry).map(([k, v]) => `  ${JSON.stringify(k)}: ${Array.isArray(v) && v.length ? `[\n${v.map((x) => `    ${JSON.stringify(x)}`).join(',\n')}\n  ]` : JSON.stringify(v)}`);
  return `{\n${lines.join(',\n')}\n}\n`;
}

function toMatrix(r) {
  const label = { OFFLINE_READY: 'Ready for a live test', THIN_EVIDENCE: 'Needs tests', PARTIAL: 'Partial', MANUAL: 'At the table', BLOCKED_FOR_PLAYERS: 'GM only', BROKEN: 'Broken', UNREACHABLE: 'No way in' };
  const out = ['# Functional coverage matrix', '', '<!-- Generated by tools/functional-coverage/build.mjs. Do not edit. -->', '',
    `Audited at \`${r.auditedCommit}\` on ${r.auditedOn}. ${r.evidence}`, '', '## What the outcomes mean', '',
    ...Object.entries(r.states).map(([k, v]) => `- **${label[k]}** (\`${k}\`): ${v}`), '',
    'Tests are counted for the function\'s authority: "run" tests import and execute it, "read" tests only check its source text.', ''];
  for (const d of r.domains) {
    out.push(`## ${d.title}`, '', '| ID | Function | Who | Outcome | Controls | Tests run / read | Findings | Live v13 |', '|---|---|---|---|---:|---:|---|---|');
    for (const f of r.functions.filter((x) => x.domain === d.key)) out.push(`| ${f.id} | ${f.name}${f.kind === 'passive' ? ' (automatic)' : ''} | ${{ player: 'Player', gm: 'GM', both: 'Both' }[f.role]} | ${label[f.state]} | ${f.controls.length || (f.entryPoints.length ? 'other' : 0)} | ${f.tests.run} / ${f.tests.readSourceOnly} | ${f.findings.join(', ')} | Not tested |`);
    out.push('');
  }
  return `${out.join('\n')}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { registry, problems, staleReviews } = await buildRegistry();
  console.log(`Functions ${registry.totals.functions}:`, registry.totals.byState, '| controls', registry.totals.namedControls);
  for (const k of [...staleReviews.controls, ...staleReviews.unwired]) console.log(`Note: the review entry for ${k} looks fixed; it can be removed from build.mjs.`);
  if (problems.length) { console.error(`\n${problems.length} problem(s):\n- ${problems.join('\n- ')}`); process.exitCode = 1; }
  if (!process.argv.includes('--check')) {
    fs.mkdirSync(path.join(ROOT, OUT), { recursive: true });
    fs.writeFileSync(path.join(ROOT, OUT, 'functional-registry.json'), toJson(registry));
    fs.writeFileSync(path.join(ROOT, OUT, 'functional-matrix.md'), toMatrix(registry));
    const reports = problems.length ? {} : renderReports(registry);
    for (const [file, text] of Object.entries(reports)) { fs.mkdirSync(path.dirname(path.join(ROOT, OUT, file)), { recursive: true }); fs.writeFileSync(path.join(ROOT, OUT, file), text); }
    console.log(`Wrote functional-registry.json, functional-matrix.md and ${Object.keys(reports).length} audit reports to ${OUT}`);
  }
}
