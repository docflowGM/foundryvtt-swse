/**
 * Level-up driver (Mode B): one real level-up session on an existing level-N actor, through the same port contract as
 * chargen. Separate driver, separate suite, separate gate (directive §5A): a chargen PASS never implies a level-up PASS.
 *
 * TEST TOOLING ONLY. Offline, the port hosts the real LevelupShell steps on a mannequin projection of the previous level
 * (OFFLINE_TESTED evidence only, never counted toward the Mode B gate). Live, the port opens the real LevelupShell on the
 * persisted world actor through launchProgression(actor).
 */

import { runProgressionScenario } from './chargen-driver.mjs';
import { levelupAdapterFor } from './levelup-adapters.mjs';

export function runLevelupScenario(args) {
  return runProgressionScenario({ ...args, resolveAdapter: levelupAdapterFor });
}
