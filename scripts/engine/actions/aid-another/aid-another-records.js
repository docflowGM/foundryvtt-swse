/**
 * Aid Another records: PURE reads only (no writes, no authority imports), so combat-roll-math.js can read them without an import cycle.
 * The writes live in aid-another-binding.js (through ActorEngine). See that file for the printed rule and the record shape.
 */
export const AID_ANOTHER_FLAG_SCOPE = 'foundryvtt-swse';
export const AID_ANOTHER_FLAG_KEY = 'aidAnother';
export const AID_ANOTHER_ATTACK_DEFENSE = 10; // printed: "a Reflex Defense of 10"
export const AID_ANOTHER_ATTACK_BONUS = 2;    // printed: "+2"

export const idOf = (a) => (a?.id ?? a?._id ?? null);

export function readAidRecords(actor) {
  const raw = actor?.getFlag?.(AID_ANOTHER_FLAG_SCOPE, AID_ANOTHER_FLAG_KEY) ?? actor?.flags?.[AID_ANOTHER_FLAG_SCOPE]?.[AID_ANOTHER_FLAG_KEY] ?? null;
  const records = raw && typeof raw === 'object' && raw.records && typeof raw.records === 'object' ? raw.records : {};
  return Object.values(records).filter((r) => r && typeof r === 'object');
}


/** The unconsumed record the recipient's attack against `opponentId` would use (oldest first), or null. Pure read; the preview calls this. */
export function findAidForAttack(recipient, { opponentId = null } = {}) {
  const me = idOf(recipient);
  const open = readAidRecords(recipient)
    .filter((r) => r.type === 'attack' && r.consumedAt == null && r.check?.success === true && (r.recipientId == null || r.recipientId === me))
    .filter((r) => r.opponentId == null || opponentId == null || r.opponentId === opponentId)
    .sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
  return open[0] ?? null;
}

