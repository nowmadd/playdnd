import { describe, expect, it } from "vitest";
import { getSpell } from "./spells";
import { damageAt, LEVELED_DAMAGE } from "./spellDamage";
import { spellActions } from "../vtt/spellActions";

describe("leveled spell damage", () => {
  it("names only real leveled spells", () => {
    for (const id of Object.keys(LEVELED_DAMAGE)) {
      const sp = getSpell(id);
      expect(sp, id).toBeDefined();
      expect(sp!.level, id).toBeGreaterThan(0);
    }
  });

  it("adds dice for higher slots, darts for Magic Missile, and the modifier", () => {
    const [bolt, later] = LEVELED_DAMAGE["witch-bolt"];
    expect(damageAt(bolt, 1, 1)).toBe("2d12 Lightning");
    expect(damageAt(bolt, 1, 3)).toBe("4d12 Lightning");
    expect(damageAt(later, 1, 3)).toBe("1d12 Lightning");
    expect(damageAt(LEVELED_DAMAGE["magic-missile"][0], 1, 2)).toBe("4d4+4 Force");
    expect(damageAt(LEVELED_DAMAGE["disintegrate"][0], 6, 7)).toBe("13d6+40 Force");
    expect(damageAt(LEVELED_DAMAGE["flame-strike"][0], 5, 6)).toBe("6d6 Fire + 6d6 Radiant");
    expect(damageAt(LEVELED_DAMAGE["ice-storm"][0], 4, 5)).toBe("3d10 Bludgeoning + 4d6 Cold");
    expect(damageAt(LEVELED_DAMAGE["spiritual-weapon"][0], 2, 3, 3)).toBe("2d8+3 Force");
    expect(damageAt(LEVELED_DAMAGE["chromatic-orb"][0], 1, 1, 0, "Fire")).toBe("3d8 Fire");
  });

  it("builds a character's spell actions at the slot level last cast", () => {
    const s = { spellcasting: [{ classId: "warlock", name: "Warlock", ability: "cha" as const, saveDc: 13, attack: 5 }], otherCasting: [], spell: undefined, modifiers: { str: 0, dex: 2, con: 1, int: 0, wis: 0, cha: 3 } };
    const spells = [{ id: "witch-bolt", source: "Warlock" }, { id: "chromatic-orb", source: "Warlock" }, { id: "burning-hands", source: "Warlock" }, { id: "shield", source: "Warlock" }];
    const base = spellActions(spells, s, {});
    expect(base.find((a) => a.name === "Witch Bolt")).toMatchObject({ bonus: 5, damage: "2d12 Lightning", hit: "ranged" });
    expect(base.find((a) => a.name === "Witch Bolt (later turns)")).toMatchObject({ hit: "auto", later: "bonus", concentration: true });
    expect(base.filter((a) => a.spell === "Chromatic Orb")).toHaveLength(6);
    expect(base.find((a) => a.name === "Burning Hands")).toMatchObject({ save: { ability: "dex", dc: 13, half: true }, damage: "3d6 Fire" });
    expect(base.some((a) => a.spell === "Shield")).toBe(false);
    const upcast = spellActions(spells, s, { lastCast: { spell: "Witch Bolt", level: 2 } });
    expect(upcast.find((a) => a.name === "Witch Bolt")?.damage).toBe("3d12 Lightning");
    expect(upcast.find((a) => a.name === "Burning Hands")?.damage).toBe("3d6 Fire");
  });
});
