import { describe, expect, it } from "vitest";
import { CLASS_CHOICES, getCreature } from "../rules";
import { effectiveInput, picksOf, type LevelUp } from "./advancement";
import { checkFill, familiarInfo, owedChoices, primalCompanion, shapedCreature, wildShapeInfo } from "./companions";
import { optionsFor } from "./levelUp";
import { emptyPlay, enterWildShape, longRest, takeDamage } from "./play";
import { checkRestChange, doneKeys, restOptions } from "./restChoices";
import { hero, levelTo } from "./testing";
import { rollSurge, surgeRow } from "./wildMagic";

const druid = hero("druid", {
  baseScores: { str: 8, dex: 14, con: 13, int: 10, wis: 15, cha: 12 },
  backgroundBonus: { mode: "2-1", plus2: "con", plus1: "dex" },
  classSkills: ["nature", "perception"],
  classChoices: { primalOrder: "warden" },
  spells: { cantrips: ["druidcraft", "produce-flame"], prepared: ["cure-wounds", "faerie-fire", "thunderwave", "entangle"] },
});
const forms = CLASS_CHOICES.druid!.find((c) => c.id === "wild-shape-forms")!;
const ids = (level: number, sub?: string) => optionsFor(forms, level, [], "druid", undefined, sub).map((o) => o.id);

describe("Wild Shape forms", () => {
  it("follow the CR and Fly Speed limits by level", () => {
    expect(ids(2)).toEqual(expect.arrayContaining(["wolf", "cat", "riding-horse"]));
    expect(ids(2)).not.toContain("black-bear"); // CR 1/2
    expect(ids(2)).not.toContain("hawk"); // Fly Speed
    expect(ids(4)).toContain("black-bear");
    expect(ids(4)).not.toContain("brown-bear"); // CR 1
    expect(ids(8)).toEqual(expect.arrayContaining(["brown-bear", "hawk", "giant-bat"]));
    expect(ids(20)).not.toContain("polar-bear"); // CR 2: Moon only
  });

  it("Circle of the Moon: CR up to level ÷ 3, Fly Speed still at 8", () => {
    expect(ids(3, "moon")).toEqual(expect.arrayContaining(["brown-bear", "black-bear"]));
    expect(ids(3, "moon")).not.toContain("giant-bat");
    expect(ids(6, "moon")).toContain("polar-bear");
    expect(ids(8, "moon")).not.toContain("giant-ape"); // CR 7
    expect(ids(15, "moon")).toContain("triceratops"); // CR 5
    expect(ids(18, "moon")).toContain("mammoth"); // CR 6
    expect(ids(20, "moon")).not.toContain("giant-ape"); // CR 7: never
  });

  it("are picked when leveling: 4, then 6, then 8", () => {
    expect(picksOf(levelTo(druid, 2, "land").eff, "wild-shape-forms")).toHaveLength(4);
    expect(picksOf(levelTo(druid, 4, "land").eff, "wild-shape-forms")).toHaveLength(6);
    const moon = levelTo(druid, 9, "moon").eff;
    expect(picksOf(moon, "wild-shape-forms")).toHaveLength(8);
    const info = wildShapeInfo(moon, 3, 9)!;
    expect(info).toMatchObject({ moon: true, tempHp: 27, moonAc: 16, maxCr: "3", fly: true, hours: 4, moonConSave: true });
    expect(info.forms).toHaveLength(8);
  });

  it("swap one form after a Long Rest, once", () => {
    const { eff } = levelTo(druid, 4, "land");
    const now = picksOf(eff, "wild-shape-forms");
    const spare = ids(4).find((id) => !now.includes(id))!;
    const spare2 = ids(4).filter((id) => !now.includes(id))[1];
    expect(checkRestChange(eff, 4, undefined, [], { picks: { "wild-shape-forms": [spare, ...now.slice(1)] } })).toMatch(/after a rest/);
    expect(checkRestChange(eff, 4, "long", [], { picks: { "wild-shape-forms": [spare, ...now.slice(1)] } })).toBeNull();
    expect(checkRestChange(eff, 4, "long", [], { picks: { "wild-shape-forms": [spare, spare2, ...now.slice(2)] } })).toMatch(/only one/);
    expect(doneKeys(eff, { picks: { "wild-shape-forms": [spare, ...now.slice(1)] } })).toEqual(["choice:wild-shape-forms"]);
    expect(restOptions(eff, "long", ["choice:wild-shape-forms"], 4).choices.some((c) => c.id === "wild-shape-forms")).toBe(false);
  });

  it("an older druid without forms can fill them in, keeping what's there", () => {
    const { levels } = levelTo(druid, 4, "land");
    const old: LevelUp[] = levels.map((l) => ({ ...l, picks: Object.fromEntries(Object.entries(l.picks ?? {}).filter(([k]) => k !== "wild-shape-forms")) }));
    const eff = effectiveInput(druid, old);
    const owed = owedChoices(eff, 4);
    expect(owed.map((o) => [o.def.id, o.owed])).toEqual([["wild-shape-forms", 6]]);
    expect(checkFill(eff, 4, "wild-shape-forms", ["wolf", "cat"])).toBeNull();
    expect(checkFill(eff, 4, "wild-shape-forms", ["wolf", "brown-bear"])).toMatch(/qualify/);
    const some = effectiveInput(druid, old, { picks: { "wild-shape-forms": ["wolf", "cat"] } });
    expect(owedChoices(some, 4)[0].owed).toBe(4);
    expect(checkFill(some, 4, "wild-shape-forms", ["cat", "wolf", "rat"])).toMatch(/keep/);
    expect(checkFill(some, 4, "wild-shape-forms", ["wolf", "cat", "rat"])).toBeNull();
    expect(owedChoices(levelTo(druid, 4, "land").eff, 4)).toEqual([]);
  });

  it("taking a form spends a use and gives Temporary HP; 0 HP ends it", () => {
    let p = enterWildShape(emptyPlay(), "wolf", "Wild Shape", 2, 5);
    expect(p).toMatchObject({ wildShape: "wolf", tempHp: 5, used: { "Wild Shape": 1 } });
    p = enterWildShape({ ...p, tempHp: 9 }, "cat", "Wild Shape", 2, 5);
    expect(p).toMatchObject({ wildShape: "cat", tempHp: 9, used: { "Wild Shape": 2 } });
    expect(enterWildShape(p, "wolf", "Wild Shape", 2, 5)).toBe(p);
    expect(takeDamage(p, 100, 20).wildShape).toBeUndefined();
  });

  it("the form keeps your Int, Wis and Cha; Moon AC when higher", () => {
    const wolf = getCreature("wolf")!;
    const shaped = shapedCreature(wolf, { str: 8, dex: 14, con: 14, int: 10, wis: 17, cha: 12 }, 16);
    expect(shaped.scores).toMatchObject({ str: wolf.scores.str, int: 10, wis: 17, cha: 12 });
    expect(shaped.ac).toBe(16);
    expect(shapedCreature(wolf, shaped.scores, null).ac).toBe(wolf.ac);
  });
});

describe("Familiars", () => {
  it("come from Find Familiar, Wild Companion or Pact of the Chain", () => {
    expect(familiarInfo(effectiveInput(druid, []), 1)).toBeNull();
    const two = familiarInfo(levelTo(druid, 2, "land").eff, 2)!;
    expect(two).toMatchObject({ sources: ["Wild Companion"], druidOnly: true, chain: false });
    expect(two.forms.every((c) => c.cr === 0 && c.type.startsWith("Beast"))).toBe(true);
    expect(two.forms.map((c) => c.id)).toEqual(expect.arrayContaining(["cat", "owl", "raven", "bat"]));
  });

  it("a Wild Companion leaves at the next Long Rest; a Find Familiar one stays", () => {
    const p = { ...emptyPlay(), familiar: { form: "owl", type: "Fey" as const, wildCompanion: true } };
    expect(longRest(p, 10).familiar).toBeUndefined();
    expect(longRest({ ...p, familiar: { form: "owl", type: "Fiend" } }, 10).familiar).toEqual({ form: "owl", type: "Fiend" });
  });
});

describe("Primal Companion", () => {
  it("scales with the Ranger", () => {
    const land = primalCompanion("land", 5, 2, 3, 5, 13);
    expect(land).toMatchObject({ ac: 15, hp: 30, hpDice: "5d8", size: "Medium", speed: "40 ft., Climb 40 ft." });
    expect(land.actions![0].text).toMatch(/\+5, reach 5 ft\. Hit: 1d8 \+ 4/);
    const sky = primalCompanion("sky", 11, 3, 4, 7, 15);
    expect(sky).toMatchObject({ ac: 16, hp: 48, hpDice: "11d6", size: "Small" });
    expect(sky.traits!.map((t) => t.name)).toEqual(["Flyby", "Primal Bond", "Exceptional Training", "Bestial Fury"]);
    expect(primalCompanion("sea", 3, 2, 2, 4, 12).actions![0].text).toMatch(/escape DC 12/);
  });
});

describe("Wild Magic Surge", () => {
  it("names the table row", () => {
    expect([1, 4, 5, 64, 97, 100].map(surgeRow)).toEqual(["01–04", "01–04", "05–08", "61–64", "97–00", "97–00"]);
  });

  it("surges on a 20, or automatically after Tides of Chaos", () => {
    const rolls = (...xs: number[]) => () => xs.shift()!;
    expect(rollSurge(rolls(19), { tidesSpent: false, controlled: false })).toEqual({ d20: 19, d100: [] });
    expect(rollSurge(rolls(20, 42), { tidesSpent: false, controlled: false })).toEqual({ d20: 20, cause: "twenty", d100: [42] });
    expect(rollSurge(rolls(7, 88), { tidesSpent: true, controlled: true })).toEqual({ cause: "tides", d100: [7, 88] });
  });
});
