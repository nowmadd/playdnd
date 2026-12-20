import { describe, expect, it } from "vitest";
import type { CharacterInput } from "./schema";
import { deriveStats, finalScores, validateCharacter } from "./rules";
import { isValidPointBuy, pointBuySpent, roll4d6DropLowest } from "./scores";

/** A valid level 1 Dwarf Fighter (Soldier) using the Standard Array. */
function fighter(overrides: Partial<CharacterInput> = {}): CharacterInput {
  return {
    name: "Brakka",
    classId: "fighter",
    backgroundId: "soldier",
    speciesId: "dwarf",
    size: "Medium",
    scoreMethod: "standard",
    baseScores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
    backgroundBonus: { mode: "2-1", plus2: "str", plus1: "con" },
    classSkills: ["perception", "survival"],
    speciesSkills: [],
    featSkills: [],
    languages: ["Dwarvish", "Giant"],
    ...overrides,
  };
}

describe("validateCharacter", () => {
  it("accepts a valid character", () => {
    expect(validateCharacter(fighter())).toEqual([]);
  });

  it("rejects a skill the background already grants", () => {
    const errors = validateCharacter(fighter({ classSkills: ["athletics", "perception"] }));
    expect(errors.some((e) => e.message.includes("only be chosen once"))).toBe(true);
  });

  it("rejects background bonuses outside the background's abilities", () => {
    const errors = validateCharacter(fighter({ backgroundBonus: { mode: "2-1", plus2: "cha", plus1: "str" } }));
    expect(errors.map((e) => e.step)).toContain("background");
  });

  it("rejects a broken Standard Array", () => {
    const errors = validateCharacter(fighter({ baseScores: { str: 15, dex: 15, con: 14, int: 8, wis: 12, cha: 10 } }));
    expect(errors.map((e) => e.step)).toContain("abilities");
  });

  it("requires a lineage for Elves and a Keen Senses skill", () => {
    const errors = validateCharacter(fighter({ speciesId: "elf" }));
    expect(errors.map((e) => e.step).sort()).toEqual(["skills", "species"]);
    expect(validateCharacter(fighter({ speciesId: "elf", speciesOption: "wood-elf", speciesSkills: ["insight"] }))).toEqual([]);
  });

  it("requires Humans to pick a skill and an Origin feat, and 3 skills for Skilled", () => {
    const human = fighter({ speciesId: "human", speciesSkills: ["stealth"], bonusFeat: "skilled" });
    expect(validateCharacter(human).some((e) => e.message.includes("Skilled"))).toBe(true);
    expect(validateCharacter({ ...human, featSkills: ["arcana", "history", "insight"] })).toEqual([]);
  });

  it("caps scores at 20 after background bonuses", () => {
    const rolled = fighter({ scoreMethod: "roll", baseScores: { str: 18, dex: 13, con: 14, int: 8, wis: 12, cha: 10 }, backgroundBonus: { mode: "2-1", plus2: "str", plus1: "con" } });
    expect(finalScores(rolled).str).toBe(20);
    expect(validateCharacter(rolled)).toEqual([]);
    const tooHigh = { ...rolled, baseScores: { ...rolled.baseScores, str: 18 }, backgroundBonus: { mode: "1-1-1" as const } };
    expect(validateCharacter(tooHigh)).toEqual([]);
    expect(validateCharacter({ ...rolled, baseScores: { ...rolled.baseScores, str: 19 } }).length).toBeGreaterThan(0);
  });
});

describe("deriveStats", () => {
  it("computes a Dwarf Fighter's sheet", () => {
    const s = deriveStats(fighter());
    expect(s.scores.str).toBe(17);
    expect(s.scores.con).toBe(15);
    expect(s.proficiencyBonus).toBe(2);
    expect(s.maxHp).toBe(10 + 2 + 1); // d10 + Con + Dwarven Toughness
    expect(s.armorClass).toBe(11); // 10 + Dex 1
    expect(s.savingThrows.str).toEqual({ mod: 5, proficient: true });
    expect(s.skills.athletics).toEqual({ mod: 5, proficient: true });
    expect(s.passivePerception).toBe(10 + 1 + 2);
    expect(s.darkvision).toBe(120);
    expect(s.feats).toEqual(["savage-attacker"]);
  });

  it("uses Unarmored Defense, lineage speed, Alert and spellcasting", () => {
    const monk = deriveStats(
      fighter({
        classId: "monk",
        backgroundId: "criminal",
        speciesId: "elf",
        speciesOption: "wood-elf",
        speciesSkills: ["perception"],
        classSkills: ["acrobatics", "insight"],
        baseScores: { str: 10, dex: 15, con: 13, int: 8, wis: 14, cha: 12 },
        backgroundBonus: { mode: "2-1", plus2: "dex", plus1: "con" },
      }),
    );
    expect(monk.armorClass).toBe(10 + 3 + 2);
    expect(monk.speed).toBe(35);
    expect(monk.initiative).toBe(3 + 2); // Alert adds proficiency bonus
    expect(monk.spell).toBeUndefined();

    const wizard = deriveStats(fighter({ classId: "wizard", baseScores: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 } }));
    expect(wizard.spell).toEqual({ ability: "int", saveDc: 8 + 2 + 2, attack: 4 });
  });
});

describe("ability score methods", () => {
  it("prices point buy correctly", () => {
    const scores = { str: 15, dex: 15, con: 15, int: 8, wis: 8, cha: 8 };
    expect(pointBuySpent(scores)).toBe(27);
    expect(isValidPointBuy(scores)).toBe(true);
    expect(isValidPointBuy({ ...scores, wis: 9 })).toBe(false);
  });

  it("drops the lowest of 4d6", () => {
    const seq = [0, 0.99, 0.5, 0.2]; // dice 1, 6, 4, 2
    let i = 0;
    expect(roll4d6DropLowest(() => seq[i++]).total).toBe(12);
  });
});
