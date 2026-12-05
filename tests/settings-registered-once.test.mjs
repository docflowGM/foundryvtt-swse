import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
// F-INF-003 / F-HRL-003: every system setting key is registered by exactly ONE definition, so there is no dead duplicate whose type/range/default can
// silently disagree with the live one. Static scan of the registration call forms used in this repo.
const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (!['node_modules', '.git', 'tests'].includes(e.name)) walk(p); } else if (p.endsWith('.js')) files.push(p); } })(path.join(ROOT, 'scripts'));
const found = new Map();
const add = (key, file) => { if (!found.has(key)) found.set(key, []); found.get(key).push(path.relative(ROOT, file)); };
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
  for (const m of src.matchAll(/game\.settings\.register\(\s*(?:['"]foundryvtt-swse['"]|NS|SYSTEM_ID|MODULE_ID|SYSTEM_NS)\s*,\s*['"]([^'"]+)['"]/g)) add(m[1], f);
  if (/houserule-settings\.js$/.test(f)) for (const m of src.matchAll(/(?<![\w.])register\(\s*['"]([^'"]+)['"]\s*,\s*\{/g)) add(m[1], f);
}
// Known dual registrations that predate this guard (each pair registers through a has()/idempotency guard and is tracked, not endorsed). The list may
// only shrink: a NEW duplicate fails the test.
const KNOWN_DUPLICATES = new Set([]);
const dupes = [...found].filter(([k, v]) => new Set(v).size > 1 && !KNOWN_DUPLICATES.has(k));
const dupesSameFile = [...found].filter(([k, v]) => v.length > 1 && new Set(v).size === 1 && !KNOWN_DUPLICATES.has(k));
console.log('settings keys scanned:', found.size);
assert.deepEqual(dupes.map(([k, v]) => `${k}: ${[...new Set(v)].join(' + ')}`), [], 'a setting key is registered in more than one module');
assert.deepEqual(dupesSameFile.map(([k, v]) => `${k}: ${v[0]} x${v.length}`), [], 'a setting key is registered twice in one module');
console.log('settings-registered-once OK');
