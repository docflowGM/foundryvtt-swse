// The inventory row's "⋯ More actions" button (data-action="toggle-row-actions") had no handler anywhere, and the
// secondary management row it advertised is always visible. The inert button was removed; every management action
// must remain present on the row.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const tpl = fs.readFileSync('templates/actors/character/v2/partials/inventory-item-row.hbs', 'utf8');
assert.doesNotMatch(tpl, /toggle-row-actions|item-row-toggle-btn/, 'inert More-actions button is gone');
for (const action of ['equip', 'toggle-activated', 'configure', 'edit', 'sell-item', 'delete']) {
  assert.match(tpl, new RegExp(`data-action="${action}"`), `management action "${action}" is still on the row`);
}
assert.match(tpl, /item-row-actions item-row-actions-secondary/, 'secondary action row still rendered');

const scripts = fs.readdirSync('scripts', { recursive: true }).filter(f => /\.(m?js)$/.test(f))
  .map(f => fs.readFileSync(`scripts/${f}`, 'utf8')).join('\n');
assert.doesNotMatch(scripts.replace(/\/\/.*$/gm, ''), /toggle-row-actions/, 'no script references the removed action');
console.log('inventory-row-no-inert-more-button: ok');
