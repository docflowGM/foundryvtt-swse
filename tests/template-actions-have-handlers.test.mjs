/** A button nobody handles looks alive and does nothing. Every fixed data-action in a template must be named in the scripts. Offline only. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const walk = (dir, ext) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name), ext) : e.name.endsWith(ext) ? [path.join(dir, e.name)] : []));
/** Templates no screen displays (nothing includes or renders them; some are still preloaded). Remove an entry when its template goes live. */
const NOT_DISPLAYED = new Set([
  'actors/character/tabs/starship-maneuvers-tab.hbs', 'actors/character/v2/partials/combat-actions-panel.hbs', 'actors/character/v2/partials/combat-status-panel.hbs',
  'actors/droid/v2/partials/armor-panel.hbs', 'actors/droid/v2/partials/stock-droid-provenance-panel.hbs', 'actors/droid/v2/partials/frame/header-block.hbs',
  'actors/droid/v2/partials/tabs/overview-tab.hbs', 'actors/npc/v2/partials/npc-gear-panel.hbs', 'actors/vehicle/v2/partials/defenses-panel.hbs',
  'apps/homebrew-manager.hbs', 'apps/skill-modifier-breakdown.hbs', 'apps/unified-customization-workbench.hbs', 'components/theme-control.hbs',
  'partials/feat-actions-panel.hbs', 'partials/talent-abilities-panel.hbs',
].map((f) => path.join('templates', f)));

const scripts = walk('scripts', '.js').map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const missing = [];
let checked = 0;
for (const file of walk('templates', '.hbs')) {
  if (NOT_DISPLAYED.has(file)) continue;
  const html = fs.readFileSync(file, 'utf8').replace(/\{\{!--[\s\S]*?--\}\}|<!--[\s\S]*?-->/g, '');
  for (const [tag, action] of html.matchAll(/<[a-z][^<]*?\sdata-action="([^"{]+)"[^<]*/g)) {
    if (/\sname="/.test(tag)) continue; // a form field: the sheet saves it by name
    checked += 1;
    if (!new RegExp(`["'\`\\s[=]${action.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'\`\\]\\s:(,]`).test(scripts)) missing.push(`${file}: ${action}`);
  }
}
assert.ok(checked > 800, `only ${checked} actions found: the scan is broken`);
assert.deepEqual(missing, [], 'template actions that no script handles');
for (const file of NOT_DISPLAYED) {
  assert.ok(fs.existsSync(file), `${file} is gone: remove it from NOT_DISPLAYED`);
}
console.log(`template-actions-have-handlers OK (${checked})`);
