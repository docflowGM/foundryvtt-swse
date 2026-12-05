/**
 * Handler bindings (id -> { availability, run, preview? }). Each handler must only delegate to the authority named by its definition and must
 * never write actor data or credits itself. Only verified, tested operations are bound; everything else stays NOT_YET_AVAILABLE.
 */
import { AVAILABILITY } from './command-definitions.js';
import { buildHelp, renderHelpHtml } from './command-help.js';

function helpHandler(audience) {
  return {
    availability: AVAILABILITY.AVAILABLE,
    async run({ args, ctx }) {
      // lazy import: registry -> handlers -> registry would otherwise form a cycle
      const { availabilityOf } = await import('./command-registry.js');
      const help = buildHelp({ audience, query: args.command ?? '', availabilityOf });
      const html = renderHelpHtml(help);
      if (typeof ctx?.reply === 'function') await ctx.reply({ html });
      return { help };
    }
  };
}

export const COMMAND_HANDLERS = Object.freeze({
  'player.help': helpHandler('player'),
  'gm.help': helpHandler('gm')
});
