// Level-ups in a chain with the real packs: real session, real compiled finalization plan, production's own in-memory applier and calculators
// (the mannequin). `levelUp` returns the actor as it reloads from storage (plain JSON), so nothing in memory carries over to the next level.
import { installOfflineEnvironment } from '../../tools/playtest-bot/offline/offline-env.mjs';
import { installTemplateModel, projectAfter } from '../../tools/playtest-bot/offline/levelup-chain.mjs';

export const env = await installOfflineEnvironment({ quiet: true });
installTemplateModel();
const S = '/systems/foundryvtt-swse/scripts/';
const { character } = await import('./recon-fixture.mjs');
const { ClassesDB } = await import(`${S}data/classes-db.js`);
const { FeatRegistry } = await import(`${S}registries/feat-registry.js`);
await FeatRegistry.initialize?.();
export const { ProgressionFinalizer } = await import(`${S}apps/progression-framework/shell/progression-finalizer.js`);

const reload = (actor) => {
  const plain = JSON.parse(JSON.stringify({ id: 'chain', name: actor.name, type: actor.type, system: actor.system, flags: actor.flags, items: Array.from(actor.items?.contents ?? actor.items ?? []), effects: [] }));
  plain.items = plain.items.map((i, n) => ({ ...i, id: i.id ?? i._id ?? `i${n}`, _id: i._id ?? i.id ?? `i${n}` }));
  plain.getFlag = (scope, key) => plain.flags?.[scope]?.[key];
  return plain;
};

export function startingActor({ classes, skills = {}, items = [], attrs = {} }) {
  const a = character({ classes, items });
  const scores = { str: 14, dex: 12, con: 13, int: 10, wis: 10, cha: 12, ...attrs };
  a.system.attributes = Object.fromEntries(Object.entries(scores).map(([k, v]) => [k, { base: v, racial: 0, enhancement: 0, temp: 0 }]));
  Object.assign(a.system, { hp: { max: 40, value: 40 }, size: 'medium', species: 'Human', skills });
  a.system.progression.chargenComplete = true;
  return reload(a);
}

let sessions = 0;
export async function sessionFor(actor, className, draft = {}) {
  const session = await env.createSession('actor');
  session.mode = 'levelup';
  session.sessionId = `chain-${++sessions}`;
  const c = [...ClassesDB.classes.values()].find((x) => x.name === className);
  session.draftSelections = { ...session.draftSelections, class: { id: c.id, name: c.name, system: c.system ?? {} }, survey: { hpGain: 5, hpGainResolved: true }, ...draft };
  return { mode: 'levelup', actor, progressionSession: session, sessionId: session.sessionId };
}

/** Finish the session: what the finalizer compiles, applied, checked by its own post-level audit, then reloaded. */
export async function levelUp(state) {
  const plan = (await ProgressionFinalizer.dryRun(state, state.actor));
  if (!plan.success) throw new Error(`plan: ${plan.error}`);
  const after = reload(await projectAfter(state.actor, state));
  return { actor: after, plan: plan.plan, audit: ProgressionFinalizer._auditLevelUpFinalization(after, plan.plan, state) };
}
