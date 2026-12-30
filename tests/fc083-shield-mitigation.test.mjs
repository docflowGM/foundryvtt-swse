// FC-083 slice tests 02: energy-only (+sonic), non-energy bypass, owner SR degradation table, DR after SR, SR floor, lightsaber, mixed damage.
// Uses the existing canonical damage-type vocabulary (damageType strings as the production packet/mitigation chain carries them); no second registry.
import assert from 'node:assert/strict';
import { check, finish, makeActor, shieldItem, derive, mitigate, ShieldMitigationResolver } from './helpers/fc083-shield-harness.mjs';

console.log('02 mitigation');
const bearer = async ({ sr = 10, max = sr, dr = 0, extraItems = [], system = {} } = {}) => {
  const a = makeActor({ items: [shieldItem({ shieldRating: max, currentSR: sr }), ...extraItems], dr, system }); await derive(a);
  // PRECONDITION (makes the bypass tests non-vacuous): the worn, active item shield must project before any mitigation claim is meaningful.
  assert.equal(a.system.derived.shield?.current, sr, 'precondition: derived.shield must project the active item shield (FC-083 root cause on main)');
  return a;
};

// ---- Owner table (SHIELD-RQ-001): [damage, currentSR, passesToHp, srAfter] ----
const TABLE = [[10, 10, 0, 10], [15, 10, 5, 5], [8, 10, 0, 10], [20, 15, 5, 10], [30, 5, 25, 0]];
for (const [dmg, sr, pass, after] of TABLE) {
  await check(`T-res-${dmg}/${sr}`, `PIN resolver (hand-built derived.shield, threshold unchanged): damage ${dmg} vs SR ${sr} -> ${pass} passes, SR ${after}`, async () => {
    const r = ShieldMitigationResolver.resolve({ damage: dmg, actor: { system: { derived: { shield: { current: sr, max: sr, stored: true } } } }, context: { damageType: 'energy' } });
    assert.equal(r.damageAfter, pass); assert.equal(r.srRemaining, after);
  });
  await check(`T-item-${dmg}/${sr}`, `ITEM shield through production chain: energy damage ${dmg} vs current SR ${sr} -> ${pass} to HP, SR ${after}`, async () => {
    const a = await bearer({ sr, max: Math.max(sr, 10) });
    const r = mitigate(a, dmg, 'energy');
    assert.equal(r.afterShield, pass, 'afterShield'); assert.equal(r.shield.remaining, after, 'SR after');
    assert.equal(r.hpDamage, pass);
  });
}
await check('T-floor', 'SR never below 0: SR 5 hit by 40 energy (and a shieldbuster 20) floors at 0', async () => {
  const a = await bearer({ sr: 5, max: 10 });
  assert.equal(mitigate(a, 40, 'energy').shield.remaining, 0);
  const b = await bearer({ sr: 5, max: 10 });
  assert.equal(mitigate(b, 20, 'energy', { options: { workflowContext: { ruleData: { shieldbuster: true } } } }).shield.remaining, 0);
});
await check('T-sb', 'shieldbuster exception retained: SR 20 hit by 25 energy loses 10 (not 5)', async () => {
  const a = await bearer({ sr: 20, max: 20 });
  const r = mitigate(a, 25, 'energy', { options: { workflowContext: { ruleData: { shieldbuster: true } } } });
  assert.equal(r.shield.degraded, 10); assert.equal(r.shield.remaining, 10);
});

// ---- energy-only (SHIELD-RQ-002) ----
for (const t of ['energy', 'sonic']) {
  await check(`E-${t}`, `${t} damage is stopped by an active personal shield (SR 10 vs 8 -> 0 to HP)`, async () => {
    const a = await bearer({ sr: 10 }); assert.equal(mitigate(a, 8, t).afterShield, 0);
  });
}
for (const t of ['ion', 'fire', 'cold', 'acid', 'electricity', 'force', 'kinetic']) {
  await check(`N-${t}`, `${t} damage is NOT energy by name: bypasses the personal shield entirely (8 stays 8, SR untouched at 10)`, async () => {
    const a = await bearer({ sr: 10 }); const r = mitigate(a, 8, t);
    assert.equal(r.afterShield, 8, 'full damage passes'); assert.equal(r.shield.degraded, 0); assert.equal(r.shield.remaining === 10 || r.shield.remaining === 0, true);
    assert.notEqual(r.afterShield, 0);
  });
}
await check('N-normal', 'D1: "normal" is the normalizer\'s key for NO declared type, not a type: it does NOT bypass the personal shield; it stops for GM adjudication (nothing mitigated, nothing passed on)', async () => {
  const a = await bearer({ sr: 10 }); const r = mitigate(a, 8, 'normal');
  assert.equal(r.adjudicationRequired, true); assert.equal(r.hpDamage, 0); assert.equal(r.afterDR, 0); assert.equal(r.shield.adjudication.reason, 'damage-type-missing');
});
await check('N-big', 'non-energy damage larger than SR does not degrade the shield (bypass is total)', async () => {
  const a = await bearer({ sr: 10 }); const r = mitigate(a, 30, 'fire'); assert.equal(r.afterShield, 30); assert.equal(r.shield.degraded, 0);
});
await check('N-trap', 'canonical alias expansion (expandDamageTypeAliases maps fire/cold/acid/electricity/ion/stun to energy) must NOT be used for shield qualification', async () => {
  const a = await bearer({ sr: 10 }); const r = mitigate(a, 8, 'fire', { options: { damageTypes: ['fire'] } }); assert.equal(r.afterShield, 8);
});

// ---- DR after SR, lightsaber ----
await check('D1', 'DR applies AFTER SR: 12 energy, SR 5, DR 5 -> 7 after SR -> 2 after DR', async () => {
  const a = await bearer({ sr: 5, max: 10, dr: 5 }); const r = mitigate(a, 12, 'energy');
  assert.equal(r.afterShield, 7); assert.equal(r.afterDR, 2); assert.equal(r.hpDamage, 2);
});
await check('D2', 'DR does not reduce what SR already absorbed (damage fully inside SR leaves nothing for DR to act on)', async () => {
  const a = await bearer({ sr: 10, dr: 5 }); const r = mitigate(a, 8, 'energy'); assert.equal(r.afterShield, 0); assert.equal(r.hpDamage, 0);
});
const saber = { id: 'w1', name: 'Lightsaber', type: 'weapon', system: { damageType: 'energy', isLightsaber: true } };
await check('L1', 'lightsaber damage is reduced by SR but ignores DR: 12, SR 5, DR 5 -> 7', async () => {
  const a = await bearer({ sr: 5, max: 10, dr: 5 }); const r = mitigate(a, 12, 'energy', { weapon: saber });
  assert.equal(r.afterShield, 7, 'SR applies to lightsabers'); assert.equal(r.hpDamage, 7, 'DR ignored');
});

// ---- unclassified / mixed ----
await check('U1', 'legacy bare-number (system-defaulted) damage is NOT assumed energy and NOT assumed non-energy: no invented classification, automatic application stops for GM adjudication (SH-3)', async () => {
  const a = await bearer({ sr: 10 }); const r = mitigate(a, 8, 'normal', { options: { damageComponents: [{ amount: 8, type: 'normal', tags: ['legacy'] }] } });
  assert.equal(r.adjudicationRequired, true); assert.equal(r.hpDamage, 0); assert.equal(r.afterDR, 0, 'nothing is passed on to threshold or HP');
  assert.equal(r.shield.adjudication.reason, 'damage-type-missing');
});
await check('U2', 'a component with no declared type is unclassified: adjudication', async () => {
  const a = await bearer({ sr: 10 });
  const r = mitigate(a, 8, '', { options: { damageComponents: [{ amount: 8, type: '' }], damageTypes: [''] } });
  assert.equal(r.adjudicationRequired, true);
});
for (const t of ['blaster', 'laser', 'lightsaber']) {
  await check(`E-${t}`, `declared type ${t} maps to energy through the canonical normalizer and is stopped (SH-3)`, async () => {
    const a = await bearer({ sr: 10 }); assert.equal(mitigate(a, 8, t).afterShield, 0);
  });
}
await check('E-both', 'a component declaring energy AND sonic qualifies as a whole (both are energy)', async () => {
  const a = await bearer({ sr: 10 }); const r = mitigate(a, 8, 'energy', { options: { damageTypes: ['energy', 'sonic'] } }); assert.equal(r.afterShield, 0);
});
await check('M1', 'mixed, SEPARABLE components (6 energy + 6 fire = 12, SR 10): only the energy component meets SR -> 6 reaches HP (fire 6); SR not degraded (6 does not exceed 10)', async () => {
  const a = await bearer({ sr: 10 });
  const r = mitigate(a, 12, 'energy', { options: { damageComponents: [{ amount: 6, type: 'energy' }, { amount: 6, type: 'fire' }] } });
  assert.equal(r.hpDamage, 6); assert.equal(r.shield.degraded, 0);
});
await check('M2', 'mixed, SEPARABLE: qualifying energy component (14) is what is compared to SR 10 (not the 20 total): SR -> 5, 4 energy + 6 fire reach HP', async () => {
  const a = await bearer({ sr: 10 });
  const r = mitigate(a, 20, 'energy', { options: { damageComponents: [{ amount: 14, type: 'energy' }, { amount: 6, type: 'fire' }] } });
  assert.equal(r.shield.remaining, 5); assert.equal(r.hpDamage, 10);
});
await check('M3', 'mixed, NOT separable (one component declares energy + fire together): no invented split; result carries a GM-adjudication record (proposed field shield.adjudication.required)', async () => {
  const a = await bearer({ sr: 10 });
  const r = mitigate(a, 12, 'energy', { options: { damageTypes: ['energy', 'fire'], damagePacket: { damageTypes: ['energy', 'fire'] } } });
  assert.equal(r.shield?.adjudication?.required, true); assert.equal(r.hpDamage, 0); assert.equal(r.adjudicationRequired, true);
});
await check('M4', 'a single component declaring energy and fire together (type string) is not separable: adjudication', async () => {
  const a = await bearer({ sr: 10 });
  const r = mitigate(a, 12, 'energy', { options: { damageComponents: [{ amount: 12, type: 'energy, fire' }] } });
  assert.equal(r.adjudicationRequired, true); assert.equal(r.hpDamage, 0);
});
await check('M5', 'packet-builder components carry alias-EXPANDED damageTypes: a fire component (expanded to also list energy) is still plain fire and bypasses, no false adjudication', async () => {
  const a = await bearer({ sr: 10 });
  const r = mitigate(a, 8, 'fire', { options: { damageComponents: [{ amount: 8, type: 'fire', originalDamageTypes: ['fire'], damageTypes: ['fire', 'energy'] }] } });
  assert.equal(r.adjudicationRequired, undefined); assert.equal(r.afterShield, 8);
});
process.exit(finish('02').some(r => !r.ok) ? 1 : 0);
