// HP / Force Point gauges (owner visual redesign, 2026-12-21). Presentation over the canonical values: HP = 20 proportional cells coloured
// by position (red left -> green right), lit from the left with a partial boundary cell; Temp HP is a separate shield (never in the cells
// or the maximum); Force Points = one cell per point (violet -> cyan). Template, CSS and animation selectors agree.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals();
const { buildResourceGauge, buildHeaderHpSegments } = await import('/systems/foundryvtt-swse/scripts/sheets/v2/character-sheet/context.js');
const hue = (c) => Number(/hsl\((\d+)/.exec(c)[1]);
const lit = (g) => g.segments.reduce((n, s) => n + s.lit, 0);

test('HP: 20 cells, red (left) to green (right) by position; full / half / critical / zero; exact numbers kept', () => {
  const full = buildResourceGauge({ resource: 'hp', current: 20, max: 20 });
  assert.equal(full.segments.length, 20); assert.equal(hue(full.segments[0].color), 0); assert.equal(hue(full.segments[19].color), 120);
  assert.equal(lit(full), 20); assert.equal(full.state, 'full'); assert.equal(full.label, '20 / 20');
  const half = buildResourceGauge({ resource: 'hp', current: 8, max: 20 });
  assert.equal(lit(half), 8); assert.ok(half.segments.slice(0, 8).every((s) => s.filled) && half.segments.slice(8).every((s) => s.lit === 0), 'depletes from the right');
  assert.equal(half.state, 'wounded');
  const crit = buildResourceGauge({ resource: 'hp', current: 3, max: 20 });
  assert.equal(crit.state, 'critical'); assert.ok(crit.segments.filter((s) => s.lit > 0).every((s) => hue(s.color) < 30), 'only the red range lit');
  const zero = buildResourceGauge({ resource: 'hp', current: 0, max: 20 });
  assert.equal(lit(zero), 0); assert.equal(zero.state, 'zero');
  assert.equal(full.segments.map((s) => s.color).join(), zero.segments.map((s) => s.color).join(), 'colours are fixed by position');
});

test('HP: fractional boundary cell for small changes (17/30 -> 11.33 cells lit)', () => {
  const g = buildResourceGauge({ resource: 'hp', current: 17, max: 30 });
  assert.equal(g.segments[11].partial, true); assert.equal(g.segments[11].lit, 0.333); assert.equal(g.segments[12].lit, 0);
});

test('Temp HP is a separate shield: visible at full HP, kept when HP is low, gone at 0; never changes the cells or the maximum', () => {
  const fullTemp = buildResourceGauge({ resource: 'hp', current: 20, max: 20, temp: 5 });
  assert.equal(fullTemp.hasTemp, true); assert.equal(fullTemp.temp, 5); assert.equal(fullTemp.tempPercent, 25); assert.equal(fullTemp.max, 20); assert.equal(lit(fullTemp), 20);
  const lowTemp = buildResourceGauge({ resource: 'hp', current: 8, max: 20, temp: 5 });
  assert.equal(lowTemp.hasTemp, true); assert.equal(lit(lowTemp), 8);
  assert.equal(buildResourceGauge({ resource: 'hp', current: 8, max: 20, temp: 0 }).hasTemp, false);
  assert.equal(buildResourceGauge({ resource: 'hp', current: 20, max: 20, temp: 40 }).tempPercent, 100, 'shield never overflows');
  assert.match(fullTemp.ariaLabel, /plus 5 temporary/);
});

test('Force Points: one cell per point, violet -> cyan; full / partial / zero; maximum changes; large pools proportional', () => {
  const f = buildResourceGauge({ resource: 'fp', current: 5, max: 5 });
  assert.equal(f.segments.length, 5); assert.equal(lit(f), 5); assert.ok(hue(f.segments[0].color) > hue(f.segments[4].color), 'violet to cyan');
  assert.ok(hue(f.segments[4].color) >= 180, 'not a health colour');
  const p = buildResourceGauge({ resource: 'fp', current: 2, max: 5 });
  assert.deepEqual(p.segments.map((s) => s.filled), [true, true, false, false, false]);
  assert.equal(lit(buildResourceGauge({ resource: 'fp', current: 0, max: 5 })), 0);
  assert.equal(buildResourceGauge({ resource: 'fp', current: 6, max: 7 }).segments.length, 7, 'maximum change resizes');
  const big = buildResourceGauge({ resource: 'fp', current: 30, max: 40 });
  assert.equal(big.segments.length, 20); assert.equal(lit(big), 15); assert.equal(big.label, '30 / 40', 'exact value kept');
});

test('legacy header HP segments carry the gauge colour/lit data and the same filled count', () => {
  const segs = buildHeaderHpSegments({ system: { hp: { value: 10, max: 20, temp: 0 } } });
  assert.equal(segs.length, 20); assert.equal(segs.filter((s) => s.filled).length, 10); assert.ok(segs.every((s) => s.color && typeof s.lit === 'number'));
});

test('template, CSS and animation selectors agree; Force Point controls kept; reduced motion respected', () => {
  const tpl = fs.readFileSync(new URL('../templates/actors/character/v2-concept/partials/frame/resource-gauge.hbs', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../styles/sheets/v2-concept-sheet.css', import.meta.url), 'utf8');
  const anim = fs.readFileSync(new URL('../scripts/sheets/v2/shared/resource-bar-animations.js', import.meta.url), 'utf8');
  for (const cls of ['swse-gauge__frame', 'swse-gauge__icon', 'swse-gauge__channel', 'swse-gauge__seg', 'swse-gauge__shield-fill', 'swse-gauge__temp-label']) {
    assert.ok(tpl.includes(cls), `template has ${cls}`); assert.ok(css.includes(`.${cls}`), `css styles ${cls}`);
  }
  assert.match(tpl, /data-resource-visual="\{\{kind\}\}"/); assert.match(tpl, /--seg-color: \{\{seg\.color\}\}; --seg-lit: \{\{seg\.lit\}\}/);
  assert.match(anim, /\.swse-gauge\[data-resource-visual="hp"\]/); assert.match(anim, /\.swse-gauge\[data-resource-visual="fp"\]/); assert.match(anim, /\.swse-gauge__seg/); assert.match(anim, /\.swse-gauge__shield-fill/);
  assert.match(anim, /prefers-reduced-motion: reduce/); assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*swse-gauge__seg::before/);
  assert.match(tpl, /data-action="spend-force-point"/); assert.match(tpl, /data-action="gain-force-point"/);
  assert.match(tpl, /role="meter"/);
  assert.match(css, /@property --seg-lit \{ syntax: '<number>'; inherits: true;/, 'the lit fraction must inherit into the cell ::before (else depleted cells render lit)');
});
