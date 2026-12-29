// FC-083 SH-4: a nonstandard Shield Rating gets NO inferred class. Activation is refused until a GM records a class (custom determination);
// an already-active unresolved shield is never treated as proficient.
import assert from 'node:assert/strict';
import { check, finish, makeActor, shieldItem, InventoryEngine, stubOwnedItemWrites, spyActionEconomy } from './helpers/fc083-shield-harness.mjs';
const { resolveArmorUsageEffects } = await import('/systems/foundryvtt-swse/scripts/engine/effects/armor-usage-resolver.js');
const { resolveArmorData } = await import('/systems/foundryvtt-swse/scripts/items/armor-data-resolver.js');

console.log('SH-4 class resolution');
const asUser = (isGM) => { globalThis.game = { ...(globalThis.game ?? {}), combat: null, user: { id: isGM ? 'gm1' : 'p1', name: isGM ? 'GM' : 'Player', isGM }, settings: { get: () => undefined } }; };
const odd = (sr, extra = {}) => makeActor({ items: [shieldItem({ shieldRating: sr, currentSR: 0, activated: false, charges: { current: 5, max: 5 }, armorProficiencyRequired: '', ...extra })] });

await check('S1', 'published ratings keep their class; 6-9 and 11-14 are nonstandard', async () => {
  for (const [sr, cls] of [[5, 'light'], [10, 'light'], [15, 'medium'], [20, 'medium'], [25, 'heavy'], [30, 'heavy']]) {
    const d = resolveArmorData(shieldItem({ shieldRating: sr, armorProficiencyRequired: '' }));
    assert.equal(d.proficiencyRequired, cls, `SR ${sr}`); assert.equal(d.classSource, 'published-band');
  }
  for (const sr of [6, 7, 8, 9, 11, 12, 13, 14]) assert.equal(resolveArmorData(shieldItem({ shieldRating: sr, armorProficiencyRequired: '' })).classSource, 'unestablished', `SR ${sr}`);
});
await check('S2', 'a player activating an unresolved shield is refused BEFORE any swift action or charge is spent', async () => {
  asUser(false); const actor = odd(12); const w = stubOwnedItemWrites(); const e = spyActionEconomy();
  try {
    const r = await InventoryEngine.toggleActivated(actor, 'shield1');
    assert.equal(r.ok, false); assert.equal(r.reason, 'shield-class-unresolved');
    assert.equal(e.spent.length, 0, 'no action spent'); assert.equal(w.writes.length, 0, 'no write');
    assert.equal(actor.items.get('shield1').system.charges.current, 5);
  } finally { w.restore(); e.restore(); }
});
await check('S3', 'a GM activating is asked to choose the class; the choice is recorded as a custom determination, then activation proceeds', async () => {
  asUser(true); const actor = odd(12); const w = stubOwnedItemWrites(); const e = spyActionEconomy();
  try {
    const r = await InventoryEngine.toggleActivated(actor, 'shield1', { deps: { chooseShieldClass: async () => 'medium' } });
    assert.equal(r.ok, true);
    const item = actor.items.get('shield1'); assert.equal(item.system.activated, true);
    assert.equal(resolveArmorData(item).classSource, 'gm-custom'); assert.equal(resolveArmorData(item).proficiencyRequired, 'medium');
    const det = item.flags?.['foundryvtt-swse']?.shieldClassDetermination;
    assert.equal(det.class, 'medium'); assert.equal(det.source, 'gm-custom'); assert.equal(det.gmUserId, 'gm1'); assert.ok(det.at);
    assert.deepEqual(e.spent.map(s => s.type), ['swift']);
  } finally { w.restore(); e.restore(); }
});
await check('S4', 'a GM who declines to choose: refused, nothing spent', async () => {
  asUser(true); const actor = odd(12); const w = stubOwnedItemWrites(); const e = spyActionEconomy();
  try {
    const r = await InventoryEngine.toggleActivated(actor, 'shield1', { deps: { chooseShieldClass: async () => null } });
    assert.equal(r.ok, false); assert.equal(r.reason, 'shield-class-unresolved'); assert.equal(e.spent.length, 0); assert.equal(w.writes.length, 0);
  } finally { w.restore(); e.restore(); }
});
await check('S5', 'only a GM can record a class; invalid classes and published-band shields are refused', async () => {
  asUser(false); const w = stubOwnedItemWrites();
  try {
    assert.equal((await InventoryEngine.setShieldClass(odd(12), 'shield1', 'light')).ok, false);
    asUser(true);
    assert.equal((await InventoryEngine.setShieldClass(odd(12), 'shield1', 'superheavy')).ok, false);
    assert.equal((await InventoryEngine.setShieldClass(odd(10), 'shield1', 'heavy')).ok, false, 'a printed class is not overridden');
    assert.equal((await InventoryEngine.setShieldClass(odd(12), 'shield1', 'heavy')).ok, true);
  } finally { w.restore(); }
});
await check('S6', 'an ALREADY ACTIVE unresolved shield is never proficient: -5 Reflex, no Dex to Reflex, and the unresolved class is flagged', async () => {
  const item = shieldItem({ shieldRating: 12, currentSR: 12, activated: true, armorProficiencyRequired: '' });
  const u = resolveArmorUsageEffects({ items: [item] });
  const c = u.activeEnergyShields[0];
  assert.equal(c.classAdjudicationRequired, true); assert.equal(c.proficient, false);
  assert.equal(u.reflexPenalty, -5); assert.equal(u.denyPositiveDexToReflex, true);
  assert.match(u.parts.find(p => p.semanticKey === 'shield.reflexNonproficiency').sourceName, /class unresolved/i);
});
process.exit(finish('SH4').some(r => !r.ok) ? 1 : 0);
