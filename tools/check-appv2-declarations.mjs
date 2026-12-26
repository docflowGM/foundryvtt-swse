#!/usr/bin/env node
/**
 * WP-08 static check: ApplicationV2 declarations Foundry v13 ignores or rejects
 * (FC-036 theme picker, FC-057 empty windows, FC-061 Import NPC).
 *
 * For every class that extends an SWSE/Foundry AppV2 base directly:
 *   1. PARTS      must be declared (a `template:` option alone renders an empty window)
 *                 unless the class overrides _renderHTML.
 *   2. templates  named by PARTS must exist and start with systems/foundryvtt-swse/.
 *   3. one root   a PARTS template must not render more than one top-level element
 *               (templates that are only partial includes count as zero and pass).
 *   4. DialogV2   subclasses must declare `buttons` (DialogV2 rejects a dialog without them).
 *   5. state      `this.state = ...` is reserved by ApplicationV2.
 *   6. size       width/height belong under `position:`, not `window:`.
 *
 * Existing violations owned by other work packages are in KNOWN with their owner;
 * the check fails on anything else and on stale entries.
 *
 *   node tools/check-appv2-declarations.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['.git', 'node_modules', 'dist', 'build', 'out', 'coverage']);
const BASES = new Set(['BaseSWSEAppV2', 'SWSEApplicationV2', 'SWSEApplication', 'SWSEFormApplicationV2', 'ApplicationV2', 'SWSEDialogV2', 'HandlebarsApplicationMixin']);
const SYSTEM = 'systems/foundryvtt-swse/';

// "<rule>::<file>::<Class>" -> reason. Remove an entry when its owner repairs it.
const KNOWN = new Map([
  ['no-parts::scripts/ui/repair/repair-panel.js::RepairPanel', 'FC-019: no launcher; its template (templates/repair-panel.html) does not exist; retire or restore'],
  ['state::scripts/apps/allies/ally-assignment-modal.js::AllyAssignmentModal', 'FC-131 (WP-16, HOLO)'],
  ['state::scripts/apps/vehicle-import-wizard.js::VehicleImportWizard', 'latent, no launcher (FC-018); not in WP-08 scope'],
  ['dialogv2-no-buttons::scripts/governance/ui/slot-resolution-flow.js::SlotResolutionModal', 'NEW: found by WP-08; same defect class as FC-061, outside its scope'],
  ['single-root::systems/foundryvtt-swse/templates/apps/progression-framework/utility-bar.hbs::ProgressionShell', 'NEW: found by WP-08; progression shell part, owned by PROG'],
  ['size::scripts/apps/store/store-main.js::SWSEStore', 'FC-073: older Store window; deferred to the Store routing decision (D8)'],
  ['size::scripts/apps/gm-datapad.js::GMDatapad', 'latent sibling of FC-073; reported by WP-08'],
  ['size::scripts/apps/gm-store-dashboard.js::GMStoreDashboard', 'latent sibling of FC-073; reported by WP-08'],
  ['size::scripts/ui/discovery/feature-tour.js::FeatureTourApp', 'latent sibling of FC-073; reported by WP-08']
]);

function walk(dir, ext, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, ext, out);
    else if (e.name.endsWith(ext)) out.push(full);
  }
  return out;
}

/** Number of top-level elements a Handlebars template renders (static approximation). */
export function topLevelElementCount(source) {
  const text = source
    .replace(/\{\{#\*inline[\s\S]*?\{\{\/inline\}\}/g, '')
    .replace(/\{\{!--[\s\S]*?--\}\}/g, '').replace(/\{\{![\s\S]*?\}\}/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\{\{[\s\S]*?\}\}/g, '');
  const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
  let depth = 0; let count = 0;
  for (const m of text.matchAll(/<(\/?)([A-Za-z][\w-]*)([^>]*?)(\/?)>/g)) {
    const [, close, tag, , selfClose] = m;
    const lower = tag.toLowerCase();
    if (close) { depth = Math.max(0, depth - 1); continue; }
    if (depth === 0) count += 1;
    if (!selfClose && !VOID.has(lower)) depth += 1;
  }
  return count;
}

const found = new Set();
const problems = [];
const record = (rule, file, cls, message) => {
  const key = `${rule}::${file}::${cls}`;
  found.add(key);
  if (!KNOWN.has(key)) problems.push(`${message} [${key}]`);
};

const CLASS_RE = /^(?:export\s+)?(?:default\s+)?class\s+(\w+)\s+extends\s+([\w.]+)[^\n{]*\{/gm;
for (const abs of walk(path.join(ROOT, 'scripts'), '.js')) {
  const file = path.relative(ROOT, abs).split(path.sep).join('/');
  const text = fs.readFileSync(abs, 'utf8');
  const heads = [...text.matchAll(CLASS_RE)];
  heads.forEach((m, i) => {
    const [, cls, base] = m;
    const isDialogV2 = /(^|\.)DialogV2$/.test(base);
    if (!BASES.has(base) && !isDialogV2) return;
    if (/^scripts\/apps\/base\//.test(file)) return; // the bases themselves
    const body = text.slice(m.index, heads[i + 1]?.index ?? text.length);

    if (isDialogV2) {
      if (!/\bbuttons\b/.test(body)) record('dialogv2-no-buttons', file, cls, `${file}: ${cls} extends DialogV2 without buttons; DialogV2 rejects it (use SWSEApplicationV2 for a custom window)`);
      return;
    }
    const partsMatch = body.match(/static\s+PARTS\s*=\s*\{([\s\S]*?)\n\s{0,4}\};/);
    if (!partsMatch) {
      if (!/_renderHTML/.test(body)) record('no-parts', file, cls, `${file}: ${cls} declares no static PARTS (renders an empty window)`);
    } else {
      for (const t of partsMatch[1].matchAll(/template:\s*(?:(['"])(.+?)\1|([A-Za-z_]\w*))/g)) {
        const tpl = t[2] ?? text.match(new RegExp(`const\\s+${t[3]}\\s*=\\s*(['"])(.+?)\\1`))?.[2];
        if (!tpl) continue;
        if (!tpl.startsWith(SYSTEM)) { record('template-path', file, cls, `${file}: ${cls} PARTS template "${tpl}" must start with ${SYSTEM}`); continue; }
        const disk = path.join(ROOT, tpl.slice(SYSTEM.length));
        if (!fs.existsSync(disk)) { record('template-missing', file, cls, `${file}: ${cls} PARTS template ${tpl} does not exist`); continue; }
        const roots = topLevelElementCount(fs.readFileSync(disk, 'utf8'));
        if (roots > 1) record('single-root', tpl, cls, `${tpl}: AppV2 part templates need at most one root element, found ${roots} (used by ${cls})`);
      }
    }
    if (/\bthis\.state\s*=/.test(body)) record('state', file, cls, `${file}: ${cls} assigns this.state, which ApplicationV2 reserves`);
    if (/\bwindow\s*:\s*\{[^}]*\b(width|height)\s*:/.test(body)) record('size', file, cls, `${file}: ${cls} sets width/height under window:; use position:`);
  });
}

const stale = [...KNOWN.keys()].filter(k => !found.has(k));
for (const p of problems) console.error(p);
for (const k of stale) console.error(`Stale KNOWN entry (fixed or moved): ${k}`);
if (problems.length || stale.length) process.exit(1);
console.log(`check-appv2-declarations: OK (${KNOWN.size} known, owned elsewhere).`);
