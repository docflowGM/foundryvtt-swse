import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// FC-045: GM rest/healing controls acted on nobody by default. Executes the production
// GMCombatRecoveryService + GMHealingSurfaceController and records (a) which actors were
// resolved and (b) which canonical operation (ActorEngine.applyHealing / RecoveryMechanics) was requested.
registerFoundryPathLoader();

const FLAG = 'gmPartyMember';
function actor(id, name, { flag, wounded = true } = {}) {
  const flags = flag === undefined ? {} : { [FLAG]: flag };
  return { id, name, type: 'character', uuid: `Actor.${id}`, img: '', isOwner: true, effects: [], flags: {},
    system: { hp: { value: wounded ? 3 : 10, max: 10 }, conditionTrack: { current: 0 }, secondWind: { uses: 1, max: 1 } },
    getFlag: (_s, k) => flags[k], setFlag: async () => {} };
}
function install({ actors, users = [], recoveryEnabled = false }) {
  const byId = new Map(actors.map((a) => [a.id, a]));
  const settings = new Map([['houseRules', {}], ['recoveryEnabled', recoveryEnabled]]);
  installFoundryShimGlobals({ game: {
    user: { isGM: true },
    settings: { get: (_m, k) => settings.get(k), set: async () => {}, settings: { has: () => true }, register: () => {} },
    actors: { contents: actors, get: (id) => byId.get(id), filter: (f) => actors.filter(f), [Symbol.iterator]: () => actors[Symbol.iterator]() },
    users, scenes: new Map(), combat: null } });
  globalThis.Hooks = { callAll() {}, call() {}, on() {} };
}

const { GMCombatRecoveryService: Svc } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/gm-combat-recovery-service.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { GMHealingSurfaceController } = await import('/systems/foundryvtt-swse/scripts/ui/shell/gm/controllers/GMHealingSurfaceController.js');

const calls = [];
ActorEngine.applyHealing = async (a, amount, source) => { calls.push({ op: 'applyHealing', actor: a.id, amount, source }); return { applied: amount }; };

// 1. Fresh world: no player-linked actors, no roster flags. Default "party" target resolves nobody and says why.
{
  const gmOnly = actor('gm1', 'GM Hero');
  install({ actors: [gmOnly] });
  calls.length = 0;
  assert.deepEqual(Svc.resolveTargetActors({ targetMode: 'party' }).actorIds, []);
  const r = await Svc.executeGroupAction('heal-target', { targetMode: 'party', amount: 5 });
  assert.equal(r.success, false);
  assert.match(r.error, /party roster is empty/i);
  assert.match(r.error, /Checked Actors/);
  assert.equal(calls.length, 0, 'no canonical operation may run for an empty target');
  const vm = await Svc.buildViewModel();
  assert.equal(vm.combatRecovery.partyEmpty, true);
  assert.match(vm.combatRecovery.partyEmptyNotice, /party roster is empty/i);
  const none = await Svc.executeGroupAction('heal-target', { targetMode: 'selected', actorIds: [], amount: 5 });
  assert.match(none.error, /No actors are checked/);
}

// 2. Player-linked actor is in the default party; heal routes to ActorEngine.applyHealing for exactly that actor.
{
  const hero = actor('p1', 'Linked Hero'); const other = actor('gm1', 'GM Hero');
  install({ actors: [hero, other], users: [{ isGM: false, character: hero }] });
  calls.length = 0;
  const r = await Svc.executeGroupAction('heal-target', { targetMode: 'party', amount: 5 });
  assert.equal(r.success, true);
  assert.deepEqual(r.target.actorIds, ['p1']);
  assert.deepEqual(calls, [{ op: 'applyHealing', actor: 'p1', amount: 5, source: 'gm-combat-recovery-target-heal' }]);
  assert.equal((await Svc.buildViewModel()).combatRecovery.partyEmpty, false);
}

// 3. Checked actors target heals exactly the checked ones.
{
  const a = actor('a', 'A'); const b = actor('b', 'B'); const c = actor('c', 'C');
  install({ actors: [a, b, c] });
  calls.length = 0;
  const r = await Svc.executeGroupAction('heal-target', { targetMode: 'selected', actorIds: ['a', 'c'], amount: 2 });
  assert.deepEqual(calls.map((x) => x.actor), ['a', 'c']);
  assert.equal(r.success, true);
}

// 4. Extended rest with the recovery house rule off says so (not just "0 recovered"); no HP operation is requested.
{
  const a = actor('a', 'A');
  install({ actors: [a], recoveryEnabled: false });
  const r = await Svc.executeGroupAction('extended-rest', { targetMode: 'selected', actorIds: ['a'] });
  assert.equal(r.success, true);
  assert.equal(r.healed.length, 0);
  assert.match(r.message, /recovery house rule is disabled/i);
}

// 5. Controller: ticking an actor checkbox switches the target from Whole Party to Checked Actors, and the
// group action then requests the selected target mode with the checked ids.
{
  const handlers = {};
  const box = { name: 'combatRecoveryActorTarget', value: 'a', checked: false, dataset: {}, addEventListener: (e, f) => { handlers[e] = f; } };
  const select = { value: 'party' };
  const page = {
    querySelectorAll: (sel) => (sel === 'input[name="combatRecoveryActorTarget"]' ? [box]
      : sel === 'input[name="combatRecoveryActorTarget"]:checked' ? (box.checked ? [box] : []) : []),
    querySelector: (sel) => (sel === 'select[name="combatRecoveryTargetMode"]' ? select : null)
  };
  const ctl = new GMHealingSurfaceController({});
  ctl._wireSelectionControls(page, new AbortController().signal);
  box.checked = true; handlers.change();
  assert.equal(select.value, 'selected');
  const opts = ctl._groupOptions(page);
  assert.equal(opts.targetMode, 'selected');
  assert.deepEqual(opts.actorIds, ['a']);
}
console.log('gm-rest-controls-target-selection OK');
