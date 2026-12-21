// Rolling a d20 for a D20 Test the way the rules say: Advantage or Disadvantage (two dice, keep one),
// and Halfling Luck (a 1 on the d20 is rerolled, and the new roll must be used). Dice come from `roll`.

export type RollMode = "advantage" | "disadvantage" | undefined;

export interface D20Roll {
  /** The dice as rolled (a rerolled 1 shows as "1→x"). */
  dice: string[];
  kept: number;
  total: number;
  text: string;
}

export function d20Test(mod: number, mode: RollMode, roll: (sides: number) => number, opts: { rerollOnes?: boolean } = {}): D20Roll {
  const one = () => {
    const first = roll(20);
    if (first === 1 && opts.rerollOnes) {
      const again = roll(20);
      return { value: again, shown: `1→${again}` };
    }
    return { value: first, shown: `${first}` };
  };
  const dice = mode ? [one(), one()] : [one()];
  const values = dice.map((d) => d.value);
  const kept = mode === "disadvantage" ? Math.min(...values) : Math.max(...values);
  const sign = mod >= 0 ? `+ ${mod}` : `− ${-mod}`;
  return {
    dice: dice.map((d) => d.shown),
    kept,
    total: kept + mod,
    text: `${dice.map((d) => d.shown).join(" and ")}${mode ? `, kept ${kept}` : ""} ${sign} = ${kept + mod}`,
  };
}

/** Lucky: spending a Luck Point gives Advantage, which cancels Disadvantage. */
export const withLuck = (mode: RollMode, lucky: boolean): RollMode => (!lucky ? mode : mode === "disadvantage" ? undefined : "advantage");
