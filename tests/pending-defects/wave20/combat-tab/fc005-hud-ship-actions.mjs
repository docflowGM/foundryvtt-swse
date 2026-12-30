// FC-005 protected-remainder contract (investigation; NOT in the rolling suite, NOT a Foundry test).
// Run from repo root: node tests/pending-defects/wave20/combat-tab/fc005-hud-ship-actions.mjs   (exit 1 while any contract fails)
// PR 1326 re-pointed the Token HUD browser at the sheet's gated runner for CHARACTER actions. The browser is also the ONLY screen that lists the
// 30 ship-combat-actions records (Vehicle tab -> CombatActionsMapper.getActionsForCrewPosition). _executeAction resolves the clicked key against
// CombatActionsMapper.getAllCombatActions only, so a ship action key is never found.
import fs from 'node:fs';
import { notes, check, finish, CombatActionsMapper } from './_sheet-harness.mjs';
const { SWSECombatActionBrowser } = await import('/systems/foundryvtt-swse/scripts/apps/combat-action-browser.js');

const read = (f) => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
CombatActionsMapper._combatActions = read('packs/combat-actions.db');
CombatActionsMapper._shipCombatActions = read('packs/ship-combat-actions.db');
CombatActionsMapper._initialized = true;

const listed = CombatActionsMapper.getActionsForCrewPosition('gunner');
const fire = listed.find((a) => a.name === 'Fire Weapon');
check('precondition: the Vehicle tab lists "Fire Weapon" for the gunner', !!fire, `listed=${listed.map((a) => a.name)}`);

const runnerCalls = [];
const vehicle = { name: 'Ship', type: 'vehicle', sheet: {} };           // the real vehicle sheet defines no _runCanonicalCombatAction
globalThis.canvas = { tokens: { controlled: [{ actor: vehicle }] } };
notes.warn.length = notes.info.length = notes.error.length = 0;
await SWSECombatActionBrowser.prototype._executeAction.call({}, fire.key, 'vehicle');
const said = [...notes.warn, ...notes.info, ...notes.error];
check('H1 clicking a ship action produces an outcome the user can see (a run, or an explicit "cannot run from here")', said.length > 0 || runnerCalls.length > 0, 'silent: the key is not found in the character catalog and the handler returns nothing');

// A ship action with a runner on the sheet must reach it by its explicit key (the same contract as character actions).
vehicle.sheet = { _runCanonicalCombatAction: async (k, a, o) => { runnerCalls.push([k, a?.name, o?.source]); return { ok: true }; } };
await SWSECombatActionBrowser.prototype._executeAction.call({}, fire.key, 'vehicle');
check('H2 a ship action reaches the sheet runner by its explicit key when a runner exists', runnerCalls.length === 1 && runnerCalls[0][0] === fire.key, `calls=${JSON.stringify(runnerCalls)}`);
finish();
