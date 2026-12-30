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

// AMEND-34: a structured refusal is reported with its message; a success (or an unrelated value) adds nothing; an authority that already notified is not repeated.
{
  const cases = [
    [{ ok: false, status: 'refused', reason: 'NOTHING_TO_REPAIR', message: 'Engines is not damaged.' }, ['Engines is not damaged.']],
    [{ ok: false, status: 'refused', reason: 'OVER_BUDGET', message: 'over', notified: true }, []],
    [{ ok: false, status: 'refused', reason: 'X' }, [/could not be completed \(X\)/]],
    [{ ok: true, status: 'resolved', phase: 'pilot' }, []],
    [undefined, []]
  ];
  for (const [result, expected] of cases) {
    const h = makeRoot(); const warns = [];
    const rules = Object.fromEntries(['turn', 'pilot', 'commander', 'engineer', 'shields', 'subsystems'].map(k => [k, { enabled: true }]));
    const run = { 'repair-subsystem': async () => result };
    bindVehicleRuleControls(h.root, {}, { rules, run, notify: { warn: m => warns.push(m) } });
    await h.click('repair-subsystem');
    assert.equal(warns.length, expected.length, JSON.stringify(result));
    expected.forEach((e, i) => assert.match(warns[i], e instanceof RegExp ? e : new RegExp(e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))));
  }
}
console.log('vehicle-rule-controls-fc030: ok');
