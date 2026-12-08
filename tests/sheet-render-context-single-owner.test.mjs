import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
registerFoundryPathLoader();
// F-UIS-002 / F-VEH-011: the vehicle and character-like sheets share ONE copy of the action-economy and render-context helpers.
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
for (const f of ['scripts/sheets/v2/vehicle-actor-sheet.js', 'scripts/sheets/v2/character-like-sheet.js']) {
  const src = read(f);
  for (const n of ['toActionStateLabel', 'buildActionPips', 'buildSheetActionEconomyContext', 'duplicateDataForContext', 'documentToTemplateData', 'sanitizeSheetRenderContext']) {
    assert.doesNotMatch(src, new RegExp(`^function ${n}\\(`, 'm'), `${f} must not keep its own ${n}`);
  }
  assert.match(src, /import \{[^}]*buildSheetActionEconomyContext[^}]*sanitizeSheetRenderContext[^}]*\} from "\/systems\/foundryvtt-swse\/scripts\/sheets\/v2\/shared\/sheet-render-context\.js"/, `${f} imports the shared helpers`);
}
const m = await import('/systems/foundryvtt-swse/scripts/sheets/v2/shared/sheet-render-context.js');
assert.equal(typeof m.buildSheetActionEconomyContext, 'function'); assert.equal(typeof m.sanitizeSheetRenderContext, 'function');
assert.equal(m.toActionStateLabel('used'), 'Spent'); assert.equal(m.toActionStateLabel('degraded'), 'Degraded'); assert.equal(m.toActionStateLabel('x', 'Fallback'), 'Fallback');
assert.deepEqual(m.buildActionPips(3, 2), [{ on: true }, { on: true }, { on: false }]);
const ctx = m.buildSheetActionEconomyContext({ turnState: null, state: null, breakdown: [], enforcementMode: 'loose', active: false });
assert.ok(ctx && typeof ctx === 'object', 'the action-economy builder returns a view model');
console.log('sheet-render-context-single-owner OK');
