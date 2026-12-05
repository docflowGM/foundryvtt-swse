/**
 * Command registry: catalog + handler bindings. Definitions are data (command-definitions.js); handlers are separate modules that delegate
 * to existing V2 authorities (command-handlers.js). A command is operational only when a handler is bound; nothing is faked.
 */
import { ALL_COMMANDS, AVAILABILITY } from './command-definitions.js';
import { COMMAND_HANDLERS } from './command-handlers.js';

const BY_ID = new Map(ALL_COMMANDS.map((c) => [c.id, c]));

export function getCommandById(id) { return BY_ID.get(id) ?? null; }

export function getHandler(def) { return COMMAND_HANDLERS[def.id] ?? null; }

/** Effective availability: bound handler wins over the planned default. */
export function availabilityOf(def) {
  const handler = getHandler(def);
  if (!handler) return { availability: AVAILABILITY.NOT_YET_AVAILABLE, blocker: def.blocker };
  return { availability: handler.availability, blocker: null };
}

export function availabilityMatrix() {
  const rows = ALL_COMMANDS.map((c) => ({ id: c.id, audience: c.audience, ...availabilityOf(c) }));
  const count = (pred) => rows.filter(pred).length;
  return {
    registered: rows.length,
    player: count((r) => r.audience === 'player'),
    gm: count((r) => r.audience === 'gm'),
    available: count((r) => r.availability === AVAILABILITY.AVAILABLE),
    launcher: count((r) => r.availability === AVAILABILITY.LAUNCHER),
    unavailable: count((r) => r.availability === AVAILABILITY.NOT_YET_AVAILABLE),
    rows
  };
}
