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
for (const text of ['hello table', '/r 1d20', '/roll 2d6+3', '/roll # flavor', '/gmroll', '/gmroll 1d20', '/blindroll 1d20', '/selfroll 1d20', '/publicroll 1d20', '/w gm hi', '/me waves', '/macro x', '']) assert.equal(hook({}, text), undefined, `${JSON.stringify(text)} is not claimed`);
for (const text of ['/swse help', '/swse nonsense', '/levelup', '/skill stealth', '/dice', '/testbot', '/r', '/roll', '/ROLL ', '<p>/roll</p>', '<p>/r&nbsp;</p>']) assert.equal(hook({}, text), false, `${text} is claimed and suppressed`);
// Foundry v14: the chat editor hands the hook HTML ("<p>/testbot</p>"; Foundry's own ChatLog.parse reads its text content).
// Before normalization every SWSE command fell through and Foundry threw "/testbot is not a valid chat message command".
for (const text of ['<p>hello table</p>', '<p>/r 1d20</p>', '<p>/roll 2d6+3</p>', '<p>/w gm hi</p>', '<p></p>', '<p><br></p>']) assert.equal(hook({}, text), undefined, `${JSON.stringify(text)} is not claimed (v14)`);
for (const text of ['<p>/swse help</p>', '<p>/levelup</p>', '<p>/skill stealth</p>', '<p>/dice</p>', '<p>/testbot</p>', '<p>/testbot&nbsp;</p>', '<p>/testbot\u00a0</p>']) assert.equal(hook({}, text), false, `${JSON.stringify(text)} is claimed and suppressed (v14)`);
{
  const { chatMessageText, parseCommandLine } = await import('/systems/foundryvtt-swse/scripts/commands/command-parser.js');
  assert.equal(chatMessageText('/testbot'), '/testbot', 'v13 plain text unchanged');
  assert.equal(chatMessageText('<p>/swse help</p>'), '/swse help');
  assert.equal(chatMessageText('<p>/swse <strong>help</strong></p>'), '/swse help', 'inline formatting does not split the command');
  assert.equal(chatMessageText('<p>a &amp; b &lt;c&gt; &#39;d&#39;</p>'), "a & b <c> 'd'", 'entities decoded like the DOM');
  assert.equal(chatMessageText('<p>line1<br>line2</p>'), 'line1\nline2', '<br> becomes a newline, as in Foundry\'s parse');
  assert.deepEqual(parseCommandLine('<p>/testbot</p>'), parseCommandLine('/testbot'), 'HTML and plain forms parse identically');
}

// runner/launcher registration is name-keyed: a second registration replaces rather than stacks
const a = async () => ({ cancelled: true }); const b = async () => ({ cancelled: false });
registerCommandRoller('probe', a); registerCommandRoller('probe', b);
assert.equal(getCommandRollers().probe, b);
registerCommandLauncher('probe', () => {}); registerCommandLauncher('probe', () => {});
// load order: modules that call registerCommandLauncher/registerCommandRoller/registerPartyRosterProvider at load time must never be in the
// static import closure of the registry modules, or the call would run before the registry module is initialised (startup crash).
{
  const fs = await import('node:fs'); const path = await import('node:path');
  const re = /(?:^|\n)\s*(?:import|export)\s[^;]*?from\s*["'](\/systems\/foundryvtt-swse\/[^"']+|\.{1,2}\/[^"']+)["']|(?:^|\n)\s*import\s*["'](\/systems\/foundryvtt-swse\/[^"']+)["']/g;
  const edges = (f) => { let src; try { src = fs.readFileSync(f, 'utf8'); } catch { return []; } const out = [];
    for (const m of src.matchAll(re)) { const q = m[1] || m[2]; const p = q.startsWith('/systems/foundryvtt-swse/') ? q.slice(25) : path.normalize(path.join(path.dirname(f), q)); if (p.endsWith('.js') && fs.existsSync(p)) out.push(p); } return out; };
  const closure = (root) => { const seen = new Set(); const st = [root]; while (st.length) { const f = st.pop(); if (seen.has(f)) continue; seen.add(f); st.push(...edges(f)); } return seen; };
  const registryClosure = new Set([...closure('scripts/commands/register-commands.js'), ...closure('scripts/commands/command-target-resolver.js')]);
  for (const binder of ['scripts/apps/progression-framework/progression-entry.js', 'scripts/combat/rolls/enhanced-rolls.js', 'scripts/engine/combat/combat-executor.js', 'scripts/ui/shell/gm/utils/gm-party-roster-service.js', 'scripts/infrastructure/hooks/custom-roll-sidebar-control.js']) {
    assert.ok(!registryClosure.has(binder), `${binder} binds into the command registry at load time but is also statically imported by it (cycle)`);
  }
}
console.log('command-registration OK');
