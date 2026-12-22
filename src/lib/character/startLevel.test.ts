import { describe, expect, it } from "vitest";
import { extraMoney, rollExtraMoney, startXp, suggestedItems } from "./startLevel";

describe("starting at a higher level", () => {
  it("begins with the least XP for the level", () => {
    expect(startXp(1)).toBe(0);
    expect(startXp(3)).toBe(900);
    expect(startXp(10)).toBe(64000);
    expect(startXp(20)).toBe(355000);
  });

  it("adds money by the Starting Equipment at Higher Levels table", () => {
    expect(extraMoney(4)).toBeUndefined();
    expect(rollExtraMoney(4, () => 10)).toBe(0);
    expect(rollExtraMoney(5, () => 1)).toBe(525);
    expect(rollExtraMoney(10, () => 10)).toBe(750);
    expect(rollExtraMoney(11, () => 4)).toBe(6000);
    expect(rollExtraMoney(17, () => 2)).toBe(20500);
  });

  it("suggests magic items for the GM", () => {
    expect(suggestedItems(1)).toBeUndefined();
    expect(suggestedItems(3)).toMatch(/1 Common/);
    expect(suggestedItems(12)).toMatch(/1 Rare/);
  });
});
