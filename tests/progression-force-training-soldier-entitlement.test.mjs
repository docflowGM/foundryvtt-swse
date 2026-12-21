/**
 * Force Training Soldier regression matrix (offline; production resolver, nothing here is FOUNDRY_TESTED).
 *
 * Drives the REAL entitlement authority the Force Power step and ActiveStepComputer use
 * (force-suite-resolution.resolveForcePowerEntitlements + FeatGrantEntitlementResolver + the registered
 * Jedi Heritage runtime patch) against a real ProgressionSession and class data from packs/classes.db.
 * No formula is re-implemented here: expected numbers are the printed Force Training benefit
 * (packs/feats.db: "1 + your Wisdom modifier (Minimum 1)", repeatable, each instance adds new powers).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
const SETTINGS = { forceTrainingAttribute: 'wisdom', forceSensitivityGrantsForcePower: false };
installFoundryShimGlobals({ game: { user: { isGM: true, id: 'gm' }, settings: { get: (_m, key) => SETTINGS[key], set: () => {} } } });
globalThis.window = globalThis;
globalThis.document ??= { addEventListener() {}, createElement: () => ({ style: {}, classList: { add() {} } }) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
class AppV2 { static DEFAULT_OPTIONS = {}; static PARTS = {}; }
globalThis.foundry.applications = { api: { ApplicationV2: AppV2, HandlebarsApplicationMixin: (B) => class extends B {}, DialogV2: class {}, DocumentSheetV2: class {} }, sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} }, ux: {}, handlebars: {} };
for (const l of ['log', 'info', 'debug', 'warn', 'error']) console[l] = () => {};

const { character, item } = await import('./helpers/recon-fixture.mjs'); // seeds ClassesDB from packs/classes.db
const { ClassesDB } = await import('/systems/foundryvtt-swse/scripts/data/classes-db.js');
const { ProgressionSession } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/progression-session.js');
const { resolveForcePowerEntitlements, resolveTelekineticProdigyBonusSlots } = await import('/systems/foundryvtt-swse/scripts/engine/progression/utils/force-suite-resolution.js');
const { registerForceTrainingEntitlementRuntimePatches } = await import('/systems/foundryvtt-swse/scripts/engine/feats/force-training-entitlement-runtime-patches.js');
registerForceTrainingEntitlementRuntimePatches(); // production registers this at init (register-feat-runtime.js)

const classSelection = (name) => { const c = [...ClassesDB.classes.values()].find((x) => x.name === name); assert.ok(c, `class ${name}`); return { id: c.id, name: c.name, system: c.system ?? {} }; };
const attrs = (wis) => ({ str: { base: 14 }, dex: { base: 12 }, con: { base: 12 }, int: { base: 10 }, wis: { base: wis }, cha: { base: 10 } });
const ft = () => ({ name: 'Force Training', id: 'force-training', sourceType: 'pending' });
const fs = () => ({ name: 'Force Sensitivity', id: 'force-sensitivity', sourceType: 'pending' });

function chargen({ wis = 14, feats = [], forcePowers = [], talents = [] } = {}) {
  const actor = { id: 'pc-new', name: 'New Soldier', type: 'character', items: [], flags: {}, system: { level: 0, attributes: attrs(wis) } };
  const s = new ProgressionSession({ actor, mode: 'chargen', subtype: 'actor' });
  s.draftSelections = { ...s.draftSelections, class: classSelection('Soldier'), feats, forcePowers, talents };
  return { actor, session: s };
}
function levelup({ classes = [['Soldier', 3]], ownedItems = [], wis = 14, feats = [], forcePowers = [], talents = [], nextClass = 'Soldier' } = {}) {
  const actor = character({ classes, items: ownedItems });
  actor.system.attributes = attrs(wis);
  actor.system.progression = { ...(actor.system.progression || {}), chargenComplete: true };
  const s = new ProgressionSession({ actor, mode: 'levelup', subtype: 'actor' });
  s.draftSelections = { ...s.draftSelections, class: classSelection(nextClass), feats, forcePowers, talents };
  return { actor, session: s };
}
const resolve = async ({ actor, session }) => resolveForcePowerEntitlements(session, actor);

// A. Ordinary Soldier: zero is a valid, verified result, not a hydration failure.
test('A. ordinary Soldier has zero Force Power entitlement, reported as a valid zero', async () => {
  const r = await resolve(chargen());
  assert.equal(r.total, 0);
  assert.equal(r.remaining, 0);
  assert.notEqual(r.source, 'error', 'a zero entitlement is not an engine failure');
  assert.equal(r.diagnostics.classResolution?.success, true, 'the Soldier class resolved');
});

// B. Force Sensitivity alone unlocks the suite but grants no Force Training slots (setting off by default).
test('B. Soldier with Force Sensitivity only has no Force Power slots', async () => {
  const r = await resolve(chargen({ feats: [fs()] }));
  assert.equal(r.total, 0);
  assert.equal(r.diagnostics.forceSensitivityAccess?.pendingFeat, true, 'the pending Force Sensitivity feat was seen');
  assert.equal(r.diagnostics.forceSensitivityAccess?.grantsPower, false);
});

// C. Legal Force Sensitivity + Force Training: 1 + WIS modifier (minimum 1) from the configured ability.
test('C. Soldier with Force Sensitivity and Force Training gets 1 + WIS modifier', async () => {
  for (const [wis, expected] of [[14, 3], [10, 1], [8, 1], [18, 5]]) {
    const r = await resolve(chargen({ wis, feats: [fs(), ft()] }));
    assert.equal(r.total, expected, `WIS ${wis} -> ${expected}`);
  }
  // The class is irrelevant to the formula: no Jedi assumption.
  const jedi = chargen({ wis: 14, feats: [ft()] }); jedi.session.draftSelections.class = classSelection('Jedi');
  assert.equal((await resolve(jedi)).total, 3);
});

test('C2. the configured Force Training ability is honoured (CHA house setting)', async () => {
  SETTINGS.forceTrainingAttribute = 'charisma';
  try {
    const c = chargen({ wis: 8, feats: [fs(), ft()] }); c.actor.system.attributes.cha = { base: 16 };
    assert.equal((await resolve(c)).total, 4, '1 + CHA +3');
  } finally { SETTINGS.forceTrainingAttribute = 'wisdom'; }
});

// D. The resolver counts the Force Training it is shown; legality belongs to the acquisition authority (AbilityEngine).
// PG-RD-002 owner ruling 2026-12-21 (Core Rulebook p. 85): Force Training requires Force Sensitivity AND trained Use the Force.
// Both evaluation paths are pinned: the compiled canonical-index entry (item carries its compendium UUID) and the canonical text.
test('D. Force Training requires Force Sensitivity and trained Use the Force (PG-RD-002)', async () => {
  const { AbilityEngine } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/AbilityEngine.js');
  const nodeFs = await import('node:fs');
  const record = nodeFs.readFileSync(new URL('../packs/feats.db', import.meta.url), 'utf8').split(/\r?\n/).filter(Boolean).map(JSON.parse).find((d) => d.name === 'Force Training');
  assert.ok(record, 'Force Training in packs/feats.db');
  const docs = {
    compiled: { ...record, uuid: `Compendium.foundryvtt-swse.feats.Item.${record._id}` },
    text: { name: record.name, type: 'feat', system: { prerequisite: record.system.prerequisite } },
  };
  let n = 0;
  const actor = ({ fs: hasFs, trained }) => {
    const a = chargen().actor;
    return { ...a, id: `soldier-d-${++n}`, items: hasFs ? [item('feat', 'Force Sensitivity')] : [], system: { ...a.system, skills: trained ? { useTheForce: { trained: true } } : {} } };
  };
  for (const [path, doc] of Object.entries(docs)) {
    const check = (o) => AbilityEngine.evaluateAcquisition(actor(o), doc, {});
    const neither = check({ fs: false, trained: false });
    const fsOnly = check({ fs: true, trained: false });
    const trainedOnly = check({ fs: false, trained: true });
    const both = check({ fs: true, trained: true });
    assert.equal(neither.legal, false, `${path}: neither`);
    assert.equal(fsOnly.legal, false, `${path}: Force Sensitivity without trained Use the Force is refused`);
    assert.ok(fsOnly.missingPrereqs.some((m) => /use the force/i.test(m)), `${path}: refused for the missing skill (${fsOnly.missingPrereqs})`);
    assert.equal(trainedOnly.legal, false, `${path}: trained Use the Force without Force Sensitivity is refused`);
    assert.ok(trainedOnly.missingPrereqs.some((m) => /force sensitiv/i.test(m)), `${path}: refused for the missing feat (${trainedOnly.missingPrereqs})`);
    assert.equal(both.legal, true, `${path}: both prerequisites met (${both.missingPrereqs})`);
  }
});

// E. Repeated Force Training: each lawful instance contributes its own packet.
test('E. repeated Force Training adds one packet per instance and never double-counts session views', async () => {
  const twice = chargen({ wis: 14, feats: [fs(), { ...ft(), id: 'ft-1' }, { ...ft(), id: 'ft-2' }] });
  assert.equal((await resolve(twice)).total, 6, '2 x (1 + 2)');
  // Level-up: the actor already owns Force Training; taking it again grants one new packet for THIS event only.
  const owned = [item('feat', 'Force Sensitivity'), item('feat', 'Force Training'), item('force-power', 'Move Object'), item('force-power', 'Surge'), item('force-power', 'Mind Trick')];
  const lu = levelup({ classes: [['Soldier', 2]], ownedItems: owned, wis: 14, feats: [{ ...ft(), id: 'ft-2' }] });
  assert.equal((await resolve(lu)).total, 3, 'current event: one new packet; owned powers and the first packet are not re-granted');
});

// F. Existing Force user levelling without Force Training: owned powers are kept and no free selections appear.
test('F. existing Force user levelling without new Force Training gets no free picks', async () => {
  const owned = [item('feat', 'Force Sensitivity'), item('feat', 'Force Training'), item('force-power', 'Move Object'), item('force-power', 'Surge')];
  const lu = levelup({ classes: [['Soldier', 2]], ownedItems: owned, wis: 14, feats: [{ name: 'Toughness', id: 'toughness' }] });
  const r = await resolve(lu);
  assert.equal(r.total, 0, 'no current-event entitlement');
  assert.equal(lu.actor.items.filter((i) => i.type === 'force-power').length, 2, 'owned powers untouched');
  // Jedi 3 legacy class data may carry force_power_grants; the resolver ignores it (Force Powers come from Force Training).
  const jedi = levelup({ classes: [['Jedi', 2]], ownedItems: owned, wis: 14, nextClass: 'Jedi' });
  assert.equal((await resolve(jedi)).total, 0);
});

// G. Telekinetic Prodigy: one current-event bonus slot only when its trigger holds.
test('G. Telekinetic Prodigy bonus slot follows its trigger conditions', async () => {
  const noTrigger = chargen({ wis: 14, feats: [fs(), ft()], talents: [{ name: 'Telekinetic Prodigy' }], forcePowers: [{ id: 'surge', name: 'Surge', count: 1 }] });
  assert.equal(resolveTelekineticProdigyBonusSlots(noTrigger.session, noTrigger.actor).slots, 0, 'no Move Object this event');
  const trigger = chargen({ wis: 14, feats: [fs(), ft()], talents: [{ name: 'Telekinetic Prodigy' }], forcePowers: [{ id: 'move-object', name: 'Move Object', count: 1 }] });
  assert.equal(resolveTelekineticProdigyBonusSlots(trigger.session, trigger.actor).slots, 1);
  const noTalent = chargen({ wis: 14, feats: [fs(), ft()], forcePowers: [{ id: 'move-object', name: 'Move Object', count: 1 }] });
  assert.equal(resolveTelekineticProdigyBonusSlots(noTalent.session, noTalent.actor).slots, 0, 'no talent, no slot');
  // The bonus slot is separate from, and does not raise, the Force Training total.
  assert.equal((await resolve(trigger)).total, 3);
});

// Production-shaped inputs: the Attribute step's draft record (chargen) and Foundry's derived modifier (level-up actor).
test('C3. chargen reads the Attribute step draft; level-up reads the derived modifier', async () => {
  const c = chargen({ wis: 10, feats: [fs(), ft()] });
  c.session.draftSelections.attributes = { values: { wis: 16 }, finalValues: { wis: 16 }, modifiers: { wis: 3 } };
  const rc = await resolve(c);
  assert.equal(rc.total, 4, 'draft WIS 16 (+3), not the blank actor');
  assert.match(rc.reasons.join(' '), /WIS \+3 \+ 1 = 4/, 'the player-facing formula shows the same modifier');

  const owned = [item('feat', 'Force Sensitivity')];
  const lu = levelup({ classes: [['Soldier', 2]], ownedItems: owned, wis: 10, feats: [ft()] });
  lu.actor.system.derived = { attributes: { wis: { mod: 2 } } };
  assert.equal((await resolve(lu)).total, 3);
});

// Regression: a missing draft score (null) was read as a score of 0 (Number(null) === 0), giving WIS -5 and collapsing
// Force Training to its minimum of 1 whenever no derived modifier existed.
test('C4. a missing draft attribute record is not read as a score of 0', async () => {
  const { FeatGrantEntitlementResolver } = await import('/systems/foundryvtt-swse/scripts/engine/progression/feats/feat-grant-entitlement-resolver.js');
  const c = chargen({ wis: 16 });
  assert.equal(c.session.draftSelections.attributes, null, 'no Attribute step record yet');
  assert.equal(FeatGrantEntitlementResolver.getAbilityModifier(c.actor, 'wis', c.session), 3);
  assert.equal(FeatGrantEntitlementResolver.getForceTrainingSlotsPerInstance(c.actor, c.session), 4);
});

test('E2. the same Force Training seen through a feat entry and its pending-entitlement record counts once', async () => {
  const c = chargen({ wis: 14, feats: [fs(), ft()] });
  c.session.draftSelections.pendingEntitlements = [{ type: 'force_power_pick', source: { featName: 'Force Training', featId: 'force-training', count: 1 } }];
  assert.equal((await resolve(c)).total, 3);
});
