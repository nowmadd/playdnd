// Damage cantrips: how they hit and what they deal, for attack rows on the sheet.
// SRD 5.2 cantrips are taken from docs/srd/07-spells.md; the Player's Handbook-only ones
// (Mind Sliver, Thorn Whip, Thunderclap, Toll the Dead, Word of Radiance) are from general knowledge.
// Cantrip damage dice grow at character levels 5, 11 and 17.
import type { Ability } from "./types";

export interface CantripAttack {
  /** "attack" uses the spell attack bonus; a save uses the spell save DC. */
  hit: "melee" | "ranged" | { save: Ability };
  /** Damage dice at level 1, e.g. "1d10". */
  dice: string;
  type: string;
  note?: string;
}

export const CANTRIP_ATTACKS: Record<string, CantripAttack> = {
  "acid-splash": { hit: { save: "dex" }, dice: "1d6", type: "Acid", note: "Up to two creatures within 5 ft of each other." },
  "chill-touch": { hit: "melee", dice: "1d10", type: "Necrotic", note: "Target can't regain HP until your next turn." },
  "eldritch-blast": { hit: "ranged", dice: "1d10", type: "Force", note: "Extra beams instead of extra dice: 2 at level 5, 3 at 11, 4 at 17." },
  "fire-bolt": { hit: "ranged", dice: "1d10", type: "Fire" },
  "mind-sliver": { hit: { save: "int" }, dice: "1d6", type: "Psychic", note: "Target subtracts 1d4 from its next save." },
  "poison-spray": { hit: "ranged", dice: "1d12", type: "Poison" },
  "produce-flame": { hit: "ranged", dice: "1d8", type: "Fire", note: "Throw the flame as a Magic action." },
  "ray-of-frost": { hit: "ranged", dice: "1d8", type: "Cold", note: "Speed −10 ft until your next turn." },
  "sacred-flame": { hit: { save: "dex" }, dice: "1d8", type: "Radiant", note: "No benefit from cover." },
  "shocking-grasp": { hit: "melee", dice: "1d8", type: "Lightning", note: "Target can't make Opportunity Attacks until its next turn." },
  "sorcerous-burst": { hit: "ranged", dice: "1d8", type: "Acid, Cold, Fire, Lightning, Poison, Psychic or Thunder", note: "Each 8 rolled adds another d8 (limit: spellcasting modifier)." },
  "starry-wisp": { hit: "ranged", dice: "1d8", type: "Radiant", note: "Target sheds light and can't be Invisible." },
  "thorn-whip": { hit: "melee", dice: "1d6", type: "Piercing", note: "Reach 30 ft; pull a Large or smaller target 10 ft." },
  thunderclap: { hit: { save: "con" }, dice: "1d6", type: "Thunder", note: "Every creature within 5 ft of you." },
  "toll-the-dead": { hit: { save: "wis" }, dice: "1d8", type: "Necrotic", note: "d12s instead if the target is missing any HP." },
  "vicious-mockery": { hit: { save: "wis" }, dice: "1d6", type: "Psychic", note: "Disadvantage on the target's next attack roll." },
  "word-of-radiance": { hit: { save: "con" }, dice: "1d6", type: "Radiant", note: "Creatures of your choice within 5 ft of you." },
};

/** Number of cantrip damage dice at a character level (1, 2 at 5, 3 at 11, 4 at 17). */
export function cantripDiceCount(level: number): number {
  return level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1;
}
