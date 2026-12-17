/**
 * `/testbot` launcher for the SWSE Playtest Bot QA Console (GM-only, development tooling).
 *
 * The console lives in tools/playtest-bot/, which the release packager excludes (scripts/build/package-system.js), so it
 * exists only in development checkouts. This module therefore imports nothing from tools/ at load time: the console is
 * loaded on demand when a GM types /testbot, and a build without tools/ answers with a notice instead of an error.
 * Like /dice, /testbot is a launcher alias (command-definitions.js LAUNCHER_ALIASES), not one of the 150 catalog commands.
 */

import { registerCommandLauncher } from "/systems/foundryvtt-swse/scripts/commands/register-commands.js";

export const PLAYTEST_CONSOLE_MODULE = '/systems/foundryvtt-swse/tools/playtest-bot/live/qa-console.mjs';

export async function openPlaytestBotConsole({ user = globalThis.game?.user, notify = globalThis.ui?.notifications, load = (path) => import(path) } = {}) {
  if (user?.isGM !== true) {
    notify?.warn?.('/testbot is GM-only.');
    return null;
  }
  let module;
  try {
    module = await load(PLAYTEST_CONSOLE_MODULE);
  } catch (_err) {
    notify?.warn?.('The SWSE Playtest Bot is only available in a development checkout of the system (tools/ is not part of release packages).');
    return null;
  }
  return module.openPlaytestConsole();
}

export function registerPlaytestBotLauncher() {
  registerCommandLauncher('playtest-console', () => openPlaytestBotConsole()); // /testbot
}

export default registerPlaytestBotLauncher;
