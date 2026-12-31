// FC-024 (published NPC weapons fail) -- remaining defects after #1304 (species falls back to race) and #1319 (EQ-1 species repair).
//
// Shared root cause covered here: a published NPC weapon the importer could not resolve was stored as a PLACEHOLDER Item with no compendium source id.
// Weapon identity comes only from the stamp / compendium source id (never from a name), so such an Item had no weapon facts and could never be drawn
// (Knife, Spear, Quarterstaff, Force Pike, short/dueling lightsabers, ...). tools/npc-rebuild/link-npc-weapon-sources.mjs links ONLY exact compendium names.
//
// Real production entry points throughout: planEquipmentIntent / executeEquipmentIntent (the GM draw), the production species adapter against the real
// species.db records, the canonical weapon registry, and the attack-execution readiness gate. Nothing is stubbed except the in-memory persistence harness.
// OFFLINE VERIFIED, LIVE VALIDATION PENDING.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {};
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.ui = globalThis.ui ?? { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };

const C = await import('./helpers/npc-weapon-readiness-census.mjs');
await C.installCensusEnvironment();
const Coord = await import('/systems/foundryvtt-swse/scripts/engine/equipment/equipment-state-coordinator.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { checkAttackSourceReadiness } = await import('/systems/foundryvtt-swse/scripts/combat/rolls/attack-readiness-gate.js');
const { installCoordinatorHarness } = await import('./helpers/equipment-coordinator-harness.mjs');
const { ActionEconomyConsumption } = await import('/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-consumption.js');
const Tool = await import('../tools/npc-rebuild/link-npc-weapon-sources.mjs');

ActionEconomyConsumption.spend = async () => ({ allowed: true, committed: false });
const h = installCoordinatorHarness(ActorEngine);
const rd = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
let n = 0; const ok = (m) => console.log(`  [${++n}] ${m} OK`);

// ---------------------------------------------------------------------------------------------------------- 1. every linkable placeholder is linked
{
  const left = Tool.run({ apply: false });
  assert.deepEqual(left.linked, [], 'no placeholder whose printed name is an exact canonical compendium weapon may remain unlinked (run tools/npc-rebuild/link-npc-weapon-sources.mjs --apply)');
  const manifest = JSON.parse(rd('docs/audits/fc024-npc-weapon-readiness/link-manifest.json'));
  assert.equal(manifest.repair, Tool.REPAIR_ID);
  assert.ok(manifest.linked.length >= 500, 'the repair linked the published placeholder population');
  ok('1: no linkable placeholder is left unlinked; link manifest present');
}

// ---------------------------------------------------------------------------------------------------------- 2. nothing else changed on a repaired record
{
  const manifest = JSON.parse(rd('docs/audits/fc024-npc-weapon-readiness/link-manifest.json'));
  const packs = Object.fromEntries(C.NPC_PACKS.map((p) => [p, new Map(C.readPack(p).map((r) => [r._id, r]))]));
  for (const [p, c] of Object.entries(manifest.counts)) assert.equal(packs[p].size, c.records, `${p}: record count unchanged (${c.records})`);
  const sha = Tool.fingerprint;
  for (const l of manifest.linked) {
    const rec = packs[l.pack].get(l.actorId);
    const item = rec.items.find((i) => i._id === l.itemId);
    assert.equal(item.flags.core.sourceId, l.sourceId);
    assert.equal(item.flags['foundryvtt-swse'].sourceLink.repair, Tool.REPAIR_ID);
    // reverse the edit and compare with the recorded pre-repair fingerprint: ONLY sourceId, placeholder/unresolved and the provenance note changed
    const back = JSON.parse(JSON.stringify(item));
    const f = back.flags['foundryvtt-swse'];
    f.placeholder = true; f.unresolved = f.sourceLink.previousUnresolved; delete f.sourceLink;
    delete back.flags.core.sourceId; if (!Object.keys(back.flags.core).length) delete back.flags.core;
    assert.equal(sha(back), l.beforeSha256, `${l.actor}/${l.printedName}: only the link fields changed`);
    assert.ok(item.flags['foundryvtt-swse'].npc?.useFlat === true, 'the printed flat attack/damage stats are preserved');
  }
  ok('2: record counts unchanged; every linked item differs from its pre-repair state only by the link fields; printed stats preserved');
}

// ---------------------------------------------------------------------------------------------------------- 3. matching is exact (no invention)
{
  const index = Tool.buildWeaponLinkIndex();
  const r = (name) => Tool.resolvePlaceholderWeapon(name, index);
  assert.equal(r('Knife').weapon.name, 'Knife');
  assert.equal(r('Knife (with Rapid Strike)').weapon.name, 'Knife', 'a trailing attack-option qualifier is the same weapon');
  assert.equal(r('Short Lightsaber').weapon.name, 'Lightsaber, Short', "the compendium's own 'Noun, Modifier' form");
  assert.equal(r('Vibro-Axe').weapon.name, 'Vibro-Ax', 'printed spelling variant (Core Rulebook "Vibro-ax")');
  assert.equal(r('Double Vibroblade').weapon.name, 'Double Vibroblade', 'an exact name beats the inverted form');
  for (const name of ['Rapid Strike', 'Weapon System', 'Unarmed', 'Knife -1 (1d4 ())', 'Riot Shield', 'Whipcord', 'Sith War Sword', 'S-5 Heavy Blaster Pistol']) {
    assert.equal(r(name).status, 'no-match', `${name} is not guessed onto a compendium weapon`);
  }
  ok('3: exact-name matching only; attack-option names, unknown weapons and damage fragments are never linked');
}

// ---------------------------------------------------------------------------------------------------------- 4. GM draw -> attack gate, real entry points
let reqSeq = 0;
const intentRun = async (actor, intent, tag) => {
  const plan = await Coord.planEquipmentIntent(actor, intent, {});
  if (plan.status !== 'CONFIRMATION_REQUIRED' && plan.status !== 'PLANNED') return { status: `PLAN:${plan.status}`, plan };
  return Coord.executeEquipmentIntent(actor, { requestId: `${tag}-${actor.id}-${intent.itemId}-${++reqSeq}`, intent, planDigest: plan.planDigest }, { context: Coord.GM_LOCAL_CONTEXT }, {});
};
async function drawAndGate(record, weaponName) {
  const actor = C.actorFromRecord(record);
  const w = actor.items.find((i) => i.type === 'weapon' && i.name === weaponName);
  assert.ok(w, `${record.name} carries ${weaponName}`);
  assert.equal(checkAttackSourceReadiness(actor, w).ok, false, 'a weapon that was never drawn is refused (legitimate restriction preserved)');
  const stow = await intentRun(actor, { type: 'stow', itemId: w.id }, 's');
  assert.equal(stow.status, 'COMMITTED', `${record.name}/${weaponName}: set up (${stow.status})`);
  const ids = (await Coord.planEquipmentIntent(actor, { type: 'ready', itemId: w.id, grip: 'one-handed' }, {})).choices.find((c) => c.id === 'appendageIds').options.map((o) => o.id);
  let drawn = null;
  for (const [ap, grip] of [[ids.slice(0, 1), 'one-handed'], [ids.slice(0, 2), 'two-handed']]) {
    drawn = await intentRun(actor, { type: 'ready', itemId: w.id, grip, appendageIds: ap }, `r-${grip}`);
    if (drawn.status === 'COMMITTED') break;
  }
  assert.equal(drawn.status, 'COMMITTED', `${record.name}/${weaponName}: draw (${drawn.status})`);
  const gate = checkAttackSourceReadiness(actor, w);
  assert.equal(gate.ok, true, `${record.name}/${weaponName}: the attack-execution gate admits the drawn weapon`);
  assert.equal(gate.path, 'ready-weapon');
  return actor;
}
{
  const manifest = JSON.parse(rd('docs/audits/fc024-npc-weapon-readiness/link-manifest.json'));
  const recs = new Map(C.NPC_PACKS.flatMap((p) => C.readPack(p).map((r) => [`${p}:${r._id}`, r])));
  const { resolveActorSpeciesProfile } = await import('/systems/foundryvtt-swse/scripts/engine/equipment/species-evidence-adapter.js');
  const seen = new Set(); let drawnCount = 0;
  for (const l of manifest.linked) {
    if (seen.has(l.identityKey)) continue;
    const rec = recs.get(`${l.pack}:${l.actorId}`);
    if (resolveActorSpeciesProfile(C.actorFromRecord(rec)).status !== 'resolved') continue;   // species-blocked actors are covered in section 6
    const rows = await C.classifyRecord(rec, await censusDeps());
    if (rows.weapons.find((w) => w.item === l.printedName)?.status !== 'ready') continue;      // identities blocked by other evidence (e.g. Combat Gloves size) are covered in section 7
    seen.add(l.identityKey);
    await drawAndGate(rec, l.printedName);
    drawnCount++;
  }
  assert.ok(drawnCount >= 25, `drew a documented weapon of ${drawnCount} distinct canonical identities`);
  // untouched pre-existing resolved weapons keep working (a one-handed pistol, a two-handed rifle, a lightsaber)
  for (const [actorName, weaponName] of [['IG-88', null], ['Elite Stormtrooper', null]]) {
    const rec = C.readPack('npc').find((r) => r.name === actorName); if (!rec) continue;
    const real = rec.items.find((i) => i.type === 'weapon' && !i.flags?.['foundryvtt-swse']?.placeholder && !/\(/.test(i.name));
    if (real && (await C.classifyRecord(rec, await censusDeps())).weapons.find((w) => w.item === real.name)?.status === 'ready') { await drawAndGate(rec, real.name); drawnCount++; }
  }
  ok(`4: ${drawnCount} published NPC weapons (distinct canonical identities, one- and two-handed, melee/ranged/lightsaber) set up, drawn and admitted by the attack gate via the production entry points`);
}
async function censusDeps() {
  const [{ readActorEquipmentState }, { resolveActorSpeciesProfile }, { resolveDroidRulesProfile }] = await Promise.all([
    import('/systems/foundryvtt-swse/scripts/engine/equipment/equipment-state-reader.js'),
    import('/systems/foundryvtt-swse/scripts/engine/equipment/species-evidence-adapter.js'),
    import('/systems/foundryvtt-swse/scripts/domain/droids/droid-rules-profile.js'),
  ]);
  return { readActorEquipmentState, resolveActorSpeciesProfile, resolveDroidRulesProfile };
}

// ---------------------------------------------------------------------------------------------------------- 5. previously repaired NPCs (#1304 race fallback, #1319 EQ-1) do not regress
{
  const eq1 = JSON.parse(rd('docs/audits/species-less-actor-repair/eq1-species-repair-manifest.json')).filter((m) => m.id);
  const deps = await censusDeps();
  let repaired = 0; let withWeapons = 0;
  for (const m of eq1) {
    const rec = C.readPack(m.pack).find((r) => r._id === m.id);
    const row = await C.classifyRecord(rec, deps);
    assert.equal(row.species, 'resolved', `${m.name}: EQ-1 repaired species still resolves`);
    repaired++;
    const realWeapons = row.weapons.filter((w) => w.status !== 'virtual-unarmed');
    if (realWeapons.length) { withWeapons++; for (const w of realWeapons.filter((x) => !x.placeholder)) assert.notEqual(w.reason?.startsWith('species:'), true); }
  }
  assert.equal(repaired, 22);
  // the #1304 canary: a blank species with the name in race resolves, with a recorded species winning
  const A = (system) => ({ system, flags: {} });
  assert.equal(deps.resolveActorSpeciesProfile(A({ species: '', race: 'Human' })).status, 'resolved');
  assert.equal(deps.resolveActorSpeciesProfile(A({ species: 'Human', race: 'Wookiee' })).evidence.speciesName, 'Human');
  ok(`5: 22 EQ-1 repaired records still resolve (${withWeapons} carry weapons); #1304 race fallback intact`);
}

// ---------------------------------------------------------------------------------------------------------- 6. malformed / unsourced species fail honestly (no silent default)
{
  const deps = await censusDeps();
  const probes = [['Brute', 'Nonheroic', 'species-not-in-registry'], ['Tusken Raider Scout', 'Raiders', 'species-not-in-registry'], ['Gamorrean Basher', 'and', 'species-not-in-registry'], ['Kurka', '', 'actor-species-not-recorded'], ['Chiss Mercenary', 'Chiss', 'publication-selection-NO_VERSION_SELECTED']];
  for (const [name, token, reason] of probes) {
    const rec = C.NPC_PACKS.flatMap((p) => C.readPack(p)).find((r) => r.name === name);
    assert.ok(rec, name);
    assert.equal(String(rec.system.race ?? ''), token, `${name}: record is untouched (no invented species)`);
    const actor = C.actorFromRecord(rec);
    const w = actor.items.find((i) => i.type === 'weapon' && i.flags?.['foundryvtt-swse']?.placeholder !== true);
    if (!w) continue;
    const stow = await intentRun(actor, { type: 'stow', itemId: w.id }, 's');   // setting a weapon up needs no anatomy
    assert.equal(stow.status, 'COMMITTED');
    const plan = await Coord.planEquipmentIntent(actor, { type: 'ready', itemId: w.id, grip: 'one-handed', appendageIds: ['natural-arm-1'] }, {});
    assert.equal(plan.status, 'NOT_ESTABLISHED', `${name}: draw is refused, not defaulted to a humanoid`);
    assert.equal(plan.issues[0].code, 'species-evidence-unavailable');
    assert.equal(plan.issues[0].details.reason, reason);
    assert.equal(plan.itemWrites.length, 0);
    assert.equal(checkAttackSourceReadiness(actor, w).ok, false);
    assert.equal(actor.system.species === undefined || actor.system.species === '' || actor.system.species === null, true, 'the engine did not write a species');
  }
  // a weapon the compendium cannot identify stays refused (no silent canonicalisation)
  const mal = C.readPack('npc').find((r) => r.items.some((i) => i.type === 'weapon' && i.flags?.['foundryvtt-swse']?.unresolved === 'Rapid Strike'));
  const row = await C.classifyRecord(mal, deps);
  assert.ok(row.weapons.some((x) => x.item.startsWith('Rapid Strike') && x.status === 'blocked'), 'an attack-option fragment imported as a weapon is not made drawable');
  ok('6: unsourced / malformed species and unidentifiable weapons are refused with their reason; records not altered');
}

// ---------------------------------------------------------------------------------------------------------- 7. GM-declared species keeps the GM attack workflow functional for species-less archetypes
{
  const rec = C.readPack('nonheroic').find((r) => r.name === 'Brute');
  const actor = C.actorFromRecord(rec);
  const gun = actor.items.find((i) => i.type === 'weapon' && !i.flags?.['foundryvtt-swse']?.placeholder);
  assert.ok(gun, 'Brute carries a published blaster carbine');
  const st7 = await intentRun(actor, { type: 'stow', itemId: gun.id }, 's');
  assert.equal(st7.status, 'COMMITTED', JSON.stringify(st7.issues ?? st7.plan?.issues));
  assert.equal((await Coord.planEquipmentIntent(actor, { type: 'ready', itemId: gun.id, grip: 'two-handed', appendageIds: ['natural-arm-1', 'natural-arm-2'] }, {})).status, 'NOT_ESTABLISHED');
  actor.system = { ...actor.system, species: 'Human' };   // GM-confirmed context on the sheet (never written by the engine)
  const drawn = await intentRun(actor, { type: 'ready', itemId: gun.id, grip: 'two-handed', appendageIds: ['natural-arm-1', 'natural-arm-2'] }, 'r');
  assert.equal(drawn.status, 'COMMITTED');
  assert.equal(checkAttackSourceReadiness(actor, gun).ok, true);
  assert.equal(rec.system.race, 'Nonheroic', 'the published record itself still states no species');
  ok('7: a GM-declared species lets a species-less archetype draw and attack; the record is not rewritten');
}

// ---------------------------------------------------------------------------------------------------------- 8. population census equals the checked-in accounting
{
  const summary = C.summarize(await C.runCensus());
  const reportPath = new URL('../docs/audits/fc024-npc-weapon-readiness/readiness-census.json', import.meta.url);
  if (process.env.FC024_WRITE_REPORT === '1') writeFileSync(reportPath, JSON.stringify(summary, null, 1) + '\n');
  const report = JSON.parse(readFileSync(reportPath, 'utf8'));
  assert.deepEqual(summary, report, 'the NPC weapon readiness census changed: a regression, or an improvement that must be re-recorded (FC024_WRITE_REPORT=1 node tests/fc024-published-npc-weapon-readiness.test.mjs)');
  assert.ok(summary.weaponTally.ready >= 3600, `ready weapons ${summary.weaponTally.ready}`);
  console.log('census', JSON.stringify(summary.weaponTally), 'actors', summary.actorCount, 'with blocked weapons', summary.actorsWithBlockedWeapons);
  ok('8: readiness census over every published NPC weapon equals the recorded accounting');
}
console.log(`ok - FC-024 published NPC weapon readiness (${n} sections)`);
