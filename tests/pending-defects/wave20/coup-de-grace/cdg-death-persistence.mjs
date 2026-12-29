// P5C-RATCHET-AMEND-32 DRAFT probe: is a creature's DEATH a persisted state anywhere? NOT in the rolling suite.
// Run from repo root: node tests/pending-defects/wave20/coup-de-grace/cdg-death-persistence.mjs
// Established by source: DamageResolutionEngine sets resolution.dead for characters/npcs/beasts and resolution.destroyed for droids; ActorEngine
// (damage-condition-orchestration.js applyDamageImpl) writes system.droidState.{status,destroyed,...} for droids but, for a creature, writes only HP
// and condition track; nothing persists `dead`. "Real death state through the established authority" therefore needs Doc's answer on WHICH
// state a dead creature carries (see amendment Q-1). Assertion is deliberately shape-free: ANY update key mentioning dead/death/deceased.
import { check, finish } from './_harness.mjs';
const { applyDamageImpl } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/damage-condition-orchestration.js');
const mk = (type) => ({ id: `${type}-1`, name: type, type, flags: {}, items: [], effects: [], isOwner: true,
  system: { hp: { value: 5, max: 40 }, conditionTrack: { current: 0 }, derived: { damageThreshold: { total: 5 } }, defenses: { fortitude: { total: 15 } }, abilities: {} } });
const writes = [];
// applyDamageImpl is the production body of ActorEngine.applyDamage; the engine gateway is faked so the persisted update dict can be observed.
const engine = { updateActor: async (_a, updates) => { writes.push(updates); return true; }, _maybeResolveForcePointRescue: async () => {}, _settleForcePointRescue: async () => {} };
for (const type of ['character', 'droid']) {
  writes.length = 0;
  try { await applyDamageImpl(engine, mk(type), { amount: 40, type: 'normal', source: 'probe' }); } catch (e) { console.log('threw', e.message); }
  const keys = writes.flatMap((w) => Object.keys(w));
  const marker = keys.some((k) => /dead|death|destroy/i.test(k));
  check(`P-${type} a threshold kill persists a dead/destroyed marker`, marker, `keys=${JSON.stringify(keys)}`);
}
finish();
