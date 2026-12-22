// Foundry macro. Select one token (or set ACTOR_NAME), run as GM. APPLY=false only reports; back up the world before APPLY=true.
// Repairs actors finalized while Skill Training granted focus instead of training. Safe to run repeatedly.
(async () => {
  const APPLY = false;
  const ACTOR_NAME = '';
  const actor = ACTOR_NAME ? game.actors.getName(ACTOR_NAME) : canvas.tokens.controlled[0]?.actor;
  if (!actor) return ui.notifications.warn('Select a token or set ACTOR_NAME.');

  const id = (v) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const chosen = (featName) => actor.items.filter((i) => i.type === 'feat' && i.name.toLowerCase().startsWith(featName))
    .map((i) => i.system.selectedChoice).map((c) => id(typeof c === 'string' ? c : c?.key || c?.value || c?.id)).filter(Boolean);
  const trainedBy = chosen('skill training');
  const focusedBy = chosen('skill focus');

  const update = {};
  const report = [];
  for (const [key, skill] of Object.entries(actor.system.skills ?? {})) {
    const wantsTraining = trainedBy.includes(id(key)) && skill.trained !== true;
    const strayFocus = trainedBy.includes(id(key)) && !focusedBy.includes(id(key)) && skill.focused === true;
    if (wantsTraining) update[`system.skills.${key}.trained`] = true;
    if (strayFocus) update[`system.skills.${key}.focused`] = false;
    if (trainedBy.includes(id(key)) || focusedBy.includes(id(key))) {
      report.push({ skill: key, trained: skill.trained, derivedTrained: actor.system.derived?.skills?.[key]?.trained, focused: skill.focused, skillTraining: trainedBy.includes(id(key)), skillFocus: focusedBy.includes(id(key)), willTrain: wantsTraining, willUnfocus: strayFocus });
    }
  }
  console.log(actor.name, 'unlockGrants', actor._unlockGrants?.skills?.training);
  console.table(report);
  console.log('Proposed update', update);
  if (APPLY && Object.keys(update).length) {
    const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
    await ActorEngine.updateActor(actor, update);
    ui.notifications.info(`${actor.name}: skill training repaired.`);
  }
})();
