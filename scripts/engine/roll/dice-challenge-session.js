/**
 * Dice Challenge: a generic cumulative dice utility. It owns the session record only (rounds, running total, state); dice mathematics stay in
 * Foundry's Roll and RollCore, posting stays in SWSEChat, and it never mutates actors, credits, XP or any game state.
 * The running total is always the sum of actual evaluated roll totals read from the Roll object, never a caller-supplied number.
 * Not the SWSE Skill Challenge subsystem.
 */
export const CHALLENGE_STATES = Object.freeze({ ACTIVE: 'active', FINISHED: 'finished', CANCELLED: 'cancelled' });
export const CHALLENGE_VISIBILITIES = Object.freeze(['publicroll', 'gmroll', 'blindroll', 'selfroll']);
export const MAX_ROUNDS = 100;

const freezeRound = (r) => Object.freeze({ ...r });

export class DiceChallengeSession {
  #id; #userId; #actorId; #title; #visibility; #rounds = []; #state = CHALLENGE_STATES.ACTIVE; #requestIds = new Set();

  constructor({ id, userId, actorId = null, title = 'Dice Challenge', visibility = 'publicroll' } = {}) {
    if (!id || !userId) throw new Error('A challenge needs an id and an initiating user.');
    if (!CHALLENGE_VISIBILITIES.includes(visibility)) throw new Error(`Unsupported visibility "${visibility}".`);
    this.#id = id; this.#userId = userId; this.#actorId = actorId; this.#title = String(title || 'Dice Challenge'); this.#visibility = visibility;
  }

  get id() { return this.#id; }
  get state() { return this.#state; }
  get visibility() { return this.#visibility; }
  get userId() { return this.#userId; }
  get actorId() { return this.#actorId; }
  get title() { return this.#title; }
  get rounds() { return [...this.#rounds]; }
  get roundCount() { return this.#rounds.length; }
  /** Round numbers whose chat card was never posted: counted in the total but not recoverable from chat after a reload. */
  get unpublishedRounds() { return this.#rounds.filter((r) => !r.messageId).map((r) => r.round); }
  get total() { return this.#rounds.reduce((sum, r) => sum + r.total, 0); }

  /**
   * Append one round from an evaluated roll. Idempotent per requestId (a double submit adds nothing) and rejected unless active.
   * @returns {{added:boolean, round:Object}}
   */
  addRound({ roll, formula = null, requestId, visibility = this.#visibility, messageId = null } = {}) {
    if (this.#state !== CHALLENGE_STATES.ACTIVE) throw new Error(`The challenge is ${this.#state}; start a new one.`);
    if (!requestId) throw new Error('A round needs a request id so a repeated submission cannot be counted twice.');
    if (visibility !== this.#visibility) throw new Error('Roll visibility cannot change inside a challenge.');
    if (this.#requestIds.has(requestId)) return { added: false, round: this.#rounds.find((r) => r.requestId === requestId) };
    const total = Number(roll?.total);
    if (!Number.isFinite(total) || roll?._evaluated === false) throw new Error('The roll has not been evaluated.');
    if (this.#rounds.length >= MAX_ROUNDS) throw new Error(`A challenge holds at most ${MAX_ROUNDS} rounds.`);
    const round = freezeRound({
      round: this.#rounds.length + 1, requestId, formula: String(formula ?? roll.formula ?? ''), total,
      cumulative: this.total + total, messageId
    });
    this.#rounds.push(round); this.#requestIds.add(requestId);
    return { added: true, round };
  }

  hasRequest(requestId) { return this.#requestIds.has(requestId); }

  attachMessage(requestId, messageId) {
    const i = this.#rounds.findIndex((r) => r.requestId === requestId);
    if (i < 0) throw new Error('Unknown round.');
    this.#rounds[i] = freezeRound({ ...this.#rounds[i], messageId });
  }

  finish() {
    if (this.#state === CHALLENGE_STATES.CANCELLED) throw new Error('A cancelled challenge cannot be finished.');
    this.#state = CHALLENGE_STATES.FINISHED;
    return this.summary();
  }

  cancel() { if (this.#state === CHALLENGE_STATES.ACTIVE) this.#state = CHALLENGE_STATES.CANCELLED; }

  summary() {
    return { id: this.#id, title: this.#title, userId: this.#userId, actorId: this.#actorId, visibility: this.#visibility, state: this.#state, rounds: this.rounds, total: this.total, unpublished: this.unpublishedRounds };
  }

  /** Serializable committed state (round records only). */
  toJSON() { return this.summary(); }

  /** Rebuild from committed round records, recomputing cumulative totals; client-held totals are never trusted. */
  static restore(snapshot) {
    const s = new DiceChallengeSession({ id: snapshot.id, userId: snapshot.userId, actorId: snapshot.actorId, title: snapshot.title, visibility: snapshot.visibility });
    for (const r of snapshot.rounds ?? []) s.addRound({ roll: { total: r.total }, formula: r.formula, requestId: r.requestId, visibility: snapshot.visibility, messageId: r.messageId ?? null });
    if (snapshot.state === CHALLENGE_STATES.FINISHED) s.finish(); else if (snapshot.state === CHALLENGE_STATES.CANCELLED) s.cancel();
    return s;
  }

  /** The user's most recent unfinished challenge, rebuilt from committed chat messages (null when none). */
  static recoverActive(messages, userId) {
    const list = [...messages];
    const finished = new Set(list.map((m) => m?.flags?.['foundryvtt-swse']?.diceChallengeSummary?.id).filter(Boolean));
    const mine = list.map((m) => m?.flags?.['foundryvtt-swse']?.diceChallenge).filter((f) => f && f.userId === userId && !finished.has(f.id));
    if (!mine.length) return null;
    const latest = list.filter((m) => m?.flags?.['foundryvtt-swse']?.diceChallenge?.userId === userId && !finished.has(m.flags['foundryvtt-swse'].diceChallenge.id)).at(-1);
    return DiceChallengeSession.restoreFromMessages(list, latest.flags['foundryvtt-swse'].diceChallenge.id);
  }

  /** Rebuild from the chat messages that carry the round records (flags['foundryvtt-swse'].diceChallenge); a diceChallengeSummary message marks it finished. */
  static restoreFromMessages(messages, challengeId) {
    const rows = [...messages].map((m) => ({ m, f: m?.flags?.['foundryvtt-swse']?.diceChallenge })).filter((x) => x.f?.id === challengeId).sort((a, b) => a.f.round - b.f.round);
    if (!rows.length) return null;
    const first = rows[0].f;
    const s = new DiceChallengeSession({ id: challengeId, userId: first.userId, actorId: first.actorId ?? null, title: first.title, visibility: first.visibility });
    for (const { m, f } of rows) {
      const total = m.rolls?.[0]?.total ?? m.roll?.total; // the evaluated Roll attached to the message, not the flag
      s.addRound({ roll: { total }, formula: m.rolls?.[0]?.formula ?? f.formula, requestId: f.requestId, visibility: f.visibility, messageId: m.id ?? null });
    }
    if ([...messages].some((m) => m?.flags?.['foundryvtt-swse']?.diceChallengeSummary?.id === challengeId)) s.finish();
    return s;
  }
}

export default DiceChallengeSession;
