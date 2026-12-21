// Class features gained after level 1, and subclasses, from SRD 5.2 "Classes" (CC-BY-4.0).
// Full wording: docs/srd/03-classes.md. Level 1 features live in classes.ts.
// Classes are added one at a time; a class missing here can't level up yet.
// Wizard subclasses beyond the SRD's Evoker follow the 2024 Player's Handbook, summarized in our own words.

import { BARBARIAN_CHOICES, BARBARIAN_FEATURES, BARBARIAN_SUBCLASSES } from "./classes/barbarian";
import { CLERIC_CHOICES, CLERIC_FEATURES, CLERIC_SUBCLASSES } from "./classes/cleric";
import { MONK_FEATURES, MONK_SUBCLASSES } from "./classes/monk";
import { PALADIN_ALWAYS_PREPARED, PALADIN_CHOICES, PALADIN_FEATURES, PALADIN_SUBCLASSES } from "./classes/paladin";
import { RANGER_CHOICES, RANGER_FEATURES, RANGER_SUBCLASSES } from "./classes/ranger";
import { ROGUE_CHOICES, ROGUE_FEATURES, ROGUE_SUBCLASSES } from "./classes/rogue";
import { SORCERER_CHOICES, SORCERER_FEATURES, SORCERER_SUBCLASSES } from "./classes/sorcerer";
import { WARLOCK_ALWAYS_PREPARED, WARLOCK_CHOICES, WARLOCK_FEATURES, WARLOCK_SUBCLASSES } from "./classes/warlock";
export { LESSON_FEATS_WITH_PICKS } from "./classes/warlock";
import { FIGHTER_CHOICES, FIGHTER_FEATURES, FIGHTER_SUBCLASSES } from "./classes/fighter";
import { DRUID_CHOICES, DRUID_FEATURES, DRUID_SUBCLASSES } from "./classes/druid";
import { BARD_ALWAYS_PREPARED, BARD_CHOICES, BARD_FEATURES, BARD_SPELL_LISTS, BARD_SUBCLASSES } from "./classes/bard";
import type { Skill, SpellListName, SpellSchool } from "./types";

export interface LevelFeature {
  level: number;
  name: string;
  description: string;
}

/** One option of a class choice (a Metamagic option, an Eldritch Invocation, an Aspect of the Wilds…). */
export interface ChoiceOption {
  id: string;
  name: string;
  description: string;
  /** Class level needed to pick it. */
  minLevel?: number;
  /** A lower class level for one subclass (a Circle of the Moon druid's Wild Shape forms). */
  minLevelBySubclass?: Record<string, number>;
  /** Another option of the same choice that must be picked first (an Invocation's prerequisite). */
  requires?: string;
  /** Can be picked more than once (some Invocations). */
  repeatable?: boolean;
  /** A cantrip the character must know (Agonizing Blast for Eldritch Blast). */
  needsCantrip?: string;
}

/**
 * A choice a class (or subclass) makes as it levels: picks gained at given levels, kept from then on.
 * - "skill": proficiency in a skill from `skills`.
 * - "expertise": Expertise in a skill you're proficient in (from `skills`, or any).
 * - "weaponMastery": another weapon kind whose mastery property you can use.
 * - "option": one of `options`.
 * - "spell": a spell from `spellPick`'s lists, always prepared (Magical Discoveries, Mystic Arcanum).
 * - "tool": proficiency with a tool from `tools` (Student of War).
 */
export interface ClassChoice {
  id: string;
  label: string;
  kind: "skill" | "expertise" | "weaponMastery" | "option" | "spell" | "tool" | "language";
  /** New picks gained at each class level. */
  gains: Record<number, number>;
  /** Extra picks for one subclass (a Champion's Additional Fighting Style). */
  gainsBySubclass?: Record<string, Record<number, number>>;
  /** tool: which tools qualify. */
  tools?: string[];
  /** language: which languages qualify. */
  languages?: string[];
  skills?: Skill[];
  options?: ChoiceOption[];
  /** Only for this subclass. */
  subclass?: string;
  /** Only once another choice has this pick (Blessed Warrior cantrips need the Blessed Warrior option). */
  requires?: { choice: string; option: string };
  /** With `requires`: picks gained at the level the requirement is first met (Pact of the Tome's book). */
  onRequire?: number;
  /** Book of Shadows picks; a level 1 Pact of the Tome's picks (CharacterInput.tomeSpells) are the start. */
  tome?: "cantrips" | "rituals";
  /** When gaining a level, one earlier pick can be swapped for another. */
  replaceOnLevelUp?: boolean;
  /** …but only at levels where the choice gains new picks (Battle Master maneuvers). */
  replaceWhenGaining?: boolean;
  /** The level 1 pick this choice continues (a Warlock's first Invocation). */
  start?: "invocation" | "fightingStyle";
  /** option: the picks are Fighting Styles (they count for Fighting Style effects and feats). */
  fightingStyle?: boolean;
  /** weaponMastery: only Melee weapons (Barbarian). */
  meleeOnly?: boolean;
  /** The picks can be changed after this kind of rest (Aspect of the Wilds, a Circle of the Land's land). */
  restChange?: "longRest" | "shortOrLongRest";
  /** With `restChange`: only one pick changes per rest (a Druid's Wild Shape forms). */
  restChangeOne?: boolean;
  /** spell: which spells qualify. `levels` defaults to any level you have slots for. */
  spellPick?: { lists: SpellListName[]; levels?: number[]; cantrips?: boolean; ritual?: boolean };
  /** Text shown with the choice. */
  note?: string;
}

/** Spells a class always has prepared from a given level (Bard Words of Creation). */
export interface AlwaysPreparedGroup {
  level: number;
  spells: string[];
}

export interface Subclass {
  id: string;
  classId: string;
  name: string;
  description: string;
  features: LevelFeature[];
  /**
   * "Savant": two spells of this school (level 2 or lower) free at the subclass level, then one more of a
   * level you have slots for whenever you gain a new level of spell slots.
   */
  savantSchool?: SpellSchool;
  /** Spells always prepared from a given level; they don't count against the prepared list. */
  alwaysPrepared?: AlwaysPreparedGroup[];
  /** A cantrip known for free, not counted against cantrips known (another one if you already know it). */
  freeCantrip?: { level: number; spell: string; list: SpellListName };
  /** Fixed proficiencies the subclass gives at a level (Implements of Mercy). */
  grants?: { level: number; skills?: Skill[]; tools?: string[] }[];
  /** Always-prepared spells that depend on a class choice's pick (a Circle of the Land's land). */
  choiceSpells?: { choice: string; spells: Record<string, AlwaysPreparedGroup[]> };
}

/** Choices made while leveling, per class. Level 1 choices live in the creation wizard. */
export const CLASS_CHOICES: Record<string, ClassChoice[]> = {
  barbarian: BARBARIAN_CHOICES,
  bard: BARD_CHOICES,
  cleric: CLERIC_CHOICES,
  druid: DRUID_CHOICES,
  fighter: FIGHTER_CHOICES,
  paladin: PALADIN_CHOICES,
  ranger: RANGER_CHOICES,
  rogue: ROGUE_CHOICES,
  sorcerer: SORCERER_CHOICES,
  warlock: WARLOCK_CHOICES,
  wizard: [
    {
      id: "scholar",
      label: "Scholar",
      kind: "expertise",
      gains: { 2: 1 },
      skills: ["arcana", "history", "investigation", "medicine", "nature", "religion"],
      note: "Expertise in one of these skills you're proficient in.",
    },
  ],
};

export const CLASS_FEATURES: Record<string, LevelFeature[]> = {
  barbarian: BARBARIAN_FEATURES,
  bard: BARD_FEATURES,
  cleric: CLERIC_FEATURES,
  druid: DRUID_FEATURES,
  fighter: FIGHTER_FEATURES,
  monk: MONK_FEATURES,
  paladin: PALADIN_FEATURES,
  ranger: RANGER_FEATURES,
  rogue: ROGUE_FEATURES,
  sorcerer: SORCERER_FEATURES,
  warlock: WARLOCK_FEATURES,
  wizard: [
    {
      level: 2,
      name: "Scholar",
      description: "Choose Arcana, History, Investigation, Medicine, Nature or Religion, a skill you're proficient in. You have Expertise in it.",
    },
    { level: 3, name: "Wizard Subclass", description: "You gain a Wizard subclass, and each of its features at your Wizard level or lower." },
    {
      level: 4,
      name: "Ability Score Improvement",
      description: "You gain the Ability Score Improvement feat or another feat you qualify for. Again at levels 8, 12 and 16.",
    },
    {
      level: 5,
      name: "Memorize Spell",
      description: "When you finish a Short Rest, you can replace one level 1+ spell you have prepared with another level 1+ spell from your spellbook.",
    },
    {
      level: 18,
      name: "Spell Mastery",
      description:
        "Choose a level 1 and a level 2 spell in your spellbook with a casting time of an action. They're always prepared and you can cast them at their lowest level without a spell slot. After a Long Rest you can replace one with another eligible spell of the same level.",
    },
    { level: 19, name: "Epic Boon", description: "You gain an Epic Boon feat or another feat you qualify for. Boon of Spell Recall is recommended." },
    {
      level: 20,
      name: "Signature Spells",
      description:
        "Choose two level 3 spells in your spellbook. They're always prepared, and you can cast each once at level 3 without a spell slot, regaining that use on a Short or Long Rest.",
    },
  ],
};

/** Other spell lists a class can prepare from, from a given level (Bard Magical Secrets). */
export const CLASS_SPELL_LISTS: Record<string, { level: number; lists: SpellListName[] }[]> = {
  bard: BARD_SPELL_LISTS,
};

/** Spells a class always has prepared from a given level, on top of its level 1 ones. */
export const CLASS_ALWAYS_PREPARED: Record<string, AlwaysPreparedGroup[]> = {
  bard: BARD_ALWAYS_PREPARED,
  paladin: PALADIN_ALWAYS_PREPARED,
  warlock: WARLOCK_ALWAYS_PREPARED,
};

const savant = (school: string): LevelFeature => ({
  level: 3,
  name: `${school} Savant`,
  description: `Add two Wizard ${school} spells of level 2 or lower to your spellbook for free. Whenever you gain access to a new level of spell slots, add one Wizard ${school} spell of a level you have slots for, for free.`,
});

export const SUBCLASSES: Subclass[] = [
  ...BARBARIAN_SUBCLASSES,
  ...BARD_SUBCLASSES,
  ...CLERIC_SUBCLASSES,
  ...DRUID_SUBCLASSES,
  ...FIGHTER_SUBCLASSES,
  ...MONK_SUBCLASSES,
  ...PALADIN_SUBCLASSES,
  ...RANGER_SUBCLASSES,
  ...ROGUE_SUBCLASSES,
  ...SORCERER_SUBCLASSES,
  ...WARLOCK_SUBCLASSES,
  {
    id: "abjurer",
    classId: "wizard",
    name: "Abjurer",
    description: "Shield companions and banish foes: magic that blocks, banishes or protects.",
    savantSchool: "Abjuration",
    alwaysPrepared: [{ level: 10, spells: ["counterspell", "dispel-magic"] }],
    features: [
      savant("Abjuration"),
      {
        level: 3,
        name: "Arcane Ward",
        description:
          "When you cast an Abjuration spell with a slot, you can create a ward on yourself until you finish a Long Rest (once per Long Rest). It has HP equal to twice your Wizard level + your Intelligence modifier and takes damage for you (apply your Resistances first). Casting an Abjuration spell with a slot restores 2 × the slot's level; or, as a Bonus Action, expend a slot to restore 2 × its level.",
      },
      {
        level: 6,
        name: "Projected Ward",
        description: "When a creature you can see within 30 ft takes damage, you can use your Reaction to have your Arcane Ward absorb it. Damage beyond the ward's HP goes to the creature.",
      },
      {
        level: 10,
        name: "Spell Breaker",
        description:
          "Counterspell and Dispel Magic are always prepared. You can cast Dispel Magic as a Bonus Action and add your Proficiency Bonus to its ability check. If either spell fails to stop a spell, the slot isn't expended.",
      },
      { level: 14, name: "Spell Resistance", description: "You have Advantage on saving throws against spells and Resistance to the damage of spells." },
    ],
  },
  {
    id: "diviner",
    classId: "wizard",
    name: "Diviner",
    description: "Learn the secrets of the multiverse: discernment, remote viewing, supernatural knowledge and foresight.",
    savantSchool: "Divination",
    features: [
      savant("Divination"),
      {
        level: 3,
        name: "Portent",
        description:
          "When you finish a Long Rest, roll two d20s and record them. You can replace any D20 Test made by you or a creature you can see with one of these rolls, choosing before the roll, once per turn. Each roll can be used once; unused rolls are lost at your next Long Rest.",
      },
      {
        level: 6,
        name: "Expert Divination",
        description: "When you cast a Divination spell with a level 2+ slot, you regain one expended slot of a lower level (level 5 at most).",
      },
      {
        level: 10,
        name: "The Third Eye",
        description:
          "As a Bonus Action, gain one benefit until you start a Short or Long Rest: Darkvision 120 ft, read any language, or cast See Invisibility without a slot. Once per Short or Long Rest.",
      },
      { level: 14, name: "Greater Portent", description: "Roll three d20s for Portent instead of two." },
    ],
  },
  {
    id: "evoker",
    classId: "wizard",
    name: "Evoker",
    description: "Create explosive elemental effects: bitter cold, searing flame, rolling thunder, crackling lightning and burning acid.",
    savantSchool: "Evocation",
    features: [
      savant("Evocation"),
      {
        level: 3,
        name: "Potent Cantrip",
        description: "When a creature avoids your damaging cantrip (you miss, or it succeeds on the save), it still takes half the cantrip's damage but no other effect.",
      },
      {
        level: 6,
        name: "Sculpt Spells",
        description:
          "When you cast an Evocation spell that affects creatures you can see, choose up to 1 + the spell's level of them. They automatically succeed on their saves and take no damage instead of half.",
      },
      { level: 10, name: "Empowered Evocation", description: "Add your Intelligence modifier to one damage roll of any Wizard Evocation spell you cast." },
      {
        level: 14,
        name: "Overchannel",
        description:
          "When you cast a damaging Wizard spell with a level 1–5 slot, deal maximum damage on that turn. The first use is free; each further use before a Long Rest deals you 2d12 Necrotic per slot level (then 3d12, 4d12, …), ignoring Resistance and Immunity.",
      },
    ],
  },
  {
    id: "illusionist",
    classId: "wizard",
    name: "Illusionist",
    description: "Weave subtle spells of deception that dazzle the senses and make the impossible seem real.",
    savantSchool: "Illusion",
    alwaysPrepared: [{ level: 6, spells: ["summon-beast", "summon-fey"] }],
    freeCantrip: { level: 3, spell: "minor-illusion", list: "Wizard" },
    features: [
      savant("Illusion"),
      {
        level: 3,
        name: "Improved Illusions",
        description:
          "Cast Illusion spells without Verbal components; Illusion spells with a range of 10+ ft gain 60 ft of range. You know Minor Illusion (or another Wizard cantrip if you already know it), not counted against your cantrips; you can make both a sound and an image with one casting, and cast it as a Bonus Action.",
      },
      {
        level: 6,
        name: "Phantasmal Creatures",
        description:
          "Summon Beast and Summon Fey are always prepared. You can make either one Illusion (a spectral creature). You can cast the Illusion version of each without a slot, halving the creature's HP; once per Long Rest for each.",
      },
      {
        level: 10,
        name: "Illusory Self",
        description: "When a creature hits you with an attack roll, use your Reaction to make the attack miss with an illusory duplicate. Once per Short or Long Rest, or restore the use by expending a level 2+ slot.",
      },
      {
        level: 14,
        name: "Illusory Reality",
        description:
          "When you cast an Illusion spell with a slot, you can make one inanimate, nonmagical object in the illusion real as a Bonus Action while the spell lasts. It stays real for 1 minute and can't deal damage or give conditions.",
      },
    ],
  },
];

export const getSubclass = (id: string | undefined) => SUBCLASSES.find((s) => s.id === id);
export const subclassesFor = (classId: string) => SUBCLASSES.filter((s) => s.classId === classId);

/** Classes whose levels 2–20 are built, so they can level up. */
export const canLevelUp = (classId: string) => classId in CLASS_FEATURES;
