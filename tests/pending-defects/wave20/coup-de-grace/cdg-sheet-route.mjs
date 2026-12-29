// P5C-RATCHET-AMEND-32 DRAFT failing-first contract: Coup de Grace through the Combat tab runner. NOT in the rolling suite.
// Run from repo root: node tests/pending-defects/wave20/coup-de-grace/cdg-sheet-route.mjs   (exit 1 while any contract fails)
// Rulings (Core Rulebook p.154, owner-verified): full-round action; no attack roll is needed (see cdg-attack-outcome.mjs).
// Observable-only: they pin no API names. A correct implementation passes however it is wired.
import { notes, rec, makeSheet, spy, check, finish } from './_harness.mjs';
const run = async (extra = {}) => {
  const { sheet, log } = makeSheet(); const restore = spy(log); notes.warn.length = 0;
  let result, threw = null;
  try { result = await sheet._runCanonicalCombatAction(rec('Coup de Grace').key, rec('Coup de Grace'), extra); } catch (e) { threw = e; } finally { restore(); }
  return { result, log, threw };
};
{
  const { result, log } = await run({ declaredHelpless: true });
  const refused = notes.warn.some((m) => /no automated handler/i.test(m));
  check('S1 Coup de Grace is not refused as "no automated handler"', !refused, `warn=${JSON.stringify(notes.warn)}`);
  check('S2 it reaches a combat authority (attack / damage)', log.attack.length + log.engine.length > 0, `attack=${log.attack.length} engine=${JSON.stringify(log.engine)}`);
  check('S3 it spends exactly one full-round action through the tracker', log.economy.filter((t) => /full/.test(t)).length === 1, `economy=${JSON.stringify(log.economy)}`);
  check('S4 it never reaches the legacy CombatEngine.executeCoupDeGrace twin', !log.engine.includes('executeCoupDeGrace'), `engine=${JSON.stringify(log.engine)}`);
  check('S5 a refusal (if any) is not a success envelope', !(result?.success === true && log.attack.length + log.engine.length === 0), `result.success=${result?.success}`);
}
finish();
