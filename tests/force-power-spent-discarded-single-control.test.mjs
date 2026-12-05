// D-23: the entity dialog's force-power body must expose exactly ONE Spent / Discarded control, bound to system.discarded
// (the suite state authority). Two checkboxes shared that name before, so a submit read whichever came last and the labels lied.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const hbs = fs.readFileSync('templates/dialogs/entity/parts/body-force-power.hbs', 'utf8');
const inputs = [...hbs.matchAll(/<input[^>]*name="system\.discarded"[^>]*>/g)];
assert.equal(inputs.length, 1, 'exactly one system.discarded input');
assert.match(inputs[0][0], /type="checkbox"/, 'the control is a checkbox');
assert.match(inputs[0][0], /\{\{#if entityDialog\.forcePower\.discarded\}\}checked\{\{\/if\}\}/, 'checked state reads the discarded view-model value');
assert.match(hbs, /<label[^>]*>\s*<input[^>]*name="system\.discarded"[^>]*\/>\s*Spent \/ Discarded\s*<\/label>/, 'one clearly labeled "Spent / Discarded" control');
assert.doesNotMatch(hbs, /name="system\.spent"/, 'no separate spent field is introduced (no data shape change)');
assert.doesNotMatch(hbs, /\bforcePower\.spent\b/, 'the template no longer reads the spent alias');

// Stored data is untouched: the resolver still maps system.discarded onto both view-model keys, and no migration exists for this.
const resolver = fs.readFileSync('scripts/items/force-power-data-resolver.js', 'utf8');
assert.match(resolver, /discarded:\s*system\.discarded === true/, 'view-model discarded is still read from system.discarded');

console.log('force-power-spent-discarded-single-control: ok');
