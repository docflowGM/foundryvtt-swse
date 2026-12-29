import assert from 'node:assert/strict';
import { bindVehicleRuleControls, VEHICLE_RULE_CONTROLS } from '../scripts/sheets/v2/vehicle-sheet/vehicle-rule-controls.js';

function makeRoot() {
  const listeners = {};
  const root = {
    querySelectorAll(sel) {
      const m = sel.match(/data-action="([^"]+)"/);
      const action = m?.[1];
      if (!listeners[action]) {
        const el = { dataset: { subsystem: 'engines', zone: 'fore', system: 'weapons', direction: 'up', maneuver: 'm', order: 'o' }, addEventListener(_t, fn) { el.fn = fn; } };
        listeners[action] = [el];
      }
      return listeners[action];
    }
  };
  return { root, click: async (a) => { const el = listeners[a][0]; await el.fn({ preventDefault() {}, currentTarget: el }); } };
}

for (const enabled of [false, true]) {
  const h = makeRoot();
  const calls = [], warns = [];
  const rules = Object.fromEntries(['turn', 'pilot', 'commander', 'engineer', 'shields', 'subsystems'].map(k => [k, { enabled }]));
  const run = Object.fromEntries(Object.keys(VEHICLE_RULE_CONTROLS).map(a => [a, async () => calls.push(a)]));
  bindVehicleRuleControls(h.root, {}, { rules, run, notify: { warn: m => warns.push(m) } });
  // actor is {} (truthy)
  for (const a of Object.keys(VEHICLE_RULE_CONTROLS)) await h.click(a);
  if (!enabled) {
    assert.equal(calls.length, 0, 'rule off: authority not called');
    assert.equal(warns.length, Object.keys(VEHICLE_RULE_CONTROLS).length, 'rule off: each click explains');
    assert.match(warns[0], /switched off/);
  } else {
    assert.deepEqual(calls, Object.keys(VEHICLE_RULE_CONTROLS));
    assert.equal(warns.length, 0);
  }
}
console.log('vehicle-rule-controls-fc030: ok');
