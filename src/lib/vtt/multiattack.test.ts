import { describe, expect, it } from "vitest";
import { MONSTERS } from "../rules/monstersSrd";
import { multiattackPlan, parseMultiattack } from "./multiattack";

const of = (id: string) => {
  const m = MONSTERS.find((x) => x.id === id)!;
  const text = m.actions?.find((a) => a.name === "Multiattack")?.text ?? "";
  return parseMultiattack(text, (m.rolls ?? []).filter((r) => r.kind === "attack").map((r) => r.name));
};

describe("parseMultiattack", () => {
  it("reads every SRD monster's Multiattack", () => {
    const missed = MONSTERS.filter((m) => m.actions?.some((a) => a.name === "Multiattack") && !of(m.id)).map((m) => m.name);
    expect(missed).toEqual([]);
  });

  it("reads a set number of one attack", () => {
    expect(of("owlbear")).toEqual({ ways: [{ label: "Two Rend attacks", steps: [["Rend"], ["Rend"]], uses: [] }], notes: [] });
  });

  it("reads attacks in any combination", () => {
    expect(of("merrow")?.ways[0].steps).toEqual([["Bite", "Claw", "Harpoon"], ["Bite", "Claw", "Harpoon"]]);
    const t = of("tarrasque")!.ways[0].steps;
    expect(t).toEqual([["Bite"], ["Claw", "Tail"], ["Claw", "Tail"], ["Claw", "Tail"]]);
  });

  it("reads a list of different attacks", () => {
    expect(of("pit-fiend")?.ways[0].steps).toEqual([["Bite"], ["Devilish Claw"], ["Devilish Claw"], ["Fiery Mace"]]);
  });

  it("reads other ways to make it", () => {
    const m = of("medusa")!;
    expect(m.ways.map((w) => w.steps.length)).toEqual([3, 3]);
    expect(m.ways[1].steps[0]).toEqual(["Poison Ray"]);
    const golem = of("clay-golem")!;
    expect(golem.ways.map((w) => w.steps.length)).toEqual([2, 3]);
    expect(golem.ways[1].label).toMatch(/Hasten/);
    const planetar = of("planetar")!;
    expect(planetar.ways[1]).toMatchObject({ steps: [], uses: ["Holy Burst twice"] });
  });

  it("keeps what it also uses as text", () => {
    expect(of("aboleth")!.ways[0]).toMatchObject({ steps: [["Tentacle"], ["Tentacle"]], uses: ["Consume Memories or Dominate Mind"] });
    expect(of("roper")!.ways[0]).toMatchObject({ steps: [["Tentacle"], ["Tentacle"], ["Bite"], ["Bite"]], uses: ["Reel"] });
    expect(of("dryad")!.ways[0]).toMatchObject({ steps: [["Vine Lash", "Thorn Burst"]], uses: ["Spellcasting to cast Charm Monster"] });
  });

  it("reads an attack that can replace one", () => {
    const w = of("werewolf")!;
    expect(w.swap).toEqual({ attacks: ["Bite (Wolf or Hybrid Form Only)"], max: 1 });
    expect(w.ways[0].steps[0]).toEqual(["Scratch", "Longbow (Humanoid or Hybrid Form Only)"]);
    expect(of("adult-red-dragon")!.notes[0]).toMatch(/Spellcasting/);
  });

  it("lets the DM say how many heads a hydra has", () => {
    expect(of("hydra")!.ways[0]).toMatchObject({ perHead: true, steps: [["Bite"]] });
  });

  it("is undefined when an attack has no roll", () => {
    expect(parseMultiattack("The beast makes two Gnaw attacks.", ["Bite"])).toBeUndefined();
  });
});

describe("multiattackPlan", () => {
  it("defaults each attack to its first choice", () => {
    expect(multiattackPlan(of("owlbear")!, 0, [])).toEqual({ attacks: ["Rend", "Rend"] });
  });

  it("takes picks and allows one replacement", () => {
    const w = of("werewolf")!;
    const bite = "Bite (Wolf or Hybrid Form Only)";
    expect(multiattackPlan(w, 0, [bite, "Scratch"])).toEqual({ attacks: [bite, "Scratch"] });
    expect(multiattackPlan(w, 0, [bite, bite])).toHaveProperty("error");
    expect(multiattackPlan(w, 0, ["Tail"])).toHaveProperty("error");
  });

  it("repeats a hydra's bite per head", () => {
    expect(multiattackPlan(of("hydra")!, 0, [], 5)).toEqual({ attacks: ["Bite", "Bite", "Bite", "Bite", "Bite"] });
  });
});
