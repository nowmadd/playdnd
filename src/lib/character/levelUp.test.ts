import { describe, expect, it } from "vitest";
import { getSpell, spellsFor } from "../rules";
import { effectiveInput, levelOf, type LevelUp } from "./advancement";
import { bonusCantripFor, checkLevelUp, choicesAt, classOptions, currentScores, featOptions, levelUpPlan, savantPicks, withDefaults } from "./levelUp";
import { alwaysPrepared, checkCantripSwap, checkPreparedChange, prepareOptions } from "./prepare";
import { deriveStats, validateCharacter } from "./rules";
import type { CharacterInput } from "./schema";

const book = ["magic-missile", "shield", "mage-armor", "sleep", "detect-magic", "find-familiar"];

/** A valid level 1 Dwarf Wizard (Soldier): Int 15, Con 15, Dex 15. */
const wizard: CharacterInput = {
  name: "Ysolde",
  classId: "wizard",
  backgroundId: "soldier",
  speciesId: "dwarf",
  size: "Medium",
  scoreMethod: "standard",
  baseScores: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
  backgroundBonus: { mode: "2-1", plus2: "con", plus1: "dex" },
  classSkills: ["arcana", "history"],
  speciesSkills: [],
  featSkills: [],
  toolChoices: { background: ["Dice Set"] },
  languages: ["Dwarvish", "Giant"],
  equipment: { classKit: 0, background: "items" },
  spells: { cantrips: ["fire-bolt", "mage-hand", "light"], spellbook: book, prepared: book.slice(0, 4) },
};

/** Pick a valid set of choices for the next level, the way a player might. */
function autoChoice(levels: LevelUp[], subclass = "evoker", feat?: LevelUp["feat"]): LevelUp {
  const eff = effectiveInput(wizard, levels);
  const plan = levelUpPlan(eff)!;
  const known = new Set(eff.spells!.cantrips);
  const inBook = new Set(eff.spells!.spellbook);
  const wiz = (lvl: number) => spellsFor("Wizard", lvl);
  const cantrips = wiz(0).filter((s) => !known.has(s.id)).slice(0, plan.cantrips).map((s) => s.id);
  const bookPicks: string[] = [];
  for (let l = plan.maxSpellLevel; l >= 1 && bookPicks.length < plan.spellbook; l--) {
    for (const s of wiz(l)) if (bookPicks.length < plan.spellbook && !inBook.has(s.id)) bookPicks.push(s.id);
  }
  const sub = plan.subclass ? subclass : levels.find((l) => l.subclass)?.subclass;
  const savant = savantPicks(sub, plan);
  const free: string[] = [];
  if (savant) {
    for (let l = savant.maxLevel; l >= 1 && free.length < savant.count; l--) {
      for (const s of wiz(l)) if (free.length < savant.count && s.school === savant.school && !inBook.has(s.id) && !bookPicks.includes(s.id)) free.push(s.id);
    }
  }
  const prepared = new Set(eff.spells!.prepared);
  const pool = [...inBook, ...bookPicks, ...free].filter((id) => !prepared.has(id) && (getSpell(id)?.level ?? 0) <= plan.maxSpellLevel);
  const choice: LevelUp = {
    classId: "wizard",
    ...(cantrips.length ? { cantrips } : {}),
    spellbook: bookPicks,
    ...(plan.subclass ? { subclass } : {}),
    ...(free.length ? { freeSpells: free } : {}),
    ...(plan.prepared ? { prepared: pool.slice(0, plan.prepared) } : {}),
    ...(plan.level === 2 ? { picks: { scholar: ["arcana"] } } : {}),
    ...(plan.feat ? { feat: feat ?? (plan.feat === "boon" ? { id: "boon-of-spell-recall", asi: { int: 1 } } : asiFor(eff)) } : {}),
  };
  const all = [...inBook, ...bookPicks, ...free];
  if (plan.spellMastery) {
    choice.spellMastery = [1, 2].map((l) => all.find((id) => getSpell(id)?.level === l && getSpell(id)?.castingTime === "Action")!);
  }
  if (plan.signatureSpells) choice.signatureSpells = all.filter((id) => getSpell(id)?.level === 3).slice(0, 2);
  return withDefaults(eff, choice);
}

/** +2 Int while it fits under 20, then +1 Int +1 Con, then +2 Con. */
function asiFor(eff: ReturnType<typeof effectiveInput>): NonNullable<LevelUp["feat"]> {
  const s = currentScores(eff);
  const asi = s.int <= 18 ? { int: 2 } : s.int === 19 ? { int: 1, con: 1 } : { con: 2 };
  return { id: "ability-score-improvement", asi };
}

/** Level a wizard to `target`, checking every level the way the server does. */
function levelTo(target: number, subclass = "evoker"): LevelUp[] {
  const levels: LevelUp[] = [];
  while (levelOf(levels) < target) {
    const choice = autoChoice(levels, subclass);
    expect(checkLevelUp(effectiveInput(wizard, levels), choice), `level ${levelOf(levels) + 1}`).toEqual([]);
    levels.push(choice);
  }
  return levels;
}

describe("multiclassing switch", () => {
  it("is off: only the character's own classes can gain levels", () => {
    const eff = effectiveInput(wizard, []);
    expect(classOptions(eff).filter((o) => o.open).map((o) => o.classId)).toEqual(["wizard"]);
    expect(checkLevelUp(eff, { classId: "fighter" }).join(" ")).toMatch(/Multiclassing is turned off/);
  });
});

describe("leveling up a Wizard", () => {
  it("starts from a valid level 1 character", () => {
    expect(validateCharacter(wizard)).toEqual([]);
  });

  it("asks for the right things at level 2", () => {
    const plan = levelUpPlan(effectiveInput(wizard, []))!;
    expect(plan).toMatchObject({ level: 2, cantrips: 0, spellbook: 2, prepared: 1, subclass: false, feat: null, fixedHp: 4 });
    expect(choicesAt("wizard", 2, undefined).map((c) => c.def.id)).toEqual(["scholar"]);
    expect(plan.features.map((f) => f.name)).toEqual(["Scholar"]);
  });

  it("refuses wrong choices", () => {
    const eff = effectiveInput(wizard, []);
    const errors = checkLevelUp(eff, { classId: "wizard", spellbook: ["fireball", "shield"], prepared: ["burning-hands"], hpRoll: 9 });
    expect(errors.join(" ")).toMatch(/1–6/);
    expect(errors.join(" ")).toMatch(/level 1 or lower/);
    expect(errors.join(" ")).toMatch(/Scholar/);
    expect(errors.join(" ")).toMatch(/from your spellbook/);
    expect(checkLevelUp(eff, { classId: "fighter" }).join(" ")).toMatch(/Choose a Fighting Style/);
  });

  it("levels all the way to 20 with every check passing", () => {
    const levels = levelTo(20);
    const eff = effectiveInput(wizard, levels);
    const s = deriveStats(eff, 20);
    expect(s.proficiencyBonus).toBe(6);
    expect(s.spellSlots.map((x) => x.count)).toEqual([4, 3, 3, 3, 3, 2, 2, 1, 1]);
    expect(eff.spells!.cantrips).toHaveLength(5);
    expect(eff.spells!.prepared).toHaveLength(25);
    // 6 + 2 per level for 19 levels + 2 Evocation Savant + 1 per new slot level (levels 5,7,9,11,13,15,17).
    expect(eff.spells!.spellbook).toHaveLength(6 + 38 + 2 + 7);
    // Int 15 → 17 → 19 → 20 (cap) → 20 → 20, then Boon of Spell Recall +1 → 21 (cap 30).
    expect(s.scores.int).toBe(21);
    expect(s.resources.filter((r) => r.name.endsWith("(Signature Spell)"))).toHaveLength(2);
    expect(s.resources.some((r) => r.name === "Overchannel")).toBe(true);
    expect(levelUpPlan(eff)).toBeNull();
  });

  it("adds HP per level from the roll or the fixed value, plus Con (min 1), plus Dwarven Toughness", () => {
    const two = [{ ...autoChoice([]), hpRoll: 1 }];
    const fixed = [autoChoice([])];
    // Level 1: 6 + Con 2 + 1 (Dwarf) = 9. Level 2: roll 1 + 2 + 1, or fixed 4 + 2 + 1.
    expect(deriveStats(effectiveInput(wizard, two), 2).maxHp).toBe(9 + 4);
    expect(deriveStats(effectiveInput(wizard, fixed), 2).maxHp).toBe(9 + 7);
  });

  it("gives Expertise through Scholar", () => {
    const eff = effectiveInput(wizard, levelTo(2));
    expect(deriveStats(eff, 2).skills.arcana).toMatchObject({ expertise: true, mod: 2 + 2 + 2 });
  });

  it("gives Savant spells at level 3 and with each new slot level", () => {
    const at = (n: number) => levelUpPlan(effectiveInput(wizard, levelTo(n - 1)))!;
    expect(savantPicks("diviner", at(3))).toEqual({ count: 2, school: "Divination", maxLevel: 2 });
    expect(savantPicks("diviner", at(4))).toBeNull();
    expect(savantPicks("diviner", at(5))).toEqual({ count: 1, school: "Divination", maxLevel: 3 });
  });

  it("caps Ability Score Improvement at 20 and Epic Boons at 30", () => {
    const levels = levelTo(3);
    const eff = effectiveInput(wizard, levels);
    expect(checkLevelUp(eff, autoChoice(levels, "evoker", { id: "ability-score-improvement", asi: { int: 1, wis: 1 } }))).toEqual([]);
    expect(checkLevelUp(eff, autoChoice(levels, "evoker", { id: "ability-score-improvement", asi: { int: 1 } }))[0]).toMatch(/by 2, or two/);
    expect(checkLevelUp(eff, autoChoice(levels, "evoker", { id: "boon-of-truesight", asi: { int: 1 } }))[0]).toMatch(/qualify/);
    const nine = levelTo(15);
    expect(checkLevelUp(effectiveInput(wizard, nine), autoChoice(nine, "evoker", { id: "ability-score-improvement", asi: { int: 2 } }))[0]).toMatch(/above 20/);
  });

  it("allows Origin feats at ASI levels, with their own choices", () => {
    const levels = levelTo(3);
    const eff = effectiveInput(wizard, levels);
    const plan = levelUpPlan(eff)!;
    expect(featOptions(eff, plan).map((f) => f.id)).toEqual(expect.arrayContaining(["ability-score-improvement", "alert", "skilled", "magic-initiate"]));
    expect(featOptions(eff, plan).map((f) => f.id)).toContain("grappler"); // Dex 15 meets "Strength or Dexterity 13+"
    expect(featOptions(eff, plan).map((f) => f.id)).not.toContain("boon-of-truesight"); // level 19+
    expect(featOptions(eff, plan).map((f) => f.id)).not.toContain("archery"); // needs Fighting Style
  });

  it("applies Skilled and Magic Initiate taken at a later level", () => {
    const levels = levelTo(3);
    levels.push(autoChoice(levels, "evoker", { id: "magic-initiate", magicInitiate: { list: "Cleric", cantrips: ["guidance", "sacred-flame"], spell: "bless", ability: "wis" } }));
    expect(checkLevelUp(effectiveInput(wizard, levels.slice(0, 2)), levels[2])).toEqual([]);
    const s = deriveStats(effectiveInput(wizard, levels), 4);
    expect(s.otherCasting.some((c) => c.label === "Magic Initiate (Cleric)")).toBe(true);
    expect(s.attacks.some((a) => a.name === "Sacred Flame")).toBe(true);
  });
});

describe("Wizard subclasses", () => {
  it("Evoker: Potent Cantrip and Empowered Evocation on Fire Bolt", () => {
    const s = deriveStats(effectiveInput(wizard, levelTo(10)), 10);
    const bolt = s.attacks.find((a) => a.name === "Fire Bolt")!;
    expect(bolt.notes.join(" ")).toMatch(/Potent Cantrip/);
    expect(bolt.damage).toMatch(/^2d10\+\d+ Fire$/);
  });

  it("Illusionist: Minor Illusion for free, always-prepared summons, free casts", () => {
    const levels = levelTo(6, "illusionist");
    const eff = effectiveInput(wizard, levels);
    expect(eff.spells!.cantrips).toContain("minor-illusion");
    expect(alwaysPrepared(eff, 6)).toEqual(expect.arrayContaining(["summon-beast", "summon-fey"]));
    expect(deriveStats(eff, 6).resources.map((r) => r.name)).toContain("Phantasmal Summon Fey");
  });

  it("Illusionist who already knows Minor Illusion picks another Wizard cantrip", () => {
    const knows = { ...wizard, spells: { ...wizard.spells!, cantrips: ["fire-bolt", "mage-hand", "minor-illusion"] } };
    const eff = effectiveInput(knows, [{ classId: "wizard" }, { classId: "wizard" }] as LevelUp[]);
    expect(bonusCantripFor(eff, "illusionist", 3)).toEqual({ spell: "minor-illusion", known: true });
  });

  it("Abjurer: Arcane Ward pool, Spell Breaker spells, Spell Resistance", () => {
    const eff = effectiveInput(wizard, levelTo(14, "abjurer"));
    const s = deriveStats(eff, 14);
    expect(s.resources.find((r) => r.name === "Arcane Ward")).toMatchObject({ uses: 28 + s.modifiers.int, pool: true });
    expect(alwaysPrepared(eff, 14)).toEqual(expect.arrayContaining(["counterspell", "dispel-magic"]));
    expect(prepareOptions(eff, 14).some((sp) => sp.id === "counterspell")).toBe(false);
    expect(s.defenses.join(" ")).toMatch(/Spell Resistance/);
  });

  it("Diviner: Portent grows to three dice", () => {
    expect(deriveStats(effectiveInput(wizard, levelTo(3, "diviner")), 3).resources.find((r) => r.name === "Portent")?.value).toMatch(/^2 d20s/);
    expect(deriveStats(effectiveInput(wizard, levelTo(14, "diviner")), 14).resources.find((r) => r.name === "Portent")?.value).toMatch(/^3 d20s/);
  });
});

describe("Wizard rest swaps", () => {
  const eff = effectiveInput(wizard, levelTo(5));
  const prepared = eff.spells!.prepared;
  const unprepared = prepareOptions(eff, 5).find((s) => !prepared.includes(s.id))!.id;
  const swapOne = [...prepared.slice(1), unprepared];

  it("Memorize Spell: one swap after a Short Rest from level 5", () => {
    expect(checkPreparedChange(eff, 5, swapOne, "shortRest")).toBeNull();
    const other = prepareOptions(eff, 5).filter((s) => !prepared.includes(s.id))[1].id;
    expect(checkPreparedChange(eff, 5, [...prepared.slice(2), unprepared, other], "shortRest")).toMatch(/only one/);
    expect(checkPreparedChange(effectiveInput(wizard, levelTo(4)), 4, swapOne, "shortRest")).not.toBeNull();
  });

  it("replaces one cantrip after a Long Rest", () => {
    const cantrips = eff.spells!.cantrips;
    expect(checkCantripSwap(eff, [...cantrips.slice(1), "ray-of-frost"], "longRest")).toBeNull();
    expect(checkCantripSwap(eff, [...cantrips.slice(1), "ray-of-frost"], "shortRest")).toMatch(/Long Rest/);
    expect(checkCantripSwap(eff, [...cantrips.slice(2), "ray-of-frost", "shocking-grasp"], "longRest")).toMatch(/only one/);
    expect(checkCantripSwap(eff, [...cantrips.slice(1), "sacred-flame"], "longRest")).toMatch(/Wizard list/);
  });
});
