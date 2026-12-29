/** FC-113: the class defense bonus is derived (DefenseCalculator); no sheet template may offer an editable input for it. Executed offline: renders the real templates with Handlebars. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let Handlebars = null;
try { Handlebars = require('handlebars'); } catch { /* optional */ }
const read = (f) => fs.readFileSync(f, 'utf8');
test('class bonus is not an editable input in any defense template', { skip: Handlebars ? false : 'handlebars not installed' }, () => {
  Handlebars.registerHelper({ eq: (a, b) => a === b, numberFormat: (v, o) => (o.hash.sign && Number(v) >= 0 ? `+${Number(v)}` : `${Number(v)}`), unless: undefined });
  Handlebars.registerPartial('systems/foundryvtt-swse/templates/actors/character/v2-concept/partials/panels/defense-breakdown-tooltip.hbs', '');
  Handlebars.registerPartial('systems/foundryvtt-swse/templates/actors/character/v2-concept/partials/panels/misc-column-cell.hbs', '');
  const def = { key: 'will', systemKey: 'will', label: 'Will', classDef: 6, classBonusPath: 'system.defenses.will.classBonus', canEdit: true, abilityKey: 'wis', total: 19, misc: {} };
  const renders = [
    ['concept', Handlebars.compile(read('templates/actors/character/v2-concept/partials/panels/defenses-panel.hbs'))({ conceptLayout: { defenses: [def] }, editable: true })],
    ['v2', Handlebars.compile(read('templates/actors/character/v2/partials/defenses-panel.hbs'))({ conceptLayout: { defenses: [def] }, defenses: [def], editable: true })],
    ['legacy', Handlebars.compile(read('templates/partials/defenses.hbs'))({ key: 'will', defense: { classBonus: 6 } })],
  ];
  for (const [name, html] of renders) {
    assert.ok(!/classBonus"/.test(html) || !/<input[^>]*classBonus/.test(html), `${name}: no input bound to classBonus`);
    assert.ok(!/<input[^>]*classBonus/.test(html), `${name}: no editable class bonus`);
  }
  assert.match(renders[0][1], /data-defense-class-bonus="readonly"/);
  assert.match(renders[0][1], /\+6/);
});

test('template sources carry no input bound to a class defense bonus (always runs)', () => {
  for (const f of ['templates/actors/character/v2-concept/partials/panels/defenses-panel.hbs', 'templates/actors/character/v2/partials/defenses-panel.hbs', 'templates/partials/defenses.hbs']) {
    const src = read(f);
    assert.ok(!/<input[^>]*(classBonus|classBonusPath)/s.test(src), `${f}: editable class bonus input`);
    assert.match(src, /data-defense-class-bonus="readonly"/, `${f}: read-only class bonus marker`);
  }
});
