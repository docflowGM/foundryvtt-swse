#!/usr/bin/env node
/**
 * WP-01 static check: ESLint `no-undef` over scripts/ and helpers/ (the class of
 * defect behind FC-062, FC-064, FC-140: an identifier that exists nowhere throws
 * mid-handler). Existing violations are recorded in a baseline; the check fails
 * only on NEW undefined names, so the baseline can only shrink.
 *
 * Globals come from .eslintrc.json ("globals") plus browser/ES2022 builtins, so
 * there is one list of Foundry globals.
 *
 *   NODE_TOOLS=<dir with eslint and globals> node tools/check-undefined-names.mjs [--update-baseline]
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASELINE = path.join(ROOT, 'data', 'audits', 'undefined-names-baseline.json');

async function loadTool(name) {
  for (const dir of [process.env.NODE_TOOLS, ROOT, '/opt/node-tools'].filter(Boolean)) {
    try {
      const req = createRequire(path.join(dir, 'x.js'));
      return await import(pathToFileURL(req.resolve(name)).href);
    } catch { /* next */ }
  }
  console.error(`${name} is required (set NODE_TOOLS to a directory with eslint and globals installed).`);
  process.exit(2);
}

const { ESLint } = await loadTool('eslint');
const globalsPkg = (await loadTool('globals')).default;

const rcText = fs.readFileSync(path.join(ROOT, '.eslintrc.json'), 'utf8');
const globalsBlock = rcText.match(/"globals"\s*:\s*\{([^}]*)\}/s)?.[1] ?? '';
const foundryGlobals = {};
for (const m of globalsBlock.matchAll(/"([A-Za-z_$][\w$]*)"\s*:\s*"(readonly|writable)"/g)) foundryGlobals[m[1]] = m[2];

// Foundry classes/functions the shared .eslintrc.json list does not declare yet.
for (const name of ['fromUuidSync', 'FilePicker', 'PIXI', 'Scene', 'Macro', 'Die']) foundryGlobals[name] ??= 'readonly';

const eslint = new ESLint({
  cwd: ROOT,
  overrideConfigFile: true,
  overrideConfig: [{
    files: ['**/*.js', '**/*.mjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globalsPkg.browser, ...globalsPkg.es2021, ...foundryGlobals }
    },
    linterOptions: { reportUnusedDisableDirectives: false },
    rules: { 'no-undef': 'error' }
  }]
});

const results = await eslint.lintFiles(['scripts/**/*.js', 'helpers/**/*.js']);
const found = new Set();
const parseErrors = [];
for (const r of results) {
  const file = path.relative(ROOT, r.filePath).split(path.sep).join('/');
  for (const m of r.messages) {
    if (m.ruleId === 'no-undef') found.add(`${file}::${m.message.match(/'([^']+)'/)?.[1]}`);
    else if (m.fatal) parseErrors.push(`${file}: ${m.message}`);
  }
}

if (process.argv.includes('--update-baseline')) {
  fs.writeFileSync(BASELINE, `${JSON.stringify({
    note: 'Known no-undef violations (file::name). The check fails only on entries not listed here. Remove entries as they are fixed; never add one to hide a new defect.',
    entries: [...found].sort()
  }, null, 2)}\n`);
  console.log(`Baseline written: ${found.size} entries.`);
  process.exit(0);
}

const baseline = new Set(JSON.parse(fs.readFileSync(BASELINE, 'utf8')).entries);
const fresh = [...found].filter(e => !baseline.has(e)).sort();
const fixed = [...baseline].filter(e => !found.has(e)).sort();
for (const p of parseErrors) console.warn(`parse error (not counted): ${p}`);
if (fixed.length) console.log(`${fixed.length} baseline entries are fixed; remove them:\n  ${fixed.join('\n  ')}`);
if (fresh.length) {
  console.error(`New undefined names (${fresh.length}):\n  ${fresh.join('\n  ')}`);
  process.exit(1);
}
console.log(`check-undefined-names: OK (${found.size} known baseline entries, no new ones).`);
