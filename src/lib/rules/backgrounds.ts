import type { Background, Feat } from "./types";

// The four backgrounds and four Origin feats in SRD 5.2.

export const FEATS: Feat[] = [
  {
    id: "alert",
    name: "Alert",
    category: "origin",
    description:
      "Add your Proficiency Bonus to Initiative rolls. Right after you roll Initiative, you can swap your Initiative with that of one willing ally in the same combat.",
  },
  {
    id: "magic-initiate",
    name: "Magic Initiate",
    category: "origin",
    repeatable: true,
    description:
      "Learn two cantrips and one level 1 spell from the Cleric, Druid or Wizard spell list. You can cast the level 1 spell once without a spell slot per Long Rest, and with any spell slots you have.",
  },
  {
    id: "savage-attacker",
    name: "Savage Attacker",
    category: "origin",
    description:
      "Once per turn when you hit a target with a weapon, you can roll the weapon's damage dice twice and use either roll.",
  },
  {
    id: "skilled",
    name: "Skilled",
    category: "origin",
    repeatable: true,
    description: "You gain proficiency in any combination of three skills or tools of your choice.",
  },
];

export const BACKGROUNDS: Background[] = [
  {
    id: "acolyte",
    name: "Acolyte",
    abilities: ["int", "wis", "cha"],
    originFeat: "magic-initiate",
    skills: ["insight", "religion"],
    tool: "Calligrapher's Supplies",
    equipment:
      "Choose A or B: (A) Calligrapher's Supplies, Book (prayers), Holy Symbol, Parchment (10 sheets), Robe, 8 GP; or (B) 50 GP",
  },
  {
    id: "criminal",
    name: "Criminal",
    abilities: ["dex", "con", "int"],
    originFeat: "alert",
    skills: ["sleightOfHand", "stealth"],
    tool: "Thieves' Tools",
    equipment:
      "Choose A or B: (A) 2 Daggers, Thieves' Tools, Crowbar, 2 Pouches, Traveler's Clothes, 16 GP; or (B) 50 GP",
  },
  {
    id: "sage",
    name: "Sage",
    abilities: ["con", "int", "wis"],
    originFeat: "magic-initiate",
    skills: ["arcana", "history"],
    tool: "Calligrapher's Supplies",
    equipment:
      "Choose A or B: (A) Quarterstaff, Calligrapher's Supplies, Book (history), Parchment (8 sheets), Robe, 8 GP; or (B) 50 GP",
  },
  {
    id: "soldier",
    name: "Soldier",
    abilities: ["str", "dex", "con"],
    originFeat: "savage-attacker",
    skills: ["athletics", "intimidation"],
    tool: "One kind of Gaming Set",
    equipment:
      "Choose A or B: (A) Spear, Shortbow, 20 Arrows, Gaming Set, Healer's Kit, Quiver, Traveler's Clothes, 14 GP; or (B) 50 GP",
  },
];

/** Magic Initiate spell list granted by each background that gives the feat. */
export const MAGIC_INITIATE_LIST: Record<string, string> = {
  acolyte: "Cleric",
  sage: "Wizard",
};
