import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// WP-01 (FC-038, FC-064, FC-105): undefined names and unregistered/colliding template helpers.
registerFoundryPathLoader();
installFoundryShimGlobals({
  foundry: { applications: { api: { ApplicationV2: class {}, HandlebarsApplicationMixin: (Base) => class extends (Base ?? Object) {} } } }
});

// FC-038: the GM Store templates call formatDate, which was registered nowhere.
const { utilityHelpers } = await import('../helpers/handlebars/utility-helpers.js');
assert.equal(typeof utilityHelpers.formatDate, 'function');
assert.equal(utilityHelpers.formatDate('2026-12-25T10:00:00Z'), new Date('2026-12-25T10:00:00Z').toLocaleString());
assert.equal(utilityHelpers.formatDate('2026-12-25T10:00:00Z', 'short'), new Date('2026-12-25T10:00:00Z').toLocaleDateString());
assert.equal(utilityHelpers.formatDate(undefined, { hash: {} }), 'No timestamp');
assert.equal(utilityHelpers.formatDate('not a date'), 'No timestamp');

// FC-064: the category/rarity checkbox handler called a method that did not exist.
const { GMStoreControlSurfaceController } = await import('/systems/foundryvtt-swse/scripts/ui/shell/gm/controllers/GMStoreControlSurfaceController.js');
const classes = new Set(['is-on']);
const head = { textContent: 'ON' };
const card = {
  classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) },
  querySelector: (sel) => (sel === '.gm-store-category-head b' ? head : null)
};
const checkbox = { checked: false, closest: (sel) => (sel === '.gm-store-category-card' ? card : null) };
assert.equal(typeof GMStoreControlSurfaceController.prototype._syncCategoryCardState, 'function');
GMStoreControlSurfaceController.prototype._syncCategoryCardState.call({}, checkbox);
assert.deepEqual([...classes], ['is-off']);
assert.equal(head.textContent, 'OFF');
checkbox.checked = true;
GMStoreControlSurfaceController.prototype._syncCategoryCardState.call({}, checkbox);
assert.deepEqual([...classes], ['is-on']);
assert.equal(head.textContent, 'ON');

// FC-105: real template render (needs the optional handlebars package, as other tests do).
let Handlebars = null;
try { Handlebars = createRequire(process.env.HANDLEBARS_FROM ?? import.meta.url)('handlebars'); } catch { /* optional */ }
if (Handlebars) {
  const hb = Handlebars.create();
  hb.registerHelper('round', (v) => Math.round(Number(v ?? 0)));
  hb.registerHelper('localize', (k) => k);
  const tpl = fs.readFileSync(new URL('../templates/apps/custom-roll/custom-roll-dialog.hbs', import.meta.url), 'utf8');
  const html = hb.compile(tpl)({ challenge: { show: true, rounds: [{ round: 3, formula: '1d20', total: 12, cumulative: 12 }] } });
  assert.ok(!html.includes('NaN') && /<td>3<\/td>/.test(html), 'challenge round renders its number, not the round helper');
  const banner = hb.compile(fs.readFileSync(new URL('../templates/chat/combat-banner.hbs', import.meta.url), 'utf8'))({ round: 4 });
  assert.ok(banner.includes('4') && !banner.includes('NaN') && !banner.includes('>0<'));
} else {
  console.log('handlebars not installed: template render assertions skipped');
}

// Static gates run clean.
const helperCheck = spawnSync(process.execPath, ['tools/check-template-helpers.mjs'], { encoding: 'utf8' });
assert.equal(helperCheck.status, 0, helperCheck.stdout + helperCheck.stderr);

console.log('wp01-dead-references-sweep: ok');
