/**
 * Single registration layer for SWSE chat commands. Idempotent (HooksRegistry de-duplicates by id) and owns no mechanics:
 * it hands the line to the dispatcher and replies through SWSEChat. Foundry's own commands are never claimed.
 */
import { HooksRegistry } from "/systems/foundryvtt-swse/scripts/infrastructure/hooks/hooks-registry.js";
import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";
import { parseCommandLine } from "/systems/foundryvtt-swse/scripts/commands/command-parser.js";
import { dispatchCommand } from "/systems/foundryvtt-swse/scripts/commands/command-dispatcher.js";
import { defaultProviders } from "/systems/foundryvtt-swse/scripts/commands/command-target-resolver.js";

async function whisperToSelf(content) {
  return SWSEChat.postHTML({ content, whisper: [game.user.id], speaker: { alias: 'SWSE' } });
}

// Launchers are bound by the modules that own the surface (e.g. the Dice Console sidebar control), so this layer imports no application.
const LAUNCHERS = {};
export function registerCommandLauncher(name, open) { LAUNCHERS[name] = open; }

// Roll runners are bound by the rolls owner for the same reason: each opens the canonical pre-roll dialog before any dice are rolled.
const ROLLERS = {};
export function registerCommandRoller(name, run) { ROLLERS[name] = run; }
export const getCommandRollers = () => ROLLERS; // read by the Dice Console category launchers

async function run(line) {
  const result = await dispatchCommand(line, {
    user: game.user,
    providers: defaultProviders(),
    launchers: LAUNCHERS,
    rollers: ROLLERS,
    reply: ({ html }) => whisperToSelf(html),
    confirm: async (preview) => foundry.applications.api.DialogV2.confirm({
      window: { title: 'Confirm SWSE command' },
      content: `<p>${String(preview?.summary ?? 'Run this command?').replace(/[<>&]/g, '')}</p>`,
      rejectClose: false
    })
  });
  if (result.status !== 'ok' && result.status !== 'ignored' && result.message) {
    ui.notifications?.[result.status === 'error' ? 'error' : 'warn']?.(result.message);
  }
}

let registered = false;

export function registerSwseCommands() {
  if (registered) return;
  registered = true;
  HooksRegistry.register('chatMessage', (_log, message) => {
    const parsed = parseCommandLine(message);
    if (!parsed.ok && (parsed.code === 'NOT_A_COMMAND' || parsed.code === 'NOT_SWSE')) return undefined;
    run(message).catch((err) => ui.notifications?.error?.(err?.message ?? String(err)));
    return false; // handled: stop Foundry from posting the raw text
  }, {
    id: 'swse-command-registry',
    priority: 0,
    description: 'Routes /swse commands and SWSE aliases to the command dispatcher.',
    category: 'chat'
  });
}

export default registerSwseCommands;
