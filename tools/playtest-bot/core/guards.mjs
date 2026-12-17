/**
 * Safety guards for live runs: GM check, typed world confirmation, optional test-world allowlist, and house-rule profile
 * comparison.
 *
 * TEST TOOLING ONLY. Pure functions: the live adapter passes in what it read from `game`, these decide. Nothing here
 * changes a world setting (owner decision O-4: refuse on mismatch, never modify settings automatically).
 */

import { fingerprint } from './prng.mjs';

export const PROFILE_SCHEMA = 'swse-playtest-house-rule-profile-v1';

/**
 * Decide whether a live run may mutate this world.
 * The allowlist is OPTIONAL (owner direction 2026-12-17): with no allowlist file (`allowlist` null/undefined) any world
 * may be used, and the typed confirmation of this world's id is the per-run consent. When an allowlist file exists it
 * still restricts runs to the worlds it lists (an empty or malformed list allows none).
 *
 * @param {{ worldId: string, isGM: boolean, allowlist?: string[]|null, confirmedWorldId: string, dryRun?: boolean }} ctx
 */
export function checkWorldGuard({ worldId, isGM, allowlist = null, confirmedWorldId, dryRun = false }) {
  const problems = [];
  const allowlistMode = Array.isArray(allowlist) ? 'restricted' : 'open';
  if (!worldId) problems.push('world id unavailable');
  if (!isGM) problems.push('current user is not a GM');
  if (allowlistMode === 'restricted' && !allowlist.includes(worldId)) problems.push(`world "${worldId}" is not in the test-world allowlist file (tools/playtest-bot/live/test-worlds.local.json)`);
  if (!confirmedWorldId || confirmedWorldId !== worldId) problems.push(`type this world's id ("${worldId}") in the confirmation box`);
  return { allowed: problems.length === 0, mutationsAllowed: problems.length === 0 && !dryRun, problems, allowlistMode };
}

/**
 * Build a profile object from captured settings values.
 * @param {{ profileId: string, values: object, capturedFrom: object }} args
 */
export function buildProfile({ profileId, values, capturedFrom }) {
  const profile = { schema: PROFILE_SCHEMA, profileId, status: 'CAPTURED', capturedFrom, values };
  profile.fingerprint = fingerprint(values);
  return profile;
}

/**
 * Compare the world's current house-rule values with the frozen profile. Every key counts: a key missing on either side
 * is a difference. A profile that was never captured (status UNCAPTURED) refuses every live run.
 *
 * @returns {{ matches: boolean, reason: string|null, differences: Array<{key: string, expected: any, actual: any}> }}
 */
export function compareProfile(profile, currentValues) {
  if (!profile || profile.schema !== PROFILE_SCHEMA) return { matches: false, reason: 'profile missing or wrong schema', differences: [] };
  if (profile.status !== 'CAPTURED') return { matches: false, reason: `profile ${profile.profileId} has status ${profile.status}`, differences: [] };
  const expected = profile.values ?? {};
  const actual = currentValues ?? {};
  const keys = [...new Set([...Object.keys(expected), ...Object.keys(actual)])].sort();
  const differences = [];
  for (const key of keys) {
    if (fingerprint(expected[key] ?? null) !== fingerprint(actual[key] ?? null)) {
      differences.push({ key, expected: expected[key], actual: actual[key] });
    }
  }
  return { matches: differences.length === 0, reason: differences.length ? `${differences.length} setting(s) differ from profile ${profile.profileId}` : null, differences };
}

/**
 * House-rule scan as baseline (owner direction 2026-12-17). The QA Console scans the world's house rules when it opens.
 * With no committed profile, that scan is the run's baseline: recorded with its fingerprint, settings that differ from
 * the system defaults listed, and a change while the run is in progress stops it. A committed CAPTURED profile, when
 * present, still takes precedence (O-4).
 */
export const SESSION_SCAN_PROFILE_ID = 'session-scan';

/** Settings whose current value differs from the system default (keys from either side). */
export function nonDefaultSettings(values = {}, defaults = {}) {
  const keys = [...new Set([...Object.keys(values ?? {}), ...Object.keys(defaults ?? {})])].sort();
  return keys
    .filter((key) => fingerprint(values?.[key] ?? null) !== fingerprint(defaults?.[key] ?? null))
    .map((key) => ({ key, value: values?.[key] ?? null, default: defaults?.[key] ?? null }));
}

/** Build the session baseline from a scan of the current house rules. */
export function scanHouseRules({ values, defaults = null, capturedFrom = {} }) {
  const profile = buildProfile({ profileId: SESSION_SCAN_PROFILE_ID, values, capturedFrom: { source: 'HouseRuleService.getAll() when the QA Console opened', ...capturedFrom } });
  profile.source = 'session-scan';
  profile.nonDefault = defaults ? nonDefaultSettings(values, defaults) : null;
  return profile;
}

/** Which baseline governs a run: a committed CAPTURED profile, else the session scan, else none (refuse). */
export function resolveBaseline({ committed = null, sessionBaseline = null } = {}) {
  if (committed && committed.schema === PROFILE_SCHEMA && committed.status === 'CAPTURED') return { profile: committed, source: 'committed' };
  if (sessionBaseline && sessionBaseline.schema === PROFILE_SCHEMA && sessionBaseline.status === 'CAPTURED') return { profile: sessionBaseline, source: 'session-scan' };
  return { profile: null, source: null };
}
