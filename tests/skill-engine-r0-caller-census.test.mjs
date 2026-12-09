// Skill Engine R0: the committed skill-check caller census lists exactly the current static call sites, and no runtime module reads it.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const check = (name, fn) => { try { fn(); console.log(`ok - ${name}`); } catch (e) { failures++; console.error(`not ok - ${name}\n  ${e.message}`); } };

check('caller census is current', () => {
  execFileSync('node', ['tools/architecture-census/skill-check-callers.mjs', '--check'], { cwd: ROOT, stdio: 'pipe' });
});

check('every site has a known status, reach and responsibility', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/audits/architecture-census/implementation/skill-check-caller-census.json'), 'utf8'));
  const ok = new Set(['VERIFIED_CALLER', 'CANDIDATE', 'DORMANT', 'UNKNOWN']);
  const resp = new Set(['SKILL_CHECK_CANONICAL', 'SKILL_CHECK_WRAPPER', 'SKILL_CHECK_ROLLCORE', 'FORCE_POWER_CHECK', 'SKILL_TOTAL_READ', 'SKILL_CHECK_BYPASS', 'NOT_SKILL_COMBAT', 'REVIEW']);
  const bad = data.sites.filter(s => !ok.has(s.status) || !s.moduleReach || !resp.has(s.responsibility));
  if (bad.length) throw new Error(`unclassified: ${bad.map(s => `${s.file}:${s.line}`).join(', ')}`);
  if (!data.sites.length) throw new Error('census is empty');
});

check('a call declaring a combat RollCore domain is never classified as a skill check (grapple stays with its owner)', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/audits/architecture-census/implementation/skill-check-caller-census.json'), 'utf8'));
  const wrong = data.sites.filter((s) => s.kind === 'independentD20' && /domain\s*:\s*['"`]combat\./.test(fs.readFileSync(path.join(ROOT, s.file), 'utf8').split('\n')[s.line - 1]) && s.responsibility !== 'NOT_SKILL_COMBAT');
  if (wrong.length) throw new Error(`misclassified: ${wrong.map((s) => `${s.file}:${s.line}`).join(', ')}`);
});

check('every REVIEW site has been read (a new one must be decided in REVIEWED) and every site has a domain owner', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/audits/architecture-census/implementation/skill-check-caller-census.json'), 'utf8'));
  const open = data.sites.filter((s) => s.responsibility === 'REVIEW');
  if (open.length) throw new Error(`unread REVIEW sites: ${open.map((s) => `${s.file}:${s.line}`).join(', ')}`);
  const orphan = data.sites.filter((s) => !s.domainOwner || s.domainOwner === 'unassigned');
  if (orphan.length) throw new Error(`no domain owner: ${orphan.map((s) => `${s.file}:${s.line}`).join(', ')}`);
});

check('no runtime module reads the census (evidence only)', () => {
  let out = '';
  try { out = execFileSync('git', ['grep', '-l', 'skill-check-caller-census', '--', 'scripts', 'index.js'], { cwd: ROOT, encoding: 'utf8' }); } catch { /* no match */ }
  if (out.trim()) throw new Error(`runtime reference: ${out.trim()}`);
});

if (failures) { console.error(`${failures} failure(s)`); process.exit(1); }
console.log('skill-engine R0 caller census: OK (5)');
