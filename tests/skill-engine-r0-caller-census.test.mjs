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

check('every site has a known status and reach', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/audits/architecture-census/implementation/skill-check-caller-census.json'), 'utf8'));
  const ok = new Set(['VERIFIED_CALLER', 'CANDIDATE', 'DORMANT', 'UNKNOWN']);
  const bad = data.sites.filter(s => !ok.has(s.status) || !s.moduleReach);
  if (bad.length) throw new Error(`unclassified: ${bad.map(s => `${s.file}:${s.line}`).join(', ')}`);
  if (!data.sites.length) throw new Error('census is empty');
});

check('no runtime module reads the census (evidence only)', () => {
  let out = '';
  try { out = execFileSync('git', ['grep', '-l', 'skill-check-caller-census', '--', 'scripts', 'index.js'], { cwd: ROOT, encoding: 'utf8' }); } catch { /* no match */ }
  if (out.trim()) throw new Error(`runtime reference: ${out.trim()}`);
});

if (failures) { console.error(`${failures} failure(s)`); process.exit(1); }
console.log('skill-engine R0 caller census: OK (3)');
