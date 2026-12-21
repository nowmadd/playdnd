// Rules found wrong or missing in the class check: each has a test here.

import { describe, expect, it } from "vitest";
import { CLASS_CHOICES } from "../rules";
import { effectiveInput, type LevelUp } from "./advancement";
import { CHAIN_FORMS } from "./companions";
import { cantripsNow, checkLevelUp, neededPicks, optionsFor } from "./levelUp";
import { emptyPlay, longRest, shortRest } from "./play";
import { deriveStats, sumParts } from "./rules";
import type { CharacterInput } from "./schema";
import { hero } from "./testing";

const even = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 16 };
const build = (classId: string, level: number, sub: string, extra: Partial<CharacterInput> = {}, picks: Record<string, string[]> = {}) => {
  const levels: LevelUp[] = Array.from({ length: level - 1 }, (_, i) => ({ classId, ...(i === 1 ? { subclass: sub } : {}), ...(i === 0 ? { picks } : {}) }));
  return effectiveInput(hero(classId, { baseScores: even, ...extra }), levels);
};
const stats = (...a: Parameters<typeof build>) => deriveStats(build(...a), a[1]);
const lock = { classChoices: { invocation: "pact-of-the-tome" }, spells: { cantrips: ["eldritch-blast", "mage-hand"], prepared: ["hex", "charm-person"] }, tomeSpells: { cantrips: ["fire-bolt", "sacred-flame", "light"], rituals: [] } };
const inv = CLASS_CHOICES.warlock.find((c) => c.id === "invocations")!;

describe("Warlock", () => {
  it("lists Eldritch Mind once, also when taken later", () => {
    for (const s of [stats("warlock", 2, "fiend", { classChoices: { invocation: "eldritch-mind" } }), stats("warlock", 2, "fiend", {}, { invocations: ["eldritch-mind"] })]) {
      expect(s.defenses.filter((d) => /Concentration/.test(d))).toHaveLength(1);
    }
  });

  it("shows Mage Armor's AC for Armor of Shadows taken after level 1", () => {
    const bare = { equipment: { classKit: 1, background: "gold" as const } };
    expect(stats("warlock", 2, "fiend", bare, { invocations: ["armor-of-shadows"] }).armorNotes.some((n) => n.startsWith("Mage Armor"))).toBe(true);
  });

  it("uses Charisma and proficiency for a pact weapon, only in melee", () => {
    const s = stats("warlock", 2, "fiend", {}, { invocations: ["pact-of-the-blade"] });
    const sickle = s.attacks.find((a) => a.name === "Sickle")!;
    expect(sickle.hitParts).toContainEqual({ label: "Charisma (pact weapon)", value: 3 });
    expect(sumParts(sickle.hitParts!)).toBe(sickle.attack);
    expect(sickle.attack).toBe(5);
    expect(sickle.notes.filter((n) => /pact weapon/i.test(n))).toHaveLength(1);
    expect(s.attacks.find((a) => a.name === "Unarmed Strike")!.notes.some((n) => /pact weapon/i.test(n))).toBe(false);
  });

  it("counts Book of Shadows cantrips as Warlock spells", () => {
    const s = stats("warlock", 6, "celestial", lock, { invocations: ["agonizing-blast:fire-bolt"] });
    const bolt = s.attacks.find((a) => a.name === "Fire Bolt")!;
    expect(bolt.damageParts!.map((p) => p.label)).toEqual(expect.arrayContaining(["Agonizing Blast", "Radiant Soul"]));
  });

  it("offers Agonizing Blast for every damaging Warlock cantrip the character has", () => {
    const eff = build("warlock", 2, "celestial", lock);
    const now = cantripsNow(eff, { swaps: { cantrip: ["eldritch-blast", "chill-touch"] } }, 3, "celestial");
    expect(now).toEqual(expect.arrayContaining(["sacred-flame", "fire-bolt", "chill-touch"]));
    expect(now).not.toContain("eldritch-blast");
    const ids = optionsFor(inv, 3, [], "warlock", now, "celestial").map((o) => o.id);
    expect(ids).toEqual(expect.arrayContaining(["agonizing-blast:sacred-flame", "repelling-blast:fire-bolt"]));
    expect(ids).not.toContain("repelling-blast:sacred-flame");
  });

  it("won't swap out an Invocation another one needs", () => {
    expect([...neededPicks(inv, ["pact-of-the-blade", "thirsting-blade"])]).toEqual(["pact-of-the-blade"]);
    const eff = build("warlock", 5, "fiend", {}, { invocations: ["pact-of-the-blade", "thirsting-blade"] });
    const errors = checkLevelUp(eff, { classId: "warlock", swaps: { invocations: ["pact-of-the-blade", "eldritch-mind"] } });
    expect(errors.some((e) => /can't be replaced while another pick needs it/.test(e))).toBe(true);
    const fine = checkLevelUp(eff, { classId: "warlock", swaps: { invocations: ["thirsting-blade", "eldritch-mind"] } });
    expect(fine.some((e) => /can't be replaced|replace one pick/.test(e))).toBe(false);
  });

  it("offers the Sphinx of Wonder to Pact of the Chain", () => expect(CHAIN_FORMS.map((c) => c.id)).toContain("sphinx-of-wonder"));
});

describe("rests", () => {
  it("Tireless lowers Exhaustion on a Short Rest", () => {
    const { rest } = stats("ranger", 10, "hunter");
    expect(shortRest({ ...emptyPlay(), exhaustion: 2 }, [], 50, 0, 0, rest).exhaustion).toBe(1);
    expect(shortRest({ ...emptyPlay(), exhaustion: 2 }, [], 50, 0, 0, stats("ranger", 9, "hunter").rest).exhaustion).toBe(2);
  });

  it("Celestial Resilience gives Temporary HP after either rest and keeps the higher", () => {
    const { rest } = stats("warlock", 10, "celestial");
    expect(rest.tempHp).toBe(13);
    expect(shortRest(emptyPlay(), [], 50, 0, 0, rest).tempHp).toBe(13);
    expect(shortRest({ ...emptyPlay(), tempHp: 20 }, [], 50, 0, 0, rest).tempHp).toBe(20);
    expect(longRest({ ...emptyPlay(), tempHp: 20 }, 50, { tempHp: rest.tempHp }).tempHp).toBe(13);
  });
});

describe("attack notes", () => {
  const notes = (s: ReturnType<typeof stats>, name: string) => s.attacks.find((a) => a.name === name)!.notes.join(" ");

  it("shows the Rage bonus on Strength attacks only", () => {
    const s = stats("barbarian", 3, "berserker");
    expect(notes(s, "Unarmed Strike")).toContain("While raging: +2 damage");
    expect(notes(s, "Greataxe")).toContain("While raging: +2 damage");
  });

  it("shows Radiant Strikes and Improved Critical on Unarmed Strikes", () => {
    expect(notes(stats("paladin", 11, "devotion"), "Unarmed Strike")).toContain("Radiant Strikes");
    expect(notes(stats("fighter", 3, "champion"), "Unarmed Strike")).toContain("Critical Hit on 19–20");
  });

  it("gives the Grapple and Shove save DC, with Dexterity for Monks", () => {
    const scores = { ...even, dex: 16 };
    expect(notes(stats("monk", 2, "mercy", { baseScores: scores }), "Unarmed Strike")).toContain("save DC 13");
    expect(notes(stats("fighter", 2, "champion", { baseScores: scores, backgroundBonus: { mode: "2-1", plus2: "con", plus1: "dex" } }), "Unarmed Strike")).toContain("save DC 10");
  });

  it("keeps Savage Attacker off cantrips", () => {
    const s = stats("wizard", 1, "evoker", { spells: { cantrips: ["fire-bolt", "light", "mage-hand"], prepared: [] } }); // Soldier gives Savage Attacker
    expect(notes(s, "Fire Bolt")).not.toContain("Savage Attacker");
    expect(s.attacks.some((a) => a.kind === "weapon" && a.notes.some((n) => n.includes("Savage Attacker")))).toBe(true);
  });
});
