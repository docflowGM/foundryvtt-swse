// GM-only browse Store window: hosts the existing Holopad Store surface, actor-less, no checkout (owner decision 6/9).
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
globalThis.window = globalThis.window || {};
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
registerFoundryPathLoader();
class FakeApp { constructor() { this.element = { querySelectorAll: () => [], querySelector: () => null, addEventListener() {}, classList: { add() {}, remove() {} } }; this.renders = 0; } async render() { this.renders++; return this; } }
globalThis.foundry ??= {}; globalThis.foundry.utils ??= {};
globalThis.foundry.applications ??= {};
globalThis.foundry.applications.api = { ApplicationV2: FakeApp, HandlebarsApplicationMixin: B => B, DialogV2: class {} };
const warnings = [];
globalThis.ui = { notifications: { warn: m => warnings.push(m), info() {}, error() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll() {}, on() {}, once() {} };
globalThis.game = { ...(globalThis.game ?? {}), user: { isGM: false, id: 'p' }, actors: { contents: [] } };

const { GMStoreBrowseApp, openGMStoreBrowse } = await import('/systems/foundryvtt-swse/scripts/ui/shell/gm/GMStoreBrowseApp.js');

// Players are refused: no window, no catalog.
assert.equal(await openGMStoreBrowse(), null);
assert.match(warnings.join(), /Only a GM/);
const app = new GMStoreBrowseApp();
assert.deepEqual(await app._prepareContext({}), { denied: true }, 'a non-GM context carries no catalog');

// Host contract used by the controller: actor-less, always browse-only, never lets browseOnly be switched off.
assert.equal(app.actor, null);
app.patchSurfaceOptions({ currentCategory: 'weapons', browseOnly: false }, { render: false });
assert.equal(app.shellSurfaceOptions.browseOnly, true);
assert.equal(app.shellSurfaceOptions.currentCategory, 'weapons');
await app.requestSurfaceRender();
assert.ok(app.renders >= 1);

// GM: context requests the browse-only view model (no purchaser, no checkout state).
game.user.isGM = true;
const { StoreSurfaceService } = await import('/systems/foundryvtt-swse/scripts/ui/shell/StoreSurfaceService.js');
let seen = null;
const real = StoreSurfaceService.buildViewModel;
StoreSurfaceService.buildViewModel = async (actor, options) => { seen = { actor, options }; return { id: 'store', storeContext: { credits: 0 } }; };
try {
  const ctx = await app._prepareContext({});
  assert.equal(ctx.denied, false);
  assert.equal(seen.actor, null);
  assert.equal(seen.options.browseOnly, true);
} finally { StoreSurfaceService.buildViewModel = real; }

// The controller guards cart and checkout while hosted here (no actor).
const { StoreSurfaceController } = await import('/systems/foundryvtt-swse/scripts/ui/shell/StoreSurfaceController.js');
assert.equal(new StoreSurfaceController(app, null).isBrowseOnly(), true);
console.log('gm-store-browse-window OK');
