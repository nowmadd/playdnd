// Shared rules types for the 2024 ruleset (SRD 5.2).

import type { ToolKind } from "./abilities";

export const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"] as const;
export type Ability = (typeof ABILITIES)[number];

export type AbilityScores = Record<Ability, number>;

export const SKILLS = [
  "acrobatics",
  "animalHandling",
  "arcana",
  "athletics",
  "deception",
  "history",
  "insight",
  "intimidation",
  "investigation",
  "medicine",
  "nature",
  "perception",
  "performance",
  "persuasion",
  "religion",
  "sleightOfHand",
  "stealth",
  "survival",
] as const;
export type Skill = (typeof SKILLS)[number];

export type Size = "Small" | "Medium";

/** A choice the player makes inside a species (e.g. elven lineage, draconic ancestry). */
export interface SpeciesOption {
  id: string;
  name: string;
  description: string;
  spells?: SpeciesSpells;
}

/** Spells a species or lineage grants (spell ids). Leveled ones are cast once per Long Rest without a slot. */
export interface SpeciesSpells {
  cantrips: string[];
  /** Always prepared from level 1 (Forest Gnome: Speak with Animals). */
  level1?: string;
  level3?: string;
  level5?: string;
}

export interface Trait {
  name: string;
  description: string;
}

export interface Species {
  id: string;
  name: string;
  /** Sizes the player may pick from. */
  sizes: Size[];
  speed: number;
  /** Darkvision range in feet, 0 if none. Some options override this. */
  darkvision: number;
  traits: Trait[];
  /** Required sub-choice (lineage, ancestry, legacy), if any. */
  option?: {
    label: string;
    choices: (SpeciesOption & { speed?: number; darkvision?: number })[];
  };
  /** Number of extra skill proficiencies of the player's choice (Human: 1). */
  bonusSkillChoices?: number;
  /** Skills the player picks one of (Elf Keen Senses). */
  skillChoiceFrom?: Skill[];
  /** Grants an Origin feat of the player's choice (Human: Versatile). */
  bonusOriginFeat?: boolean;
  /** Extra HP per character level (Dwarf: 1). */
  hpPerLevel?: number;
  /** Lineage/legacy spells: the player picks Int, Wis or Cha as their spellcasting ability. */
  spellAbilityChoice?: boolean;
  /** Spells every member of the species gets (Aasimar Light, Tiefling Thaumaturgy). */
  spells?: SpeciesSpells;
}

export interface ClassDef {
  id: string;
  name: string;
  hitDie: 6 | 8 | 10 | 12;
  primaryAbilities: Ability[];
  savingThrows: [Ability, Ability];
  skillChoices: { count: number; from: Skill[] | "any" };
  armor: string[];
  weapons: string[];
  tools: string[];
  /** Level 1 features, by name and short summary. */
  features: Trait[];
  /** Unarmored Defense formula, if the class has one. */
  unarmoredDefense?: Ability[];
  spellcasting?: {
    ability: Ability;
    list: SpellListName;
    /** Cantrips known at level 1. */
    cantrips: number;
    /** Level 1 spells prepared at level 1. */
    prepared: number;
    /** Wizard: level 1 spells written in the spellbook. */
    spellbook?: number;
    /** Spells always prepared that don't count against the limit. */
    alwaysPrepared?: string[];
  };
  /** Options picked at level 1 (Fighting Style, Divine Order, ...). */
  level1Choices?: ClassChoiceKind[];
  /** Number of skills that get Expertise at level 1 (Rogue: 2). */
  expertise?: number;
  /** Languages the class grants automatically (Druidic, Thieves' Cant). */
  languages?: string[];
  /** Extra languages of the player's choice (Rogue: 1, may be rare). */
  bonusLanguages?: number;
  /** Weapon Mastery at level 1: how many kinds, and whether only melee weapons qualify (Barbarian). */
  weaponMastery?: { count: number; meleeOnly?: boolean };
  /** Tool proficiencies the player picks (Bard: 3 instruments; Monk: 1 artisan tool or instrument). */
  toolChoice?: { count: number; kinds: ToolKind[] };
}

export type ClassChoiceKind = "fightingStyle" | "divineOrder" | "primalOrder" | "invocation";

export interface Background {
  id: string;
  name: string;
  /** The three abilities this background can raise. */
  abilities: [Ability, Ability, Ability];
  originFeat: string; // feat id
  /** Spell list for backgrounds that grant Magic Initiate. */
  magicInitiateList?: MagicInitiateList;
  skills: [Skill, Skill];
  tool: string;
  /** When the tool is "one kind of ...", the kind the player picks from. */
  toolChoice?: ToolKind;
  /** Option A of the background's starting equipment. Option B is always 50 GP. */
  equipment: StartingKit;
}

/** A starting-equipment option: items (weapons and armor are matched by name) plus gold. */
export interface StartingKit {
  items: string[];
  gp: number;
}

export interface Feat {
  id: string;
  name: string;
  category: "origin" | "general" | "fightingStyle" | "epicBoon";
  description: string;
  /** Magic Initiate can be taken more than once (with different spell lists). */
  repeatable?: boolean;
  /** Tool proficiencies the feat lets the player pick (Crafter, Musician); `from` narrows the kind (Crafter: Fast Crafting tools). */
  toolChoice?: { count: number; kind: ToolKind; from?: string[] };
}

export type MagicInitiateList = Extract<SpellListName, "Cleric" | "Druid" | "Wizard">;

/** "manual": scores typed in from an existing sheet (a character joining a running campaign). */
export type ScoreMethod = "standard" | "pointBuy" | "roll" | "manual";

/** How the background's ability bonuses are applied. */
export type BackgroundBonus =
  | { mode: "2-1"; plus2: Ability; plus1: Ability }
  | { mode: "1-1-1" };

export type SpellListName = "Bard" | "Cleric" | "Druid" | "Paladin" | "Ranger" | "Sorcerer" | "Warlock" | "Wizard";

export type SpellSchool =
  | "Abjuration"
  | "Conjuration"
  | "Divination"
  | "Enchantment"
  | "Evocation"
  | "Illusion"
  | "Necromancy"
  | "Transmutation";
