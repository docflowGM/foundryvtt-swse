// Phase 5C batch 3b — grapple feats (Pin, Trip, Throw, Crush). Evidence of what the protected grapple authority executes today, measured on
// the real SWSEGrappling maneuvers (tests/helpers/grapple-maneuver-harness.mjs). The pack GRAPPLE_RIDER declarations have no reader: the
// maneuvers are gated by feat identity (swseActorHasFeatExact / _hasFeat) and executed by grappling-system.js. The two printed outcomes
// that do not execute (Trip ends the grapple; Throw leaves the target prone) are the failure-first spec
// tests/contract-gap-specs/ecg-020-grapple-feat-outcomes.spec.mjs, guarded by tests/feat-ecg020-spec-is-failure-first.test.mjs.
import assert from 'node:assert/strict';
import { runManeuver } from './helpers/grapple-maneuver-harness.mjs';

// Pin (Core p.87): opposed check won -> Pinned. Dex loss to Reflex is applied by DefenseCalculator from the pinned state; the state carries
// no duration, so "until the start of your next turn" is not expired by the engine (ECG-020 part C).
{
  const r = await runManeuver('attemptPin', { attackerFeats: ['Pin'] });
  assert.equal(r.result?.pinned, true, 'Pin: winning the opposed check pins the defender');
  assert.equal(r.defenderPinned, true, 'Pin: defender carries the pinned grapple state');
  const pin = r.defender.effects.find((e) => e?.flags?.['foundryvtt-swse']?.grappleState?.state === 'pinned');
  assert.deepEqual(pin?.duration ?? {}, {}, 'Pin: the pinned state has no duration (no automatic expiry)');
  const none = await runManeuver('attemptPin');
  assert.equal(none.result, null, 'Pin: refused without the Pin feat (identity gate)');
}
// Trip (Core p.88): prone executes.
{
  const r = await runManeuver('tripGrappledOpponent', { attackerFeats: ['Trip'] });
  assert.equal(r.result?.tripped, true, 'Trip: winning the opposed check trips the defender');
  assert.equal(r.defenderProne, true, 'Trip: defender is set Prone through CombatStatusResolver');
  assert.equal(r.damage.length, 0, 'Trip: no damage');
}
// Throw (Core p.88): damage and release execute.
{
  const r = await runManeuver('throwGrappledOpponent', { attackerFeats: ['Throw'] });
  assert.equal(r.result?.thrown, true, 'Throw: winning the opposed check throws the defender');
  assert.deepEqual(r.damage, [{ target: 'Defender', source: 'grapple-throw' }], 'Throw: one bludgeoning damage application to the defender');
  assert.equal(r.defenderGrappled, false, 'Throw: the grapple is released');
}
// Crush (Core p.83): damage to a pinned opponent executes, once per call.
{
  const r = await runManeuver('crushPinnedOpponent', { attackerFeats: ['Crush'], pinned: true });
  assert.equal(r.result?.crushed, true, 'Crush: a pinned defender is crushed');
  assert.deepEqual(r.damage, [{ target: 'Defender', source: 'grapple-crush' }], 'Crush: one damage application');
  const notPinned = await runManeuver('crushPinnedOpponent', { attackerFeats: ['Crush'] });
  assert.equal(notPinned.result, null, 'Crush: refused unless the target is pinned');
}
console.log('feat-b3b-grapple-riders: Pin/Trip/Throw/Crush executing parts measured OK');
