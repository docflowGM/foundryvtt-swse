import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// /testbot: GM-only launcher for the Playtest Bot QA Console. The console lives in tools/ (excluded from release packages),
// so the launcher loads it on demand and answers a build without tools/ with a notice, never an error.
for (const l of ['log', 'info', 'debug', 'warn']) console[l] = () => {};
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.window = globalThis.window ?? { addEventListener() {}, removeEventListener() {} };
globalThis.localStorage = globalThis.localStorage ?? { getItem: () => null, setItem() {}, removeItem() {} };

const { openPlaytestBotConsole, PLAYTEST_CONSOLE_MODULE } = await import('/systems/foundryvtt-swse/scripts/infrastructure/hooks/playtest-bot-launcher.js');
const notices = [];
const notify = { warn: (m) => notices.push(m) };

// non-GM: refused, nothing loaded
let loaded = 0;
assert.equal(await openPlaytestBotConsole({ user: { isGM: false }, notify, load: async () => { loaded += 1; return {}; } }), null);
assert.equal(loaded, 0);
assert.match(notices.at(-1), /GM-only/);

// release build (tools/ missing): a notice, not a throw
assert.equal(await openPlaytestBotConsole({ user: { isGM: true }, notify, load: async () => { throw new TypeError('Failed to fetch dynamically imported module'); } }), null);
assert.match(notices.at(-1), /development checkout/);

// development checkout: the console module is loaded from tools/ and opened
let requested = null;
const opened = await openPlaytestBotConsole({ user: { isGM: true }, notify, load: async (path) => { requested = path; return { openPlaytestConsole: () => 'console' }; } });
assert.equal(opened, 'console');
assert.equal(requested, PLAYTEST_CONSOLE_MODULE);
assert.match(PLAYTEST_CONSOLE_MODULE, /\/tools\/playtest-bot\/live\/qa-console\.mjs$/);

process.stdout.write('command-testbot-launcher: ok\n');
