import { describe, expect, it } from "vitest";
import { EPIC_BOONS, FEATS, GENERAL_FEATS, getFeat } from "../rules";
import { effectiveInput, type LevelFeatPick, type LevelUp } from "./advancement";
import { checkLevelUp, featOptions, levelUpPlan } from "./levelUp";
import { endure, emptyPlay, initiativeRegains, reduceDamage, rollInitiative, spend, type PlayState } from "./play";
import { restOptions, checkRestChange } from "./restChoices";
import { deriveStats, type Carried } from "./rules";
import { autoChoice, hero, levelTo } from "./testing";
import type { Item } from "./items";

const fighter = hero("fighter", {
  classSkills: ["perception", "survival"],
  classChoices: { fightingStyle: "defense" },
  weaponMasteries: ["longsword", "greatsword", "longbow"],
});

/** Fighter at level 3, then level 4 with this feat: the errors checkLevelUp finds, and the build after. */
function withFeat(feat: LevelFeatPick, build = fighter) {
  const { levels } = levelTo(build, 3, "champion");
  const choice: LevelUp = { ...autoChoice(build, levels, "champion"), feat };
  return { errors: checkLevelUp(effectiveInput(build, levels), choice), eff: effectiveInput(build, [...levels, choice]), levels: [...levels, choice] };
}

const item = (id: string, name: string, equipped = false): Item => ({ id, name, qty: 1, ...(equipped ? { equipped } : {}) });
/** Weapons of every kind, Plate Armor and a Shield, for attack notes. */
const kit: Carried = {
  gold: 0,
  items: [
    item("plate-armor", "Plate Armor", true),
    item("shield", "Shield", true),
    item("greatsword", "Greatsword"),
    item("flail", "Flail"),
    item("rapier", "Rapier"),
    item("quarterstaff", "Quarterstaff"),
    item("longbow", "Longbow"),
    item("hand-crossbow", "Hand Crossbow"),
    { id: "arrows", name: "Arrows", qty: 20 },
  ],
};

/** Sample picks for feats that ask for them (used when testing every feat has an effect). */
const SAMPLE: Record<string, Partial<LevelFeatPick>> = {
  "keen-mind": { skills: ["arcana"] },
  observant: { expertise: ["perception"] },
  "skill-expert": { skills: ["stealth"], expertise: ["perception"] },
  "boon-of-skill": { expertise: ["athletics"] },
  "elemental-adept": { damageTypes: ["Fire"] },
  "boon-of-energy-resistance": { damageTypes: ["Fire", "Cold"] },
  "fey-touched": { spells: ["bless"] },
  "shadow-touched": { spells: ["silent-image"] },
  "ritual-caster": { spells: ["detect-magic", "comprehend-languages"] },
  "weapon-master": { weapon: "rapier" },
};

describe("General feats and Epic Boons", () => {
  it("are all here, with unique ids", () => {
    expect(GENERAL_FEATS.map((f) => f.id)).toEqual(
      expect.arrayContaining(["actor", "athlete", "charger", "chef", "crossbow-expert", "crusher", "defensive-duelist", "dual-wielder", "durable", "elemental-adept", "fey-touched", "grappler", "great-weapon-master", "heavily-armored", "heavy-armor-master", "inspiring-leader", "keen-mind", "lightly-armored", "mage-slayer", "martial-weapon-training", "medium-armor-master", "moderately-armored", "mounted-combatant", "observant", "piercer", "poisoner", "polearm-master", "resilient", "ritual-caster", "sentinel", "shadow-touched", "sharpshooter", "shield-master", "skill-expert", "skulker", "slasher", "speedy", "spell-sniper", "telekinetic", "telepathic", "war-caster", "weapon-master"]),
    );
    expect(EPIC_BOONS).toHaveLength(12);
    const ids = [...FEATS, ...GENERAL_FEATS, ...EPIC_BOONS].map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of [...GENERAL_FEATS, ...EPIC_BOONS]) expect(f.asi, f.id).toBeDefined();
  });

  it("each one changes something on the sheet", () => {
    const { levels } = levelTo(fighter, 3, "champion");
    const sheet = (feat: LevelFeatPick) => {
      const s = deriveStats(effectiveInput(fighter, [...levels, { ...autoChoice(fighter, levels, "champion"), feat }]), 4, kit);
      return JSON.stringify({ ...s, scores: undefined, modifiers: undefined, feats: undefined, breakdown: undefined });
    };
    // The same +1 Charisma with a feat that does nothing else.
    const base = sheet({ id: "ability-score-improvement", asi: { cha: 1 } });
    // A Fighter already has every armor and weapon: those feats are checked with a Wizard below.
    // Medium Armor Master needs Medium armor and Dexterity 16 (its own test).
    const training = ["heavily-armored", "lightly-armored", "moderately-armored", "martial-weapon-training", "medium-armor-master"];
    for (const f of [...GENERAL_FEATS, ...EPIC_BOONS].filter((x) => x.id !== "ability-score-improvement" && !training.includes(x.id))) {
      expect(sheet({ id: f.id, asi: { cha: 1 }, ...SAMPLE[f.id] }), f.id).not.toBe(base);
    }
    const wizard = hero("wizard", { classSkills: ["arcana", "history"], spells: { cantrips: ["fire-bolt", "light", "mage-hand"], spellbook: ["magic-missile", "shield", "sleep", "detect-magic", "mage-armor", "find-familiar"], prepared: ["magic-missile", "shield", "sleep", "mage-armor"] } });
    const trained = (id: string) => deriveStats(effectiveInput(wizard, [{ classId: "wizard", feat: { id, asi: { str: 1 } } }]), 2);
    expect(trained("lightly-armored").armorTraining).toEqual(["Light", "Shields"]);
    expect(trained("moderately-armored").armorTraining).toEqual(["Medium"]);
    expect(trained("heavily-armored").armorTraining).toEqual(["Heavy"]);
    expect(trained("martial-weapon-training").weaponProficiencies).toContain("Martial");
  });

  it("follows prerequisites: scores, armor training and spellcasting", () => {
    const { levels } = levelTo(fighter, 3, "champion");
    const plan = levelUpPlan(effectiveInput(fighter, levels))!;
    const ids = featOptions(effectiveInput(fighter, levels), plan).map((f) => f.id);
    // Fighter: Str 17, Dex 13, Cha 10, every armor, no spellcasting.
    expect(ids).toEqual(expect.arrayContaining(["great-weapon-master", "heavy-armor-master", "shield-master", "sharpshooter"]));
    expect(ids).not.toContain("actor");
    expect(ids).not.toContain("war-caster");
    expect(ids).not.toContain("keen-mind");
    // A Wizard has no armor training: no Moderately Armored or Heavy Armor Master.
    const wizard = hero("wizard", { classSkills: ["arcana", "history"], spells: { cantrips: ["fire-bolt", "light", "mage-hand"], spellbook: ["magic-missile", "shield", "sleep", "detect-magic", "mage-armor", "find-familiar"], prepared: ["magic-missile", "shield", "sleep", "mage-armor"] } });
    const w = levelTo(wizard, 3, "evoker");
    const wIds = featOptions(w.eff, levelUpPlan(w.eff)!).map((f) => f.id);
    expect(wIds).toContain("lightly-armored");
    expect(wIds).toContain("war-caster");
    expect(wIds).not.toContain("moderately-armored");
    expect(wIds).not.toContain("heavy-armor-master");
  });

  it("Resilient needs a save you aren't proficient in, and gives it", () => {
    expect(withFeat({ id: "resilient", asi: { str: 1 } }).errors.join()).toMatch(/Resilient/);
    const { errors, eff } = withFeat({ id: "resilient", asi: { wis: 1 } });
    expect(errors).toEqual([]);
    expect(deriveStats(eff, 4).savingThrows.wis.proficient).toBe(true);
  });

  it("Speedy and Athlete: Speed, Climb Speed, standing up", () => {
    const { errors, eff } = withFeat({ id: "speedy", asi: { con: 1 } });
    expect(errors).toEqual([]);
    const s = deriveStats(eff, 4);
    expect(s.speed).toBe(40);
    expect(s.breakdown.speed.find((p) => p.label === "Speedy")?.value).toBe(10);
    const a = deriveStats(withFeat({ id: "athlete", asi: { str: 1 } }).eff, 4);
    expect(a.movement.join()).toMatch(/Climb Speed equal to your Speed/);
  });

  it("Keen Mind and Skill Expert: proficiency or Expertise, checked", () => {
    expect(withFeat({ id: "keen-mind", asi: { int: 1 }, skills: ["arcana"] }).errors).toEqual(["You don't qualify for that feat (or already have it)."]);
    const smart = hero("fighter", { classSkills: ["perception", "survival"], classChoices: { fightingStyle: "defense" }, weaponMasteries: ["longsword", "greatsword", "longbow"], baseScores: { str: 15, dex: 13, con: 14, int: 12, wis: 12, cha: 8 }, backgroundBonus: { mode: "2-1", plus2: "str", plus1: "int" } });
    expect(withFeat({ id: "keen-mind", asi: { int: 1 }, skills: ["arcana"] }, smart).errors, String(withFeat({ id: "keen-mind", asi: { int: 1 }, skills: ["arcana"] }, smart).errors)).toEqual([]);
    expect(withFeat({ id: "keen-mind", asi: { int: 1 }, expertise: ["arcana"] }, smart).errors.join()).toMatch(/Expertise/);
    const { errors, eff } = withFeat({ id: "skill-expert", asi: { cha: 1 }, skills: ["stealth"], expertise: ["perception"] });
    expect(errors).toEqual([]);
    const s = deriveStats(eff, 4);
    expect(s.skills.stealth.proficient).toBe(true);
    expect(s.skills.perception.expertise).toBe(true);
  });

  it("Elemental Adept and Boon of Energy Resistance: damage types", () => {
    const wizard = hero("wizard", { classSkills: ["arcana", "history"], spells: { cantrips: ["fire-bolt", "light", "mage-hand"], spellbook: ["magic-missile", "shield", "sleep", "detect-magic", "mage-armor", "find-familiar"], prepared: ["magic-missile", "shield", "sleep", "mage-armor"] } });
    const { levels } = levelTo(wizard, 3, "evoker");
    const choice = { ...autoChoice(wizard, levels, "evoker"), feat: { id: "elemental-adept", asi: { int: 1 }, damageTypes: ["Necrotic"] } };
    expect(checkLevelUp(effectiveInput(wizard, levels), choice).join()).toMatch(/Elemental Adept/);
    choice.feat.damageTypes = ["Fire"];
    expect(checkLevelUp(effectiveInput(wizard, levels), choice)).toEqual([]);
    expect(deriveStats(effectiveInput(wizard, [...levels, choice]), 4).defenses.join()).toMatch(/Fire damage ignores Resistance/);

    const eff = effectiveInput(fighter, [{ classId: "fighter", feat: { id: "boon-of-energy-resistance", asi: { str: 1 }, damageTypes: ["Fire", "Cold"] } }]);
    expect(deriveStats(eff, 19).defenses).toContain("Resistance: Fire, Cold");
    // They change after a Long Rest.
    const opts = restOptions(eff, "long", [], 19);
    expect(opts.choices.map((c) => c.id)).toContain("feat-boon-of-energy-resistance");
    expect(checkRestChange(eff, 19, "long", [], { picks: { "feat-boon-of-energy-resistance": ["Fire", "Psychic"] } })).toBeNull();
    const changed = effectiveInput(fighter, [{ classId: "fighter", feat: { id: "boon-of-energy-resistance", asi: { str: 1 }, damageTypes: ["Fire", "Cold"] } }], { picks: { "feat-boon-of-energy-resistance": ["Fire", "Psychic"] } });
    expect(deriveStats(changed, 19).defenses).toContain("Resistance: Fire, Psychic");
  });

  it("Fey-Touched and Ritual Caster: spells, with free casts", () => {
    const { errors, eff } = withFeat({ id: "fey-touched", asi: { wis: 1 }, spells: ["cure-wounds"] });
    expect(errors.join()).toMatch(/Divination or Enchantment/);
    const ok = withFeat({ id: "fey-touched", asi: { wis: 1 }, spells: ["command"] });
    expect(ok.errors).toEqual([]);
    const s = deriveStats(ok.eff, 4);
    expect(s.featureSpells.find((g) => g.title === "Fey-Touched")?.spells).toEqual(["misty-step", "command"]);
    expect(s.otherCasting.find((c) => c.label === "Fey-Touched")?.ability).toBe("wis");
    expect(s.resources.find((r) => r.name === "Misty Step (free)")).toMatchObject({ uses: 1, reset: "long" });
    expect(deriveStats(eff, 4).feats).toContain("fey-touched");

    // Ritual Caster: Proficiency Bonus (2) spells at level 4, one more at level 5.
    const smart = hero("fighter", { classSkills: ["perception", "survival"], classChoices: { fightingStyle: "defense" }, weaponMasteries: ["longsword", "greatsword", "longbow"], baseScores: { str: 15, dex: 13, con: 14, int: 12, wis: 12, cha: 8 }, backgroundBonus: { mode: "2-1", plus2: "str", plus1: "int" } });
    expect(withFeat({ id: "ritual-caster", asi: { int: 1 }, spells: ["detect-magic"] }, smart).errors.join()).toMatch(/choose 2/);
    const rc = withFeat({ id: "ritual-caster", asi: { int: 1 }, spells: ["detect-magic", "comprehend-languages"] }, smart);
    expect(rc.errors).toEqual([]);
    const plan5 = levelUpPlan(rc.eff)!;
    expect(plan5.ritualSpell).toBe(true);
    const five: LevelUp = { ...autoChoice(smart, rc.levels, "champion"), ritualSpell: "detect-magic" };
    expect(checkLevelUp(rc.eff, five).join()).toMatch(/Ritual Caster/);
    five.ritualSpell = "find-familiar";
    expect(checkLevelUp(rc.eff, five)).toEqual([]);
    expect(deriveStats(effectiveInput(smart, [...rc.levels, five]), 5).featureSpells.find((g) => g.title === "Ritual Caster")?.spells).toEqual(["detect-magic", "comprehend-languages", "find-familiar"]);
  });

  it("Weapon Master gives a mastery, and Medium Armor Master raises the Dexterity cap", () => {
    const { errors, eff } = withFeat({ id: "weapon-master", asi: { dex: 1 }, weapon: "rapier" });
    expect(errors).toEqual([]);
    expect(deriveStats(eff, 4, kit).attacks.find((a) => a.name === "Rapier")?.mastery).toBe("Vex");

    const nimble = hero("fighter", { classSkills: ["perception", "survival"], classChoices: { fightingStyle: "defense" }, weaponMasteries: ["longsword", "greatsword", "longbow"], baseScores: { str: 13, dex: 15, con: 14, int: 8, wis: 12, cha: 10 }, backgroundBonus: { mode: "2-1", plus2: "dex", plus1: "con" } });
    const half: Carried = { gold: 0, items: [item("half-plate-armor", "Half Plate Armor", true)] };
    const before = deriveStats(levelTo(nimble, 4, "champion").eff, 4, half);
    const after = deriveStats(withFeat({ id: "medium-armor-master", asi: { str: 1 } }, nimble).eff, 4, half);
    // Dex 17 (+3): Half Plate 15 + 2 normally, + 3 with the feat; Defense +1 both times.
    expect(after.armorClass - before.armorClass).toBe(1);
  });

  it("Boon of Fortitude adds 40 HP; Heavy Armor Master reduces attack damage in Heavy armor", () => {
    const eff = effectiveInput(fighter, [{ classId: "fighter", feat: { id: "boon-of-fortitude", asi: { con: 1 } } }]);
    const plain = effectiveInput(fighter, [{ classId: "fighter", feat: { id: "ability-score-improvement", asi: { con: 1 } } }]);
    expect(deriveStats(eff, 2).maxHp - deriveStats(plain, 2).maxHp).toBe(40);
    expect(deriveStats(eff, 2).breakdown.maxHp.find((p) => p.label === "Boon of Fortitude")?.value).toBe(40);

    const ham = withFeat({ id: "heavy-armor-master", asi: { str: 1 } }).eff;
    const s = deriveStats(ham, 4, kit);
    expect(s.damageReduction).toMatchObject({ amount: 2 });
    expect(reduceDamage(9, "Slashing", s.damageReduction)).toBe(7);
    expect(reduceDamage(9, "Fire", s.damageReduction)).toBe(9);
    expect(deriveStats(ham, 4, { gold: 0, items: [] }).damageReduction).toBeUndefined();
  });

  it("attack notes go to the right weapons", () => {
    const pick = (id: string) => deriveStats(effectiveInput(fighter, [{ classId: "fighter", feat: { id, asi: { str: 1 } } }]), 2, kit).attacks;
    const notes = (attacks: ReturnType<typeof pick>, name: string) => attacks.find((a) => a.name === name)!.notes.join(" ");
    const gwm = pick("great-weapon-master");
    expect(notes(gwm, "Greatsword")).toMatch(/Great Weapon Master: \+2 damage/);
    expect(notes(gwm, "Rapier")).not.toMatch(/Great Weapon Master/);
    const crusher = pick("crusher");
    expect(notes(crusher, "Flail")).toMatch(/Crusher/);
    expect(notes(crusher, "Greatsword")).not.toMatch(/Crusher/);
    expect(notes(crusher, "Unarmed Strike")).toMatch(/Crusher/);
    expect(notes(pick("sharpshooter"), "Longbow")).toMatch(/Sharpshooter/);
    expect(notes(pick("sharpshooter"), "Greatsword")).not.toMatch(/Sharpshooter/);
    expect(notes(pick("polearm-master"), "Quarterstaff")).toMatch(/Polearm Master/);
    expect(notes(pick("polearm-master"), "Greatsword")).not.toMatch(/Polearm Master/);
    expect(notes(pick("crossbow-expert"), "Hand Crossbow")).toMatch(/Crossbow Expert/);
    expect(pick("poisoner").find((a) => a.name === "Poisoned weapon")).toMatchObject({ damage: "2d8 Poison", save: { ability: "con" } });
  });
});

describe("Initiative and 0 HP", () => {
  const p = (used: Record<string, number>): PlayState => ({ ...emptyPlay(), used });
  const fate = { name: "Improve Fate", value: "", source: "Boon of Fate", uses: 1, reset: "short" as const, onInitiative: { target: "Improve Fate", upTo: 1 } };

  it("Boon of Fate and Superior Inspiration come back when you roll Initiative", () => {
    expect(rollInitiative(p({ "Improve Fate": 1 }), [fate]).used["Improve Fate"]).toBe(0);
    const bi = { name: "Bardic Inspiration", value: "", source: "Bard", uses: 5, reset: "short" as const };
    const sup = { name: "Superior Inspiration", value: "", source: "Bard", onInitiative: { target: "Bardic Inspiration", upTo: 2 } };
    expect(initiativeRegains(p({ "Bardic Inspiration": 5 }), [bi, sup]).used["Bardic Inspiration"]).toBe(3);
    // With 3 left there's nothing to regain.
    expect(initiativeRegains(p({ "Bardic Inspiration": 2 }), [bi, sup]).used["Bardic Inspiration"]).toBe(2);
  });

  it("Uncanny Metabolism is optional, heals, and stops Perfect Focus", () => {
    const focus = { name: "Focus Points", value: "", source: "Monk", uses: 15, reset: "short" as const, pool: true };
    const uncanny = { name: "Uncanny Metabolism", value: "", source: "Monk", uses: 1, reset: "long" as const, onInitiative: { target: "Focus Points", upTo: "all" as const, optional: true, heal: { dice: "1d10", bonus: 15 } } };
    const perfect = { name: "Perfect Focus", value: "", source: "Monk", onInitiative: { target: "Focus Points", upTo: 4, unless: "Uncanny Metabolism" } };
    const all = [focus, uncanny, perfect];
    const tired = { ...p({ "Focus Points": 15 }), hp: 10 };
    expect(rollInitiative(tired, all).used["Focus Points"]).toBe(11);
    const used = rollInitiative(tired, all, { use: ["Uncanny Metabolism"], healing: 20, maxHp: 100 });
    expect(used.used).toMatchObject({ "Focus Points": 0, "Uncanny Metabolism": 1 });
    expect(used.hp).toBe(30);
  });

  it("Last Stand and Relentless Endurance work right after dropping to 0", () => {
    const last = { name: "Last Stand", value: "", source: "Boon of Recovery", uses: 1, reset: "long" as const, atZeroHp: { halfMax: true } };
    const down = { ...emptyPlay(), hp: 0 };
    expect(endure(down, last, 100)).toMatchObject({ hp: 51, used: { "Last Stand": 1 } });
    expect(endure({ ...down, deathSaves: { successes: 1, failures: 0 } }, last, 100).hp).toBe(0);
    expect(endure(spend(down, "Last Stand", 1), last, 100).hp).toBe(0);
    expect(getFeat("boon-of-recovery")).toBeDefined();
  });
});

describe("species traits from the book", () => {
  it("Breath Weapon grows with level; Large Form and Draconic Flight are tracked", () => {
    const dragon = hero("fighter", { speciesId: "dragonborn", speciesOption: "red", classSkills: ["perception", "survival"], classChoices: { fightingStyle: "defense" }, weaponMasteries: ["longsword", "greatsword", "longbow"], languages: ["Draconic", "Giant"] });
    const { eff } = levelTo(dragon, 5, "champion");
    const s = deriveStats(eff, 5);
    expect(s.resources.find((r) => r.name === "Breath Weapon")?.value).toMatch(/2d10/);
    expect(s.resources.find((r) => r.name === "Draconic Flight")).toMatchObject({ uses: 1, reset: "long" });
    const goliath = hero("fighter", { speciesId: "goliath", speciesOption: "stone", classSkills: ["perception", "survival"], classChoices: { fightingStyle: "defense" }, weaponMasteries: ["longsword", "greatsword", "longbow"], languages: ["Giant", "Dwarvish"] });
    const g = deriveStats(levelTo(goliath, 5, "champion").eff, 5);
    expect(g.resources.find((r) => r.name === "Large Form")).toMatchObject({ uses: 1 });
    expect(g.defenses).toContain("Advantage on saves to end Grappled");
  });
});


describe("ability scores changed during play", () => {
  it("a drain lowers every number that uses the score; a set score counts only if higher", () => {
    const base = deriveStats(fighter, 1);
    const drained = deriveStats(fighter, 1, undefined, { change: { str: -4 } });
    expect(drained.scores.str).toBe(base.scores.str - 4);
    expect(drained.savingThrows.str.mod).toBe(base.savingThrows.str.mod - 2);
    expect(deriveStats(fighter, 1, undefined, { set: { str: 21 } }).modifiers.str).toBe(5);
    expect(deriveStats(fighter, 1, undefined, { set: { str: 3 } }).scores.str).toBe(base.scores.str);
  });
});

describe("magic items from the SRD", () => {
  it("are all there, and worn score items set the score", async () => {
    const { MAGIC_ITEMS } = await import("../rules/magicItemsSrd");
    expect(MAGIC_ITEMS.length).toBeGreaterThan(200);
    expect(MAGIC_ITEMS.find((i) => i.id === "ring-of-protection")).toMatchObject({ ac: 1, saves: 1, attune: true });
    const amulet = MAGIC_ITEMS.find((i) => i.id === "amulet-of-health")!;
    expect(amulet.setScore).toEqual({ ability: "con", value: 19 });
    const worn = { gold: 0, items: [{ name: amulet.name, qty: 1, setScore: amulet.setScore, attune: true, attuned: true, equipped: true }] };
    expect(deriveStats(fighter, 1, worn).scores.con).toBe(19);
    expect(deriveStats(fighter, 1, { gold: 0, items: [{ ...worn.items[0], attuned: false }] }).scores.con).toBe(15);
  });
});
