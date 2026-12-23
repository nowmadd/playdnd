import { describe, expect, it } from "vitest";
import { attackRolls, damageDice, effectRolls } from "./manualRolls";
import { rollExpression } from "./dice";

describe("damageDice", () => {
  it("joins the parts and keeps their types", () => {
    expect(damageDice("2d6+3 Slashing + 1d6 Fire")).toEqual({ dice: "2d6+3+1d6", types: "Slashing + Fire" });
    expect(damageDice("1d8-1 Piercing")).toEqual({ dice: "1d8-1", types: "Piercing" });
    expect(damageDice("2 Bludgeoning")).toEqual({ dice: "2", types: "Bludgeoning" });
  });

  it("doubles only the dice on a critical hit", () => {
    expect(damageDice("2d6+3 Slashing + 1d6 Fire", true)!.dice).toBe("4d6+3+2d6");
  });

  it("is undefined without damage", () => {
    expect(damageDice("")).toBeUndefined();
  });
});

describe("attackRolls", () => {
  it("rolls to hit, then damage, as dice the chat can roll", () => {
    const r = attackRolls("Owlbear", "Rend", 7, "2d8+5 Slashing", "advantage");
    expect(r).toEqual([
      { text: "1d20+7 adv", label: "Owlbear: Rend to hit" },
      { text: "2d8+5", label: "Owlbear: Rend damage (Slashing)" },
    ]);
    for (const x of r) expect(rollExpression(x.text, () => 1)).not.toHaveProperty("error");
  });

  it("rolls only the doubled damage for a critical hit", () => {
    expect(attackRolls("Ana", "Longsword", 5, "1d8+3 Slashing", undefined, true)).toEqual([{ text: "2d8+3", label: "Ana: Longsword critical damage (Slashing)" }]);
  });
});

describe("effectRolls", () => {
  it("labels damage with the save", () => {
    expect(effectRolls("Dragon", "Fire Breath", "16d6 Fire", { dc: 21, ability: "dex", half: true })).toEqual([{ text: "16d6", label: "Dragon: Fire Breath damage (DC 21 DEX, half on save)" }]);
    expect(effectRolls("Ana", "Magic Missile", "3d4+3 Force")).toEqual([{ text: "3d4+3", label: "Ana: Magic Missile damage (Force)" }]);
  });
});
