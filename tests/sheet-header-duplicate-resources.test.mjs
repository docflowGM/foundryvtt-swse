// Shakedown P3: the dossier header repeated HP and Force Points in small readouts. The duplicates are gone; the primary displays and
// controls stay: the Health card (value + bar), XP bar, the Force Points card with Spend / +1, and the CT / Init / Speed quick stats.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (p) => fs.readFileSync(new URL(`../templates/actors/character/v2-concept/partials/frame/${p}`, import.meta.url), 'utf8');
const header = read('header-block.hbs'); const strip = read('resource-strip.hbs');
assert.doesNotMatch(header, /swse-concept-command-chip">HP /, 'duplicate HP chip removed');
assert.doesNotMatch(strip, /<span>Force<\/span>/, 'duplicate Force readout removed');
assert.match(strip, /swse-concept-resource-card--hp[\s\S]*healthPanel\.hp\.value[\s\S]*data-resource-visual="hp"/, 'Health card and bar kept');
assert.match(strip, /data-resource-visual="xp"/, 'XP bar kept');
assert.match(header, /swse-concept-stat-card--force-points[\s\S]*data-action="spend-force-point"[\s\S]*data-action="gain-force-point"/, 'Force Points card with controls kept');
for (const chip of ['CT ', 'Init ', 'Speed ']) assert.ok(header.includes(`swse-concept-command-chip">${chip}`), `${chip.trim()} quick stat kept`);
assert.match(strip, /<span>Destiny<\/span>/); assert.match(strip, /<span>Condition<\/span>/);
console.log('sheet header duplicate resources OK');
