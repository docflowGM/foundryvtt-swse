// ECG-020 — failure-first specification for the protected grapple authority (scripts/combat/systems/grappling-system.js; the feat
// workstream may not change it). Printed outcomes that do not execute today:
//   Trip (Core p.88): the tripped opponent "falls Prone in its space and is no longer considered Grappled".
//   Throw (Core p.88): the thrown opponent "falls Prone" and "is no longer considered Grappled" (release already executes).
// Expected contract: Trip releases the grapple; Throw sets Prone. Landing square stays a table determination (hybrid policy).
import assert from 'node:assert/strict';
import { runManeuver } from '../helpers/grapple-maneuver-harness.mjs';
const trip = await runManeuver('tripGrappledOpponent', { attackerFeats: ['Trip'] });
assert.equal(trip.defenderProne, true, 'Trip => defender Prone (regression row; passes today)');
assert.equal(trip.defenderGrappled, false, 'Trip => defender no longer Grappled');
const thr = await runManeuver('throwGrappledOpponent', { attackerFeats: ['Throw'] });
assert.equal(thr.defenderGrappled, false, 'Throw => defender no longer Grappled (regression row; passes today)');
assert.equal(thr.defenderProne, true, 'Throw => defender Prone');
console.log('ECG-020 spec OK');
