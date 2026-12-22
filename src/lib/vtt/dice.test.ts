import { describe, expect, it } from "vitest";
import { describeRoll, rollExpression, type RollResult } from "./dice";

/** Returns the given numbers in order (capped at each die's sides). */
const seq = (...values: number[]) => {
  let i = 0;
  return (sides: number) => Math.min(values[i++ % values.length], sides);
};
const ok = (r: ReturnType<typeof rollExpression>): RollResult => {
  if ("error" in r) throw new Error(r.error);
  return r;
};

describe("table dice", () => {
  it("adds dice and numbers", () => {
    const r = ok(rollExpression("2d6 + 1d4 - 1", seq(3, 5, 2)));
    expect(r.total).toBe(9);
    expect(describeRoll(r)).toBe("2d6 [3, 5] + 1d4 [2] − 1");
  });

  it("keeps the highest or lowest", () => {
    const r = ok(rollExpression("4d6kh3", seq(1, 6, 4, 4)));
    expect(r.total).toBe(14);
    expect(r.terms[0].kept).toEqual([false, true, true, true]);
    expect(ok(rollExpression("2d20kl1", seq(15, 7))).total).toBe(7);
  });

  it("rolls Advantage and Disadvantage on the d20 and notes naturals", () => {
    const adv = ok(rollExpression("d20+5 adv", seq(4, 20)));
    expect(adv.mode).toBe("advantage");
    expect(adv.total).toBe(25);
    expect(adv.natural).toBe(20);
    const dis = ok(rollExpression("1d20 dis", seq(18, 1)));
    expect(dis.total).toBe(1);
    expect(dis.natural).toBe(1);
    expect(describeRoll(dis)).toBe("d20 (Disadvantage) [(18), 1]");
  });

  it("refuses what isn't a dice expression or is too big", () => {
    expect(rollExpression("", seq(1))).toHaveProperty("error");
    expect(rollExpression("hello", seq(1))).toHaveProperty("error");
    expect(rollExpression("101d6", seq(1))).toHaveProperty("error");
    expect(rollExpression("60d6+60d6", seq(1))).toHaveProperty("error");
    expect(rollExpression("1d1", seq(1))).toHaveProperty("error");
    expect(rollExpression("2d6kh3", seq(1))).toHaveProperty("error");
    expect(rollExpression("2d6 adv", seq(1))).toHaveProperty("error");
  });
});
