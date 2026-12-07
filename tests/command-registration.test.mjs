import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
const api = { ApplicationV2: class {}, DialogV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.foundry = { ...(globalThis.foundry ?? {}), applications: { ...(globalThis.foundry?.applications ?? {}), api, sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} }, apps: {} } };
// Registration is deterministic and idempotent, never claims Foundry's own commands, and handles only /swse and its aliases.
const { HooksRegistry } = await import('/systems/foundryvtt-swse/scripts/infrastructure/hooks/hooks-registry.js');
const registered = []; const real = HooksRegistry.register; HooksRegistry.register = (hook, fn, opts) => { registered.push({ hook, fn, opts }); };
const { registerSwseCommands, registerCommandLauncher, registerCommandRoller, getCommandRollers } = await import('/systems/foundryvtt-swse/scripts/commands/register-commands.js');
registerSwseCommands(); registerSwseCommands(); registerSwseCommands();
assert.equal(registered.length, 1, 'repeated registration adds the chat hook once'); assert.equal(registered[0].hook, 'chatMessage'); assert.equal(registered[0].opts.id, 'swse-command-registry');
HooksRegistry.register = real;

// the hook must claim only SWSE commands; it must be synchronous so Foundry can suppress the raw text
game.user = { id: 'u1', isGM: false }; game.users = []; globalThis.canvas = { tokens: { controlled: [], placeables: [] } };
globalThis.ui = { ...(globalThis.ui ?? {}), notifications: { warn() {}, error() {} } };
globalThis.ChatMessage = { create: async (d) => d, getSpeaker: () => ({ alias: 'SWSE' }), getWhisperRecipients: () => [] };
const hook = registered[0].fn;
for (const text of ['hello table', '/r 1d20', '/roll 2d6+3', '/gmroll 1d20', '/w gm hi', '/me waves', '/macro x', '']) assert.equal(hook({}, text), undefined, `${JSON.stringify(text)} is not claimed`);
for (const text of ['/swse help', '/swse nonsense', '/levelup', '/skill stealth', '/dice']) assert.equal(hook({}, text), false, `${text} is claimed and suppressed`);

// runner/launcher registration is name-keyed: a second registration replaces rather than stacks
const a = async () => ({ cancelled: true }); const b = async () => ({ cancelled: false });
registerCommandRoller('probe', a); registerCommandRoller('probe', b);
assert.equal(getCommandRollers().probe, b);
registerCommandLauncher('probe', () => {}); registerCommandLauncher('probe', () => {});
console.log('command-registration OK');
