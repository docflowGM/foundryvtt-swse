import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// V2 combat runtime convergence, Phase 3 (Action Authority production
// wiring) -- FIRST deliverable per explicit reviewer instruction: prove
// the groundwork ActionAvailabilityEngine can truthfully reproduce the
// live CombatOptionResolver's presentation decision for every one of the
// 133 real ATTACK_OPTION records (packs/feats.db + packs/talents.db; 134 until Phase 5C batch 2a removed Advantageous Attack's invented option, ECG-007) -- was 136 until Phase 5C removed two certified-noncanonical feat records (Saber Throw, Improved Grapple)
// BEFORE any production replacement is attempted -- so a silent drop or
// behavior change would be caught here, not discovered live.
//
// CombatOptionResolver.collectAttackModifiers() (the certified mechanical
// authority) is NOT touched or re-implemented anywhere in this file --
// this only compares PRESENTATION: does the option appear, and in which
// of {hidden, available, disabled, external-workflow, unsupported} state.
//
// Method: for each real rule, build one "friendly" synthetic weapon whose
// fields are populated FROM the rule's own declared requires*/excludes*
// values (so every structural/toggleable/target gate the rule declares is
// satisfiable, not a guess) and a "satisfied" context that sets every
// toggle/target/option this record could possibly need. Then:
//   - Pass A (satisfied context): does the legacy resolver show it as
//     'available', and does the new engine agree (available/passive)?
//   - Pass B (cold context: no aim/charge/autofire/target/maneuver/option):
//     does the legacy resolver either omit it (structural mismatch) or
//     show 'disabled', and does the new engine agree (hidden/disabled)?
// A record whose ONLY unmet gates are requiresManeuver/
// requiresOpportunityAttack/requiresSwiftActions is EXPECTED to disagree
// in pass A -- the new engine's externalWorkflow()/unsupported()
// predicates are unconditionally unmet by design (this dialog has no
// control for them / swift-action cost belongs to ActionEngine), while
// legacy's optionAllowedForWeapon() either honors a supplied maneuver
// context (requiresManeuver/requiresOpportunityAttack) or doesn't check
// the gate at all (requiresSwiftActions -- confirmed absent from
// optionAllowedForWeapon() by direct reading). This is the exact,
// already-documented external-workflow/unsupported divergence
// (docs/audits/v2-remaining-work.md), not a bug -- those records are
// asserted separately, not folded into the "must agree" set.

globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {};
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? {
  ApplicationV2: class {},
  HandlebarsApplicationMixin: (Base) => class extends Base {}
};
globalThis.ui = globalThis.ui ?? { notifications: { warn: () => {}, info: () => {}, error: () => {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };

const { extractAttackOptionRules, CombatOptionResolver } = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-option-resolver.js');
const { normalizeAttackOptionRule } = await import('/systems/foundryvtt-swse/scripts/engine/actions/action-definition-normalizer.js');
const { ActionAvailabilityEngine } = await import('/systems/foundryvtt-swse/scripts/engine/actions/action-availability-engine.js');
// P5C-RATCHET-AMEND-11: a rule declaring requiresProficientWeapon is gated by the weapon-runtime proficiency authority, which only resolves a
// CANONICAL weapon. The friendly harness therefore supplies a canonical identity and a proficient actor for those records.
const rtProf = await import('/systems/foundryvtt-swse/scripts/items/weapon-runtime/index.js');
const { registry: profRegistry } = await import('./helpers/weapon-runtime-fixture.mjs');
rtProf.setSharedWeaponAuthorityRegistry(profRegistry);

function loadDb(relPath) {
  const raw = readFileSync(new URL(`../${relPath}`, import.meta.url), 'utf8');
  return raw.split('\n').filter(Boolean).map((line) => JSON.parse(line));
}

function collectRecords(relPath, itemType) {
  const out = [];
  for (const sourceItem of loadDb(relPath)) {
    for (const rule of extractAttackOptionRules(sourceItem)) {
      out.push({ itemType, sourceItem, rule });
    }
  }
  return out;
}

const records = [...collectRecords('packs/feats.db', 'feat'), ...collectRecords('packs/talents.db', 'talent')];
// Phase 5C batch 2c/3a owner ruling: 133 -> 134 because Mighty Throw's ATTACK_ABILITY_BONUS weapon rule was migrated to a passive ATTACK_OPTION (attackAbilityBonus minimum 0) so a Strength penalty is never added (owner ruling 2026-12-07; docs/audits/swse-rules-decisions-pending.md). New content shipped deliberately, not a loosened expectation.
assert.equal(records.length, 134, `expected the certified 134 real ATTACK_OPTION records (feats.db + talents.db); found ${records.length} -- pack content changed since this reconciliation was written`);

// Phase 5C identity closeout: the 136 -> 134 change is legitimate only if both lost ATTACK_OPTION records came solely from certified
// noncanonical feat records that were removed from production (verified against the pre-cutover pack: the ONLY two records whose
// ATTACK_OPTION rule count changed were Saber Throw 08dbd76457db101f and Improved Grapple 5824e2360feb505a). No replacement records were invented.
{
  const corpus = JSON.parse(readFileSync(new URL('../data/canonical/feats.json', import.meta.url), 'utf8'));
  const retired = new Map(corpus.retiredProductionRecords.map((r) => [r.oldId, r]));
  for (const id of ['08dbd76457db101f', '5824e2360feb505a']) {
    assert.equal(retired.get(id)?.disposition, 'REMOVED_NONCANONICAL', `${id} must be a certified-noncanonical removal`);
  }
  assert.equal(records.filter((r) => retired.has(r.sourceItem._id)).length, 0, 'no production ATTACK_OPTION definition may originate from a removed noncanonical feat record');
  assert.equal(records.length, 134);
}
// Phase 5C batch 2a: 134 -> 133 is legitimate only because Advantageous Attack's ATTACK_OPTION was an invented benefit (+heroic level to the
// ATTACK roll vs a slower target; the print adds full heroic level to DAMAGE vs an enemy that has not acted). It was removed and the printed
// benefit registered as ECG-007 (docs/audits/phase-5c-engine-contract-gaps.md). No other record was lost.
{
  const adv = records.filter((r) => String(r.sourceItem?.name) === 'Advantageous Attack');
  assert.equal(adv.length, 0, 'Advantageous Attack has no ATTACK_OPTION until ECG-007 lands');
  const gapDoc = readFileSync(new URL('../docs/audits/phase-5c-engine-contract-gaps.md', import.meta.url), 'utf8');
  assert.match(gapDoc, /## ECG-007 .*Advantageous Attack/, 'the removal is backed by the ECG-007 registration');
}

function asArray(v) { return v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]; }
function camelize(value) {
  const key = String(value ?? '').trim().replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[\s_]+/g, '-').replace(/[^a-zA-Z0-9-]/g, '').toLowerCase();
  return key.replace(/-([a-z0-9])/g, (_m, c) => c.toUpperCase());
}

function itemsCollection(items) {
  const arr = [...items];
  arr.get = (id) => arr.find((i) => i.id === id);
  return arr;
}

/** A target actor owning items matching every targetFeat/Talent/Item this rule declares, plus flat-footed/denied-dex flags satisfied via context. */
function friendlyTarget(rule) {
  const items = [];
  for (const name of asArray(rule.requiresTargetFeat)) items.push({ id: `tf-${name}`, name, type: 'feat', system: {} });
  for (const name of asArray(rule.requiresTargetTalent)) items.push({ id: `tt-${name}`, name, type: 'talent', system: {} });
  for (const name of asArray(rule.requiresTargetItem)) items.push({ id: `ti-${name}`, name, type: 'item', system: {} });
  const traits = [...asArray(rule.requiresTargetType), ...asArray(rule.requiresTargetText)];
  return { id: 'friendly-target', name: 'Friendly Target', type: 'npc', items: itemsCollection(items), system: { traits, details: {} } };
}

/** A weapon whose fields are populated directly from this rule's own declared requirements, so every structural gate it names is satisfiable by construction. */
function friendlyWeapon(rule) {
  if (rule.requiresProficientWeapon === true) {
    const key = `weapon-${String(asArray(rule.requiresWeaponText)[0] ?? 'blaster-pistol')}`;
    return { id: 'friendly-weapon', name: key.replace(/^weapon-/, ''), type: 'weapon', flags: { 'foundryvtt-swse': { canonicalWeapon: { identityKey: key } } }, system: { weaponCategory: 'ranged' } };
  }
  const groupText = [...asArray(rule.requiresWeaponGroups), ...asArray(rule.requiresWeaponText)].join(' ');
  const damageText = asArray(rule.requiresDamageType).join(' ');
  return {
    id: 'friendly-weapon', name: `Friendly Weapon (${groupText || 'generic'})`, type: 'weapon',
    system: {
      weaponGroup: groupText, weaponType: groupText, group: groupText, category: groupText,
      damageType: damageText,
      isVehicleWeapon: Boolean(rule.requiresVehicleWeapon),
      vehicleWeapon: Boolean(rule.requiresVehicleWeapon),
      areaAttack: Boolean(rule.requiresAreaAttack),
      isAreaAttack: Boolean(rule.requiresAreaAttack)
    }
  };
}

function satisfiedContext(rule) {
  const target = friendlyTarget(rule);
  const combatOptions = {};
  if (rule.requiresOption) combatOptions[rule.requiresOption] = true;
  return {
    attackType: rule.requiresAttackType ? String(rule.requiresAttackType).toLowerCase() : undefined,
    aim: true, charge: true, autofire: true,
    unarmed: Boolean(rule.requiresUnarmed),
    target, targetActor: target,
    targetFlatFooted: true, targetDeniedDexBonus: true,
    isAreaAttack: Boolean(rule.requiresAreaAttack), areaAttack: Boolean(rule.requiresAreaAttack),
    combatOptions, attackOptions: combatOptions,
    contextFlags: asArray(rule.requiresContextFlags),
    rangeBand: asArray(rule.requiresRangeBand)[0],
    maneuver: rule.requiresManeuver ? String(rule.requiresManeuver) : undefined,
    opportunityAttack: true, attackOfOpportunity: true, isAttackOfOpportunity: true
  };
}

function coldContext(rule) {
  // Same weapon-structural facts (still satisfiable -- this pass tests the
  // TOGGLEABLE/target/option gates, not the structural ones), but no
  // aim/charge/autofire/target/maneuver/option context at all.
  return {
    attackType: rule.requiresAttackType ? String(rule.requiresAttackType).toLowerCase() : undefined,
    unarmed: Boolean(rule.requiresUnarmed),
    isAreaAttack: Boolean(rule.requiresAreaAttack), areaAttack: Boolean(rule.requiresAreaAttack)
  };
}

const EXTERNAL_WORKFLOW_FIELDS = ['requiresManeuver', 'requiresOpportunityAttack'];
const UNSUPPORTED_FIELDS = ['requiresSwiftActions'];

function hasField(rule, fields) { return fields.some((f) => rule[f] !== undefined && rule[f] !== null && rule[f] !== false); }

// Independent review (second correction round): pin these divergence
// buckets by exact raw-rule identity, not merely by count -- a count-only
// assertion cannot tell "record X moved out, record Y moved in" from "no
// change" if the pack ever shifts. Computed once, directly from
// packs/feats.db + packs/talents.db, on 2026-09-23 against branch head
// c2576ad. If this assertion ever fails because the pack legitimately
// changed, the fix is to consciously update these three sets after
// re-verifying the new/changed record's classification, never to loosen
// the assertion back to a count.
const EXPECTED_EXTERNAL_WORKFLOW_IDS = new Set([
  'opportunisticShooter', 'knifeTrick', 'hijkataCounterattack',
  'halt', 'opportunisticTrickery', 'improvedOpportunisticTrickery', 'improvedDisarm',
  'expertGrappler', 'opportunity-fire-rifle'
]);
const EXPECTED_UNSUPPORTED_IDS = new Set(['overwhelmingAttack', 'criticalStrike', 'mightySwing']);
const EXPECTED_RANGE_OR_FLAG_PROBE_GAP_IDS = new Set([
  'zeroRange', 'justiceSeeker', 'separatistMilitaryTraining', 'anointedHunterThrownMove',
  'floodOfFire', 'crossfire', 'deadlySniper', 'trenchWarrior', 'aimingAccuracy',
  'sportHunterSlugthrowerPistolPointBlank', 'steadyingPosition',
  'autofireAssault', 'hobblingStrike', 'momentumStrike', 'pistoleerHoldOut',
  'bowcasterMarksman', 'primeShot', 'cornered', 'artilleryShot',
  'weapon-shift-ranged-as-melee', 'hailfire-pistol-autofire', 'starship-raider',
  'strength-of-the-empire-active', 'praetoria-vonil-mobile-two-handed-lightsaber',
  'disgrace-ambush-target-not-acted', 'silent-takedown', 'gun-club-ranged-as-melee',
  'twin-shot', 'republic-commando-ambush', 'rifle-master-short-range',
  'shellshock-area-unaware', 'invisible-attacker'
]);

const mismatches = [];
const actualExternalWorkflowIds = new Set();
const actualUnsupportedIds = new Set();
const actualRangeOrFlagProbeGapIds = new Set();
let agreedAvailable = 0;
let agreedHiddenOrHiddenLike = 0;
let agreedDisabled = 0;

for (const { itemType, sourceItem, rule } of records) {
  const label = `${itemType}:${sourceItem.name} (${rule.label ?? rule.option ?? rule.id ?? 'unnamed'})`;
  const definition = normalizeAttackOptionRule(sourceItem, rule);
  const rawId = rule.option ?? rule.id ?? rule.key ?? rule.name;
  const legacyId = camelize(rawId);

  const weapon = friendlyWeapon(rule);
  const actorItems = [sourceItem];
  for (const featName of asArray(rule.requiresFeatSelectedChoiceMatch)) {
    // A matching Weapon Focus-shaped feat, its "selected choice" set to the
    // SAME group text friendlyWeapon() put on the weapon, so
    // weaponMatchesGroup() matches it by construction rather than by luck.
    actorItems.push({ id: `choice-${featName}`, name: featName, type: 'feat', system: { selectedChoice: weapon.system.weaponGroup || weapon.name } });
  }
  const actor = { id: 'friendly-actor', name: 'Friendly Actor', type: 'character', items: itemsCollection(actorItems), system: { bab: 10, level: 10, attributes: {}, abilities: {}, skills: {}, derived: {} } };
  if (rule.requiresProficientWeapon === true) actor._unlockGrants = { proficiencies: { weapon: new Set(['pistols', 'rifles']) } };

  // ── Pass A: satisfied context ──
  {
    const context = satisfiedContext(rule);
    const legacyList = CombatOptionResolver.getAttackOptionsWithState(actor, weapon, context);
    const legacyEntry = legacyList.find((o) => o.id === legacyId);
    const legacyState = legacyEntry ? legacyEntry.state : 'not-in-list';

    const newResult = ActionAvailabilityEngine.evaluate(definition, { actor, weapon, ...context });

    if (hasField(rule, EXTERNAL_WORKFLOW_FIELDS) || hasField(rule, UNSUPPORTED_FIELDS)) {
      // Documented, intentional divergence -- new engine is permanently
      // unavailable for these; legacy can show 'available' when the
      // supplied context happens to satisfy the (unevaluated-by-the-new-
      // engine) gate. Assert the EXPECTED shape rather than skip silently.
      if (hasField(rule, EXTERNAL_WORKFLOW_FIELDS)) {
        assert.equal(newResult.state, 'external-workflow', `${label}: expected external-workflow state for a requiresManeuver/requiresOpportunityAttack record`);
        actualExternalWorkflowIds.add(rawId);
      } else {
        assert.equal(newResult.state, 'unsupported', `${label}: expected unsupported state for a requiresSwiftActions record`);
        actualUnsupportedIds.add(rawId);
      }
      continue;
    }

    if (newResult.state === 'available' || newResult.state === 'passive') {
      if (legacyState !== 'available') {
        mismatches.push(`${label} [pass A]: new engine says "${newResult.state}" but legacy says "${legacyState}"`);
      } else {
        agreedAvailable += 1;
      }
    } else if (newResult.state === 'hidden') {
      // Hidden means "structurally wrong" -- legacy must have excluded it
      // from the probed list entirely (never even 'disabled').
      if (legacyState !== 'not-in-list') {
        mismatches.push(`${label} [pass A]: new engine says "hidden" but legacy shows it as "${legacyState}"`);
      } else {
        agreedHiddenOrHiddenLike += 1;
      }
    } else if (newResult.state === 'disabled') {
      if (legacyState !== 'disabled' && legacyState !== 'available') {
        // Some options only have context.aim/charge in DEFAULT_ATTACK_OPTIONS
        // metadata, not the normalizer's requirements tree (e.g. slider
        // bounds) -- treat legacy 'available' as an acceptable agreement
        // upgrade (new engine is the more conservative side here), but a
        // legacy 'not-in-list' for something the new engine says is merely
        // 'disabled' (reachable, just currently blocked) is a real mismatch.
        mismatches.push(`${label} [pass A]: new engine says "disabled" but legacy shows it as "${legacyState}"`);
      } else {
        agreedDisabled += 1;
      }
    }
  }

  // ── Pass B: cold context ──
  if (!hasField(rule, EXTERNAL_WORKFLOW_FIELDS) && !hasField(rule, UNSUPPORTED_FIELDS)) {
    const context = coldContext(rule);
    const legacyList = CombatOptionResolver.getAttackOptionsWithState(actor, weapon, context);
    const legacyEntry = legacyList.find((o) => o.id === legacyId);
    const legacyState = legacyEntry ? legacyEntry.state : 'not-in-list';

    const newResult = ActionAvailabilityEngine.evaluate(definition, { actor, weapon, ...context });

    const structuralOnly = !rule.requiresAim && !rule.requiresCharge && !rule.requiresAutofire
      && !rule.requiresTargetType && !rule.requiresTargetFeat && !rule.requiresTargetTalent && !rule.requiresTargetItem && !rule.requiresTargetText
      && !rule.requiresTargetFlatFooted && !rule.requiresTargetDeniedDexBonus && !rule.requiresOption
      && !rule.requiresRangeBand && !rule.requiresContextFlags;

    if (structuralOnly) {
      // Nothing toggleable was left unmet -- both systems should still
      // show it as available/passive even with a cold context.
      if (newResult.state !== 'available' && newResult.state !== 'passive') {
        mismatches.push(`${label} [pass B, structural-only]: new engine unexpectedly says "${newResult.state}" with no toggleable gates declared`);
      } else if (legacyState !== 'available') {
        mismatches.push(`${label} [pass B, structural-only]: legacy unexpectedly says "${legacyState}" with no toggleable gates declared`);
      }
    } else if (newResult.state === 'disabled') {
      // Known, pre-existing legacy characteristic (not a new-engine bug):
      // CombatOptionResolver.optionAllowedForWeapon() checks
      // requiresRangeBand/requiresContextFlags unconditionally, with no
      // `!probingDiscoveryGates` bypass the way aim/charge/autofire/target/
      // requiresOption get -- so getAttackOptionsWithState()'s own probe
      // pass excludes a rangeBand/contextFlags-gated option entirely
      // whenever the cold context doesn't happen to set that band/flag,
      // making it vanish ('not-in-list') instead of showing 'disabled'
      // with a reason the way every other toggleable gate does. The new
      // engine does not share this probe-design gap and correctly reports
      // 'disabled' (reachable, currently unmet) instead. This is recorded
      // as a documented improvement, not forced to false-agree.
      const hasUnprobedGate = Boolean(rule.requiresRangeBand) || Boolean(rule.requiresContextFlags);
      if (hasUnprobedGate && legacyState === 'not-in-list') {
        actualRangeOrFlagProbeGapIds.add(rawId);
      } else if (legacyState !== 'disabled') {
        mismatches.push(`${label} [pass B]: new engine says "disabled" but legacy shows it as "${legacyState}" with toggleable gates unmet`);
      }
    } else {
      // Anything other than 'available'/'passive' (structural-only branch,
      // already handled above) or 'disabled' here is unexpected and must
      // not be silently ignored -- this exact gap (an uncounted, unasserted
      // 'hidden' result falling through this else-less chain) is how the
      // weaponCapability/autofire structural misclassification bug
      // initially went undetected by this same test.
      mismatches.push(`${label} [pass B]: new engine unexpectedly says "${newResult.state}" (expected 'disabled' or 'available'/'passive') with toggleable gates unmet in a cold context`);
    }
  }

  // ── Pass C: hostile weapon -- proves the 'hidden' path is actually
  // exercised, not just assumed. Every non-toggleable gate satisfied
  // (target/option/range/flags all still supplied), but the weapon itself
  // deliberately does NOT match any structural requirement this record
  // declares (opposite attack type, no matching group/text/damage-type,
  // not unarmed/vehicle/area). A record with no structural gate at all has
  // nothing for this pass to prove and is skipped. ──
  {
    const declaresAttackType = rule.requiresAttackType && String(rule.requiresAttackType).toLowerCase() !== 'any';
    const structuralFields = ['requiresWeaponGroups', 'requiresWeaponText', 'requiresUnarmed', 'requiresVehicleWeapon', 'requiresDamageType', 'requiresAreaAttack'];
    const hasStructuralField = declaresAttackType || structuralFields.some((f) => rule[f]);
    if (hasStructuralField && !hasField(rule, EXTERNAL_WORKFLOW_FIELDS) && !hasField(rule, UNSUPPORTED_FIELDS)) {
      const hostileWeapon = { id: 'hostile-weapon', name: 'Generic Hostile Weapon', type: 'weapon', system: { weaponGroup: '', weaponType: '', group: '', category: '', damageType: '' } };
      const context = {
        ...satisfiedContext(rule),
        attackType: declaresAttackType ? (String(rule.requiresAttackType).toLowerCase() === 'melee' ? 'ranged' : 'melee') : undefined,
        unarmed: false, vehicleWeapon: false, isVehicleWeapon: false, isAreaAttack: false, areaAttack: false
      };
      const legacyList = CombatOptionResolver.getAttackOptionsWithState(actor, hostileWeapon, context);
      const legacyEntry = legacyList.find((o) => o.id === legacyId);
      const legacyState = legacyEntry ? legacyEntry.state : 'not-in-list';

      const newResult = ActionAvailabilityEngine.evaluate(definition, { actor, weapon: hostileWeapon, ...context });

      if (newResult.state !== 'hidden') {
        mismatches.push(`${label} [pass C]: new engine unexpectedly says "${newResult.state}" for a weapon that matches none of this record's structural requirements`);
      } else if (legacyState !== 'not-in-list') {
        mismatches.push(`${label} [pass C]: new engine correctly says "hidden" but legacy still shows it as "${legacyState}" for a structurally mismatched weapon`);
      } else {
        agreedHiddenOrHiddenLike += 1;
      }
    }
  }
}

if (mismatches.length) {
  console.log(`\n${mismatches.length} reconciliation mismatch(es) out of ${records.length} records:`);
  for (const m of mismatches) console.log(`  - ${m}`);
}

assert.equal(mismatches.length, 0, `${mismatches.length} of ${records.length} records disagree between CombatOptionResolver and ActionAvailabilityEngine presentation (see console output above) -- Action Authority must not replace live presentation until this is zero`);

function assertExactIdSet(actual, expected, label) {
  const missing = [...expected].filter((id) => !actual.has(id));
  const extra = [...actual].filter((id) => !expected.has(id));
  assert.deepEqual(
    { missing, extra },
    { missing: [], extra: [] },
    `${label}: actual ID set must exactly match the pinned expected set (missing: [${missing.join(', ')}], unexpected extra: [${extra.join(', ')}]) -- update the pinned set in this test only after consciously re-verifying each changed record's classification`
  );
}
assertExactIdSet(actualExternalWorkflowIds, EXPECTED_EXTERNAL_WORKFLOW_IDS, 'external-workflow divergence');
assertExactIdSet(actualUnsupportedIds, EXPECTED_UNSUPPORTED_IDS, 'unsupported divergence');
assertExactIdSet(actualRangeOrFlagProbeGapIds, EXPECTED_RANGE_OR_FLAG_PROBE_GAP_IDS, 'legacy rangeBand/contextFlags probe-gap divergence');

console.log(`action-authority-136-record-reconciliation: ${records.length} records reconciled, 0 mismatches (${agreedAvailable} agreed-available, ${agreedHiddenOrHiddenLike} agreed-hidden, ${agreedDisabled} agreed-disabled, ${actualExternalWorkflowIds.size} pinned external-workflow divergences, ${actualUnsupportedIds.size} pinned unsupported divergences, ${actualRangeOrFlagProbeGapIds.size} pinned legacy probe-gap divergences)`);
