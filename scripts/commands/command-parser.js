/**
 * Command parser: text -> structured invocation. Pure (no Foundry globals). It never executes anything.
 * Grammar: `/swse [gm] <path words> [args...] [@target ...]`; short aliases (`/pay 100 @actor:"Han"`) expand through NAMESPACE_ALIASES.
 */
import { ALL_COMMANDS, NAMESPACE_ALIASES, LAUNCHER_ALIASES, BARE_ROLL_LAUNCHERS, RESERVED_NATIVE_COMMANDS } from './command-definitions.js';

export const MAX_COMMAND_LENGTH = 500;
const TARGET_FORMS = new Set(['selected', 'target', 'party', 'scene', 'vehicle', 'player']);

const BY_PATH = new Map(ALL_COMMANDS.map((c) => [c.path, c]));

export function tokenize(text) {
  const tokens = [];
  const re = /"((?:[^"\\]|\\.)*)"|(@actor:"(?:[^"\\]|\\.)*")|(\S+)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m[2] !== undefined) tokens.push(m[2]);
    else if (m[1] !== undefined) tokens.push({ quoted: m[1].replace(/\\(.)/g, '$1') });
    else tokens.push(m[3]);
  }
  return tokens;
}

/** Parse one `@...` reference. Returns { kind, value? } or null when the token is not a target reference. */
export function parseTargetRef(token) {
  if (typeof token !== 'string' || !token.startsWith('@')) return null;
  const actor = token.match(/^@actor:"((?:[^"\\]|\\.)*)"$/);
  if (actor) return { kind: 'actor', value: actor[1].replace(/\\(.)/g, '$1') };
  const id = token.match(/^@id:([A-Za-z0-9]{16})$/);
  if (id) return { kind: 'id', value: id[1] };
  const kind = token.slice(1);
  return TARGET_FORMS.has(kind) ? { kind } : { kind: 'invalid', value: token };
}

function coerce(type, raw) {
  const s = typeof raw === 'object' ? raw.quoted : raw;
  if (type === 'int') return /^[+-]?\d{1,12}$/.test(s) ? { value: Number(s) } : { error: `expected a whole number, got "${s}"` };
  if (type === 'boolean') {
    if (/^(true|on|yes|1)$/i.test(s)) return { value: true };
    if (/^(false|off|no|0)$/i.test(s)) return { value: false };
    return { error: `expected on/off, got "${s}"` };
  }
  return { value: s };
}

/**
 * @returns {{ok:true, command, args:Object, targets:Array, via:string}
 *   | {ok:true, launcher:string}
 *   | {ok:false, code:string, message:string}}
 */
const HTML_ENTITIES = Object.freeze({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", nbsp: ' ' });

/**
 * The plain text of a chat message as Foundry itself reads it. Since v14 the chat input is a rich editor and
 * ChatLog.processMessage passes the chatMessage hook the message as HTML (e.g. "<p>/testbot</p>"); Foundry's own
 * ChatLog.parse turns <br> into newlines and matches on the text content. Without the same normalization every SWSE
 * command was "not a valid chat message command" on Foundry 14. Plain text (v13) passes through unchanged.
 */
export function chatMessageText(message) {
  const raw = String(message ?? '');
  if (!/[<&]/.test(raw)) return raw.replace(/\u00a0/g, ' ');
  const doc = globalThis.document;
  if (doc?.createElement) {
    const template = doc.createElement('template');
    template.innerHTML = raw;
    template.content.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
    return String(template.content.textContent ?? '').replace(/\u00a0/g, ' ');
  }
  // DOM-free fallback (offline tests): same result for the shapes the editor produces.
  return raw
    .replace(/<br\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, e) => {
      const k = e.toLowerCase();
      if (Object.hasOwn(HTML_ENTITIES, k)) return HTML_ENTITIES[k];
      if (k.startsWith('#x')) return String.fromCodePoint(parseInt(k.slice(2), 16));
      if (k.startsWith('#')) return String.fromCodePoint(parseInt(k.slice(1), 10));
      return m;
    })
    .replace(/\u00a0/g, ' ');
}

export function parseCommandLine(text) {
  const line = chatMessageText(text).trim();
  if (!line.startsWith('/')) return { ok: false, code: 'NOT_A_COMMAND', message: 'Not a command.' };
  if (line.length > MAX_COMMAND_LENGTH) return { ok: false, code: 'TOO_LONG', message: `Command exceeds ${MAX_COMMAND_LENGTH} characters.` };
  const tokens = tokenize(line);
  const head = String(tokens.shift() ?? '').slice(1).toLowerCase();
  if (!tokens.length && Object.hasOwn(BARE_ROLL_LAUNCHERS, head)) return { ok: true, launcher: BARE_ROLL_LAUNCHERS[head] };
  if (RESERVED_NATIVE_COMMANDS.includes(head)) return { ok: false, code: 'NOT_SWSE', message: 'Foundry core command.' };

  let words;
  let via = 'swse';
  if (head === 'swse') {
    words = tokens;
  } else if (Object.hasOwn(LAUNCHER_ALIASES, head)) {
    return { ok: true, launcher: LAUNCHER_ALIASES[head] };
  } else if (Object.hasOwn(NAMESPACE_ALIASES, head)) {
    words = [...NAMESPACE_ALIASES[head].split(' '), ...tokens];
    via = head;
  } else {
    return { ok: false, code: 'NOT_SWSE', message: 'Not an SWSE command.' };
  }
  if (!words.length) return { ok: true, command: BY_PATH.get('help'), args: {}, targets: [], via, implicitHelp: true };

  // Longest-prefix match of plain words against catalog paths (`gm grant credits`, `roll skill`, `help`).
  const plain = [];
  for (const w of words) { if (typeof w !== 'string' || w.startsWith('@')) break; plain.push(w.toLowerCase()); }
  let command = null; let used = 0;
  for (let n = Math.min(plain.length, 3); n >= 1 && !command; n -= 1) {
    const found = BY_PATH.get(plain.slice(0, n).join(' '));
    if (found) { command = found; used = n; }
  }
  if (!command) {
    const near = ALL_COMMANDS.filter((c) => c.path.startsWith(plain[0] ?? '') || c.path.split(' ').includes(plain[0] ?? '')).slice(0, 5).map((c) => c.path);
    return { ok: false, code: 'UNKNOWN_COMMAND', message: `Unknown command "${plain.join(' ')}".${near.length ? ` Did you mean: ${near.join(', ')}?` : ''}` };
  }

  const rest = words.slice(used);
  const targets = [];
  const positional = [];
  for (const w of rest) {
    const ref = parseTargetRef(typeof w === 'string' ? w : '');
    if (ref) {
      if (ref.kind === 'invalid') return { ok: false, code: 'BAD_TARGET', message: `Unknown target reference ${ref.value}.` };
      targets.push(ref);
    } else positional.push(w);
  }

  const args = {};
  const problems = [];
  const lastIsFreeText = command.params.length > 0 && ['command', 'message', 'formula'].includes(command.params.at(-1).name) && command.params.at(-1).type === 'string';
  if (lastIsFreeText && positional.length > command.params.length) {
    const keep = command.params.length - 1;
    const tail = positional.splice(keep).map((w) => (typeof w === 'object' ? w.quoted : w)).join(' ');
    positional.push({ quoted: tail });
  }
  command.params.forEach((param, i) => {
    const raw = positional[i];
    if (raw === undefined) { if (param.required && param.type !== 'actor') problems.push(`missing <${param.name}>`); return; }
    if (param.type === 'actor') { targets.push({ kind: 'actor', value: typeof raw === 'object' ? raw.quoted : raw, param: param.name }); return; }
    const c = coerce(param.type, raw);
    if (c.error) problems.push(`<${param.name}>: ${c.error}`); else args[param.name] = c.value;
  });
  if (positional.length > command.params.length) problems.push(`unexpected extra argument "${typeof positional[command.params.length] === 'object' ? positional[command.params.length].quoted : positional[command.params.length]}"`);
  if (problems.length) return { ok: false, code: 'BAD_ARGUMENTS', message: `${command.example}: ${problems.join('; ')}.`, command };
  return { ok: true, command, args, targets, via };
}
