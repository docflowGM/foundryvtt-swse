import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
registerFoundryPathLoader();
// F-HOL-009: HolonetStorage (an engine-layer module) reaches the shell mutation guard through the UI port instead of importing a presentation module.
const src = readFileSync(new URL('../scripts/holonet/subsystems/holonet-storage.js', import.meta.url), 'utf8');
assert.doesNotMatch(src, /from ['"][^'"]*\/ui\/shell\//, 'no import of scripts/ui/shell/*');
assert.match(src, /withShellDocumentMutationPort\(null, fn\)/);
const ports = await import('/systems/foundryvtt-swse/scripts/utils/ui-ports.js');
// Without a registered guard (headless) the write simply runs; with one, the write goes through it.
assert.equal(await ports.withShellDocumentMutationPort(null, async () => 'ran'), 'ran');
const seen = []; ports.registerUiPort('shellMutationGuard', { withDocumentMutation: (host, fn) => { seen.push(host); return fn(); } });
assert.equal(await ports.withShellDocumentMutationPort(null, async () => 'guarded'), 'guarded'); assert.deepEqual(seen, [null]);
console.log('holonet-storage-ui-port OK');
