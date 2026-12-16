/**
 * Safety guards for live runs: test-world allowlist, GM check and house-rule profile comparison.
 *
 * TEST TOOLING ONLY. Pure functions: the live adapter passes in what it read from `game`, these decide. Nothing here
 * changes a world setting (owner decision O-4: refuse on mismatch, never modify settings automatically).
 */

import { fingerprint } from './prng.mjs';

export const PROFILE_SCHEMA = 'swse-playtest-house-rule-profile-v1';

/**
 * Decide whether a live run may mutate this world.
 * @param {{ worldId: string, isGM: boolean, allowlist: string[], confirmedWorldId: string, dryRun?: boolean }} ctx
 */
export function checkWorldGuard({ worldId, isGM, allowlist = [], confirmedWorldId, dryRun = false }) {
  const problems = [];
  if (!worldId) problems.push('world id unavailable');
  if (!isGM) problems.push('current user is not a GM');
  if (!allowlist.includes(worldId)) problems.push(`world "${worldId}" is not in the approved test-world allowlist`);
  if (confirmedWorldId !== worldId) problems.push('operator confirmation does not name this world');
  return { allowed: problems.length === 0, mutationsAllowed: problems.length === 0 && !dryRun, problems };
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
