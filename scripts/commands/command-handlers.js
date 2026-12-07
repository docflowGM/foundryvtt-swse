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

const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

async function say(ctx, title, lines) {
  if (typeof ctx?.reply === 'function') {
    await ctx.reply({ html: `<div class="swse-command-reply"><h4>${esc(title)}</h4><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>` });
  }
}

/** Read-only: report an actor's data. Reads the same derived/system fields the character sheet displays; writes nothing. */
function readOnly(build) {
  return {
    availability: AVAILABILITY.AVAILABLE,
    readOnly: true,
    async run({ actors, ctx }) {
      const results = [];
      for (const actor of actors) {
        const { title, lines, data } = build(actor);
        await say(ctx, `${actor.name}: ${title}`, lines);
        results.push({ actorId: actor.id, ...data });
      }
      return { results };
    }
  };
}

/**
 * Roll commands never roll here: they hand the actor to a runner injected by the rolls owner (ctx.rollers), which opens the canonical
 * pre-roll dialog first. A cancelled dialog returns { cancelled: true } and nothing is rolled, spent or posted.
 */
function rollHandler(rollerName, resolveKey, noun) {
  return {
    availability: AVAILABILITY.AVAILABLE,
    preRoll: true,
    async run({ args, actors, ctx }) {
      const runner = ctx?.rollers?.[rollerName];
      if (typeof runner !== 'function') throw new Error('The roll system is not available in this session.');
      const results = [];
      for (const actor of actors) {
        const key = resolveKey ? resolveKey(actor, args) : true;
        if (!key) throw new Error(`Unknown ${noun} "${args[noun] ?? ''}" for ${actor.name}.`);
        const out = await runner(actor, key === true ? undefined : key);
        results.push({ actorId: actor.id, ...(noun ? { [noun]: key } : {}), cancelled: out?.cancelled === true });
      }
      return { results };
    }
  };
}
const matchKey = (table, wanted) => Object.keys(table ?? {}).find((k) => k.toLowerCase() === String(wanted ?? '').toLowerCase()) ?? null;

const itemsOf = (actor, types) => [...(actor.items ?? [])].filter((i) => types.includes(i.type));

export const COMMAND_HANDLERS = Object.freeze({
  'player.help': helpHandler('player'),
  'gm.help': helpHandler('gm'),

  'player.initiative': rollHandler('initiative', null, null),
  'player.roll.skill': rollHandler('skill', (a, args) => matchKey(a.system?.skills, args.skill), 'skill'),

  'player.roll.ability': rollHandler('ability', (a, args) => matchKey({ ...(a.system?.abilities ?? {}), ...(a.system?.attributes ?? {}), ...(a.system?.derived?.attributes ?? {}) }, args.ability), 'ability'),

  'player.status': readOnly((a) => {
    const hp = { value: num(a.system?.hp?.value), max: num(a.system?.hp?.max) };
    const step = num(a.system?.conditionTrack?.current);
    return { title: 'Status', lines: [`HP ${hp.value} / ${hp.max}`, `Condition track step ${step}`], data: { hp, conditionStep: step } };
  }),
  'player.defenses': readOnly((a) => {
    const d = a.system?.derived?.defenses ?? {};
    const out = { reflex: d.reflex?.total ?? null, fortitude: d.fortitude?.total ?? null, will: d.will?.total ?? null };
    return { title: 'Defenses', lines: [`Reflex ${out.reflex ?? '—'}`, `Fortitude ${out.fortitude ?? '—'}`, `Will ${out.will ?? '—'}`], data: out };
  }),
  'player.skills': readOnly((a) => {
    const skills = Object.entries(a.system?.derived?.skills ?? {}).map(([key, v]) => ({ key, total: num(v?.total) })).sort((x, y) => x.key.localeCompare(y.key));
    return { title: 'Skills', lines: skills.length ? skills.map((x) => `${x.key}: ${x.total >= 0 ? '+' : ''}${x.total}`) : ['No derived skill data.'], data: { skills } };
  }),
  'player.credits': readOnly((a) => {
    const credits = num(a.system?.credits);
    return { title: 'Credits', lines: [`${credits.toLocaleString('en-US')} credits`], data: { credits } };
  }),
  'player.inventory': readOnly((a) => {
    const items = itemsOf(a, ['weapon', 'armor', 'equipment', 'upgrade']).map((i) => ({ id: i.id, name: i.name, type: i.type }));
    return { title: 'Inventory', lines: items.length ? items.map((i) => `${i.name} (${i.type})`) : ['No items.'], data: { items } };
  }),
  'player.feats': readOnly((a) => {
    const feats = itemsOf(a, ['feat']).map((i) => i.name).sort();
    return { title: 'Feats', lines: feats.length ? feats : ['No feats.'], data: { feats } };
  }),
  'player.talents': readOnly((a) => {
    const talents = itemsOf(a, ['talent']).map((i) => i.name).sort();
    return { title: 'Talents', lines: talents.length ? talents : ['No talents.'], data: { talents } };
  }),
  'player.conditions': readOnly((a) => {
    const step = num(a.system?.conditionTrack?.current);
    return { title: 'Conditions', lines: [`Condition track step ${step}`], data: { conditionStep: step } };
  }),

  // Launcher: opens the canonical progression (ProgressionShell via launchProgression, bound by the progression owner).
  // The command writes nothing; the shell commits through the progression finalizer.
  'player.levelup': {
    availability: AVAILABILITY.LAUNCHER,
    async run({ actors, ctx }) {
      const open = ctx?.launchers?.levelup;
      if (typeof open !== 'function') throw new Error('Level-up is not available in this session.');
      await open({ actor: actors[0] });
      return { opened: actors[0].id };
    }
  },

  // Launcher: opens the actor's own sheet. Foundry document API only; ownership was enforced by the dispatcher.
  'player.sheet': {
    availability: AVAILABILITY.LAUNCHER,
    async run({ actors }) {
      const actor = actors[0];
      await actor.sheet?.render?.(true);
      return { opened: actor.id };
    }
  }
});
