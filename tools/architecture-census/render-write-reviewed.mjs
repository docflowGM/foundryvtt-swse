/** Render paths that may reach a write, each with the reason it cannot loop. Checked by render-write-audit.mjs. */
const CREDIT = 'Resumes an unsettled progression credit grant. Each grant and status is tried once per session (`announced`), and concurrent calls share one settlement.';
const DECRYPT = 'GM only. Creates a missing decryption payload; the next render finds it enabled and returns before the write.';
const HOME = 'GM only. Publishes a Home task that has no stored record yet, identified by actor and task key; a stored or recent one is skipped.';
const SHELL = `${HOME} ${DECRYPT}`;
const TALENT = 'The step asks for suggestions with persist: false and recordShown: false, so neither write runs.';
const NOTES = 'Saved on the first render of an opened window only (`_shownRecorded`); recordShown: false.';

const sheet = 'scripts/engine/store/credit-grant-settlement.js hook renderSWSEV2CharacterSheet -> ';
const snapshot = 'scripts/governance/snapshot/snapshot-service.js ActorEngine.';
const holonet = ' -> scripts/holonet/subsystems/holonet-storage.js settings.set';
const recorder = ' -> scripts/engine/suggestion/SelectionRecorder.js ActorEngine.updateActorFlags';
const state = ' -> scripts/engine/suggestion/SuggestionService.js setFlag';
const talent = 'scripts/apps/progression-framework/steps/talent-step.js TalentStep.getStepData';
const notes = 'scripts/apps/mentor-notes/mentor-notes-app.js MentorNotesApp._prepareContext';

export const REVIEWED = Object.freeze({
  [`${sheet}scripts/engine/progression/utils/snapshot-manager.js ActorEngine.updateActor`]: CREDIT,
  [`${sheet}scripts/engine/store/credit-grant-settlement.js ActorEngine.applyMutationPlan`]: CREDIT,
  [`${sheet}scripts/engine/store/credit-settlements.js ActorEngine.applyMutationPlan`]: CREDIT,
  [`${sheet}scripts/engine/store/transaction-recovery.js ActorEngine.applyMutationPlan`]: CREDIT,
  [`${sheet}scripts/engine/store/transaction-recovery.js ActorEngine.createEmbeddedDocuments`]: CREDIT,
  [`${sheet}${snapshot}createEmbeddedDocuments`]: CREDIT,
  [`${sheet}${snapshot}deleteEmbeddedDocuments`]: CREDIT,
  [`${sheet}${snapshot}updateActor`]: CREDIT,
  [`${sheet}${snapshot}updateEmbeddedDocuments`]: CREDIT,
  [`scripts/ui/shell/HomeSurfaceService.js HomeSurfaceService.buildViewModel${holonet}`]: HOME,
  [`scripts/ui/shell/ShellHost.js ShellHostMixinClass._prepareContext${holonet}`]: SHELL,
  [`scripts/ui/shell/ShellSurfaceRegistry.js ShellSurfaceRegistry.buildSurfaceVm${holonet}`]: SHELL,
  [`scripts/ui/shell/TransmissionDecryptionSurfaceService.js TransmissionDecryptionSurfaceService.buildViewModel${holonet}`]: DECRYPT,
  [`${talent}${recorder}`]: TALENT,
  [`${talent}${state}`]: TALENT,
  [`${notes}${recorder}`]: NOTES,
  [`${notes}${state}`]: NOTES,
});
