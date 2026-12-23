import { describe, expect, it } from "vitest";
import { emptyPlay, spendSlot, startTurn, type PlayState } from "../character/play";
import { castCost, castInFight, checkPlayChange, markSlotSpell, spendTurn, weaponAttack, type PlayLimits } from "./turnRules";

const mine = { myTurn: true, round: 1 };
const theirs = { myTurn: false, round: 1 };
const fresh = (): PlayState => startTurn(emptyPlay());
const limits: PlayLimits = { maxHp: 20, speed: 30, slots: [{ key: "1", level: 1, count: 2 }], resources: [{ name: "Second Wind", uses: 2 }] };
const ok = (r: { play: PlayState } | { error: string }) => {
  if ("error" in r) throw new Error(r.error);
  return r.play;
};
const err = (r: { play: PlayState } | { error: string }) => ("error" in r ? r.error : "");

describe("turn rules", () => {
  it("reads casting times", () => {
    expect(castCost("Action")).toBe("action");
    expect(castCost("Bonus Action, after hitting")).toBe("bonus");
    expect(castCost("Reaction, which you take when you are hit")).toBe("reaction");
    expect(castCost("Action or 8 hours")).toBe("action");
    expect(castCost("1 minute")).toBe("long");
  });

  it("gives one Action and one Bonus Action on your turn, and one Reaction a round", () => {
    const p = ok(spendTurn(fresh(), "action", mine));
    expect(err(spendTurn(p, "action", mine))).toMatch(/already used your Action/);
    expect(err(spendTurn(fresh(), "action", theirs))).toMatch(/isn't your turn/);
    expect(err(spendTurn(fresh(), "bonus", theirs))).toMatch(/isn't your turn/);
    const r = ok(spendTurn(fresh(), "reaction", theirs));
    expect(err(spendTurn(r, "reaction", mine))).toMatch(/already used your Reaction/);
    expect(startTurn(r).turn).toEqual({}); // it comes back at the start of your turn
  });

  it("counts the attacks of the Attack action (Extra Attack), and Opportunity Attacks off-turn", () => {
    let p = ok(weaponAttack(fresh(), mine, 2));
    expect(p.turn).toMatchObject({ action: true, attacks: 1 });
    p = ok(weaponAttack(p, mine, 2));
    expect(err(weaponAttack(p, mine, 2))).toMatch(/all 2 attacks/);
    expect(ok(weaponAttack(p, mine, 2, "bonus")).turn?.bonus).toBe(true); // an off-hand attack
    expect(err(weaponAttack(ok(spendTurn(fresh(), "action", mine)), mine, 1))).toMatch(/already used your Action/);
    expect(ok(weaponAttack(fresh(), theirs, 2)).turn?.reaction).toBe(true);
  });

  it("casts by casting time; long casts and Rituals wait until after the fight", () => {
    const p = ok(castInFight(fresh(), { name: "Fire Bolt", castingTime: "Action" }, mine));
    expect(p.turn).toMatchObject({ action: true, cast: "Fire Bolt" });
    expect(ok(castInFight(p, { name: "Fire Bolt", castingTime: "Action" }, mine))).toBe(p); // another beam or ray
    expect(err(castInFight(p, { name: "Ray of Frost", castingTime: "Action" }, mine))).toMatch(/already used your Action/);
    expect(ok(castInFight(fresh(), { name: "Shield", castingTime: "Reaction, which you take when hit" }, theirs)).turn?.reaction).toBe(true);
    expect(err(castInFight(fresh(), { name: "Find Familiar", castingTime: "1 hour" }, mine))).toMatch(/too long/);
    expect(err(castInFight(fresh(), { name: "Detect Magic", castingTime: "Action" }, mine, true))).toMatch(/Ritual/);
  });

  it("refuses numbers past the sheet's limits, but lets a wrong state be fixed", () => {
    const p = fresh();
    expect(checkPlayChange(p, { ...p, hp: 25 }, limits)).toMatch(/maximum \(20\)/);
    expect(checkPlayChange({ ...p, hp: 30 }, { ...p, hp: 25 }, limits)).toBeUndefined(); // going down is a fix
    expect(checkPlayChange(p, { ...p, slotsUsed: { "1": 3 } }, limits)).toMatch(/No level 1 slots left/);
    expect(checkPlayChange(p, { ...p, slotsUsed: { "2": 1 } }, limits)).toMatch(/level 2 spell slots/);
    expect(checkPlayChange(p, { ...p, used: { "Second Wind": 3 } }, limits)).toMatch(/No uses of Second Wind/);
    expect(checkPlayChange(p, { ...p, used: { "Something new": 1 } }, limits)).toBeUndefined();
  });

  it("in a fight: no Action, Bonus Action or moving off-turn; movement and one slot spell on it", () => {
    const p = fresh();
    expect(checkPlayChange(p, { ...p, turn: { action: true } }, limits, theirs)).toMatch(/isn't your turn/);
    expect(checkPlayChange(p, { ...p, turn: { moved: 10 } }, limits, theirs)).toMatch(/move on your turn/);
    expect(checkPlayChange(p, { ...p, turn: { reaction: true } }, limits, theirs)).toBeUndefined();
    expect(checkPlayChange(p, { ...p, turn: { moved: 35 } }, limits, mine)).toMatch(/only 30 ft/);
    expect(checkPlayChange(p, { ...p, turn: { moved: 35, dash: true } }, limits, mine)).toBeUndefined();
    // A slot off-turn needs the Reaction (Shield); on your turn, one slot spell.
    expect(checkPlayChange(p, spendSlot(p, "1", 2), limits, theirs)).toMatch(/Reaction spell/);
    expect(checkPlayChange(p, { ...spendSlot(p, "1", 2), turn: { reaction: true } }, limits, theirs)).toBeUndefined();
    const once = spendSlot(p, "1", 2);
    expect(once.turn?.slotSpell).toBe(true);
    expect(checkPlayChange(p, once, limits, mine)).toBeUndefined();
    expect(checkPlayChange(once, spendSlot(once, "1", 2), limits, mine)).toMatch(/one spell slot per turn/i);
    // A save from an older sheet that didn't mark it gets marked.
    expect(markSlotSpell(p, { ...p, slotsUsed: { "1": 1 } }, mine).turn?.slotSpell).toBe(true);
  });

  it("allows one Death Saving Throw, on your own turn", () => {
    const dying = { ...fresh(), hp: 0 };
    const rolled = (p: PlayState, success: boolean): PlayState => ({ ...p, deathSaves: { ...p.deathSaves, [success ? "successes" : "failures"]: p.deathSaves[success ? "successes" : "failures"] + 1 }, turn: { ...p.turn, deathSave: true } });
    expect(checkPlayChange(dying, rolled(dying, false), limits, theirs)).toMatch(/isn't your turn/);
    expect(checkPlayChange(dying, rolled(dying, true), limits, theirs)).toMatch(/isn't your turn/);
    const once = rolled(dying, true);
    expect(checkPlayChange(dying, once, limits, mine)).toBeUndefined();
    expect(checkPlayChange(once, rolled(once, true), limits, mine)).toMatch(/already rolled/);
    // Outside a fight there are no turns to wait for.
    expect(checkPlayChange(dying, rolled(dying, true), limits)).toBeUndefined();
  });
});
