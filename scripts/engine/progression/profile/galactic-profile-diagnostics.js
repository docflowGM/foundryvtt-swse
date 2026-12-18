/**
 * Galactic Profile diagnostics — structured, bounded, de-duplicated.
 *
 * A compile can return a blocked/needs-choices verdict WITHOUT throwing, so ordinary failure states used to leave no
 * trace. Every event here carries `profileId`, an event name, and (for findings) `code` + `path`, plus a short
 * correlation id so one compile/apply/navigate chain can be followed in the console.
 *
 *  - Levels follow the existing logger: debug/info are emitted only in SWSE debug mode; warn/error always, but
 *    warn/error findings are de-duplicated so an unchanged verdict is never repeated on every render.
 *  - Bounded: at most MAX_KEYS remembered verdicts (oldest evicted); detail strings are clipped.
 *  - Private data: only profile/catalog identifiers, authored labels and V2 reason codes are logged. Never actor names,
 *    character names, credit balances or ability scores.
 */
import { swseLogger } from '/systems/foundryvtt-swse/scripts/utils/logger.js';

const MAX_KEYS = 128;
const MAX_DETAIL = 160;
const seen = new Map();            // dedupeKey -> true (insertion ordered; oldest evicted)
let sinkOverride = null;           // tests only
let correlationSeq = 0;

const clip = v => { const s = String(v ?? ''); return s.length > MAX_DETAIL ? `${s.slice(0, MAX_DETAIL - 1)}…` : s; };

/** Short id tying together the events of one compile/apply/navigate chain. */
export function nextCorrelationId(profileId = '') {
  correlationSeq = (correlationSeq + 1) % 1e6;
  return `gp-${String(profileId).slice(0, 24)}-${correlationSeq.toString(36)}`;
}

function remember(key) {
  if (!key) return true;
  if (seen.has(key)) return false;
  seen.set(key, true);
  if (seen.size > MAX_KEYS) seen.delete(seen.keys().next().value);
  return true;
}

/**
 * @param {'debug'|'info'|'warn'|'error'} level
 * @param {string} event   e.g. 'compile.done', 'apply.refused'
 * @param {object} fields  profileId, code, path, detail, correlationId, …
 * @param {string} [dedupeKey] when set, the same key is emitted once (until evicted)
 * @returns {boolean} whether the event was emitted
 */
export function logProfileEvent(level, event, fields = {}, dedupeKey = null) {
  if (!remember(dedupeKey)) return false;
  const payload = { event, ...fields };
  if (payload.detail !== undefined) payload.detail = clip(payload.detail);
  const sink = sinkOverride ?? swseLogger;
  try { (sink[level] ?? sink.debug).call(sink, `[GalacticProfile] ${event}`, payload); } catch (_err) { /* diagnostics must never break creation */ }
  return true;
}

const slim = list => (list || []).map(x => ({ code: x.code, path: x.path, step: x.stepId ?? undefined, detail: clip(x.detail) }));

/** Log one compile verdict (once per unchanged digest). Supplies the blocked/pending/deferred reason codes. */
export function logCompileVerdict(compiled, correlationId = null) {
  if (!compiled) return;
  const base = { profileId: compiled.profileId, revision: compiled.revision, verdict: compiled.verdict, digest: compiled.digest, correlationId };
  const key = `${compiled.profileId}|${compiled.revision}|${compiled.digest}|${compiled.verdict}`;
  if (compiled.verdict === 'unsupported') {
    logProfileEvent('warn', 'compile.unsupported', { ...base, blocked: slim(compiled.blocked) }, `compile.unsupported|${key}`);
  } else if (compiled.verdict === 'needsChoices') {
    logProfileEvent('info', 'compile.needsChoices', {
      ...base,
      pending: slim(compiled.pending),
      deferredForcePowers: compiled.deferred?.forcePowers?.length ?? 0,
      deferredTalents: compiled.deferred?.talents?.length ?? 0
    }, `compile.needsChoices|${key}`);
  } else {
    logProfileEvent('debug', 'compile.ready', base, `compile.ready|${key}`);
  }
  // Canonical identity-resolution failures get their own, filterable record.
  for (const p of compiled.pending || []) {
    if (/_UNRESOLVED$|_AMBIGUOUS$|_WITHOUT_ID$|SKILL_UNKNOWN/.test(p.code)) {
      logProfileEvent('info', 'identity.unresolved', { profileId: compiled.profileId, code: p.code, path: p.path, detail: p.detail, correlationId }, `identity|${compiled.profileId}|${compiled.revision}|${p.code}|${p.detail}`);
    }
  }
}

export const _testing = Object.freeze({
  setSink: s => { sinkOverride = s; },
  reset: () => { seen.clear(); sinkOverride = null; correlationSeq = 0; },
  size: () => seen.size,
  MAX_KEYS
});
