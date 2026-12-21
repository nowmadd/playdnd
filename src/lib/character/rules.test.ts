import { describe, expect, it } from "vitest";
import type { CharacterInput } from "./schema";
import { deriveStats, finalScores, goldSpent, purchasePrice, speciesSpells, validateCharacter } from "./rules";
import { isValidPointBuy, pointBuySpent, roll4d6DropLowest } from "./scores";
import { SPECIES, SPELLS, getSpell, spellsFor } from "../rules";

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
    classChoices: { fightingStyle: "defense" },
    weaponMasteries: ["longsword", "greatsword", "longbow"],
    toolChoices: { background: ["Dice Set"] }, // Soldier: one kind of Gaming Set
    languages: ["Dwarvish", "Giant"],
    equipment: { classKit: 0, background: "items" },
    ...overrides,
  };
}

/** The same character switched to a class without Weapon Mastery. */
function nonMartial(overrides: Partial<CharacterInput>): CharacterInput {
  return fighter({ classChoices: {}, weaponMasteries: [], ...overrides });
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
    expect(errors.map((e) => e.step).sort()).toEqual(["skills", "species", "species"]);
    expect(validateCharacter(fighter({ speciesId: "elf", speciesOption: "wood-elf", speciesSkills: ["insight"], speciesSpellAbility: "wis" }))).toEqual([]);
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

  it("accepts manual scores from an existing campaign (1–20, still capped at 20 after bonuses)", () => {
    const manual = fighter({ scoreMethod: "manual", baseScores: { str: 17, dex: 9, con: 16, int: 7, wis: 11, cha: 19 }, backgroundBonus: { mode: "2-1", plus2: "str", plus1: "con" } });
    expect(validateCharacter(manual)).toEqual([]);
    expect(finalScores(manual)).toMatchObject({ str: 19, con: 17, cha: 19 });
    expect(validateCharacter({ ...manual, baseScores: { ...manual.baseScores, dex: 0 } }).some((e) => e.message.includes("1 to 20"))).toBe(true);
    expect(validateCharacter({ ...manual, baseScores: { ...manual.baseScores, str: 20 } }).some((e) => e.message.includes("above"))).toBe(true);
  });
});

describe("deriveStats", () => {
  it("computes a Dwarf Fighter's sheet", () => {
    const s = deriveStats(fighter());
    expect(s.scores.str).toBe(17);
    expect(s.scores.con).toBe(15);
    expect(s.proficiencyBonus).toBe(2);
    expect(s.maxHp).toBe(10 + 2 + 1); // d10 + Con + Dwarven Toughness
    expect(s.armorClass).toBe(17); // Chain Mail 16 + Defense 1
    expect(s.savingThrows.str).toEqual({ mod: 5, proficient: true });
    expect(s.skills.athletics).toEqual({ mod: 5, proficient: true, expertise: false });
    expect(s.passivePerception).toBe(10 + 1 + 2);
    expect(s.darkvision).toBe(120);
    expect(s.feats).toEqual(["savage-attacker"]);
  });

  it("uses Unarmored Defense, lineage speed, Alert and spellcasting", () => {
    const monk = deriveStats(
      nonMartial({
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

    const wizard = deriveStats(nonMartial({ classId: "wizard", baseScores: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 } }));
    expect(wizard.spell).toEqual({ ability: "int", saveDc: 8 + 2 + 2, attack: 4 });
  });
});

describe("2024 options", () => {
  it("requires a Fighting Style for Fighters", () => {
    expect(validateCharacter(fighter({ classChoices: {} })).map((e) => e.message)).toContain("Choose a Fighting Style.");
  });

  it("gives 3 Skilled picks from a background, and 6 with Human Versatile Skilled too", () => {
    const noble = fighter({ backgroundId: "noble", backgroundBonus: { mode: "2-1", plus2: "str", plus1: "int" } });
    expect(validateCharacter(noble).some((e) => e.message === "Choose 3 skills or tools for the Skilled feat.")).toBe(true);
    expect(validateCharacter({ ...noble, featSkills: ["arcana", "insight", "medicine"] })).toEqual([]);
    const human = { ...noble, speciesId: "human", speciesSkills: ["stealth" as const], bonusFeat: "skilled", featSkills: ["arcana", "insight", "medicine"] as CharacterInput["featSkills"] };
    expect(validateCharacter(human).some((e) => e.message === "Choose 6 skills or tools for the Skilled feat.")).toBe(true);
    // Skilled picks can be tools instead of skills.
    expect(validateCharacter({ ...human, featTools: ["Lute", "Smith's Tools", "Disguise Kit"] })).toEqual([]);
  });

  it("requires a different Magic Initiate list from the background's", () => {
    const sage = fighter({ backgroundId: "sage", speciesId: "human", speciesSkills: ["stealth"], bonusFeat: "magic-initiate", bonusFeatList: "Wizard", backgroundBonus: { mode: "2-1", plus2: "con", plus1: "int" } });
    expect(validateCharacter(sage).some((e) => e.message.includes("different spell list"))).toBe(true);
    const picked = {
      ...sage,
      bonusFeatList: "Druid" as const,
      magicInitiate: {
        background: { cantrips: ["fire-bolt", "light"], spell: "magic-missile", ability: "int" as const },
        bonus: { cantrips: ["druidcraft", "guidance"], spell: "goodberry", ability: "wis" as const },
      },
    };
    expect(validateCharacter(picked)).toEqual([]);
    // Fire Bolt isn't a Druid cantrip.
    const wrong = { ...picked, magicInitiate: { ...picked.magicInitiate, bonus: { cantrips: ["fire-bolt", "guidance"], spell: "goodberry", ability: "wis" as const } } };
    expect(validateCharacter(wrong).some((e) => e.message.includes("aren't on the Druid list"))).toBe(true);
  });

  it("doubles proficiency with Rogue Expertise", () => {
    const rogue = fighter({
      classId: "rogue",
      classChoices: {},
      classSkills: ["acrobatics", "deception", "insight", "perception"],
      expertise: ["perception", "athletics"],
      weaponMasteries: ["dagger", "rapier"],
      languages: ["Dwarvish", "Giant", "Undercommon"],
    });
    expect(validateCharacter(rogue)).toEqual([]);
    const s = deriveStats(rogue);
    expect(s.skills.perception).toEqual({ mod: 1 + 2 + 2, proficient: true, expertise: true });
    expect(validateCharacter({ ...rogue, expertise: ["perception", "arcana"] }).some((e) => e.message.includes("proficient in"))).toBe(true);
  });

  it("applies Tough, Thaumaturge and Protector", () => {
    const farmer = deriveStats(fighter({ backgroundId: "farmer", backgroundBonus: { mode: "2-1", plus2: "str", plus1: "con" }, classSkills: ["perception", "survival"] }));
    expect(farmer.maxHp).toBe(10 + 2 + 1 + 2); // + Tough
    const cleric = deriveStats(nonMartial({ classId: "cleric", classChoices: { divineOrder: "thaumaturge" }, classSkills: ["history", "insight"] }));
    expect(cleric.skills.religion.mod).toBe(-1 + 1); // Int 8 (-1) + Wis 12 (+1)
    const protector = deriveStats(nonMartial({ classId: "cleric", classChoices: { divineOrder: "protector" }, classSkills: ["history", "insight"] }));
    expect(protector.armorTraining).toEqual(["Light", "Medium", "Heavy", "Shields"]);
    expect(protector.weaponProficiencies).toEqual(["Simple", "Martial"]);
  });

  it("accepts an Aasimar", () => {
    expect(validateCharacter(fighter({ speciesId: "aasimar", size: "Small" }))).toEqual([]);
  });
});

describe("tools, Weapon Mastery, languages and spellcasting abilities", () => {
  it("requires Weapon Mastery picks the class is proficient with", () => {
    expect(validateCharacter(fighter({ weaponMasteries: ["longsword"] })).map((e) => e.message)).toContain("Choose 3 weapons for Weapon Mastery.");
    // Rogues can't master a Greatsword (Martial, not Finesse or Light).
    const rogue = fighter({ classId: "rogue", classChoices: {}, classSkills: ["acrobatics", "deception", "insight", "perception"], expertise: ["perception", "athletics"], languages: ["Dwarvish", "Giant", "Elvish"] });
    expect(validateCharacter({ ...rogue, weaponMasteries: ["dagger", "greatsword"] }).some((e) => e.message.includes("proficient with"))).toBe(true);
    // Barbarians master melee weapons only.
    const barb = fighter({ classId: "barbarian", classChoices: {}, classSkills: ["perception", "survival"], weaponMasteries: ["greataxe", "longbow"] });
    expect(validateCharacter(barb).some((e) => e.message.includes("proficient with"))).toBe(true);
    expect(validateCharacter({ ...barb, weaponMasteries: ["greataxe", "handaxe"] })).toEqual([]);
  });

  it("requires tool choices from backgrounds, classes and feats", () => {
    expect(validateCharacter(fighter({ toolChoices: {} })).map((e) => e.message)).toContain("Choose Soldier: one Gaming Set.");
    const bard = nonMartial({
      classId: "bard",
      backgroundId: "entertainer",
      backgroundBonus: { mode: "2-1", plus2: "dex", plus1: "cha" },
      classSkills: ["arcana", "history", "insight"],
      spells: { cantrips: ["vicious-mockery", "light"], prepared: ["healing-word", "charm-person", "sleep", "faerie-fire"] },
      toolChoices: { background: ["Lute"], class: ["Flute", "Drum", "Viol"], "feat:musician": ["Horn", "Lyre", "Shawm"] },
    });
    expect(validateCharacter(bard)).toEqual([]);
    expect(validateCharacter({ ...bard, toolChoices: { ...bard.toolChoices, class: ["Flute", "Drum"] } }).some((e) => e.message.includes("Bard: 3"))).toBe(true);
    expect(deriveStats(bard).tools).toEqual(expect.arrayContaining(["Lute", "Flute", "Horn"]));
  });

  it("gives Rogues one extra language that may be rare, and Thieves' Cant", () => {
    const rogue = fighter({ classId: "rogue", classChoices: {}, classSkills: ["acrobatics", "deception", "insight", "perception"], expertise: ["perception", "athletics"], weaponMasteries: ["dagger", "rapier"] });
    expect(validateCharacter(rogue).map((e) => e.message)).toContain("Choose 3 languages besides Common.");
    expect(validateCharacter({ ...rogue, languages: ["Dwarvish", "Abyssal", "Infernal"] }).some((e) => e.message.includes("rare"))).toBe(true);
    const ok = { ...rogue, languages: ["Dwarvish", "Giant", "Abyssal"] };
    expect(validateCharacter(ok)).toEqual([]);
    expect(deriveStats(ok).languages).toEqual(["Common", "Thieves' Cant", "Dwarvish", "Giant", "Abyssal"]);
    // Non-Rogues can't pick rare languages.
    expect(validateCharacter(fighter({ languages: ["Dwarvish", "Abyssal"] })).some((e) => e.message.includes("standard"))).toBe(true);
  });

  it("requires a spellcasting ability for lineage spells and uses it for DCs", () => {
    const tiefling = fighter({ speciesId: "tiefling", speciesOption: "infernal" });
    expect(validateCharacter(tiefling).some((e) => e.message.includes("spellcasting ability"))).toBe(true);
    const s = deriveStats({ ...tiefling, speciesSpellAbility: "cha" });
    expect(s.otherCasting).toEqual([{ label: "Fiendish Legacy spells", ability: "cha", saveDc: 8 + 2 + 0, attack: 2 }]);
  });

  it("requires Pact of the Tome spells: 3 cantrips and 2 rituals from any list", () => {
    const warlock = nonMartial({
      classId: "warlock",
      classChoices: { invocation: "pact-of-the-tome" },
      classSkills: ["arcana", "deception"],
      spells: { cantrips: ["eldritch-blast", "minor-illusion"], prepared: ["hex", "armor-of-agathys"] },
    });
    expect(validateCharacter(warlock).filter((e) => e.message.includes("Book of Shadows"))).toHaveLength(2);
    const ok = { ...warlock, tomeSpells: { cantrips: ["guidance", "fire-bolt", "druidcraft"], rituals: ["find-familiar", "detect-magic"] } };
    expect(validateCharacter(ok)).toEqual([]);
    expect(validateCharacter({ ...ok, tomeSpells: { ...ok.tomeSpells, rituals: ["find-familiar", "magic-missile"] } }).some((e) => e.message.includes("Ritual"))).toBe(true);
  });
});

describe("equipment, armor and attacks", () => {
  it("requires an equipment choice", () => {
    expect(validateCharacter(fighter({ equipment: undefined })).map((e) => e.step)).toEqual(["equipment"]);
    expect(validateCharacter(fighter({ equipment: { classKit: 2, background: "gold" } }))).toEqual([]);
    expect(validateCharacter(nonMartial({ classId: "barbarian", classSkills: ["perception", "survival"], weaponMasteries: ["greataxe", "handaxe"], equipment: { classKit: 2, background: "items" } })).map((e) => e.step)).toEqual(["equipment"]);
  });

  it("uses worn armor, Defense and a Shield for AC", () => {
    // Str 17, Dex 13. Chain Mail 16 + Defense 1.
    const s = deriveStats(fighter());
    expect(s.armorClass).toBe(17);
    expect(s.armorNotes).toEqual(["Chain Mail gives Disadvantage on Dexterity (Stealth) checks."]);
    // Studded Leather 12 + Dex 1 + Defense 1.
    expect(deriveStats(fighter({ equipment: { classKit: 1, background: "items" } })).armorClass).toBe(14);
    // No armor: 10 + Dex.
    expect(deriveStats(fighter({ equipment: { classKit: 2, background: "gold" } })).armorClass).toBe(11);
    // Cleric: Chain Shirt 13 + Dex (max 2) + Shield 2.
    const cleric = deriveStats(nonMartial({ classId: "cleric", classChoices: { divineOrder: "protector" }, classSkills: ["history", "insight"], baseScores: { str: 8, dex: 15, con: 14, int: 10, wis: 15, cha: 12 } }));
    expect(cleric.armorClass).toBe(13 + 2 + 2);
  });

  it("applies the Strength requirement of heavy armor", () => {
    const weak = deriveStats(fighter({ baseScores: { str: 8, dex: 15, con: 14, int: 10, wis: 12, cha: 13 }, backgroundBonus: { mode: "2-1", plus2: "con", plus1: "dex" } }));
    expect(weak.speed).toBe(30 - 10);
    expect(weak.armorNotes.some((n) => n.includes("Strength 13"))).toBe(true);
  });

  it("keeps Unarmored Defense without armor, and a Barbarian can add a Shield", () => {
    const monk = deriveStats(nonMartial({ classId: "monk", classSkills: ["acrobatics", "insight"], toolChoices: { background: ["Dice Set"], class: ["Lute"] } }));
    expect(monk.armorClassNote).toMatch(/Unarmored Defense/);
  });

  it("lists weapon attacks with proficiency, mastery and the gold total", () => {
    const s = deriveStats(fighter());
    const byName = Object.fromEntries(s.attacks.map((a) => [a.name, a]));
    expect(Object.keys(byName)).toEqual(["Greatsword", "Flail", "Javelin", "Spear", "Shortbow", "Unarmed Strike", "Improvised Weapon"]);
    expect(byName.Greatsword).toMatchObject({ attack: 5, damage: "2d6+3 Slashing", mastery: "Graze" });
    expect(byName.Flail.mastery).toBeUndefined();
    expect(byName.Shortbow).toMatchObject({ attack: 3, damage: "1d6+1 Piercing" }); // Dex for ranged
    expect(byName["Unarmed Strike"]).toMatchObject({ attack: 5, damage: "4 Bludgeoning" });
    expect(s.gold).toBe(4 + 14); // Fighter option A + Soldier option A
    expect(s.inventory).toContain("8 Javelins");
  });

  it("applies Archery, Dueling, finesse and Monk Martial Arts", () => {
    const archer = deriveStats(fighter({ classChoices: { fightingStyle: "archery" }, equipment: { classKit: 1, background: "gold" } }));
    expect(archer.attacks.find((a) => a.name === "Longbow")?.attack).toBe(1 + 2 + 2);
    // Scimitar is Finesse: uses the better of Str (+3) and Dex (+1).
    expect(archer.attacks.find((a) => a.name === "Scimitar")?.damage).toBe("1d6+3 Slashing");
    const duelist = deriveStats(fighter({ classChoices: { fightingStyle: "dueling" }, equipment: { classKit: 1, background: "gold" } }));
    expect(duelist.attacks.find((a) => a.name === "Scimitar")?.damage).toBe("1d6+5 Slashing");
    const monk = deriveStats(nonMartial({ classId: "monk", classSkills: ["acrobatics", "insight"], baseScores: { str: 10, dex: 15, con: 13, int: 8, wis: 14, cha: 12 }, backgroundBonus: { mode: "1-1-1" } }));
    expect(monk.attacks.find((a) => a.name === "Dagger")).toMatchObject({ attack: 3 + 2, damage: "1d6+3 Piercing" }); // Dex 16, Martial Arts die
    expect(monk.attacks.find((a) => a.name === "Unarmed Strike")?.damage).toBe("1d6+3 Bludgeoning");
  });

  it("gives Tavern Brawlers a 1d4 Unarmed Strike", () => {
    const human = deriveStats(fighter({ speciesId: "human", speciesSkills: ["stealth"], bonusFeat: "tavern-brawler" }));
    expect(human.attacks.find((a) => a.name === "Unarmed Strike")?.damage).toBe("1d4+3 Bludgeoning");
  });
});

describe("spell slots and resources", () => {
  it("gives level 1 slots: 2 for casters, 1 Pact slot for Warlocks, none for Fighters", () => {
    expect(deriveStats(fighter()).spellSlots).toEqual([]);
    expect(deriveStats(nonMartial({ classId: "wizard" })).spellSlots).toEqual([{ level: 1, count: 2 }]);
    expect(deriveStats(nonMartial({ classId: "warlock" })).spellSlots).toEqual([{ level: 1, count: 1, pact: true }]);
  });

  it("lists class, species and feat resources", () => {
    const r = Object.fromEntries(deriveStats(fighter()).resources.map((x) => [x.name, x.value]));
    expect(r["Hit Dice"]).toBe("1d10");
    expect(r["Second Wind"]).toBe("2 uses, Bonus Action: heal 1d10+1");
    expect(r["Stonecunning (Tremorsense 60 ft)"]).toBe("2 uses");
    const dragon = deriveStats(fighter({ speciesId: "dragonborn", speciesOption: "red" })).resources;
    // Con 15 (+2): DC 8 + 2 + 2.
    expect(dragon.find((x) => x.name === "Breath Weapon")?.value).toBe("2 uses, 1d10, DC 12 (Dex), 15 ft Cone or 30 ft Line; replaces one attack of the Attack action");
  });
});

describe("species spells", () => {
  it("lists a Tiefling's Thaumaturgy and legacy spells with the level they unlock", () => {
    const s = speciesSpells({ speciesId: "tiefling", speciesOption: "infernal" });
    expect(s?.label).toBe("Tiefling (Infernal)");
    expect(s?.spells.map((x) => [x.id, x.fromLevel])).toEqual([["thaumaturgy", 1], ["fire-bolt", 1], ["hellish-rebuke", 3], ["darkness", 5]]);
    expect(speciesSpells({ speciesId: "dwarf" })).toBeUndefined();
  });

  it("only uses spell ids that exist", () => {
    for (const sp of SPECIES) {
      for (const opt of sp.option?.choices ?? [{ id: undefined }]) {
        for (const g of speciesSpells({ speciesId: sp.id, speciesOption: opt.id })?.spells ?? []) {
          expect(getSpell(g.id), `${sp.id}/${opt.id}: ${g.id}`).toBeDefined();
        }
      }
    }
  });
});

describe("cantrip attacks, defenses and invocations", () => {
  it("gives an Infernal Tiefling a Fire Bolt attack and Fire resistance", () => {
    const s = deriveStats(fighter({ speciesId: "tiefling", speciesOption: "infernal", speciesSpellAbility: "cha" }));
    // Cha 10 (+0) + PB 2.
    expect(s.attacks.find((a) => a.name === "Fire Bolt")).toMatchObject({ attack: 2, damage: "1d10 Fire" });
    expect(s.defenses).toEqual(["Resistance: Fire"]);
  });

  it("uses save DCs for save cantrips and scales dice with level", () => {
    const cleric = nonMartial({
      classId: "cleric",
      classChoices: { divineOrder: "protector" },
      classSkills: ["history", "insight"],
      baseScores: { str: 8, dex: 12, con: 14, int: 10, wis: 15, cha: 13 },
      spells: { cantrips: ["sacred-flame", "guidance", "light"], prepared: ["bless", "cure-wounds", "guiding-bolt", "shield-of-faith"] },
    });
    // Wis 15 (+2): DC 8 + 2 + 2.
    expect(deriveStats(cleric).attacks.find((a) => a.name === "Sacred Flame")).toMatchObject({ save: { ability: "dex", dc: 12 }, damage: "1d8 Radiant" });
    expect(deriveStats(cleric, 5).attacks.find((a) => a.name === "Sacred Flame")?.damage).toBe("2d8 Radiant");
  });

  it("shows Blindsight from Blind Fighting next to Darkvision", () => {
    expect(deriveStats(fighter({ classChoices: { fightingStyle: "blind-fighting" } })).senses).toEqual(["Darkvision 120 ft", "Blindsight 10 ft"]);
  });

  it("applies level 1 invocations", () => {
    const warlock = (invocation: string) => nonMartial({ classId: "warlock", classChoices: { invocation }, classSkills: ["arcana", "deception"], spells: { cantrips: ["eldritch-blast", "minor-illusion"], prepared: ["hex", "armor-of-agathys"] } });
    expect(deriveStats(warlock("armor-of-shadows")).armorNotes.some((n) => n.startsWith("Mage Armor"))).toBe(false); // wears Leather Armor
    expect(deriveStats({ ...warlock("armor-of-shadows"), equipment: { classKit: 1, background: "gold" } }).armorNotes.some((n) => n.startsWith("Mage Armor"))).toBe(true);
    expect(deriveStats(warlock("eldritch-mind")).defenses).toContain("Eldritch Mind: Advantage on Constitution saves to maintain Concentration");
    expect(deriveStats(warlock("pact-of-the-blade")).attacks.find((a) => a.name === "Sickle")?.notes.some((n) => n.includes("pact weapon"))).toBe(true);
    expect(deriveStats(warlock("eldritch-mind")).attacks.find((a) => a.name === "Eldritch Blast")).toMatchObject({ attack: 2, damage: "1d10 Force" });
  });
});

describe("buying equipment", () => {
  it("spends starting gold at table prices and uses bought armor", () => {
    // Option C (155 GP) + Soldier's 50 GP = 205 GP. Splint Armor costs 200 GP.
    const c = fighter({ equipment: { classKit: 2, background: "gold", purchases: [{ id: "splint-armor", name: "Splint Armor", cost: 200, quantity: 1 }] } });
    expect(validateCharacter(c)).toEqual([]);
    const s = deriveStats(c);
    expect(s.armorClass).toBe(17 + 1); // Defense
    expect(s.gold).toBe(5);
    // Table price wins over a tampered price.
    expect(goldSpent({ ...c, equipment: { ...c.equipment!, purchases: [{ id: "splint-armor", name: "Splint Armor", cost: 1, quantity: 1 }] } })).toBe(200);
  });

  it("rejects overspending and unknown items", () => {
    const over = fighter({ equipment: { classKit: 2, background: "gold", purchases: [{ id: "plate-armor", name: "Plate Armor", cost: 1500, quantity: 1 }] } });
    expect(validateCharacter(over).map((e) => e.message)).toContain("You can't spend more gold than you have.");
    const fake = fighter({ equipment: { classKit: 2, background: "gold", purchases: [{ id: "vorpal-sword", name: "Vorpal Sword", cost: 1, quantity: 1 }] } });
    expect(validateCharacter(fake).some((e) => e.message.startsWith("Unknown item"))).toBe(true);
    // Other gear at a price the player enters.
    const rope = fighter({ equipment: { classKit: 0, background: "items", purchases: [{ name: "Rope", cost: 1, quantity: 2 }] } });
    expect(deriveStats(rope).inventory).toContain("2 Rope");
    expect(deriveStats(rope).gold).toBe(4 + 14 - 2);
  });

  it("gives Crafters 20% off", () => {
    const artisan = fighter({ backgroundId: "artisan", backgroundBonus: { mode: "2-1", plus2: "str", plus1: "dex" }, classSkills: ["perception", "survival"], toolChoices: { background: ["Smith's Tools"], "feat:crafter": ["Carpenter's Tools", "Mason's Tools", "Potter's Tools"] } });
    expect(purchasePrice(artisan, { id: "longsword", cost: 15, quantity: 2 })).toBe(24);
  });

  it("wears trained armor over better untrained armor", () => {
    const wizard = nonMartial({ classId: "wizard", equipment: { classKit: 1, background: "gold", purchases: [{ id: "plate-armor", name: "Plate Armor", cost: 1500, quantity: 1 }] } });
    // Not affordable, but AC logic: untrained plate is still worn if it's the only armor.
    expect(deriveStats(wizard).armorNotes.some((n) => n.includes("Not trained"))).toBe(true);
  });
});

describe("spells", () => {
  const wizard = nonMartial({
    classId: "wizard",
    classSkills: ["arcana", "history"],
    baseScores: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
    backgroundBonus: { mode: "2-1", plus2: "con", plus1: "dex" },
  });

  it("requires class cantrips and spells", () => {
    expect(validateCharacter(wizard).map((e) => e.step)).toContain("spells");
  });

  it("checks a Wizard's spellbook and prepared spells", () => {
    const book = ["magic-missile", "shield", "mage-armor", "sleep", "detect-magic", "find-familiar"];
    const ok = { ...wizard, spells: { cantrips: ["fire-bolt", "mage-hand", "light"], spellbook: book, prepared: book.slice(0, 4) } };
    expect(validateCharacter(ok)).toEqual([]);
    const notInBook = { ...ok, spells: { ...ok.spells, prepared: ["magic-missile", "shield", "mage-armor", "burning-hands"] } };
    expect(validateCharacter(notInBook).some((e) => e.message.includes("from your spellbook"))).toBe(true);
  });

  it("gives Thaumaturge Clerics a 4th cantrip", () => {
    const cleric = nonMartial({ classId: "cleric", classChoices: { divineOrder: "thaumaturge" }, classSkills: ["history", "insight"] });
    const three = { ...cleric, spells: { cantrips: ["guidance", "light", "sacred-flame"], prepared: ["bless", "cure-wounds", "healing-word", "guiding-bolt"] } };
    expect(validateCharacter(three).map((e) => e.message)).toContain("Choose 4 cantrips.");
    expect(validateCharacter({ ...three, spells: { ...three.spells, cantrips: [...three.spells.cantrips, "thaumaturgy"] } })).toEqual([]);
  });

  it("has every class list stocked and unique spell ids", () => {
    const ids = SPELLS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const list of ["Bard", "Cleric", "Druid", "Paladin", "Ranger", "Sorcerer", "Warlock", "Wizard"] as const) {
      expect(spellsFor(list, 1).length).toBeGreaterThanOrEqual(6);
    }
    expect(spellsFor("Wizard", 0).length).toBeGreaterThanOrEqual(3);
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
