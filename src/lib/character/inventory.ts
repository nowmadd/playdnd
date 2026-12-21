// The inventory during play: what the character starts with, buying and selling, wearing armor, weight,
// Attunement, ammunition, using things up, and crafting. Rules: SRD 5.2 "Equipment" and "Carrying
// Capacity" (CC-BY-4.0; docs/srd/06-equipment.md, 08-rules-glossary.md). Pure functions only.

import { ARMOR, CRAFTER_DISCOUNT, FAST_CRAFTING, GAMING_SETS, NOT_CARRIED, SCROLL_COSTS, craftingTools, formatCoins, gearByName, getArmor, getGear, getSpell, type Gear, type Spell } from "../rules";
import { subclassOf, type EffectiveInput } from "./advancement";
import { gearOf, left, unitCost, type Item } from "./items";
import type { PlayState } from "./play";
import { alwaysPrepared } from "./prepare";
import { classesAt, deriveStats, featIds, startingInventory, type DerivedStats } from "./rules";

export interface Bag {
  items: Item[];
  gold: number;
}

/** A change to the bag, or why it can't be done. */
export type BagResult = Bag | { error: string };

const cents = (gp: number) => Math.round(gp * 100) / 100;
/** Same thing, so quantities add up: everything but the quantity and state matches. */
const sameItem = (a: Item, b: Item) => {
  const key = (i: Item) => JSON.stringify([i.id, i.name, i.weight, i.cost, i.bonus, i.ac, i.saves, i.setScore, i.attune, i.attuned, i.slot, i.cursed, i.temp, i.note, !!i.stored, !!i.equipped]);
  return key(a) === key(b);
};

/** Add items, joining them with the same kind already there. */
export function addItems(items: Item[], added: Item[]): Item[] {
  const out = [...items];
  for (const item of added) {
    const i = out.findIndex((x) => sameItem(x, item));
    if (i >= 0) out[i] = { ...out[i], qty: out[i].qty + item.qty };
    else out.push(item);
  }
  return out;
}

/** Catalog gear as inventory items: packs come unpacked, bundles as single pieces, mounts and ships stored. */
export function itemsFor(gear: Gear, quantity = 1): Item[] {
  if (gear.contents) return gear.contents.flatMap(([id, n]) => itemsFor(getGear(id)!, n * quantity));
  return [{ id: gear.id, name: gear.name, qty: quantity * (gear.bundle ?? 1), ...(NOT_CARRIED.includes(gear.group) ? { stored: true } : {}) }];
}

/** Items a kit names, like "4 Handaxes", "Oil (3 flasks)" or "Artisan's Tools (same as above)". */
function kitItems(text: string, input: EffectiveInput): Item[] {
  const lead = /^(\d+) (.+)$/.exec(text);
  let name = lead ? lead[2] : text;
  let qty = lead ? Number(lead[1]) : 1;
  const counted = /^(.+?) \((\d+) \w+\)$/.exec(name);
  if (counted && !gearByName(name)) [name, qty] = [counted[1], Number(counted[2])];
  const kind = /^(Artisan's Tools|Musical Instrument|Gaming Set)/.exec(name)?.[1];
  if (kind) {
    // The tool the character chose, from the background or the class.
    const chosen = input.toolChoices?.[name.includes("same as above") ? "background" : "class"]?.[0];
    // "Gaming Set (any)" isn't tied to a choice, so it's dice unless a gaming set was chosen.
    if (kind === "Gaming Set") name = chosen && (GAMING_SETS as readonly string[]).includes(chosen) ? chosen : "Dice Set";
    else name = chosen ?? name;
  }
  const gear = gearByName(name) ?? gearByName(name.replace(/\s*\(.*\)$/, ""));
  if (!gear) {
    // Something bought at a price you entered keeps that price.
    const cost = input.equipment?.purchases?.find((p) => !p.id && p.name === text.replace(/^\d+ /, ""))?.cost;
    return [{ name, qty, ...(cost ? { cost } : {}) }];
  }
  if (gear.contents) return itemsFor(gear, qty);
  // Keep what a kit adds in parentheses: "Book (prayers)", "Quarterstaff (Arcane Focus)".
  return [{ ...itemsFor(gear)[0], name: name.includes("(") ? name : gear.name, qty }];
}

/** The starting equipment as an inventory: packs unpacked, and the best armor and Shield you're trained with worn. */
export function startingItems(input: EffectiveInput): Item[] {
  const items = addItems([], startingInventory(input).items.flatMap((i) => kitItems(i.text, input)));
  return equipBest(items, deriveStats(input));
}

function equipBest(items: Item[], s: DerivedStats): Item[] {
  const trained = (id: string | undefined) => {
    const a = getArmor(id ?? "");
    return !!a && s.armorTraining.includes(a.category === "Shield" ? "Shields" : a.category);
  };
  // The sheet's AC note names the suit it counted ("Chain Mail (16), Shield +2").
  const suit = ARMOR.find((a) => a.category !== "Shield" && s.armorClassNote.startsWith(`${a.name} (`));
  return items.map((i) => (i.id && (i.id === suit?.id || (i.id === "shield" && trained(i.id))) ? { ...i, equipped: true } : i));
}

/** The inventory now: as changed during play, or the starting equipment. */
export const bagOf = (input: EffectiveInput, play: Pick<PlayState, "items" | "gold"> | undefined): Bag => ({
  items: play?.items ?? startingItems(input),
  gold: play?.gold ?? startingInventory(input).gp,
});

// --- Buying, selling, adding ----------------------------------------------------------------------

/** What an item costs this character: Crafter takes 20% off nonmagical items. */
export const buyPrice = (input: EffectiveInput, gear: Gear, quantity = 1) =>
  cents(gear.cost * quantity * (!gear.magic && featIds(input).includes("crafter") ? 1 - CRAFTER_DISCOUNT : 1));

/** Buy `quantity` (bundles for ammunition), or take it for free when it was found. */
export function buy(input: EffectiveInput, bag: Bag, gearId: string, quantity = 1, free = false): BagResult {
  const gear = getGear(gearId);
  if (!gear || quantity < 1) return { error: "Choose something to buy." };
  const price = free ? 0 : buyPrice(input, gear, quantity);
  if (price > bag.gold + 1e-9) return { error: `That costs ${formatCoins(price)}; you have ${formatCoins(bag.gold)}.` };
  return { items: addItems(bag.items, itemsFor(gear, quantity)), gold: cents(bag.gold - price) };
}

/** Take away some of one item (all of it when none is left). */
export function removeItem(items: Item[], index: number, quantity = 1): Item[] {
  return items.flatMap((x, i) => {
    if (i !== index) return [x];
    const qty = x.qty - quantity;
    if (qty <= 0) return [];
    // Shot ammunition is part of the count, so it can't outnumber what remains.
    return [{ ...x, qty, ...(x.used && gearOf(x)?.group === "Ammunition" ? { used: Math.min(x.used, qty) } : {}) }];
  });
}

/** Equipment sells for half its cost; you can ask for full value (gems, art objects, trade goods). */
export const sellPrice = (item: Item, quantity = 1, full = false) => Math.floor(unitCost(item) * quantity * (full ? 1 : 0.5) * 100 + 1e-6) / 100;

export function sell(bag: Bag, index: number, quantity = 1, full = false): BagResult {
  const item = bag.items[index];
  if (!item) return { error: "That item is gone." };
  const n = Math.min(quantity, left(item));
  if (n < 1) return { error: "There's none left to sell." };
  return { items: removeItem(bag.items, index, n), gold: cents(bag.gold + sellPrice(item, n, full)) };
}

/** Pay for a service, or anything else that isn't carried. */
export function pay(bag: Bag, gp: number): BagResult {
  if (gp > bag.gold + 1e-9) return { error: `That costs ${formatCoins(gp)}; you have ${formatCoins(bag.gold)}.` };
  return { ...bag, gold: cents(bag.gold - gp) };
}

// --- Wearing, storing, Attunement -----------------------------------------------------------------

/** Worn or held to matter: armor, a Shield, or a magic item that is worn or has a bonus while worn. */
export const wearable = (item: Item) => !!getArmor(item.id ?? "") || !!item.ac || !!item.saves || !!item.slot || !!item.setScore;

/** Split one off a stack, so one of two Shields can be worn. */
function splitOne(items: Item[], index: number, change: Partial<Item>): Item[] {
  const item = items[index];
  if (item.qty === 1) return items.map((x, i) => (i === index ? { ...x, ...change } : x));
  return items.flatMap((x, i) => (i === index ? [{ ...x, qty: 1, ...change }, { ...x, qty: x.qty - 1 }] : [x]));
}

const isShield = (item: Item) => getArmor(item.id ?? "")?.category === "Shield";
const isSuit = (item: Item) => !!getArmor(item.id ?? "") && !isShield(item);

/** Put on or take off. One suit of armor, one Shield and one of each kind of worn item at a time, so the other one comes off. */
export function toggleEquipped(items: Item[], index: number): Item[] {
  const item = items[index];
  if (!item || !wearable(item)) return items;
  if (item.equipped) return items.map((x, i) => (i === index ? { ...x, equipped: undefined } : x));
  const off = items.map((x) => (x.equipped && ((isSuit(item) && isSuit(x)) || (isShield(item) && isShield(x)) || (item.slot && item.slot === x.slot)) ? { ...x, equipped: undefined } : x));
  return splitOne(off, index, { equipped: true, stored: undefined });
}

/** Leave with a mount or at camp, or take back. */
export const toggleStored = (items: Item[], index: number): Item[] =>
  items.map((x, i) => (i === index ? { ...x, stored: x.stored ? undefined : true, ...(x.stored ? {} : { equipped: undefined }) } : x));

/** Items you can be attuned to: three, or four for a Thief with Use Magic Device (Rogue 13). */
export const attunementLimit = (input: EffectiveInput, level: number) =>
  classesAt(input, level).some((c) => c.view.classId === "rogue" && c.level >= 13 && subclassOf(c.view) === "thief") ? 4 : 3;

/** Attune (a Short Rest focused on the item) or end it. No more than the limit, and never two of the same item. */
export function toggleAttuned(items: Item[], index: number, limit = 3): Item[] | { error: string } {
  const item = items[index];
  if (!item?.attune) return { error: "That item doesn't need Attunement." };
  if (item.attuned && item.cursed) return { error: "It's cursed: the curse must be broken first, such as with Remove Curse." };
  if (item.attuned) return items.map((x, i) => (i === index ? { ...x, attuned: undefined } : x));
  const attuned = items.filter((x) => x.attuned);
  if (attuned.length >= limit) return { error: `You're already attuned to ${limit} items. End one first.` };
  if (attuned.some((x) => x.name.toLowerCase() === item.name.toLowerCase())) return { error: "You can't be attuned to two copies of the same item." };
  return splitOne(items, index, { attuned: true });
}

/** Variant rule, Equipment Sizes: having found armor or clothing altered to fit costs 1d4 × 10% of its price. */
export const refitPrice = (item: Item, d4: number) => cents(unitCost(item) * d4 * 0.1);
export const canRefit = (item: Item) => !!getArmor(item.id ?? "") && !isShield(item) || ["fine-clothes", "travelers-clothes", "robe", "costume"].includes(item.id ?? "");

// --- Using things ---------------------------------------------------------------------------------

/** Use one: a potion, a flask, a day of Rations, one of a Healer's Kit's ten uses, one piece of ammunition. */
export function consumeOne(items: Item[], index: number): Item[] {
  const item = items[index];
  const gear = item && gearOf(item);
  if (!item) return items;
  if (gear?.uses) {
    const used = (item.used ?? 0) + 1;
    if (used < gear.uses) return items.map((x, i) => (i === index ? { ...x, used } : x));
    return removeItem(items, index).map((x) => (x.id === item.id && x.used === item.used ? { ...x, used: undefined } : x));
  }
  if (gear?.group === "Ammunition") {
    // Keep the line when the last piece is shot, so half can still be recovered.
    if ((item.used ?? 0) >= item.qty) return items;
    return items.map((x, i) => (i === index ? { ...x, used: (x.used ?? 0) + 1 } : x));
  }
  return removeItem(items, index);
}

/** Use one of a kind of thing, wherever it is in the pack (shoot an Arrow, throw a flask). */
export function spendSupply(items: Item[], id: string): Item[] {
  const index = items.findIndex((x) => x.id === id && !x.stored && left(x) > 0);
  return index < 0 ? items : consumeOne(items, index);
}

/** After a fight, a minute's search recovers half the ammunition shot (round down); the rest is lost. */
export const recoverAmmo = (items: Item[], index: number): Item[] =>
  items.flatMap((x, i) => {
    if (i !== index || !x.used) return [x];
    const qty = x.qty - Math.ceil(x.used / 2);
    return qty > 0 ? [{ ...x, qty, used: undefined }] : [];
  });

// --- Crafting -------------------------------------------------------------------------------------

export interface CraftPlan {
  /** Tools that can make it; empty when the DM decides. */
  tools: string[];
  /** Days of work at 8 hours a day, shared by everyone working. */
  days: number;
  /** Raw materials in GP. */
  materials: number;
  /** Why this character can't make it, if so. */
  problem?: string;
}

/**
 * Crafting a nonmagical item: a tool that makes it (in hand, with proficiency), raw materials for half its
 * cost (round down) and a day per 10 GP of cost (round up), divided by the people working on it. A Potion
 * of Healing takes a Herbalism Kit, 25 GP and 1 day.
 */
export function craftPlan(gear: Gear, toolProficiencies: string[], items: Item[], workers = 1): CraftPlan {
  const tools = craftingTools(gear.id);
  const potion = gear.id === "potion-of-healing";
  const materials = potion ? 25 : Math.floor(gear.cost * 50 + 1e-6) / 100;
  const days = Math.round((potion ? 1 : Math.max(1, Math.ceil(gear.cost / 10 - 1e-9))) * (100 / Math.max(1, workers))) / 100;
  const known = tools.filter((t) => toolProficiencies.includes(t));
  const owned = known.some((t) => items.some((i) => gearOf(i)?.name === t));
  const problem = !tools.length
    ? undefined
    : !known.length
      ? `Needs proficiency with ${tools.join(" or ")}.`
      : !owned
        ? `You need ${known.join(" or ")} with you.`
        : undefined;
  return { tools, days, materials, ...(problem ? { problem } : {}) };
}

export function craft(bag: Bag, gear: Gear, toolProficiencies: string[], workers = 1): BagResult {
  const plan = craftPlan(gear, toolProficiencies, bag.items, workers);
  if (plan.problem) return { error: plan.problem };
  const paid = pay(bag, plan.materials);
  if ("error" in paid) return paid;
  return { items: addItems(paid.items, itemsFor(gear)), gold: paid.gold };
}

/** Spells this character can scribe: prepared ones and class cantrips. */
export function scribableSpells(input: EffectiveInput, level: number): { spell: Spell; classId: string }[] {
  const seen = new Set<string>();
  return classesAt(input, level)
    .flatMap(({ view, level: at }) => [...(view.spells?.cantrips ?? []), ...(view.spells?.prepared ?? []), ...alwaysPrepared(view, at)].map((id) => ({ id, classId: view.classId })))
    .flatMap(({ id, classId }) => {
      const spell = getSpell(id);
      if (!spell || seen.has(id)) return [];
      seen.add(id);
      return [{ spell, classId }];
    })
    .sort((a, b) => a.spell.level - b.spell.level || a.spell.name.localeCompare(b.spell.name));
}

/** Scribe a Spell Scroll: Arcana or Calligrapher's Supplies, the spell prepared, and the table's time and cost. */
export function scribe(input: EffectiveInput, level: number, s: DerivedStats, bag: Bag, spellId: string): BagResult {
  if (!canScribe(s)) return { error: "Needs proficiency in Arcana or with Calligrapher's Supplies." };
  const found = scribableSpells(input, level).find((x) => x.spell.id === spellId);
  if (!found) return { error: "You need the spell prepared." };
  const cost = SCROLL_COSTS[found.spell.level].gp;
  const paid = pay(bag, cost);
  if ("error" in paid) return paid;
  const casting = s.spellcasting.find((c) => c.classId === found.classId) ?? s.spellcasting[0];
  // The scroll keeps its scribe's numbers, and a cantrip works at the scribe's level.
  const note = `Save DC ${casting?.saveDc ?? 13}, attack +${casting?.attack ?? 5}${found.spell.level === 0 ? `, cast as if by a level ${level} caster` : ""}. Used up by the casting.`;
  return { items: addItems(paid.items, [{ name: `Spell Scroll (${found.spell.name})`, qty: 1, weight: 0, cost: cost * 2, note }]), gold: paid.gold };
}

export const canScribe = (s: DerivedStats) => s.skills.arcana.proficient || s.tools.includes("Calligrapher's Supplies");

/** Crafter feat: what Fast Crafting can make after a Long Rest, with the tools this character knows and has. */
export function fastCraftOptions(input: EffectiveInput, s: DerivedStats, items: Item[]): Gear[] {
  if (!featIds(input).includes("crafter")) return [];
  const ids = Object.entries(FAST_CRAFTING).filter(([tool]) => s.tools.includes(tool) && items.some((i) => gearOf(i)?.name === tool)).flatMap(([, list]) => list);
  return [...new Set(ids)].flatMap((id) => getGear(id) ?? []);
}
