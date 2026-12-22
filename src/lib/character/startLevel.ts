// Starting above level 1 (SRD 5.2, "Starting at Higher Levels"): build a level 1 character, then gain
// each level in turn. The character begins with the least XP for the starting level, and the GM may
// add money (and magic items) by the Starting Equipment at Higher Levels table.
import { z } from "zod";
import { XP_FOR_LEVEL } from "../rules/progression";

export const startSchema = z.object({
  level: z.number().int().min(1).max(20),
  /** The campaign the character is made for (joined when saved). */
  campaignId: z.string().max(40).optional(),
  /** Add the table's extra starting money when the last level is reached. */
  extraGold: z.boolean().default(false),
});
export type StartChoice = z.infer<typeof startSchema>;

/** Where a character being built to a higher level is going (stored on the character until it gets there). */
export interface BuildGoal {
  targetLevel: number;
  campaignId?: string;
  extraGold?: boolean;
}

export const startXp = (level: number) => XP_FOR_LEVEL[Math.max(1, Math.min(20, level)) - 1];

/** The money the table suggests on top of the normal starting equipment, as dice to roll. */
export function extraMoney(level: number): { base: number; per: number; label: string } | undefined {
  if (level >= 17) return { base: 20000, per: 250, label: "20,000 GP + 1d10 × 250 GP" };
  if (level >= 11) return { base: 5000, per: 250, label: "5,000 GP + 1d10 × 250 GP" };
  if (level >= 5) return { base: 500, per: 25, label: "500 GP + 1d10 × 25 GP" };
  return undefined;
}

/** Magic items the table suggests the GM hands out at this starting level (the app doesn't pick them). */
export function suggestedItems(level: number): string | undefined {
  if (level >= 17) return "2 Common, 4 Uncommon, 3 Rare and 1 Very Rare magic item";
  if (level >= 11) return "2 Common, 3 Uncommon and 1 Rare magic item";
  if (level >= 5) return "1 Common and 1 Uncommon magic item";
  if (level >= 2) return "1 Common magic item";
  return undefined;
}

export function rollExtraMoney(level: number, d10: () => number): number {
  const m = extraMoney(level);
  return m ? m.base + d10() * m.per : 0;
}
