// Riflemaster (Galaxy at War p.25) — already-owned feats carrying the OLD persisted (ungated) hook rules (owner review of PR #1217, 2026-12-14).
// createItem/updateItem never fire for items an actor already owns, so the world-load pass (normalizeOwnedRiflemasterFeats, active GM only) brings
// them to the four-rule gated state through the same idempotent normalizeRiflemaster / ActorEngine path. Before: unproficient leakage is demonstrated.
import assert from 'node:assert/strict';
const P = await import('./helpers/feat-v2-probes.mjs');
const rt = await import('/systems/foundryvtt-swse/scripts/items/weapon-runtime/index.js');
const { registry } = await import('./helpers/weapon-runtime-fixture.mjs');
rt.setSharedWeaponAuthorityRegistry(registry);
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null, user: { id: 'me', isGM: true }, actors: [] };
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const H = await import('/systems/foundryvtt-swse/scripts/engine/feats/riflemaster-normalization-hooks.js');
const { registerRiflemasterRuntimePatches } = await import('/systems/foundryvtt-swse/scripts/engine/feats/riflemaster-runtime-patches.js');
registerRiflemasterRuntimePatches();

let updates = [];
let target = null;
ActorEngine.updateEmbeddedDocuments = async (_actor, _type, ups, opts) => {
  for (const u of ups) {
    updates.push({ source: opts?.source, keys: Object.keys(u).filter((k) => k !== '_id') });
    for (const [k, v] of Object.entries(u)) {
      if (!k.startsWith('system.')) continue;
      const parts = k.slice(7).split('.'); let o = target.system;
      while (parts.length > 1) { const p = parts.shift(); o = o[p] ??= {}; }
      o[parts[0]] = JSON.parse(JSON.stringify(v));
    }
  }
  return [];
};

const canon = (key, name) => ({ id: `w-${key}`, name, type: 'weapon', flags: { 'foundryvtt-swse': { canonicalWeapon: { identityKey: key } } }, system: { weaponCategory: 'ranged', attackType: 'ranged' } });
const BC = canon('weapon-blaster-carbine', 'Blaster Carbine'), BR = canon('weapon-blaster-rifle', 'Blaster Rifle');
const HBR = canon('weapon-heavy-blaster-rifle', 'Heavy Blaster Rifle'), LRB = canon('weapon-light-repeating-blaster', 'Light Repeating Blaster');
const mods = (a, w, c = {}) => P.CombatOptionResolver.collectAttackModifiers(a, w, c);
const accurate = (r) => JSON.stringify(r).includes('Riflemaster: Blaster Rifle gains Accurate');

// The rule list a character persisted BEFORE this correction (hook output with no requiresProficientWeapon).
const ownedFeat = (rules) => { const f = P.packFeat('Riflemaster'); f.id = 'RM1'; f._id = 'RM1'; f.type = 'feat'; f.system.abilityMeta.rules = rules; return f; };
const withActor = (feat, { rifles = false } = {}) => {
  const a = P.makeActor({ feats: [feat] }); a.system.level = 6; a.system.heroicLevel = 6;
  if (rifles) a._unlockGrants = { proficiencies: { weapon: new Set(['rifles']) } };
  // the owning actor's item list holds THE feat object (what the hooks/world pass iterate and update)
  a.items = [feat, ...Array.from(a.items ?? []).filter((i) => i?.name !== 'Riflemaster')];
  feat.actor = a; feat.parent = a; return a;
};
// recover the exact current normalized rule set by normalizing an empty feat
{ const f = ownedFeat([]); target = f; withActor(f); updates = []; await H.normalizeRiflemaster(f); globalThis.__CUR = JSON.parse(JSON.stringify(f.system.abilityMeta.rules)); }
const CUR = globalThis.__CUR;
const OLD = CUR.map((r) => { const o = { ...r }; delete o.requiresProficientWeapon; return o; });
assert.equal(CUR.length, 4); assert.ok(CUR.every((r) => r.requiresProficientWeapon === true));

const run = async (feat) => { target = feat; updates = []; return H.normalizeOwnedRiflemasterFeats([feat.actor]); };
const benefitsFor = (a) => ({
  hbr: mods(a, HBR).damageDieStepIncreases ?? 0, brace: mods(a, BC).flags?.braceAutofireAllowed === true,
  size: mods(a, LRB).flags?.effectiveWeaponSize === 'medium', accurate: accurate(mods(a, BR)),
});

// 1. before: the old persisted ungated actor leaks the damage-die step to an UNPROFICIENT actor (documents the defect)
{
  const f = ownedFeat(JSON.parse(JSON.stringify(OLD))); const a = withActor(f);
  assert.equal(mods(a, HBR).damageDieStepIncreases, 1, 'defect evidence: old persisted rule leaks without proficiency');
  assert.equal(H.riflemasterRulesAreCurrent(f), false);
  // pure roll calculation never mutates the item
  const snap = JSON.stringify(f.system.abilityMeta.rules); benefitsFor(a); assert.equal(JSON.stringify(f.system.abilityMeta.rules), snap);
}
// 2. world pass brings it to the gated set; unproficient denied, proficient granted; attack unaffected
{
  const f = ownedFeat(JSON.parse(JSON.stringify(OLD))); const unprof = withActor(f);
  assert.equal(await run(f), 1);
  assert.deepEqual(updates.map((u) => u.source), ['Riflemaster.normalization']);
  assert.ok(H.riflemasterRulesAreCurrent(f)); assert.deepEqual(f.system.abilityMeta.rules, CUR);
  assert.deepEqual(benefitsFor(unprof), { hbr: 0, brace: false, size: false, accurate: false }, 'unproficient: all four denied');
  assert.ok(Number.isFinite(Number(P.math.resolveAttackBonus(unprof, HBR, null, {})?.total)), 'normal attack still resolves');
  const prof = withActor(f, { rifles: true });
  assert.deepEqual(benefitsFor(prof), { hbr: 1, brace: true, size: true, accurate: true }, 'proficient: all four granted');
  // idempotent re-run
  assert.equal(await run(f), 0); assert.equal(updates.length, 0);
}
// 3. partial / mixed sets re-normalize (the old check passed if ANY rule was gated)
for (const [label, rules] of [
  ['three gated, damage rule ungated (mixed)', CUR.map((r) => (r.type === 'WEAPON_DAMAGE_DIE_SIZE_STEP' ? OLD.find((o) => o.type === r.type) : r))],
  ['gated set missing one rule', CUR.filter((r) => r.type !== 'EFFECTIVE_WEAPON_SIZE')],
  ['gated set plus stale ungated duplicate', [...CUR, OLD.find((o) => o.type === 'WEAPON_DAMAGE_DIE_SIZE_STEP')]],
  ['only the damage rule gated', [CUR.find((r) => r.type === 'WEAPON_DAMAGE_DIE_SIZE_STEP')]],
  ['gated rule with wrong shape (steps changed)', CUR.map((r) => (r.type === 'WEAPON_DAMAGE_DIE_SIZE_STEP' ? { ...r, steps: 2 } : r))],
  ['gated rule carrying a banned field', CUR.map((r, i) => (i === 0 ? { ...r, value: 1 } : r))],
]) {
  const f = ownedFeat(JSON.parse(JSON.stringify(rules))); withActor(f);
  assert.equal(H.riflemasterRulesAreCurrent(f), false, `${label}: must not count as current`);
  assert.equal(await run(f), 1, `${label}: re-normalized`);
  assert.deepEqual(f.system.abilityMeta.rules, CUR, `${label}: ends at the four gated rules`);
}
// 4. non-Riflemaster feats and Riflemaster already current are untouched
{
  const f = ownedFeat(JSON.parse(JSON.stringify(CUR))); withActor(f);
  assert.equal(await run(f), 0); assert.equal(updates.length, 0);
  const other = P.packFeat('Sport Hunter'); other.id = 'SH'; other.type = 'feat'; target = other; const a = P.makeActor({ feats: [other] }); other.actor = a;
  updates = []; assert.equal(await H.normalizeOwnedRiflemasterFeats([a]), 0); assert.equal(updates.length, 0);
}
console.log('feat-f08-riflemaster-existing-actors OK');
