// FC-033 / FC-005 protected-remainder failing-first contracts (investigation; NOT in the rolling suite, NOT a Foundry test).
// Run from repo root: node tests/pending-defects/wave20/combat-tab/fc033-combat-tab-remainder.mjs      (exit 1 while any contract fails)
// Evidence label: executed offline test against production code. Contracts follow owner decisions D9/D10 (2026-12-29).
import { notes, rec, makeSheet, spy, check, finish, SWSEV2CharacterLikeSheet } from './_sheet-harness.mjs';

const run = async (name, extra = {}) => {
  const { sheet, log } = makeSheet();
  const restore = spy(log);
  notes.warn.length = notes.info.length = notes.error.length = 0;
  let result, threw = null;
  try { result = await sheet._runCanonicalCombatAction(rec(name).key, rec(name), extra); } catch (e) { threw = e; } finally { restore(); }
  return { result, log, threw };
};

// C1  An action that did nothing must not be reported as a success (D10: never report an unperformed effect as succeeded).
//     On main the registry wraps the refused action's null payload in CombatWorkflowResult.ok(), and the runner returns that envelope.
for (const name of ['Run', 'Fall prone', 'Drop an item']) {
  const { result, log } = await run(name);
  const claimsSuccess = result?.success === true;
  check(`C1 ${name}: refused action does not return a success envelope`, !claimsSuccess && log.economy.length === 0, `result.success=${result?.success} economy=${JSON.stringify(log.economy)}`);
}

// C2  Coup de Grace is NOT manual-only (D10): full-round action against a helpless creature or droid, automatic critical, double damage,
//     death or destruction at 0 HP, through canonical combat authorities. Helplessness that cannot be established automatically is
//     confirmed by the GM (a confirmation prompt), after which the action must resolve. On main the record has no declared handler.
{
  const { result, log } = await run('Coup de Grace');
  const refused = notes.warn.some((m) => /no automated handler/i.test(m));
  const reached = log.attack.length + log.engine.length > 0;
  check('C2a Coup de Grace is not refused as "no automated handler"', !refused, `warn=${JSON.stringify(notes.warn)}`);
  check('C2b Coup de Grace reaches a combat authority (attack/engine)', reached, `attack=${log.attack.length} engine=${JSON.stringify(log.engine)}`);
  check('C2c Coup de Grace spends exactly one full-round action', log.economy.filter((t) => /full/.test(t)).length === 1, `economy=${JSON.stringify(log.economy)}`);
}

// C3  Aid Another is the published example of a GM-adjudicated action (D10): the GM decides whether assistance is possible. The runner may
//     spend the standard action and post a card, but it must say what the GM decides and must not claim the +2 was applied.
{
  const { result, log } = await run('Aid another');
  const refused = notes.warn.some((m) => /no automated handler/i.test(m));
  const card = log.chat.join('\n');
  check('C3a Aid another is not refused as "no automated handler"', !refused, `warn=${JSON.stringify(notes.warn)}`);
  check('C3b Aid another spends its standard action once', log.economy.filter((t) => t === 'standard').length === 1, `economy=${JSON.stringify(log.economy)}`);
  check('C3c Aid another card states what the GM decides', /GM (decides|determines|adjudicates|confirms)/i.test(card), `chat=${card.slice(0, 80) || '(none)'}`);
  check('C3d Aid another card exists and never claims the bonus was applied', card.length > 0 && !/(bonus|\+2)[^.]{0,40}(was |has been )?(applied|granted)\b/i.test(card), `chat=${card.slice(0, 60) || '(none)'}`);
}

// C4  Second Wind (published, determinable: swift action, heals) must resolve through ActorEngine.applySecondWind (D10 "implemented, not manual").
//     The catalog record declares resolutionMode secondWind; the sheet handler table routes it to the legacy runner, which refuses it.
{
  const { log } = await run('Second Wind');
  check('C4 Second Wind catalog action reaches ActorEngine.applySecondWind', log.secondWind.length === 1, `refusal=${JSON.stringify(notes.warn)}`);
}

// C5  Control: Reload (declared handler) still resolves through the sheet runner (must PASS before and after any fix).
{
  const { sheet, log } = makeSheet();
  let reached = 0; sheet._executeReloadCombatWorkflow = async () => { reached++; return { ok: true }; };
  const restore = spy(log);
  try { await sheet._runCanonicalCombatAction(rec('Reload').key, rec('Reload'), {}); } finally { restore(); }
  check('C5 control: Reload reaches its declared workflow', reached === 1);
}
finish();
