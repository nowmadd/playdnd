import { describe, expect, it } from "vitest";
import { emptyPlay } from "../character/play";
import { featureHeal, featureUse, tableFeatures } from "./features";

describe("table features", () => {
  it("reads what a feature takes and what it heals", () => {
    expect(featureUse("2 uses, Bonus Action: heal 1d10+3")).toBe("bonus");
    expect(featureUse("Reaction: reduce the damage")).toBe("reaction");
    expect(featureUse("Magic action: turn Undead")).toBe("action");
    expect(featureUse("Advantage on Strength checks")).toBeUndefined();
    expect(featureHeal("2 uses, Bonus Action: heal 1d10+3; or add 1d10")).toBe("1d10+3");
  });

  it("lists limited-use features, not Hit Dice or pools", () => {
    const list = tableFeatures(
      [
        { name: "Hit Dice", value: "1d10", source: "Fighter", uses: 1, reset: "long" },
        { name: "Second Wind", value: "2 uses, Bonus Action: heal 1d10+1", source: "Fighter", uses: 2, reset: "long", shortRegain: 1 },
        { name: "Lay On Hands", value: "Bonus Action: restore HP from a pool", source: "Paladin", uses: 5, pool: true },
      ],
      { ...emptyPlay(), used: { "Second Wind": 1 } },
    );
    expect(list).toEqual([{ name: "Second Wind", value: "2 uses, Bonus Action: heal 1d10+1", uses: 2, left: 1, use: "bonus", heal: "1d10+1" }]);
  });
});
