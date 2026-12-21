import { describe, expect, it } from "vitest";
import { CLASS_ALWAYS_PREPARED, CLASS_CHOICES, CLASS_FEATURES, SUBCLASSES, getSpell, spellsFor, subclassesFor } from "../rules";
import { advanceCurrent, effectiveInput, picksOf } from "./advancement";
import { checkLevelUp, levelUpPlan } from "./levelUp";
import { alwaysPrepared } from "./prepare";
import { checkRestChange, restOptions } from "./restChoices";
import { INVOCATION_SPELLS } from "../rules/classes/warlock";
import { deriveStats, fightingStyles, validateCharacter } from "./rules";
import { autoChoice, hero, levelTo, prefer } from "./testing";

const barbarian = hero("barbarian", { classSkills: ["animalHandling", "survival"], weaponMasteries: ["greataxe", "handaxe"] });

describe("Barbarian", () => {
  it("starts valid", () => expect(validateCharacter(barbarian)).toEqual([]));

  it.each(subclassesFor("barbarian").map((s) => s.id))("levels 1 → 20 as %s", (sub) => {
    const { eff } = levelTo(barbarian, 20, sub);
    const s = deriveStats(eff, 20);
    expect(s.resources.find((r) => r.name === "Rage")).toMatchObject({ uses: 6, value: "6 uses, +4 damage" });
    expect(s.attacksPerAction).toBe(2);
    expect(s.initiativeAdvantage).toBe(true);
    expect(s.weaponProficiencies).toBeDefined();
    expect(eff.weaponMasteries).toHaveLength(4);
    // Str 15+2 = 17 → ASIs to 20, then Primal Champion +4 (max 25).
    expect(s.scores.str).toBe(25);
  });

  it("gains Primal Knowledge, Fast Movement (not in Heavy armor), and subclass effects", () => {
    const { eff } = levelTo(barbarian, 6, "wild-heart");
    const s = deriveStats(eff, 6);
    expect(eff.classSkills).toHaveLength(3);
    expect(s.speed).toBe(30 + 10); // Dwarf 30 + Fast Movement
    expect(s.senses.join(" ")).toMatch(/Darkvision 180 ft|Darkvision 120 ft/); // Dwarf 120 + Owl 60
    const zealot = deriveStats(levelTo(barbarian, 12, "zealot").eff, 12);
    expect(zealot.resources.find((r) => r.name === "Warrior of the Gods")).toMatchObject({ uses: 6, pool: true });
  });
});

const bard = hero("bard", {
  baseScores: { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 },
  backgroundBonus: { mode: "2-1", plus2: "dex", plus1: "con" },
  classSkills: ["performance", "persuasion", "deception"],
  toolChoices: { background: ["Dice Set"], class: ["Lute", "Flute", "Drum"] },
  spells: { cantrips: ["vicious-mockery", "dancing-lights"], prepared: ["charm-person", "healing-word", "dissonant-whispers", "faerie-fire"] },
});

describe("Bard", () => {
  it("starts valid", () => expect(validateCharacter(bard)).toEqual([]));

  it.each(subclassesFor("bard").map((s) => s.id))("levels 1 → 20 as %s", (sub) => {
    const { eff } = levelTo(bard, 20, sub);
    const s = deriveStats(eff, 20);
    expect(eff.spells?.prepared).toHaveLength(22);
    expect(eff.spells?.cantrips).toHaveLength(4);
    expect(eff.expertise).toHaveLength(4);
    expect(s.resources.find((r) => r.name === "Bardic Inspiration")).toMatchObject({ value: `${s.modifiers.cha} uses, d12`, reset: "short" });
    expect(alwaysPrepared(eff, 20)).toEqual(expect.arrayContaining(["power-word-heal", "power-word-kill"]));
  });

  it("Jack of All Trades adds half proficiency to unproficient skills from level 2", () => {
    const one = deriveStats(bard, 1);
    const { eff } = levelTo(bard, 2, "lore");
    const two = deriveStats(eff, 2);
    const plain = (["athletics", "intimidation", "performance", "persuasion", "deception"] as const).find((k) => !eff.expertise?.includes(k))!;
    expect(two.skills[plain].mod - one.skills[plain].mod).toBe(0); // proficient, no Expertise: unchanged
    expect(two.skills.arcana.mod - one.skills.arcana.mod).toBe(1);
  });

  it("Magical Secrets opens other lists at level 10, not before", () => {
    const at9 = levelTo(bard, 9, "lore").eff;
    const base = autoChoice(bard, at9.advanced!.levels, "lore");
    // Fireball is a Wizard (not Bard) spell.
    const swapped = { ...base, swaps: { spell: [at9.spells!.prepared[0], "fireball"] as [string, string] } };
    expect(checkLevelUp(at9, swapped)).toEqual([]);
    const at8 = levelTo(bard, 8, "lore").eff;
    const early = { ...autoChoice(bard, at8.advanced!.levels, "lore"), swaps: { spell: [at8.spells!.prepared[0], "fireball"] as [string, string] } };
    expect(checkLevelUp(at8, early).join(" ")).toMatch(/Replace one prepared spell/);
  });

  it("Lore: three skills at 3, two always-prepared discoveries at 6", () => {
    const { eff } = levelTo(bard, 6, "lore");
    expect(eff.classSkills).toHaveLength(6);
    const picks = eff.advanced!.levels[4].picks?.["magical-discoveries"] ?? [];
    expect(picks).toHaveLength(2);
    expect(alwaysPrepared(eff, 6)).toEqual(expect.arrayContaining(picks));
  });

  it("Valor gains armor, Martial weapons and Extra Attack; Dance gets Dazzling Footwork AC", () => {
    const valor = deriveStats(levelTo(bard, 6, "valor").eff, 6);
    expect(valor.armorTraining).toEqual(["Light", "Medium", "Shields"]);
    expect(valor.weaponProficiencies).toContain("Martial");
    expect(valor.attacksPerAction).toBe(2);
    const dance = deriveStats(levelTo({ ...bard, equipment: { classKit: 1, background: "gold" } }, 3, "dance").eff, 3);
    expect(dance.armorClassNote).toMatch(/Dazzling Footwork/);
    expect(dance.armorClass).toBe(10 + dance.modifiers.dex + dance.modifiers.cha);
    expect(dance.attacks.find((a) => a.kind === "unarmed")?.damage).toMatch(/^1d6/);
  });

  it("Glamour always prepares Charm Person and Mirror Image, then Command", () => {
    const { eff } = levelTo(bard, 6, "glamour");
    expect(alwaysPrepared(eff, 3)).toEqual(expect.arrayContaining(["charm-person", "mirror-image"]));
    expect(alwaysPrepared(eff, 6)).toContain("command");
  });
});

describe("class data", () => {
  it("names only spells that exist", () => {
    const groups = [...SUBCLASSES.flatMap((s) => s.alwaysPrepared ?? []), ...Object.values(CLASS_ALWAYS_PREPARED).flat()];
    const missing = groups.flatMap((g) => g.spells).filter((id) => !getSpell(id));
    expect(missing).toEqual([]);
  });

  it("has four subclasses per class, unique choice ids and features in levels 2–20", () => {
    for (const classId of Object.keys(CLASS_FEATURES)) {
      expect(subclassesFor(classId), classId).toHaveLength(4);
      expect(CLASS_FEATURES[classId].every((f) => f.level >= 2 && f.level <= 20), classId).toBe(true);
    }
    const ids = Object.values(CLASS_CHOICES).flat().map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

const cleric = hero("cleric", {
  baseScores: { str: 14, dex: 8, con: 13, int: 10, wis: 15, cha: 12 },
  backgroundBonus: { mode: "2-1", plus2: "con", plus1: "str" },
  classSkills: ["insight", "medicine"],
  classChoices: { divineOrder: "protector" },
  spells: { cantrips: ["sacred-flame", "guidance", "thaumaturgy"], prepared: ["bless", "cure-wounds", "guiding-bolt", "shield-of-faith"] },
});

describe("Cleric", () => {
  it("starts valid", () => expect(validateCharacter(cleric)).toEqual([]));

  it.each(subclassesFor("cleric").map((s) => s.id))("levels 1 → 20 as %s", (sub) => {
    const { eff } = levelTo(cleric, 20, sub);
    const s = deriveStats(eff, 20);
    expect(eff.spells?.prepared).toHaveLength(22);
    expect(eff.spells?.cantrips).toHaveLength(5);
    expect(s.resources.find((r) => r.name === "Channel Divinity")).toMatchObject({ uses: 4, shortRegain: 1 });
    expect(alwaysPrepared(eff, 20)).toHaveLength(10);
    expect(alwaysPrepared(eff, 4)).toHaveLength(4);
  });

  it("Blessed Strikes: Divine Strike notes weapons; Potent Spellcasting adds Wisdom to cantrips", () => {
    const strike = deriveStats(levelTo(cleric, 7, "war").eff, 7);
    expect(strike.attacks.find((a) => a.kind === "weapon")?.notes.join(" ")).toMatch(/Divine Strike: once per turn, \+1d8/);
    const lv6 = levelTo(cleric, 6, "light");
    const choice = { ...autoChoice(cleric, lv6.levels, "light"), picks: { "blessed-strikes": ["potent-spellcasting"] } };
    const s = deriveStats(effectiveInput(cleric, [...lv6.levels, choice]), 7);
    const flame = s.attacks.find((a) => a.name === "Sacred Flame")!;
    expect(flame.damage).toBe(`2d8+${s.modifiers.wis} Radiant`);
  });

  it("War: Avatar of Battle at 17; Light: Warding Flare recharges on a Short Rest from 6", () => {
    expect(deriveStats(levelTo(cleric, 17, "war").eff, 17).defenses.join(" ")).toMatch(/Avatar of Battle/);
    const light = deriveStats(levelTo(cleric, 6, "light").eff, 6);
    expect(light.resources.find((r) => r.name === "Warding Flare")).toMatchObject({ reset: "short" });
  });
});

const druid = hero("druid", {
  baseScores: { str: 8, dex: 14, con: 13, int: 10, wis: 15, cha: 12 },
  backgroundBonus: { mode: "2-1", plus2: "con", plus1: "dex" },
  classSkills: ["nature", "perception"],
  classChoices: { primalOrder: "warden" },
  spells: { cantrips: ["druidcraft", "produce-flame"], prepared: ["cure-wounds", "faerie-fire", "thunderwave", "entangle"] },
});

describe("Druid", () => {
  it("starts valid", () => expect(validateCharacter(druid)).toEqual([]));

  it.each(subclassesFor("druid").map((s) => s.id))("levels 1 → 20 as %s", (sub) => {
    const { eff } = levelTo(druid, 20, sub);
    const s = deriveStats(eff, 20);
    expect(eff.spells?.prepared).toHaveLength(22);
    expect(s.resources.find((r) => r.name === "Wild Shape")).toMatchObject({ uses: 4, shortRegain: 1 });
    expect(s.resources.some((r) => r.name === "Nature Magician")).toBe(true);
  });

  it("Circle of the Land: spells and Nature's Ward follow the land, which changes after a Long Rest", () => {
    const { eff, levels } = levelTo(druid, 10, "land");
    const land = picksOf(eff, "land-type")[0];
    expect(land).toBe("arid");
    expect(alwaysPrepared(eff, 10)).toEqual(expect.arrayContaining(["fire-bolt", "fireball", "blight", "wall-of-stone"]));
    expect(deriveStats(eff, 10).defenses.join(" ")).toMatch(/Resistance to Fire/);

    // Not resting: no change. After a Long Rest: any land.
    expect(checkRestChange(eff, 10, undefined, [], { picks: { "land-type": ["polar"] } })).toMatch(/right after a rest/);
    expect(checkRestChange(eff, 10, "short", [], { picks: { "land-type": ["polar"] } })).toMatch(/can't change after this rest/);
    expect(checkRestChange(eff, 10, "long", [], { picks: { "land-type": ["polar"] } })).toBeNull();
    const polar = effectiveInput(druid, levels, { picks: { "land-type": ["polar"] } });
    expect(alwaysPrepared(polar, 10)).toEqual(expect.arrayContaining(["ray-of-frost", "sleet-storm", "ice-storm", "cone-of-cold"]));
    expect(deriveStats(polar, 10).defenses.join(" ")).toMatch(/Resistance to Cold/);
    // A later level keeps the changed land.
    const next = autoChoice(druid, levels, "land");
    expect(picksOf(effectiveInput(druid, [...levels, next], advanceCurrent({ picks: { "land-type": ["polar"] } }, next, "druid")), "land-type")).toEqual(["polar"]);
  });

  it("Moon forms scale; Sea gains Swim; Stars gains free Guiding Bolts", () => {
    const moon = deriveStats(levelTo(druid, 9, "moon").eff, 9);
    expect(moon.resources.find((r) => r.name === "Wild Shape")?.value).toMatch(/max CR 3/);
    expect(deriveStats(levelTo(druid, 6, "sea").eff, 6).movement.join(" ")).toMatch(/Swim Speed/);
    expect(deriveStats(levelTo(druid, 3, "stars").eff, 3).resources.find((r) => r.name === "Star Map")).toMatchObject({ uses: 2 });
  });
});

describe("Rest choices", () => {
  it("Barbarians change one mastery weapon after a Long Rest, once", () => {
    const eff = effectiveInput(barbarian, []);
    expect(checkRestChange(eff, 1, "long", [], { weaponMasteries: ["greatsword", "handaxe"] })).toBeNull();
    expect(checkRestChange(eff, 1, "long", [], { weaponMasteries: ["greatsword", "maul"] })).toMatch(/only one/);
    expect(checkRestChange(eff, 1, "long", ["weaponMasteries"], { weaponMasteries: ["greatsword", "handaxe"] })).toMatch(/already changed/);
    expect(checkRestChange(eff, 1, "long", [], { weaponMasteries: ["greatsword", "longbow"] })).toMatch(/can use it with/);
    expect(effectiveInput(barbarian, [], { weaponMasteries: ["greatsword", "handaxe"] }).weaponMasteries).toEqual(["greatsword", "handaxe"]);
  });

  it("Aspect of the Wilds changes after a Long Rest", () => {
    const { eff } = levelTo(barbarian, 6, "wild-heart");
    expect(restOptions(eff, "long").choices.map((c) => c.id)).toEqual(["aspect-of-the-wilds"]);
    expect(checkRestChange(eff, 6, "long", [], { picks: { "aspect-of-the-wilds": ["salmon"] } })).toBeNull();
  });
});

const fighter = hero("fighter", {
  classSkills: ["perception", "survival"],
  classChoices: { fightingStyle: "defense" },
  weaponMasteries: ["longsword", "greatsword", "longbow"],
});

describe("Fighter", () => {
  it("starts valid", () => expect(validateCharacter(fighter)).toEqual([]));

  it.each(subclassesFor("fighter").map((s) => s.id))("levels 1 → 20 as %s", (sub) => {
    const { eff } = levelTo(fighter, 20, sub);
    const s = deriveStats(eff, 20);
    expect(s.attacksPerAction).toBe(4);
    expect(eff.weaponMasteries).toHaveLength(6);
    expect(s.resources.find((r) => r.name === "Second Wind")).toMatchObject({ uses: 4 });
    expect(s.resources.find((r) => r.name === "Action Surge")).toMatchObject({ uses: 2, reset: "short" });
    expect(s.resources.find((r) => r.name === "Indomitable")).toMatchObject({ uses: 3 });
  });

  it("Fighting Style can be replaced when gaining a level; Champions gain a second at 7", () => {
    const one = autoChoice(fighter, [], "champion");
    const swapped = { ...one, swaps: { "fighting-style": ["defense", "dueling"] as [string, string] } };
    expect(checkLevelUp(effectiveInput(fighter, []), swapped)).toEqual([]);
    expect([...fightingStyles(effectiveInput(fighter, [swapped]))]).toEqual(["dueling"]);
    const { eff } = levelTo(fighter, 7, "champion");
    expect(fightingStyles(eff).size).toBe(2);
    expect(deriveStats(eff, 7).attacks.find((a) => a.kind === "weapon")?.notes.join(" ")).toMatch(/Critical Hit on 19–20/);
    expect(deriveStats(eff, 7).initiativeAdvantage).toBe(true);
  });

  it("Battle Master learns maneuvers, a skill and a tool; replaces maneuvers only when learning", () => {
    const { eff, levels } = levelTo(fighter, 7, "battle-master");
    expect(picksOf(eff, "maneuvers")).toHaveLength(5);
    expect(eff.toolChoices?.levelUp).toHaveLength(1);
    expect(deriveStats(eff, 7).tools).toContain(eff.toolChoices!.levelUp[0]);
    const at8 = autoChoice(fighter, levels, "battle-master");
    const swap8 = { ...at8, swaps: { maneuvers: [picksOf(eff, "maneuvers")[0], "rally"] as [string, string] } };
    expect(checkLevelUp(eff, swap8).join(" ")).toMatch(/Maneuvers: replace/);
    const sd = deriveStats(eff, 7).resources.find((r) => r.name === "Superiority Dice");
    expect(sd).toMatchObject({ uses: 5, reset: "short" });
  });

  it("Eldritch Knight casts Wizard spells with third-caster slots", () => {
    const at2 = levelTo(fighter, 2, "eldritch-knight");
    const plan3 = levelUpPlan(at2.eff, "eldritch-knight")!;
    expect(plan3).toMatchObject({ castingKey: "fighter:eldritch-knight", cantrips: 2, prepared: 3, maxSpellLevel: 1 });
    expect(levelUpPlan(at2.eff, "champion")).toMatchObject({ cantrips: 0, prepared: 0 });
    const { eff } = levelTo(fighter, 20, "eldritch-knight");
    const s = deriveStats(eff, 20);
    expect(s.spell).toMatchObject({ ability: "int" });
    expect(s.spellSlots.map((x) => x.count)).toEqual([4, 3, 3, 1]);
    expect(eff.spells?.prepared).toHaveLength(13);
    expect(eff.spells?.cantrips).toHaveLength(3);
    expect(eff.spells?.prepared.every((id) => getSpell(id)?.classes.includes("Wizard"))).toBe(true);
  });

  it("Psi Warrior dice scale and Telekinesis comes at 18", () => {
    const s = deriveStats(levelTo(fighter, 18, "psi-warrior").eff, 18);
    expect(s.resources.find((r) => r.name === "Psionic Energy Dice")).toMatchObject({ uses: 12, shortRegain: 1 });
    expect(s.featureSpells.find((g) => g.title === "Telekinetic Master")?.spells).toEqual(["telekinesis"]);
    expect(s.otherCasting.find((c) => c.label === "Telekinetic Master")?.ability).toBe("int");
  });
});

const monk = hero("monk", {
  baseScores: { str: 10, dex: 15, con: 13, int: 8, wis: 14, cha: 12 },
  backgroundBonus: { mode: "2-1", plus2: "dex", plus1: "con" },
  classSkills: ["acrobatics", "stealth"],
  toolChoices: { background: ["Dice Set"], class: ["Flute"] },
  equipment: { classKit: 1, background: "gold" },
});

describe("Monk", () => {
  it("starts valid", () => expect(validateCharacter(monk)).toEqual([]));

  it.each(subclassesFor("monk").map((s) => s.id))("levels 1 → 20 as %s", (sub) => {
    const { eff } = levelTo(monk, 20, sub);
    const s = deriveStats(eff, 20);
    expect(s.resources.find((r) => r.name === "Focus Points")).toMatchObject({ uses: 20, reset: "short" });
    expect(s.attacks.find((a) => a.kind === "unarmed")?.damage).toMatch(/^1d12\+/);
    expect(Object.values(s.savingThrows).every((t) => t.proficient)).toBe(true);
    expect(s.scores.dex).toBe(25); // ASIs to 20, then Body and Mind +4 (max 25)
    expect(s.speed).toBe(30 + 30);
    expect(s.attacksPerAction).toBe(2);
  });

  it("Unarmored Movement needs no armor or Shield; Martial Arts die scales", () => {
    const { eff } = levelTo(monk, 5, "open-hand");
    expect(deriveStats(eff, 5).speed).toBe(40);
    expect(deriveStats(eff, 5).attacks.find((a) => a.kind === "unarmed")?.damage).toMatch(/^1d8\+/);
    const armored = { ...eff, equipment: { classKit: 0, background: "gold" as const, purchases: [{ name: "Leather Armor", cost: 10, quantity: 1 }] } };
    expect(deriveStats(armored, 5).speed).toBe(30);
  });

  it("Mercy gains Insight, Medicine and the Herbalism Kit; Shadow gains Darkvision and Minor Illusion", () => {
    const mercy = deriveStats(levelTo(monk, 3, "mercy").eff, 3);
    expect(mercy.skills.insight.proficient && mercy.skills.medicine.proficient).toBe(true);
    expect(mercy.tools).toContain("Herbalism Kit");
    const shadow = deriveStats(levelTo(monk, 3, "shadow").eff, 3);
    expect(shadow.senses.join(" ")).toMatch(/Darkvision 180 ft|Darkvision 120 ft/);
    expect(shadow.featureSpells.find((g) => g.title === "Shadow Arts")?.spells).toContain("minor-illusion");
  });
});

const paladin = hero("paladin", {
  baseScores: { str: 15, dex: 10, con: 13, int: 8, wis: 12, cha: 14 },
  classSkills: ["insight", "religion"],
  weaponMasteries: ["longsword", "javelin"],
  spells: { cantrips: [], prepared: ["bless", "heroism"] },
});

describe("Paladin", () => {
  it("starts valid", () => expect(validateCharacter(paladin)).toEqual([]));

  it.each(subclassesFor("paladin").map((s) => s.id))("levels 1 → 20 as %s", (sub) => {
    const { eff } = levelTo(paladin, 20, sub);
    const s = deriveStats(eff, 20);
    expect(s.attacksPerAction).toBe(2);
    expect(s.resources.find((r) => r.name === "Lay On Hands")).toMatchObject({ uses: 100, pool: true });
    expect(s.resources.find((r) => r.name === "Channel Divinity")).toMatchObject({ uses: 3, shortRegain: 1 });
    expect(s.resources.find((r) => r.name === "Aura of Protection")?.value).toMatch(/^30-ft/);
    expect(s.attacks.find((a) => a.kind === "weapon")?.notes.join(" ")).toMatch(/Radiant Strikes/);
    const always = alwaysPrepared(eff, 20);
    expect(always).toEqual(expect.arrayContaining(["divine-smite", "find-steed"]));
    expect(always.length).toBeGreaterThanOrEqual(12);
    expect(eff.spells?.prepared).toHaveLength(15);
  });

  it("Aura of Protection adds Charisma to every save from level 6", () => {
    const at5 = deriveStats(levelTo(paladin, 5, "devotion").eff, 5);
    const at6 = deriveStats(levelTo(paladin, 6, "devotion").eff, 6);
    expect(at6.savingThrows.str.mod - at5.savingThrows.str.mod).toBe(2); // Cha 14 → +2
    expect(at6.savingThrows.wis.mod - at5.savingThrows.wis.mod).toBe(2);
  });

  it("Fighting Style at 2 counts as a style; Blessed Warrior instead teaches two Cleric cantrips", () => {
    const styled = levelTo(paladin, 2, "devotion").eff;
    expect(fightingStyles(styled).size).toBe(1);
    expect(picksOf(styled, "blessed-warrior")).toEqual([]);

    prefer["paladin-fighting-style"] = ["blessed-warrior"];
    try {
      const { eff, levels } = levelTo(paladin, 3, "devotion");
      const cantrips = picksOf(eff, "blessed-warrior");
      expect(cantrips).toHaveLength(2);
      expect(cantrips.every((id) => getSpell(id)?.level === 0 && getSpell(id)?.classes.includes("Cleric"))).toBe(true);
      expect(alwaysPrepared(eff, 3)).toEqual(expect.arrayContaining(cantrips));
      // Blessed Warrior cantrips can't be picked without the option, and one can be swapped on a level up.
      const bad = { ...levels[0], picks: { "paladin-fighting-style": ["defense"], "blessed-warrior": cantrips } };
      expect(checkLevelUp(effectiveInput(paladin, []), bad).join(" ")).toMatch(/isn't part of this level/);
      const at4 = autoChoice(paladin, levels, "devotion");
      const other = spellsFor("Cleric", 0).find((sp) => !cantrips.includes(sp.id))!.id;
      expect(checkLevelUp(eff, { ...at4, swaps: { "blessed-warrior": [cantrips[0], other] } })).toEqual([]);
    } finally {
      delete prefer["paladin-fighting-style"];
    }
  });

  it("Glory gains 10 ft Speed at 7; Ancients resist Necrotic, Psychic and Radiant", () => {
    expect(deriveStats(levelTo(paladin, 7, "glory").eff, 7).speed).toBe(40);
    expect(deriveStats(levelTo(paladin, 7, "ancients").eff, 7).defenses.join(" ")).toMatch(/Necrotic, Psychic and Radiant/);
  });
});

const ranger = hero("ranger", {
  baseScores: { str: 12, dex: 15, con: 13, int: 8, wis: 14, cha: 10 },
  backgroundBonus: { mode: "2-1", plus2: "dex", plus1: "con" },
  classSkills: ["perception", "stealth", "survival"],
  weaponMasteries: ["longbow", "shortsword"],
  spells: { cantrips: [], prepared: ["cure-wounds", "ensnaring-strike"] },
});

describe("Ranger", () => {
  it("starts valid", () => expect(validateCharacter(ranger)).toEqual([]));

  it.each(subclassesFor("ranger").map((s) => s.id))("levels 1 → 20 as %s", (sub) => {
    const { eff } = levelTo(ranger, 20, sub);
    const s = deriveStats(eff, 20);
    expect(s.attacksPerAction).toBe(2);
    expect(s.resources.find((r) => r.name === "Favored Enemy")).toMatchObject({ uses: 6 });
    expect(s.resources.find((r) => r.name === "Favored Enemy")?.value).toMatch(/1d10/);
    expect(s.senses.join(" ")).toMatch(/Blindsight 30 ft/);
    expect(s.speed).toBe(30 + 10);
    expect(eff.expertise).toHaveLength(3);
    expect(s.languages).toHaveLength(1 + 2 + 2); // Common, two from creation, two from Deft Explorer
    expect(eff.spells?.prepared).toHaveLength(15);
  });

  it("Deft Explorer languages must be new", () => {
    const at2 = autoChoice(ranger, [], "hunter");
    const dup = { ...at2, picks: { ...at2.picks, "deft-explorer-languages": ["Dwarvish", "Elvish"] } };
    expect(checkLevelUp(effectiveInput(ranger, []), dup).join(" ")).toMatch(/languages you don't know/);
  });

  it("Druidic Warrior teaches two Druid cantrips", () => {
    prefer["ranger-fighting-style"] = ["druidic-warrior"];
    try {
      const { eff } = levelTo(ranger, 2, "hunter");
      const cantrips = picksOf(eff, "druidic-warrior");
      expect(cantrips).toHaveLength(2);
      expect(cantrips.every((id) => getSpell(id)?.classes.includes("Druid") && getSpell(id)?.level === 0)).toBe(true);
      expect(fightingStyles(eff).has("druidic-warrior")).toBe(true);
    } finally {
      delete prefer["ranger-fighting-style"];
    }
  });

  it("Beast Master companion stats follow the chosen beast and change after a Long Rest", () => {
    const { eff } = levelTo(ranger, 5, "beast-master");
    const s = deriveStats(eff, 5);
    const beast = s.resources.find((r) => r.source === "Beast Master");
    expect(beast?.name).toBe("Beast of the Land");
    expect(beast?.value).toMatch(/AC 15, 30 HP/); // Wis 14 → +2; 5 + 5×5
    expect(checkRestChange(eff, 5, "long", [], { picks: { "primal-companion": ["sky"] } })).toBeNull();
    expect(checkRestChange(eff, 5, "short", [], { picks: { "primal-companion": ["sky"] } })).toMatch(/can't change/);
  });

  it("Hunter switches its prey after a Short Rest; Gloom Stalker adds Wisdom to Initiative; Fey Wanderer to Charisma checks", () => {
    const hunter = levelTo(ranger, 3, "hunter").eff;
    expect(checkRestChange(hunter, 3, "short", [], { picks: { "hunters-prey": ["horde-breaker"] } })).toBeNull();
    const base = deriveStats(levelTo(ranger, 3, "hunter").eff, 3);
    const gloom = deriveStats(levelTo(ranger, 3, "gloom-stalker").eff, 3);
    expect(gloom.initiative - base.initiative).toBe(2);
    expect(gloom.senses.join(" ")).toMatch(/Darkvision 180 ft/); // Dwarf 120 + 60
    const fey = deriveStats(levelTo(ranger, 3, "fey-wanderer").eff, 3);
    expect(fey.skills.intimidation.mod - base.skills.intimidation.mod).toBe(2);
    expect(fey.skills.athletics.mod).toBe(base.skills.athletics.mod);
  });
});

const rogue = hero("rogue", {
  baseScores: { str: 10, dex: 15, con: 13, int: 14, wis: 12, cha: 8 },
  backgroundBonus: { mode: "2-1", plus2: "dex", plus1: "con" },
  classSkills: ["acrobatics", "stealth", "perception", "investigation"],
  expertise: ["stealth", "perception"],
  languages: ["Dwarvish", "Giant", "Elvish"],
  weaponMasteries: ["rapier", "shortbow"],
});

describe("Rogue", () => {
  it("starts valid", () => expect(validateCharacter(rogue)).toEqual([]));

  it.each(subclassesFor("rogue").map((s) => s.id))("levels 1 → 20 as %s", (sub) => {
    const { eff } = levelTo(rogue, 20, sub);
    const s = deriveStats(eff, 20);
    expect(s.resources.find((r) => r.name === "Sneak Attack")?.value).toMatch(/^10d6/);
    expect(s.resources.find((r) => r.name === "Cunning Strike")?.value).toMatch(/two effects.*Knock Out/);
    expect(s.resources.find((r) => r.name === "Stroke of Luck")).toMatchObject({ uses: 1, reset: "short" });
    expect(eff.expertise).toHaveLength(4);
    expect(s.savingThrows.wis.proficient && s.savingThrows.cha.proficient).toBe(true);
  });

  it("Arcane Trickster casts Wizard spells and keeps Mage Hand", () => {
    const at2 = levelTo(rogue, 2, "arcane-trickster");
    expect(levelUpPlan(at2.eff, "arcane-trickster")).toMatchObject({ castingKey: "rogue:arcane-trickster", cantrips: 2, prepared: 3 });
    const { eff, levels } = levelTo(rogue, 10, "arcane-trickster");
    expect(eff.spells?.cantrips).toContain("mage-hand");
    expect(eff.spells?.cantrips).toHaveLength(4);
    expect(deriveStats(eff, 10).spell).toMatchObject({ ability: "int" });
    const at11 = autoChoice(rogue, levels, "arcane-trickster");
    const other = spellsFor("Wizard", 0).find((sp) => !eff.spells!.cantrips.includes(sp.id))!.id;
    expect(checkLevelUp(eff, { ...at11, swaps: { cantrip: ["mage-hand", other] } }).join(" ")).toMatch(/Mage Hand can't be replaced/);
  });

  it("Soulknife gets Psychic Blades; Assassin gets kits and Initiative Advantage; Thief climbs", () => {
    const soul = deriveStats(levelTo(rogue, 3, "soulknife").eff, 3);
    const blade = soul.attacks.find((a) => a.name === "Psychic Blade");
    expect(blade).toMatchObject({ attack: 3 + 2, damage: "1d6+3 Psychic", mastery: "Vex" });
    expect(soul.attacks.find((a) => a.name === "Psychic Blade (Bonus Action)")?.damage).toBe("1d4+3 Psychic");
    const assassin = deriveStats(levelTo(rogue, 3, "assassin").eff, 3);
    expect(assassin.tools).toEqual(expect.arrayContaining(["Disguise Kit", "Poisoner's Kit"]));
    expect(assassin.initiativeAdvantage).toBe(true);
    expect(deriveStats(levelTo(rogue, 3, "thief").eff, 3).movement.join(" ")).toMatch(/Climb/);
  });
});

const sorcerer = hero("sorcerer", {
  baseScores: { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 },
  backgroundBonus: { mode: "2-1", plus2: "con", plus1: "dex" },
  classSkills: ["arcana", "persuasion"],
  spells: { cantrips: ["fire-bolt", "light", "prestidigitation", "shocking-grasp"], prepared: ["burning-hands", "detect-magic"] },
});

describe("Sorcerer", () => {
  it("starts valid", () => expect(validateCharacter(sorcerer)).toEqual([]));

  it.each(subclassesFor("sorcerer").map((s) => s.id))("levels 1 → 20 as %s", (sub) => {
    const { eff } = levelTo(sorcerer, 20, sub);
    const s = deriveStats(eff, 20);
    expect(s.resources.find((r) => r.name === "Sorcery Points")).toMatchObject({ uses: 20, pool: true });
    expect(s.resources.find((r) => r.name === "Sorcery Points")?.value).toMatch(/level 5 for 7/);
    expect(picksOf(eff, "metamagic")).toHaveLength(6);
    expect(s.resources.find((r) => r.name === "Innate Sorcery")?.value).toMatch(/costs no points/);
    expect(eff.spells?.cantrips).toHaveLength(6);
    expect(s.spellSlots.map((x) => x.count)).toEqual([4, 3, 3, 3, 3, 2, 2, 1, 1]);
  });

  it("Draconic Sorcery: +1 HP per level, Dex + Cha AC without armor, Elemental Affinity resistance", () => {
    const { eff } = levelTo(sorcerer, 6, "draconic");
    const s = deriveStats(eff, 6);
    expect(s.armorClass).toBe(10 + s.modifiers.dex + s.modifiers.cha);
    expect(s.maxHp - deriveStats(levelTo(sorcerer, 6, "wild-magic").eff, 6).maxHp).toBe(6);
    const element = picksOf(eff, "elemental-affinity")[0];
    expect(s.defenses.join(" ")).toContain(`Resistance to ${element}`);
  });

  it("Elemental Affinity adds Charisma only to cantrips of its damage type", () => {
    prefer["elemental-affinity"] = ["Fire"];
    try {
      const s = deriveStats(levelTo(sorcerer, 6, "draconic").eff, 6);
      expect(s.attacks.find((a) => a.name === "Fire Bolt")?.notes.join(" ")).toMatch(/Elemental Affinity/);
      expect(s.attacks.find((a) => a.name === "Shocking Grasp")?.notes.join(" ")).not.toMatch(/Elemental Affinity/);
    } finally {
      delete prefer["elemental-affinity"];
    }
  });

  it("Aberrant Sorcery's Mind Sliver shows as a cantrip attack", () => {
    const s = deriveStats(levelTo(sorcerer, 3, "aberrant").eff, 3);
    expect(s.attacks.some((a) => a.name === "Mind Sliver")).toBe(true);
  });
});

const warlock = hero("warlock", {
  baseScores: { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 },
  backgroundBonus: { mode: "2-1", plus2: "con", plus1: "dex" },
  classSkills: ["arcana", "deception"],
  classChoices: { invocation: "pact-of-the-blade" },
  spells: { cantrips: ["eldritch-blast", "prestidigitation"], prepared: ["charm-person", "hex"] },
});

describe("Warlock", () => {
  it("starts valid", () => expect(validateCharacter(warlock)).toEqual([]));

  it.each(subclassesFor("warlock").map((s) => s.id))("levels 1 → 20 as %s", (sub) => {
    const { eff } = levelTo(warlock, 20, sub);
    const s = deriveStats(eff, 20);
    expect(picksOf(eff, "invocations", ["pact-of-the-blade"])).toHaveLength(10);
    expect(eff.spells?.cantrips).toHaveLength(4);
    expect(eff.spells?.prepared).toHaveLength(15);
    expect([6, 7, 8, 9].map((l) => getSpell(picksOf(eff, `arcanum-${l}`)[0])?.level)).toEqual([6, 7, 8, 9]);
    expect(s.resources.filter((r) => r.source === "Mystic Arcanum")).toHaveLength(4);
    expect(s.resources.find((r) => r.name === "Magical Cunning")?.value).toMatch(/regain all/);
    expect(alwaysPrepared(eff, 20)).toContain("contact-other-plane");
  });

  it("names only spells that exist in Invocations", () => {
    expect(Object.values(INVOCATION_SPELLS).filter((x) => !getSpell(x.spell))).toEqual([]);
  });

  it("Agonizing Blast needs the cantrip and adds Charisma; Eldritch Spear extends range", () => {
    prefer.invocations = ["agonizing-blast:eldritch-blast", "eldritch-spear:eldritch-blast"];
    try {
      const { eff } = levelTo(warlock, 2, "fiend");
      const blast = deriveStats(eff, 2).attacks.find((a) => a.name === "Eldritch Blast");
      expect(blast?.damage).toBe("1d10+2 Force");
      expect(blast?.notes.join(" ")).toMatch(/Eldritch Spear: range \+60 ft/);
    } finally {
      delete prefer.invocations;
    }
    const at2 = autoChoice(warlock, [], "fiend");
    const bad = { ...at2, picks: { ...at2.picks, invocations: ["agonizing-blast:toll-the-dead", at2.picks!.invocations[1]] } };
    expect(checkLevelUp(effectiveInput(warlock, []), bad).join(" ")).toMatch(/isn't available/);
  });

  it("Pact of the Tome taken later asks for the Book of Shadows, which can change after a rest", () => {
    prefer.invocations = ["pact-of-the-tome"];
    try {
      const at2 = autoChoice(warlock, [], "fiend");
      expect(at2.picks?.["tome-cantrips"]).toHaveLength(3);
      expect(at2.picks?.["tome-rituals"]).toHaveLength(2);
      expect(at2.picks!["tome-rituals"].every((id) => getSpell(id)?.ritual && getSpell(id)?.level === 1)).toBe(true);
      expect(checkLevelUp(effectiveInput(warlock, []), at2)).toEqual([]);
      const eff = effectiveInput(warlock, [at2]);
      expect(eff.tomeSpells?.cantrips).toEqual(at2.picks!["tome-cantrips"]);
      const other = spellsFor("Wizard", 0).find((sp) => !eff.tomeSpells!.cantrips.includes(sp.id))!.id;
      expect(checkRestChange(eff, 2, "short", [], { picks: { "tome-cantrips": [other, ...eff.tomeSpells!.cantrips.slice(1)] } })).toBeNull();
      // Already having the Tome, a later level doesn't ask again.
      const at3 = autoChoice(warlock, [at2], "fiend");
      expect(at3.picks?.["tome-cantrips"]).toBeUndefined();
    } finally {
      delete prefer.invocations;
    }
  });

  it("Lessons of the First Ones grants an Origin feat; Fiendish Resilience changes after a rest", () => {
    const without = deriveStats(levelTo(warlock, 10, "fiend").eff, 10);
    prefer.invocations = ["lessons:tough"];
    try {
      const { eff } = levelTo(warlock, 10, "fiend");
      expect(deriveStats(eff, 10).feats).toContain("tough");
      expect(deriveStats(eff, 10).maxHp - without.maxHp).toBe(20);
      expect(checkRestChange(eff, 10, "short", [], { picks: { "fiendish-resilience": ["Necrotic"] } })).toBeNull();
      expect(checkRestChange(eff, 10, "short", [], { picks: { "fiendish-resilience": ["Force"] } })).toMatch(/choose from/);
    } finally {
      delete prefer.invocations;
    }
  });
});
