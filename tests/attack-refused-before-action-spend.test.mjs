// A weapon that is not ready is refused before the sheet spends the attack's Standard action; ready and virtual sources still pay as before.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installOfflineEnvironment } from '../tools/playtest-bot/offline/offline-env.mjs';

registerFoundryPathLoader();
await installOfflineEnvironment({ quiet: true });
for (const [group, names] of Object.entries({ sheets: ['ActorSheetV2', 'ItemSheetV2'], api: ['DocumentSheetV2'] })) for (const n of names) foundry.applications[group][n] ??= class { static DEFAULT_OPTIONS = {}; };
const el = () => new Proxy(function () {}, { get: (_t, k) => (k === 'style' ? {} : k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : k === Symbol.iterator ? [][Symbol.iterator].bind([]) : el()), set: () => true, apply: () => undefined });
globalThis.CONFIG ??= {};
globalThis.document = { getElementById: () => null, createElement: el, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {}, head: el(), body: el() };
const S = '/systems/foundryvtt-swse/scripts/';
const F = await import('./helpers/ready-weapon-fixture.mjs');
await F.installReadinessEnvironment();
const { SWSEV2CharacterLikeSheet } = await import(`${S}sheets/v2/character-like-sheet.js`);
const { SWSERoll } = await import(`${S}combat/rolls/enhanced-rolls.js`);
const rolled = []; const said = [];
SWSERoll.rollAttack = async (_a, w) => { rolled.push(w.id); return { ok: true }; };
ui.notifications.warn = (m) => said.push(String(m));

const attack = async (weapon, owned = true) => {
  const spent = [];
  const actor = F.actorOf(owned ? [weapon] : []);
  const sheet = Object.create(SWSEV2CharacterLikeSheet.prototype);
  Object.defineProperty(sheet, 'actor', { value: actor });
  sheet._applyActionEconomy = async (kind) => { spent.push(kind); return true; };
  await sheet._runCanonicalAttack(actor.items.get(weapon.id) ?? weapon, {});
  return spent;
};
assert.deepEqual(await attack(F.weaponItem('stowed')), [], 'a stowed weapon costs nothing');
assert.match(said.join(), /stowed/);
assert.deepEqual(rolled, []);
assert.deepEqual(await attack(F.readiedWeapon('ready')), ['standard']);
assert.deepEqual(await attack({ id: 'swse-virtual-unarmed', name: 'Unarmed Strike', system: {}, flags: {} }, false), ['standard'], 'virtual sources go to the attack gate');
assert.deepEqual(rolled, ['ready', 'swse-virtual-unarmed']);
process.stdout.write('PASS attack refused before action spend\n');
