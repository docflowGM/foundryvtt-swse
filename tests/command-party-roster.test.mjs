import assert from 'node:assert/strict';
import fs from 'node:fs';
import { defaultProviders, resolveTargets, registerPartyRosterProvider } from '../scripts/commands/command-target-resolver.js';
import { ALL_COMMANDS } from '../scripts/commands/command-definitions.js';
// @party must come from the GM party roster authority (GMPartyRosterService), never from "every non-GM user's character".
const def = ALL_COMMANDS.find((c) => c.id === 'gm.grant.credits');
const npcFollower = { id: 'f'.repeat(16), name: 'Follower' }; const hero = { id: 'h'.repeat(16), name: 'Hero' };
globalThis.game = { users: [{ isGM: false, character: hero }, { isGM: false, character: { id: 'x'.repeat(16), name: 'Excluded' } }] };

// no roster registered: refuse, do not guess from user characters
let r = resolveTargets([{ kind: 'party' }], def, defaultProviders());
assert.equal(r.ok, false); assert.match(r.message, /party roster/i);

// the roster authority decides membership (flags can add a follower and exclude a player character)
registerPartyRosterProvider(() => [hero, npcFollower]);
r = resolveTargets([{ kind: 'party' }], def, defaultProviders());
assert.equal(r.ok, true); assert.deepEqual(r.actors.map((a) => a.name), ['Hero', 'Follower']);

// the roster owner registers itself; the command layer does not re-derive membership
const src = fs.readFileSync('scripts/ui/shell/gm/utils/gm-party-roster-service.js', 'utf8');
assert.match(src, /registerPartyRosterProvider\(\(\) => GMPartyRosterService\.getPartyActors\(\)\)/);
assert.doesNotMatch(fs.readFileSync('scripts/commands/command-target-resolver.js', 'utf8'), /users \?\? \[\]\)\.filter/);
// startup registration: the roster module (which registers the @party resolver at load) must be statically reachable from index.js,
// otherwise @party would refuse in every session.
{
  const seen = new Set(); const stack = ['index.js']; const re = /(?:from\s*|import\s*\(\s*|import\s+)["'](\/systems\/foundryvtt-swse\/[^"']+|\.{1,2}\/[^"']+)["']/g;
  while (stack.length) {
    const f = stack.pop(); if (seen.has(f) || !fs.existsSync(f)) continue; seen.add(f);
    for (const m of fs.readFileSync(f, 'utf8').matchAll(re)) {
      let p = m[1].startsWith('/systems/foundryvtt-swse/') ? m[1].slice('/systems/foundryvtt-swse/'.length) : new URL(m[1], `file:///${f}`).pathname.slice(1);
      if (p.endsWith('.js') && !seen.has(p)) stack.push(p);
    }
  }
  assert.ok(seen.has('scripts/ui/shell/gm/utils/gm-party-roster-service.js'), 'the party roster authority must load at startup so it can register the @party resolver');
}
console.log('command-party-roster OK');
