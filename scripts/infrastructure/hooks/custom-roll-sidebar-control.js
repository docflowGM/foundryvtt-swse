/**
 * Custom roll right-sidebar launcher.
 *
 * The docked Chat sidebar has no window frame, so it has no header and its header controls are never drawn: that hook only reaches a
 * popped-out Chat window. The docked sidebar gets one button beside the chat controls, added once and left alone on later renders.
 */

import { HooksRegistry } from "/systems/foundryvtt-swse/scripts/infrastructure/hooks/hooks-registry.js";
import { registerCommandLauncher, registerCommandRoller } from "/systems/foundryvtt-swse/scripts/commands/register-commands.js";
import { rollSkillWithConfig } from "/systems/foundryvtt-swse/scripts/rolls/skills.js";
import { CustomRollDialog } from "/systems/foundryvtt-swse/scripts/apps/custom-roll/custom-roll-dialog.js";

function isChatSidebarApp(app) {
  const name = String(app?.constructor?.name ?? '');
  const id = String(app?.id ?? app?.options?.id ?? '');
  const tab = String(app?.tabName ?? app?.options?.tabName ?? app?.category ?? '');

  return name === 'ChatLog'
    || name === 'ChatMessages'
    || id === 'chat'
    || tab === 'chat';
}

const LAUNCHER_CLASS = 'swse-dice-console-launcher';

/** Adds the launcher to the docked chat once. Returns the button when it added one. */
export function addDockedLauncher(element, doc = globalThis.document) {
  const root = element?.querySelector ? element : element?.[0];
  if (!root?.querySelector) return null;
  // The controls move with the chat input (sidebar, or the floating input when the sidebar is collapsed), so look document-wide too.
  const host = root.querySelector('#chat-controls .control-buttons, #chat-controls') ?? doc.querySelector?.('#chat-controls .control-buttons, #chat-controls');
  if (!host || doc.querySelector?.(`.${LAUNCHER_CLASS}`)) return null;
  const button = doc.createElement('button');
  button.type = 'button';
  button.className = `ui-control ${LAUNCHER_CLASS}`;
  button.setAttribute('aria-label', 'Dice Console');
  button.dataset.tooltip = 'Dice Console';
  const icon = doc.createElement('i');
  icon.className = 'swse-d20-icon';
  icon.setAttribute('aria-hidden', 'true');
  button.append(icon);
  button.addEventListener('click', (event) => { event.preventDefault(); CustomRollDialog.open(); });
  host.prepend(button);
  return button;
}

export function registerCustomRollSidebarControl() {
  registerCommandLauncher('dice-console', () => CustomRollDialog.open()); // /dice
  registerCommandRoller('skill', async (actor, key) => ({ cancelled: (await rollSkillWithConfig(actor, key)) === null })); // /swse roll skill
  HooksRegistry.register('renderChatLog', (_app, element) => { addDockedLauncher(element); }, {
    id: 'swse-dice-console-docked-launcher',
    priority: 0,
    description: 'Adds the Dice Console launcher to the docked Chat sidebar, once.',
    category: 'ui'
  });
  HooksRegistry.register('getHeaderControlsApplicationV2', (app, controls) => {
    if (!isChatSidebarApp(app) || !Array.isArray(controls)) return;
    if (controls.some(control => control?.action === 'swse-custom-roll')) return;

    controls.unshift({
      action: 'swse-custom-roll',
      icon: 'swse-d20-icon',
      label: 'Dice Console',
      visible: true,
      handler: () => CustomRollDialog.open()
    });
  }, {
    id: 'swse-custom-roll-sidebar-control',
    priority: 0,
    description: 'Adds the Dice Console launcher to the header of a popped-out Chat window.',
    category: 'ui'
  });
}

export default registerCustomRollSidebarControl;
