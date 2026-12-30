import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';

registerFoundryPathLoader();

// FC-025 (honest failure): a player cannot write the world-scoped approval queue. The attribute-override
// request must not announce "GM approval requested" when the queue write was refused. Offline: the queue
// write is a fake that refuses or accepts; the production _requestSpeciesFixedOverride runs unmodified.
globalThis.window ??= globalThis;
globalThis.document ??= { addEventListener() {}, createElement() { return { style: {}, classList: { add() {}, remove() {} }, addEventListener() {} }; }, body: {} };
globalThis.navigator ??= { userAgent: 'node' };
const foundry = (globalThis.foundry ??= {});
foundry.applications ??= {};
foundry.applications.api ??= { ApplicationV2: class {}, HandlebarsApplicationMixin: Base => Base, DialogV2: class {} };

const src = fs.readFileSync(new URL('../scripts/apps/progression-framework/steps/attribute-step.js', import.meta.url), 'utf8')
  .replace(/^\s*import\s[\s\S]*?\sfrom\s['"][^'"]+['"];?\s*$/gm, '');
const { AttributeStep } = await import('data:text/javascript;charset=utf-8,' + encodeURIComponent('class ProgressionStepPlugin {}\n' + src));

console.warn = () => {}; // the production catch logs the refused write
const notes = [];
globalThis.ui = { notifications: { info: m => notes.push(['info', m]), warn: m => notes.push(['warn', m]), error: m => notes.push(['error', m]) } };
globalThis.game = { user: { id: 'p1', name: 'Player', isGM: false }, users: { contents: [{ id: 'gm1', isGM: true }] } };
let writes = 0; let refuse = false;
globalThis.SettingsHelper = {
  getArray: () => [],
  set: async () => { writes += 1; if (refuse) throw new Error('User Player lacks permission to create Setting'); }
};

function mk() {
  const s = Object.create(AttributeStep.prototype);
  s._speciesFixedOverrideRequested = false;
  s._getSpeciesAttributeOverride = () => ({ label: 'Fixed array' });
  return s;
}
const shell = { actor: { id: 'a1', name: 'Hero' } };

{ // queue write refused: no success announcement, honest warning, nothing claims the GM can see it
  notes.length = 0; refuse = true; writes = 0;
  await mk()._requestSpeciesFixedOverride(shell);
  assert.equal(writes, 1);
  assert.ok(!notes.some(([k, m]) => k === 'info' && /GM approval requested/.test(m)), 'must not announce a request the GM will never see');
  assert.ok(notes.some(([k, m]) => k === 'warn' && /NOT be saved/.test(m)), 'player is told the request was not saved');
}
{ // queue write accepted: original success message unchanged
  notes.length = 0; refuse = false; writes = 0;
  await mk()._requestSpeciesFixedOverride(shell);
  assert.equal(writes, 1);
  assert.ok(notes.some(([k, m]) => k === 'info' && /GM approval requested/.test(m)));
  assert.ok(!notes.some(([k]) => k === 'warn'));
}
console.log('fc025-attribute-override-honest-queue: ok');
