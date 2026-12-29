/** Help generated directly from the catalog (single source: command-definitions.js). Pure. */
import { ALL_COMMANDS, BLOCKERS } from './command-definitions.js';

const PERMISSION_TEXT = { gm: 'GM only', owner: 'Actor owner', user: 'Any user' };

export function describeCommand(def, availability) {
  const status = availability.availability === 'NOT_YET_AVAILABLE'
    ? `Registered command — mechanical integration not yet available (${BLOCKERS[availability.blocker] ?? availability.blocker}).`
    : availability.availability === 'LAUNCHER' ? 'Available (opens an existing workflow).' : 'Available.';
  return {
    id: def.id, path: def.path, description: def.description, example: def.example, permission: PERMISSION_TEXT[def.permission],
    targets: def.targets.multiplicity, parameters: def.params.map((p) => `${p.name}${p.required ? '' : '?'}:${p.type}`),
    mutating: def.mutating, confirmation: def.confirm, rolls: def.producesRoll, authority: def.authority, status, availability: availability.availability
  };
}

/** @param {{audience?:'player'|'gm', query?:string, availabilityOf:(def)=>{availability:string, blocker?:string}}} opts */
export function buildHelp({ audience = 'player', query = '', availabilityOf }) {
  const q = String(query ?? '').trim().toLowerCase();
  if (q) {
    const hits = ALL_COMMANDS.filter((c) => c.audience === audience && (c.path === q || c.name === q || c.path.startsWith(`${q} `) || c.name.startsWith(`${q} `)));
    const wide = hits.length ? hits : ALL_COMMANDS.filter((c) => c.path === q || c.name === q);
    if (!wide.length) return { ok: false, message: `No command matches "${q}". Try /swse help.` };
    return { ok: true, entries: wide.map((c) => describeCommand(c, availabilityOf(c))) };
  }
  const groups = new Map();
  for (const c of ALL_COMMANDS.filter((x) => x.audience === audience)) {
    const availability = availabilityOf(c).availability;
    // Owner decision D8 (FC-017): ordinary users are not offered commands that have no handler yet. The catalog entry and
    // `/swse help <command>` stay honest; GM help still lists planned commands, marked as planned.
    if (audience !== 'gm' && availability === 'NOT_YET_AVAILABLE') continue;
    if (!groups.has(c.category)) groups.set(c.category, []);
    groups.get(c.category).push({ path: c.path, description: c.description, availability });
  }
  return { ok: true, audience, groups: [...groups].map(([category, commands]) => ({ category, commands })) };
}

export function renderHelpHtml(help) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  if (!help.ok) return `<p>${esc(help.message)}</p>`;
  if (help.entries) return help.entries.map((e) => `<div class="swse-command-help"><h4>${esc(e.example)}</h4><p>${esc(e.description)}</p><ul><li>Permission: ${esc(e.permission)}</li><li>Targets: ${esc(e.targets)}</li><li>Parameters: ${esc(e.parameters.join(', ') || 'none')}</li><li>${esc(e.status)}</li></ul></div>`).join('');
  return help.groups.map((g) => `<div class="swse-command-help"><h4>${esc(g.category)}</h4><ul>${g.commands.map((c) => `<li><code>/swse ${esc(c.path)}</code> — ${esc(c.description)}${c.availability === 'NOT_YET_AVAILABLE' ? ' <em>(planned)</em>' : ''}</li>`).join('')}</ul></div>`).join('');
}
