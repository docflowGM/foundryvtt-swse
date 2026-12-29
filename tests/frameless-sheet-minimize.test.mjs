import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// FC-092 / D14.1 - frameless actor sheets must really minimize and restore.
// Executes the production SWSEV2ActorSheetBase methods against a minimal
// ApplicationV2-like host. Models the Foundry V13 contract that
// ApplicationV2#minimize()/maximize() return early when `hasFrame` is false
// (source-recalled, NOT live-verified). Not a Foundry live test.

registerFoundryPathLoader();
installFoundryShimGlobals();

class FakeClassList {
  constructor() { this.s = new Set(); }
  add(c) { this.s.add(c); } remove(c) { this.s.delete(c); }
  toggle(c, f) { (f ?? !this.s.has(c)) ? this.s.add(c) : this.s.delete(c); return this.s.has(c); }
  contains(c) { return this.s.has(c); }
}
class FakeEl {
  constructor() { this.classList = new FakeClassList(); this.dataset = {}; this.style = { p: {}, setProperty(k, v) { this.p[k] = v; }, removeProperty(k) { delete this.p[k]; } }; this.attrs = {}; this.children = []; }
  setAttribute(k, v) { this.attrs[k] = v; }
  querySelectorAll() { return this.children; }
  querySelector() { return null; }
  closest() { return this; }
}
globalThis.HTMLElement = FakeEl;
globalThis.document = { activeElement: null, getElementById: () => null, readyState: 'complete', addEventListener() {}, removeEventListener() {}, createElement: () => new FakeEl(), head: { appendChild() {} }, body: { appendChild() {} }, querySelector: () => null, querySelectorAll: () => [] };
globalThis.foundry.applications = {
  sheets: { ActorSheetV2: class { static DEFAULT_OPTIONS = {}; } },
  api: { ApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {}, DocumentSheetV2: class {}, DialogV2: class {} },
  handlebars: { renderTemplate: async () => '' },
  ux: { TextEditor: { implementation: { enrichHTML: async (v) => v } } },
};
globalThis.window = globalThis.window ?? { addEventListener() {}, removeEventListener() {}, setTimeout, innerWidth: 1920, innerHeight: 1080 };
globalThis.localStorage = globalThis.localStorage ?? { getItem: () => null, setItem() {}, removeItem() {} };

globalThis.CONFIG = globalThis.CONFIG ?? { SWSE: {}, debug: {} };
const { SWSEV2ActorSheetBase } = await import('/systems/foundryvtt-swse/scripts/sheets/v2/actor-sheet-base.js');
const P = SWSEV2ActorSheetBase.prototype;

function makeHost({ hasFrame = false } = {}) {
  const host = Object.create(P);
  host.element = new FakeEl();
  host.hasFrame = hasFrame;
  host.position = { left: 100, top: 50, width: 900, height: 700 };
  host.nativeCalls = [];
  host.renders = 0;
  host.minimize = async function () { this.nativeCalls.push('minimize'); if (!this.hasFrame) return; };
  host.maximize = async function () { this.nativeCalls.push('maximize'); };
  host.setPosition = function (p) { this.position = { ...this.position, ...p }; return this.position; };
  host.render = async function () { this.renders++; };
  return host;
}

// Frameless: minimize actually changes visible state, without render.
{
  const h = makeHost();
  await h._minimizeTabletWindow();
  assert.equal(h.element.classList.contains('is-swse-sheet-minimized'), true, 'frameless sheet gets minimized class');
  assert.equal(h.element.dataset.swseSheetMinimized, 'true');
  assert.ok(h.position.height < 200, 'window collapses to the bezel strip');
  assert.equal(h.renders, 0, 'no re-render (form data preserved)');
  assert.equal(h._swseTabletMinimized, true);

  // Restore on second invocation (button, dblclick or bezel dblclick all route here).
  await h._minimizeTabletWindow();
  assert.equal(h.element.classList.contains('is-swse-sheet-minimized'), false);
  assert.equal(h.position.height, 700);
  assert.equal(h.position.width, 900);
  assert.equal(h.position.left, 100);
  assert.equal(h.renders, 0);
  assert.equal(h._swseTabletMinimized, false);
}

// Re-render while minimized keeps the state (class re-applied to new DOM).
{
  const h = makeHost();
  await h._minimizeTabletWindow();
  h.element = new FakeEl(); // fresh DOM after a render
  h._syncTabletMinimizedState();
  assert.equal(h.element.classList.contains('is-swse-sheet-minimized'), true);
}

// Framed host uses the native ApplicationV2 path, not the custom one.
{
  const h = makeHost({ hasFrame: true });
  await h._minimizeTabletWindow();
  assert.deepEqual(h.nativeCalls, ['minimize']);
  assert.equal(h.element.classList.contains('is-swse-sheet-minimized'), false);
}

console.log('frameless-sheet-minimize: ok');
