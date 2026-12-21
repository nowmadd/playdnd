import { describe, expect, it } from "vitest";
import { SPELLS, getSpell } from "./spells";
import { loadSpellDetails } from "./spellDetails";

const { details, fromSrd } = await loadSpellDetails();

describe("spell details", () => {
  it("cover every spell, and nothing else", () => {
    expect(SPELLS.filter((s) => !details[s.id]?.text.length).map((s) => s.id)).toEqual([]);
    expect(Object.keys(details).filter((id) => !getSpell(id))).toEqual([]);
    expect(SPELLS).toHaveLength(391);
    expect(SPELLS.filter((s) => fromSrd(s.id))).toHaveLength(339);
  });

  it("name a material exactly when the spell has a Material component", () => {
    expect(SPELLS.filter((s) => /\bM\b/.test(s.components) !== !!details[s.id].material).map((s) => s.id)).toEqual([]);
  });

  it("have well-formed tables and no leftovers from the PDF", () => {
    for (const [id, d] of Object.entries(details)) {
      for (const b of d.text) {
        if (typeof b === "string") expect(b, id).not.toMatch(/MOD SAVE|System Reference|Using a Higher-Level|Cantrip Upgrade|undefined/);
        else expect(new Set(b.rows.map((r) => r.length)).size, id).toBe(1);
      }
    }
  });

  it("say how a spell grows", () => {
    expect(details.fireball.higher).toMatch(/1d6 for each spell slot level above 3/);
    expect(details["fire-bolt"].higher).toMatch(/4d10/);
    expect(details["toll-the-dead"].higher).toMatch(/4d12/);
    expect(details.shield.castingTime).toMatch(/^Reaction, which you take when/);
  });
});
