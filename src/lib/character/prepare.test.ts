import { describe, expect, it } from "vitest";
import { CLASSES, SUBCLASS_CASTING, getSpell } from "../rules";
import { emptyPlay, longRest, shortRest, spend, spendSlot, takeDamage, playStateSchema } from "./play";
import { PREPARE_RULES, checkPreparedChange, maxPreparedLevel, preparedCount, prepareOptions } from "./prepare";
import type { CharacterInput } from "./schema";

/** Only the class and spell picks matter to these rules. */
const caster = (classId: string, prepared: string[], spellbook?: string[]) =>
  ({ classId, spells: { cantrips: [], prepared, ...(spellbook ? { spellbook } : {}) } }) as unknown as CharacterInput;

const cleric = caster("cleric", ["bless", "cure-wounds", "guiding-bolt", "shield-of-faith"]);
const paladin = caster("paladin", ["bless", "heroism"]);
const book = ["magic-missile", "shield", "mage-armor", "sleep", "detect-magic", "find-familiar"];
const wizard = caster("wizard", book.slice(0, 4), book);
const bard = caster("bard", ["healing-word", "charm-person", "sleep", "faerie-fire"]);

describe("preparing spells", () => {
  it("covers every spellcasting class with the Spell Preparation by Class table", () => {
    const casters = [...CLASSES.filter((c) => c.spellcasting).map((c) => c.id), ...Object.keys(SUBCLASS_CASTING)].sort();
    expect(Object.keys(PREPARE_RULES).sort()).toEqual(casters);
    expect(PREPARE_RULES.cleric).toMatchObject({ when: "longRest", swaps: "any" });
    expect(PREPARE_RULES.ranger).toMatchObject({ when: "longRest", swaps: "one" });
    expect(PREPARE_RULES.sorcerer).toMatchObject({ when: "levelUp", swaps: "one" });
    expect(PREPARE_RULES.wizard).toMatchObject({ when: "longRest", swaps: "any", from: "spellbook" });
  });

  it("reads the list size and spell level from the class tables", () => {
    expect(preparedCount("cleric", 1)).toBe(4);
    expect(preparedCount("cleric", 3)).toBe(6);
    expect(preparedCount("paladin", 1)).toBe(2);
    expect(maxPreparedLevel("cleric", 1)).toBe(1);
    expect(maxPreparedLevel("cleric", 3)).toBe(2);
    expect(maxPreparedLevel("warlock", 5)).toBe(3);
  });

  it("needs a finished Long Rest or a new level", () => {
    const next = ["bless", "cure-wounds", "guiding-bolt", "sanctuary"];
    expect(checkPreparedChange(cleric, 1, next, undefined)).toMatch(/after a rest/);
    expect(checkPreparedChange(cleric, 1, next, "levelUp")).toMatch(/after a Long Rest/);
    expect(checkPreparedChange(cleric, 1, next, "shortRest")).toMatch(/Short Rest/);
    expect(checkPreparedChange(cleric, 1, next, "longRest")).toBeNull();
  });

  it("lets Clerics change any number of spells after a Long Rest", () => {
    expect(checkPreparedChange(cleric, 1, ["sanctuary", "command", "detect-magic", "healing-word"], "longRest")).toBeNull();
  });

  it("checks the count, duplicates, the class list and the slot level", () => {
    expect(checkPreparedChange(cleric, 1, ["bless", "cure-wounds", "guiding-bolt"], "longRest")).toMatch(/exactly 4/);
    expect(checkPreparedChange(cleric, 1, ["bless", "bless", "guiding-bolt", "command"], "longRest")).toMatch(/different/);
    expect(checkPreparedChange(cleric, 1, ["bless", "cure-wounds", "guiding-bolt", "magic-missile"], "longRest")).toMatch(/Cleric/);
    expect(checkPreparedChange(cleric, 1, ["bless", "cure-wounds", "guiding-bolt", "spiritual-weapon"], "longRest")).toMatch(/slots/);
  });

  it("lets Paladins and Rangers replace only one spell", () => {
    expect(checkPreparedChange(paladin, 1, ["bless", "shield-of-faith"], "longRest")).toBeNull();
    expect(checkPreparedChange(paladin, 1, ["command", "shield-of-faith"], "longRest")).toMatch(/only one/);
  });

  it("keeps always-prepared spells off the list (Hunter's Mark)", () => {
    const ranger = caster("ranger", ["cure-wounds", "ensnaring-strike"]);
    expect(prepareOptions(ranger, 1).some((s) => s.id === "hunters-mark")).toBe(false);
    expect(checkPreparedChange(ranger, 1, ["cure-wounds", "hunters-mark"], "longRest")).not.toBeNull();
  });

  it("makes Wizards prepare from their spellbook", () => {
    expect(prepareOptions(wizard, 1).map((s) => s.id).sort()).toEqual([...book].sort());
    expect(checkPreparedChange(wizard, 1, ["sleep", "detect-magic", "find-familiar", "shield"], "longRest")).toBeNull();
    expect(checkPreparedChange(wizard, 1, ["sleep", "detect-magic", "find-familiar", "burning-hands"], "longRest")).toMatch(/spellbook/);
  });

  it("lets Bards, Sorcerers and Warlocks swap one spell only when they gain a level", () => {
    const swapped = ["healing-word", "charm-person", "sleep", "thunderwave"];
    expect(getSpell("thunderwave")?.classes).toContain("Bard");
    expect(checkPreparedChange(bard, 1, swapped, "longRest")).toMatch(/gaining a level/);
    expect(checkPreparedChange(bard, 1, swapped, "levelUp")).toBeNull();
    expect(checkPreparedChange(bard, 1, ["healing-word", "charm-person", "thunderwave", "command"], "levelUp")).not.toBeNull();
  });
});

describe("the chance to prepare", () => {
  const rested = longRest(emptyPlay(), 10);

  it("opens when a Long Rest finishes", () => {
    expect(rested.prepare).toBe("longRest");
    expect(playStateSchema.parse(rested).prepare).toBe("longRest");
  });

  it("passes once the character is back in action", () => {
    expect(takeDamage(rested, 3, 10).prepare).toBeUndefined();
    expect(spendSlot(rested, "1", 2).prepare).toBeUndefined();
    expect(spend(rested, "Channel Divinity", 2).prepare).toBeUndefined();
    expect(shortRest(rested, [], 10).prepare).toBeUndefined();
    // Un-ticking a box isn't an action.
    expect(spendSlot(rested, "1", 2, -1).prepare).toBe("longRest");
  });

  it("keeps a level-up swap open until it's used", () => {
    const leveled = { ...emptyPlay(), prepare: "levelUp" as const };
    expect(takeDamage(leveled, 3, 10).prepare).toBe("levelUp");
    expect(longRest(leveled, 10).prepare).toBe("levelUp");
  });
});
