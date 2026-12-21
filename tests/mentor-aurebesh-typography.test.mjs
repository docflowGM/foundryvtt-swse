/**
 * Mentor dialogue typography contract for the stable Aurebesh-to-Basic reveal (static CSS contract; the rendered
 * geometry is checked in a real browser by tools/verify-mentor-dialogue-typography.mjs — not FOUNDRY_TESTED).
 *
 * Defect fixed: every character was an inline-grid cell sized to the WIDER of its Aurebesh and English glyphs, the
 * English layer carried preset letter-spacing and glow, the unrevealed layer was blurred, and the paragraph-level
 * mentor-text-reveal sweep ran on top of the per-glyph reveal. Result: unevenly spaced, fuzzy English.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = p => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const css = read('scripts/ui/dialogue/dialogue-effects.css');
const rails = read('styles/progression-framework/shell/rails.css');
const rule = (src, selector) => {
  const at = src.indexOf(`${selector} {`);
  assert.ok(at >= 0, `rule ${selector} exists`);
  return src.slice(at, src.indexOf('}', at));
};
const S = '.aurebesh-dialogue-wrapper--stable';

test('English glyphs are ordinary inline text that sets the geometry (no grid cell, no spacing, no glow, no blur)', () => {
  assert.doesNotMatch(css, /inline-grid/, 'no per-character grid cells');
  const cell = rule(css, `${S} .aurebesh-reveal-cell`);
  assert.match(cell, /display:\s*inline;/);
  const target = rule(css, `${S} .aurebesh-reveal-target`);
  assert.match(target, /position:\s*static;/);
  assert.match(target, /letter-spacing:\s*normal;/);
  assert.match(target, /text-shadow:\s*none;/);
  assert.match(target, /filter:\s*none;/);
  assert.match(target, /transform:\s*none;/);
  assert.doesNotMatch(css, /filter:\s*blur/, 'no blur anywhere in the decoder');
});

test('Aurebesh is a clipped overlay that never contributes to width, and disappears once decoding completes', () => {
  const source = rule(css, `${S} .aurebesh-reveal-source`);
  assert.match(source, /position:\s*absolute;/);
  assert.match(source, /inset:\s*0;/);
  assert.match(source, /overflow:\s*hidden;/);
  assert.match(source, /letter-spacing:\s*0;/);
  assert.match(rule(css, `${S}[data-reveal-state="complete"] .aurebesh-reveal-source`), /display:\s*none;/);
  assert.match(rule(css, `${S} .aurebesh-reveal-cell.is-revealed > .aurebesh-reveal-target`), /opacity:\s*1;/);
});

test('one animation owns translated dialogue: the paragraph sweep is off while the decoder holds the line', () => {
  const sel = '.progression-shell [data-mood] .prog-mentor__text:has(.aurebesh-dialogue-wrapper--stable)';
  const at = rails.indexOf(sel);
  assert.ok(at > 0, 'override exists');
  const lastMood = rails.lastIndexOf('[data-mood="celebratory"] .prog-mentor__text');
  assert.ok(at > lastMood, 'override follows every mood rule (wins at equal specificity)');
  const body = rails.slice(rails.indexOf('{', at), rails.indexOf('}', at));
  for (const decl of [/animation:\s*none;/, /clip-path:\s*none;/, /text-shadow:\s*none;/, /letter-spacing:\s*normal;/]) assert.match(body, decl);
});

test('reduced motion and print show readable text with no decoder overlay', () => {
  const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(reduced, /\.aurebesh-reveal-source \{ opacity: 0 !important; \}/);
  assert.match(reduced, /\.aurebesh-reveal-target \{ opacity: 1 !important; \}/);
  assert.match(reduced, /\.aurebesh-reveal-cell\.is-decoding::after \{ display: none; \}/);
});

test('optional total-duration pacing (survey): a line finishes in about durationMs; presets are unchanged without it', async () => {
  const { registerFoundryPathLoader } = await import('./helpers/foundry-shim/register.mjs');
  registerFoundryPathLoader();
  const { AurebeshTranslator } = await import('/systems/foundryvtt-swse/scripts/ui/dialogue/aurebesh-translator.js');
  const preset = { speed: 30, aurebeshClass: 'x', revealedClass: 'y' };
  assert.equal(AurebeshTranslator._pacing(preset, 100, null), preset, 'no override: preset speed');
  const fast = AurebeshTranslator._pacing(preset, 100, 600);
  assert.equal(fast.holdMs, 120);
  assert.ok(Math.abs(fast.holdMs + fast.speed * 100 - 600) < 1, 'hold + glyphs ~= 600ms');
  assert.equal(fast.revealedClass, 'y', 'preset styling kept');
  const long = AurebeshTranslator._pacing(preset, 2000, 600);
  assert.ok(long.speed >= 0.5, 'bounded per-glyph rate');
});
