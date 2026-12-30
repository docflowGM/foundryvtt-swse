// FC-024: census of published-NPC weapon readiness through the REAL production readers (species adapter, equipment-state reader, canonical weapon runtime).
// For every weapon Item of every published NPC record it asks the same reader the draw planner uses whether the weapon can be READIED on the
// actor's certified appendages (one-handed on the first appendage, else two-handed on the first two), and classifies why not. Nothing is stubbed.
import { readFileSync } from 'node:fs';

const rd = (n) => readFileSync(new URL(`../../packs/${n}.db`, import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
export const readPack = rd;
export const NPC_PACKS = ['heroic', 'nonheroic', 'npc'];

export async function installCensusEnvironment() {
  const F = await import('./ready-weapon-fixture.mjs');
  await F.installReadinessEnvironment(rd('species').map((d) => d.name));
}

export function actorFromRecord(r) {
  const items = r.items.map((i) => ({ ...i, id: i._id }));
  items.get = (id) => items.find((i) => i.id === id);
  const a = { id: r._id, name: r.name, type: r.type, system: r.system, flags: r.flags, items };
  items.forEach((i) => { i.actor = a; });
  return a;
}

const isPlaceholder = (i) => i.flags?.['foundryvtt-swse']?.placeholder === true;
const unresolvedBase = (i) => String(i.flags?.['foundryvtt-swse']?.unresolved ?? i.name ?? '').trim();

/** Per-weapon classification for one actor record. */
export async function classifyRecord(r, deps) {
  const { readActorEquipmentState, resolveActorSpeciesProfile, resolveDroidRulesProfile } = deps;
  const a = actorFromRecord(r);
  const sp = resolveActorSpeciesProfile(a);
  const droid = resolveDroidRulesProfile(a).droidRules.isDroid;
  const rdeps = { resolveSpeciesProfile: () => (sp.status === 'resolved' ? sp.profile : undefined) };
  const base = readActorEquipmentState(a, rdeps);
  const ids = base.anatomy.appendages.map((x) => x.id);
  const out = [];
  for (const w of a.items.filter((i) => i.type === 'weapon')) {
    if (isPlaceholder(w) && /^unarmed\b/i.test(unresolvedBase(w))) { out.push({ item: w.name, status: 'virtual-unarmed' }); continue; }
    if (sp.status !== 'resolved' && !droid) { out.push({ item: w.name, status: 'blocked', reason: `species:${sp.reason}`, placeholder: isPlaceholder(w) }); continue; }
    let reason = 'no-appendages'; let ok = false;
    for (const [ap, grip] of [[ids.slice(0, 1), 'one-handed'], [ids.slice(0, 2), 'two-handed']]) {
      if (!ap.length) continue;
      const hy = readActorEquipmentState(a, { ...rdeps, overlay: { [w.id]: { system: { weaponPosture: 'READIED', weaponOccupancy: { schemaVersion: 1, purpose: 'wield', appendageIds: ap } }, fireState: { wielded: grip } } } });
      const e = hy.weapons.find((x) => x.itemId === w.id);
      if (e.status === 'established' && e.effectivePosture === 'READIED' && !e.gates.length && !e.pending) { ok = true; break; }
      const g = hy.grip.assessments.find((x) => x.itemId === w.id);
      reason = `grip:${g?.issues.map((i) => i.code).join('+') || e.status}${e.pending ? `:pending-${e.pending.kind}` : ''}`;
    }
    out.push(ok ? { item: w.name, status: 'ready' } : { item: w.name, status: 'blocked', reason, placeholder: isPlaceholder(w) });
  }
  return { actor: r.name, speciesToken: r.system?.race ?? '', species: sp.status === 'resolved' ? 'resolved' : sp.reason, droid, weapons: out };
}

export async function runCensus() {
  const [{ readActorEquipmentState }, { resolveActorSpeciesProfile }, { resolveDroidRulesProfile }] = await Promise.all([
    import('/systems/foundryvtt-swse/scripts/engine/equipment/equipment-state-reader.js'),
    import('/systems/foundryvtt-swse/scripts/engine/equipment/species-evidence-adapter.js'),
    import('/systems/foundryvtt-swse/scripts/domain/droids/droid-rules-profile.js'),
  ]);
  const deps = { readActorEquipmentState, resolveActorSpeciesProfile, resolveDroidRulesProfile };
  const rows = [];
  for (const pack of NPC_PACKS) for (const r of rd(pack)) rows.push({ pack, ...(await classifyRecord(r, deps)) });
  return rows;
}

/** Name-level summary used by the checked-in report. An NPC is `ready` when no weapon is blocked for a reason other than an unlinked placeholder. */
export function summarize(rows) {
  const tally = { ready: 0, blocked: 0, 'virtual-unarmed': 0 };
  for (const r of rows) for (const w of r.weapons) tally[w.status] += 1;
  const byName = new Map();
  for (const r of rows) {
    const e = byName.get(r.actor) ?? { actor: r.actor, packs: [], speciesToken: r.speciesToken, species: r.species, droid: r.droid, blocked: {} };
    e.packs.push(r.pack);
    for (const w of r.weapons) if (w.status === 'blocked') (e.blocked[w.reason] ??= new Set()).add(w.item);
    byName.set(r.actor, e);
  }
  const actors = [...byName.values()].map((e) => ({ ...e, packs: [...new Set(e.packs)].sort(), blocked: Object.fromEntries(Object.entries(e.blocked).sort().map(([k, v]) => [k, [...v].sort()])) }));
  const blockedActors = actors.filter((e) => Object.keys(e.blocked).length).sort((a, b) => a.actor.localeCompare(b.actor));
  return { weaponTally: tally, actorCount: actors.length, actorsWithBlockedWeapons: blockedActors.length, blockedActors };
}
