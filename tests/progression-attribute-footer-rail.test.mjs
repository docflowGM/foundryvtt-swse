import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';

registerFoundryPathLoader();

// Offline V2 Attribute Step UI contract: one shell footer, live allocation
// values, and no separate auto-assign/lock mechanics.
globalThis.window ??= globalThis;
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};
globalThis.localStorage ??= { getItem() { return null; }, setItem() {}, removeItem() {} };
globalThis.sessionStorage ??= globalThis.localStorage;
globalThis.document ??= {
  addEventListener() {},
  createElement() { return { style: {}, classList: { add() {}, remove() {} }, addEventListener() {} }; },
  body: {}
};
globalThis.navigator ??= { userAgent: 'node' };
const foundry = (globalThis.foundry ??= {});
foundry.applications ??= {};
foundry.applications.api ??= {
  ApplicationV2: class {},
  HandlebarsApplicationMixin: Base => Base,
  DialogV2: class {}
};
// Import the production class through a self-contained ESM data URL. The real
// module uses Foundry's browser-only /systems/ import paths, which Node cannot
// resolve in the offline CI runner. Strip dependency imports only; do not
// rewrite or duplicate any AttributeStep implementation under test.
const attributeSource = fs.readFileSync(
  new URL('../scripts/apps/progression-framework/steps/attribute-step.js', import.meta.url),
  'utf8'
);
const offlineAttributeSource = attributeSource.replace(
  /^\s*import\s[\s\S]*?\sfrom\s['"][^'"]+['"];?\s*$/gm,
  ''
);
assert.match(offlineAttributeSource, /export class AttributeStep extends ProgressionStepPlugin/);
const { AttributeStep } = await import(
  'data:text/javascript;charset=utf-8,' + encodeURIComponent(
    'class ProgressionStepPlugin {}\n' + offlineAttributeSource
  )
);
const { ActionFooter } = await import('../scripts/apps/progression-framework/shell/action-footer.js');

const shell = {
  currentStepIndex: 1,
  steps: [{ stepId: 'species' }, { stepId: 'attribute' }, { stepId: 'class' }],
  isProcessing: false,
  mode: 'chargen',
  actor: { system: {} },
  progressionSession: { draftSelections: {} },
  requestRender() {}
};
function step() {
  const s = Object.create(AttributeStep.prototype);
  s._method = 'point-buy';
  s._committed = false;
  s._attributes = { str: 14, dex: 14, con: 12, int: 10, wis: 10, cha: 8 };
  s._scorePool = [];
  s._isLevelUpAbilityIncreaseMode = () => false;
  s._isSpeciesFixedMode = () => false;
  s.getPointBuyPool = () => 25;
  return s;
}
const s = step();
{
  const v = s.getAttributeFooterConfig(shell);
  assert.deepEqual([v.label, v.spent, v.remaining, v.total], ['Points left', 20, 5, 25]);
  assert.equal(v.canAutoAssign, true);
  assert.equal(v.showAutoAssign, true);
  assert.equal(v.lockButtonLabel, 'Lock Attributes');
  const f = ActionFooter.build({ shell, currentPlugin: s, currentDescriptor: { stepId: 'attribute', label: 'Attributes' }, isLastStep: false, mode: 'chargen' });
  assert.equal(f.attributeControls.remaining, 5, 'footer must not display generic 1/1 lock counter as point budget');
  assert.equal(f.next.enabled, false, 'Next remains gated until lock');
}
{
  s._committed = true;
  const v = s.getAttributeFooterConfig(shell);
  assert.equal(v.remaining, 5, 'locking never spends unallocated Point Buy points');
  assert.equal(v.canAutoAssign, false);
  assert.equal(v.showAutoAssign, true, 'button stays visible while locked, but disabled');
  assert.equal(v.lockButtonLabel, 'Unlock Attributes');
  const f = ActionFooter.build({ shell, currentPlugin: s, currentDescriptor: { stepId: 'attribute', label: 'Attributes' }, isLastStep: false, mode: 'chargen' });
  assert.equal(f.next.enabled, true, 'original Next gating stays authoritative');
}
{
  s._committed = false;
  s._method = 'organic';
  s._scorePool = [
    { assignedTo: 'str' }, { assignedTo: 'str' }, { assignedTo: null }, { assignedTo: null }
  ];
  const v = s.getAttributeFooterConfig(shell);
  assert.deepEqual([v.label, v.spent, v.remaining, v.total], ['Dice left', 2, 2, 4]);
  s._method = 'array';
  assert.equal(s.getAttributeFooterConfig(shell).label, 'Results left');
}
{
  s._isLevelUpAbilityIncreaseMode = () => true;
  s._getLevelUpAbilityIncreaseCount = () => 2;
  s._getLevelUpIncreaseSpent = () => 1;
  const v = s.getAttributeFooterConfig(shell);
  assert.deepEqual([v.label, v.spent, v.remaining], ['Increases left', 1, 1]);
  assert.equal(v.showAutoAssign, false);
  assert.equal(v.lockButtonLabel, 'Lock Increases');
  s._isLevelUpAbilityIncreaseMode = () => false;
}
{
  s._isSpeciesFixedMode = () => true;
  s._getSpeciesFixedAllocationStatus = () => ({ spent: 1, total: 2, remaining: 1 });
  const v = s.getAttributeFooterConfig(shell);
  assert.equal(v.remaining, 1);
  assert.equal(v.showAutoAssign, false, 'species-fixed allocation is never overridden by auto-assign');
  s._isSpeciesFixedMode = () => false;
}
{
  s._method = 'point-buy';
  s._scorePool = [];
  s._committed = false;
  let assigned = 0;
  let rerolled = 0;
  let lockCalled = 0;
  const rendered = [];
  s._autoAssignCurrent = () => { assigned++; };
  s._rerollCurrent = () => { rerolled++; };
  s._performLock = async () => { lockCalled++; };
  const shellProbe = { ...shell, requestRender: options => rendered.push(options) };
  const event = { preventDefault() {}, stopPropagation() {} };
  assert.equal(await s.handleAction('attribute-auto-assign', event, null, shellProbe), true);
  assert.equal(assigned, 1);
  assert.ok(rendered.some(r => r.regions?.includes('footer')), 'auto-assign must repaint the live footer');
  assert.equal(await s.handleAction('attribute-reroll', event, null, shellProbe), true);
  assert.equal(rerolled, 1);
  assert.equal(await s.handleAction('attribute-lock', event, null, shellProbe), true);
  assert.equal(lockCalled, 1, 'lock calls existing validation/commit authority');
  s._committed = true;
  assert.equal(await s.handleAction('attribute-auto-assign', event, null, shellProbe), true);
  assert.equal(assigned, 1, 'locked attributes are not silently reassigned');
  assert.equal(await s.handleAction('attribute-lock', event, null, shellProbe), true);
  assert.equal(s._committed, false, 'Unlock continues to use the canonical plugin handler');
}
console.log('PASS: Attribute Step footer rail uses one source of truth for allocation and actions');
