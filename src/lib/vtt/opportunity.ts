// Opportunity Attacks (SRD 5.2): a creature that leaves an enemy's reach using its own movement
// provokes one, which the enemy makes with its Reaction. Disengage prevents it.
import { incapacitated, tokenDistance } from "./combat";
import type { MapToken } from "./map";

export interface Watcher {
  token: Pick<MapToken, "id" | "x" | "y" | "size">;
  side: "party" | "foes";
  conditions: readonly string[];
  out: boolean;
  /** Longest melee reach in feet (an Unarmed Strike reaches 5 ft). */
  reach: number;
  reactionUsed: boolean;
}

/** Who may make an Opportunity Attack on a creature moving from `from` to `to`. */
export function provoked(
  mover: { token: Pick<MapToken, "id" | "size">; side: "party" | "foes"; disengaged: boolean },
  from: { x: number; y: number },
  to: { x: number; y: number },
  watchers: Watcher[],
): string[] {
  if (mover.disengaged) return [];
  const at = (p: { x: number; y: number }) => ({ ...p, size: mover.token.size });
  return watchers
    .filter((w) => w.token.id !== mover.token.id && w.side !== mover.side && !w.out && !w.reactionUsed && !incapacitated(w.conditions))
    .filter((w) => tokenDistance(w.token, at(from)) <= w.reach && tokenDistance(w.token, at(to)) > w.reach)
    .map((w) => w.token.id);
}
