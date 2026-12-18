import assert from 'node:assert/strict';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {};
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? {
  ApplicationV2: class {},
  HandlebarsApplicationMixin: (Base) => class extends Base {}
};
globalThis.foundry.applications.handlebars = globalThis.foundry.applications.handlebars ?? { renderTemplate: async () => '' };
globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.randomID = globalThis.foundry.utils.randomID ?? (() => `stub-id-${Math.random().toString(36).slice(2)}`);
globalThis.window = globalThis.window ?? globalThis;
globalThis.ChatMessage = globalThis.ChatMessage ?? { getSpeaker: () => ({}), create: async () => ({}) };
globalThis.ui = globalThis.ui ?? { notifications: { warn: () => {}, info: () => {}, error: () => {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };

const { getTargetReflex, getTargetDefense, resolveTargetContext } = await import(
  '/systems/foundryvtt-swse/scripts/combat/rolls/attacks.js'
);

const { SchemaAdapters } = await import('/systems/foundryvtt-swse/scripts/utils/schema-adapters.js');
const { CombatStatusResolver } = await import('/systems/foundryvtt-swse/scripts/combat/combat-status.js');
const attacksModule = await import('/systems/foundryvtt-swse/scripts/combat/rolls/attacks.js');
const { declaredTargetStatusFor } = attacksModule;
// attacks.js is a Phase 5C protected combat contract. Consumption of the defender's declared cover/prone in the attack path is a PROPOSED
// amendment (docs/audits/proposals/combat-declared-status-attack-consumption.patch). Until the owner approves it, the attack-path
// tests below are skipped with that reason rather than weakened; the resolver-level tests always run.
const AMENDED = typeof declaredTargetStatusFor === 'function';
const attackTest = (name, fn) => test(name, { skip: AMENDED ? false : 'awaiting owner amendment of protected attacks.js (see proposals patch)' }, fn);

// Combat Defense Consistency: attacks must consume the defender's DECLARED combat status (cover / prone) through CombatStatusResolver,
// exactly as the Combat tab shows it, without ever changing the stored base defense.
function defender(status, reflex = 12) {
  return { name: 'Def', system: { derived: { defenses: { reflex: { total: reflex } } } }, flags: { 'foundryvtt-swse': { combatStatus: status } } };
}
const melee = { attackType: 'melee' };
const ranged = { attackType: 'ranged' };

attackTest('base reflex is never modified', () => {
  const t = defender({ cover: 'improved', prone: true });
  getTargetReflex(t, ranged);
  assert.equal(t.system.derived.defenses.reflex.total, 12);
});
attackTest('no declared status -> base', () => {
  assert.equal(getTargetReflex(defender({}), ranged), 12);
});
attackTest('cover +5 / improved +10 / removal returns base', () => {
  assert.equal(getTargetReflex(defender({ cover: 'cover' }), ranged), 17);
  assert.equal(getTargetReflex(defender({ cover: 'improved' }), ranged), 22);
  assert.equal(getTargetReflex(defender({ cover: 'none' }), ranged), 12);
});
attackTest('prone: +5 vs ranged, -5 vs melee', () => {
  assert.equal(getTargetReflex(defender({ prone: true }), ranged), 17);
  assert.equal(getTargetReflex(defender({ prone: true }), melee), 7);
});
attackTest('cover + prone combine; cover does not stack with other cover', () => {
  assert.equal(getTargetReflex(defender({ cover: 'cover', prone: true }), ranged), 22);
  assert.equal(getTargetReflex(defender({ cover: 'cover', prone: true }), melee), 12);
  assert.equal(getTargetReflex(defender({ cover: 'cover' }), { ...ranged, existingCoverBonus: 5 }), 17);
  assert.equal(getTargetReflex(defender({ cover: 'cover' }), { ...ranged, existingCoverBonus: 10 }), 22);
});
attackTest('cover suppression ignores declared cover but not prone', () => {
  assert.equal(getTargetReflex(defender({ cover: 'cover', prone: true }), { ...ranged, suppressesCover: true }), 17);
});
attackTest('Total Cover remains advisory and never denies attack permission', () => {
  const target = defender({ cover: 'total' });
  assert.equal(declaredTargetStatusFor(target, ranged).requiresAdjudication, true);
  assert.equal(declaredTargetStatusFor(target, ranged).blocked, false);
  assert.equal(declaredTargetStatusFor(target, { ...ranged, gmOverrideTotalCover: true }).requiresAdjudication, false);
  assert.equal(declaredTargetStatusFor(target, { ...ranged, suppressesCover: true }).requiresAdjudication, true);
});
attackTest('resolveTargetContext (live attack path) matches the UI resolver', () => {
  for (const status of [{}, { cover: 'cover' }, { cover: 'improved', prone: true }, { prone: true }]) {
    for (const type of ['ranged', 'melee']) {
      const t = defender(status);
      const ui = CombatStatusResolver.resolveTargetDefense(t, 'reflex', 12, { attackType: type }).value;
      const live = resolveTargetContext({ attackType: type, targetContext: {} }, t).defenseValue;
      assert.equal(live, ui, `${JSON.stringify(status)} ${type}`);
    }
  }
});
attackTest('repeated evaluation never accumulates', () => {
  const t = defender({ cover: 'cover', prone: true });
  const a = getTargetReflex(t, ranged); getTargetReflex(t, ranged); getTargetReflex(t, ranged);
  assert.equal(getTargetReflex(t, ranged), a);
});
attackTest('non-reflex defenses ignore cover/prone', () => {
  const t = { system: { derived: { defenses: { will: { total: 14 } } } }, flags: { 'foundryvtt-swse': { combatStatus: { cover: 'improved', prone: true } } } };
  assert.equal(getTargetDefense(t, 'will', ranged), 14);
});

test('resolver: cover + prone, suppression, total cover (UI authority)', () => {
  const r = (status, ctx) => CombatStatusResolver.resolveTargetDefense(defender(status), 'reflex', 12, ctx);
  assert.equal(r({}, ranged).value, 12);
  assert.equal(r({ cover: 'cover' }, ranged).value, 17);
  assert.equal(r({ cover: 'improved' }, ranged).value, 22);
  assert.equal(r({ prone: true }, ranged).value, 17);
  assert.equal(r({ prone: true }, melee).value, 7);
  assert.equal(r({ cover: 'cover', prone: true }, ranged).value, 22);
  assert.equal(r({ cover: 'cover' }, { ...ranged, suppressesCover: true }).value, 12);
  assert.equal(r({ cover: 'total' }, ranged).requiresAdjudication, true);
  assert.equal(r({ cover: 'total' }, ranged).blocked, false);
  assert.equal(r({ cover: 'total' }, { ...ranged, gmOverrideTotalCover: true }).requiresAdjudication, false);
  assert.equal(r({ cover: 'total' }, { ...ranged, suppressesCover: true }).requiresAdjudication, true);
  assert.equal(r({ cover: 'total' }, { ...ranged, suppressesCover: true, gmOverrideTotalCover: true }).requiresAdjudication, false);
});
test('resolver never mutates the stored base defense', () => {
  const t = defender({ cover: 'improved', prone: true });
  CombatStatusResolver.resolveTargetDefense(t, 'reflex', 12, ranged);
  assert.equal(t.system.derived.defenses.reflex.total, 12);
});

attackTest('contextual ordinary cover cannot replace superior declared improved cover', () => {
  const t = defender({ cover: 'improved', prone: false });
  assert.equal(getTargetReflex(t, { ...ranged, targetContext: { cover: 'cover', coverBonus: 5 } }), 22);
  assert.equal(getTargetReflex(t, { ...ranged, targetContext: { cover: 'none', coverBonus: 5 } }), 22);
});
attackTest('without a weapon or an explicit attack mode, prone is not guessed ranged', () => {
  assert.equal(getTargetReflex(defender({ prone: true })), 12);
});
test('Total Cover advisory is before action costs and never refuses the roll', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../scripts/combat/rolls/attacks.js', import.meta.url), 'utf8');
  const rollBody = src.slice(src.indexOf('export async function rollAttack('), src.indexOf('export async function rollAttackAndDamageWithNarration('));
  const advisory = rollBody.indexOf('const coverTarget = getTargetActorFromOptions(rollOptions);');
  const action = rollBody.indexOf('let actionOptionSpend = await spendCoreAttackOptionCosts');
  assert.ok(advisory >= 0 && advisory < action);
  // The following equipment readiness refusal is legitimate; the negative
  // assertion concerns only the Total Cover advisory, not that next gate.
  const ready = rollBody.indexOf("if (!revalidateAttackSource(actor, weapon, rollOptions, 'attack preparation'))");
  assert.ok(ready > advisory && ready < action, 'readiness gate is after the advisory');
  const section = rollBody.slice(advisory, ready);
  assert.match(section, /requiresAdjudication/);
  assert.doesNotMatch(section, /return null;/, 'spatial declarations cannot cancel an attack');
  assert.doesNotMatch(section, /canvas\.|ray\b|walls\.|lineOfSight/i);
});

test('Total Cover is labeled for GM review rather than a forced attack block', async () => {
  const fs = await import('node:fs');
  const sheet = fs.readFileSync(new URL('../scripts/sheets/v2/character-like-sheet.js', import.meta.url), 'utf8');
  const classic = fs.readFileSync(new URL('../templates/actors/character/v2/partials/effective-defenses-panel.hbs', import.meta.url), 'utf8');
  const compact = fs.readFileSync(new URL('../templates/actors/character/v2-concept/partials/panels/combat-status-compact.hbs', import.meta.url), 'utf8');
  assert.match(sheet, /value: 'total', label: 'Total', bonusLabel: 'GM review'/);
  assert.match(classic, /row\.requiresAdjudication/);
  assert.match(compact, /Total Cover is advisory/);
});

attackTest('resolved combat-option cover suppression reaches the canonical target defense', () => {
  const target = defender({ cover: 'improved', prone: true });
  const mods = { flags: { 'suppresses.coverBonus': true } };
  assert.equal(getTargetReflex(target, { ...ranged, optionModifiers: mods }), 17);
  assert.equal(resolveTargetContext({ ...ranged, optionModifiers: mods, targetContext: {} }, target).defenseValue, 17);
  assert.equal(getTargetReflex(target, ranged), 27, 'without the flag, improved cover and prone still combine');
  assert.equal(resolveTargetContext({ ...ranged, optionModifiers: { flags: { 'suppresses.cover': true } }, targetContext: {} }, target).defenseValue, 17);
});
