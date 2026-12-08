// Phase 5C-M1C — non-combat resource family, each feat traced to its REAL authority (not a generic resource engine):
//   Force Boon (Core p.85)          -> Force Point maximum: ForcePointsService.getMax + progression calculateMaxForcePointsForBuildPlan
//   Strong in the Force (Core p.88) -> Force Point roll die: ForcePointsService.getDieSize / getScalingDice
//   Extra Second Wind (Core p.85)   -> Second Wind daily uses: MetaResourceFeatResolver.getSecondWindRules -> SecondWindRules.calculateMaxUses
//   Toughness (Core p.88)           -> maximum HP: MetaResourceFeatResolver.getHitPointMaxBonus -> hp-accounting planHpRecompute (ActorEngine.recomputeHP writes)
// Printed rules: data/canonical/feats.json canonicalRulesShape. Calculation certification only; the live Foundry requirements are in the
// Layer B registry entries (foundryTestRequired). The FP "daily Force Points" house-rule mode is out of scope and not certified.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const P = await import('./helpers/feat-v2-probes.mjs');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
const { ForcePointsService } = await import('/systems/foundryvtt-swse/scripts/engine/force/force-points-service.js');
const { calculateMaxForcePointsForBuildPlan } = await import('/systems/foundryvtt-swse/scripts/data/force-points.js');
const { MetaResourceFeatResolver: M } = await import('/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js');
const { SecondWindRules } = await import('/systems/foundryvtt-swse/scripts/engine/combat/SecondWindRules.js');
const { FeatEngine } = await import('/systems/foundryvtt-swse/scripts/engine/progression/feats/feat-engine.js');
const hpA = await import('/systems/foundryvtt-swse/scripts/engine/HP/hp-accounting.js');

const actor = (names, system = {}, classItem = null) => {
  const a = P.makeActor({ feats: names.map((n) => P.packFeat(n)) });
  a.system.level = 4; Object.assign(a.system, system);
  if (classItem) a.items.push({ id: 'c1', type: 'class', name: classItem, system: { level: a.system.level } });
  return a;
};

// --- Force Boon: "Gain three additional Force Points at each level." The repo's FP model stores the per-level allotment as
// system.forcePoints.max (base + floor(level/2)), so the printed +3 is a flat +3 to that allotment at every level (not cumulative).
for (const level of [1, 4, 10]) {
  const base = 5 + Math.floor(level / 2);
  assert.equal(ForcePointsService.getMax(actor([], { level }, 'Jedi')), base, `FP max baseline L${level}`);
  assert.equal(ForcePointsService.getMax(actor(['Force Boon'], { level }, 'Jedi')), base + 3, `Force Boon: +3 FP max at L${level}`);
  assert.equal(calculateMaxForcePointsForBuildPlan({ actor: actor(['Force Boon'], { level }, 'Jedi'), totalLevel: level }), base + 3, `Force Boon: progression FP max +3 at L${level}`);
}
// Not repeatable (no Special clause; FeatEngine.repeatables excludes it, so progression blocks a second pick): a duplicate record grants +3 once.
assert.equal(ForcePointsService.getMax(actor(['Force Boon', 'Force Boon'], {}, 'Jedi')), 10, 'Force Boon duplicate record: +3 once (not +6)');
assert.equal(calculateMaxForcePointsForBuildPlan({ actor: actor(['Force Boon', 'Force Boon'], {}, 'Jedi'), totalLevel: 4 }), 10, 'Force Boon duplicate: progression +3 once');

// --- Strong in the Force: "When you spend a Force Point to adjust an attack roll, skill check, or ability check, roll d8s instead of d6s."
for (const ctx of [{ reason: 'attack' }, { reason: 'skill' }, { reason: 'ability' }, {}]) {
  assert.equal(await ForcePointsService.getDieSize(actor([]), ctx), 'd6', `FP die baseline ${JSON.stringify(ctx)}`);
  assert.equal(await ForcePointsService.getDieSize(actor(['Strong in the Force']), ctx), 'd8', `Strong in the Force: d8 for ${JSON.stringify(ctx)}`);
}
const sitfDice = await ForcePointsService.getScalingDice(actor(['Strong in the Force'], { level: { heroic: 8 } }), { reason: 'attack' });
assert.deepEqual(sitfDice, { diceCount: 2, dieSize: 'd8' }, 'Strong in the Force keeps the heroic dice count (2 at heroic 8) and changes only the die');
// SCOPE LIMIT (observed, NOT certified): the die-size path does not gate on the roll being adjusted. MetaResourceFeatResolver.getForcePointDieSize
// is context-free and the pack record carries no appliesTo, so a non-qualifying context also yields d8. No caller rolling FP dice for a
// non-attack/skill/ability adjustment was identified statically; this pin documents the behavior so a gate change is a visible diff.
assert.equal(await ForcePointsService.getDieSize(actor(['Strong in the Force']), { reason: 'damage' }), 'd8', 'pinned: die size is not context-gated');

// --- Extra Second Wind: +1 daily use per selection; once-per-encounter limit retained; repeatable.
const sw = (names, toughAsNails = false) => { const r = M.getSecondWindRules(actor(names)); return { rules: r, uses: SecondWindRules.calculateMaxUses(0, 0, r, toughAsNails) }; };
assert.equal(sw([]).uses, 1, 'Second Wind: 1/day baseline (RAW, web-enhancement house rule off)');
assert.equal(sw(['Extra Second Wind']).uses, 2, 'Extra Second Wind: 2/day');
assert.equal(sw(['Extra Second Wind', 'Extra Second Wind']).uses, 3, 'Extra Second Wind x2 (repeatable): 3/day');
assert.equal(sw(['Extra Second Wind']).rules.ignoreEncounterCap, false, 'Extra Second Wind keeps the once-per-encounter cap');
assert.equal(sw(['Extra Second Wind'], true).uses, 3, 'Extra Second Wind + Tough as Nails talent: 3/day (talent text)');
assert.equal(FeatEngine._isRepeatable('Extra Second Wind'), true, 'Extra Second Wind is repeatable in the progression authority');
// DEFECT PIN (ECG-006, protected SecondWindRules): a nonheroic character's FIRST Extra Second Wind should only grant one Second Wind per day.
// calculateMaxUses has no heroic input, so a nonheroic actor with one copy currently gets 2. See tests/contract-gap-specs/ecg-006-*.spec.mjs.
const npc = actor(['Extra Second Wind'], { heroicLevel: 0, level: 3 }); npc.type = 'npc';
assert.equal(SecondWindRules.calculateMaxUses(0, 0, M.getSecondWindRules(npc), false), 2, 'pinned defect: nonheroic first Extra Second Wind yields 2 (printed: 1)');

// --- Toughness: "+1 Hit Point per Character Level."
for (const level of [1, 4, 10]) {
  assert.equal(M.getHitPointMaxBonus(actor([], { level })), 0, `HP feat bonus baseline L${level}`);
  assert.equal(M.getHitPointMaxBonus(actor(['Toughness'], { level })), level, `Toughness: +${level} at L${level}`);
  assert.equal(M.getHitPointMaxBonus(actor(['Toughness', 'Toughness'], { level })), level, `Toughness duplicate record: +${level} once at L${level}`);
}
const ledgered = (level, featBonus) => actor(['Toughness'], { level, hp: { max: 40, value: 40, bonus: 0 }, progression: { hpLedger: { conMod: 0, featBonus, bonus: 0, level } } }, 'Soldier');
const gain = hpA.planHpRecompute(ledgered(5, 0));
assert.deepEqual([gain.action, gain.delta, gain.newMax, gain.ledger.featBonus], ['adjust', 5, 45, 5], 'Toughness acquired at L5: max HP +5 via the ledger delta');
const lvl = hpA.planHpRecompute(ledgered(6, 5));
assert.deepEqual([lvl.action, lvl.delta], ['adjust', 1], 'Toughness on level-up: +1 max HP for the new level');
const t = P.packFeat('Toughness').system.abilityMeta.modifiers;
assert.ok(t.every((m) => m.target !== 'hp.max' || m.enabled === false), 'Toughness legacy flat hp.max modifier stays disabled (no double source)');

// --- Identity for the dedupe: canonical feat identityKey (scripts/utils/canonical-ability-identity.js), not the display name.
const withFeats = (feats, level = 4) => { const a = P.makeActor({ feats }); a.system.level = level; return a; };
const legacy = (n) => { const f = P.packFeat(n); f.flags = {}; return f; };
const otherPublication = (n) => { const f = P.packFeat(n); f.flags['foundryvtt-swse'].canonicalFeat = { ...f.flags['foundryvtt-swse'].canonicalFeat, identityKey: 'feat::synthetic-other-book::p1::' + n.toLowerCase().replace(/ /g, '-') }; return f; };
assert.ok(P.packFeat('Toughness').flags['foundryvtt-swse'].canonicalFeat.identityKey.startsWith('feat::'), 'pack feats carry a canonical identityKey');
assert.equal(M.getHitPointMaxBonus(withFeats([P.packFeat('Toughness'), legacy('Toughness')])), 4, 'canonical + legacy copy (no identity) of Toughness: counted once');
assert.equal(M.getHitPointMaxBonus(withFeats([legacy('Toughness'), P.packFeat('Toughness')])), 4, 'legacy copy listed first: still counted once');
assert.equal(M.getHitPointMaxBonus(withFeats([legacy('Toughness'), legacy('Toughness')])), 4, 'two legacy copies: base-name fallback counts once');
assert.equal(M.getHitPointMaxBonus(withFeats([P.packFeat('Toughness'), otherPublication('Toughness')])), 8, 'same name, different canonical identity: distinct feats both count (synthetic fixture)');
assert.equal(ForcePointsService.getMax(actor([], {}, 'Jedi')) + 3, (() => { const a = withFeats([P.packFeat('Force Boon'), legacy('Force Boon')]); a.items.push({ id: 'c1', type: 'class', name: 'Jedi', system: { level: 4 } }); return ForcePointsService.getMax(a); })(), 'Force Boon canonical + legacy copy: +3 once');

// --- Repeatability guard: the per-identity dedupe in the FP-max and HP resolvers is only correct while every carrier is non-repeatable.
const pack = fs.readFileSync(new URL('../packs/feats.db', import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
for (const r of pack) {
  const rr = r.system?.abilityMeta?.resourceRules ?? {};
  const deduped = (rr.forcePoints ?? []).some((x) => x.type === 'MAX_BONUS') || (rr.hitPoints ?? []).length > 0;
  if (deduped) assert.equal(FeatEngine._isRepeatable(r.name), false, `${r.name} carries a deduped resource rule but is repeatable`);
}
for (const n of ['Force Boon', 'Strong in the Force', 'Toughness']) assert.equal(FeatEngine._isRepeatable(n), false, `${n} not repeatable`);

console.log('M1C resource family OK');
