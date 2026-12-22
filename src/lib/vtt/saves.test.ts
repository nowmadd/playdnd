import { describe, expect, it } from "vitest";
import { emptyPlay, takeDamage } from "../character/play";
import { answerConcentration, rollConcentration, rollDeathSave, type SaveSheet } from "./saves";

const seq = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};
const sheet = (over: Partial<SaveSheet> = {}): SaveSheet => ({ savingThrows: { con: { mod: 2 } }, defenses: [], rerollOnes: false, resources: [], ...over });
const concentrating = () => takeDamage({ ...emptyPlay(), hp: 30, concentration: { id: "bless", name: "Bless" } }, 24, 30); // DC 12

describe("Concentration saves", () => {
  it("rolls the owed Constitution save: success keeps it, failure ends it", () => {
    const kept = rollConcentration(sheet(), concentrating(), seq(10))!;
    expect(kept.checks[0]).toMatchObject({ dc: 12, success: true });
    expect(kept.play.concentration).toEqual({ id: "bless", name: "Bless" });
    const lost = rollConcentration(sheet(), concentrating(), seq(9))!;
    expect(lost.checks[0].success).toBe(false);
    expect(lost.play.concentration).toBeUndefined();
  });

  it("has Advantage with War Caster and rerolls a 1 with Halfling Luck", () => {
    const adv = rollConcentration(sheet({ defenses: ["Advantage on Constitution saves to maintain Concentration (War Caster)"] }), concentrating(), seq(3, 15))!;
    expect(adv.checks[0].success).toBe(true);
    const lucky = rollConcentration(sheet({ rerollOnes: true }), concentrating(), seq(1, 12))!;
    expect(lucky.checks[0].roll.total).toBe(14);
  });

  it("can't be broken for a Ranger's Hunter's Mark at level 13", () => {
    const p = takeDamage({ ...emptyPlay(), hp: 30, concentration: { id: "hunters-mark", name: "Hunter's Mark" } }, 24, 30);
    const r = rollConcentration(sheet({ resources: [{ value: "Hunter's Mark (1d6) without a spell slot; damage can't break its Concentration" }] }), p, seq(1))!;
    expect(r.unbreakable).toBe(true);
    expect(r.play.concentration?.saves).toBeUndefined();
  });

  it("can be answered by hand", () => {
    expect(answerConcentration(concentrating(), true).concentration?.saves).toBeUndefined();
    expect(answerConcentration(concentrating(), false).concentration).toBeUndefined();
  });
});

describe("Death saves", () => {
  const dying = { ...emptyPlay(), hp: 0 };
  it("counts successes, failures, a 1 and a 20", () => {
    expect(rollDeathSave(sheet(), dying, 20, seq(12)).outcome).toBe("success");
    expect(rollDeathSave(sheet(), dying, 20, seq(5)).play.deathSaves.failures).toBe(1);
    expect(rollDeathSave(sheet(), dying, 20, seq(1)).outcome).toBe("two failures");
    const up = rollDeathSave(sheet(), dying, 20, seq(20));
    expect(up.outcome).toBe("regains 1 HP");
    expect(up.play.hp).toBe(1);
  });

  it("uses Advantage from Durable and Survivor's 18–20", () => {
    expect(rollDeathSave(sheet({ defenses: ["Advantage on Death Saving Throws (Durable)"] }), dying, 20, seq(4, 11)).outcome).toBe("success");
    const s = sheet({ defenses: ["Survivor: Advantage on Death Saving Throws (18–20 counts as 20); …"] });
    expect(rollDeathSave(s, dying, 20, seq(18, 2)).outcome).toBe("regains 1 HP");
  });
});
