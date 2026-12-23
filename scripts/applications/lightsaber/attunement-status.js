/** A lightsaber this character built and has not attuned yet. Whether it can be paid for right now is the dialog's question. */
export function awaitsAttunement(actor, item) {
  const flags = item?.flags?.['foundryvtt-swse'] ?? {};
  return !!actor?.id && item?.type === 'weapon' && item.system?.subtype === 'lightsaber' && flags.builtBy === actor.id && !flags.attunedBy;
}
