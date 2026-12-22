/**
 * The DOM a progression step's controls live in, whichever way the shell is mounted.
 *
 * In its own window that is the application's element. Inside the holopad the application is never rendered itself, so `shell.element` is
 * empty there and `getRootElement()` answers with the datapad surface instead. Steps must ask here: a step that reads `shell.element`
 * leaves its search boxes, name fields and buttons unwired in the datapad.
 */
export function progressionRoot(shell) {
  return shell?.getRootElement?.() ?? shell?.element ?? null;
}
