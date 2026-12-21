import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// SWSE Progression UX — Attribute Step Viewport-Fit / Density Pass.
//
// This is a presentation-only density correction: the Attribute step's
// center board (STR/DEX/CON/INT/WIS/CHA + generation controls + budget +
// Lock Attributes) must fit within a normal desktop progression-shell
// viewport (~1000x750) without vertical scrolling being the expected
// experience. No mechanics, data model, or prerequisite changes.
//
// A headless test can't perform real CSS layout, so these are static
// content/contract guards on the template and stylesheet: the ability
// board contract stays intact, the budget/Lock dock stays present and
// resilient, the previous 174px card and abrupt 3-to-1-column collapse
// regressions don't reappear, and the underlying attribute mechanics
// (POINT_BUY_COST, pool/level-up allocation entry points) are untouched.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const TEMPLATE_PATH = 'templates/apps/progression-framework/steps/attribute-work-surface.hbs';
const CSS_PATH = 'styles/progression-framework/steps/attribute-step.css';
const STEP_JS_PATH = 'scripts/apps/progression-framework/steps/attribute-step.js';

const template = read(TEMPLATE_PATH);
const css = read(CSS_PATH);
const stepJs = read(STEP_JS_PATH);
// Comments stripped once for structural (selector/block) matching below --
// keeps the regexes from tripping over prose in adjacent comment blocks.
const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, '');

/* ------------------------------------------------------------------ *
 * Test 1 — six abilities remain in one shared board contract: the
 * template still renders physicalAbilities/mentalAbilities with the
 * canonical per-ability interaction attributes the shell and details
 * rail depend on for focus/hydration.
 * ------------------------------------------------------------------ */
{
  assert.match(template, /\{\{#each physicalAbilities\}\}/,
    'template no longer iterates physicalAbilities -- ability board contract broken');
  assert.match(template, /\{\{#each mentalAbilities\}\}/,
    'template no longer iterates mentalAbilities -- ability board contract broken');

  for (const attr of ['data-item-id="{{id}}"', 'data-ability-row="{{id}}"', 'data-ability="{{id}}"']) {
    const count = template.split(attr).length - 1;
    assert.ok(count >= 2, `expected ${attr} on both physical and mental ability cards, found ${count} occurrence(s)`);
  }
}

/* ------------------------------------------------------------------ *
 * Test 2 — budget and lock now belong to the shared shell footer.
 * ------------------------------------------------------------------ */
{
  const footer = read('templates/apps/progression-framework/action-footer.hbs');
  const model = read('scripts/apps/progression-framework/shell/action-footer.js');
  const plugin = read('scripts/apps/progression-framework/steps/attribute-step.js');
  assert.doesNotMatch(template, /prog-attr-v2-dock|data-action="attribute-lock"|data-attr-auto-assign/,
    'work surface must not have a second action dock');
  assert.match(footer, /footer\.attributeControls\.remaining/, 'remaining points missing from footer');
  assert.match(footer, /data-action="attribute-lock"/, 'lock/unlock action missing from footer');
  assert.match(footer, /data-action="attribute-auto-assign"/, 'auto assign missing from footer');
  assert.match(footer, /data-action="ask-mentor"/, 'Ask Mentor missing from footer');
  assert.doesNotMatch(read('templates/apps/progression-framework/mentor-rail.hbs'), /data-action="ask-mentor"/,
    'mentor header must not contain a duplicate Ask Mentor control');
  assert.match(model, /currentPlugin\?\.getAttributeFooterConfig\?\.\(shell\)/, 'footer does not consume live step model');
  assert.match(plugin, /getAttributeFooterConfig\(shell = null\)/, 'Attribute step does not provide footer state');
}

/* ------------------------------------------------------------------ *
 * Test 3 — no 174px card-height regression. The old chrome-heavy card
 * (min-height: 174px) is the single biggest contributor to the Attribute
 * step needing a scroll on a normal desktop viewport. Guard against it
 * coming back, and enforce a real desktop density ceiling.
 * ------------------------------------------------------------------ */
{
  assert.doesNotMatch(css, /174px/, 'a 174px attribute-cell height reappeared in the stylesheet');

  const cellRuleMatch = css.match(/\.prog-attr-v2-cell\s*\{([^}]*)\}/);
  assert.ok(cellRuleMatch, '.prog-attr-v2-cell rule not found in stylesheet');
  const minHeightMatch = cellRuleMatch[1].match(/min-height:\s*(\d+)px/);
  assert.ok(minHeightMatch, '.prog-attr-v2-cell has no min-height declaration to guard');
  const minHeight = Number(minHeightMatch[1]);
  assert.ok(minHeight <= 125, `.prog-attr-v2-cell min-height is ${minHeight}px, expected <= 125px for desktop density`);
}

/* ------------------------------------------------------------------ *
 * Test 4 — no early one-column collapse. There must be an intermediate
 * two-column mode for .prog-attr-v2-cells before it collapses to a
 * single column, and the collapse must not fire as early as the old
 * bare `max-width: 980px` viewport breakpoint used to (that breakpoint
 * fires well before the actual work-surface column is anywhere near
 * that narrow, since the summary/detail rails eat into it first).
 * ------------------------------------------------------------------ */
{
  // The responsive model should be container-scoped (the work-surface
  // column, not the raw browser viewport) per the design requirement.
  assert.match(css, /container-type:\s*inline-size/, 'Attribute v2 surface does not establish a size container for scoped breakpoints');

  // There must be a two-column intermediate @container step, at a WIDER
  // threshold than the one-column collapse -- i.e. a genuine middle step,
  // not a direct 3-to-1 jump.
  const containerBlocks = [...css.matchAll(/@container\s+\S+\s*\(max-width:\s*(\d+)px\)\s*\{([\s\S]*?)\n\}/g)];
  assert.ok(containerBlocks.length >= 2, 'expected at least two @container breakpoints for the ability board');

  const twoColBlock = containerBlocks.find(b => /\.prog-attr-v2-cells\s*\{\s*grid-template-columns:\s*repeat\(2,/.test(b[2]));
  assert.ok(twoColBlock, 'no @container query drives an intermediate 2-column .prog-attr-v2-cells layout');
  const oneColBlock = containerBlocks.find(b => /\.prog-attr-v2-cells\s*\{\s*grid-template-columns:\s*1fr/.test(b[2]));
  assert.ok(oneColBlock, 'no @container query collapses .prog-attr-v2-cells to a single column');
  const twoColThreshold = Number(twoColBlock[1]);
  const oneColThreshold = Number(oneColBlock[1]);
  assert.ok(oneColThreshold < twoColThreshold,
    `one-column threshold (${oneColThreshold}px) must be narrower than the two-column threshold (${twoColThreshold}px) -- otherwise there is no intermediate step`);

  // Outside the legacy no-container-query @supports fallback, nothing may
  // collapse .prog-attr-v2-cells straight from 3 columns to 1 at the old
  // too-aggressive 980px viewport breakpoint. Extract the @supports block
  // by brace-counting (it nests @media blocks, so a simple regex can't
  // find its matching close) and exclude that span before checking.
  function extractBraceBlock(source, startIndex) {
    const openIndex = source.indexOf('{', startIndex);
    if (openIndex === -1) return null;
    let depth = 0;
    for (let i = openIndex; i < source.length; i++) {
      if (source[i] === '{') depth++;
      else if (source[i] === '}') {
        depth--;
        if (depth === 0) return { start: startIndex, end: i + 1 };
      }
    }
    return null;
  }
  const supportsIndex = css.indexOf('@supports not (container-type: inline-size)');
  assert.ok(supportsIndex !== -1, 'no-container-query @supports fallback block not found');
  const supportsBlock = extractBraceBlock(css, supportsIndex);
  assert.ok(supportsBlock, '@supports fallback block braces did not balance');
  const cssOutsideFallback = css.slice(0, supportsBlock.start) + css.slice(supportsBlock.end);
  assert.doesNotMatch(cssOutsideFallback, /@media \(max-width: 980px\)\s*\{\s*\.prog-attr-v2-cells\s*\{\s*grid-template-columns:\s*1fr/,
    'a bare (non-fallback) @media(max-width:980px) rule still collapses .prog-attr-v2-cells straight from 3 to 1 column');
}

/* ------------------------------------------------------------------ *
 * Test 5 — footer is the shell's own region, not an internal scroll dock.
 * ------------------------------------------------------------------ */
{
  const shellHbs = read('templates/apps/progression-framework/progression-shell.hbs');
  const footerCss = read('styles/progression-framework/shell/footer.css');
  assert.match(shellHbs, /data-region="action-footer"/, 'global shell action footer missing');
  assert.match(footerCss, /\.swse-footer\.swse-footer--attributes/, 'Attribute footer CSS missing');
  assert.doesNotMatch(template, /prog-attr-v2-dock/, 'internal sticky dock returned');
  assert.match(footerCss, /\.prog-attr-footer__budget/, 'budget readout CSS missing');
  assert.match(footerCss, /\.prog-attr-footer__btn--lock/, 'Lock action CSS missing');
}

/* ------------------------------------------------------------------ *
 * Test 6 — no mechanic changes. Static guard on the point-buy cost
 * table and the pool/level-up allocation entry points this pass was
 * required to leave untouched.
 * ------------------------------------------------------------------ */
{
  const costTableMatch = stepJs.match(/const POINT_BUY_COST = Object\.freeze\(\{([^}]*)\}\);/);
  assert.ok(costTableMatch, 'POINT_BUY_COST table not found -- attribute-step.js structure changed unexpectedly');
  const expectedCosts = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 6, 15: 8, 16: 10, 17: 13, 18: 16 };
  const actualCosts = {};
  for (const [, score, cost] of costTableMatch[1].matchAll(/(\d+):\s*(\d+)/g)) {
    actualCosts[Number(score)] = Number(cost);
  }
  assert.deepEqual(actualCosts, expectedCosts, 'POINT_BUY_COST table values changed -- this pass must not alter attribute mechanics');

  assert.match(stepJs, /getPointBuyPool\(shell\)\s*\{/, 'getPointBuyPool(shell) entry point missing or renamed');
  assert.match(stepJs, /_getLevelUpAbilityIncreaseCount\(shell\)\s*\{/, '_getLevelUpAbilityIncreaseCount(shell) entry point missing or renamed');
}


/* ------------------------------------------------------------------ *
 * Test 7 — the playable board is the first content, without repeated
 * "03 / Ability Scores" hero chrome or unrelated HP/Force Point cards.
 * Shell utility bar already identifies the step. Keep lock and budget.
 * ------------------------------------------------------------------ */
{
  assert.doesNotMatch(template, /<header class="prog-attr-v2-header"/,
    'redundant header returned above attribute method selector');
  assert.doesNotMatch(template, /prog-attr-v2-stepnum|prog-attr-v2-titleblock/,
    'oversized number/description chrome returned');
  assert.doesNotMatch(template, /\bHP\b|FORCE POINTS|Force Points/i,
    'unrelated resource counters must not appear in Attribute work surface');
  const methods = template.indexOf('class="prog-attr-v2-methods"');
  const board = template.indexOf('class="prog-attr-v2-board"');
  assert.ok(methods > 0 && board > methods,
    'method selection must precede the playable attribute board');
  const physical = template.indexOf('{{#each physicalAbilities}}');
  const mental = template.indexOf('{{#each mentalAbilities}}');
  assert.ok(physical > board && mental > physical, 'six ability cards retain their rendering order');
  assert.match(css, /\.progression-shell \.prog-attribute-surface--v2 > \.prog-attr-v2-header\s*\{\s*display:\s*none\s*!important/,
    'stale cached header needs a scoped compatibility guard');
}

/* ------------------------------------------------------------------ *
 * Test 8 — avoid the premature three-to-two-to-one card collapse
 * observed when the summary and detail rails narrow the workspace.
 * ------------------------------------------------------------------ */
{
  assert.match(css, /@container prog-attr-v2 \(max-width: 660px\)\s*\{\s*\.prog-attr-v2-cells\s*\{\s*grid-template-columns:\s*repeat\(2,/);
  assert.match(css, /@container prog-attr-v2 \(max-width: 390px\)[\s\S]*?\.prog-attr-v2-cells\s*\{\s*grid-template-columns:\s*1fr/);
}

/* ------------------------------------------------------------------ *
 * Test 9 — footer actions have one event dispatch, retain canonical handlers.
 * ------------------------------------------------------------------ */
{
  const shell = read('scripts/apps/progression-framework/shell/progression-shell.js');
  const plugin = read('scripts/apps/progression-framework/steps/attribute-step.js');
  const footer = read('templates/apps/progression-framework/action-footer.hbs');
  assert.match(shell, /this\._wirePluginActions\(html, plugin\)/);
  assert.doesNotMatch(shell, /'attribute-lock'\(e, t\)/, 'Lock would fire in two dispatchers');
  assert.doesNotMatch(shell, /'attribute-auto-assign'\(e, t\)/, 'Auto Assign would fire in two dispatchers');
  assert.match(plugin, /action === 'attribute-auto-assign' \|\| action === 'attribute-reroll'/);
  assert.match(shell, /'ask-mentor'\(e, t\)\s+\{ return this\._onAskMentor/);
  assert.match(footer, /footer\.attributeControls\.canAutoAssign/);
  assert.match(footer, /footer\.attributeControls\.lockButtonLabel/);
  assert.match(plugin, /this\._getPointBuySpent\(this\._attributes \?\? \{\}\)/);
  assert.match(template, /data-attr-reroll/, 'Reroll must remain with method selector');
}

/* ------------------------------------------------------------------ *
 * Test 10 — responsive shell modes must not clip required footer actions.
 * ------------------------------------------------------------------ */
{
  const footerCss = read('styles/progression-framework/shell/footer.css');
  assert.match(footerCss, /data-step-id="attribute"\]\.is-shell-compact[\s\S]*?--prog-footer-height:\s*60px\s*!important/,
    'compact Attribute Step must reserve space for its action buttons');
  assert.match(footerCss, /\.is-shell-compact \.swse-footer\.swse-footer--attributes[\s\S]*?grid-template-columns:[^;]+!important/,
    'compact shell must not replace the Attribute footer layout');
  assert.match(footerCss, /\.is-shell-compact \.swse-footer--attributes \.action-footer__status\s*\{\s*overflow:\s*visible\s*!important/,
    'compact shell must not clip footer actions');
}

console.log('progression-attribute-viewport-density: all assertions passed');
