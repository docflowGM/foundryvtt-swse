import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// WP-10 / FC-066, FC-133: the sheet's _wireShellEvents is the ONE shell wiring authority. Every shell surface and drawer the
// ShellHost can show must be wired by it (once, torn down by the render signal), and the ShellHost mixin must not keep a
// second, shadowed copy that never runs. Offline; not FOUNDRY_TESTED.
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
const F = globalThis.foundry;
F.applications = F.applications ?? {};
F.applications.api = { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {}, DialogV2: class {} };
F.applications.sheets = { ActorSheetV2: class {}, ItemSheetV2: class {} };
globalThis.CONFIG = globalThis.CONFIG ?? {};
globalThis.Hooks = globalThis.Hooks ?? { callAll() {}, on() {}, once() {} };

const { SWSEV2ActorSheetBase } = await import('/systems/foundryvtt-swse/scripts/sheets/v2/actor-sheet-base.js');
const { ShellHostMixin } = await import('/systems/foundryvtt-swse/scripts/ui/shell/ShellHost.js');

// 1. The mixin keeps no shadowed duplicate wiring.
const mixinProto = ShellHostMixin(class {}).prototype;
for (const name of ['_wireShellEvents', '_wireOverlayEvents', '_wireHomeSurfaceEvents', '_wireUpgradeSurfaceEvents', '_wireCustomizationSurfaceEvents']) {
  assert.equal(Object.hasOwn(mixinProto, name), false, `ShellHost mixin must not define the shadowed ${name}`);
}

// 2. Behavioral: drive the real _wireShellEvents with a recording root.
function makeEl() { const listeners = []; return { listeners, dataset: {}, addEventListener(type, fn, opts) { listeners.push({ type, opts }); }, querySelector: () => null, querySelectorAll: () => [] }; }
function run(surface, { drawer = null, overlay = null } = {}) {
  const calls = []; const els = new Map();
  const el = (sel) => { if (!els.has(sel)) els.set(sel, makeEl()); return els.get(sel); };
  const present = new Set(['[data-shell-action="open-notifications"]', '[data-shell-region="overlay"]']);
  const root = {
    listeners: [], addEventListener() {},
    querySelector: (sel) => (present.has(sel) ? el(sel) : null),
    querySelectorAll: (sel) => (present.has(sel) ? [el(sel)] : [])
  };
  const spy = (name) => (...a) => { calls.push([name, ...a]); };
  const ctl = (name) => ({ attach: spy(`${name}.attach`), destroy: spy(`${name}.destroy`), setActor() {} });
  const sheet = Object.create(SWSEV2ActorSheetBase.prototype);
  Object.assign(sheet, {
    actor: { id: 'a' }, _shellSurface: surface, _shellDrawer: drawer, _shellOverlay: overlay,
    _wireTabletWindowDrag() {}, _wireTabletWindowResize() {}, _wireTabletScrollFallback() {},
    _wireHomeSurfaceEvents: spy('home'), _wireUpgradeSurfaceEvents: spy('upgrade'), _wireSettingsSurfaceEvents: spy('settings'),
    _wireMentorSurfaceEvents: spy('mentor'), _wireProgressionSurfaceEvents: spy('progression'), _wireWorkbenchSurfaceEvents: spy('workbench'),
    _wireUpgradeOverlayEvents: spy('upgrade-overlay'), _wireCustomizationSurfaceEvents: spy('customization'),
    _wireAssetBaySurfaceEvents: spy('asset-bay'), _wireHolonetNotificationDrawerEvents: async (...a) => { calls.push(['drawer', ...a]); },
    _storeSurfaceController: ctl('store'), _gamesSurfaceController: ctl('games'), _messengerSurfaceController: ctl('messenger'),
    _alliesSurfaceController: ctl('allies'), _atlasSurfaceController: ctl('atlas'), _transmissionDecryptionSurfaceController: ctl('transmission')
  });
  const signal = new AbortController().signal;
  sheet._wireShellEvents(root, signal);
  return { calls, els, signal, root };
}
const names = (r) => r.calls.map((c) => c[0]);
const count = (r, n) => names(r).filter((x) => x === n).length;

assert.equal(count(run('atlas'), 'atlas.attach'), 1, 'Atlas surface controller is attached');
assert.equal(count(run('home'), 'atlas.attach'), 0); assert.equal(count(run('home'), 'atlas.destroy'), 1, 'and torn down elsewhere');
assert.equal(count(run('transmission-decryption'), 'transmission.attach'), 1, 'codebreaker controller is attached');
const ab = run('asset-bay'); assert.equal(count(ab, 'asset-bay'), 1, 'Asset Bay wired once'); assert.equal(ab.calls.find((c) => c[0] === 'asset-bay')[2], ab.signal, 'with the render signal');
assert.equal(count(run('customization'), 'customization'), 1, 'Garage/Shipyard customization wired once');
assert.equal(count(run('home'), 'home'), 1, 'home wired exactly once (no second authority)');
const dr = run('home', { drawer: { drawerId: 'holonet-notifications' } }); assert.equal(count(dr, 'drawer'), 1, 'Holonet notification drawer wired');
assert.equal(count(run('home'), 'drawer'), 0);
const n = run('home'); const notif = n.els.get('[data-shell-action="open-notifications"]');
assert.equal(notif.listeners.filter((l) => l.type === 'click').length, 1, 'open-notifications has exactly one click handler');
assert.equal(notif.listeners[0].opts?.signal, n.signal, 'torn down by the render signal');
// 3. The home feed branch that only the shadowed copy had (HoloNet record rows, tab target, vehicle Shipyard) now lives in the sheet.
import { readFileSync } from 'node:fs';
const sheetSrc = readFileSync(new URL('../scripts/sheets/v2/actor-sheet-base.js', import.meta.url), 'utf8');
const homeFn = sheetSrc.slice(sheetSrc.indexOf('  _wireHomeSurfaceEvents(root, signal) {'), sheetSrc.indexOf('  _wireStoreSurfaceEvents(root, signal) {'));
assert.match(homeFn, /\[data-holonet-record-id\]'\)\.forEach/); assert.match(homeFn, /markRead\(recordId, recipientId\)/);
assert.match(homeFn, /\[data-route-id\]:not\(\[data-holonet-record-id\]\)/); assert.match(homeFn, /_openShipyardForAsset/); assert.match(homeFn, /tabTarget/);
assert.equal((homeFn.match(/\{ signal \}/g) || []).length >= 2, true, 'home handlers are torn down by the render signal');
console.log('shell-wp10-single-wiring-authority OK');
