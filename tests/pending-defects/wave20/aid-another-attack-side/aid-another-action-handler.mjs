// P5C-RATCHET-AMEND-35 (DRAFT) failing-first contract, Aid Another, ACTION side (declared-context model). NOT in the rolling suite, NOT a Foundry test.
// Run from the repo root: node tests/pending-defects/wave20/aid-another-attack-side/aid-another-action-handler.mjs     (exit 1 while any contract fails)
// Drives the PRODUCTION sheet runner (_runCanonicalCombatAction) with the real workflow registry and the real catalog record "Aid another".
// Observable-only: it asserts what the runner REACHED (cost, card text, writes), never an API name, so any correct implementation satisfies it.
// Owner model: the system may automate the standard-action cost, the eligible roll and the published numeric bonus/penalty; the GM decides whether the
// assistance is possible and which later roll receives it. NO cross-actor aid bookkeeping; the old monkey-patching adapter stays unregistered.
import fs from 'node:fs';
import path from 'node:path';
import { notes, rec, makeSheet, spy, check, finish, ActorEngine } from './_sheet-harness.mjs';

const writes = []; const realUpdate = ActorEngine.updateActor;
ActorEngine.updateActor = async (actor, data) => { writes.push({ id: actor?.id, keys: Object.keys(data ?? {}) }); };
const { sheet, actor, log } = makeSheet();
const restore = spy(log);
notes.warn.length = 0;
let threw = null;
try { await sheet._runCanonicalCombatAction(rec('Aid another').key, rec('Aid another'), {}); } catch (e) { threw = e; } finally { restore(); ActorEngine.updateActor = realUpdate; }
const card = log.chat.join('\n');

check('H1 Aid another is not refused as "no automated handler" (its record already declares resolutionMode aidAnother)', !notes.warn.some((m) => /no automated handler/i.test(m)) && !threw, `warn=${JSON.stringify(notes.warn)} threw=${threw?.message}`);
check('H2 the standard action is spent exactly once', log.economy.filter((t) => t === 'standard').length === 1, `economy=${JSON.stringify(log.economy)}`);
check('H3 a card is posted that lists what the GM decides (whether the assistance is possible; which roll receives it)', /GM (decides|determines|adjudicates|confirms)/i.test(card), `chat=${card.slice(0, 80) || '(none)'}`);
check('H4 the card never claims the +2 or -2 was applied', card.length > 0 && !/(bonus|penalty|[+-]2)[^.]{0,40}(was |has been )?(applied|granted)\b/i.test(card), `chat=${card.slice(0, 60) || '(none)'}`);
check('H5 (passes on main because nothing runs; must stay) no cross-actor aid bookkeeping: no write to any other actor and no aid flag written anywhere', !writes.some((w) => w.id !== actor.id) && !writes.some((w) => w.keys.some((k) => /aid/i.test(k))), JSON.stringify(writes));

// Controls (pass on main, must stay): the old adapter is not registered and nothing monkey-patches SWSECombat.runCombatAction.
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []));
const callers = walk('scripts').filter((f) => !/aid-another-action-adapter\.js$/.test(f)).filter((f) => /registerAidAnotherActionAdapter/.test(fs.readFileSync(f, 'utf8')));
check('H6 control: no script imports or calls registerAidAnotherActionAdapter (the monkey-patching adapter stays unregistered)', callers.length === 0, callers.join(', '));
const catalog = fs.readFileSync('packs/combat-actions.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
check('H7 control: the catalog still has exactly one Aid another record (no injected Aid Another (Skill/Attack/Suppress) duplicates)', catalog.filter((r) => /aid another/i.test(r.name)).length === 1, catalog.filter((r) => /aid another/i.test(r.name)).map((r) => r.name).join(', '));
finish();
