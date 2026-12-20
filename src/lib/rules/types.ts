// Shared rules types for the 2024 ruleset (SRD 5.2).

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
  spellcasting?: { ability: Ability };
}

export interface Background {
  id: string;
  name: string;
  /** The three abilities this background can raise. */
  abilities: [Ability, Ability, Ability];
  originFeat: string; // feat id
  skills: [Skill, Skill];
  tool: string;
  equipment: string;
}

export interface Feat {
  id: string;
  name: string;
  category: "origin";
  description: string;
  /** Magic Initiate can be taken more than once (with different spell lists). */
  repeatable?: boolean;
}

export type ScoreMethod = "standard" | "pointBuy" | "roll";

/** How the background's ability bonuses are applied. */
export type BackgroundBonus =
  | { mode: "2-1"; plus2: Ability; plus1: Ability }
  | { mode: "1-1-1" };
