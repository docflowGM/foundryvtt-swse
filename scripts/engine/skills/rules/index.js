/**
 * Skill permission pipeline (Skill Engine V2: the one permission authority, run by SkillEnforcementEngine).
 * Order: training (decides `trained` for later rules), retry, Take 10/20 legality, environment notes. Rules return the result; a block
 * stops the pipeline. Penalties are not decided here: they are contributions in the skill ledger.
 */
import { trainingRule } from "./training-rule.js";
import { retryRule } from "./retry-rule.js";
import { takeXRule } from "./take-x-rule.js";
import { environmentRule } from "./environment-rule.js";

const RULES = [trainingRule, retryRule, takeXRule, environmentRule];

export function runRulePipeline(payload) {
  let result = payload.result;
  for (const rule of RULES) {
    result = rule(payload, result);
    if (!result.allowed) break;
  }
  return result;
}
