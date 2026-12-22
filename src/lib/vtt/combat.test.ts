import { describe, expect, it } from "vitest";
import {
  advanceTurn,
  attackAtDistance,
  attackMode,
  critDice,
  damageTaken,
  damageTypesIn,
  healthOf,
  monsterDefenses,
  parseDamage,
  parseRange,
  resolveAttack,
  resolveSave,
  rollInitiatives,
  sortOrder,
  tokenDistance,
  type CombatEntry,
} from "./combat";

/** Returns the given numbers in order, then repeats them. */
const seq = (...values: number[]) => {
  let i = 0;
  return (sides: number) => Math.min(values[i++ % values.length], sides);
};
const entry = (tokenId: string, initiative: number | null, dex = 10, extra: Partial<CombatEntry> = {}): CombatEntry => ({ tokenId, initiative, initMod: 0, dex, ...extra });

describe("Initiative and turns", () => {
  it("goes highest first; ties by Dexterity, then by the order the DM set", () => {
    const order = sortOrder([entry("a", 12, 10), entry("b", 18), entry("c", 12, 14), entry("d", null), entry("e", 12, 10)]);
    expect(order.map((e) => e.tokenId)).toEqual(["b", "c", "a", "e", "d"]);
  });

  it("rolls once for a group of identical monsters, with Disadvantage when surprised", () => {
    const { entries, rolls } = rollInitiatives(
      [entry("g1", null, 14, { initMod: 2, group: "goblin" }), entry("g2", null, 14, { initMod: 2, group: "goblin" }), entry("hero", null, 12, { initMod: 1, surprised: true })],
      seq(15, 9, 4),
    );
    expect(entries.map((e) => e.initiative)).toEqual([17, 17, 5]);
    expect(rolls).toHaveLength(2);
    expect(rolls[1].roll.mode).toBe("disadvantage");
  });

  it("moves to the next creature still in the fight and counts rounds", () => {
    const order = [entry("a", 20), entry("b", 15), entry("c", 10)];
    const down = new Set(["b"]);
    expect(advanceTurn(order, 0, 1, (id) => down.has(id))).toEqual({ turn: 2, round: 1 });
    expect(advanceTurn(order, 2, 1, (id) => down.has(id))).toEqual({ turn: 0, round: 2 });
    expect(advanceTurn(order, 0, 2, (id) => down.has(id), -1)).toEqual({ turn: 2, round: 1 });
  });
});

describe("distance, reach and range", () => {
  it("measures between the nearest squares of each space", () => {
    expect(tokenDistance({ x: 0, y: 0, size: "Medium" }, { x: 1, y: 1, size: "Medium" })).toBe(5);
    expect(tokenDistance({ x: 0, y: 0, size: "Medium" }, { x: 4, y: 1, size: "Medium" })).toBe(20);
    expect(tokenDistance({ x: 0, y: 0, size: "Large" }, { x: 3, y: 0, size: "Medium" })).toBe(10);
  });

  it("reads reach and range from the sheet and checks them", () => {
    expect(parseRange("5 ft", false)).toEqual({ reach: 5 });
    expect(parseRange("Reach 10 ft", false)).toEqual({ reach: 10 });
    expect(parseRange("80/320 ft", true)).toEqual({ range: [80, 320] });
    expect(parseRange("5 ft or thrown 20/60 ft", false)).toEqual({ reach: 5, range: [20, 60] });
    expect(parseRange("120 ft", true)).toEqual({ range: [120, 120] });
    expect(attackAtDistance({ reach: 5, range: [20, 60] }, 5)).toEqual({ kind: "melee" });
    expect(attackAtDistance({ reach: 5, range: [20, 60] }, 40)).toEqual({ kind: "ranged", long: true });
    expect(attackAtDistance({ range: [80, 320] }, 330)).toHaveProperty("error");
    expect(attackAtDistance({ reach: 5 }, 10)).toHaveProperty("error");
  });
});

describe("Advantage and Disadvantage", () => {
  it("comes from conditions on both sides and cancels out", () => {
    expect(attackMode({ attacker: [], target: ["restrained"], kind: "melee", feet: 5 }).mode).toBe("advantage");
    expect(attackMode({ attacker: ["poisoned"], target: [], kind: "melee", feet: 5 }).mode).toBe("disadvantage");
    expect(attackMode({ attacker: ["poisoned"], target: ["restrained"], kind: "melee", feet: 5 }).mode).toBeUndefined();
  });

  it("follows Prone by distance, long range and enemies next to an archer", () => {
    expect(attackMode({ attacker: [], target: ["prone"], kind: "melee", feet: 5 }).mode).toBe("advantage");
    expect(attackMode({ attacker: [], target: ["prone"], kind: "ranged", feet: 30 }).mode).toBe("disadvantage");
    expect(attackMode({ attacker: [], target: [], kind: "ranged", feet: 100, long: true }).mode).toBe("disadvantage");
    expect(attackMode({ attacker: [], target: [], kind: "ranged", feet: 30, enemyAdjacent: true }).mode).toBe("disadvantage");
  });

  it("makes hits on an Unconscious target within 5 ft critical", () => {
    const m = attackMode({ attacker: [], target: ["unconscious"], kind: "melee", feet: 5 });
    expect(m.mode).toBe("advantage");
    expect(m.autoCrit).toBe(true);
  });
});

describe("attacks and damage", () => {
  it("reads damage text and doubles dice on a Critical Hit", () => {
    expect(parseDamage("1d8+3 Slashing")).toEqual([{ dice: "1d8+3", type: "Slashing" }]);
    expect(parseDamage("4 Bludgeoning")).toEqual([{ dice: "4", type: "Bludgeoning" }]);
    expect(parseDamage("2d6+3 Slashing plus 1d8 Radiant")).toEqual([{ dice: "2d6+3", type: "Slashing" }, { dice: "1d8", type: "Radiant" }]);
    expect(critDice("2d6+3")).toBe("4d6+3");
    expect(critDice("d8")).toBe("2d8");
  });

  it("hits on AC or more, always on a 20 (critical), never on a 1; cover raises AC", () => {
    const base = { bonus: 4, ac: 15, mode: undefined, damage: [{ dice: "1d6+2", type: "Slashing" }] };
    const hit = resolveAttack({ ...base, rng: seq(11, 3) });
    expect(hit).toMatchObject({ total: 15, hit: true, crit: false });
    expect(hit.damage[0].amount).toBe(5);
    expect(resolveAttack({ ...base, cover: 2, rng: seq(11, 3) }).hit).toBe(false);
    const crit = resolveAttack({ ...base, rng: seq(20, 3, 4) });
    expect(crit).toMatchObject({ hit: true, crit: true });
    expect(crit.damage[0].amount).toBe(9);
    expect(resolveAttack({ ...base, bonus: 30, rng: seq(1) }).hit).toBe(false);
    expect(resolveAttack({ ...base, critFrom: 19, rng: seq(19, 1, 1) }).crit).toBe(true);
  });

  it("adds a monster's extra damage when the roll had Advantage, and notes others", () => {
    const r = resolveAttack({ bonus: 4, ac: 10, mode: "advantage", damage: [{ dice: "1d6+2", type: "Slashing" }], conditional: [{ dice: "1d4", type: "Slashing", when: "if the attack roll had Advantage" }], rng: seq(12, 5, 3, 2) });
    expect(r.damage.map((d) => d.amount)).toEqual([5, 2]);
    const n = resolveAttack({ bonus: 4, ac: 10, mode: undefined, damage: [{ dice: "1d6", type: "Piercing" }], conditional: [{ dice: "2d6", type: "Poison", when: "if the target is Prone" }], rng: seq(12, 3) });
    expect(n.damage).toHaveLength(1);
    expect(n.notes[0]).toContain("Prone");
  });

  it("applies Resistance, Immunity and Vulnerability per type", () => {
    expect(damageTypesIn("Poison; Poisoned")).toEqual(["Poison"]);
    expect(damageTypesIn("Cold, Fire")).toEqual(["Cold", "Fire"]);
    const golem = monsterDefenses({ immunities: "Fire, Poison; Charmed", vulnerabilities: "Bludgeoning" });
    expect(damageTaken([{ type: "Fire", amount: 10 }, { type: "Bludgeoning", amount: 7 }, { type: "Slashing", amount: 5 }], golem, true).total).toBe(19);
    const hm = { against: () => [], reduction: { amount: 3, types: ["Slashing"] } };
    expect(damageTaken([{ type: "Slashing", amount: 5 }], hm, true).total).toBe(2);
    expect(damageTaken([{ type: "Slashing", amount: 5 }], hm, false).total).toBe(5);
  });
});

describe("saving throws", () => {
  it("rolls damage once; failures take it all, successes half; Paralyzed fails Dexterity saves", () => {
    const none = monsterDefenses({});
    const { damage, outcomes } = resolveSave({
      ability: "dex",
      dc: 15,
      damage: [{ dice: "8d6", type: "Fire" }],
      half: true,
      targets: [
        { tokenId: "a", name: "A", mod: 2, conditions: [], defenses: none },
        { tokenId: "b", name: "B", mod: 2, conditions: [], defenses: none },
        { tokenId: "c", name: "C", mod: 9, conditions: ["paralyzed"], defenses: none },
        { tokenId: "d", name: "D", mod: 0, conditions: [], defenses: monsterDefenses({ resistances: "Fire" }) },
      ],
      rng: seq(4, 4, 4, 4, 4, 4, 4, 4, 13, 5, 3),
    });
    expect(damage[0].amount).toBe(32);
    expect(outcomes.map((o) => [o.success, o.damage])).toEqual([[true, 16], [false, 32], [false, 32], [false, 16]]);
  });

  it("does nothing on a success when there's no half damage", () => {
    const { outcomes } = resolveSave({ ability: "con", dc: 10, damage: [{ dice: "2d6", type: "Poison" }], half: false, targets: [{ tokenId: "a", name: "A", mod: 5, conditions: [], defenses: monsterDefenses({}) }], rng: seq(3, 3, 10) });
    expect(outcomes[0]).toMatchObject({ success: true, damage: 0 });
  });
});

describe("how players see a monster's health", () => {
  it("says unhurt, hurt, bloodied or down", () => {
    expect([healthOf(10, 10), healthOf(6, 10), healthOf(5, 10), healthOf(0, 10)]).toEqual(["unhurt", "hurt", "bloodied", "down"]);
  });
});
