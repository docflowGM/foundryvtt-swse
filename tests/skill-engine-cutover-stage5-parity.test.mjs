// Skill Engine hard cutover, stage 5: unique behavior of the retired, never-registered skill patches now lives in the Skill Engine and in
// canonical data. Each check runs the real pack record through the live SkillFeatResolver. The four talent records are Talent
// Certification Amendment 01 (owner decision 2026-12-08, Option A).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.ui = globalThis.ui ?? { notifications: { warn: () => {}, info: () => {}, error: () => {} } };

let checks = 0;
const ok = (name) => { checks++; console.log(`ok - ${name}`); };
const root = new URL('../', import.meta.url);
const packRecord = (pack, name) => {
  const line = fs.readFileSync(new URL(`packs/${pack}`, root), 'utf8').split('\n').find(l => l && JSON.parse(l).name === name);
  assert.ok(line, `${pack}: ${name} present`);
  return JSON.parse(line);
};
const asItem = (doc) => ({ id: doc._id, name: doc.name, type: doc.type, system: doc.system });
const actorWith = (docs, skills = {}) => ({ id: 'a1', name: 'Tester', items: docs.map(asItem), system: { derived: { skills } }, getFlag: () => ({}) });

const { SkillFeatResolver } = await import('../scripts/engine/skills/skill-feat-resolver.js');

// 1. Must-accept talent rerolls: Expert Rider (Ride), Acute Senses (Perception), Jury-Rigger (Mechanics, jury-rig application only)
{
  const rider = actorWith([packRecord('talents.db', 'Expert Rider')]);
  const [r] = SkillFeatResolver.getSkillRerollOptions(rider, 'ride');
  assert.equal(r?.sourceName, 'Expert Rider'); assert.equal(r.outcome, 'keepSecond');
  assert.deepEqual(SkillFeatResolver.getSkillRerollOptions(rider, 'perception'), []);

  const senses = actorWith([packRecord('talents.db', 'Acute Senses')]);
  const [s] = SkillFeatResolver.getSkillRerollOptions(senses, 'perception');
  assert.equal(s?.sourceName, 'Acute Senses'); assert.equal(s.outcome, 'keepSecond');
  // owner ruling on SKL-CUT-RD-003: the Core Rulebook text is the authority; the Use Computer extension is not granted
  assert.deepEqual(SkillFeatResolver.getSkillRerollOptions(senses, 'useComputer'), []);

  const rigger = actorWith([packRecord('talents.db', 'Jury-Rigger')]);
  const jury = { label: 'Jury-rig (trained, temporary repair)', skillKey: 'mechanics' };
  const [j] = SkillFeatResolver.getSkillRerollOptions(rigger, 'mechanics', { skillUse: jury });
  assert.equal(j?.sourceName, 'Jury-Rigger'); assert.equal(j.outcome, 'keepSecond');
  assert.deepEqual(SkillFeatResolver.getSkillRerollOptions(rigger, 'mechanics', { skillUse: { label: 'Disable Device', skillKey: 'mechanics' } }), []);
  assert.deepEqual(SkillFeatResolver.getSkillRerollOptions(rigger, 'mechanics'), []);
  const [button] = SkillFeatResolver.toRerollChatOptions(rigger, [j], { total: 12, formula: '1d20 + 5' });
  assert.equal(button.outcomeLabel, 'Must accept reroll');
  for (const name of ['Expert Rider', 'Acute Senses', 'Jury-Rigger', 'Hyperspace Savant'])
    assert.equal(packRecord('talents.db', name).system.abilityMeta.skillRules, undefined, `${name}: dormant skillRules replaced (TCA-01)`);
  ok('Expert Rider / Acute Senses / Jury-Rigger: must-accept rerolls on the printed skill (and application) only');
}

// 2. Recall: once per day, a trained Knowledge check, keep the better result; the daily limit is labelled for the table, never claimed
{
  const recall = packRecord('feats.db', 'Recall');
  const trained = actorWith([recall], { knowledgeGalacticLore: { trained: true }, knowledgeTactics: { trained: false } });
  const [o] = SkillFeatResolver.getSkillRerollOptions(trained, 'knowledgeGalacticLore');
  assert.equal(o?.sourceName, 'Recall'); assert.equal(o.outcome, 'keepBetter'); assert.equal(o.oncePer, 'day');
  assert.deepEqual(SkillFeatResolver.getSkillRerollOptions(trained, 'knowledgeTactics'), [], 'untrained Knowledge skill: no Recall');
  assert.deepEqual(SkillFeatResolver.getSkillRerollOptions(trained, 'perception'), [], 'not a Knowledge skill');
  const [button] = SkillFeatResolver.toRerollChatOptions(trained, [o], { total: 14, formula: '1d20 + 7' });
  assert.equal(button.label, 'Recall (once per day: track at the table)');
  assert.equal(button.outcomeLabel, 'Keep better result');
  // the generated production record carries the rule (canonical SSOT -> generator -> pack)
  const canonical = JSON.parse(fs.readFileSync(new URL('data/canonical/feats.json', root), 'utf8'))
    .identities.find(i => i.canonicalId === recall._id);
  assert.deepEqual(canonical.production.legacySystemCapture.abilityMeta, recall.system.abilityMeta);
  ok('Recall: trained-Knowledge keep-better reroll; the once-per-day limit is labelled for the table');
}

// 3. Hyperspace Savant: Pilot substitutes for Use Computer to astrogate or operate sensors, only while declared pilot of the vehicle
{
  const savant = actorWith([packRecord('talents.db', 'Hyperspace Savant')]);
  const astrogate = { label: 'Astrogate (plot hyperspace route)', skillKey: 'useComputer' };
  assert.equal(SkillFeatResolver.resolveSkillUseSubstitution(savant, astrogate, 'useComputer', {}), null, 'no declaration: no substitution');
  const sub = SkillFeatResolver.resolveSkillUseSubstitution(savant, astrogate, 'useComputer', { contextFlags: ['pilotOfVehicle'] });
  assert.equal(sub?.skillKey, 'pilot'); assert.equal(sub.sourceName, 'Hyperspace Savant'); assert.equal(sub.originalSkillKey, 'useComputer');
  const sensors = { label: 'Use Sensors', skillKey: 'useComputer' };
  assert.equal(SkillFeatResolver.resolveSkillUseSubstitution(savant, sensors, 'useComputer', { contextFlags: ['pilotOfVehicle'] })?.skillKey, 'pilot');
  const hack = { label: 'Improve Access', skillKey: 'useComputer' };
  assert.equal(SkillFeatResolver.resolveSkillUseSubstitution(savant, hack, 'useComputer', { contextFlags: ['pilotOfVehicle'] }), null);
  ok('Hyperspace Savant: declared-context Pilot substitution for astrogation and sensors only');
}

// 4. Force Point die upgrade (relocated from rebellion-species-skill-feat-runtime-patches.js): the largest upgrade wins; context gates apply
{
  const feat = (name, rule) => ({ _id: name, name, type: 'feat', system: { abilityMeta: { rules: [rule] } } });
  const actor = actorWith([
    feat('Small', { type: 'SKILL_FORCE_POINT_DIE_UPGRADE', skillKey: 'survival', dieUpgradeSteps: 1 }),
    feat('Large', { type: 'SKILL_FORCE_POINT_DIE_UPGRADE', skillKey: 'survival', dieUpgradeSteps: 2, requiresContext: { tracking: true } }),
  ]);
  assert.equal(SkillFeatResolver.getForcePointDieUpgrade(actor, 'survival', {}).steps, 1);
  assert.equal(SkillFeatResolver.getForcePointDieUpgrade(actor, 'survival', { tracking: true }).steps, 2);
  assert.equal(SkillFeatResolver.getForcePointDieUpgrade(actor, 'perception', { tracking: true }), null);
  const skills = fs.readFileSync(new URL('scripts/rolls/skills.js', root), 'utf8');
  assert.match(skills, /SkillFeatResolver\.getForcePointDieUpgrade\(/);
  assert.doesNotMatch(skills, /RebellionSpeciesSkillFeatRuntime/);
  ok('Force Point die upgrade: one resolver method; largest step; context gated');
}

// 5. Area-attack cover damage negation (relocated into its only consumer, damage-packet-builder.js)
{
  const { resolveAreaAttackCoverDamageDisposition } = await import('../scripts/engine/combat/damage-packet-builder.js');
  const actor = { items: [{ id: 'f1', name: 'Cover Feat', type: 'feat', system: { abilityMeta: { rules: [{ type: 'AREA_ATTACK_COVER_DAMAGE_NEGATION', requiresCover: true, appliesToAreaAttacks: true }] } } }] };
  const negated = resolveAreaAttackCoverDamageDisposition(actor, { areaAttack: true, cover: 'cover' });
  assert.equal(negated?.damageAllowed, false); assert.equal(negated.multiplier, 0); assert.equal(negated.source, 'Cover Feat');
  assert.equal(resolveAreaAttackCoverDamageDisposition(actor, { areaAttack: true }), null, 'no cover');
  assert.equal(resolveAreaAttackCoverDamageDisposition(actor, { cover: 'cover' }), null, 'not an area attack');
  assert.equal(resolveAreaAttackCoverDamageDisposition({ items: [] }, { areaAttack: true, cover: true }), null, 'no rule');
  ok('Area-attack cover negation: owned by the damage packet builder; unchanged gates');
}

// 6. The retired rebellion patch is gone and nothing imports or registers it
{
  assert.equal(fs.existsSync(new URL('scripts/engine/feats/rebellion-species-skill-feat-runtime-patches.js', root)), false);
  const register = fs.readFileSync(new URL('scripts/engine/feats/register-feat-runtime.js', root), 'utf8');
  assert.doesNotMatch(register, /SkillFeatRuntimePatches|SkillFeatNormalizationHooks|RebellionSpeciesSkillFeat/);
  ok('retired rebellion skill patch deleted; no skill patch is registered');
}

// 7. Stage 5b: the four Force Point die-upgrade feats carry the certified "two steps" (Rebellion Era Campaign Guide pp.34-35) in the
//    one shape the resolver reads. The previous FORCE_POINT_DIE_STEP / resourceRules SKILL_FORCE_POINT_DIE_SIZE shapes had no reader.
{
  for (const [name, skill] of [['Nature Specialist', 'knowledgeLifeSciences'], ['Sharp Senses', 'perception'], ['Master Tracker', 'survival'], ['Imperceptible Liar', 'deception']]) {
    const doc = packRecord('feats.db', name);
    const actor = actorWith([doc]);
    const up = SkillFeatResolver.getForcePointDieUpgrade(actor, skill, {});
    assert.equal(up?.steps, 2, `${name}: two die steps on ${skill}`);
    assert.equal(up.source, name);
    assert.equal(SkillFeatResolver.getForcePointDieUpgrade(actor, skill === 'perception' ? 'stealth' : 'perception', {}), null, `${name}: no other skill`);
    const rules = doc.system.abilityMeta?.rules ?? [];
    assert.ok(!rules.some(r => r?.type === 'FORCE_POINT_DIE_STEP'), `${name}: no unread FORCE_POINT_DIE_STEP shape`);
    assert.equal(doc.system.abilityMeta?.resourceRules?.forcePoints?.type, undefined, `${name}: no unread resourceRules die-size shape`);
  }
  ok('Force Point die-upgrade feats: two steps, one shape, read by the resolver');
}

// 8. Stage 5b: the remaining never-registered skill feat modules are retired and nothing imports them
{
  const retired = [
    'scripts/engine/feats/skill-feat-runtime-patches.js',
    'scripts/engine/feats/skill-feat-normalization-hooks.js',
    'scripts/engine/feats/skill-feat-expanded-normalization-hooks.js',
    'scripts/engine/feats/skill-feat-expanded-addendum-normalization-hooks.js',
    'scripts/engine/feats/rebellion-species-skill-feat-normalization-hooks.js',
    'scripts/engine/skills/skill-feat-rule-resolver.js',
    'scripts/engine/skills/extra-skill-use-registry.js',
    'scripts/rolls/skills-reference.js', // an unimported second skill calculator and roller, not a reference
  ];
  for (const rel of retired) assert.equal(fs.existsSync(new URL(rel, root)), false, `${rel} retired`);
  const walk = (dir) => fs.readdirSync(new URL(dir, root), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${dir}${e.name}/`) : e.name.endsWith('.js') ? [`${dir}${e.name}`] : []);
  const importers = walk('scripts/').filter(rel => /from\s+["'][^"']*(skill-feat-runtime-patches|skill-feat-(expanded-(addendum-)?)?normalization-hooks|rebellion-species-skill-feat-normalization-hooks|skill-feat-rule-resolver|engine\/skills\/extra-skill-use-registry|rolls\/skills-reference)\.js["']|import\(\s*["'][^"']*(skill-feat-rule-resolver|skill-feat-runtime-patches)/.test(fs.readFileSync(new URL(rel, root), 'utf8')));
  assert.deepEqual(importers, []);
  ok('retired skill feat modules deleted; no importer remains');
}

console.log(`skill engine cutover stage 5 parity: ${checks} checks passed`);
