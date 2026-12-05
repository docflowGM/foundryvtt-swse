import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
// D-13(A): verified retirement. (rule-types.js is deliberately NOT retired here: the Phase 5C feat mechanical matrix and crosswalk evidence read it, so it waits for that workstream.) Each file below was proven (2026-12-05) to have no static/dynamic/template importer, no test, no system.json entry and no
// macro/global use, and to duplicate or be superseded by a live authority. The files must stay gone and nothing may reference them again.
const retired = {
  'scripts/apps/progression-framework/registries/progression-node-registry.js': 'compat shim; canonical is scripts/engine/progression/registries/progression-node-registry.js',
  'scripts/automation/upkeep.js': 'no-op stub (empty updateCombat handler)',
  'scripts/ui/theme/theme-init.js': 'deprecated legacy adapter; never imported',
  'scripts/mentor/translation-presets.js': 're-export stub; consumers import scripts/ui/dialogue/translation-presets.js',
  'scripts/utils/calc-conditions.js': 'duplicate of condition-track-penalty.js; never imported',
  'scripts/engine/analysis/index.js': 'unimported barrel',
  'scripts/engine/combat/subsystems/vehicle/index.js': 'unimported barrel',
  'scripts/infrastructure/hooks/index.js': 'unimported barrel'
};
for (const f of Object.keys(retired)) assert.ok(!fs.existsSync(f), `${f} (${retired[f]}) must stay deleted`);
const walk = (d, out = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (['node_modules', '.git', 'packs', 'docs', 'data'].includes(e.name)) continue; const p = path.join(d, e.name); e.isDirectory() ? walk(p, out) : /\.(js|mjs|hbs|json|css)$/.test(e.name) && out.push(p); } return out; };
const self = 'tests/d13a-retired-legacy-surfaces.test.mjs';
const files = ['scripts', 'templates', 'tests', 'helpers', 'module'].filter(fs.existsSync).flatMap((d) => walk(d)).concat(['index.js', 'system.json'].filter(fs.existsSync));
const hits = [];
for (const f of files) {
  if (f === self || f.startsWith('tests/h1-')) continue;
  const s = fs.readFileSync(f, 'utf8');
  for (const r of Object.keys(retired)) if (s.includes(r)) hits.push(`${f} -> ${r}`);
}
assert.deepEqual(hits, [], 'no live file may reference a retired surface');
console.log('d13a-retired-legacy-surfaces OK');
