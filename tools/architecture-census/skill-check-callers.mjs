// EVIDENCE ONLY — Skill Engine R0 caller census (master audit roadmap gate R0; Stage A section J.7). Nothing under scripts/ may read this
// tool's output.
//
// Lists every static skill-check call site in scripts/ and classifies it:
//   VERIFIED_CALLER — the module is reachable from index.js (census reachability) AND the enclosing function is referenced by name from
//                     another runtime-reachable module by call, member access or import (or the call is at module level), and
//                     that function name is defined in only one reachable module.
//   CANDIDATE       — the module is reachable, but no attributable static reference to the enclosing function was found (dynamic
//                     dispatch, hook or handler tables, chat buttons, or an ambiguous generic name: possible, not proven).
//   DORMANT         — the module is not runtime-reachable (orphan, importers-only, test-only or tool-only).
//   UNKNOWN         — reachability could not be decided (string-referenced-only, or the module is absent from the census).
// Static evidence only: a VERIFIED_CALLER is not proof the call runs in a session, and a DORMANT module may still be referenced by docs or
// tests. Foundry v13 runtime checks (stage D3) are required before deletion decisions.
//
// Usage:
//   node tools/architecture-census/skill-check-callers.mjs --census-dir <dir> --write   (dir from build-census.mjs --current --out <dir>)
//   node tools/architecture-census/skill-check-callers.mjs --check                      (fast: call-site list only; no census needed)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT_JSON = path.join(ROOT, 'data/audits/architecture-census/implementation/skill-check-caller-census.json');
const OUT_MD = path.join(ROOT, 'docs/audits/skill-check-caller-census.md');
const argv = process.argv.slice(2);
const argVal = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };

// Call-site kinds. `independentD20` only counts in files that also handle skills, so attack/initiative-only dice are not listed.
const PATTERNS = [
  { kind: 'canonicalEntry', re: /(?<![.\w])(rollSkill|rollSkillCheck|canonicalRollSkillCheck)\s*\(/ },
  { kind: 'enhancedWrapper', re: /SWSERoll\.rollSkill\s*\(/ },
  { kind: 'skillUseEntry', re: /\brollSkillUseApplication\s*\(/ },
  { kind: 'rollCoreSkillDomain', re: /domain\s*:\s*[`'"](skill\.|force-power|forcePower|customSkill)/ },
  { kind: 'independentD20', re: /(safeRoll\s*\(\s*[`'"]1d20|new Roll\s*\(\s*[`'"]1d20)/, skillFileOnly: true },
  { kind: 'rawSkillTotalRead', re: /system\??\.skills\??\.[A-Za-z]+\??\.total/, notIf: /derived/ }
];
const SKILL_FILE = /derived\??\.skills|system\??\.skills|skillKey|rollSkill|useTheForce|SkillEnforcementEngine/;
const DEF = /(?:^|\s)(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(|^\s*(?:static\s+)?(?:async\s+)?([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{|(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/;
const NOT_NAMES = new Set(['if', 'for', 'while', 'switch', 'catch', 'return', 'function']);

// Mechanical responsibility (what the call site computes), so consumer conversion moves only skill mechanics into the Skill Engine.
//   SKILL_CHECK_CANONICAL  — calls the canonical skill entry (rollSkill / rollSkillUseApplication).
//   SKILL_CHECK_WRAPPER    — calls the older SWSERoll.rollSkill wrapper.
//   SKILL_CHECK_ROLLCORE   — RollCore.execute with a skill domain.
//   FORCE_POWER_CHECK      — RollCore.execute with a Force power domain (a Use the Force check owned by the Force executor).
//   SKILL_TOTAL_READ       — reads a stored skill total instead of the derived one.
//   SKILL_CHECK_BYPASS     — an independent 1d20 whose surrounding code names a skill: a skill check outside the engine.
//   NOT_SKILL_COMBAT       — an independent 1d20 in grapple / attack / BAB context with no skill named: combat, not Skill Engine scope.
//   REVIEW                 — an independent 1d20 the context does not settle; needs a reading before any conversion.
// Heuristic: a RollCore domain on the call line decides first; otherwise the call line, the 8 lines above it, 2 below and the enclosing
// function name. Skill words win over combat words. Reported, never acted on automatically.
const SKILL_WORD = /\bskills?\b|skillKey|acrobatics|climb|deception|endurance|gatherInformation|gather information|initiative|\bjump\b|knowledge|mechanics|perception|persuasion|\bpilot\b|\bride\b|stealth|survival|\bswim\b|treatInjury|treat injury|useComputer|use computer|useTheForce|use the force|\bUtF\b/i;
const COMBAT_WORD = /grapple|attack|\bbab\b|toHit/i;
/** A RollCore domain declared on the call line is the strongest evidence and wins over the surrounding words. */
const DOMAIN_ON_LINE = /domain\s*:\s*[`'"]([\w.-]+)/;
const KIND_RESPONSIBILITY = {
  canonicalEntry: 'SKILL_CHECK_CANONICAL', skillUseEntry: 'SKILL_CHECK_CANONICAL', enhancedWrapper: 'SKILL_CHECK_WRAPPER', rawSkillTotalRead: 'SKILL_TOTAL_READ'
};
// Sites the heuristic left at REVIEW, read and decided by hand (2026-12-08). Keyed by file + enclosing function so a line shift keeps
// the decision; a key that no longer matches a REVIEW site fails --check, so a stale decision cannot linger.
export const REVIEWED = Object.freeze({
  'scripts/engine/combat/reactions/reaction-registry.js::swseResolveDeepSpaceGambit':
    ['NOT_SKILL_COMBAT', 'the attacker rerolls the attack d20 and keeps the worse result: an attack reroll, combat scope'],
  'scripts/skills/skill-uses.js::highJump': ['SKILL_CHECK_BYPASS', 'Jump check: 1d20 + jump bonus against the jump DC'],
  'scripts/skills/skill-uses.js::senseForce': ['SKILL_CHECK_BYPASS', 'Use the Force check: 1d20 + Use the Force bonus, DC 15'],
  'scripts/skills/skill-uses.js::telepathy': ['SKILL_CHECK_BYPASS', 'Use the Force check: 1d20 + Use the Force bonus against the distance DC'],
  'scripts/ui/shell/AtlasSurfaceController.js::_attemptFact':
    ['SKILL_CHECK_BYPASS', 'fallback bare 1d20 when the skill roller throws: a skill check without its modifier']
});

// Domain owner of the call site: the subsystem that owns the mechanic and the call. The Skill Engine owns the check itself.
const DOMAIN_OWNERS = [
  [/^scripts\/(rolls|skills)\/|^scripts\/engine\/skills\/|^scripts\/utils\/skill-/, 'skill-engine'],
  [/^scripts\/engine\/talent\//, 'talent-actions'],
  [/^scripts\/engine\/force\//, 'force-executor'],
  [/vehicle/i, 'vehicles'],
  [/^scripts\/(engine\/)?combat\//, 'combat'],
  [/^scripts\/engine\/poison\//, 'poison'],
  [/customization/, 'customization-workbench'],
  [/^scripts\/data\/prerequisite|^scripts\/engine\/progression\/|^scripts\/progression\//, 'progression-prerequisites'],
  [/^scripts\/sheets\//, 'actor-shell'],
  [/^scripts\/ui\/shell\//, 'holopad-shell']
];
const domainOwnerOf = (file) => DOMAIN_OWNERS.find(([re]) => re.test(file))?.[1] ?? 'unassigned';

function responsibilityOf(kind, lines, i, enclosing) {
  if (KIND_RESPONSIBILITY[kind]) return KIND_RESPONSIBILITY[kind];
  if (kind === 'rollCoreSkillDomain') return /force-power|forcePower/.test(lines[i]) ? 'FORCE_POWER_CHECK' : 'SKILL_CHECK_ROLLCORE';
  const domain = lines[i].match(DOMAIN_ON_LINE)?.[1];
  if (domain && /^(combat|attack|damage|vehicle\.attack)\b/.test(domain)) return 'NOT_SKILL_COMBAT';
  if (domain && /^skill\b/.test(domain)) return 'SKILL_CHECK_BYPASS';
  const ctx = `${enclosing ?? ''}\n${lines.slice(Math.max(0, i - 8), i + 3).filter(l => !/^\s*(\/\/|\*)/.test(l)).join('\n')}`;
  if (SKILL_WORD.test(ctx)) return 'SKILL_CHECK_BYPASS';
  if (COMBAT_WORD.test(ctx)) return 'NOT_SKILL_COMBAT';
  return 'REVIEW';
}

function scripts() {
  return execFileSync('git', ['ls-files', 'scripts'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(f => f.endsWith('.js'));
}

function enclosingName(lines, idx) {
  for (let i = idx; i >= 0; i--) {
    const m = lines[i].match(DEF);
    const name = m && (m[1] || m[2] || m[3]);
    if (name && !NOT_NAMES.has(name)) return name;
  }
  return null;
}

export function scanCallSites() {
  const sites = [];
  for (const file of scripts()) {
    const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const skillFile = SKILL_FILE.test(text);
    const lines = text.split('\n');
    lines.forEach((line, i) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return;
      for (const p of PATTERNS) {
        if (p.skillFileOnly && !skillFile) continue;
        if (!p.re.test(line)) continue;
        if (p.notIf && (p.notIf.test(line) || p.notIf.test(lines[i - 1] || ''))) continue;
        // a definition of the canonical entry itself is not a call site
        if (p.kind === 'canonicalEntry' && /function\s+(rollSkill|rollSkillCheck)\b|export const rollSkillCheck\s*=/.test(line)) continue;
        const enclosing = enclosingName(lines, i);
        let responsibility = responsibilityOf(p.kind, lines, i, enclosing);
        const reviewed = responsibility === 'REVIEW' ? REVIEWED[`${file}::${enclosing}`] : null;
        if (reviewed) responsibility = reviewed[0];
        sites.push({ file, line: i + 1, kind: p.kind, enclosing, responsibility, ...(reviewed ? { reviewed: reviewed[1] } : {}), domainOwner: domainOwnerOf(file) });
      }
    });
  }
  return sites;
}

function loadReachability(dir) {
  const r = JSON.parse(fs.readFileSync(path.join(dir, 'reachability.json'), 'utf8'));
  const unreachable = new Map(r.unreferencedRuntimeScripts.map(e => [e.path, e.reach]));
  return { unreachable, auditedCommit: r.auditedCommit };
}

function classify(sites, reach) {
  const reachableFiles = scripts().filter(f => !reach.unreachable.has(f));
  const texts = new Map(reachableFiles.map(f => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]));
  const esc = (n) => n.replace(/[$]/g, '\\$');
  const refCache = new Map();
  // A reference is a call, a member access or a named import, not a bare word (generic names such as `block` occur in strings and CSS).
  // A name defined in more than one reachable module is ambiguous: the reference cannot be attributed, so it does not verify the caller.
  const referencedElsewhere = (name, file) => {
    const key = `${name}@${file}`;
    if (!refCache.has(key)) {
      const n = esc(name);
      const ref = new RegExp(`\\.${n}\\b|(?<![.\\w$])${n}\\s*\\(|import\\s*\\{[^}]*\\b${n}\\b`);
      const def = new RegExp(`function\\s+${n}\\s*\\(|^\\s*(?:static\\s+)?(?:async\\s+)?${n}\\s*\\([^)]*\\)\\s*\\{|(?:const|let)\\s+${n}\\s*=`, 'm');
      const definers = reachableFiles.filter(f => def.test(texts.get(f)));
      const unambiguous = definers.length <= 1;
      refCache.set(key, unambiguous && reachableFiles.some(f => f !== file && ref.test(texts.get(f))));
    }
    return refCache.get(key);
  };
  return sites.map(s => {
    const r = reach.unreachable.get(s.file);
    let status;
    if (r === 'string-referenced-only') status = 'UNKNOWN';
    else if (r) status = 'DORMANT';
    else if (!s.enclosing || referencedElsewhere(s.enclosing, s.file)) status = 'VERIFIED_CALLER';
    else status = 'CANDIDATE';
    return { ...s, moduleReach: r || 'reachable', status };
  });
}

const key = (s) => `${s.file}:${s.line}:${s.kind}:${s.responsibility}:${s.domainOwner}`;

function render(data) {
  const by = (k) => data.sites.reduce((m, s) => ((m[s[k]] = (m[s[k]] || 0) + 1), m), {});
  const lines = [
    '# Skill check caller census (R0)',
    '',
    `EVIDENCE ONLY. Generated by \`tools/architecture-census/skill-check-callers.mjs\`; reachability from the architecture census at \`${data.reachabilityCommit}\`.`,
    'Static evidence only (see the tool header for the classification rules and limits). Nothing under `scripts/` may read this file.',
    '',
    `Call sites: **${data.sites.length}**. By status: ${Object.entries(by('status')).map(([k, v]) => `${k} ${v}`).join(', ')}.`,
    `By kind: ${Object.entries(by('kind')).map(([k, v]) => `${k} ${v}`).join(', ')}.`,
    `By responsibility: ${Object.entries(by('responsibility')).map(([k, v]) => `${k} ${v}`).join(', ')}.`,
    '',
    'Responsibility is a context heuristic (see the tool header). Only SKILL_* rows are Skill Engine conversion candidates; NOT_SKILL_COMBAT',
    'rows stay with their combat owner, FORCE_POWER_CHECK rows with the Force executor, and REVIEW rows need a reading first.',
    '',
    `By domain owner: ${Object.entries(by('domainOwner')).map(([k, v]) => `${k} ${v}`).join(', ')}.`,
    'Rows marked (reviewed) were read by hand; the note is in the JSON.',
    '',
    '| Status | Responsibility | Domain owner | Kind | File:line | Enclosing function | Module reach |',
    '|---|---|---|---|---|---|---|'
  ];
  const order = { VERIFIED_CALLER: 0, CANDIDATE: 1, UNKNOWN: 2, DORMANT: 3 };
  for (const s of [...data.sites].sort((a, b) => order[a.status] - order[b.status] || a.file.localeCompare(b.file) || a.line - b.line)) {
    lines.push(`| ${s.status} | ${s.responsibility}${s.reviewed ? ' (reviewed)' : ''} | ${s.domainOwner} | ${s.kind} | \`${s.file}:${s.line}\` | ${s.enclosing ? `\`${s.enclosing}\`` : '(module level)'} | ${s.moduleReach} |`);
  }
  return lines.join('\n') + '\n';
}

const sites = scanCallSites();
const usedReviews = new Set(sites.filter((s) => s.reviewed).map((s) => `${s.file}::${s.enclosing}`));
const staleReviews = Object.keys(REVIEWED).filter((k) => !usedReviews.has(k));
if (staleReviews.length) { console.error(`stale REVIEWED decisions (no REVIEW site matches): ${staleReviews.join(', ')}`); process.exit(1); }
if (argv.includes('--check')) {
  const committed = JSON.parse(fs.readFileSync(OUT_JSON, 'utf8'));
  const a = new Set(committed.sites.map(key));
  const b = new Set(sites.map(key));
  const added = [...b].filter(k => !a.has(k));
  const removed = [...a].filter(k => !b.has(k));
  if (added.length || removed.length) {
    console.error(`skill check caller census out of date; regenerate with --census-dir <dir> --write\n  added: ${added.join(', ') || '-'}\n  removed: ${removed.join(', ') || '-'}`);
    process.exit(1);
  }
  console.log(`skill check caller census current (${sites.length} call sites)`);
} else if (argv.includes('--write')) {
  const dir = argVal('--census-dir');
  if (!dir) { console.error('--write needs --census-dir <dir> (build-census.mjs --current --out <dir>)'); process.exit(2); }
  const reach = loadReachability(dir);
  const data = { schema: 1, generator: 'tools/architecture-census/skill-check-callers.mjs', reachabilityCommit: reach.auditedCommit, sites: classify(sites, reach) };
  fs.writeFileSync(OUT_JSON, JSON.stringify(data, null, 1) + '\n');
  fs.writeFileSync(OUT_MD, render(data));
  console.log(`written ${data.sites.length} call sites`);
} else {
  console.error('usage: --check | --census-dir <dir> --write');
  process.exit(2);
}
