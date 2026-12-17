/**
 * Evidence normalizers: turn what a run produced into the flat shape the oracle checks.
 *
 * TEST TOOLING ONLY. Must not import production code (enforced by tests/playtest-bot-oracle-independence.test.mjs).
 *
 * - evidenceFromPlan: offline (Phase A). Reads the compiled mutation plan that dryRun returned. This is the plan that
 *   WOULD be applied; it is not persisted state.
 * - evidenceFromActor: live (Phase B). Reads a persisted world actor's plain data (actor.toObject()).
 */

const asNumber = (v) => (Number.isFinite(Number(v)) ? Number(v) : null);

export function evidenceFromPlan({ plan, trace }) {
  const set = plan?.set ?? {};
  const items = plan?.add?.items ?? [];
  const abilityKeys = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const abilities = {};
  for (const k of abilityKeys) {
    abilities[k] = { base: asNumber(set[`system.attributes.${k}.base`]), racial: asNumber(set[`system.attributes.${k}.racial`]) ?? 0 };
  }
  const trainedSkills = Object.keys(set)
    .filter((key) => /^system\.skills\.[^.]+\.trained$/.test(key) && set[key] === true)
    .map((key) => key.split('.')[2]);
  const credits = (trace?.events ?? []).find((e) => e.kind === 'starting-credits') ?? null;
  const settlementAmount = asNumber(plan?.creditSettlement?.amount);
  return {
    source: 'compiled-plan',
    level: asNumber(set['system.level']),
    speciesName: typeof set['system.species'] === 'string' ? set['system.species'] : (set['system.species']?.name ?? null),
    classItems: items.filter((i) => i.type === 'class').map((i) => i.name),
    featNames: items.filter((i) => i.type === 'feat').map((i) => i.name),
    talentNames: items.filter((i) => i.type === 'talent').map((i) => i.name),
    abilities,
    hpMax: asNumber(set['system.hp.max']),
    hpValue: asNumber(set['system.hp.value']),
    forcePointsMax: asNumber(set['system.forcePoints.max']),
    trainedSkills,
    credits: credits ? { diceFormula: credits.diceFormula, multiplier: asNumber(credits.multiplier), rollTotal: asNumber(credits.rollTotal), amount: asNumber(credits.amount), backgroundCredits: asNumber(credits.backgroundCredits) ?? 0, wealthBonus: asNumber(credits.wealthBonus) ?? 0 } : null,
    creditSettlementAmount: settlementAmount,
    derived: null // defenses, BAB, damage threshold are derived at runtime; Phase B reads them from the persisted actor
  };
}

export function evidenceFromActor(actorData) {
  const sys = actorData?.system ?? {};
  const items = actorData?.items ?? [];
  const abilities = {};
  for (const k of ['str', 'dex', 'con', 'int', 'wis', 'cha']) {
    abilities[k] = { base: asNumber(sys.attributes?.[k]?.base), racial: asNumber(sys.attributes?.[k]?.racial) ?? 0 };
  }
  return {
    source: 'persisted-actor',
    level: asNumber(sys.level),
    speciesName: typeof sys.species === 'string' ? sys.species : (sys.species?.name ?? null),
    classItems: items.filter((i) => i.type === 'class').map((i) => i.name),
    featNames: items.filter((i) => i.type === 'feat').map((i) => i.name),
    talentNames: items.filter((i) => i.type === 'talent').map((i) => i.name),
    abilities,
    hpMax: asNumber(sys.hp?.max),
    hpValue: asNumber(sys.hp?.value),
    forcePointsMax: asNumber(sys.forcePoints?.max),
    trainedSkills: Object.entries(sys.skills ?? {}).filter(([, s]) => s?.trained === true).map(([k]) => k),
    credits: null,
    creditSettlementAmount: asNumber(sys.credits),
    derived: {
      bab: asNumber(sys.bab ?? sys.baseAttackBonus ?? sys.derived?.bab),
      reflex: asNumber(sys.defenses?.reflex?.total ?? sys.derived?.defenses?.reflex?.total),
      fortitude: asNumber(sys.defenses?.fortitude?.total ?? sys.derived?.defenses?.fortitude?.total),
      will: asNumber(sys.defenses?.will?.total ?? sys.derived?.defenses?.will?.total)
    }
  };
}
