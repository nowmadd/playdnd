import { describe, expect, it } from "vitest";
import { SRD_SPELL_DETAILS } from "./spellDetailsSrd";
import { upcast } from "./upcast";

describe("casting with a higher-level slot", () => {
  const d = SRD_SPELL_DETAILS;
  it("adds dice to the spell's own dice", () => {
    expect(upcast(3, d.fireball, 5)).toBe("10d6 (+2d6)");
    expect(upcast(1, d["cure-wounds"], 2)).toBe("4d8 (+2d8)");
    expect(upcast(2, d["spiritual-weapon"], 4)).toBe("3d8 (+2d8)");
  });
  it("reads flat amounts, more targets and summons", () => {
    expect(upcast(2, d.aid, 4)).toBe("+10");
    expect(upcast(1, d["magic-missile"], 3)).toBe("+2 dart");
    expect(upcast(3, d["summon-undead"] ?? { text: [], higher: "Use the slot's level as the spell's level in the stat block." }, 5)).toBe("stat block at level 5");
  });
  it("gives nothing at the spell's own level", () => expect(upcast(3, d.fireball, 3)).toBeNull());
});
