// Wave 6A probe (test-only): Improvised Weapon Mastery (Unknown Regions p.27). Printed: improvised weapons count as simple weapons (no penalty, usable with
// simple-weapon feats and talents) and deal an additional 1d6 damage on a hit. Prerequisite: Weapon Proficiency (simple weapons).
// The pack record declares only a `grants` weapon proficiency "improvised"; the treat-as-simple override and the +1d6 hit rider are injected at createItem by
// unknown-regions-weapon-feat-normalization-hooks.js. This probe pins what the hook writes (so a change is noticed) and records the carrier split.
// It does NOT certify the feat: no combat-resolution assertion is made here (see docs/audits/wave6a-f03-f09-armor-defense-audit-2026-12-15.md, 2.4).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader(); installFoundryShimGlobals();

const handlers = {};
globalThis.Hooks = { on: (name, fn) => { handlers[name] = fn; }, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), user: { id: 'u1', isGM: true } };
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { registerUnknownRegionsWeaponFeatNormalizationHooks } = await import('/systems/foundryvtt-swse/scripts/engine/feats/unknown-regions-weapon-feat-normalization-hooks.js');

const pack = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const rec = pack.find((d) => d.name === 'Improvised Weapon Mastery');
const am = rec.system.abilityMeta;
assert.deepEqual(am.grants.map((g) => [g.category, g.proficiencyType, g.proficiencies]), [['PROFICIENCY', 'weapon', ['improvised']]], 'pack declares only the proficiency grant');
assert.equal(am.rules, undefined, 'pack declares no rules: the +1d6 and the treat-as-simple override are hook-injected');

const calls = [];
const original = ActorEngine.updateEmbeddedDocuments;
ActorEngine.updateEmbeddedDocuments = async (actor, type, updates, opts) => { calls.push({ actor, type, updates, opts }); return updates; };
try {
  registerUnknownRegionsWeaponFeatNormalizationHooks();
  const item = { id: 'iwm1', type: 'feat', name: 'Improvised Weapon Mastery', actor: { id: 'a1' }, system: JSON.parse(JSON.stringify(rec.system)) };
  assert.equal(await handlers.createItem(item, {}, 'u1'), true, 'createItem normalizes the feat');
  const patch = calls[0].updates[0];
  const rules = patch['system.abilityMeta.rules'];
  const override = rules.find((r) => r.type === 'WEAPON_PROPERTY_OVERRIDE');
  assert.deepEqual([override.property, override.value, override.requiresWeaponText], ['proficiency', 'simple', ['improvised']], 'improvised weapons treated as simple weapons');
  const rider = rules.find((r) => r.type === 'HIT_RIDER');
  assert.deepEqual([rider.targetEffectsOnHit[0].type, rider.targetEffectsOnHit[0].dice, rider.requiresWeaponText], ['extra-damage-dice', '1d6', ['improvised']], '+1d6 on a hit with an improvised weapon');
  assert.equal(rules.length, 2, 'exactly the two printed benefits, no more');
  assert.equal(calls[0].opts.swseUnknownRegionsWeaponNormalization, true, 'the re-entry guard flag is set');

  // Idempotent: the same record (rules already present) writes nothing more.
  const already = { ...item, system: { ...item.system, executionModel: 'PASSIVE', subType: 'STATE', abilityMeta: { ...am, mechanicsMode: 'weapon_hit_rider', applicationScope: 'weapon_attack_resolution', staticSheetPolicy: 'include', rules } } };
  calls.length = 0;
  await handlers.createItem(already, {}, 'u1');
  assert.equal(calls.length, 0, 'no duplicate rule injection when the rules already exist');
  // Another feat is untouched.
  assert.equal(await handlers.createItem({ ...item, name: 'Dodge' }, {}, 'u1'), false, 'other feats are not normalized by this hook');
} finally { ActorEngine.updateEmbeddedDocuments = original; }
console.log('wave6a Improvised Weapon Mastery probe OK');
