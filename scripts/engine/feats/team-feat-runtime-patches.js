import { SkillFeatResolver } from "/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js";
import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";

let registered = false;

// The team-feat scaling rule is read and valued by SkillFeatResolver (the authoritative skill-check path); this module only owns the
// player-facing ally-count prompt the protected skill roll calls before resolving feat bonuses.
const collectTeamSkillBonusRules = (actor, skillKey = null) => SkillFeatResolver.collectTeamFeatSkillRules(actor, skillKey);
const buildTeamFeatBonuses = (actor, skillKey, context = {}) => SkillFeatResolver.buildTeamFeatBonuses(actor, skillKey, context);

async function promptForTeamFeatAllyCounts(actor, skillKey, context = {}) {
  const rules = collectTeamSkillBonusRules(actor, skillKey);
  if (!rules.length) return context;
  if (context.skipTeamFeatPrompt === true || context.teamFeatPrompted === true) return context;
  if (context.teamFeatAllyCounts && typeof context.teamFeatAllyCounts === 'object') return context;
  if (!actor?.isOwner) return context;
  if (typeof Dialog?.prompt !== 'function') return context;

  const rows = rules.map((rule, index) => {
    const id = `team-feat-${index}`;
    const label = String(rule.sourceName ?? rule.label ?? 'Team Feat');
    const range = Number(rule.rangeSquares ?? 12) || 12;
    return `<label class="swse-team-feat-row" for="${id}">
      <span><strong>${label}</strong><small>Matching allies within ${range} squares; bonus caps at +${Number(rule.maxValue ?? 7) || 7}</small></span>
      <input id="${id}" name="${id}" type="number" min="0" step="1" value="0" />
    </label>`;
  }).join('');

  const content = `<form class="swse-team-feat-prompt">
    <p>How many other allies currently have the same Team Feat and are within 12 squares?</p>
    <div class="swse-team-feat-list">${rows}</div>
  </form>`;

  let counts = null;
  try {
    counts = await Dialog.prompt({
      title: 'Team Feat Allies',
      content,
      label: 'Apply Team Bonuses',
      callback: (html) => {
        const root = html?.[0] ?? html;
        const result = {};
        rules.forEach((rule, index) => {
          const input = root?.querySelector?.(`[name="team-feat-${index}"]`);
          const value = Math.max(0, Math.floor(Number(input?.value ?? 0) || 0));
          for (const key of SkillFeatResolver.teamFeatCountKeys(rule)) result[key] = value;
        });
        return result;
      },
      rejectClose: false
    });
  } catch (_err) {
    counts = null;
  }

  return {
    ...context,
    teamFeatPrompted: true,
    teamFeatAllyCounts: counts ?? {}
  };
}

export const TeamFeatRuntime = {
  collectTeamSkillBonusRules,
  buildTeamFeatBonuses,
  promptForTeamFeatAllyCounts
};

export function registerTeamFeatRuntimePatches() {
  if (registered) return;
  registered = true;
  // Team Feat bonuses are produced by SkillFeatResolver.getSkillCheckBonuses itself (Phase 5C); no wrapper is installed.
  game.swse ??= {};
  game.swse.skills ??= {};
  game.swse.skills.teamFeatRuntime = TeamFeatRuntime;
  SWSELogger.log('[TeamFeats] Runtime patches registered');
}

export default registerTeamFeatRuntimePatches;
