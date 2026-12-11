#!/usr/bin/env node
// Swarm patch acceptance (owner directive 2026-12-11, strict scope): a worker patch may touch ONLY feat/talent-specific files.
// Usage: node tools/swarm/check-patch.mjs <worktree-path> <base-commit>
// Exit 0: every changed path (committed, staged, unstaged, untracked) is FEAT_TALENT_WRITABLE. Exit 1: lists violations.
import { execFileSync } from 'node:child_process';

// Classification, first match wins. Everything not matched is READ_ONLY_OTHER (rejected).
const RULES = [
  // generated artifacts and shared governance: coordinator-only
  [/^packs\//, 'READ_ONLY_GENERATED'],
  [/^data\/(feat-catalog|feat-effects|feat-choice-options|feat-metadata|feat-combat-actions|feat-validity-registry)[^/]*\.json$/, 'READ_ONLY_GENERATED'],
  [/^data\/audits\//, 'READ_ONLY_GENERATED'],
  [/^docs\//, 'READ_ONLY_GOVERNANCE'],
  [/^tools\//, 'READ_ONLY_GOVERNANCE'],
  [/^\.github\//, 'READ_ONLY_GOVERNANCE'],
  [/^CLAUDE\.md$/, 'READ_ONLY_GOVERNANCE'],
  // engines and shared authorities: read-only for everyone
  [/^scripts\/(engine\/(?!feats\/|feat\/|talent\/)|governance\/|combat\/|rolls\/|actors\/|infrastructure\/|houserules\/|holonet\/|apps\/|sheets\/|ui\/|components\/|chat\/|utils\/|data\/)/, 'READ_ONLY_ENGINE'],
  // writable: feat/talent-specific runtime modules
  [/^scripts\/engine\/(feats|feat|talent)\/[^/]+\.js$/, 'FEAT_TALENT_WRITABLE'],
  // writable: canonical feat declarations (centrally regenerated into packs by the coordinator)
  [/^data\/canonical\/feats\.json$/, 'FEAT_TALENT_WRITABLE'],
  // writable: focused feat/talent tests (new files or edits to feat-/talent- tests)
  [/^tests\/(feat|talent)[^/]*\.test\.mjs$/, 'FEAT_TALENT_WRITABLE'],
  [/^tests\/[^/]+\.test\.mjs$/, 'NEW_TEST_ONLY']
];

const sh = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 });
export function changedPaths(cwd, base) {
  const tracked = sh(cwd, ['diff', '--name-status', base]).split('\n').filter(Boolean).map((l) => { const [st, ...p] = l.split('\t'); return { status: st[0], path: p.at(-1) }; });
  const untracked = sh(cwd, ['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean).map((p) => ({ status: 'A', path: p }));
  return [...tracked, ...untracked];
}
export function classify(path, status) {
  for (const [re, cls] of RULES) if (re.test(path)) return cls === 'NEW_TEST_ONLY' ? (status === 'A' ? 'FEAT_TALENT_WRITABLE' : 'READ_ONLY_OTHER') : cls;
  return 'READ_ONLY_OTHER';
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const [cwd, base] = process.argv.slice(2);
  if (!cwd || !base) { console.error('usage: check-patch.mjs <worktree> <base-commit>'); process.exit(2); }
  const rows = changedPaths(cwd, base).map((r) => ({ ...r, cls: classify(r.path, r.status) }));
  const bad = rows.filter((r) => r.cls !== 'FEAT_TALENT_WRITABLE');
  for (const r of rows) console.log(`${r.cls === 'FEAT_TALENT_WRITABLE' ? 'ok ' : 'BAD'} ${r.status} ${r.path} [${r.cls}]`);
  console.log(bad.length ? `REJECTED: ${bad.length} path(s) outside the feat/talent writable boundary` : `ACCEPTED: ${rows.length} path(s), all feat/talent-writable`);
  process.exit(bad.length ? 1 : 0);
}
