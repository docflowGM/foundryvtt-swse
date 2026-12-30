import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { CombatRules } from "/systems/foundryvtt-swse/scripts/engine/combat/CombatRules.js";

/**
 * Register SWSE Chat Commands (Advanced Version)
 */
export function registerChatCommands() {
  SWSELogger.info('SWSE | Registering advanced chat commands...');

  Hooks.on('chatMessage', async (chatLog, message, chatData) => {
    if (!message.startsWith('/')) {return true;}

    const [rawCmd, ...rawArgs] = message.trim().split(/\s+/);
    const cmd = rawCmd.toLowerCase();

    switch (cmd) {
      case '/damage': return await cmdDamage(rawArgs);
      case '/heal': return await cmdHeal(rawArgs);
      case '/sethp': return await cmdSetHP(rawArgs);
      case '/temphp': return await cmdTempHP(rawArgs);
      case '/force': return await cmdForce(rawArgs);
      case '/xp': return await cmdXP(rawArgs);
      case '/levelup': return await cmdLevelUp(rawArgs);
      case '/condition': return await cmdCondition(rawArgs);
      case '/recalc': return await cmdRecalc(rawArgs);
      case '/rollswse': return await cmdRollSWSE(rawArgs);
      case '/rest': return await cmdRest(rawArgs);
      case '/stamina': return await cmdStamina(rawArgs);
      default:
        return true;
    }
  });

  SWSELogger.info('SWSE | Advanced chat commands registered.');
}

/* --------------------------------------------------------------- */
/* Utility                                                        */
/* --------------------------------------------------------------- */

function getSelectedTokensOrWarn() {
  const tokens = canvas?.tokens?.controlled || [];
  if (!tokens.length) {
    ui.notifications.warn(game.i18n.localize('SWSE.Chat.Commands.SelectToken'));
    return null;
  }
  return tokens;
}

function parseNumber(arg, usage) {
  const n = parseInt(arg, 10);
  if (Number.isNaN(n)) {
    ui.notifications.warn(`Invalid number. Usage: ${usage}`);
    return null;
  }
  return n;
}

/* --------------------------------------------------------------- */
/* COMMAND IMPLEMENTATIONS                                        */
/* --------------------------------------------------------------- */

/** /damage <amount> */
async function cmdDamage(args) {
  const n = parseNumber(args[0], '/damage <amount>');
  if (n === null) {return false;}

  const tokens = getSelectedTokensOrWarn();
  if (!tokens) {return false;}

  // D1 (Doc 2026-12-30): /damage is a GM/manual command and names no damage type, so it reaches the one shield mitigation route untyped.
  // Against an ACTIVE personal shield that is refused for GM adjudication (nothing applied); the command reports it instead of staying silent.
  // With no active shield an untyped /damage applies exactly as before.
  for (const t of tokens) {
    const result = await t.actor?.applyDamage(n, { checkThreshold: true });
    if (result?.adjudicationRequired === true || result?.blocked === true || result?.success === false) {
      ui.notifications?.warn?.(`${t.actor?.name ?? 'Target'}: damage refused, GM adjudication required. Nothing was applied or recorded.`);
    }
  }

  return false;
}

/** /heal <amount> */
async function cmdHeal(args) {
  const n = parseNumber(args[0], '/heal <amount>');
  if (n === null) {return false;}

  const tokens = getSelectedTokensOrWarn();
  if (!tokens) {return false;}

  for (const t of tokens) {
    const a = t.actor;
    if (!a) {continue;}

    const max = a.system.hp?.max ?? 0;
    const newHP = Math.clamp(a.system.hp.value + n, 0, max);

    await globalThis.SWSE.ActorEngine.updateActor(a, {
      'system.hp.value': newHP
    });
  }

  return false;
}

/** /sethp <value> */
async function cmdSetHP(args) {
  const n = parseNumber(args[0], '/sethp <value>');
  if (n === null) {return false;}

  const tokens = getSelectedTokensOrWarn();
  if (!tokens) {return false;}

  for (const t of tokens) {
    await globalThis.SWSE.ActorEngine.updateActor(t.actor, {
      'system.hp.value': n
    });
  }

  return false;
}

/** /temphp <amount> */
async function cmdTempHP(args) {
  const n = parseNumber(args[0], '/temphp <value>');
  if (n === null) {return false;}

  const tokens = getSelectedTokensOrWarn();
  if (!tokens) {return false;}

  for (const t of tokens) {
    await globalThis.SWSE.ActorEngine.updateActor(t.actor, {
      'system.hp.temp': n
    });
  }

  return false;
}

/** /force <amount>  OR  /force +5  OR  /force -3 */
async function cmdForce(args) {
  const value = args[0];

  const tokens = getSelectedTokensOrWarn();
  if (!tokens) {return false;}

  for (const t of tokens) {
    const actor = t.actor;
    const cur = actor.system.force?.value ?? 0;

    let newValue;

    if (value.startsWith('+')) {newValue = cur + parseInt(value.slice(1), 10);} else if (value.startsWith('-')) {newValue = cur - parseInt(value.slice(1), 10);} else {newValue = parseInt(value, 10);}

    if (Number.isNaN(newValue)) {
      ui.notifications.warn('Usage: /force <value | +n | -n>');
      return false;
    }

    await globalThis.SWSE.ActorEngine.updateActor(actor, {
      'system.force.value': Math.max(0, newValue)
    });
  }

  return false;
}

/** /xp <amount> */
async function cmdXP(args) {
  const n = parseNumber(args[0], '/xp <amount>');
  if (n === null) {return false;}

  const tokens = getSelectedTokensOrWarn();
  if (!tokens) {return false;}
  if (!game.user.isGM) {return ui.notifications.warn(game.i18n.localize('SWSE.Chat.Commands.XPRequiresGM'));}

  for (const t of tokens) {
    const actor = t.actor;
    const newXP = (actor.system.xp ?? 0) + n;

    await globalThis.SWSE.ActorEngine.updateActor(actor, {
      'system.xp': newXP
    });
  }

  return false;
}

/** /levelup */
async function cmdLevelUp() {
  const tokens = getSelectedTokensOrWarn();
  if (!tokens) {return false;}

  for (const t of tokens) {
    try {
      await game.swse.progression.runLevelUp(t.actor);
      ui.notifications.info(`${t.actor.name} leveled up!`);
    } catch (e) {
      ui.notifications.error(`Failed to level up ${t.actor.name}`);
      SWSELogger.error(e);
    }
  }

  return false;
}

/** /condition <name> */
async function cmdCondition(args) {
  const name = args.join(' ');
  if (!name) {
    ui.notifications.warn('Usage: /condition <condition name>');
    return false;
  }

  const tokens = getSelectedTokensOrWarn();
  if (!tokens) {return false;}

  for (const t of tokens) {
    await t.actor?.toggleCondition(name);
  }

  return false;
}

/** /recalc */
async function cmdRecalc() {
  const tokens = getSelectedTokensOrWarn();
  if (!tokens) {return false;}

  for (const t of tokens) {
    await globalThis.SWSE.ActorEngine.recalcAll(t.actor);
  }

  ui.notifications.info(game.i18n.localize('SWSE.Chat.Commands.RecalculatedActors'));

  return false;
}

/** /rollswse <anything> (hook placeholder) */
async function cmdRollSWSE(args) {
  ui.notifications.info(game.i18n.localize('SWSE.Chat.Commands.CustomRollerComingSoon'));

  return false;
}

/** /rest [type] — Rest actors (short/extended/full) */
async function cmdRest(args) {
  const tokens = getSelectedTokensOrWarn();
  if (!tokens) {return false;}

  // PHASE C: Support different rest types
  const restType = (args[0] || 'extended').toLowerCase();
  const validTypes = ['short', 'extended', 'full', 'long'];

  if (!validTypes.includes(restType)) {
    ui.notifications.warn(`Invalid rest type: ${restType}. Use: short, extended, or full.`);
    return false;
  }

  // Normalize type (full/long → extended)
  const normalizedType = (restType === 'full' || restType === 'long') ? 'extended' : restType;

  const { SecondWindEngine } = await import("/systems/foundryvtt-swse/scripts/engine/combat/SecondWindEngine.js");

  for (const t of tokens) {
    const a = t.actor;

    // Base recovery: HP and force (always)
    const updateData = {
      'system.hp.value': a.system?.hp?.max || a.system?.derived?.hp?.max || 0,
      'system.force.value': a.system.force.max ?? 0,
      'system.conditions': {}
    };

    // Second Wind recovery based on rest type and houserule setting
    if (normalizedType === 'short') {
      // Short rest: may restore Second Wind if houserule setting allows
      const recoveryMode = CombatRules.getSecondWindRecovery();
      if (recoveryMode === 'short') {
        const maxUses = a.system.secondWind?.max ?? 1;
        updateData['system.secondWind.uses'] = maxUses;
      }
    } else if (normalizedType === 'extended') {
      // Extended rest: always restore Second Wind (RAW rule)
      const maxUses = a.system.secondWind?.max ?? 1;
      updateData['system.secondWind.uses'] = maxUses;
    }

    await globalThis.SWSE.ActorEngine.updateActor(a, updateData);

    swseLogger.log(`${a.name} completed ${normalizedType} rest`, {
      restType: normalizedType,
      secondWindRestored: updateData['system.secondWind.uses'] ? 'yes' : 'no'
    });
  }

  const typeLabel = normalizedType === 'extended' ? 'fully' : normalizedType;
  ui.notifications.info(`Actors ${typeLabel} rested.`);

  return false;
}

/** /stamina <value> */
async function cmdStamina(args) {
  const n = parseNumber(args[0], '/stamina <value>');
  if (n === null) {return false;}

  const tokens = getSelectedTokensOrWarn();
  if (!tokens) {return false;}

  for (const t of tokens) {
    await globalThis.SWSE.ActorEngine.updateActor(t.actor, {
      'system.stamina.value': Math.max(0, n)
    });
  }

  return false;
}
