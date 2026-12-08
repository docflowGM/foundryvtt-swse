// Planning-draft validator (not wired into CI). Checks replanned-queue.json + realignment-plan-input.json against the REAL tracker and
// re-runs the generator in memory to prove the committed drafts are reproducible.
//   node validate-replanned-queue.mjs [--self-test] [--no-regenerate]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, OUTPUTS } from './generate-replanned-queue.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const IMPL = path.join(ROOT, 'data/audits/architecture-census/implementation');
const TERMINAL = new Set(['IMPLEMENTED', 'OFFLINE_TESTED', 'FOUNDRY_TESTED', 'VERIFIED_NO_CHANGE_NEEDED', 'SUPERSEDED', 'NOT_REPRODUCED', 'INTENTIONALLY_RETAINED']);
const FIELDS = ['id', 'name', 'workstream', 'wave', 'complexity', 'independent', 'kind', 'objective', 'rootCause', 'canonicalAuthority', 'sourceFiles', 'dependsOn', 'decisionGates', 'proposedChanges', 'expectedStructuralChanges', 'functionalPreservation', 'expectedFindingsResolved', 'regressionRisks', 'requiredTests', 'acceptanceCriteria', 'findingIds'];
const ARRAYS_MAY_BE_EMPTY = new Set(['dependsOn', 'decisionGates']);
const PENDING_RE = /PENDING/;

export function validate(input, tracker) {
  const errors = [];
  const unresolved = new Set(tracker.findings.filter(f => !TERMINAL.has(f.status)).map(f => f.id));
  const known = new Set(tracker.findings.map(f => f.id));
  const owner = new Map();
  const groups = [...input.packages.map(p => [p.id, p.findingIds]), ...input.blockers.map(b => [b.id, b.findingIds])];
  for (const [gid, ids] of groups) for (const id of ids) {
    if (!known.has(id)) errors.push(`unknown finding ${id} in ${gid}`);
    else if (!unresolved.has(id)) errors.push(`stale finding ${id} in ${gid} (tracker status is terminal)`);
    if (owner.has(id)) errors.push(`duplicate: ${id} in ${owner.get(id)} and ${gid}`); else owner.set(id, gid);
  }
  for (const id of unresolved) if (!owner.has(id)) errors.push(`missing: ${id} is unresolved but in no package or blocker`);
  const byId = Object.fromEntries(input.packages.map(p => [p.id, p]));
  for (const p of input.packages) {
    for (const f of FIELDS) {
      const v = p[f];
      if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length && !ARRAYS_MAY_BE_EMPTY.has(f))) errors.push(`${p.id}: field ${f} empty`);
    }
    for (const d of p.dependsOn) {
      if (!byId[d]) errors.push(`${p.id}: dangling dependency ${d}`);
      else if (byId[d].wave > p.wave) errors.push(`${p.id}: depends on ${d} from a later wave (${byId[d].wave} > ${p.wave})`);
    }
    if (p.independent !== (p.dependsOn.length === 0)) errors.push(`${p.id}: independent flag (${p.independent}) disagrees with dependsOn`);
  }
  const state = {};
  const visit = (id, trail) => {
    if (state[id] === 2 || !byId[id]) return;
    if (state[id] === 1) { errors.push(`cycle: ${[...trail, id].join(' -> ')}`); return; }
    state[id] = 1; for (const d of byId[id].dependsOn) visit(d, [...trail, id]); state[id] = 2;
  };
  for (const id of Object.keys(byId)) visit(id, []);
  // decision-gate / assignment consistency
  const res = input.resolution ?? {};
  for (const [id, r] of Object.entries(res)) {
    if (!known.has(id)) { errors.push(`resolution for unknown finding ${id}`); continue; }
    const own = owner.get(id);
    if (!own) { if (unresolved.has(id)) errors.push(`resolution ${id} has no owner`); continue; }
    const inBlocker = own.startsWith('EXT-');
    if (r.status === 'OWNER_RULES' && !inBlocker) errors.push(`${id}: OWNER_RULES but not in a blocker group`);
    if (inBlocker && r.status !== 'OWNER_RULES') errors.push(`${id}: in blocker group ${own} but resolution is ${r.status} (resolved decision still represented as a blocker)`);
    if (r.status === 'OWNER_PRODUCT' && !(byId[own]?.decisionGates ?? []).some(g => PENDING_RE.test(g))) errors.push(`${id}: OWNER_PRODUCT but package ${own} lists no PENDING gate`);
    if (/^RESOLVED|^ROUTINE|^POST_MERGE/.test(r.status) && byId[own]?.decisionGates?.some(g => /UNRESOLVED/.test(g))) errors.push(`${id}: resolved but package gate says UNRESOLVED`);
  }
  for (const p of input.packages) for (const g of p.decisionGates) {
    if (PENDING_RE.test(g)) {
      const ids = [...g.matchAll(/\bP-\d\b/g)].map(m => m[0]);
      for (const i of ids) if (!input.decisions.some(d => d.id === i && /PENDING/.test(d.status))) errors.push(`${p.id}: gate ${i} not listed as a pending decision`);
    }
  }
  for (const d of input.decisions) for (const u of d.unlocks) if (/^PKG-[A-Z]\d/.test(u) && !byId[u.split(' ')[0]]) errors.push(`decision ${d.id} unlocks unknown package ${u}`);
  const known2 = new Set(input.originalDecisions.flatMap(o => o.findings));
  for (const id of known2) if (!known.has(id)) errors.push(`originalDecisions references unknown finding ${id}`);
  return { errors, unresolved: unresolved.size, packages: input.packages.length, blockers: input.blockers.length, assigned: owner.size };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const tracker = JSON.parse(fs.readFileSync(path.join(IMPL, 'tracker.json'), 'utf8'));
  const input = JSON.parse(fs.readFileSync(path.join(IMPL, 'realignment-plan-input.json'), 'utf8'));
  const res = validate(input, tracker);
  if (!process.argv.includes('--no-regenerate')) {
    const gen = build(tracker, input);
    const map = { queue: OUTPUTS.queue, plan: OUTPUTS.plan, decisions: OUTPUTS.decisions, map: OUTPUTS.map };
    for (const [k, rel] of Object.entries(map)) {
      const f = path.join(ROOT, rel);
      if (!fs.existsSync(f)) res.errors.push(`draft missing: ${rel}`);
      else if (fs.readFileSync(f, 'utf8') !== gen[k]) res.errors.push(`draft is not reproducible from input: ${rel}`);
    }
    const again = build(tracker, input);
    for (const k of Object.keys(gen)) if (gen[k] !== again[k]) res.errors.push(`generator nondeterministic: ${k}`);
  }
  if (process.argv.includes('--self-test')) {
    const clone = () => JSON.parse(JSON.stringify(input));
    const cases = {
      missing: q => q.packages[0].findingIds.pop(),
      duplicate: q => q.packages[1].findingIds.push(q.packages[0].findingIds[0]),
      stale: q => q.packages[0].findingIds.push('F-X-001'),
      unknown: q => q.packages[0].findingIds.push('F-ZZZ-999'),
      dangling: q => q.packages[0].dependsOn.push('PKG-NOPE'),
      cycle: q => { q.packages.find(p => p.id === 'PKG-A1').dependsOn.push('PKG-D1'); },
      futureWave: q => { q.packages.find(p => p.id === 'PKG-A1').dependsOn.push('PKG-H4'); q.packages.find(p => p.id === 'PKG-A1').independent = false; },
      resolvedStillBlocker: q => { q.blockers[0].findingIds.push(q.packages.find(p => p.id === 'PKG-E4').findingIds.pop()); },
      pendingGateMissing: q => { const p = q.packages.find(p => p.id === 'PKG-F4'); p.decisionGates = []; },
      emptyField: q => { q.packages[2].acceptanceCriteria = ''; },
    };
    for (const [name, mut] of Object.entries(cases)) {
      const q = clone(); mut(q);
      const r = validate(q, tracker);
      console.log(`self-test ${name}: ${r.errors.length ? 'DETECTED' : 'NOT DETECTED'} (${r.errors[0] ?? ''})`);
      if (!r.errors.length) process.exitCode = 1;
    }
  }
  console.log(JSON.stringify(res, null, 1));
  if (res.errors.length) process.exitCode = 1;
}
