// S-1 editor parity (gaps 7-8): the entity dialog's force-power body must expose the provenance fields the legacy
// CustomItemDialog could write (system.sourcebook, system.page). The view-model already supplies both values.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const hbs = fs.readFileSync('templates/dialogs/entity/parts/body-force-power.hbs', 'utf8');
assert.match(hbs, /name="system\.sourcebook"[^>]*value="\{\{entityDialog\.forcePower\.sourcebook\}\}"/, 'sourcebook input bound to the force-power view-model');
assert.match(hbs, /name="system\.page"[^>]*value="\{\{entityDialog\.forcePower\.page\}\}"[^>]*data-dtype="Number"/, 'page input is numeric and bound to the view-model');
assert.equal((hbs.match(/name="system\.sourcebook"/g) || []).length, 1, 'no duplicate sourcebook field');
assert.equal((hbs.match(/name="system\.page"/g) || []).length, 1, 'no duplicate page field');

const resolver = fs.readFileSync('scripts/items/force-power-data-resolver.js', 'utf8');
assert.match(resolver, /sourcebook:\s*asText\(system\.sourcebook/, 'resolver exposes sourcebook');
assert.match(resolver, /page:\s*toNumber\(system\.page/, 'resolver exposes page');

// The Force Point authoring fields are deliberately NOT exposed (owner-gated, see s1-editor-parity-gap-classification.md).
assert.doesNotMatch(hbs, /system\.forcePointCost|system\.forcePointEffect/, 'FP authoring fields stay unexposed pending an owner ruling');

console.log('entity-dialog-force-power-provenance-editor: ok');
