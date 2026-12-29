// FC-083 slice tests 03: proficiency penalties only while active, SR class by rating, droid generator unchanged, vehicle unchanged, unsupported combinations.
import assert from 'node:assert/strict';
import { check, finish, makeActor, shieldItem, feat, derive, mitigate, DefenseCalculator } from './_harness.mjs';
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
await check('G3', 'CHARACTERIZATION: droid generator keeps its own threshold; the personal-shield change must not alter the resolver\'s generic ">" at damage == SR (10 vs SR 10: no degradation today). The generator ">= SR" rule itself is NOT implemented on main (separate gap, out of this slice)', async () => {
  const a = generatorDroid(); await derive(a); const r = mitigate(a, 10, 'energy'); assert.equal(r.shield.degraded, 0);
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
  const r = mitigate(a, 12, 'energy'); assert.equal(r.afterShield, 12, 'neither 15 (highest) nor 25 (sum) may be applied silently');
});
await check('X2', 'two active personal shield items: flagged, no arbitrary SR', async () => {
  const s2 = shieldItem({ shieldRating: 20, currentSR: 20 }); s2.id = 'shield2';
  const a = makeActor({ items: [shieldItem(), s2] }); const d = await derive(a);
  assert.equal(d.shield?.adjudication?.required, true);
  assert.equal(mitigate(a, 12, 'energy').afterShield, 12);
});
await check('X3', 'inactive second shield does not trigger the conflict flag', async () => {
  const s2 = shieldItem({ activated: false, currentSR: 0, shieldRating: 20 }); s2.id = 'shield2';
  const a = makeActor({ items: [shieldItem(), s2] }); const d = await derive(a);
  assert.equal(d.shield?.current, 10); assert.ok(!d.shield?.adjudication?.required);
});
process.exit(finish('03').some(r => !r.ok) ? 1 : 0);
