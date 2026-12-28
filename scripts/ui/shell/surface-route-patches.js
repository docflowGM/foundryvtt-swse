/**
 * Route-state patches for shell surface controls.
 *
 * Pure functions: given the control that was clicked and the surface's current options, return the options patch the
 * sheet applies through patchSurfaceOptions (ShellSurfaceState). They never touch an actor, and they carry no game data;
 * a surface's view-model service turns the options into what is drawn. `null` in a patch clears an option back to
 * its view-model default. A return of `null` means the click is ignored.
 */

/**
 * Mentor screen (surface-mentor.hbs). Survey answers record only which choice was clicked on which question;
 * MentorSurfaceService looks up the scores itself.
 * @param {string} action roster | select-mentor | topic | open-topics | close-topics | survey-answer | survey-retake
 * @param {object} current Current surface options
 * @param {object} payload { mentorKey } | { topicKey } | { questionIndex, choiceIndex }
 */
export function mentorSurfaceRoutePatch(action, current = {}, payload = {}) {
  const clearSurvey = { surveyAnswers: null, surveyIndex: null, resetSurvey: null };
  switch (action) {
    case 'roster':
      return { showRoster: true, selectedMentorKey: null, topicKey: null, committedPath: null, topicsOpen: null, ...clearSurvey };
    case 'select-mentor':
      if (!payload.mentorKey) return null;
      return { showRoster: false, selectedMentorKey: payload.mentorKey, topicKey: null, committedPath: null, topicsOpen: null, ...clearSurvey };
    case 'topic':
      if (!payload.topicKey) return null;
      return { topicKey: payload.topicKey, committedPath: null, topicsOpen: null };
    case 'open-topics':
      return { topicsOpen: true };
    case 'close-topics':
      return { topicsOpen: false };
    case 'survey-retake':
      return { topicKey: 'l1_survey', committedPath: null, topicsOpen: null, surveyAnswers: [], surveyIndex: 0, resetSurvey: true };
    case 'survey-answer': {
      const questionIndex = Number(payload.questionIndex);
      const choiceIndex = Number(payload.choiceIndex);
      if (!Number.isInteger(questionIndex) || !Number.isInteger(choiceIndex) || questionIndex < 0 || choiceIndex < 0) return null;
      const answers = current.resetSurvey || !Array.isArray(current.surveyAnswers) ? [] : current.surveyAnswers;
      // Only the question on screen can be answered, so a double click never records a second answer.
      if (questionIndex !== answers.length) return null;
      const next = [...answers, { questionIndex, choiceIndex }];
      return { topicKey: 'l1_survey', surveyAnswers: next, surveyIndex: next.length, resetSurvey: null, topicsOpen: null };
    }
    default:
      return null;
  }
}
