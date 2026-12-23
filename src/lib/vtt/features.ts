// Limited-use features to use from the small sheet at the table (Second Wind, Rage, Channel
// Divinity…): what each takes in a fight, and the healing it rolls, read from the sheet's text.
import { usesLeft, type PlayState } from "../character/play";
import type { Resource } from "../character/rules";
import type { Use } from "./turnRules";

export interface TableFeature {
  name: string;
  value: string;
  uses: number;
  left: number;
  /** What using it takes in a fight. */
  use?: Use;
  /** Hit Points it restores to you: "1d10+3". */
  heal?: string;
}

export function featureUse(value: string): Use | undefined {
  if (/\bBonus Action\b/i.test(value)) return "bonus";
  if (/\bReaction\b/i.test(value)) return "reaction";
  if (/\baction\b/i.test(value)) return "action";
  return undefined;
}

export const featureHeal = (value: string) => /\bheal (\d+d\d+(?:\s*\+\s*\d+)?)/i.exec(value)?.[1].replace(/\s/g, "");

/** Features with uses that take an Action, Bonus Action or Reaction (not Hit Dice or point pools). */
export function tableFeatures(resources: Resource[], play: PlayState): TableFeature[] {
  return resources.flatMap((r) => {
    const use = featureUse(r.value);
    if (r.uses === undefined || r.pool || r.name.startsWith("Hit Dice") || !use) return [];
    const heal = featureHeal(r.value);
    return [{ name: r.name, value: r.value, uses: r.uses, left: usesLeft(play, r), use, ...(heal ? { heal } : {}) }];
  });
}
