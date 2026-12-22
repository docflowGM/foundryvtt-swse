// Dark Side tracker (owner, 2026-12-21): positions 0..max inclusive (max + 1 boxes), max = ceil(effective Wisdom x darkSideMaxMultiplier)
// from DSPEngine, each position keeps its own green -> dark-red color, position 0 is "no Dark Side Points" (never a point gained), and the
// current position is marked by more than color. Real DSPEngine, panel context and template.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals, resetFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
let multiplier = 1;
installFoundryShimGlobals({ game: { user: { isGM: true }, settings: { get: (_ns, key) => (key === 'darkSideMaxMultiplier' ? multiplier : key === 'darkSideScoreEditPolicy' ? 'ownerAndGM' : undefined), set: async () => {}, settings: { has: () => true } } } });
const { DSPEngine } = await import('/systems/foundryvtt-swse/scripts/engine/darkside/dsp-engine.js');
const { buildDarkSidePanelContext, buildDarkSideSegments, getDSPColor } = await import('/systems/foundryvtt-swse/scripts/sheets/v2/context/dark-side-panel-context.js');
const { ForceTrainingEngine } = await import('/systems/foundryvtt-swse/scripts/engine/force/ForceTrainingEngine.js');

const actor = ({ wis = 9, value = 0, max = 0, derived = true } = {}) => ({ id: `w${wis}`, name: 'T', isOwner: true,
  _source: { system: { darkSide: { value, max } } },
  system: { darkSide: { value, max }, attributes: { wis: { base: wis } }, ...(derived ? { derived: { attributes: { wis: { total: wis } } } } : {}) } });
const hsl = (c) => { const m = /hsl\((\d+), (\d+)%, (\d+)%\)/.exec(c); return { h: Number(m[1]), s: Number(m[2]), l: Number(m[3]) }; };

test('capacity: Wisdom 8/9/10/14/18 -> 9/10/11/15/19 positions numbered 0..max', () => {
  multiplier = 1;
  for (const [wis, boxes] of [[8, 9], [9, 10], [10, 11], [14, 15], [18, 19]]) {
    const p = buildDarkSidePanelContext(actor({ wis }), { user: { isGM: true } });
    assert.equal(p.max, wis); assert.equal(p.segments.length, boxes);
    assert.deepEqual(p.segments.map((s) => s.index), Array.from({ length: boxes }, (_, i) => i));
  }
});

test('house-rule multiplier: 9x1=9, 9x1.5=14, 10x1.5=15, 18x2=36 (rounded up); effective (not base) Wisdom; explicit max honoured', () => {
  for (const [wis, m, max] of [[9, 1, 9], [9, 1.5, 14], [10, 1.5, 15], [18, 2, 36]]) { multiplier = m; assert.equal(DSPEngine.getMax(actor({ wis })), max, `${wis}x${m}`); }
  multiplier = 1;
  const a = actor({ wis: 9 }); a.system.attributes.wis = { base: 11, racial: -2 }; // effective 9 (Twi'lek), base 11
  delete a.system.derived;
  assert.equal(DSPEngine.getMax(a), 9, 'effective Wisdom, not base');
  assert.equal(DSPEngine.getMax(actor({ wis: 9, max: 12 })), 12, 'a positive explicit maximum is an intentional override');
  assert.equal(DSPEngine.getMax(actor({ wis: 9, max: 0 })), 9, '0 (the template/migration default) derives from Wisdom');
  assert.equal(ForceTrainingEngine.getMaxDarkSideScore(actor({ wis: 18 })), 18, 'the old Wisdom-modifier alias now delegates to DSPEngine');
});

test('dynamic: Wisdom or multiplier changes resize the track; score changes move the marker', () => {
  multiplier = 1;
  assert.equal(buildDarkSidePanelContext(actor({ wis: 9 }), { user: { isGM: true } }).segments.length, 10);
  assert.equal(buildDarkSidePanelContext(actor({ wis: 12 }), { user: { isGM: true } }).segments.length, 13, 'Wisdom increase');
  assert.equal(buildDarkSidePanelContext(actor({ wis: 7 }), { user: { isGM: true } }).segments.length, 8, 'Wisdom decrease');
  multiplier = 2; assert.equal(buildDarkSidePanelContext(actor({ wis: 9 }), { user: { isGM: true } }).segments.length, 19, 'multiplier change');
  multiplier = 1;
  const zero = buildDarkSideSegments(0, 9); const one = buildDarkSideSegments(1, 9);
  assert.deepEqual(zero.filter((s) => s.current).map((s) => s.index), [0]);
  assert.equal(zero.some((s) => s.reached), false, 'score 0: no Dark Side Point gained, position 0 is current only');
  assert.deepEqual(one.filter((s) => s.current).map((s) => s.index), [1]);
  assert.deepEqual(one.filter((s) => s.reached).map((s) => s.index), [1]);
  assert.deepEqual(buildDarkSideSegments(9, 9).filter((s) => s.reached).length, 9, 'maximum: every point reached');
});

test('gradient: green at 0, yellow mid-way, dark red at the maximum; proportional for any maximum; independent of the score', () => {
  const g0 = hsl(getDSPColor(0, 9)), gMid = hsl(getDSPColor(9, 18)), gEnd = hsl(getDSPColor(9, 9));
  assert.equal(g0.h, 120); assert.equal(gMid.h, 60); assert.equal(gEnd.h, 0);
  assert.ok(gEnd.l <= 30, 'dark-red endpoint'); assert.ok(gMid.l > g0.l, 'yellow is lifted, not olive');
  assert.equal(getDSPColor(9, 18), getDSPColor(18, 36), 'same proportional color for a longer track');
  const hues = buildDarkSideSegments(0, 18).map((s) => hsl(s.color).h);
  for (let i = 1; i < hues.length; i++) assert.ok(hues[i] <= hues[i - 1], 'monotonic green -> red');
  assert.deepEqual(buildDarkSideSegments(0, 9).map((s) => s.color), buildDarkSideSegments(7, 9).map((s) => s.color), 'colors do not depend on the score');
});

test('template: every box carries its color; the current box has aria-current, a marker and screen-reader text; read-only stays visible', () => {
  const t = fs.readFileSync(new URL('../templates/actors/character/v2-concept/partials/panels/dark-side-panel.hbs', import.meta.url), 'utf8');
  assert.match(t, /style="--dsp-color: \{\{segment\.color\}\};"/);
  assert.match(t, /\{\{#if segment\.reached\}\}is-reached/);
  assert.match(t, /aria-current="true"/); assert.match(t, /swse-concept-dsp-track__marker/); assert.match(t, /\(current\)/);
  assert.match(t, /\{\{#unless \.\.\/darkSidePanel\.canEdit\}\}disabled aria-disabled="true"/);
  const css = fs.readFileSync(new URL('../styles/sheets/v2-concept-sheet.css', import.meta.url), 'utf8');
  const block = css.slice(css.indexOf('.swse-concept-dsp-track {'), css.indexOf('.swse-concept-relationship-grid {'));
  assert.match(block, /var\(--dsp-color/); assert.doesNotMatch(block, /opacity: 0\.55/, 'read-only no longer washes out the gradient');
  assert.doesNotMatch(block, /\.is-danger \.swse-concept-dsp-track__segment/, 'no uniform red override');
});
test.after(() => resetFoundryShimGlobals());
