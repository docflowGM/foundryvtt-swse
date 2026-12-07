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
console.log('command-party-roster OK');
