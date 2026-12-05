/**
 * Dispatcher: parse -> availability -> targets -> permission -> confirmation -> handler. Never mutates anything itself.
 * Context is injected: { user, providers, confirm(preview) => Promise<boolean>, reply(result) }.
 */
import { parseCommandLine } from './command-parser.js';
import { resolveTargets } from './command-target-resolver.js';
import { checkCommandPermission } from './command-permissions.js';
import { availabilityOf, getHandler } from './command-registry.js';
import { AVAILABILITY, BLOCKERS } from './command-definitions.js';

const fail = (status, message, extra = {}) => ({ status, message, ...extra });

/** @returns {Promise<{status:'ok'|'ignored'|'denied'|'unavailable'|'invalid'|'cancelled'|'error', message?:string}>} */
export async function dispatchCommand(text, ctx = {}) {
  const parsed = parseCommandLine(text);
  if (!parsed.ok) {
    if (parsed.code === 'NOT_A_COMMAND' || parsed.code === 'NOT_SWSE') return { status: 'ignored' };
    return fail('invalid', parsed.message);
  }
  if (parsed.launcher) {
    const launcher = ctx.launchers?.[parsed.launcher];
    return launcher ? (await launcher(ctx), { status: 'ok' }) : fail('unavailable', 'That launcher is not available in this session.');
  }
  const { command: def, args } = parsed;

  // Permission that does not depend on actors is checked first so a player never learns anything about a GM command's targets.
  const early = checkCommandPermission(def, { user: ctx.user, actors: [] });
  if (!early.ok) return fail('denied', early.reason);

  const avail = availabilityOf(def);
  if (avail.availability === AVAILABILITY.NOT_YET_AVAILABLE) {
    return fail('unavailable', `${def.example} — registered command; mechanical integration not yet available. ${BLOCKERS[avail.blocker] ?? ''}`.trim(), { blocker: avail.blocker });
  }

  const resolved = resolveTargets(parsed.targets, def, ctx.providers);
  if (!resolved.ok) return fail('invalid', resolved.message);
  const full = checkCommandPermission(def, { user: ctx.user, actors: resolved.actors });
  if (!full.ok) return fail('denied', full.reason);

  const handler = getHandler(def);
  if (def.confirm) {
    const preview = typeof handler.preview === 'function' ? await handler.preview({ def, args, actors: resolved.actors, user: ctx.user }) : { summary: def.example };
    const ok = typeof ctx.confirm === 'function' ? await ctx.confirm(preview) : false;
    if (!ok) return fail('cancelled', 'Cancelled: nothing was changed.');
  }
  try {
    const out = await handler.run({ def, args, actors: resolved.actors, user: ctx.user, ctx });
    return { status: 'ok', ...(out ?? {}) };
  } catch (err) {
    return fail('error', err?.message ?? String(err));
  }
}
