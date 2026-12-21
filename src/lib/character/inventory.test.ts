import { describe, expect, it } from "vitest";
import { ARMOR, BACKGROUNDS, CATALOG, CLASSES, CLASS_EQUIPMENT, FAST_CRAFTING, GEAR_GROUPS, TOOLS, TOOL_INFO, WEAPONS, getGear, type Gear } from "../rules";
import { effectiveInput, type EffectiveInput } from "./advancement";
import * as inv from "./inventory";
import { itemSchema, left, unitWeight, type Item } from "./items";
import { emptyPlay, endAttunementOnDeath, longRest, playStateSchema } from "./play";
import { deriveStats, goldSpent, sumParts, type Carried } from "./rules";
import { hero } from "./testing";

const gear = (id: string): Gear => {
  const g = getGear(id);
  if (!g) throw new Error(`No gear ${id}`);
  return g;
};
const item = (id: string, extra: Partial<Item> = {}): Item => ({ id, name: gear(id).name, qty: 1, ...extra });
const build = (classId = "fighter", extra: Parameters<typeof hero>[1] = {}): EffectiveInput => effectiveInput(hero(classId, extra), []);
const bagWith = (items: Item[], gold = 0): Carried => ({ items, gold });
const ok = (r: inv.BagResult): inv.Bag => {
  if ("error" in r) throw new Error(r.error);
  return r;
};
const attack = (input: EffectiveInput, items: Item[], name: string, level = 1) => deriveStats(input, level, bagWith(items)).attacks.find((a) => a.name === name)!;

describe("gear catalog", () => {
  it("has unique ids and names, and every id it points to", () => {
    expect(new Set(CATALOG.map((g) => g.id)).size).toBe(CATALOG.length);
    expect(new Set(CATALOG.map((g) => g.name)).size).toBe(CATALOG.length);
    for (const g of CATALOG) {
      expect(GEAR_GROUPS).toContain(g.group);
      for (const [id] of g.contents ?? []) expect(getGear(id), `${g.name}: ${id}`).toBeDefined();
    }
    for (const [tool, info] of Object.entries(TOOL_INFO)) for (const id of info.craft) expect(getGear(id), `${tool}: ${id}`).toBeDefined();
    for (const [tool, ids] of Object.entries(FAST_CRAFTING)) {
      expect(TOOLS).toContain(tool);
      for (const id of ids) expect(getGear(id), `${tool}: ${id}`).toBeDefined();
    }
    for (const w of WEAPONS) if (w.ammo) expect(gear(w.ammo).group).toBe("Ammunition");
  });

  it("has every tool a character can be proficient with", () => {
    for (const t of TOOLS) expect(TOOL_INFO[CATALOG.find((g) => g.name === t)?.id ?? ""], t).toBeDefined();
  });

  it("packs weigh what their contents weigh", () => {
    // The listed weights that differ from the contents by the SRD's own tables, if any, show up here.
    const off = CATALOG.filter((g) => g.contents).flatMap((g) => {
      const sum = inv.itemsFor(g).reduce((n, i) => n + unitWeight(i) * i.qty, 0);
      return Math.abs(sum - g.weight) > 0.01 ? [`${g.name}: listed ${g.weight}, contents ${sum}`] : [];
    });
    expect(off).toEqual([]);
  });

  it("knows every weapon and armor has a tool that makes it", () => {
    for (const x of [...WEAPONS, ...ARMOR.filter((a) => a.category !== "Shield")]) expect(inv.craftPlan(gear(x.id), [], []).tools.length, x.name).toBeGreaterThan(0);
  });
});

describe("starting equipment as an inventory", () => {
  it("recognizes every item of every class kit and background", () => {
    for (const c of CLASSES) {
      CLASS_EQUIPMENT[c.id].forEach((kit, classKit) => {
        for (const b of BACKGROUNDS) {
          const input = build(c.id, { backgroundId: b.id, equipment: { classKit, background: "items" }, toolChoices: { background: ["Smith's Tools"], class: ["Lute"] } });
          for (const i of inv.startingItems(input)) {
            expect(i.id, `${c.name} ${classKit} ${b.name}: ${i.name}`).toBeDefined();
            expect(itemSchema.safeParse(i).success).toBe(true);
          }
        }
      });
    }
  });

  it("gives the same AC as before the inventory is touched", () => {
    for (const c of CLASSES) {
      const input = build(c.id);
      expect(deriveStats(input, 1, inv.bagOf(input, emptyPlay())).armorClass, c.name).toBe(deriveStats(input).armorClass);
    }
  });

  it("counts pieces and names the chosen tool", () => {
    const soldier = inv.startingItems(build("fighter", { toolChoices: { background: ["Playing Card Set"] } }));
    expect(soldier.find((i) => i.id === "arrows")?.qty).toBe(20);
    expect(soldier.some((i) => i.name === "Playing Card Set")).toBe(true);
    const bardWayfarer = inv.startingItems(build("bard", { backgroundId: "wayfarer", toolChoices: { class: ["Lute"] } }));
    expect(bardWayfarer.map((i) => i.name)).toEqual(expect.arrayContaining(["Lute", "Dice Set"]));
    const sage = inv.startingItems(build("wizard", { backgroundId: "sage" }));
    expect(sage.filter((i) => i.id === "parchment").reduce((n, i) => n + i.qty, 0)).toBeGreaterThanOrEqual(8);
  });

  it("carries over what was bought in the wizard", () => {
    const input = build("fighter", {
      equipment: {
        classKit: 2,
        background: "gold",
        purchases: [
          { id: "arrows", name: "Arrows", cost: 1, quantity: 2 },
          { id: "mule", name: "Mule", cost: 8, quantity: 1 },
          { id: "animal-feed-1-day", name: "Animal Feed (1 day)", cost: 0.05, quantity: 3 },
          { name: "Odd statue", cost: 4, quantity: 1 },
        ],
      },
    });
    const { items, gold } = inv.bagOf(input, undefined);
    expect(goldSpent(input)).toBeCloseTo(14.15);
    expect(gold).toBeCloseTo(155 + 50 - 14.15);
    expect(items).toContainEqual({ id: "arrows", name: "Arrows", qty: 40 });
    expect(items).toContainEqual({ id: "mule", name: "Mule", qty: 1, stored: true });
    expect(items).toContainEqual({ id: "animal-feed-1-day", name: "Animal Feed (1 day)", qty: 3, stored: true });
    expect(items).toContainEqual({ name: "Odd statue", qty: 1, cost: 4 });
  });
});

describe("buying and selling", () => {
  const plain = build();
  const crafter = build("fighter", { backgroundId: "artisan" });

  it("takes the price, unpacks packs and refuses without the coins", () => {
    const after = ok(inv.buy(plain, { items: [], gold: 50 }, "explorers-pack"));
    expect(after.gold).toBe(40);
    expect(after.items.find((i) => i.id === "torch")?.qty).toBe(10);
    expect(inv.buy(plain, { items: [], gold: 5 }, "explorers-pack")).toHaveProperty("error");
    expect(ok(inv.buy(plain, { items: [], gold: 5 }, "spyglass", 1, true)).gold).toBe(5);
    expect(ok(inv.buy(plain, { items: [item("arrows", { qty: 3 })], gold: 5 }, "arrows")).items).toEqual([item("arrows", { qty: 23 })]);
  });

  it("gives Crafter 20% off nonmagical items only", () => {
    expect(inv.buyPrice(crafter, gear("rope"), 5)).toBe(4);
    expect(inv.buyPrice(crafter, gear("potion-of-healing"))).toBe(50);
    expect(inv.buyPrice(plain, gear("rope"), 5)).toBe(5);
  });

  it("sells for half, or full value for valuables", () => {
    expect(ok(inv.sell({ items: [item("longsword")], gold: 0 }, 0))).toEqual({ items: [], gold: 7.5 });
    expect(ok(inv.sell({ items: [{ name: "Ruby", qty: 2, cost: 50 }], gold: 1 }, 0, 1, true))).toEqual({ items: [{ name: "Ruby", qty: 1, cost: 50 }], gold: 51 });
    // Shot arrows can't be sold.
    expect(ok(inv.sell({ items: [item("arrows", { qty: 20, used: 5 })], gold: 0 }, 0, 20)).items).toEqual([item("arrows", { qty: 5, used: 5 })]);
    expect(inv.sell({ items: [item("arrows", { qty: 5, used: 5 })], gold: 0 }, 0)).toHaveProperty("error");
  });
});

describe("wearing armor", () => {
  const input = build(); // Fighter: Str 17, Dex 13
  const ac = (items: Item[]) => deriveStats(input, 1, bagWith(items)).armorClass;

  it("counts only what's worn", () => {
    const items = [item("chain-mail"), item("shield")];
    expect(ac(items)).toBe(11);
    expect(ac(inv.toggleEquipped(items, 0))).toBe(16);
    expect(ac(inv.toggleEquipped(inv.toggleEquipped(items, 0), 1))).toBe(18);
  });

  it("allows one suit and one Shield", () => {
    const both = inv.toggleEquipped([item("chain-mail", { equipped: true }), item("leather-armor")], 1);
    expect(both.map((i) => !!i.equipped)).toEqual([false, true]);
    const shields = inv.toggleEquipped([item("shield", { qty: 2 })], 0);
    expect(shields.map((i) => [i.qty, !!i.equipped])).toEqual([[1, true], [1, false]]);
  });

  it("takes stored armor off", () => {
    const stored = inv.toggleStored([item("chain-mail", { equipped: true })], 0);
    expect(stored[0].equipped).toBeUndefined();
    expect(ac(stored)).toBe(11);
  });
});

describe("weight", () => {
  it("counts carried gear and coins, not stored gear", () => {
    const load = deriveStats(build(), 1, bagWith([item("chain-mail"), item("chest", { stored: true })], 100)).load!;
    expect(load).toEqual({ weight: 57, capacity: 255, drag: 510 });
    expect(deriveStats(build("fighter", { speciesId: "goliath" }), 1, bagWith([])).load!.capacity).toBe(510);
    // 1.55 GP is a gold, five silver and five copper coins.
    expect(deriveStats(build(), 1, bagWith([], 1.55)).load!.weight).toBe(0.2);
  });

  it("drops Speed to 5 ft over the limit", () => {
    const s = deriveStats(build(), 1, bagWith([{ name: "Statue", qty: 1, weight: 256 }]));
    expect(s.speed).toBe(5);
    expect(sumParts(s.breakdown.speed)).toBe(5);
    expect(deriveStats(build(), 1, bagWith([{ name: "Statue", qty: 1, weight: 255 }])).speed).toBe(30);
  });
});

describe("Attunement and magic items", () => {
  const magic = (name: string, extra: Partial<Item> = {}): Item => ({ name, qty: 1, attune: true, ...extra });

  it("allows three, and never two copies", () => {
    let items = [magic("A"), magic("B"), magic("C"), magic("D"), magic("a")];
    const again = inv.toggleAttuned(inv.toggleAttuned(items, 0) as Item[], 4);
    expect(again).toHaveProperty("error");
    for (const i of [0, 1, 2]) items = inv.toggleAttuned(items, i) as Item[];
    expect(inv.toggleAttuned(items, 3)).toHaveProperty("error");
    expect(inv.toggleAttuned(items, 3, 4)).not.toHaveProperty("error");
    expect((inv.toggleAttuned(items, 0) as Item[])[0].attuned).toBeUndefined();
    expect(inv.toggleAttuned([item("rope")], 0)).toHaveProperty("error");
  });

  it("lets a level 13 Thief attune to four", () => {
    const thief = effectiveInput(hero("rogue", {}), Array.from({ length: 12 }, (_, i) => ({ classId: "rogue", ...(i === 1 ? { subclass: "thief" } : {}) })));
    expect(inv.attunementLimit(thief, 13)).toBe(4);
    expect(inv.attunementLimit(build(), 1)).toBe(3);
  });

  it("adds magic bonuses only when they work", () => {
    const input = build();
    const plain = attack(input, [item("longsword")], "Longsword");
    const plus = attack(input, [item("longsword", { bonus: 1 })], "Longsword");
    expect(plus.attack).toBe(plain.attack! + 1);
    expect(plus.damage).not.toBe(plain.damage);
    const unattuned = attack(input, [item("longsword", { bonus: 2, attune: true })], "Longsword");
    expect(unattuned.attack).toBe(plain.attack);
    expect(attack(input, [item("longsword", { bonus: 2, attune: true, attuned: true })], "Longsword").attack).toBe(plain.attack! + 2);
  });

  it("adds a cloak's bonus to AC and every save while worn", () => {
    const input = build();
    const cloak = magic("Cloak", { ac: 1, saves: 1, attuned: true });
    const base = deriveStats(input, 1, bagWith([cloak]));
    const worn = deriveStats(input, 1, bagWith([{ ...cloak, equipped: true }]));
    expect(worn.armorClass).toBe(base.armorClass + 1);
    expect(worn.savingThrows.wis.mod).toBe(base.savingThrows.wis.mod + 1);
    // A magic Shield and suit both count.
    expect(deriveStats(input, 1, bagWith([item("chain-mail", { bonus: 1, equipped: true }), item("shield", { bonus: 2, equipped: true })])).armorClass).toBe(21);
  });
});

describe("rules from the book's text", () => {
  it("wears one of each kind of item, and any number of rings", () => {
    const worn = (name: string, extra: Partial<Item> = {}): Item => ({ name, qty: 1, ...extra });
    let items = [worn("Cloak A", { slot: "Cloak" }), worn("Cloak B", { slot: "Cloak" }), worn("Boots", { slot: "Footwear" }), worn("Ring 1", { ac: 1 }), worn("Ring 2", { saves: 1 })];
    for (const i of [0, 1, 2, 3, 4]) items = inv.toggleEquipped(items, i);
    expect(items.map((i) => !!i.equipped)).toEqual([false, true, true, true, true]);
  });

  it("keeps Attunement to a cursed item, but ends all of it on death", () => {
    const ring: Item = { name: "Ring", qty: 1, attune: true, attuned: true, cursed: true };
    expect(inv.toggleAttuned([ring], 0)).toHaveProperty("error");
    expect((inv.toggleAttuned([{ ...ring, cursed: undefined }], 0) as Item[])[0].attuned).toBeUndefined();
    const alive = { ...emptyPlay(), items: [ring] };
    expect(endAttunementOnDeath(alive, { ...alive, dead: true }).items![0].attuned).toBeUndefined();
    expect(endAttunementOnDeath(alive, { ...alive, hp: 0 }).items![0].attuned).toBe(true);
  });

  it("applies the penalties of armor you're not trained with", () => {
    const wizard = build("wizard", { spells: { cantrips: ["fire-bolt"], prepared: [] } });
    const s = deriveStats(wizard, 1, bagWith([item("chain-mail", { equipped: true }), item("dagger")]));
    expect(s.armorPenalty).toEqual({ untrained: true, stealth: true });
    expect(s.attacks.find((a) => a.name === "Dagger")!.notes[0]).toContain("Disadvantage");
    expect(s.attacks.find((a) => a.kind === "cantrip")!.notes[0]).toContain("can't cast");
    expect(deriveStats(build(), 1, bagWith([item("chain-mail", { equipped: true })])).armorPenalty).toEqual({ untrained: false, stealth: true });
  });

  it("prices refitting, and counts Iron Spikes one by one", () => {
    expect(inv.refitPrice(item("plate-armor"), 3)).toBe(450);
    expect(inv.canRefit(item("shield"))).toBe(false);
    expect(inv.canRefit(item("robe"))).toBe(true);
    expect(inv.itemsFor(gear("iron-spikes"))).toEqual([item("iron-spikes", { qty: 10 })]);
  });
});

describe("using things up", () => {
  it("recovers half the ammunition shot, rounded down", () => {
    let items = [item("arrows", { qty: 20 })];
    for (let i = 0; i < 5; i++) items = inv.spendSupply(items, "arrows");
    expect(left(items[0])).toBe(15);
    expect(inv.recoverAmmo(items, 0)).toEqual([{ ...item("arrows", { qty: 17 }), used: undefined }]);
    expect(inv.spendSupply([item("arrows", { qty: 1, used: 1 })], "arrows")).toEqual([item("arrows", { qty: 1, used: 1 })]);
    expect(inv.recoverAmmo([item("arrows", { qty: 1, used: 1 })], 0)).toEqual([]);
    expect(left(inv.removeItem([item("arrows", { qty: 5, used: 5 })], 0)[0])).toBe(0);
  });

  it("shows ammunition on the weapon, and says when it's gone", () => {
    const input = build();
    expect(attack(input, [item("longbow"), item("arrows", { qty: 20, used: 3 })], "Longbow").supply).toEqual({ id: "arrows", name: "Arrows", left: 17 });
    expect(attack(input, [item("longbow")], "Longbow").notes.join()).toContain("No Arrows left");
  });

  it("spends a Healer's Kit after ten uses", () => {
    let items = [item("healers-kit", { qty: 2 })];
    for (let i = 0; i < 10; i++) items = inv.consumeOne(items, 0);
    expect(items[0].qty).toBe(1);
    expect(items[0].used).toBeUndefined();
    for (let i = 0; i < 10; i++) items = inv.consumeOne(items, 0);
    expect(items).toEqual([]);
  });

  it("throws flasks with a Dexterity save against 8 + Dex + Proficiency Bonus", () => {
    const acid = attack(build(), [item("acid", { qty: 2 })], "Acid");
    expect(acid).toMatchObject({ kind: "item", damage: "2d6 Acid", save: { ability: "dex", dc: 11 }, supply: { left: 2 } });
    expect(attack(build(), [item("net")], "Net").supply).toBeUndefined();
    expect(attack(build(), [item("oil")], "Oil").damageParts).toEqual([{ label: "Oil", value: 5 }]);
  });

  it("explains every attack number", () => {
    const items = [item("acid"), item("oil"), item("torch"), item("longsword", { bonus: 3 }), item("longbow", { bonus: 1 })];
    for (const a of deriveStats(build(), 1, bagWith(items)).attacks) {
      expect(sumParts(a.hitParts ?? []), a.name).toBe(a.save ? a.save.dc : a.attack);
      const flat = /^\d+d\d+/.test(a.damage) ? Number(/^\d+d\d+([+-]\d+)?/.exec(a.damage)![1] ?? 0) : Number(a.damage.split(" ")[0]);
      expect(sumParts(a.damageParts ?? []), `${a.name} damage`).toBe(flat);
    }
  });
});

describe("weapon properties", () => {
  const notes = (input: EffectiveInput, items: Item[], name: string, level = 1) => attack(input, items, name, level).notes.join(" ");
  const weak = build("fighter", { baseScores: { str: 8, dex: 10, con: 14, int: 13, wis: 12, cha: 15 } });

  it("warns about Heavy weapons below 13", () => {
    expect(notes(weak, [item("greatsword")], "Greatsword")).toContain("needs Strength 13");
    expect(notes(weak, [item("longbow")], "Longbow")).toContain("needs Dexterity 13");
    expect(notes(build(), [item("greatsword")], "Greatsword")).not.toContain("Disadvantage");
  });

  it("warns about two hands with a Shield", () => {
    expect(notes(build(), [item("greatsword"), item("shield", { equipped: true })], "Greatsword")).toContain("take off the Shield");
    expect(notes(build(), [item("greatsword"), item("shield")], "Greatsword")).not.toContain("take off the Shield");
  });

  it("offers Light's extra attack only with a second Light weapon", () => {
    expect(notes(build(), [item("shortsword"), item("dagger")], "Shortsword")).toContain("Light: after attacking");
    expect(notes(build(), [item("shortsword")], "Shortsword")).not.toContain("Light: after attacking");
  });

  it("limits Loading weapons once you have Extra Attack", () => {
    const five = effectiveInput(hero("fighter", {}), Array.from({ length: 4 }, () => ({ classId: "fighter" })));
    expect(notes(five, [item("heavy-crossbow"), item("bolts")], "Heavy Crossbow", 5)).toContain("Loading");
    expect(notes(build(), [item("heavy-crossbow"), item("bolts")], "Heavy Crossbow")).not.toContain("Loading");
  });

  it("makes improvised weapons proficient only for a Tavern Brawler", () => {
    expect(attack(build(), [], "Improvised Weapon")).toMatchObject({ attack: 3, damage: "1d4+3 Bludgeoning" });
    expect(attack(build("fighter", { backgroundId: "sailor" }), [], "Improvised Weapon").attack).toBe(deriveStats(build("fighter", { backgroundId: "sailor" })).modifiers.str + 2);
  });
});

describe("crafting", () => {
  const smith = ["Smith's Tools"];

  it("takes half the price and a day per 10 GP", () => {
    const tools = [item("smiths-tools")];
    expect(inv.craftPlan(gear(ARMOR.find((a) => a.name.startsWith("Plate"))!.id), smith, tools)).toMatchObject({ days: 150, materials: 750 });
    expect(inv.craftPlan(gear("heavy-crossbow"), ["Woodcarver's Tools"], [item("woodcarvers-tools")])).toEqual({ tools: ["Woodcarver's Tools"], days: 5, materials: 25 });
    expect(inv.craftPlan(gear("heavy-crossbow"), [], [], 2).days).toBe(2.5);
    expect(inv.craftPlan(gear("potion-of-healing"), ["Herbalism Kit"], [item("herbalism-kit")])).toMatchObject({ days: 1, materials: 25 });
  });

  it("needs the tool, proficiency and materials", () => {
    const sword = gear("longsword");
    expect(inv.craft({ items: [item("smiths-tools")], gold: 100 }, sword, [])).toHaveProperty("error");
    expect(inv.craft({ items: [], gold: 100 }, sword, smith)).toHaveProperty("error");
    expect(inv.craft({ items: [item("smiths-tools")], gold: 7 }, sword, smith)).toHaveProperty("error");
    expect(ok(inv.craft({ items: [item("smiths-tools")], gold: 10 }, sword, smith))).toEqual({ items: [item("smiths-tools"), item("longsword")], gold: 2.5 });
  });

  it("scribes prepared spells with the scribe's numbers", () => {
    const wizard = build("wizard", { classSkills: ["arcana", "history"], spells: { cantrips: ["fire-bolt"], prepared: ["sleep"], spellbook: ["sleep", "shield"] } });
    const s = deriveStats(wizard, 1);
    const after = ok(inv.scribe(wizard, 1, s, { items: [], gold: 30 }, "sleep"));
    expect(after.gold).toBe(5);
    expect(after.items[0].name).toBe("Spell Scroll (Sleep)");
    expect(after.items[0].note).toContain(`Save DC ${s.spellcasting[0].saveDc}`);
    expect(inv.scribe(wizard, 1, s, { items: [], gold: 30 }, "shield")).toHaveProperty("error");
    const untrained = build("wizard", { classSkills: ["history"], spells: { cantrips: [], prepared: ["sleep"] } });
    expect(inv.scribe(untrained, 1, deriveStats(untrained, 1), { items: [], gold: 30 }, "sleep")).toHaveProperty("error");
  });

  it("Fast Crafting needs the feat and the tool, and its item is gone after a Long Rest", () => {
    const crafter = build("fighter", { backgroundId: "artisan", toolChoices: { background: ["Smith's Tools"] } });
    const s = deriveStats(crafter, 1);
    expect(inv.fastCraftOptions(crafter, s, [item("smiths-tools")]).map((g) => g.id)).toContain("caltrops");
    expect(inv.fastCraftOptions(crafter, s, [])).toEqual([]);
    expect(inv.fastCraftOptions(build(), s, [item("smiths-tools")])).toEqual([]);
    const play = { ...emptyPlay(), items: [item("caltrops", { temp: true }), item("rope")] };
    expect(longRest(play, s.maxHp).items).toEqual([item("rope")]);
  });

  it("saves with the play state", () => {
    const input = build();
    expect(playStateSchema.safeParse({ ...emptyPlay(), items: inv.startingItems(input), gold: 5 }).success).toBe(true);
  });
});
