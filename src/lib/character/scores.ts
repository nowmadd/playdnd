import { ABILITIES, type AbilityScores } from "../rules/types";

export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8] as const;

export const POINT_BUY_BUDGET = 27;
export const POINT_BUY_MIN = 8;
export const POINT_BUY_MAX = 15;

/** Cost of a single score under point buy. */
export const POINT_BUY_COST: Record<number, number> = {
  8: 0,
  9: 1,
  10: 2,
  11: 3,
  12: 4,
  13: 5,
  14: 7,
  15: 9,
};

export function pointBuySpent(scores: AbilityScores): number {
  return ABILITIES.reduce((sum, a) => sum + (POINT_BUY_COST[scores[a]] ?? Infinity), 0);
}

export function isValidPointBuy(scores: AbilityScores): boolean {
  return ABILITIES.every((a) => scores[a] >= POINT_BUY_MIN && scores[a] <= POINT_BUY_MAX) &&
    pointBuySpent(scores) <= POINT_BUY_BUDGET;
}

export function isValidStandardArray(scores: AbilityScores): boolean {
  const values = ABILITIES.map((a) => scores[a]).sort((x, y) => y - x);
  return values.every((v, i) => v === STANDARD_ARRAY[i]);
}

export function isValidRolled(scores: AbilityScores): boolean {
  return ABILITIES.every((a) => Number.isInteger(scores[a]) && scores[a] >= 3 && scores[a] <= 18);
}

/** Manual entry (an existing campaign's character): any whole score from 1 to 20 before background bonuses. */
export const MANUAL_MIN = 1;
export const MANUAL_MAX = 20;
export function isValidManual(scores: AbilityScores): boolean {
  return ABILITIES.every((a) => Number.isInteger(scores[a]) && scores[a] >= MANUAL_MIN && scores[a] <= MANUAL_MAX);
}

/** Roll 4d6 and drop the lowest die. `rand` returns a float in [0, 1). */
export function roll4d6DropLowest(rand: () => number = Math.random): { total: number; dice: number[] } {
  const dice = Array.from({ length: 4 }, () => Math.floor(rand() * 6) + 1);
  const sorted = [...dice].sort((a, b) => a - b);
  const total = sorted[1] + sorted[2] + sorted[3];
  return { total, dice };
}

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function formatModifier(mod: number): string {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

export const DEFAULT_SCORES: AbilityScores = { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 };
