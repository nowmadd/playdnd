// 2024 rules: armor and starting equipment.
// Armor, prices and weights follow the SRD 5.2 tables; everything else money can buy is in gear.ts.
import type { StartingKit } from "./types";
import { WEAPONS, type Weapon } from "./weapons";

export type ArmorCategory = "Light" | "Medium" | "Heavy" | "Shield";

export interface Armor {
  id: string;
  name: string;
  category: ArmorCategory;
  /** Base AC (Shield: the bonus it adds). */
  ac: number;
  /** Minimum Strength; below it, Speed drops by 10 ft. */
  strength?: number;
  stealthDisadvantage?: boolean;
  /** Price in GP, from the SRD 5.2 Armor table. */
  cost: number;
  /** Pounds, from the same table. */
  weight: number;
}

/** How long armor takes to put on and take off. */
export const DON_TIMES: Record<ArmorCategory, string> = {
  Light: "1 minute to put on or take off",
  Medium: "5 minutes to put on, 1 minute to take off",
  Heavy: "10 minutes to put on, 5 minutes to take off",
  Shield: "a Utilize action to put on or take off",
};

type Row = [string, ArmorCategory, number, number?, boolean?];

const ROWS: Row[] = [
  ["Padded Armor", "Light", 11, undefined, true],
  ["Leather Armor", "Light", 11],
  ["Studded Leather Armor", "Light", 12],
  ["Hide Armor", "Medium", 12],
  ["Chain Shirt", "Medium", 13],
  ["Scale Mail", "Medium", 14, undefined, true],
  ["Breastplate", "Medium", 14],
  ["Half Plate Armor", "Medium", 15, undefined, true],
  ["Ring Mail", "Heavy", 14, undefined, true],
  ["Chain Mail", "Heavy", 16, 13, true],
  ["Splint Armor", "Heavy", 17, 15, true],
  ["Plate Armor", "Heavy", 18, 15, true],
  ["Shield", "Shield", 2],
];

const COST: Record<string, number> = { "Padded Armor": 5, "Leather Armor": 10, "Studded Leather Armor": 45, "Hide Armor": 10, "Chain Shirt": 50, "Scale Mail": 50, "Breastplate": 400, "Half Plate Armor": 750, "Ring Mail": 30, "Chain Mail": 75, "Splint Armor": 200, "Plate Armor": 1500, "Shield": 10 };

const WEIGHT: Record<string, number> = { "Padded Armor": 8, "Leather Armor": 10, "Studded Leather Armor": 13, "Hide Armor": 12, "Chain Shirt": 20, "Scale Mail": 45, "Breastplate": 20, "Half Plate Armor": 40, "Ring Mail": 40, "Chain Mail": 55, "Splint Armor": 60, "Plate Armor": 65, "Shield": 6 };

export const ARMOR: Armor[] = ROWS.map(([name, category, ac, strength, stealth]) => ({
  id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  name,
  category,
  ac,
  cost: COST[name],
  weight: WEIGHT[name],
  ...(strength ? { strength } : {}),
  ...(stealth ? { stealthDisadvantage: true } : {}),
}));

export const getArmor = (id: string) => ARMOR.find((a) => a.id === id);

/** Gold you can take instead of any background's items. */
export const BACKGROUND_GOLD = 50;

/**
 * Class starting equipment: the options the player picks one of.
 * The last option of every class is gold only.
 */
export const CLASS_EQUIPMENT: Record<string, StartingKit[]> = {
  barbarian: [
    { items: ["Greataxe", "4 Handaxes", "Explorer's Pack"], gp: 15 },
    { items: [], gp: 75 },
  ],
  bard: [
    { items: ["Leather Armor", "2 Daggers", "Musical Instrument (one of your choice)", "Entertainer's Pack"], gp: 19 },
    { items: [], gp: 90 },
  ],
  cleric: [
    { items: ["Chain Shirt", "Shield", "Mace", "Holy Symbol", "Priest's Pack"], gp: 7 },
    { items: [], gp: 110 },
  ],
  druid: [
    { items: ["Leather Armor", "Shield", "Sickle", "Quarterstaff (Druidic Focus)", "Explorer's Pack", "Herbalism Kit"], gp: 9 },
    { items: [], gp: 50 },
  ],
  fighter: [
    { items: ["Chain Mail", "Greatsword", "Flail", "8 Javelins", "Dungeoneer's Pack"], gp: 4 },
    { items: ["Studded Leather Armor", "Scimitar", "Shortsword", "Longbow", "20 Arrows", "Quiver", "Dungeoneer's Pack"], gp: 11 },
    { items: [], gp: 155 },
  ],
  monk: [
    { items: ["Spear", "5 Daggers", "Artisan's Tools or Musical Instrument (the one you chose)", "Explorer's Pack"], gp: 11 },
    { items: [], gp: 50 },
  ],
  paladin: [
    { items: ["Chain Mail", "Shield", "Longsword", "6 Javelins", "Holy Symbol", "Priest's Pack"], gp: 9 },
    { items: [], gp: 150 },
  ],
  ranger: [
    { items: ["Studded Leather Armor", "Scimitar", "Shortsword", "Longbow", "20 Arrows", "Quiver", "Druidic Focus (sprig of mistletoe)", "Explorer's Pack"], gp: 7 },
    { items: [], gp: 150 },
  ],
  rogue: [
    { items: ["Leather Armor", "2 Daggers", "Shortsword", "Shortbow", "20 Arrows", "Quiver", "Thieves' Tools", "Burglar's Pack"], gp: 8 },
    { items: [], gp: 100 },
  ],
  sorcerer: [
    { items: ["Spear", "2 Daggers", "Arcane Focus (crystal)", "Dungeoneer's Pack"], gp: 28 },
    { items: [], gp: 50 },
  ],
  warlock: [
    { items: ["Leather Armor", "Sickle", "2 Daggers", "Arcane Focus (orb)", "Book (occult lore)", "Scholar's Pack"], gp: 15 },
    { items: [], gp: 100 },
  ],
  wizard: [
    { items: ["2 Daggers", "Quarterstaff (Arcane Focus)", "Robe", "Spellbook", "Scholar's Pack"], gp: 5 },
    { items: [], gp: 55 },
  ],
};

export interface ParsedItem {
  text: string;
  quantity: number;
  weapon?: Weapon;
  armor?: Armor;
  /** The rest comes from the live inventory (items.ts): its own name, catalog id and working magic bonuses. */
  name?: string;
  id?: string;
  bonus?: number;
  ac?: number;
  saves?: number;
  /** Pieces left to use. */
  left?: number;
}

/** Read "2 Daggers" or "Quarterstaff (Arcane Focus)" and match weapons and armor by name. */
export function parseItem(text: string): ParsedItem {
  const m = /^(\d+) (.+)$/.exec(text);
  const quantity = m ? Number(m[1]) : 1;
  const name = (m ? m[2] : text).replace(/\s*\(.*\)$/, "").toLowerCase();
  const matches = (n: string) => name === n.toLowerCase() || name === `${n.toLowerCase()}s`;
  return {
    text,
    quantity,
    weapon: WEAPONS.find((w) => matches(w.name)),
    armor: ARMOR.find((a) => matches(a.name)),
  };
}

/** Describe a kit for display: "Greataxe, 4 Handaxes, Explorer's Pack, 15 GP". */
export function describeKit(kit: StartingKit): string {
  return [...kit.items, `${kit.gp} GP`].join(", ");
}

/** Something bought with starting gold: a weapon or armor from the tables, or any other item at its listed price. */
export interface Purchase {
  /** Weapon or armor id; absent for other items. */
  id?: string;
  name: string;
  /** Price per item in GP, before discounts. */
  cost: number;
  quantity: number;
}

/** Crafter feat: 20% off nonmagical items. */
export const CRAFTER_DISCOUNT = 0.2;

/** Format GP with silver and copper when needed: 2.35 → "2 GP 3 SP 5 CP". */
export function formatCoins(gp: number): string {
  const cp = Math.round(gp * 100);
  const parts = [[Math.floor(cp / 100), "GP"], [Math.floor((cp % 100) / 10), "SP"], [cp % 10, "CP"]] as const;
  const shown = parts.filter(([n]) => n > 0).map(([n, u]) => `${n} ${u}`);
  return shown.length ? shown.join(" ") : "0 GP";
}
