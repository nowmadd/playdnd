// Conditions that end on their own during a fight: "until the end of its next turn", "until the start
// of its next turn", 1 minute (10 rounds), and "it repeats the save at the end of each of its turns".
// Pure functions: the server runs them when a turn ends and the next one starts.

export type Ability = "str" | "dex" | "con" | "int" | "wis" | "cha";

export const DURATIONS = ["removed", "endOfNext", "startOfNext", "endOfSourceNext", "minute"] as const;
export type Duration = (typeof DURATIONS)[number];

export interface ConditionTimer {
  id: string;
  /** The creature with the condition. */
  tokenId: string;
  condition: string;
  /** Ends at the start or the end of a turn of `of` (the creature, or the one that caused it)… */
  until: "start" | "end";
  of: string;
  /** …after this many such turns (null: only a successful save ends it). */
  count: number | null;
  /** An "end of next turn" timer set during that creature's own turn waits for its next turn to start. */
  armed: boolean;
  /** Repeat the save at the end of each of the creature's turns; a success ends the condition. */
  save?: { ability: Ability; dc: number };
}

/** A timer for a condition just given, or undefined when it lasts until someone removes it. */
export function makeTimer(
  id: string,
  tokenId: string,
  condition: string,
  duration: Duration,
  currentTokenId: string | undefined,
  save?: { ability: Ability; dc: number },
): ConditionTimer | undefined {
  const base = { id, tokenId, condition, ...(save ? { save } : {}) };
  switch (duration) {
    case "endOfNext":
      return { ...base, until: "end", of: tokenId, count: 1, armed: currentTokenId !== tokenId };
    case "startOfNext":
      return { ...base, until: "start", of: tokenId, count: 1, armed: true };
    case "endOfSourceNext": {
      const of = currentTokenId ?? tokenId;
      return { ...base, until: "end", of, count: 1, armed: currentTokenId === undefined };
    }
    case "minute":
      return { ...base, until: "start", of: currentTokenId ?? tokenId, count: 10, armed: true };
    default:
      return save ? { ...base, until: "end", of: tokenId, count: null, armed: true } : undefined;
  }
}

export const DURATION_LABELS: Record<Duration, string> = {
  removed: "Until removed",
  endOfNext: "Until the end of its next turn",
  startOfNext: "Until the start of its next turn",
  endOfSourceNext: "Until the end of the current creature's next turn",
  minute: "1 minute (10 rounds)",
};

/**
 * A turn ended (`ended`) and another began (`started`). Returns the timers that run on, the ones that
 * ran out (their condition ends), and the ones whose creature now repeats its save.
 */
export function onTurnChange(timers: ConditionTimer[], ended: string | undefined, started: string | undefined): { keep: ConditionTimer[]; expired: ConditionTimer[]; saves: ConditionTimer[] } {
  const keep: ConditionTimer[] = [];
  const expired: ConditionTimer[] = [];
  const saves: ConditionTimer[] = [];
  for (const t0 of timers) {
    let t = { ...t0 };
    let done = false;
    if (ended !== undefined && t.until === "end" && t.of === ended && t.armed && t.count !== null) {
      t.count -= 1;
      done = t.count <= 0;
    }
    if (!done && ended !== undefined && t.save && t.tokenId === ended) saves.push(t);
    if (!done && started !== undefined && t.of === started) {
      if (t.until === "start" && t.armed && t.count !== null) {
        t.count -= 1;
        done = t.count <= 0;
      }
      if (!t.armed) t = { ...t, armed: true };
    }
    (done ? expired : keep).push(t);
  }
  return { keep, expired, saves };
}
