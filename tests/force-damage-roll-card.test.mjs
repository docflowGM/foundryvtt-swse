import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  buildForceDamageOffer, forceDamageKind, formatDamageModifier, isForceDamagePower
} from '../scripts/engine/force/force-damage-offer.js';

const lightning = { id: 'p1', name: 'Force Lightning' };
const slam = { id: 'p2', name: 'Force Slam' };
const other = { id: 'p3', name: 'Move Object' };

assert.equal(forceDamageKind(lightning), 'lightning');
assert.equal(forceDamageKind(slam), 'slam');
assert.equal(isForceDamagePower(other), false);
assert.equal(buildForceDamageOffer(other, { checkTotal: 30, success: true }), null);

// Lightning: printed tiers; below the first damaging tier or a failed check offers nothing.
assert.equal(buildForceDamageOffer(lightning, { checkTotal: 14, success: true }), null);
assert.equal(buildForceDamageOffer(lightning, { checkTotal: 22, success: false }), null);
assert.equal(buildForceDamageOffer(lightning, { checkTotal: 22, success: true }).formula, '4d6');
assert.equal(buildForceDamageOffer(lightning, { checkTotal: 31, success: true }).formula, '8d6');

// Slam: 4d6, 6d6 with the Force Point option (unchanged from the previous automation).
assert.equal(buildForceDamageOffer(slam, { checkTotal: 18, success: true }).formula, '4d6');
assert.equal(buildForceDamageOffer(slam, { checkTotal: 18, success: true, forcePointOption: true }).formula, '6d6');

// Pre-roll edits ride on the offer: formula override and flat modifier. Damage type is always force.
const edited = buildForceDamageOffer(lightning, { checkTotal: 22, success: true, damageFormula: ' 3d6 ', damageModifier: -2, targetIds: ['a', '', 'b'] });
assert.equal(edited.formula, '3d6');
assert.equal(edited.edited, true);
assert.equal(edited.modifier, -2);
assert.equal(edited.damageType, 'force');
assert.deepEqual(edited.targetIds, ['a', 'b']);
// An override can offer damage for a tier the printed table would not (GM-edited), and never changes the type.
assert.equal(buildForceDamageOffer(lightning, { checkTotal: 10, success: true, damageFormula: '1d6' }).formula, '1d6');

assert.equal(formatDamageModifier(0), '');
assert.equal(formatDamageModifier(3), ' + 3');
assert.equal(formatDamageModifier(-4), ' - 4');

// Wiring guards: card button, dialog fields, executor offer, no protected file touched by the button binding.
const [tpl, dialog, exec, phase6] = await Promise.all([
  'templates/chat/holo-roll.hbs', 'scripts/sheets/v2/character-sheet/force-roll-dialog.js',
  'scripts/engine/force/force-executor.js', 'scripts/engine/force/phase6-force-direct-damage.js'
].map(f => readFile(new URL('../' + f, import.meta.url), 'utf8')));
assert.match(tpl, /swse-force-roll-damage/);
assert.match(dialog, /name="damageFormula"/);
assert.match(dialog, /name="damageModifier"/);
assert.match(exec, /forceDamageAction: buildForceDamageOffer/);
assert.match(phase6, /category: 'damage'/);
assert.match(phase6, /damageTotal: amount/);

console.log('Force damage roll card tests passed.');
