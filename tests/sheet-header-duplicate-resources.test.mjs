// Shakedown P3: the dossier header repeated HP and Force Points in small readouts. The duplicates are gone; the primary displays and
// controls stay: the Health gauge, XP bar, the Force Points gauge with Spend / +1 (moved there from the header card by the owner's
// gauge redesign, so Force Points have one primary display), and the CT / Init / Speed quick stats.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (p) => fs.readFileSync(new URL(`../templates/actors/character/v2-concept/partials/frame/${p}`, import.meta.url), 'utf8');
const header = read('header-block.hbs'); const strip = read('resource-strip.hbs');
assert.doesNotMatch(header, /swse-concept-command-chip">HP /, 'duplicate HP chip removed');
assert.doesNotMatch(strip, /<span>Force<\/span>/, 'duplicate Force readout removed');
assert.match(strip, /swse-concept-resource-card--hp[\s\S]*resource-gauge\.hbs" gauge=hpGauge kind="hp"/, 'Health gauge kept');
assert.match(strip, /data-resource-visual="xp"/, 'XP bar kept');
assert.match(strip, /gauge=fpGauge kind="fp"[^}]*fpControls=true/, 'Force Points gauge carries the controls');
const gauge = read('resource-gauge.hbs');
assert.match(gauge, /data-action="spend-force-point"[\s\S]*data-action="gain-force-point"/, 'Spend / +1 kept');
assert.doesNotMatch(header, /swse-concept-stat-card--force-points/, 'no second Force Points display in the header');
for (const chip of ['CT ', 'Init ', 'Speed ']) assert.ok(header.includes(`swse-concept-command-chip">${chip}`), `${chip.trim()} quick stat kept`);
assert.match(strip, /<span>Destiny<\/span>/); assert.match(strip, /<span>Condition<\/span>/);
console.log('sheet header duplicate resources OK');
