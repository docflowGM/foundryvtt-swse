// The attack card tells the table when the weapon declares no damage type (resolves as 'normal'; an energy shield will not stop it).
// Read-only: nothing is assigned. Also proves the notice agrees with the production resolver. OFFLINE VERIFIED, LIVE VALIDATION PENDING.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.HTMLElement = globalThis.HTMLElement ?? class {};
const { annotateUntypedWeaponAttackCard } = await import('../scripts/ui/chat/chat-surface-enhancer.js');
const { declaredWeaponDamageType, UNTYPED_WEAPON_NOTICE } = await import('../scripts/utils/weapon-damage-type-declared.js');
const { resolveDamagePacketType } = await import('../scripts/engine/combat/damage-packet-builder.js');

const weapons = { typed: { id: 'w1', system: { damageType: 'energy' } }, nested: { id: 'w2', system: { combat: { damageType: 'energy' } } }, none: { id: 'w3', system: { damage: '3d8' } }, blank: { id: 'w4', system: { damageType: '  ' } } };
globalThis.game = { actors: { get: () => ({ items: { get: id => Object.values(weapons).find(w => w.id === id) } }) } };
const created = [];
globalThis.document = { createElement: () => { const n = { className: '', textContent: '' }; created.push(n); return n; } };
const card = (weaponId) => { const inserted = []; const button = { dataset: { attacker: 'a', weapon: weaponId }, before: n => inserted.push(n) }; return { inserted, dataset: {}, querySelector: () => button }; };

let failed = 0; const t = (n, f) => { try { f(); console.log('PASS', n); } catch (e) { failed++; console.log('FAIL', n, '->', e.message); } };
t('a weapon with no declared type gets the notice before the Roll Damage button', () => { const c = card('w3'); assert.equal(annotateUntypedWeaponAttackCard(c), true); assert.equal(c.inserted[0].textContent, UNTYPED_WEAPON_NOTICE); });
t('a blank type counts as undeclared', () => { assert.equal(annotateUntypedWeaponAttackCard(card('w4')), true); });
t('typed weapons (either field) get no notice', () => { assert.equal(annotateUntypedWeaponAttackCard(card('w1')), false); assert.equal(annotateUntypedWeaponAttackCard(card('w2')), false); });
t('idempotent: a card is annotated once', () => { const c = card('w3'); annotateUntypedWeaponAttackCard(c); assert.equal(annotateUntypedWeaponAttackCard(c), false); assert.equal(c.inserted.length, 1); });
t('agrees with the production resolver: undeclared resolves normal, declared does not', () => {
  for (const w of Object.values(weapons)) assert.equal(declaredWeaponDamageType(w) === null, resolveDamagePacketType({ weapon: w, options: { damageType: w.system?.combat?.damageType } }) === 'normal', w.id);
});
t('no type is invented: the weapon is not modified', () => { assert.equal(weapons.none.system.damageType, undefined); });
process.exit(failed ? 1 : 0);
