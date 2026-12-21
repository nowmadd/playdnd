// One line of a character's inventory during play. Kept apart from inventory.ts so play.ts can use the
// schema without importing the rules engine.

import { z } from "zod";
import { getGear, type Gear } from "../rules/gear";

/** Worn magic items you can only wear one of (or one pair of). Rings and the like have no slot. */
export const SLOTS = ["Cloak", "Footwear", "Gloves", "Bracers", "Headwear"] as const;

export const itemSchema = z.object({
  /** Catalog id (gear.ts); absent for things that aren't in the catalog. */
  id: z.string().max(60).optional(),
  name: z.string().trim().min(1).max(80),
  qty: z.number().int().min(1).max(99999),
  /** Pounds and GP for one, for things that aren't in the catalog. */
  weight: z.number().min(0).max(100000).optional(),
  cost: z.number().min(0).max(1_000_000).optional(),
  /** Worn (armor, a cloak) or held (a Shield). */
  equipped: z.boolean().optional(),
  /** Left with a mount or at camp: it doesn't weigh you down and can't be used. */
  stored: z.boolean().optional(),
  /** A magic item: its bonus to attack and damage (weapon) or AC (armor), and flat bonuses while worn. */
  bonus: z.number().int().min(0).max(3).optional(),
  ac: z.number().int().min(0).max(3).optional(),
  saves: z.number().int().min(0).max(3).optional(),
  /** What it's worn as, when only one of that kind can be worn. */
  slot: z.enum(SLOTS).optional(),
  /** A curse: Attunement can't be ended until it's broken (Remove Curse). */
  cursed: z.boolean().optional(),
  /** Needs Attunement, and whether you're attuned to it. */
  attune: z.boolean().optional(),
  attuned: z.boolean().optional(),
  /** Uses spent of the open one (Healer's Kit), or pieces of ammunition shot since the last recovery. */
  used: z.number().int().min(0).max(99999).optional(),
  /** Sets an ability score while worn, if higher (Amulet of Health: Constitution 19). */
  setScore: z.object({ ability: z.enum(["str", "dex", "con", "int", "wis", "cha"]), value: z.number().int().min(1).max(30) }).optional(),
  /** Fast Crafting (Crafter feat): falls apart at the next Long Rest. */
  temp: z.boolean().optional(),
  note: z.string().max(300).optional(),
});

export type Item = z.infer<typeof itemSchema>;

export const gearOf = (item: Item): Gear | undefined => getGear(item.id);

/** Pounds and GP for one piece (one arrow, not one bundle). */
export function unitWeight(item: Item): number {
  const gear = gearOf(item);
  return item.weight ?? (gear ? gear.weight / (gear.bundle ?? 1) : 0);
}
export function unitCost(item: Item): number {
  const gear = gearOf(item);
  return item.cost ?? (gear ? gear.cost / (gear.bundle ?? 1) : 0);
}

/** Pieces left to use: ammunition shot since the last recovery is still counted in `qty`. */
export const left = (item: Item) => (gearOf(item)?.group === "Ammunition" ? item.qty - (item.used ?? 0) : item.qty);

/** Its magic works: it doesn't need Attunement, or you're attuned to it. */
export const magicActive = (item: Item) => !item.attune || !!item.attuned;
