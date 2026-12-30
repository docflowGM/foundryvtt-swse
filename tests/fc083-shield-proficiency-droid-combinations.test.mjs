// FC-083 slice tests 03: proficiency penalties only while active, SR class by rating, droid generator unchanged, vehicle unchanged, unsupported combinations.
import assert from 'node:assert/strict';
import { check, finish, makeActor, shieldItem, feat, derive, mitigate, DefenseCalculator } from './helpers/fc083-shield-harness.mjs';
const { resolveArmorUsageEffects } = await import('/systems/foundryvtt-swse/scripts/engine/effects/armor-usage-resolver.js');

console.log('03 proficiency / droid / vehicle / combinations');
const reflexActor = (items, dex = 20) => ({ type: 'character', items, effects: [], system: { attributes: { dex: { base: dex, racial: 0, enhancement: 0, temp: 0 } }, abilities: {}, defenses: { reflex: { misc: { user: { extra: 10 } } } }, conditionTrack: { current: 0 } } });
const reflex = async (items, dex) => (await DefenseCalculator.calculate(reflexActor(items, dex), [], {}, {})).reflex;

// ---- proficiency penalty only while active (published, existing authority: armor-usage-resolver / DefenseCalculator) ----
await check('P1', 'INACTIVE shield, no proficiency: no Reflex penalty, Dex retained (Dex +5 -> 25)', async () => {
  assert.equal((await reflex([shieldItem({ activated: false, currentSR: 0 })])).total, 25);
});
await check('P2', 'ACTIVE shield, not proficient: -5 Reflex and no positive Dex bonus to Reflex (Dex +5 -> 15)', async () => {
  const r = await reflex([shieldItem()]); assert.equal(r.total, 15); assert.equal(r.shieldReflexPenalty, -5);
});
await check('P3', 'ACTIVE shield, proficient (light, SR 10): no -5, Max Dex +4 applies (-> 24)', async () => {
  assert.equal((await reflex([shieldItem(), feat('light')])).total, 24);
});
await check('P4', 'armor check penalty applies only while active', async () => {
  const on = resolveArmorUsageEffects({ items: [shieldItem(), feat('light')] }); const off = resolveArmorUsageEffects({ items: [shieldItem({ activated: false, currentSR: 0 })] });
  assert.equal(on.attackCheckPenalty, -2); assert.equal(off.attackCheckPenalty, 0);
});
await check('P5', 'the penalty does not disable the shield: nonproficient active shield still absorbs (SR 10 vs 8 energy -> 0)', async () => {
  const a = makeActor({ items: [shieldItem()] }); await derive(a);
  assert.equal(a.system.derived.shield?.current, 10, 'precondition: projection');
  assert.equal(mitigate(a, 8, 'energy').afterShield, 0);
});
// proficiency class tied to SR: light 5-10, medium 15-20, heavy 25+ (KOTOR CG). Main: proficiencyRequired falls back to 'light' when the item does not state one.
for (const [sr, need, other, label] of [[5, 'light', null, 'SR 5'], [10, 'light', null, 'SR 10'], [15, 'medium', 'light', 'SR 15'], [20, 'medium', 'light', 'SR 20'], [25, 'heavy', 'medium', 'SR 25'], [30, 'heavy', 'light', 'SR 30']]) {
  await check(`C-${sr}`, `${label}: requires ${need} Armor Proficiency; derived from the rating when the item states no class`, async () => {
    const item = () => shieldItem({ shieldRating: sr, currentSR: sr, armorProficiencyRequired: undefined });
    const ok = await reflex([item(), feat(need)]); assert.equal(ok.shieldReflexPenalty ?? 0, 0, `proficient in ${need}: no penalty`);
    if (other) { const bad = await reflex([item(), feat(other)]); assert.equal(bad.shieldReflexPenalty, -5, `only ${other} proficiency: penalty applies`); }
  });
}

// ---- droid shield generator: separate rule, must be unchanged by the personal-shield slice ----
const generatorDroid = (value = 10) => makeActor({ type: 'droid', system: { shields: { value, max: 10, rating: 10 } } });
await check('G1', 'droid generator (stored actor system.shields) still projects and absorbs: 12 vs SR 10 -> 2 to HP, SR 5 (unchanged on main)', async () => {
  const a = generatorDroid(); await derive(a);
  assert.equal(a.system.derived.shield.current, 10); assert.equal(a.system.derived.shield.stored, true);
  const r = mitigate(a, 12, 'energy'); assert.equal(r.afterShield, 2); assert.equal(r.shield.remaining, 5);
});
await check('G2', 'droid generator is NOT subject to the personal-shield energy-only filter (ion 8 vs SR 10 still absorbed) -- unchanged behavior, flagged for owner confirmation in the draft', async () => {
  const a = generatorDroid(); await derive(a); assert.equal(mitigate(a, 8, 'ion').afterShield, 0);
});
await check('G3', 'SH-2: droid shield generator loses 5 SR when damage is EQUAL TO OR GREATER than current SR (10 vs SR 10: 0 passes, SR 5)', async () => {
  const a = generatorDroid(); await derive(a); const r = mitigate(a, 10, 'energy');
  assert.equal(r.shield.degraded, 5); assert.equal(r.shield.remaining, 5); assert.equal(r.afterShield, 0);
});
await check('G3b', 'SH-2: generator damage below SR does not degrade (9 vs SR 10)', async () => {
  const a = generatorDroid(); await derive(a); assert.equal(mitigate(a, 9, 'energy').shield.degraded, 0);
});
await check('G3c', 'SH-2: only droid generators changed; a non-droid stored shield and a vehicle-style shield keep the exceeds rule (10 vs SR 10 -> no loss)', async () => {
  const a = makeActor({ type: 'character', system: { shields: { value: 10, max: 10, rating: 10 } } }); await derive(a);
  assert.equal(mitigate(a, 10, 'energy').shield.degraded, 0);
});
await check('G3d', 'SH-2: personal shield keeps the exceeds rule at equality (SR 10 vs 10 -> SR stays 10)', async () => {
  const a = makeActor({ items: [shieldItem()] }); await derive(a); const r = mitigate(a, 10, 'energy'); assert.equal(r.shield.degraded, 0); assert.equal(r.afterShield, 0);
});
await check('G4', 'a droid wearing an active personal shield item AND a generator is an unsupported combination (see X1)', async () => {
  const a = makeActor({ type: 'droid', items: [shieldItem()], system: { shields: { value: 10, max: 10, rating: 10 } } }); const d = await derive(a);
  assert.equal(d.shield?.adjudication?.required, true);
});

// ---- vehicles untouched ----
await check('V1', 'vehicle actors never project personal shield items (vehicle SR keeps its own path)', async () => {
  const v = makeActor({ type: 'vehicle', items: [shieldItem()] }); const d = await derive(v);
  assert.ok(!d.shield || d.shield.current === undefined || d.shield.current === 0 || d.shield.source !== 'item');
});

// ---- unsupported combinations: never an arbitrary SR ----
await check('X1', 'item shield + actor-level SR source: flagged for GM adjudication, no arbitrary (highest/sum) SR absorbs (SHIELD-RQ-003 unresolved)', async () => {
  const a = makeActor({ items: [shieldItem()], system: { shields: { value: 15, max: 15, rating: 15 } } }); const d = await derive(a);
  assert.equal(d.shield?.adjudication?.required, true, 'flag for GM');
  const r = mitigate(a, 12, 'energy');
  assert.equal(r.adjudicationRequired, true, 'unresolved mitigation stops automatic application'); assert.equal(r.hpDamage, 0, 'NOT SR 0 with unmitigated HP damage');
  assert.equal(r.shield.adjudication.reason, 'multiple-sr-sources'); assert.ok(r.afterShield !== 2 && r.afterShield !== 12);
});
await check('X2', 'two active personal shield items: flagged, no arbitrary SR', async () => {
  const s2 = shieldItem({ shieldRating: 20, currentSR: 20 }); s2.id = 'shield2';
  const a = makeActor({ items: [shieldItem(), s2] }); const d = await derive(a);
  assert.equal(d.shield?.adjudication?.required, true);
  const r = mitigate(a, 12, 'energy'); assert.equal(r.adjudicationRequired, true); assert.equal(r.hpDamage, 0);
});
await check('X3', 'inactive second shield does not trigger the conflict flag', async () => {
  const s2 = shieldItem({ activated: false, currentSR: 0, shieldRating: 20 }); s2.id = 'shield2';
  const a = makeActor({ items: [shieldItem(), s2] }); const d = await derive(a);
  assert.equal(d.shield?.current, 10); assert.ok(!d.shield?.adjudication?.required);
});
// ---- SH-4: class by published SR band only; nonstandard ratings need a GM-recorded class ----
await check('C-12', 'SR 12 states no class: NO class is inferred, classSource unestablished; the wearer is neither proficient nor nonproficient (no fabricated penalty until a GM records a class) and the contribution flags the unresolved class', async () => {
  const item = shieldItem({ shieldRating: 12, currentSR: 12, armorProficiencyRequired: '' });
  const u = resolveArmorUsageEffects({ items: [item] });
  assert.equal(u.activeEnergyShields[0].classAdjudicationRequired, true); assert.equal(u.activeEnergyShields[0].proficient, null); assert.equal(u.reflexPenalty, 0, 'unresolved: no fabricated -5');
  const { resolveArmorData } = await import('/systems/foundryvtt-swse/scripts/items/armor-data-resolver.js');
  assert.equal(resolveArmorData(item).classSource, 'unestablished'); assert.equal(resolveArmorData(item).proficiencyRequired, '');
});
await check('C-12gm', 'SR 12 with a GM-recorded determination uses it (classSource gm-override); a stated class alone does not count', async () => {
  const { resolveArmorData } = await import('/systems/foundryvtt-swse/scripts/items/armor-data-resolver.js');
  const stated = shieldItem({ shieldRating: 12, currentSR: 12, armorProficiencyRequired: 'medium' });
  assert.equal(resolveArmorData(stated).classSource, 'unestablished', 'a stated class on a nonstandard rating still needs the GM determination');
  const item = shieldItem({ shieldRating: 12, currentSR: 12, armorProficiencyRequired: '' });
  item.flags = { 'foundryvtt-swse': { shieldClassDetermination: { class: 'medium', source: 'gm-override', shieldRating: 12 } } };
  assert.equal(resolveArmorData(item).classSource, 'gm-override');
  assert.equal(resolveArmorUsageEffects({ items: [item, feat('light')] }).reflexPenalty, -5);
  assert.equal(resolveArmorUsageEffects({ items: [item, feat('medium')] }).reflexPenalty, 0);
});
process.exit(finish('03').some(r => !r.ok) ? 1 : 0);
