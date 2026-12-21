import { describe, expect, it } from "vitest";
import { CLASSES } from "./classes";
import { PROGRESSION, XP_FOR_LEVEL, levelForXp, multiclassCasterLevel, spellSlotsAt } from "./progression";

describe("class progression (SRD 5.2 tables)", () => {
  it("has 20 levels for every class, with Epic Boon at 19 and a subclass at 3", () => {
    for (const c of CLASSES) {
      const p = PROGRESSION[c.id];
      expect(p, c.id).toBeDefined();
      expect(p.features).toHaveLength(20);
      expect(p.features[18]).toContain("Epic Boon");
      expect(p.features[2].some((f) => f.endsWith("Subclass"))).toBe(true);
      for (const col of Object.values(p.columns)) expect(col).toHaveLength(20);
    }
  });

  it("agrees with the level 1 class data", () => {
    for (const c of CLASSES) {
      const p = PROGRESSION[c.id];
      expect(p.features[0].sort(), c.id).toEqual(c.features.map((f) => f.name).filter((n) => !n.includes("(")).sort());
      if (c.spellcasting) {
        expect(p.cantrips?.[0] ?? 0, c.id).toBe(c.spellcasting.cantrips);
        expect(p.preparedSpells?.[0], c.id).toBe(c.spellcasting.prepared);
      }
      if (c.weaponMastery) expect(p.columns["Weapon Mastery"]?.[0] ?? c.weaponMastery.count).toBe(c.weaponMastery.count);
    }
  });

  it("gives the right spell slots", () => {
    expect(spellSlotsAt("wizard", 5)).toEqual([{ level: 1, count: 4 }, { level: 2, count: 3 }, { level: 3, count: 2 }]);
    expect(spellSlotsAt("paladin", 1)).toEqual([{ level: 1, count: 2 }]);
    expect(spellSlotsAt("warlock", 11)).toEqual([{ level: 5, count: 3, pact: true }]);
    expect(spellSlotsAt("fighter", 20)).toEqual([]);
    expect(spellSlotsAt("cleric", 20).map((s) => s.count)).toEqual([4, 3, 3, 3, 3, 2, 2, 1, 1]);
  });

  it("computes multiclass caster level and XP levels", () => {
    expect(multiclassCasterLevel({ wizard: 3, paladin: 3, warlock: 2 })).toBe(3 + 2);
    expect(XP_FOR_LEVEL).toHaveLength(20);
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(6500)).toBe(5);
    expect(levelForXp(999999)).toBe(20);
  });
});

import { CONDITIONS, exhaustionPenalty } from "./conditions";
describe("conditions", () => {
  it("has all 15 conditions and the 2024 Exhaustion rule", () => {
    expect(CONDITIONS).toHaveLength(15);
    expect(exhaustionPenalty(3)).toEqual({ d20: -6, speed: -15, dead: false });
    expect(exhaustionPenalty(6).dead).toBe(true);
  });
});
