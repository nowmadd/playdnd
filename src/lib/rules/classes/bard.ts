// Bard levels 2–20 and subclasses, from the 2024 Player's Handbook (the user's copy), in our own words.
// Numbers per level (Bardic Die, cantrips, prepared spells) live in progression.ts.

import type { AlwaysPreparedGroup, ClassChoice, LevelFeature, Subclass } from "../classFeatures";
import type { SpellListName } from "../types";

export const BARD_FEATURES: LevelFeature[] = [
  { level: 2, name: "Expertise", description: "Expertise in two of your skill proficiencies (Performance and Persuasion are good picks). Two more at level 9." },
  {
    level: 2,
    name: "Jack of All Trades",
    description: "Add half your Proficiency Bonus (rounded down) to ability checks with a skill you aren't proficient in, when the check doesn't already use your Proficiency Bonus.",
  },
  { level: 3, name: "Bard Subclass", description: "You join a college: Dance, Glamour, Lore or Valor, and gain each of its features at your Bard level or lower." },
  { level: 4, name: "Ability Score Improvement", description: "You gain the Ability Score Improvement feat or another feat you qualify for. Again at levels 8, 12 and 16." },
  {
    level: 5,
    name: "Font of Inspiration",
    description: "You regain all Bardic Inspiration on a Short or Long Rest. You can also expend a spell slot (no action) to regain one use.",
  },
  {
    level: 7,
    name: "Countercharm",
    description: "When you or a creature within 30 ft fails a save against being Charmed or Frightened, take a Reaction to have the save rerolled with Advantage.",
  },
  { level: 9, name: "Expertise", description: "Expertise in two more of your skill proficiencies." },
  {
    level: 10,
    name: "Magical Secrets",
    description:
      "Whenever your Prepared Spells number goes up (from this level on), the new spells can come from the Bard, Cleric, Druid or Wizard lists, and count as Bard spells. When you replace a prepared spell, the new one can come from those lists too.",
  },
  { level: 18, name: "Superior Inspiration", description: "When you roll Initiative, you regain Bardic Inspiration uses until you have two, if you have fewer." },
  { level: 19, name: "Epic Boon", description: "You gain an Epic Boon feat or another feat you qualify for. Boon of Spell Recall is recommended." },
  {
    level: 20,
    name: "Words of Creation",
    description: "Power Word Heal and Power Word Kill are always prepared. When you cast either, you can target a second creature within 10 ft of the first.",
  },
];

export const BARD_CHOICES: ClassChoice[] = [
  { id: "bard-expertise", label: "Expertise", kind: "expertise", gains: { 2: 2, 9: 2 }, note: "Expertise in skills you're proficient in." },
  { id: "lore-proficiencies", label: "Bonus Proficiencies", kind: "skill", gains: { 3: 3 }, subclass: "lore", note: "Proficiency in three skills of your choice." },
  {
    id: "magical-discoveries",
    label: "Magical Discoveries",
    kind: "spell",
    gains: { 6: 2 },
    subclass: "lore",
    spellPick: { lists: ["Cleric", "Druid", "Wizard"], cantrips: true },
    replaceOnLevelUp: true,
    note: "Two cantrips or spells you have slots for, from the Cleric, Druid or Wizard list. Always prepared; swap one whenever you gain a Bard level.",
  },
];

/** Magical Secrets: from level 10, new and replacement prepared spells can come from these lists. */
export const BARD_SPELL_LISTS: { level: number; lists: SpellListName[] }[] = [{ level: 10, lists: ["Cleric", "Druid", "Wizard"] }];

export const BARD_ALWAYS_PREPARED: AlwaysPreparedGroup[] = [{ level: 20, spells: ["power-word-heal", "power-word-kill"] }];

export const BARD_SUBCLASSES: Subclass[] = [
  {
    id: "dance",
    classId: "bard",
    name: "College of Dance",
    description: "Move in harmony with the cosmos: agility, speed and grace.",
    features: [
      {
        level: 3,
        name: "Dazzling Footwork",
        description:
          "Without armor or a Shield: Advantage on Performance checks that involve dancing; base AC 10 + Dex + Cha; when you spend Bardic Inspiration as part of an action, Bonus Action or Reaction, you can make an Unarmed Strike as part of it; your Unarmed Strikes can use Dex and deal your Bardic Inspiration die + Dex Bludgeoning (without spending the die).",
      },
      {
        level: 6,
        name: "Inspiring Movement",
        description: "When an enemy you can see ends its turn within 5 ft of you, spend a Reaction and a Bardic Inspiration use to move up to half your Speed; an ally within 30 ft can use their Reaction to do the same. This movement doesn't provoke Opportunity Attacks.",
      },
      {
        level: 6,
        name: "Tandem Footwork",
        description: "When you roll Initiative and aren't Incapacitated, spend a Bardic Inspiration use: roll the die, and you and allies within 30 ft who can see or hear you add the roll to Initiative.",
      },
      {
        level: 14,
        name: "Leading Evasion",
        description: "When a Dexterity save would halve damage, you take none on a success and half on a failure (not while Incapacitated). Creatures within 5 ft making the same save can share this.",
      },
    ],
  },
  {
    id: "glamour",
    classId: "bard",
    name: "College of Glamour",
    description: "Weave beguiling fey magic: beauty, terror and otherworldly majesty.",
    alwaysPrepared: [
      { level: 3, spells: ["charm-person", "mirror-image"] },
      { level: 6, spells: ["command"] },
    ],
    features: [
      {
        level: 3,
        name: "Beguiling Magic",
        description:
          "Charm Person and Mirror Image are always prepared. Right after you cast an Enchantment or Illusion spell with a slot, a creature you can see within 60 ft makes a Wisdom save or is Charmed or Frightened (your choice) for 1 minute, repeating the save each turn. Once per Long Rest, or restore it by spending a Bardic Inspiration use.",
      },
      {
        level: 3,
        name: "Mantle of Inspiration",
        description: "Bonus Action: spend a Bardic Inspiration use and roll it. Up to your Cha modifier (min 1) other creatures within 60 ft gain twice the roll in Temporary HP, and each can use its Reaction to move up to its Speed without provoking Opportunity Attacks.",
      },
      {
        level: 6,
        name: "Mantle of Majesty",
        description:
          "Command is always prepared. As a Bonus Action, cast Command without a slot and take on an unearthly look for 1 minute (Concentration); during it, cast Command as a Bonus Action each turn without a slot. Creatures Charmed by you fail the save automatically. Once per Long Rest, or restore it with a level 3+ slot.",
      },
      {
        level: 14,
        name: "Unbreakable Majesty",
        description: "Bonus Action: for 1 minute, the first time each turn a creature hits you, it must pass a Charisma save against your spell save DC or the attack misses. Once per Short or Long Rest.",
      },
    ],
  },
  {
    id: "lore",
    classId: "bard",
    name: "College of Lore",
    description: "Plumb the depths of magical knowledge, gathered from tomes, rites and tales.",
    features: [
      { level: 3, name: "Bonus Proficiencies", description: "Proficiency in three skills of your choice." },
      {
        level: 3,
        name: "Cutting Words",
        description: "When a creature you can see within 60 ft makes a damage roll or succeeds on an ability check or attack roll, take a Reaction and spend a Bardic Inspiration use: roll it and subtract the result from the creature's roll.",
      },
      {
        level: 6,
        name: "Magical Discoveries",
        description: "Learn two cantrips or spells you have slots for, from the Cleric, Druid or Wizard lists. They're always prepared, and whenever you gain a Bard level you can replace one with another that qualifies.",
      },
      { level: 14, name: "Peerless Skill", description: "When you fail an ability check or attack roll, spend a Bardic Inspiration use and add the roll to the d20. If it still fails, the use isn't spent." },
    ],
  },
  {
    id: "valor",
    classId: "bard",
    name: "College of Valor",
    description: "Sing the deeds of ancient heroes, and fight beside the heroes of today.",
    features: [
      {
        level: 3,
        name: "Combat Inspiration",
        description: "A creature with your Bardic Inspiration die can use it for Defense (Reaction when hit: add the roll to AC against that attack) or Offense (right after hitting: add the roll to the damage).",
      },
      { level: 3, name: "Martial Training", description: "Proficiency with Martial weapons and training with Medium armor and Shields. A Simple or Martial weapon can be your Spellcasting Focus for Bard spells." },
      { level: 6, name: "Extra Attack", description: "Attack twice when you take the Attack action. One of the attacks can be an action cantrip instead." },
      { level: 14, name: "Battle Magic", description: "After you cast a spell with a casting time of an action, you can make one weapon attack as a Bonus Action." },
    ],
  },
];
