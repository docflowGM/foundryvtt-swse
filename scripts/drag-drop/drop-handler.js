import { SWSEDialogV2 } from "/systems/foundryvtt-swse/scripts/apps/dialogs/swse-dialog-v2.js";
/**
 * Centralized Drag-Drop Handler for SWSE
 * Handles dropping Items onto Actors with automatic stat application
 * PHASE 8: All embedded mutations routed through ActorEngine
 */

import { ProficiencySelectionDialog } from "/systems/foundryvtt-swse/scripts/apps/proficiency-selection-dialog.js";
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { TalentSlotValidator } from "/systems/foundryvtt-swse/scripts/engine/progression/talents/slot-validator.js";
import { AbilityEngine } from "/systems/foundryvtt-swse/scripts/engine/abilities/AbilityEngine.js";
import { buildPendingSpeciesContext } from "/systems/foundryvtt-swse/scripts/engine/progression/helpers/build-pending-species-context.js";
import { applyCanonicalSpeciesToActor } from "/systems/foundryvtt-swse/scripts/engine/progression/helpers/apply-canonical-species-to-actor.js";
import { SpeciesRegistry } from "/systems/foundryvtt-swse/scripts/engine/registries/species-registry.js";
import { getAbilityChoiceOptions } from "/systems/foundryvtt-swse/scripts/species/species-ability-choice.js";
import { applySpeciesVariantProfile } from "/systems/foundryvtt-swse/scripts/species/species-variant-profile.js";
import { getSoleSnapshotVersion, requiresPublicationSelection, checkPublicationSelection, buildVersionChoices } from "/systems/foundryvtt-swse/scripts/species/species-publication-selection.js";
import { buildSpeciesReplacementPlan, applySpeciesPlanWithRollback } from "/systems/foundryvtt-swse/scripts/species/species-plan-transaction.js";
import { cloneDroppedItemData } from "/systems/foundryvtt-swse/scripts/engine/interactions/dropped-item-clone.js";

export class DropHandler {

  static async handleItemDrop(actor, data) {
    // Handle NPC Template drops (custom data type)
    if (data.type === 'npc-template') {
      return this.handleNPCTemplateDrop(actor, data);
    }

    if (data.type !== 'Item') {return;}

    const item = await Item.implementation.fromDropData(data);
    if (!item) {return;}

    switch (item.type) {
      case 'species':
        return this.handleSpeciesDrop(actor, item);
      case 'class':
        return this.handleClassDrop(actor, item);
      case 'feat':
        return this.handleFeatDrop(actor, item);
      case 'talent':
        return this.handleTalentDrop(actor, item);
      case 'force-power':
        return this.handleForcePowerDrop(actor, item);
      case 'droid-chassis':
        return this.handleDroidChassisDrop(actor, item);
      case 'vehicle-template':
        return this.handleVehicleTemplateDrop(actor, item);
      default:
        return this.handleDefaultDrop(actor, item);
    }
  }

  static async handleNPCTemplateDrop(actor, data) {
    // Apply NPC template to actor
    // This replaces the actor's stats with the template data

    if (actor.type !== 'npc') {
      ui.notifications.warn('NPC templates can only be applied to NPC actors!');
      return false;
    }

    const template = data.templateData;
    if (!template) {
      ui.notifications.error('Invalid NPC template data');
      return false;
    }

    const confirm = await SWSEDialogV2.confirm({
      title: 'Apply NPC Template?',
      content: `<p>This will replace <strong>${actor.name}</strong>'s stats with the <strong>${template.name}</strong> template.</p>
                <p><strong>This cannot be undone!</strong></p>`
    });

    if (!confirm) {return false;}

    // Build update object
    const updates = {
      'name': template.name
    };

    // Update abilities (base only)
    if (template.abilities) {
      for (const [key, value] of Object.entries(template.abilities)) {
        updates[`system.attributes.${key}.base`] = value.base;
        // PHASE 2: Derived totals go to system.derived.*, not system.*
        updates[`system.derived.attributes.${key}.total`] = value.total;
      }
    }

    // Update defenses
    if (template.defenses) {
      for (const [key, value] of Object.entries(template.defenses)) {
        // PHASE 2: Defense totals are derived, write to system.derived.*
        updates[`system.derived.defenses.${key}.total`] = value.total;
      }
    }

    // Update HP
    if (template.hp) {
      // PHASE 2: HP max and value are derived, write to system.derived.*
      updates['system.derived.hp.max'] = template.hp.max;
      updates['system.derived.hp.value'] = template.hp.value;
    }

    // Update other stats - ensure all numeric values are proper integers
    if (template.level) {updates['system.level'] = parseInt(template.level, 10) || 1;}
    if (template.challengeLevel) {updates['system.challengeLevel'] = parseInt(template.challengeLevel, 10) || 1;}
    if (template.size) {updates['system.size'] = template.size;}
    if (template.speed !== undefined) {updates['system.speed'] = parseInt(template.speed, 10) || 6;}
    // PHASE 2: BAB is derived, write to system.derived.*
    if (template.bab !== undefined) {updates['system.derived.bab'] = parseInt(template.bab, 10) || 0;}
    // PHASE 2: Initiative is derived, write to system.derived.*
    if (template.initiative !== undefined) {updates['system.derived.initiative'] = parseInt(template.initiative, 10) || 0;}
    // PHASE 2: Damage Threshold is derived, write to system.derived.*
    if (template.damageThreshold) {updates['system.derived.damageThreshold'] = parseInt(template.damageThreshold, 10) || 10;}
    if (template.perception !== undefined) {updates['system.perception'] = parseInt(template.perception, 10) || 0;}
    if (template.senses) {updates['system.senses'] = template.senses;}

    // Update condition track
    if (template.conditionTrack) {
      updates['system.conditionTrack'] = template.conditionTrack;
    }

    // Apply updates
    // Note: isDerivedCalculatorCall allows derived field writes for NPC template application
    await globalThis.SWSE.ActorEngine.updateActor(actor, updates, { isDerivedCalculatorCall: true });

    // Create embedded items for feats, talents, etc.
    // Try to find matching items in compendiums first
    const itemsToCreate = [];

    // Helper function to find item in compendiums
    const findInCompendiums = async (itemName, itemType) => {
      // Search all world and compendium items
      const packs = game.packs.filter(p => p.documentName === 'Item');

      for (const pack of packs) {
        // Search by name (case-insensitive)
        const index = await pack.getIndex();
        const entry = index.find(i =>
          i.name.toLowerCase() === itemName.toLowerCase() &&
          (!itemType || i.type === itemType)
        );

        if (entry) {
          const item = await pack.getDocument(entry._id);
          return item ? cloneDroppedItemData(item) : null;
        }
      }

      // Also search world items
      const worldItem = game.items.find(i =>
        i.name.toLowerCase() === itemName.toLowerCase() &&
        (!itemType || i.type === itemType)
      );

      return worldItem ? cloneDroppedItemData(worldItem) : null;
    };

    // Add feats
    if (template.feats && template.feats.length > 0) {
      for (const featName of template.feats) {
        const existingFeat = await findInCompendiums(featName, 'feat');
        if (existingFeat) {
          itemsToCreate.push(existingFeat);
        } else {
          // Create placeholder if not found
          itemsToCreate.push({
            name: featName,
            type: 'feat',
            system: { description: `From ${template.name} template (placeholder - not found in compendium)` }
          });
        }
      }
    }

    // Add talents
    if (template.talents && template.talents.length > 0) {
      for (const talentName of template.talents) {
        const existingTalent = await findInCompendiums(talentName, 'talent');
        if (existingTalent) {
          itemsToCreate.push(existingTalent);
        } else {
          // Create placeholder if not found
          itemsToCreate.push({
            name: talentName,
            type: 'talent',
            system: { description: `From ${template.name} template (placeholder - not found in compendium)` }
          });
        }
      }
    }

    // Parse and add equipment from the equipment string
    if (template.equipment) {
      const equipmentItems = template.equipment.split(',').map(e => e.trim()).filter(e => e.length > 0);
      for (const equipName of equipmentItems.slice(0, 10)) { // Limit to first 10 items
        // Try to find equipment in compendiums
        const existingEquip = await findInCompendiums(equipName, 'equipment');
        if (existingEquip) {
          itemsToCreate.push(existingEquip);
        }
        // Don't create placeholder equipment - just skip if not found
      }
    }

    // Create all items at once
    if (itemsToCreate.length > 0) {
      // PHASE 8: Use ActorEngine for atomic creation
      await ActorEngine.createEmbeddedDocuments(actor, 'Item', itemsToCreate);
    }

    // Add notes to biography if available
    if (template.skillsText || template.equipment || template.abilitiesText) {
      let bioNotes = '<h2>Template Notes</h2>';
      if (template.skillsText) {bioNotes += `<h3>Skills</h3><p>${template.skillsText}</p>`;}
      if (template.equipment) {bioNotes += `<h3>Equipment</h3><p>${template.equipment}</p>`;}
      if (template.abilitiesText) {bioNotes += `<h3>Special Abilities</h3><p>${template.abilitiesText}</p>`;}
      if (template.speciesTraits) {bioNotes += `<h3>Species Traits</h3><p>${template.speciesTraits}</p>`;}

      await globalThis.SWSE.ActorEngine.updateActor(actor, {
        'system.biography': (actor.system.biography || '') + bioNotes
      });
    }

    ui.notifications.info(`Applied ${template.name} template to ${actor.name}`);
    return true;
  }

  static async handleSpeciesDrop(actor, species) {
    // Atomic replacement (species-plan-transaction.js):
    //  1. resolve the species canonically and build the COMPLETE plan with no side effects;
    //  2. only then confirm replacement of an existing species;
    //  3. apply delete -> create -> update through ActorEngine with a rollback journal.
    // A species that cannot be resolved canonically is rejected; there is no legacy
    // attribute fallback, so a failure never leaves a partially hydrated character.
    // RD-001: a species published in several verified profiles needs an explicit version here too; the drop never
    // silently picks a sourcebook. Cancelling leaves the actor untouched.
    let identity = null;
    const registryEntry = SpeciesRegistry.getByName(species.name);
    if (registryEntry && requiresPublicationSelection(registryEntry)) {
      if (checkPublicationSelection(registryEntry, null).code === 'NO_IMPLEMENTED_VERSION') {
        ui.notifications.warn(`${species.name} has several published versions, none of which is implemented yet. ${actor.name} was not changed.`);
        return false;
      }
      const versionId = await this._promptSpeciesVersion(registryEntry, actor);
      if (!versionId || !checkPublicationSelection(registryEntry, versionId).ok) {
        ui.notifications.warn(`Choose a ${species.name} species version to apply it. ${actor.name} was not changed.`);
        return false;
      }
      identity = { ...registryEntry, selectedVariantId: versionId, variantId: versionId };
    }

    let plan;
    try {
      plan = await buildSpeciesReplacementPlan(actor, species.name, {
        buildContext: buildPendingSpeciesContext,
        applyCanonical: applyCanonicalSpeciesToActor,
        source: 'drag-drop',
        identity,
      });
    } catch (err) {
      console.warn(`[DropHandler] Species ${species.name} rejected before any change:`, err);
      const needsChoice = registryEntry && getAbilityChoiceOptions(getSoleSnapshotVersion(registryEntry) ? applySpeciesVariantProfile(registryEntry, getSoleSnapshotVersion(registryEntry)) : registryEntry).length > 0;
      ui.notifications.error(needsChoice
        ? `${species.name} requires a published ability choice (for example male or female), which dropping cannot supply. Choose it in the species step. ${actor.name} was not changed.`
        : `Could not apply ${species.name}: it has no valid canonical profile. ${actor.name} was not changed.`);
      return false;
    }

    // Check if actor already has a species
    const existingSpecies = actor.items.find(i => i.type === 'species');
    if (existingSpecies) {
      const replace = await SWSEDialogV2.confirm({
        title: game.i18n.localize('SWSE.Dialogs.ReplaceSpecies.Title'),
        content: game.i18n.format('SWSE.Dialogs.ReplaceSpecies.Content', {
          actor: actor.name,
          existing: existingSpecies.name,
          new: species.name
        })
      });

      if (!replace) {return;}
    }

    try {
      await applySpeciesPlanWithRollback({
        actor,
        engine: ActorEngine,
        mutations: plan.mutations,
        newSpeciesItemData: cloneDroppedItemData(species),
        replaceItemIds: existingSpecies ? [existingSpecies.id] : [],
        source: 'species-drop',
      });
    } catch (err) {
      console.error(`[DropHandler] Species ${species.name} failed; rollback ${err.rollbackComplete ? 'complete' : 'INCOMPLETE'}:`, err);
      ui.notifications.error(err.rollbackComplete === false
        ? `Applying ${species.name} failed and could not be fully undone. Check ${actor.name} before continuing.`
        : `Applying ${species.name} failed. ${actor.name} was restored to its previous species.`);
      return false;
    }

    ui.notifications.info(game.i18n.format('SWSE.Notifications.Items.SpeciesApplied', { species: species.name, actor: actor.name }));
    return true;
  }

  /**
   * Ask which published version of a multi-publication species to apply (RD-001).
   * Resolves to a verified version id, or null if the dialog is dismissed.
   */
  static async _promptSpeciesVersion(entry, actor) {
    const esc = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const choices = buildVersionChoices(entry);
    const rows = choices.map(c => `<li><strong>${esc(c.label)}</strong><br>${esc(c.summary)}${c.languages ? `<br>Languages: ${esc(c.languages)}` : ''}${c.traits ? `<br>Traits: ${esc(c.traits)}` : ''}</li>`).join('');
    const buttons = Object.fromEntries(choices.map((c, i) => [`v${i}`, { label: c.label, callback: () => c.id }]));
    const result = await SWSEDialogV2.wait({
      title: `Choose ${entry.name} species version`,
      content: `<p>Multiple published ${esc(entry.name)} profiles are available for ${esc(actor?.name)}. Select a sourcebook version to continue.</p><ul>${rows}</ul>`,
      buttons,
    });
    return typeof result === 'string' && choices.some(c => c.id === result) ? result : null;
  }

  /**
   * Parse ability string like "+2 Dex, -2 Con" or "+4 Str, +2 Con, -2 Int, -2 Cha"
   * @param {string} abilityString - Ability modifier string
   * @returns {Object} Map of ability keys to numeric bonuses
   */
  static _parseAbilityString(abilityString) {
    const bonuses = {
      str: 0,
      dex: 0,
      con: 0,
      int: 0,
      wis: 0,
      cha: 0
    };

    if (!abilityString || abilityString === 'None' || abilityString === 'none') {
      return bonuses;
    }

    // Map of ability name variations to keys
    const abilityMap = {
      'str': 'str', 'strength': 'str',
      'dex': 'dex', 'dexterity': 'dex',
      'con': 'con', 'constitution': 'con',
      'int': 'int', 'intelligence': 'int',
      'wis': 'wis', 'wisdom': 'wis',
      'cha': 'cha', 'charisma': 'cha'
    };

    // Split by comma and parse each part
    const parts = abilityString.split(',').map(p => p.trim());

    for (const part of parts) {
      // Match patterns like "+2 Dex", "-2 Con", "+4 Str"
      const match = part.match(/([+-]?\d+)\s*([a-zA-Z]+)/);
      if (match) {
        const value = parseInt(match[1], 10);
        const abilityName = match[2].toLowerCase();
        const abilityKey = abilityMap[abilityName];

        if (abilityKey) {
          bonuses[abilityKey] = value;
        }
      }
    }

    return bonuses;
  }

  static async handleClassDrop(actor, classItem) {
    // Add class level:
    // - Grant class features for this level
    // - Update BAB progression
    // - Update defense bonuses
    // - Add class skills

    // Check if this class already exists
    const existingClass = actor.items.find(i =>
      i.type === 'class' && i.name === classItem.name
    );

    if (existingClass) {
      ui.notifications.warn(game.i18n.format('SWSE.Notifications.Items.AlreadyHasClass', { actor: actor.name, class: classItem.name }));
      return false;
    }

    // PHASE 8: Use ActorEngine for atomic creation
    await ActorEngine.createEmbeddedDocuments(actor, 'Item', [cloneDroppedItemData(classItem)]);

    ui.notifications.info(`Added ${classItem.name} class to ${actor.name}`);
    return true;
  }

  static async handleDroidChassisDrop(actor, chassis) {
    // Apply droid chassis template:
    // - Replace ALL actor stats with chassis stats
    // - Set ability scores
    // - Set defenses
    // - Set HP
    // - Set speed
    // - Add system slots

    if (actor.type !== 'droid') {
      ui.notifications.warn('Droid chassis can only be applied to droid actors!');
      return false;
    }

    const confirm = await SWSEDialogV2.confirm({
      title: 'Apply Droid Chassis?',
      content: `<p>This will replace <strong>${actor.name}</strong>'s stats with the ${chassis.name} chassis.</p>
                <p><strong>This cannot be undone!</strong></p>`
    });

    if (!confirm) {return false;}

    const updates = {
      'system.attributes.str.base': chassis.system.abilities?.str?.base || chassis.system.attributes?.str || 10,
      'system.attributes.dex.base': chassis.system.abilities?.dex?.base || chassis.system.attributes?.dex || 10,
      'system.attributes.con.base': chassis.system.abilities?.con?.base || chassis.system.attributes?.con || 10,
      'system.attributes.int.base': chassis.system.abilities?.int?.base || chassis.system.attributes?.int || 10,
      'system.attributes.wis.base': chassis.system.abilities?.wis?.base || chassis.system.attributes?.wis || 10,
      'system.attributes.cha.base': chassis.system.abilities?.cha?.base || chassis.system.attributes?.cha || 10,
      'system.hp.max': chassis.system.hp || 30,
      'system.hp.value': chassis.system.hp || 30,
      'system.speed': parseInt(chassis.system.speed, 10) || 6
    };

    await globalThis.SWSE.ActorEngine.updateActor(actor, updates, { isRecomputeHPCall: true });

    ui.notifications.info(`Applied ${chassis.name} droid chassis to ${actor.name}`);
    return true;
  }

  static async handleVehicleTemplateDrop(actor, template) {
    // Apply vehicle template:
    // - Replace ALL vehicle stats
    // - Set ship systems
    // - Set weapons
    // - Set crew requirements
    // - Set cargo capacity

    if (actor.type !== 'vehicle') {
      ui.notifications.warn('Vehicle templates can only be applied to vehicle actors!');
      return false;
    }

    const confirm = await SWSEDialogV2.confirm({
      title: 'Apply Vehicle Template?',
      content: `<p>This will replace <strong>${actor.name}</strong>'s stats with the ${template.name} template.</p>
                <p><strong>This cannot be undone!</strong></p>`
    });

    if (!confirm) {return false;}

    await globalThis.SWSE.ActorEngine.updateActor(actor, {
      'system.vehicleType': template.system.vehicleType || 'starfighter',
      'system.shields': template.system.shields || 0,
      // D12.2: the canonical ship hit-point field is system.hp (value + max); system.hull is an object mirror and is never written as a number.
      ...(Number.isFinite(Number(template.system.hull?.value ?? template.system.hull)) ? { 'system.hp.value': Number(template.system.hull?.value ?? template.system.hull) } : {}),
      'system.speed': parseInt(template.system.speed, 10) || 0
    });

    ui.notifications.info(`Applied ${template.name} vehicle template to ${actor.name}`);
    return true;
  }

  static async handleForcePowerDrop(actor, power) {
    // Add to known powers:
    // - Check prerequisites
    // - Add to Force Powers list
    // - Optionally add to active suite

    // Check if already known
    const existingPower = actor.items.find(i =>
      i.type === 'force-power' && i.name === power.name
    );

    if (existingPower) {
      ui.notifications.warn(`${actor.name} already knows ${power.name}`);
      return false;
    }

    // PHASE 8: Use ActorEngine for atomic creation
    await ActorEngine.createEmbeddedDocuments(actor, 'Item', [cloneDroppedItemData(power)]);
    ui.notifications.info(`${actor.name} learned ${power.name}`);
    return true;
  }

  static async handleFeatDrop(actor, feat) {
    // Add feat:
    // - Check prerequisites
    // - Apply passive bonuses automatically
    // - Trigger recalculation

    // Check if this feat requires category selection (Weapon/Armor Proficiency, Weapon Focus, Weapon Specialization)
    const result = await ProficiencySelectionDialog.handleFeatWithCategorySelection(actor, feat);

    if (result === false) {
      // User cancelled or feat already exists
      return false;
    }

    if (result !== null) {
      // Category selection was handled, feat was created
      return true;
    }

    // No category selection needed, proceed with normal feat handling
    // Check if already has feat
    const existingFeat = actor.items.find(i =>
      i.type === 'feat' && i.name === feat.name
    );

    if (existingFeat) {
      ui.notifications.warn(`${actor.name} already has ${feat.name}`);
      return false;
    }

    // PHASE 8: Use ActorEngine for atomic creation
    await ActorEngine.createEmbeddedDocuments(actor, 'Item', [cloneDroppedItemData(feat)]);
    ui.notifications.info(`${actor.name} gained feat: ${feat.name}`);
    return true;
  }

  static async handleTalentDrop(actor, talent) {
    // Add talent:
    // - Validate tree authority
    // - Check prerequisites
    // - Prevent duplicates

    // Check if already has talent
    const existingTalent = actor.items.find(i =>
      i.type === 'talent' && i.name === talent.name
    );

    if (existingTalent) {
      ui.notifications.warn(`${actor.name} already has ${talent.name}`);
      return false;
    }

    // ========== PHASE 2.1: AUTHORITY VALIDATION ==========
    // Manual drops are treated as heroic-level access (broadest valid restrictions)
    const slot = {
      slotType: 'heroic',
      consumed: false
    };

    // Validate tree authority using unified validator
    const treeValidation = TalentSlotValidator.validateTalentForSlot(
      talent,
      slot,
      [],  // unlockedTrees - derived via getAllowedTalentTrees
      { _actor: actor }
    );

    if (!treeValidation.valid) {
      ui.notifications.error(
        `Cannot add ${talent.name} to ${actor.name}: ${treeValidation.message}`
      );
      return false;
    }

    // Also validate prerequisites
    const assessment = AbilityEngine.evaluateAcquisition(actor, talent, {});
    if (!assessment.legal) {
      ui.notifications.error(
        `Cannot add ${talent.name}: ${assessment.missingPrereqs.join(', ')}`
      );
      return false;
    }
    // ====================================================

    // PHASE 8: Use ActorEngine for atomic creation
    await ActorEngine.createEmbeddedDocuments(actor, 'Item', [cloneDroppedItemData(talent)]);
    ui.notifications.info(`${actor.name} gained talent: ${talent.name}`);
    return true;
  }

  static async handleDefaultDrop(actor, item) {
    // Standard item addition
    // PHASE 8: Use ActorEngine for atomic creation
    const created = await ActorEngine.createEmbeddedDocuments(actor, 'Item', [cloneDroppedItemData(item)]);

    if (created && created.length > 0) {
      ui.notifications.info(`Added ${item.name} to ${actor.name}`);
      return true;
    }

    return false;
  }
}
