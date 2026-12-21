import { describe, expect, it } from "vitest";
import { ABILITIES, CLASSES, SKILLS, SPECIES, subclassesFor } from "../rules";
import { effectiveInput, type LevelUp } from "./advancement";
import { applyPlay, emptyPlay, playEffects } from "./play";
import { deriveStats, sumParts, type DerivedStats } from "./rules";
import { hero } from "./testing";

/** Every explained number must equal the sum of the parts its tooltip lists. */
function check(s: DerivedStats, who: string) {
  const b = s.breakdown;
  expect(sumParts(b.armorClass), `${who} AC`).toBe(s.armorClass);
  expect(sumParts(b.initiative), `${who} initiative`).toBe(s.initiative);
  expect(sumParts(b.speed), `${who} speed`).toBe(s.speed);
  expect(sumParts(b.maxHp), `${who} HP`).toBe(s.maxHp);
  for (const a of ABILITIES) expect(sumParts(b.savingThrows[a]), `${who} ${a} save`).toBe(s.savingThrows[a].mod);
  for (const k of SKILLS) expect(sumParts(b.skills[k]), `${who} ${k}`).toBe(s.skills[k].mod);
  for (const a of s.attacks) {
    expect(sumParts(a.hitParts ?? []), `${who} ${a.name}`).toBe(a.save ? a.save.dc : a.attack);
    const flat = Number(/^\d+d\d+([+-]\d+)?/.exec(a.damage)?.[1] ?? (/d/.test(a.damage.split(" ")[0]) ? 0 : a.damage.split(" ")[0]));
    // Damage never goes below 0.
    expect(Math.max(/^\d+ /.test(a.damage) ? 0 : -99, sumParts(a.damageParts ?? [])), `${who} ${a.name} damage`).toBe(flat);
  }
}

describe("number tooltips add up", () => {
  for (const cls of CLASSES) {
    it(cls.name, () => {
      for (const sub of subclassesFor(cls.id)) {
        for (const level of [1, 3, 7, 11, 20]) {
          for (const kit of [0, 1]) {
            const levels: LevelUp[] = Array.from({ length: level - 1 }, (_, i) => ({ classId: cls.id, ...(i === 1 ? { subclass: sub.id } : {}), ...(i % 2 ? { hpRoll: 1 } : {}) }));
            const build = hero(cls.id, {
              baseScores: { str: 12, dex: 15, con: 13, int: 8, wis: 14, cha: 10 },
              classSkills: ["stealth", "perception"],
              expertise: ["stealth"],
              equipment: { classKit: kit, background: "items" },
              spells: { cantrips: ["fire-bolt", "sacred-flame"], prepared: [] },
              classChoices: { divineOrder: "thaumaturge", primalOrder: "magician" },
            });
            const s = deriveStats(effectiveInput(build, levels), level);
            const who = `${cls.name} ${sub.id} ${level}`;
            check(s, who);
            const tired = { ...emptyPlay(), exhaustion: 2, conditions: level > 3 ? (["grappled"] as const).slice() : [] };
            check(applyPlay(s, playEffects(tired, s.maxHp, s.speed)), `${who} exhausted`);
          }
        }
      }
    });
  }

  it("every species", () => {
    for (const sp of SPECIES) check(deriveStats(effectiveInput(hero("fighter", { speciesId: sp.id }), []), 1), sp.name);
  });

  it("names Expertise as its own part", () => {
    const s = deriveStats(effectiveInput(hero("rogue", { classSkills: ["stealth"], expertise: ["stealth"] }), []), 1);
    expect(s.breakdown.skills.stealth.map((p) => p.label)).toEqual(["Dexterity", "Proficiency Bonus", "Expertise (Proficiency Bonus again)"]);
  });
});
