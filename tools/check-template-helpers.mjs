#!/usr/bin/env node
/**
 * WP-01 static check: every Handlebars helper CALLED from a template must be
 * registered somewhere (FC-038 `formatDate`, FC-080 `some`).
 *
 * A call is `{{name arg...}}`, `{{#name arg...}}` or a sub-expression
 * `(name arg...)`. Bare `{{name}}` and section blocks without arguments are
 * treated as context lookups, never helper calls. Registered names are read
 * from helpers/handlebars/*.js, every `Handlebars.registerHelper('x'` in the
 * repository source, and the helper table in index.js, plus the Handlebars and
 * Foundry built-ins listed below.
 *
 * Known gaps live in KNOWN_UNREGISTERED with the finding that owns the fix;
 * the check fails on anything else and on stale entries.
 *
 *   node tools/check-template-helpers.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['.git', 'node_modules', 'dist', 'build', 'out', 'coverage']);

const BUILTINS = new Set([
  // Handlebars
  'if', 'unless', 'each', 'with', 'lookup', 'log', 'else', 'blockHelperMissing', 'helperMissing',
  // Foundry v13
  'localize', 'selectOptions', 'numberFormat', 'numberInput', 'rangePicker', 'colorPicker', 'filePicker',
  'formInput', 'formGroup', 'ifThen', 'editor', 'checked', 'disabled', 'radioBoxes', 'object', 'concat', 'as'
]);

// Owned elsewhere; remove the entry when the owning package registers or rewrites the call.
const KNOWN_UNREGISTERED = new Map([
  ['some', 'FC-080 (WP-34, PROG): templates/apps/progression-framework/steps/near-human-work-surface.hbs'],
  // Found by this check (WP-01); not in any FC finding and outside WP-01's scope. Reported, not fixed.
  ['canIncrement', 'NEW: templates/partials/chargen/near-human.hbs'],
  ['canDecrement', 'NEW: templates/partials/chargen/near-human.hbs'],
  ['lookupTrait', 'NEW: templates/partials/chargen/near-human.hbs'],
  ['compare', 'NEW: templates/apps/modifier-inspector.hbs, skill-modifier-breakdown.hbs'],
  ['humanize', 'NEW: templates/applications/droid/droid-customization.hbs, vehicle/vehicle-customization.hbs'],
  ['let', 'NEW: templates/partials/skill-row-static.hbs'],
  ['percentage', 'NEW: templates/actors/character/v2/partials/summary/hp-shield-wrapper.hbs (HP bar width)']
]);

function walk(dir, exts, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, exts, out);
    else if (exts.some(x => e.name.endsWith(x))) out.push(full);
  }
  return out;
}

const registered = new Set(BUILTINS);
for (const f of walk(path.join(ROOT, 'helpers', 'handlebars'), ['.js'])) {
  if (path.basename(f) === 'index.js' || path.basename(f) === 'partials-auto.js') continue;
  for (const m of fs.readFileSync(f, 'utf8').matchAll(/^ {2}['"]?([A-Za-z_]\w*)['"]?\s*(?::|\()/gm)) registered.add(m[1]);
}
const indexText = fs.readFileSync(path.join(ROOT, 'index.js'), 'utf8');
const tableStart = indexText.indexOf('const helpers = {');
if (tableStart >= 0) {
  for (const m of indexText.slice(tableStart).matchAll(/^ {4}['"]?([A-Za-z_]\w*)['"]?\s*(?::|\()/gm)) registered.add(m[1]);
}
for (const f of [...walk(path.join(ROOT, 'scripts'), ['.js']), path.join(ROOT, 'index.js')]) {
  for (const m of fs.readFileSync(f, 'utf8').matchAll(/registerHelper\(\s*['"]([\w$]+)['"]/g)) registered.add(m[1]);
}

const used = new Map(); // name -> Set(file)
const note = (name, file) => { if (!used.has(name)) used.set(name, new Set()); used.get(name).add(file); };
const IDENT = /^[A-Za-z_][\w]*$/;
for (const file of walk(path.join(ROOT, 'templates'), ['.hbs'])) {
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  const text = fs.readFileSync(file, 'utf8').replace(/\{\{!--[\s\S]*?--\}\}/g, '').replace(/\{\{![\s\S]*?\}\}/g, '');
  for (const m of text.matchAll(/\{\{\{?\s*([^}]*?)\s*\}?\}\}/g)) {
    let body = m[1];
    if (/^[/>@]|^\*|^else\b|^\^/.test(body)) continue;
    body = body.replace(/^[#&]\s*/, '');
    const parts = body.match(/^([^\s()]+)\s+\S/);
    if (parts && IDENT.test(parts[1])) note(parts[1], rel);
    for (const s of body.matchAll(/\(\s*([A-Za-z_]\w*)\s+[^)\s]/g)) note(s[1], rel);
  }
}

// Collisions: a bare `{{name}}`, `{{#if name}}` or `{{#each name}}` where `name` is ALSO a registered
// helper resolves to the helper, not the context value (FC-105: `{{round}}` rendered NaN).
// Write `{{this.name}}` instead. Existing sites are in the baseline; only new ones fail.
const COLLISION_BASELINE = path.join(ROOT, 'data', 'audits', 'template-helper-collisions-baseline.json');
const nonBuiltin = new Set([...registered].filter(n => !BUILTINS.has(n)));
const collisions = new Set();
for (const file of walk(path.join(ROOT, 'templates'), ['.hbs'])) {
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  const text = fs.readFileSync(file, 'utf8').replace(/\{\{!--[\s\S]*?--\}\}/g, '');
  for (const m of text.matchAll(/\{\{\{?\s*(?:#(?:if|unless|each|with)\s+)?([A-Za-z_]\w*)\s*\}?\}\}/g)) {
    if (nonBuiltin.has(m[1])) collisions.add(`${rel}::${m[1]}`);
  }
}
if (process.argv.includes('--update-collision-baseline')) {
  fs.writeFileSync(COLLISION_BASELINE, `${JSON.stringify({
    note: 'Template sites where a bare value name is also a registered helper (file::name). Reported by tools/check-template-helpers.mjs; each needs a per-site decision (use {{this.name}} if the value is intended). The check fails only on entries not listed. Remove entries as they are fixed.',
    entries: [...collisions].sort()
  }, null, 2)}\n`);
  console.log(`Collision baseline written: ${collisions.size} entries.`);
  process.exit(0);
}
const collisionBaseline = new Set(JSON.parse(fs.readFileSync(COLLISION_BASELINE, 'utf8')).entries);
const newCollisions = [...collisions].filter(e => !collisionBaseline.has(e)).sort();
const fixedCollisions = [...collisionBaseline].filter(e => !collisions.has(e)).sort();

const unknown = [...used.keys()].filter(n => !registered.has(n)).sort();
const fresh = unknown.filter(n => !KNOWN_UNREGISTERED.has(n));
const stale = [...KNOWN_UNREGISTERED.keys()].filter(n => !unknown.includes(n));
let bad = false;
for (const n of fresh) {
  bad = true;
  console.error(`Unregistered helper "${n}" used in: ${[...used.get(n)].slice(0, 5).join(', ')}`);
}
for (const n of stale) {
  bad = true;
  console.error(`KNOWN_UNREGISTERED entry "${n}" is no longer needed; remove it.`);
}
for (const e of newCollisions) {
  bad = true;
  console.error(`Value/helper name collision (use {{this.x}}): ${e}`);
}
for (const e of fixedCollisions) {
  bad = true;
  console.error(`Collision baseline entry no longer needed; remove it: ${e}`);
}
if (bad) process.exit(1);
console.log(`check-template-helpers: OK (${used.size} helper calls, ${registered.size} registered, ${KNOWN_UNREGISTERED.size} known gap).`);
