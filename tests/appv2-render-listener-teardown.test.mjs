import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// WP-07 / FC-075 / FC-138: listeners registered through onRoot/onContent must
// not accumulate across re-renders (the root element survives a render).
registerFoundryPathLoader();
installFoundryShimGlobals({
  game: { settings: { get: () => false } },
  foundry: {
    applications: {
      api: {
        ApplicationV2: class {
          async _onRender() {}
          async close() {}
        },
        HandlebarsApplicationMixin: (Base) => class extends Base {}
      }
    }
  }
});

const { default: SWSEApplicationV2 } = await import('/systems/foundryvtt-swse/scripts/apps/base/swse-application-v2.js');

function makeButtonRoot() {
  const root = new EventTarget();
  const button = { closest: (sel) => (sel === '.act' ? button : null) };
  root.contains = () => true;
  root.querySelector = () => null;
  root.click = () => { const ev = new Event('click'); Object.defineProperty(ev, 'target', { value: button }); root.dispatchEvent(ev); };
  return root;
}

// Drives the real SWSEApplicationV2._onRender (guards are light and DOM-free).
class Probe extends SWSEApplicationV2 {
  constructor() { super(); this.element = makeButtonRoot(); this.calls = 0; this.contentCalls = 0; }
  async render() {
    await this._onRender({}, {});
    this.wireEvents();
  }
  wireEvents() {
    this.onRoot('click', '.act', () => { this.calls += 1; });
    this.onRoot('click', null, () => { this.contentCalls += 1; });
  }
}

const app = new Probe();
for (let i = 0; i < 5; i += 1) await app.render();
app.element.click();
assert.equal(app.calls, 1, 'delegated handler runs once after 5 renders');
assert.equal(app.contentCalls, 1, 'root handler runs once after 5 renders');

await app.close();
app.element.click();
assert.equal(app.calls, 1, 'no handlers fire after close');

// Boolean (capture) options still work and are scoped by the signal.
const app2 = new Probe();
app2.onRoot('click', null, () => { app2.calls += 1; }, true);
app2.element.click();
assert.equal(app2.calls, 1);

console.log('appv2-render-listener-teardown: ok');
