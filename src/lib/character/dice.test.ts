import { describe, expect, it } from "vitest";
import { d20Test, withLuck } from "./dice";

const seq = (...rolls: number[]) => () => rolls.shift()!;

describe("d20 tests", () => {
  it("keeps the higher or lower die", () => {
    expect(d20Test(3, "advantage", seq(4, 15)).total).toBe(18);
    expect(d20Test(3, "disadvantage", seq(4, 15)).total).toBe(7);
  });
  it("Halfling Luck rerolls a 1, and the new roll stands", () => {
    expect(d20Test(0, undefined, seq(1, 2), { rerollOnes: true })).toMatchObject({ kept: 2, dice: ["1→2"] });
    expect(d20Test(0, undefined, seq(1, 2)).kept).toBe(1);
  });
  it("Lucky gives Advantage, which cancels Disadvantage", () => {
    expect(withLuck(undefined, true)).toBe("advantage");
    expect(withLuck("disadvantage", true)).toBeUndefined();
    expect(withLuck("disadvantage", false)).toBe("disadvantage");
  });
});
