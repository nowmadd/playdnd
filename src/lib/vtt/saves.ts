// Saving throws the table rolls for a character by itself: Constitution saves to keep Concentration
// after damage, and Death Saving Throws at 0 HP. Pure: dice come from `rng`.
import { concentrationSave, deathSave, endConcentration, type PlayState } from "../character/play";
import type { RollResult, Rng } from "./dice";
import { d20Roll, type RollMode } from "./combat";

/** What these saves need from a character's derived sheet. */
export interface SaveSheet {
  savingThrows: { con: { mod: number } };
  defenses: string[];
  rerollOnes: boolean;
  resources: { value: string }[];
}

export interface ConcentrationResult {
  play: PlayState;
  name: string;
  checks: { dc: number; roll: RollResult; success: boolean }[];
  /** Damage can't break this Concentration (a level 13+ Ranger's Hunter's Mark). */
  unbreakable?: boolean;
}

const advantageOn = (s: SaveSheet, what: RegExp): RollMode => (s.defenses.some((d) => what.test(d)) ? "advantage" : undefined);

/** Roll every owed Concentration save in turn; the first failure ends Concentration. */
export function rollConcentration(s: SaveSheet, play: PlayState, rng: Rng): ConcentrationResult | null {
  const c = play.concentration;
  if (!c?.saves?.length) return null;
  const huntersMark = c.id === "hunters-mark" || c.name === "Hunter's Mark";
  if (huntersMark && s.resources.some((r) => r.value.includes("can't break its Concentration"))) {
    return { play: { ...play, concentration: { ...c, saves: undefined } }, name: c.name, checks: [], unbreakable: true };
  }
  const mode = advantageOn(s, /Constitution saves to maintain Concentration/);
  let next = play;
  const checks: ConcentrationResult["checks"] = [];
  for (const dc of c.saves) {
    const roll = d20Roll(s.savingThrows.con.mod, mode, rng, s.rerollOnes);
    const success = roll.total >= dc;
    checks.push({ dc, roll, success });
    next = concentrationSave(next, success);
    if (!success) break;
  }
  return { play: next, name: c.name, checks };
}

/** Answer the owed saves by hand (rolled at the real table): kept clears them all, lost ends it. */
export const answerConcentration = (play: PlayState, kept: boolean): PlayState =>
  !play.concentration ? play : kept ? { ...play, concentration: { ...play.concentration, saves: undefined } } : endConcentration(play);

export interface DeathSaveResult {
  play: PlayState;
  roll: RollResult;
  /** The d20 as it counts (Survivor makes 18–20 count as a 20). */
  counts: number;
  outcome: "success" | "failure" | "two failures" | "regains 1 HP" | "stable" | "dies";
}

/** A Death Saving Throw: Advantage from Durable or Survivor, Halfling Luck rerolls a 1. */
export function rollDeathSave(s: SaveSheet, play: PlayState, maxHp: number, rng: Rng): DeathSaveResult {
  const roll = d20Roll(0, advantageOn(s, /Advantage on Death Saving Throws/), rng, s.rerollOnes);
  const survivor = s.defenses.some((d) => d.includes("18–20 counts as 20"));
  const counts = survivor && roll.total >= 18 ? 20 : roll.total;
  const next = deathSave(play, counts, maxHp);
  const outcome: DeathSaveResult["outcome"] = next.dead
    ? "dies"
    : counts >= 20
      ? "regains 1 HP"
      : next.stable
        ? "stable"
        : counts >= 10
          ? "success"
          : counts <= 1
            ? "two failures"
            : "failure";
  return { play: next, roll, counts, outcome };
}
