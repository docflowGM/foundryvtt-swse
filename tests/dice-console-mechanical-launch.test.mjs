import assert from 'node:assert/strict';
import { launchMechanicalRoll, MECHANICAL_KINDS, skillOptionsFor, ABILITY_OPTIONS } from '../scripts/apps/custom-roll/mechanical-launch.js';
// Dice Console category launchers delegate to the same canonical runners as the commands; they never calculate or roll themselves.
const owned = { id: 'a'.repeat(16), name: 'Luke', system: { skills: { stealth: { label: 'Stealth' }, acrobatics: {} } }, testUserPermission: () => true };
const foreign = { ...owned, id: 'b'.repeat(16), testUserPermission: () => false };
const user = { id: 'u', isGM: false }; const gm = { id: 'g', isGM: true };
const mk = (out = { cancelled: false }) => { const calls = []; const f = (n) => async (...a) => { calls.push([n, ...a.map((x) => x?.id ?? x)]); return out; }; return { calls, rollers: { initiative: f('initiative'), skill: f('skill'), ability: f('ability') } }; };

assert.deepEqual(MECHANICAL_KINDS, ['initiative', 'skill', 'ability']);
assert.deepEqual(ABILITY_OPTIONS.map((o) => o.key), ['str', 'dex', 'con', 'int', 'wis', 'cha']);
assert.deepEqual(skillOptionsFor(owned).map((o) => o.key), ['acrobatics', 'stealth']);
assert.equal(skillOptionsFor({ system: {} }).length, 0);

let m = mk(); let r = await launchMechanicalRoll({ kind: 'initiative', actor: owned, user, rollers: m.rollers });
assert.equal(r.status, 'ok'); assert.deepEqual(m.calls, [['initiative', owned.id, undefined]]);
m = mk(); r = await launchMechanicalRoll({ kind: 'skill', key: 'stealth', actor: owned, user, rollers: m.rollers });
assert.equal(r.status, 'ok'); assert.deepEqual(m.calls, [['skill', owned.id, 'stealth']]);
m = mk({ cancelled: true }); r = await launchMechanicalRoll({ kind: 'ability', key: 'str', actor: owned, user, rollers: m.rollers });
assert.equal(r.status, 'cancelled'); assert.equal(m.calls.length, 1);

// failures never roll
for (const [args, status] of [
  [{ kind: 'initiative', actor: null, user }, 'no-actor'],
  [{ kind: 'initiative', actor: foreign, user }, 'denied'],
  [{ kind: 'skill', actor: owned, user }, 'bad-key'],
  [{ kind: 'skill', key: 'nonsense', actor: owned, user }, 'bad-key'],
  [{ kind: 'ability', key: 'luck', actor: owned, user }, 'bad-key'],
  [{ kind: 'attack', actor: owned, user }, 'unsupported']
]) { m = mk(); r = await launchMechanicalRoll({ ...args, rollers: m.rollers }); assert.equal(r.status, status, JSON.stringify(args)); assert.equal(m.calls.length, 0); }
assert.equal((await launchMechanicalRoll({ kind: 'initiative', actor: foreign, user: gm, rollers: mk().rollers })).status, 'ok', 'a GM may roll for any actor');
assert.equal((await launchMechanicalRoll({ kind: 'initiative', actor: owned, user, rollers: {} })).status, 'unavailable', 'no runner bound');
console.log('dice-console-mechanical-launch OK');
