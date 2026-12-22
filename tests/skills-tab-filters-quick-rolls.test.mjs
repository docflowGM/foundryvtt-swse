/**
 * Skills tab filters, sorting and quick-roll chips (owner directive 2026-12-22).
 * The browser part renders the real view model and templates with every production stylesheet in Chromium and checks what is visible, because the
 * defect was a stylesheet `!important` that beat `row.style.display`. It is skipped where Playwright or Handlebars is not installed; the
 * stylesheet and view-model parts always run.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import './helpers/session-harness.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const T = 'templates/actors/character/v2-concept/';
for (const l of ['log', 'info', 'debug', 'warn']) console[l] = () => {};
globalThis.foundry.applications.handlebars ??= { renderTemplate: async () => '' };
const { buildConceptSheetViewModel } = await import('/systems/foundryvtt-swse/scripts/sheets/v2/character-sheet/concept-context.js');

// Yarek's six highest skills as reported; three trained.
const TOTALS = { deception: 10, persuasion: 10, stealth: 8, endurance: 5, gatherInformation: 5, ride: 5 };
const TRAINED = new Set(['deception', 'persuasion', 'stealth']);
const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'].map((key) => ({ key, label: key.toUpperCase(), mod: 0 }));
function layout({ custom = [] } = {}) {
  const skills = {}; const derived = {};
  for (const [key, def] of Object.entries(SKILLS)) {
    skills[key] = { trained: TRAINED.has(key), focused: key === 'stealth', favorite: key === 'ride' || key === 'climb', miscMod: 0, selectedAbility: def };
    derived[key] = { key, total: TOTALS[key] ?? 0, selectedAbility: def, trained: TRAINED.has(key) };
  }
  derived.deception.extraUsesGrouped = { Uses: [
    { key: 'feint', label: 'Feint', category: 'Combat' }, { key: 'forge', label: 'Forge Documents', category: 'General', isBlocked: true, blockedReason: 'Locked' }] };
  const system = { skills, customSkills: custom, derived: { skills: derived }, level: 1 };
  return buildConceptSheetViewModel({ actor: { type: 'character', system, items: [], flags: {}, getFlag: () => null }, system, derived: { skills: derived, identity: { abilities: ABILITIES } }, abilities: ABILITIES });
}
const SKILLS = Object.fromEntries('acrobatics:dex climb:str deception:cha endurance:con gatherInformation:cha initiative:dex jump:str mechanics:int perception:wis persuasion:cha pilot:dex ride:dex stealth:dex survival:wis swim:str treatInjury:wis useComputer:int'.split(' ').map((s) => s.split(':')));
const custom = [{ id: 'c1', label: 'Zither', ability: 'cha', trained: true }, { id: 'c2', label: 'Brewing', ability: 'int' }];

test('the six chips carry the canonical skill key of the skill they show', () => {
  const { highlights } = layout().skills;
  assert.deepEqual(highlights.map((h) => [h.key, h.total]), Object.entries(TOTALS));
});

test('no stylesheet forces a filtered row to stay visible', () => {
  const styles = JSON.parse(read('system.json')).styles.map((s) => s.src ?? s);
  const filtered = /\.(swse-concept-skill-row|skill-row-container|skill-extra-uses(--expanded)?|extra-use-row|swse-concept-custom-skill-row|swse-concept-custom-skills|combat-action-row)$/;
  const bad = [];
  for (const file of styles) {
    for (const [, selectors, block] of read(file).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/display\s*:\s*(?!none)[^;]*!important/.test(block)) continue;
      for (const s of selectors.split(',')) if (filtered.test(s.trim())) bad.push(`${file}: ${s.trim()}`);
    }
  }
  assert.deepEqual(bad, []);
});

const require = createRequire(import.meta.url);
let tools = null;
try { tools = { chromium: require('playwright').chromium, Handlebars: require('handlebars') }; } catch { /* optional */ }

test('in a browser with the production stylesheets', { skip: tools ? false : 'Playwright or Handlebars is not installed' }, async (t) => {
  const { Handlebars, chromium } = tools;
  Handlebars.registerHelper({
    eq: (a, b) => a === b, ne: (a, b) => a !== b, checked: (v) => (v ? 'checked' : ''), and: (...a) => a.slice(0, -1).every(Boolean), or: (...a) => a.slice(0, -1).some(Boolean),
    numberFormat: (v, o) => (o.hash.sign && Number(v) >= 0 ? `+${Number(v)}` : `${Number(v)}`),
  });
  for (const name of ['custom-skills-panel', 'misc-column-cell']) Handlebars.registerPartial(`systems/foundryvtt-swse/${T}partials/panels/${name}.hbs`, read(`${T}partials/panels/${name}.hbs`));
  const render = (file, options) => Handlebars.compile(read(T + file))({ conceptLayout: layout(options), editable: true, actor: {} }, { allowProtoPropertiesByDefault: true });

  // The production handlers, taken from the sheet class.
  const sheet = read('scripts/sheets/v2/character-like-sheet.js');
  const uiStart = sheet.indexOf('  _activateSkillsUI(html, { signal } = {}) {');
  const uiMethod = sheet.slice(uiStart, sheet.indexOf('\n  }\n', uiStart) + 4);
  const rollStart = sheet.indexOf('html.addEventListener("click"', sheet.indexOf('// DELEGATED: Unified Skill Roll Entry Point'));
  const rollEnd = '}, { signal, capture: false });';
  const rollHandler = sheet.slice(rollStart, sheet.indexOf(rollEnd, rollStart) + rollEnd.length);

  const links = JSON.parse(read('system.json')).styles.map((s) => `<link rel="stylesheet" href="/${s.src ?? s}">`).join('');
  const pages = new Map();
  const page = (id, body) => pages.set(`/${id}.html`, `<!doctype html><meta charset="utf-8">${links}
<div class="swse sheet actor character v2 swse-character-sheet application" style="width:1100px"><form class="swse-character-sheet-form-root swse-sheet-ui" id="root">${body}</form></div>
<script type="module">
import { activateSkillsTools } from '/scripts/sheets/v2/character-sheet/skills-tools-ui.js';
const swseLogger = console; window.rolls = []; window.dialog = {}; window.shown = 0;
const showRollModifiersDialog = async (o) => { window.shown += 1; window.title = o.title; return window.dialog; };
class Sheet { ${uiMethod} constructor() { this.actor = { system: { skills: {} } }; }
  async _runCanonicalSkillCheck(key, options) { window.rolls.push([key, options.customModifier]); }
  bind(html, signal) { this._activateSkillsUI(html, { signal }); ${rollHandler} } }
window.sheet = new Sheet(); const root = document.getElementById('root'); const original = root.innerHTML;
let abort = new AbortController(); window.sheet.bind(root, abort.signal);
window.rerender = () => { abort.abort(); abort = new AbortController(); root.innerHTML = original; window.sheet.bind(root, abort.signal); };
window.ready = true;
</script>`);
  page('tab', render('partials/tabs/skills-tab.hbs', { custom }));
  page('nocustom', render('partials/tabs/skills-tab.hbs'));
  page('panel', render('partials/panels/skills-panel.hbs', { custom }));

  const types = { '.css': 'text/css', '.js': 'text/javascript', '.html': 'text/html' };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x').pathname; const file = path.join(ROOT, path.normalize(url));
    const body = pages.get(url) ?? (types[path.extname(url)] && fs.existsSync(file) ? fs.readFileSync(file) : null);
    res.writeHead(body === null ? 404 : 200, { 'content-type': types[path.extname(url)] ?? 'text/plain' }); res.end(body ?? '');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  t.after(async () => { await browser.close(); server.close(); });
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  await context.route((url) => url.hostname !== '127.0.0.1', (route) => route.abort());
  const open = async (id) => {
    const p = await context.newPage(); p.setDefaultTimeout(8000); p.errors = []; p.on('pageerror', (e) => p.errors.push(e.message));
    await p.goto(`http://127.0.0.1:${server.address().port}/${id}.html`, { waitUntil: 'load' });
    await p.waitForFunction('window.ready');
    p.seen = (sel, attr) => p.$$eval(sel, (els, a) => els.filter((e) => e.checkVisibility() && e.getBoundingClientRect().height > 0).map((e) => (a ? e.getAttribute(a) : e.textContent.trim())), attr);
    p.rows = () => p.seen('.skill-row-container', 'data-skill');
    p.custom = () => p.seen('.swse-concept-custom-skill-row', 'data-label');
    p.filter = (v) => p.selectOption('[data-action="filter-skills"]', v);
    p.controls = () => p.evaluate(() => [document.querySelector('[data-action="filter-skills"]').value, [...document.querySelectorAll('[data-action="set-skills-filter"].is-active')].map((b) => b.dataset.filter).join()]);
    return p;
  };

  await t.test('every filter shows exactly its rows, in both template variants', async () => {
    for (const id of ['tab', 'panel']) {
      const p = await open(id);
      const all = await p.rows();
      assert.ok(all.length >= 17); assert.deepEqual(await p.custom(), ['Brewing', 'Zither']);
      await p.filter('trained');
      assert.deepEqual(await p.rows(), ['deception', 'persuasion', 'stealth'], id); assert.deepEqual(await p.custom(), ['Zither']);
      await p.filter('favorited');
      assert.deepEqual(await p.rows(), ['climb', 'ride']); assert.deepEqual(await p.custom(), []);
      await p.filter('focused'); assert.deepEqual(await p.rows(), ['stealth']);
      await p.filter('custom');
      assert.deepEqual(await p.rows(), []); assert.deepEqual(await p.custom(), ['Brewing', 'Zither']);
      await p.filter('all'); assert.deepEqual(await p.rows(), all);
      assert.deepEqual(p.errors, []); await p.close();
    }
  });

  await t.test('the buttons and the dropdown are one control, survive a rerender, and Reset clears both', async () => {
    const p = await open('tab');
    await p.click('[data-action="set-skills-filter"][data-filter="trained"]');
    assert.deepEqual(await p.controls(), ['trained', 'trained']); assert.equal((await p.rows()).length, 3);
    await p.filter('focused'); assert.deepEqual(await p.controls(), ['focused', ''], 'no button claims a filter it does not have');
    await p.selectOption('[data-action="sort-skills"]', 'total-desc');
    await p.filter('trained'); await p.evaluate(() => window.rerender());
    assert.deepEqual(await p.controls(), ['trained', 'trained']);
    assert.deepEqual(await p.rows(), ['deception', 'persuasion', 'stealth']);
    assert.equal(await p.inputValue('[data-action="sort-skills"]'), 'total-desc');
    await p.click('[data-action="reset-skills-tools"]');
    assert.deepEqual(await p.controls(), ['all', 'all']); assert.equal(await p.inputValue('[data-action="sort-skills"]'), 'name');
    assert.ok((await p.rows()).length >= 17); await p.close();
  });

  await t.test('empty results say so', async () => {
    const p = await open('nocustom');
    await p.filter('custom');
    assert.deepEqual(await p.rows(), []);
    assert.match(await p.innerText('.swse-concept-custom-skills'), /No custom skills have been added\./i);
    await p.$$eval('.skill-row-container', (rows) => rows.forEach((r) => { r.dataset.focused = 'false'; }));
    await p.filter('focused');
    assert.equal((await p.seen('[data-skills-empty]')).join(), 'No skills with Skill Focus.');
    await p.filter('all'); assert.deepEqual(await p.seen('[data-skills-empty]'), []);
    await p.close();
  });

  await t.test('Extra Uses follow their skill, and their own filter works', async () => {
    const p = await open('tab'); const uses = () => p.seen('.extra-use-row', 'data-use-key');
    await p.click('[data-action="toggle-skill-expand"][data-skill="deception"]');
    assert.deepEqual((await uses()).sort(), ['feint', 'forge']);
    for (const sort of ['total-asc', 'total-desc', 'ability', 'name']) {
      await p.selectOption('[data-action="sort-skills"]', sort);
      assert.equal(await p.$eval('.skill-extra-uses[data-skill="deception"]', (e) => e.previousElementSibling.dataset.skill), 'deception', sort);
    }
    await p.click('.filter-btn[data-filter="available"]'); assert.deepEqual(await uses(), ['feint']);
    await p.click('.filter-btn[data-filter="combat"]'); assert.deepEqual(await uses(), ['feint']);
    await p.filter('focused'); assert.deepEqual(await uses(), []);
    await p.filter('trained'); assert.deepEqual(await uses(), ['feint']); await p.close();
  });

  await t.test('sorting orders the visible rows', async () => {
    const p = await open('tab');
    await p.selectOption('[data-action="sort-skills"]', 'total-desc');
    assert.deepEqual((await p.rows()).slice(0, 6), Object.keys(TOTALS));
    await p.selectOption('[data-action="sort-skills"]', 'total-asc');
    assert.equal((await p.rows()).at(-1), 'persuasion'); await p.close();
  });

  await t.test('chips roll the right skill once by mouse and keyboard; cancelling rolls nothing', async () => {
    const p = await open('tab'); const chips = '.swse-concept-chip-row--skills button';
    assert.deepEqual((await p.seen(chips)).map((s) => s.replace(/\s+/g, ' ')), ['Deception +10', 'Persuasion +10', 'Stealth +8', 'Endurance +5', 'Gather Information +5', 'Ride +5']);
    for (const key of Object.keys(TOTALS)) await p.click(`${chips}[data-skill="${key}"]`);
    assert.deepEqual(await p.evaluate(() => window.rolls), Object.keys(TOTALS).map((k) => [k, 0]));
    assert.equal(await p.evaluate(() => window.shown), 6, 'the modifier dialog opens each time');
    await p.evaluate(() => { window.rolls = []; });
    await p.focus(`${chips}[data-skill="stealth"]`); await p.keyboard.press('Enter'); await p.keyboard.press('Space');
    assert.deepEqual(await p.evaluate(() => window.rolls), [['stealth', 0], ['stealth', 0]]);
    await p.evaluate(() => { window.rolls = []; window.rerender(); window.rerender(); });
    await p.click(`${chips}[data-skill="ride"]`);
    assert.equal(await p.evaluate(() => window.rolls.length), 1, 'rerenders do not stack listeners');
    await p.evaluate(() => { window.rolls = []; window.dialog = null; });
    await p.click(`${chips}[data-skill="ride"]`); assert.deepEqual(await p.evaluate(() => window.rolls), []);
    await p.filter('custom'); assert.equal((await p.seen(chips)).length, 6, 'chips do not depend on the filter');
    if (process.env.SKILLS_SHOT) { await p.filter('trained'); await p.screenshot({ path: process.env.SKILLS_SHOT, fullPage: true }); }
    await p.close();
  });
});
