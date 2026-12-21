import { afterAll, describe, expect, it } from "vitest";
import { getSpell, multiclassSlots } from "../rules";
import { classView, effectiveInput, picksOf, type LevelUp } from "./advancement";
import { autoChoice, hero } from "./testing";
import { checkLevelUp, classOptions, levelUpPlan, lessonBlocked, setMulticlass } from "./levelUp";
import { checkPreparedChange, prepareOptions } from "./prepare";
import { checkRestChange, restOptions } from "./restChoices";
import { deriveStats, proficientSkills, speciesSpells, allTools, knownLanguages } from "./rules";
import { backupNeeded, checkCopy, copyCost, copyOptions, xpProgress } from "./spellbook";
import type { CharacterInput } from "./schema";

// Multiclassing is switched off in the app for now; these tests switch it on (before any build below).
setMulticlass(true);
afterAll(() => setMulticlass(false));

/** A Fighter with Int 13 (so it can multiclass into Wizard), Str 17, Con 15. */
const fighter = hero("fighter", {
  baseScores: { str: 15, dex: 10, con: 14, int: 13, wis: 12, cha: 8 },
  classSkills: ["athletics", "perception"],
  classChoices: { fightingStyle: "defense" },
  weaponMasteries: ["longsword", "greatsword", "handaxe"],
});

/** Add levels in the given classes, checking each the way the server does. */
function build(base: CharacterInput, steps: { classId: string; subclass?: string; newClass?: LevelUp["newClass"] }[]): LevelUp[] {
  const levels: LevelUp[] = [];
  for (const step of steps) {
    const choice = autoChoice(base, levels, step.subclass ?? "", step.classId, step.newClass);
    expect(checkLevelUp(effectiveInput(base, levels), choice), `${step.classId} at character level ${levels.length + 2}`).toEqual([]);
    levels.push(choice);
  }
  return levels;
}

describe("multiclassing prerequisites", () => {
  it("opens a new class only with 13 in its primary ability and the current class's", () => {
    const opts = classOptions(effectiveInput(fighter, []));
    expect(opts.find((o) => o.classId === "fighter")).toMatchObject({ level: 1, open: true });
    expect(opts.find((o) => o.classId === "wizard")).toMatchObject({ level: 0, open: true });
    expect(opts.find((o) => o.classId === "cleric")).toMatchObject({ open: false, reason: "Needs WIS 13" });
    expect(opts.find((o) => o.classId === "paladin")?.open).toBe(false);
    expect(checkLevelUp(effectiveInput(fighter, []), { classId: "cleric" }).join(" ")).toMatch(/can't take a level in Cleric yet: Needs WIS 13/);
  });

  it("needs the current class's ability too", () => {
    const weakFighter = { ...fighter, baseScores: { str: 8, dex: 12, con: 14, int: 15, wis: 13, cha: 10 }, backgroundBonus: { mode: "2-1" as const, plus2: "con" as const, plus1: "wis" as const } };
    const wizard = classOptions(effectiveInput(weakFighter, [])).find((o) => o.classId === "wizard");
    expect(wizard).toMatchObject({ open: false });
    expect(wizard?.reason).toMatch(/Fighter needs STR or DEX 13/);
  });
});

describe("Fighter 1 / Wizard 1", () => {
  const levels = build(fighter, [{ classId: "wizard" }]);
  const eff = effectiveInput(fighter, levels);
  const s = deriveStats(eff, 2);

  it("plans a first Wizard level: level 1 features and spells", () => {
    const plan = levelUpPlan(effectiveInput(fighter, []), undefined, "wizard")!;
    expect(plan).toMatchObject({ level: 1, characterLevel: 2, newClass: true, hitDie: 6, cantrips: 3, spellbook: 6, prepared: 4, maxSpellLevel: 1, feat: null });
    expect(plan.features.map((f) => f.name)).toContain("Spellcasting");
  });

  it("adds the Wizard's Hit Die and keeps the Fighter's saves and training", () => {
    // Fighter d10 + Con 2 at level 1, then Wizard fixed 4 + 2; Dwarven Toughness +1 per level.
    expect(s.maxHp).toBe(10 + 2 + 1 + (4 + 2 + 1));
    expect(s.classes.map((c) => `${c.name} ${c.level}`)).toEqual(["Fighter 1", "Wizard 1"]);
    expect(s.savingThrows.str.proficient && s.savingThrows.con.proficient).toBe(true);
    expect(s.savingThrows.int.proficient).toBe(false);
    expect(s.armorTraining).toEqual(["Light", "Medium", "Heavy", "Shields"]);
    expect(s.hitDice).toEqual([{ name: "Hit Dice (d10)", die: 10, count: 1 }, { name: "Hit Dice (d6)", die: 6, count: 1 }]);
    expect(s.proficiencyBonus).toBe(2);
  });

  it("casts Wizard spells with Intelligence and keeps the Wizard's own slots", () => {
    expect(s.spellcasting).toEqual([{ classId: "wizard", name: "Wizard", ability: "int", saveDc: 8 + 2 + 1, attack: 2 + 1 }]);
    expect(s.spellSlots).toEqual([{ level: 1, count: 2 }]);
    const wizard = classView(eff, "wizard");
    expect(wizard.spells?.spellbook).toHaveLength(6);
    expect(wizard.spells?.prepared).toHaveLength(4);
    expect(s.attacks.some((a) => a.kind === "cantrip" && a.source === "Wizard · Intelligence")).toBe(true);
  });

  it("prepares Wizard spells through the Wizard class, at its own level", () => {
    const wizard = classView(eff, "wizard");
    expect(prepareOptions(wizard, 1).every((sp) => sp.level === 1)).toBe(true);
    const next = [...(wizard.spells?.prepared ?? [])].reverse();
    expect(checkPreparedChange(wizard, 1, next, "longRest")).toBeNull();
    expect(checkPreparedChange(eff, 2, [], "longRest")).toMatch(/doesn't prepare/);
  });

  it("levels the Fighter again from there", () => {
    const more = build(fighter, [{ classId: "wizard" }, { classId: "fighter" }]);
    const st = deriveStats(effectiveInput(fighter, more), 3);
    expect(st.classes.map((c) => c.level)).toEqual([2, 1]);
    expect(st.resources.some((r) => r.name === "Action Surge")).toBe(true);
    expect(levelUpPlan(effectiveInput(fighter, more), undefined, "fighter")).toMatchObject({ level: 3, characterLevel: 4, subclass: true });
  });
});

describe("multiclass spellcasting", () => {
  const paladin = hero("paladin", {
    baseScores: { str: 15, dex: 10, con: 13, int: 8, wis: 12, cha: 14 },
    backgroundBonus: { mode: "2-1", plus2: "str", plus1: "con" },
    classSkills: ["athletics", "insight"],
    weaponMasteries: ["longsword", "javelin"],
    spells: { cantrips: [], prepared: ["bless", "cure-wounds"] },
  });

  it("adds half the Paladin levels (rounded up) to the Sorcerer's for slots", () => {
    const levels = build(paladin, [{ classId: "paladin" }, { classId: "sorcerer" }, { classId: "sorcerer" }, { classId: "sorcerer", subclass: "draconic" }]);
    const s = deriveStats(effectiveInput(paladin, levels), 5);
    // Caster level 1 (Paladin 2) + 3 (Sorcerer 3) = 4.
    expect(s.spellSlots).toEqual(multiclassSlots(4));
    expect(s.spellSlots.map((x) => x.count)).toEqual([4, 3]);
    expect(s.spellcasting.map((c) => c.ability)).toEqual(["cha", "cha"]);
    // Each class prepares as if single-classed: the Sorcerer up to level 2 spells, the Paladin level 1.
    const sorcerer = classView(effectiveInput(paladin, levels), "sorcerer");
    expect(sorcerer.spells?.cantrips).toHaveLength(4);
    expect(Math.max(...(sorcerer.spells?.prepared ?? []).map((id) => getSpell(id)!.level))).toBe(2);
  });

  it("keeps Pact Magic apart from the Spellcasting slots", () => {
    const levels = build(paladin, [{ classId: "warlock", newClass: { classChoices: { invocation: "armor-of-shadows" } } }]);
    const s = deriveStats(effectiveInput(paladin, levels), 2);
    // One Spellcasting class (Paladin 1) uses its own table; the Warlock's Pact Magic slot is added.
    expect(s.spellSlots).toEqual([{ level: 1, count: 2 }, { level: 1, count: 1, pact: true }]);
    expect(s.armorTraining).toEqual(["Light", "Medium", "Heavy", "Shields"]);
  });
});

describe("Extra Attack and Unarmored Defense", () => {
  it("doesn't stack Extra Attack from two classes", () => {
    const steps = [
      ...Array.from({ length: 4 }, () => ({ classId: "fighter", subclass: "champion" })),
      { classId: "barbarian", newClass: { weaponMasteries: ["greataxe", "warhammer"] } },
      ...Array.from({ length: 4 }, () => ({ classId: "barbarian", subclass: "berserker" })),
    ];
    const strong = { ...fighter, baseScores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 } };
    const levels = build(strong, steps);
    const s = deriveStats(effectiveInput(strong, levels), 10);
    expect(s.classes.map((c) => `${c.name} ${c.level}`)).toEqual(["Fighter 5", "Barbarian 5"]);
    expect(s.attacksPerAction).toBe(2);
    // Barbarian training as a later class: only Martial weapons and Shields.
    expect(s.weaponProficiencies).toContain("Martial");
  });

  it("uses the best way to work out AC when there are several", () => {
    const monk = hero("monk", {
      scoreMethod: "roll",
      baseScores: { str: 13, dex: 14, con: 16, int: 8, wis: 13, cha: 10 },
      backgroundBonus: { mode: "2-1", plus2: "con", plus1: "str" },
      classSkills: ["acrobatics", "insight"],
      toolChoices: { background: ["Dice Set"], class: ["Flute"] },
      equipment: { classKit: 1, background: "gold" },
    });
    const levels = build(monk, [{ classId: "barbarian", newClass: { weaponMasteries: ["greataxe", "warhammer"] } }]);
    const s = deriveStats(effectiveInput(monk, levels), 2);
    // Monk: 10 + Dex 2 + Wis 1 = 13; Barbarian: 10 + Dex 2 + Con 4 = 16.
    expect(s.armorClass).toBe(16);
    expect(s.armorClassNote).toMatch(/Unarmored Defense \(10 \+ Dex \+ Con\)/);
  });
});

describe("a new class's level 1 picks", () => {
  const nimble = hero("fighter", {
    baseScores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
    classSkills: ["athletics", "perception"],
    classChoices: { fightingStyle: "defense" },
    weaponMasteries: ["longsword", "greatsword", "handaxe"],
  });
  const eff = effectiveInput(nimble, []);

  it("asks a Rogue for a Rogue skill, Expertise and a language, and gives Thieves' Tools", () => {
    const errors = checkLevelUp(eff, { classId: "rogue", newClass: {} }).join(" ");
    expect(errors).toMatch(/Rogue: choose one skill from the Rogue list/);
    expect(errors).toMatch(/Expertise: choose 2/);
    expect(errors).toMatch(/Weapon Mastery: choose 2/);
    expect(errors).toMatch(/Choose 1 language/);
    const newClass = { skills: ["stealth" as const], expertise: ["stealth" as const, "athletics" as const], weaponMasteries: ["dagger", "shortbow"], languages: ["Elvish"] };
    expect(checkLevelUp(eff, { classId: "rogue", newClass })).toEqual([]);
    const after = effectiveInput(nimble, [{ classId: "rogue", newClass }]);
    expect(proficientSkills(after).has("stealth")).toBe(true);
    expect(after.expertise).toEqual(["stealth", "athletics"]);
    expect(allTools(after)).toContain("Thieves' Tools");
    expect(knownLanguages(after)).toEqual(expect.arrayContaining(["Thieves' Cant", "Elvish"]));
    const s = deriveStats(after, 2);
    expect(s.resources.some((r) => r.name === "Sneak Attack" || r.value.includes("1d6"))).toBe(true);
    expect(s.armorTraining).toContain("Heavy");
  });

  it("refuses a Rogue skill from outside the list and a Fighting Style the character has", () => {
    expect(checkLevelUp(eff, { classId: "rogue", newClass: { skills: ["medicine"] } }).join(" ")).toMatch(/from the Rogue list/);
    const strCha = { ...nimble, baseScores: { str: 15, dex: 10, con: 14, int: 8, wis: 12, cha: 13 } };
    const paladin = levelUpPlan(effectiveInput(strCha, []), undefined, "paladin");
    expect(paladin?.firstLevel?.level1Choices).toEqual([]);
    expect(paladin?.prepared).toBe(2);
  });
});

describe("Lessons of the First Ones with a feat that needs picks", () => {
  const warlock = hero("warlock", {
    baseScores: { str: 8, dex: 14, con: 13, int: 12, wis: 10, cha: 15 },
    backgroundBonus: { mode: "2-1", plus2: "cha", plus1: "con" },
    backgroundId: "charlatan",
    classSkills: ["arcana", "deception"],
    toolChoices: {},
    classChoices: { invocation: "eldritch-mind" },
    spells: { cantrips: ["eldritch-blast", "minor-illusion"], prepared: ["hex", "charm-person"] },
  });

  it("asks for Skilled's three skills, and gives them", () => {
    const base = autoChoice(warlock, [], "");
    const choice: LevelUp = { ...base, picks: { ...base.picks, invocations: ["lessons:skilled", "lessons:alert"] } };
    expect(checkLevelUp(effectiveInput(warlock, []), choice).join(" ")).toMatch(/Lessons of the First Ones \(Skilled\): make its picks/);
    const withPicks = { ...choice, lessons: [{ id: "skilled", skills: ["history" as const, "nature" as const], tools: ["Cook's Utensils"] }] };
    expect(checkLevelUp(effectiveInput(warlock, []), withPicks)).toEqual([]);
    const after = effectiveInput(warlock, [withPicks]);
    expect(proficientSkills(after).has("history")).toBe(true);
    expect(allTools(after)).toContain("Cook's Utensils");
    expect(deriveStats(after, 2).feats).toEqual(expect.arrayContaining(["skilled", "alert"]));
    // Alert can't come twice.
    expect(lessonBlocked(after, "lessons:alert")).toBe(true);
  });

  it("gives Magic Initiate spells with their own list and ability", () => {
    const base = autoChoice(warlock, [], "");
    const choice: LevelUp = {
      ...base,
      picks: { ...base.picks, invocations: ["lessons:magic-initiate", "lessons:tough"] },
      lessons: [{ id: "magic-initiate", magicInitiate: { list: "Cleric", cantrips: ["guidance", "sacred-flame"], spell: "bless", ability: "wis" } }],
    };
    expect(checkLevelUp(effectiveInput(warlock, []), choice)).toEqual([]);
    const after = effectiveInput(warlock, [choice]);
    expect(after.magicInitiate?.lessons?.cantrips).toEqual(["guidance", "sacred-flame"]);
    expect(deriveStats(after, 2).otherCasting.some((c) => c.label.includes("Magic Initiate (Cleric)") && c.ability === "wis")).toBe(true);
  });
});

describe("after a Long Rest", () => {
  it("lets a High Elf replace Prestidigitation with another Wizard cantrip, once", () => {
    const elf = { ...hero("fighter", { classSkills: ["athletics", "perception"], classChoices: { fightingStyle: "defense" }, weaponMasteries: ["longsword", "greatsword", "handaxe"] }), speciesId: "elf", speciesOption: "high-elf", speciesSpellAbility: "int" as const, speciesSkills: ["perception" as const], languages: ["Elvish", "Dwarvish"] };
    const eff = effectiveInput(elf, []);
    expect(restOptions(eff, "long").speciesCantrip?.some((s) => s.id === "fire-bolt")).toBe(true);
    expect(restOptions(eff, "short").speciesCantrip).toBeNull();
    expect(checkRestChange(eff, 1, "long", [], { speciesCantrip: "fire-bolt" })).toBeNull();
    expect(checkRestChange(eff, 1, "long", ["speciesCantrip"], { speciesCantrip: "fire-bolt" })).toMatch(/already/);
    const after = effectiveInput(elf, [], { speciesCantrip: "fire-bolt" });
    expect(speciesSpells(after)?.spells.map((g) => g.id)).toContain("fire-bolt");
    expect(deriveStats(after, 1).attacks.some((a) => a.name === "Fire Bolt")).toBe(true);
  });
});

describe("Wizard spellbook, coins and XP", () => {
  const wizard = hero("wizard", {
    baseScores: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
    backgroundBonus: { mode: "2-1", plus2: "int", plus1: "con" },
    backgroundId: "sage",
    classSkills: ["arcana", "history"].filter(() => true) as CharacterInput["classSkills"],
    toolChoices: {},
    spells: { cantrips: ["fire-bolt", "light", "mage-hand"], prepared: ["magic-missile", "shield", "sleep", "detect-magic"], spellbook: ["magic-missile", "shield", "sleep", "detect-magic", "mage-armor", "find-familiar"] },
  });

  it("copies a found spell of a level the Wizard can prepare, for 50 GP per level", () => {
    const eff = effectiveInput(wizard, []);
    expect(copyOptions(eff, 1).every((sp) => sp.level === 1)).toBe(true);
    expect(copyCost(["burning-hands"])).toEqual({ gp: 50, hours: 2 });
    expect(checkCopy(eff, 1, "burning-hands", 49)).toMatch(/costs 50 GP/);
    expect(checkCopy(eff, 1, "burning-hands", 60)).toBeNull();
    expect(checkCopy(eff, 1, "misty-step", 500)).toMatch(/level you can prepare/);
    expect(checkCopy(eff, 1, "shield", 500)).toMatch(/isn't in your book/);
    const after = effectiveInput(wizard, [], { spellbook: ["burning-hands"] });
    expect(after.spells?.spellbook).toContain("burning-hands");
  });

  it("prices a backup book at 10 GP per spell level, for spells not copied yet", () => {
    expect(backupNeeded(effectiveInput(wizard, []), 1)).toMatchObject({ gp: 60, hours: 6 });
    const some = effectiveInput(wizard, [], { backupBook: ["magic-missile", "shield"] });
    expect(backupNeeded(some, 1).ids).toHaveLength(4);
  });

  it("tells when there's enough XP for the next level", () => {
    expect(xpProgress(250, 1)).toEqual({ next: 300, ready: false });
    expect(xpProgress(900, 2)).toEqual({ next: 900, ready: true });
    expect(xpProgress(400000, 20)).toEqual({ ready: false });
  });

  it("swaps one Spell Mastery spell after a Long Rest at Wizard 18", () => {
    // Folded play-time changes win over the level 18 picks.
    const eff = effectiveInput(wizard, [], { spellMastery: ["shield", "misty-step"] });
    expect(picksOf(eff, "nothing")).toEqual([]);
    expect(eff.advanced?.spellMastery).toEqual(["shield", "misty-step"]);
  });
});
