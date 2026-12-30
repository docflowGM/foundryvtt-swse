// FC-083 SH-4: a nonstandard Shield Rating gets NO inferred class. Activation is refused until a GM records a class (custom determination);
// an already-active unresolved shield is never treated as proficient.
import assert from 'node:assert/strict';
import { check, finish, makeActor, shieldItem, feat, derive, mitigate, InventoryEngine, stubOwnedItemWrites, spyActionEconomy } from './helpers/fc083-shield-harness.mjs';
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
    assert.equal(resolveArmorData(item).classSource, 'gm-override'); assert.equal(resolveArmorData(item).proficiencyRequired, 'medium');
    assert.equal(item.system.armorProficiencyRequired, '', 'the item\'s own data is never rewritten; the GM choice lives in a separate record');
    const det = item.flags?.['foundryvtt-swse']?.shieldClassDetermination;
    assert.equal(det.class, 'medium'); assert.equal(det.source, 'gm-override'); assert.equal(det.gmUserId, 'gm1'); assert.ok(det.at);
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
    assert.equal((await InventoryEngine.setShieldClass(odd(10, { armorProficiencyRequired: 'light' }), 'shield1', 'heavy')).ok, false, 'a printed class that agrees with its band is not overridden');
    assert.equal((await InventoryEngine.setShieldClass(odd(12), 'shield1', 'heavy')).ok, true);
  } finally { w.restore(); }
});
await check('S6', 'an ALREADY ACTIVE unresolved shield is UNRESOLVED, not nonproficient: no -5 Reflex and no Dex loss is fabricated, and the class is flagged for GM reconciliation (owner 2026-12-30)', async () => {
  const item = shieldItem({ shieldRating: 12, currentSR: 12, activated: true, armorProficiencyRequired: '' });
  const u = resolveArmorUsageEffects({ items: [item] });
  const c = u.activeEnergyShields[0];
  assert.equal(c.classAdjudicationRequired, true); assert.equal(c.proficient, null);
  assert.equal(u.reflexPenalty, 0); assert.equal(u.denyPositiveDexToReflex, false);
  assert.ok(!u.parts.some(p => p.semanticKey === 'shield.reflexNonproficiency'));
  assert.deepEqual(u.unresolvedShieldClass.map(x => x.name), ['Energy Shield']);
});

console.log('SH-4 (owner 2026-12-30): a stated class that contradicts the published SR band');
await check('S7', 'SR 25 stated Light is a CONFLICT: no class is assumed, the stated Light is not honored', async () => {
  const d = resolveArmorData(shieldItem({ shieldRating: 25, armorProficiencyRequired: 'light' }));
  assert.equal(d.classSource, 'conflict'); assert.equal(d.proficiencyRequired, '');
  assert.equal(resolveArmorData(shieldItem({ shieldRating: 25, armorProficiencyRequired: 'heavy' })).classSource, 'published-band', 'a stated class that agrees with the band is fine');
  assert.equal(resolveArmorData(shieldItem({ shieldRating: 15, armorProficiencyRequired: 'light' })).classSource, 'conflict');
  assert.equal(resolveArmorData(shieldItem({ shieldRating: 12, armorProficiencyRequired: 'heavy' })).classSource, 'unestablished', 'a nonstandard rating needs a GM determination even if a class is stated');
});
await check('S8', 'a player cannot activate a conflicting shield: refused before any swift action, charge or write; the item is not rewritten', async () => {
  asUser(false); const actor = odd(25, { armorProficiencyRequired: 'light' }); const w = stubOwnedItemWrites(); const e = spyActionEconomy();
  try {
    const r = await InventoryEngine.toggleActivated(actor, 'shield1');
    assert.equal(r.ok, false); assert.equal(r.reason, 'shield-class-unresolved');
    assert.equal(e.spent.length, 0); assert.equal(w.writes.length, 0);
    assert.equal(actor.items.get('shield1').system.armorProficiencyRequired, 'light'); assert.equal(actor.items.get('shield1').system.shieldRating, 25);
  } finally { w.restore(); e.restore(); }
});
await check('S9', 'an already-active SR 25 "Light" shield: a Heavy-proficient wearer AND a Light-only wearer both get NO fabricated penalty before reconciliation', async () => {
  for (const feats of [[feat('heavy')], [feat('light')], []]) {
    const item = shieldItem({ shieldRating: 25, currentSR: 25, activated: true, armorProficiencyRequired: 'light' });
    const u = resolveArmorUsageEffects({ items: [item, ...feats] });
    const c = u.activeEnergyShields[0];
    assert.equal(c.classAdjudicationRequired, true); assert.equal(c.classConflict, true);
    assert.equal(u.reflexPenalty, 0, 'no invented -5'); assert.equal(u.denyPositiveDexToReflex, false);
    assert.equal(u.unresolvedShieldClass.length, 1);
  }
});
await check('S9b', 'an already-active unresolved shield is KEPT (not deactivated, SR not erased) and its damage mitigation stops for GM adjudication: no silent HP settlement, no full damage as if unshielded', async () => {
  const item = shieldItem({ shieldRating: 25, currentSR: 25, activated: true, armorProficiencyRequired: 'light' });
  const actor = makeActor({ items: [item, feat('heavy')] }); await derive(actor);
  const sh = actor.system.derived.shield;
  assert.equal(sh.adjudication.required, true); assert.equal(sh.adjudication.reason, 'shield-class-unresolved');
  assert.equal(actor.items.get('shield1').system.activated, true); assert.equal(actor.items.get('shield1').system.currentSR, 25);
  const r = mitigate(actor, 20, 'energy');
  assert.equal(r.adjudicationRequired, true); assert.equal(r.hpDamage, 0); assert.equal(r.shield.adjudication.reason, 'shield-class-unresolved');
});
await check('S9c', 'after GM reconciliation the published benefits and penalties apply from the REQUIRED class and the wearer\'s actual feats: SR works, Heavy wearer is clean, Light-only wearer takes -5 and loses Dex', async () => {
  const mk = (feats) => { const item = shieldItem({ shieldRating: 25, currentSR: 25, activated: true, armorProficiencyRequired: 'light' }); item.flags = { 'foundryvtt-swse': { shieldClassDetermination: { class: 'heavy', source: 'gm-override', shieldRating: 25 } } }; return { item, items: [item, ...feats] }; };
  const heavy = resolveArmorUsageEffects({ items: mk([feat('heavy')]).items });
  assert.equal(heavy.reflexPenalty, 0); assert.equal(heavy.unresolvedShieldClass.length, 0); assert.equal(heavy.activeEnergyShields[0].proficient, true);
  const light = resolveArmorUsageEffects({ items: mk([feat('light')]).items });
  assert.equal(light.reflexPenalty, -5); assert.equal(light.denyPositiveDexToReflex, true);
  const { item, items } = mk([feat('light')]); const actor = makeActor({ items }); await derive(actor);
  assert.ok(!actor.system.derived.shield.adjudication, 'projection is a normal single shield again'); assert.equal(actor.system.derived.shield.current, 25);
  const r = mitigate(actor, 20, 'energy'); assert.notEqual(r.adjudicationRequired, true);
});

await check('S10', 'a GM resolves the conflict explicitly: recorded separately (class, stated, published, GM, time), item data untouched; activation then proceeds', async () => {
  asUser(true); const actor = odd(25, { armorProficiencyRequired: 'light' }); const w = stubOwnedItemWrites(); const e = spyActionEconomy();
  try {
    const r = await InventoryEngine.toggleActivated(actor, 'shield1', { deps: { chooseShieldClass: async () => 'heavy' } });
    assert.equal(r.ok, true);
    const item = actor.items.get('shield1');
    assert.equal(item.system.armorProficiencyRequired, 'light', 'published/stated data is never rewritten');
    const det = item.flags['foundryvtt-swse'].shieldClassDetermination;
    assert.equal(det.class, 'heavy'); assert.equal(det.statedClass, 'light'); assert.equal(det.publishedClass, 'heavy'); assert.equal(det.source, 'gm-override'); assert.equal(det.shieldRating, 25);
    const d = resolveArmorData(item); assert.equal(d.classSource, 'gm-override'); assert.equal(d.proficiencyRequired, 'heavy');
  } finally { w.restore(); e.restore(); }
});
await check('S11', 'a GM override is bound to the Shield Rating it was made for; if the rating changes the conflict returns', async () => {
  const withDet = (sr) => { const it = shieldItem({ shieldRating: sr, armorProficiencyRequired: 'light' }); it.flags = { 'foundryvtt-swse': { shieldClassDetermination: { class: 'heavy', source: 'gm-override', shieldRating: 25 } } }; return it; };
  assert.equal(resolveArmorData(withDet(30)).classSource, 'conflict');
  assert.equal(resolveArmorData(withDet(25)).classSource, 'gm-override');
});
await check('S12', 'the shipped energy shields (SR 5-30) all agree with their published band: none is a conflict', async () => {
  const { readFileSync } = await import('node:fs');
  const rows = readFileSync(new URL('../packs/armor.db', import.meta.url), 'utf8').split('\n').filter(l => l.includes('"shieldRating"')).map(l => JSON.parse(l)).filter(d => d.system?.armorType === 'shield');
  assert.ok(rows.length >= 6);
  for (const d of rows) assert.equal(resolveArmorData(d).classSource, 'published-band', d.name);
});
process.exit(finish('SH4').some(r => !r.ok) ? 1 : 0);
