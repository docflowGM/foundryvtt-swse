// Public-interface inventory (D-1, PKG-A1 step 0). Lists every global / game.swse / CONFIG.SWSE surface the runtime assigns, and whether the
// project documents it as a public contract. Deterministic. `--check` fails when an assigned surface is neither documented nor already in
// the committed inventory (no new accidental globals); documenting or removing a surface lowers the undocumented list.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'docs/architecture/v2-contracts/public-api-inventory.json');
const DOCS = ['docs/audits/dynamic-runtime-entrypoints.md', ...fs.readdirSync(path.join(ROOT, 'docs/architecture/v2-contracts')).filter(f => f.endsWith('.md')).map(f => `docs/architecture/v2-contracts/${f}`)];
const docText = DOCS.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');

const files = execFileSync('git', ['ls-files', 'index.js', 'scripts'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n').filter(f => f.endsWith('.js'));
const PATTERNS = [
  ['game.swse', /\bgame\.swse\.([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*=(?!=)/g],
  ['SWSE-global', /\b(?:globalThis|window)\.SWSE\.([A-Za-z_$][\w$]*)\s*=(?!=)/g],
  ['CONFIG.SWSE', /\bCONFIG\.SWSE\.([A-Za-z_$][\w$]*)\s*=(?!=)/g],
  ['window', /\bwindow\.([A-Za-z_$][\w$]*)\s*=(?!=)/g],
  ['globalThis', /\bglobalThis\.(?!SWSE\b)([A-Za-z_$][\w$]*)\s*=(?!=)/g],
];
const rows = [];
for (const f of files) {
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const [surface, re] of PATTERNS) for (const m of src.matchAll(re)) {
    const line = src.slice(0, m.index).split('\n').length;
    rows.push({ surface, key: m[1], file: f, line });
  }
  if (f === 'index.js') { // game.swse = { ... } object literal keys
    const m = src.match(/game\.swse\s*=\s*\{([\s\S]*?)\n\s*\};/);
    if (m) for (const k of m[1].matchAll(/^\s{4}([A-Za-z_$][\w$]*)\s*[:,]/gm)) rows.push({ surface: 'game.swse', key: k[1], file: f, line: src.slice(0, src.indexOf(m[0])).split('\n').length });
  }
}
const seen = new Map();
for (const r of rows) { const k = `${r.surface}.${r.key}`; if (!seen.has(k)) seen.set(k, { surface: r.surface, key: r.key, sites: [] }); seen.get(k).sites.push(`${r.file}:${r.line}`); }
const inventory = [...seen.values()].map(e => ({ ...e, sites: e.sites.sort(), documented: new RegExp(`(?:^|[^\\w$])(?:${e.surface === 'game.swse' ? 'game\\.swse\\.' : e.surface === 'SWSE-global' ? '(?:SWSE|window\\.SWSE|globalThis\\.SWSE)\\.' : e.surface === 'CONFIG.SWSE' ? 'CONFIG\\.SWSE\\.' : '(?:window\\.|globalThis\\.)?'})${e.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:[^\\w$]|$)`).test(docText) }))
  .sort((a, b) => `${a.surface}.${a.key}`.localeCompare(`${b.surface}.${b.key}`));
const doc = { schema: 'swse.public-api-inventory/1', note: 'documented = named in dynamic-runtime-entrypoints.md or a v2 contract. Undocumented surfaces are INTERNAL-EXPOSED candidates (D-1): document them as public contracts or stop exposing them.', total: inventory.length, documented: inventory.filter(e => e.documented).length, undocumented: inventory.filter(e => !e.documented).map(e => `${e.surface}.${e.key}`), surfaces: inventory };
const text = JSON.stringify(doc, null, 1) + '\n';
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { undocumented: [] };
  const allowed = new Set(cur.undocumented);
  const added = doc.undocumented.filter(k => !allowed.has(k));
  const dropped = [...allowed].filter(k => !doc.undocumented.includes(k));
  if (added.length) { console.error(`New undocumented public surfaces (document them in a contract or do not expose them):\n  ${added.join('\n  ')}`); process.exit(1); }
  console.log(`public API inventory OK: ${doc.total} surfaces, ${doc.documented} documented, ${doc.undocumented.length} undocumented (baseline ${allowed.size}; ${dropped.length} removed since baseline)`);
} else { fs.writeFileSync(OUT, text); console.log(`wrote ${path.relative(ROOT, OUT)}: ${doc.total} surfaces, ${doc.documented} documented, ${doc.undocumented.length} undocumented`); }
