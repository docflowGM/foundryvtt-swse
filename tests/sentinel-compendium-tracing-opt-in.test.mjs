/**
 * Compendium click tracing is opt-in (owner directive 2026-12-22). Real Sentinel, forensics module, settings registration and click repair, driven by
 * clicks dispatched through a small capture/bubble DOM. Each scenario runs in its own process because Sentinel boots once per client.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
const spec = process.env.SENTINEL_SCENARIO;

if (spec) {
  await import('./helpers/session-harness.mjs');
  const { FakeElement, parseHTML } = await import('./helpers/foundry-shim/fakes/mini-dom.fake.mjs');
  const { settings: initial, clicks, failRender = false, arm = 0, act = '' } = JSON.parse(spec);

  // --- DOM: compound and descendant selectors, and listeners with a phase ---
  const compound = (el, sel) => {
    const attr = [...sel.matchAll(/\[([\w-]+)(?:(\^)?="([^"]*)")?\]/g)];
    const rest = sel.replace(/\[[^\]]*\]/g, '');
    const tag = rest.match(/^[a-z][\w-]*/i)?.[0];
    if (rest.includes(':')) return false;
    return (!tag || el.tagName === tag.toUpperCase())
      && [...rest.matchAll(/#([\w-]+)/g)].every((m) => el.id === m[1])
      && [...rest.matchAll(/\.([\w-]+)/g)].every((m) => el.classList.contains(m[1]))
      && attr.every(([, name, prefix, value]) => el.hasAttribute(name) && (value === undefined || (prefix ? el.getAttribute(name).startsWith(value) : el.getAttribute(name) === value)));
  };
  const matches = (el, list) => list.split(',').some((one) => {
    const parts = one.trim().split(/\s+/);
    if (!compound(el, parts.pop())) return false;
    let node = el.parentElement;
    while (parts.length) {
      while (node && !compound(node, parts.at(-1))) node = node.parentElement;
      if (!node) return false;
      parts.pop(); node = node.parentElement;
    }
    return true;
  });
  const phase = (options) => (options === true || options?.capture === true ? 'capture' : 'bubble');
  Object.defineProperties(FakeElement.prototype, {
    id: { get() { return this.getAttribute('id') ?? ''; } },
    matches: { value(list) { return matches(this, list); } },
    contains: { value(other) { for (let n = other; n; n = n.parentElement) if (n === this) return true; return false; } },
    querySelectorAll: { value(list) { const out = []; const walk = (n) => { for (const c of n.children) { if (matches(c, list)) out.push(c); walk(c); } }; walk(this); return out; } },
    closest: { value(list) { for (let n = this; n; n = n.parentElement) if (matches(n, list)) return n; return null; } },
    addEventListener: { value(type, fn, options) { if (type === 'click') (this.clicks ??= []).push([phase(options), fn]); } },
  });
  Object.assign(globalThis, { Element: FakeElement, HTMLElement: FakeElement });
  const body = new FakeElement('body');
  body.innerHTML = '<aside id="sidebar"><section id="compendium" class="compendium-sidebar"><ol class="directory-list">'
    + '<li class="directory-item compendium" data-pack="foundryvtt-swse.feats"><a class="name" id="pack">Feats</a></li></ol></section></aside>'
    + '<div class="application compendium"><li id="entry">Dodge</li></div>'
    + '<div class="swse-sheet"><li class="directory-item" data-uuid="Actor.a.Item.b"><button id="sheet">Level Up</button></li></div>';
  const documentListeners = [];
  let observers = 0;
  globalThis.MutationObserver = class { constructor() { observers += 1; } observe() {} };
  globalThis.document = {
    addEventListener: (type, fn, options) => { if (type === 'click') documentListeners.push([phase(options), fn]); },
    querySelector: (s) => body.querySelectorAll(s)[0] ?? null, querySelectorAll: (s) => body.querySelectorAll(s),
    getElementById: (id) => body.querySelectorAll(`#${id}`)[0] ?? null, contains: (el) => body.contains(el), createElement: (t) => new FakeElement(t),
  };
  // As in a browser, microtasks run between the listeners of a user's click.
  const click = async (id) => {
    const target = document.getElementById(id);
    const path = []; for (let n = target; n; n = n.parentElement) path.push(n);
    const event = { target, eventPhase: 1, defaultPrevented: false, composedPath: () => path, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this.stopped = true; }, stopImmediatePropagation() { this.stopped = this.halted = true; } };
    const nodes = [{ clicks: documentListeners }, ...path.toReversed()];
    for (const [when, list] of [['capture', nodes], ['bubble', nodes.toReversed()]]) {
      for (const node of list) {
        if (event.stopped) return;
        event.currentTarget = node instanceof FakeElement ? node : null;
        for (const [p, fn] of [...(node.clicks ?? [])]) { if (p !== when || event.halted) continue; fn(event); await null; await null; }
      }
    }
  };
  const settle = () => new Promise((r) => setTimeout(r, 15));

  // --- Foundry: only registered settings can be read ---
  const registered = new Map(); const values = new Map(Object.entries(initial));
  const key = (ns, k) => `${ns}.${k}`;
  globalThis.game = {
    system: { id: 'foundryvtt-swse' }, user: { isGM: true },
    settings: {
      settings: registered, registerMenu() {},
      register: (ns, k, config) => registered.set(key(ns, k), config),
      get: (ns, k) => { const c = registered.get(key(ns, k)); if (!c) throw new Error(`unregistered ${k}`); return values.has(k) ? values.get(k) : c.default; },
      set: async (ns, k, v) => values.set(k, v),
    },
  };
  let opened = 0;
  const pack = { collection: 'foundryvtt-swse.feats', metadata: { id: 'foundryvtt-swse.feats', label: 'Feats' }, render: async () => { if (failRender) throw new Error('index failed'); opened += 1; } };
  game.packs = new Map([[pack.collection, pack]]);
  globalThis.ui = { compendium: { element: document.getElementById('compendium') }, notifications: { warn() {}, error() {}, info() {} } };
  globalThis.Hooks = { on() {}, once() {} };

  const lines = [];
  for (const level of ['log', 'info', 'warn', 'error', 'debug']) console[level] = (...a) => lines.push(`${level}: ${a.map(String).join(' ')}`);

  const base = '/systems/foundryvtt-swse/scripts/';
  const { registerSystemSettings } = await import(`${base}core/settings.js`);
  await registerSystemSettings();
  const setting = registered.get('foundryvtt-swse.sentinelCompendiumInteraction');
  const { SentinelEngine } = await import(`${base}governance/sentinel/sentinel-core.js`);
  let otherLayer = 0;
  SentinelEngine.registerLayer('otherLayer', { init: () => { otherLayer += 1; } });
  const forensics = await import(`${base}governance/sentinel/sentinel-compendium-forensics.js`);
  const { registerCompendiumDirectoryClickRepair } = await import(`${base}core/compendium-directory-click-repair.js`);
  forensics.registerCompendiumInteractionDiagnostic();
  forensics.registerCompendiumInteractionDiagnostic();
  const diagnosticListeners = documentListeners.length;
  registerCompendiumDirectoryClickRepair();
  await settle();
  const api = forensics.CompendiumInteractionDiagnostic;
  const armed = arm ? api.traceNextClicks(arm) : null;
  for (const id of clicks) { await click(id); await settle(); }
  if (act === 'report') api.report();
  SentinelEngine.report('otherLayer', SentinelEngine.SEVERITY.WARN, 'other layer warning', {});
  const reports = SentinelEngine.getReports('compendiumInteraction');
  process.stdout.write(`\nRESULT ${JSON.stringify({
    setting: { scope: setting.scope, config: setting.config, default: setting.default, requiresReload: setting.requiresReload },
    diagnosticListeners, observers, otherLayer, opened, armed, status: api.status().installed, enabledInSettings: api.status().enabledInSettings,
    traces: reports.filter((r) => r.subcode === 'CLICK_TRACE').map((r) => ({ id: r.meta.traceId, target: r.meta.stages['document-capture']?.target?.selector, stages: r.meta.observedOrder, fallback: r.meta.fallback?.events?.map((e) => e.type) ?? null })),
    failures: reports.filter((r) => r.severity === 'ERROR').map((r) => r.message), reportCount: reports.length,
    compLines: lines.filter((l) => /COMP-\d|Compendium click trace \w/.test(l)).length, text: lines.join('\n').slice(-6000),
  })}\n`);
  process.exit(0);
}

const run = (scenario) => {
  const r = spawnSync(process.execPath, [SELF], { env: { ...process.env, NODE_TEST_CONTEXT: '', SENTINEL_SCENARIO: JSON.stringify({ settings: {}, clicks: [], ...scenario }) }, encoding: 'utf8' });
  const line = r.stdout.split('\n').find((l) => l.startsWith('RESULT '));
  assert.ok(line, r.stderr.slice(-1500) + r.stdout.slice(-500));
  return JSON.parse(line.slice(7));
};
const ON = { sentinelCompendiumInteraction: true };

test('default settings: clicks leave no trace, nothing is installed, and packs still open', () => {
  const r = run({ clicks: ['sheet', 'pack', 'sheet', 'entry'] });
  assert.deepEqual(r.setting, { scope: 'client', config: true, default: false, requiresReload: true });
  assert.equal(r.status, false);
  assert.equal(r.diagnosticListeners, 0); assert.equal(r.observers, 0);
  assert.equal(r.reportCount, 0); assert.equal(r.compLines, 0);
  assert.equal(r.opened, 1, 'the click repair opens the pack');
  assert.equal(r.otherLayer, 1, 'other Sentinel layers still start');
  assert.match(r.text, /other layer warning/);
});

test('debug mode, developer mode and verbose Sentinel do not turn tracing on', () => {
  for (const settings of [{ debugMode: true }, { devMode: true, debugMode: true }, { sentinelMode: 'STRICT' }]) {
    const r = run({ settings, clicks: ['sheet', 'pack'] });
    assert.deepEqual([r.diagnosticListeners, r.observers, r.reportCount, r.compLines, r.opened], [0, 0, 0, 0, 1], JSON.stringify(settings));
  }
});

test('a pack that fails to open is reported as an error with tracing off', () => {
  const r = run({ clicks: ['pack'], failRender: true });
  assert.equal(r.failures.length, 1); assert.match(r.failures[0], /render-failed/);
  assert.match(r.text, /pack\.render\(true\) threw/);
  assert.equal(r.reportCount, 1);
});

test('tracing on: one trace per compendium click, none for the character sheet', () => {
  const r = run({ settings: ON, clicks: ['sheet', 'entry', 'sheet', 'pack', 'sheet'] });
  assert.equal(r.status, true);
  assert.equal(r.diagnosticListeners, 2, 'registering twice does not add listeners');
  assert.equal(r.traces.length, 2, JSON.stringify(r.traces));
  assert.match(r.traces[0].target, /entry/);
  assert.deepEqual(r.traces[0].stages, ['document-capture', 'document-bubble']);
  assert.match(r.traces[1].target, /pack/);
  assert.ok(r.traces[1].fallback.includes('pack-resolved'), JSON.stringify(r.traces[1]));
  assert.equal(new Set(r.traces.map((t) => t.id)).size, 2);
  assert.equal(r.opened, 1);
});

test('a full trace follows the next clicks anywhere, then stops; it needs tracing on', () => {
  const on = run({ settings: ON, arm: 2, clicks: ['sheet', 'sheet', 'sheet'] });
  assert.equal(on.armed, true); assert.equal(on.traces.length, 2);
  const off = run({ arm: 1, clicks: ['sheet'] });
  assert.equal(off.armed, false); assert.equal(off.reportCount, 0);
  assert.match(off.text, /Compendium Click Tracing/);
});

test('the GM report works, and says how to turn tracing on when it is off', () => {
  assert.match(run({ settings: ON, clicks: ['pack'], act: 'report' }).text, /Last interaction trace COMP-0001/);
  assert.match(run({ act: 'report' }).text, /Compendium click tracing is off/);
});
