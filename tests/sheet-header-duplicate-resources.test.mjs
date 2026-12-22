// The dossier header holds one resource band (the resource strip partial) and nothing else repeats HP, Force Points, XP, Destiny or
// Condition: the Level block, stat stack and quick chips keep only what the band does not show.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (p) => fs.readFileSync(new URL(`../templates/actors/character/v2-concept/partials/frame/${p}`, import.meta.url), 'utf8');
const header = read('header-block.hbs'); const strip = read('resource-strip.hbs');
assert.doesNotMatch(header, /swse-concept-command-chip">HP /, 'duplicate HP chip removed');
assert.doesNotMatch(strip, /<span>Force<\/span>/, 'duplicate Force readout removed');
assert.match(strip, /swse-concept-resource-card--hp[\s\S]*resource-gauge\.hbs" gauge=hpGauge kind="hp"/, 'Health gauge kept');
assert.match(strip, /data-resource-visual="xp"/, 'XP bar kept');
assert.equal(header.split('frame/resource-strip.hbs').length, 2, 'the header includes the resource band exactly once');
for (const p of ['../../character-sheet.hbs', 'sheet-surface.hbs']) assert.doesNotMatch(read(p), /frame\/resource-strip\.hbs/, `no second band in ${p}`);
assert.doesNotMatch(header, /data-character-resource-mount|swse-concept-xp-|>Destiny<|>CT /, 'no injected editor, XP bar, Destiny card or CT chip');
assert.match(strip, /gauge=fpGauge kind="fp"[^}]*fpControls=true/, 'Force Points gauge carries the controls');
const gauge = read('resource-gauge.hbs');
assert.match(gauge, /data-action="spend-force-point"[\s\S]*data-action="gain-force-point"/, 'Spend / +1 kept');
assert.doesNotMatch(header, /swse-concept-stat-card--force-points/, 'no second Force Points display in the header');
for (const chip of ['Init ', 'Speed ']) assert.ok(header.includes(`swse-concept-command-chip">${chip}`), `${chip.trim()} quick stat kept`);
assert.match(strip, /<span>Destiny<\/span>/); assert.match(strip, /<span>Condition<\/span>/);
console.log('sheet header duplicate resources OK');
