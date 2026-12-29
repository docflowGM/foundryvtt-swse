import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// FC-099 (Wave 20, Agent 14) - INVESTIGATION reproducer. Offline, executed.
// Drives the REAL ShellHostMixin.requestSurfaceRender, ShellSurfaceRegistry,
// ProgressionSurfaceAdapter (getOrCreate reuse path -> _navigateToRequestedStep ->
// real inline render override), ProgressionRenderScheduler and
// ProgressionShell.prototype.requestRender. Doubles: the ApplicationV2 base
// (render(false) = _prepareContext only), the progression app (steps list +
// scheduler wiring) and the DOM. NO production code is modified.
//
// What this proves / does not prove: see docs/audits/post-1294/wave20/FC-099-investigation.md
//   - PROVES the promise cycle is real JavaScript on main when the host render
//     was started via requestSurfaceRender and the adapter's step jump runs
//     inside that render.
//   - DOES NOT prove Foundry v13 behaviour (live test 27 still required).
// Cases that are EXPECTED to hang on main are asserted as "hangs" so the suite
// stays green and records current behaviour; flip them when a fix lands.

registerFoundryPathLoader();
installFoundryShimGlobals();

class FakeElement {
  constructor() { this.isConnected = true; this.dataset = {}; this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false }; }
  querySelector() { return null; } querySelectorAll() { return []; } closest() { return null; }
  getAttribute() { return null; } focus() {}
}
globalThis.HTMLElement = globalThis.HTMLElement ?? FakeElement;
globalThis.document = globalThis.document ?? { activeElement: null, getElementById: () => null, readyState: 'complete', addEventListener() {}, removeEventListener() {} };
globalThis.CSS = globalThis.CSS ?? { escape: (s) => String(s) };
// Frames fire on a real timer so scheduler + inline render pass can progress.
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
globalThis.cancelAnimationFrame = (h) => clearTimeout(h);
globalThis.foundry.applications = globalThis.foundry.applications ?? {
  api: { ApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {}, DocumentSheetV2: class {}, DialogV2: class {} },
  handlebars: { renderTemplate: async () => '<div></div>' },
  ux: { TextEditor: { implementation: { enrichHTML: async (v) => v } } },
};
globalThis.game = globalThis.game ?? {};
globalThis.ui = globalThis.ui ?? { notifications: { warn() {}, error() {}, info() {} } };
globalThis.window = globalThis.window ?? { addEventListener() {}, removeEventListener() {}, setTimeout, __SWSE_CONTRACT_INITIALIZED__: false };
if (!globalThis.window.setTimeout) globalThis.window.setTimeout = setTimeout;
globalThis.localStorage = globalThis.localStorage ?? { getItem: () => null, setItem() {}, removeItem() {} };

const { ShellHostMixin } = await import('/systems/foundryvtt-swse/scripts/ui/shell/ShellHost.js');
const { ProgressionSurfaceAdapter } = await import('/systems/foundryvtt-swse/scripts/ui/shell/ProgressionSurfaceAdapter.js');
const { ProgressionShell } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/progression-shell.js');
const { ProgressionRenderScheduler } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/progression-render-scheduler.js');

class FakeSheetBase {
  constructor(actor) { this.actor = actor; this.element = null; this.rendered = true; }
  async _prepareContext() { return {}; }
  // Stand-in for ApplicationV2.render(false): the whole render is the context build.
  async render() { this._isRendering = true; try { await this._prepareContext({}); } finally { this._isRendering = false; } return this; }
}
const Host = ShellHostMixin(FakeSheetBase);

const TARGET = 'talent';
function seedAdapter(host, actor) {
  const adapter = Object.create(ProgressionSurfaceAdapter.prototype);
  adapter._shellHost = host; adapter._actorId = actor.id; adapter.mode = 'levelup'; adapter._ready = true;
  const app = {
    steps: [{ stepId: 'intro' }, { stepId: TARGET }], currentStepIndex: 0,
    progressionSession: { currentStepId: 'intro' },
    _prepareContext: async () => ({ currentDescriptor: { stepId: TARGET }, workSurfaceHtml: '' }),
    _captureProgressionScrollSnapshots: () => [], _restoreProgressionScrollSnapshots() {},
    async _activateStep(i) { this.currentStepIndex = i; },
    requestRender: ProgressionShell.prototype.requestRender,
    mentorRecommendations: null,
    isStrictMode: () => false,
  };
  app._executeScheduledRender = async function () { await this.render({}); return { kind: 'structural' }; };
  app.renderScheduler = new ProgressionRenderScheduler({
    executeRender: (job) => app._executeScheduledRender(job),
    captureScrollSnapshots: () => [], computeStateSignature: () => null, isDebugEnabled: () => false,
  });
  adapter._app = app;
  adapter._installInlineRenderOverride(app);
  ProgressionSurfaceAdapter._registry.set(`${actor.id}-levelup`, adapter);
  return adapter;
}

const settles = (p, ms = 800) => Promise.race([
  p.then(() => 'settled', () => 'rejected'),
  new Promise((r) => setTimeout(() => r('HUNG'), ms)),
]);

async function launch({ withTargetStep, viaPlainRender = false }) {
  ProgressionSurfaceAdapter._registry.clear();
  const actor = { id: 'a1', type: 'character', name: 'T', system: {}, flags: {}, items: [] };
  const host = new Host(actor);
  seedAdapter(host, actor);
  // Mirrors character-like-sheet.js: setSurface(...) then requestSurfaceRender(...)
  host._shellSurface = 'progression';
  host._shellSurfaceOptions = withTargetStep
    ? { source: 'sheet-free-add', singleStep: true, targetStep: TARGET, targetStepId: TARGET, mode: 'freeAdd' }
    : { source: 'sheet-free-add', singleStep: true, mode: 'freeAdd' };
  const render = viaPlainRender ? host.render(false) : host.requestSurfaceRender({ reason: 'fc099-repro', surfaceId: 'progression' });
  const outcome = await settles(render);
  return { outcome, host, stuck: host._shellRenderPromise !== null, isRendering: host._isRendering };
}

// Control: no target step -> _navigateToRequestedStep returns at its guard.
{
  const r = await launch({ withTargetStep: false });
  assert.equal(r.outcome, 'settled', 'control (no target step) must complete');
  console.log('PASS control: launch without a target step completes');
}

// Fixed: target step named -> adapter activates the step but skips the awaited
// structural render when running inside the host render.
{
  const r = await launch({ withTargetStep: true });
  assert.equal(r.outcome, 'settled', 'FC-099: targeted launch must settle');
  assert.equal(r.stuck, false, 'host must not keep a wedged _shellRenderPromise');
  const later = r.host.requestSurfaceRender({ reason: 'tab-click' });
  assert.equal(await settles(later, 400), 'settled', 'later sheet repaints settle');
  console.log('PASS targeted launch and later repaints settle (offline only)');
}
{
  const r = await launch({ withTargetStep: true, viaPlainRender: true });
  assert.equal(r.outcome, 'settled', 'plain host.render() targeted launch must settle');
  console.log('PASS plain-render arm settles');
}
process.exit(0);
