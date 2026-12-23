// What a character may do during a fight (SRD 5.2, "Combat" and "Spells"): on your turn, one action,
// one Bonus Action and your movement; one Reaction until your next turn; only one spell slot spent on a
// spell per turn. Pure functions: the server applies them to every change a player makes mid-fight.
import type { PlayState } from "../character/play";

/** Where a character stands in a running fight (round 1 or later). */
export interface FightSpot {
  myTurn: boolean;
  round: number;
}

export type Use = "action" | "bonus" | "reaction";
const USE_NAME: Record<Use, string> = { action: "Action", bonus: "Bonus Action", reaction: "Reaction" };

type Done = { play: PlayState } | { error: string };

/** What casting a spell takes, from its casting time ("Action", "Bonus Action, after hitting", "Reaction, which…", "1 minute"). */
export function castCost(castingTime: string): Use | "long" {
  const t = castingTime.trim().toLowerCase();
  if (t.startsWith("bonus action")) return "bonus";
  if (t.startsWith("reaction")) return "reaction";
  if (t.startsWith("action")) return "action";
  return "long";
}

/** Spend an Action, Bonus Action or Reaction, if it's there to spend. */
export function spendTurn(p: PlayState, use: Use, spot: FightSpot): Done {
  const turn = p.turn ?? {};
  if (use !== "reaction" && !spot.myTurn) return { error: `It isn't your turn: your ${USE_NAME[use]} comes on your turn. Outside it you can only use your Reaction.` };
  if (turn[use]) {
    return { error: use === "reaction" ? "You've already used your Reaction. It comes back at the start of your turn." : `You've already used your ${USE_NAME[use]} this turn.` };
  }
  return { play: { ...p, turn: { ...turn, [use]: true } } };
}

/**
 * A weapon attack (or Unarmed Strike). On your turn it's part of the Attack action, which allows
 * `perAction` attacks (Extra Attack); outside your turn it takes your Reaction (an Opportunity Attack).
 * `use` picks a Bonus Action or Reaction instead (an off-hand attack, a feature).
 */
export function weaponAttack(p: PlayState, spot: FightSpot, perAction: number, use?: Use): Done {
  const turn = p.turn ?? {};
  if (use === "bonus" || use === "reaction") return spendTurn(p, use, spot);
  if (!spot.myTurn) return spendTurn(p, "reaction", spot);
  const made = turn.attacks ?? 0;
  if (made === 0) {
    if (turn.action) return { error: "You've already used your Action this turn. If a feature lets you attack as a Bonus Action, pick Bonus Action." };
    return { play: { ...p, turn: { ...turn, action: true, attacks: 1 } } };
  }
  if (made >= perAction) return { error: perAction > 1 ? `You've made all ${perAction} attacks of your Attack action.` : "You've made the attack of your Attack action." };
  return { play: { ...p, turn: { ...turn, attacks: made + 1 } } };
}

/**
 * Cast a spell: its casting time takes the Action, Bonus Action or Reaction. Spells that take a minute
 * or more (and Rituals, 10 minutes longer) can't be cast in the middle of a fight. Further attack
 * rolls of the spell cast this turn (Scorching Ray's rays, Eldritch Blast's beams) come free.
 */
export function castInFight(p: PlayState, spell: { name: string; castingTime: string }, spot: FightSpot, ritual = false): Done {
  if (ritual) return { error: "A Ritual takes 10 minutes longer than the spell: not during a fight." };
  if (p.turn?.cast === spell.name && spot.myTurn) return { play: p };
  const cost = castCost(spell.castingTime);
  if (cost === "long") return { error: `${spell.name} takes ${spell.castingTime} to cast: too long during a fight.` };
  const used = spendTurn(p, cost, spot);
  if ("error" in used) return used;
  return { play: { ...used.play, turn: { ...used.play.turn, cast: spell.name } } };
}

/** What the sheet's numbers can't go past. */
export interface PlayLimits {
  maxHp: number;
  speed: number;
  slots: { key: string; level: number; count: number }[];
  resources: { name: string; uses?: number }[];
}

const slotsSpent = (p: PlayState) => Object.values(p.slotsUsed).reduce((n, v) => n + v, 0);

/**
 * Check a change to the play state. Only what the change makes wrong counts, so a state that was
 * already off (after a level was undone) can still be fixed. `spot` is set while in a fight.
 */
export function checkPlayChange(before: PlayState, after: PlayState, limits: PlayLimits, spot?: FightSpot): string | undefined {
  const hpBefore = before.hp ?? limits.maxHp;
  if (after.hp !== undefined && after.hp > limits.maxHp && after.hp > hpBefore) return `Hit Points can't go above your maximum (${limits.maxHp}).`;

  for (const [key, used] of Object.entries(after.slotsUsed)) {
    if (used <= (before.slotsUsed[key] ?? 0)) continue;
    const slot = limits.slots.find((s) => s.key === key);
    if (!slot) return key === "pact" ? "You don't have Pact Magic slots." : `You don't have level ${key} spell slots.`;
    if (used > slot.count) return `No ${key === "pact" ? "Pact Magic" : `level ${slot.level}`} slots left.`;
  }
  for (const [name, used] of Object.entries(after.used)) {
    if (used <= (before.used[name] ?? 0)) continue;
    const r = limits.resources.find((x) => x.name === name);
    if (r?.uses !== undefined && used > r.uses) return `No uses of ${name} left.`;
  }

  if (!spot) return undefined;
  const b = before.turn ?? {};
  const a = after.turn ?? {};
  // Death Saving Throws: one at the start of each of your turns. A roll marks the turn; a success
  // (or Stable without healing) can only come from one.
  const rolled = a.deathSave && !b.deathSave;
  const saved = after.deathSaves.successes > before.deathSaves.successes;
  if ((rolled || saved) && !spot.myTurn) return "It isn't your turn: you roll a Death Saving Throw at the start of your turn.";
  if (saved && b.deathSave) return "You've already rolled your Death Saving Throw this turn.";
  if (!spot.myTurn) {
    if (a.action && !b.action) return "It isn't your turn: your Action comes on your turn.";
    if (a.bonus && !b.bonus) return "It isn't your turn: your Bonus Action comes on your turn.";
    if ((a.moved ?? 0) > (b.moved ?? 0) || (a.dash && !b.dash)) return "It isn't your turn: you can move on your turn.";
    if (slotsSpent(after) > slotsSpent(before) && !a.reaction) return "Outside your turn only a Reaction spell (like Shield) can use a slot: mark your Reaction first.";
  } else {
    const allowed = limits.speed * (a.dash ? 2 : 1);
    if ((a.moved ?? 0) > (b.moved ?? 0) && (a.moved ?? 0) > allowed) return `You have only ${Math.max(0, allowed - (b.moved ?? 0))} ft of movement left this turn.`;
    if (slotsSpent(after) > slotsSpent(before) && b.slotSpell) return "Only one spell slot per turn: you already cast a spell with a slot this turn (cantrips are fine).";
  }
  return undefined;
}

/** After a change passes: on your turn, a slot spent marks the turn's one slot spell. */
export function markSlotSpell(before: PlayState, after: PlayState, spot?: FightSpot): PlayState {
  if (!spot?.myTurn || slotsSpent(after) <= slotsSpent(before) || after.turn?.slotSpell) return after;
  return { ...after, turn: { ...after.turn, slotSpell: true } };
}
