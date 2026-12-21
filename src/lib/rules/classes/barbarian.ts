// Barbarian levels 2–20 and subclasses, from the 2024 Player's Handbook (the user's copy), in our own words.
// Numbers per level (Rages, Rage Damage, Weapon Mastery) live in progression.ts.

import type { ClassChoice, LevelFeature, Subclass } from "../classFeatures";

export const BARBARIAN_FEATURES: LevelFeature[] = [
  { level: 2, name: "Danger Sense", description: "Advantage on Dexterity saving throws unless you have the Incapacitated condition." },
  {
    level: 2,
    name: "Reckless Attack",
    description: "When you make your first attack roll on your turn, you can attack recklessly: Advantage on Strength attack rolls until the start of your next turn, but attack rolls against you have Advantage too.",
  },
  {
    level: 3,
    name: "Primal Knowledge",
    description: "Proficiency in another Barbarian skill. While raging, you can make Acrobatics, Intimidation, Perception, Stealth or Survival checks as Strength checks.",
  },
  { level: 5, name: "Extra Attack", description: "You attack twice, instead of once, whenever you take the Attack action on your turn." },
  { level: 5, name: "Fast Movement", description: "Your Speed increases by 10 feet while you aren't wearing Heavy armor." },
  { level: 7, name: "Feral Instinct", description: "Advantage on Initiative rolls." },
  { level: 7, name: "Instinctive Pounce", description: "As part of the Bonus Action to enter your Rage, you can move up to half your Speed." },
  {
    level: 9,
    name: "Brutal Strike",
    description:
      "When you use Reckless Attack, you can give up Advantage on one Strength attack roll (that doesn't have Disadvantage). On a hit it deals an extra 1d10 damage and one effect: Forceful Blow (push 15 ft, then you can move half your Speed toward it without provoking) or Hamstring Blow (its Speed −15 ft until your next turn).",
  },
  {
    level: 11,
    name: "Relentless Rage",
    description: "If you drop to 0 HP while raging and don't die outright, make a DC 10 Constitution save; on a success your HP become twice your Barbarian level. The DC rises by 5 each use and resets on a Short or Long Rest.",
  },
  {
    level: 13,
    name: "Improved Brutal Strike",
    description: "New Brutal Strike effects: Staggering Blow (Disadvantage on its next save, no Opportunity Attacks until your next turn) and Sundering Blow (the next attack by someone else against it gets +5).",
  },
  {
    level: 15,
    name: "Persistent Rage",
    description: "When you roll Initiative you can regain all Rage uses (once per Long Rest). Your Rage lasts 10 minutes without being extended and ends early only if you're Unconscious or don Heavy armor.",
  },
  { level: 17, name: "Improved Brutal Strike", description: "Brutal Strike deals 2d10 extra damage, and you can use two different effects." },
  { level: 18, name: "Indomitable Might", description: "If your total for a Strength check or Strength save is less than your Strength score, use the score instead." },
  { level: 20, name: "Primal Champion", description: "Your Strength and Constitution scores increase by 4, to a maximum of 25." },
];

export const BARBARIAN_CHOICES: ClassChoice[] = [
  {
    id: "primal-knowledge",
    label: "Primal Knowledge",
    kind: "skill",
    gains: { 3: 1 },
    skills: ["animalHandling", "athletics", "intimidation", "nature", "perception", "survival"],
    note: "Proficiency in another skill from the Barbarian list.",
  },
  {
    id: "barbarian-mastery",
    label: "Weapon Mastery",
    kind: "weaponMastery",
    gains: { 4: 1, 10: 1 },
    meleeOnly: true,
    note: "Use the mastery property of one more kind of Simple or Martial Melee weapon.",
  },
  {
    id: "aspect-of-the-wilds",
    label: "Aspect of the Wilds",
    kind: "option",
    gains: { 6: 1 },
    subclass: "wild-heart",
    restChange: "longRest",
    note: "You can change this choice whenever you finish a Long Rest.",
    options: [
      { id: "owl", name: "Owl", description: "Darkvision 60 ft, or +60 ft if you already have it." },
      { id: "panther", name: "Panther", description: "A Climb Speed equal to your Speed." },
      { id: "salmon", name: "Salmon", description: "A Swim Speed equal to your Speed." },
    ],
  },
];

export const BARBARIAN_SUBCLASSES: Subclass[] = [
  {
    id: "berserker",
    classId: "barbarian",
    name: "Path of the Berserker",
    description: "Channel Rage into violent fury.",
    features: [
      { level: 3, name: "Frenzy", description: "If you use Reckless Attack while raging, the first target you hit with a Strength attack on your turn takes extra damage: a number of d6s equal to your Rage Damage bonus." },
      { level: 6, name: "Mindless Rage", description: "Immunity to Charmed and Frightened while raging; entering a Rage ends those conditions on you." },
      { level: 10, name: "Retaliation", description: "When a creature within 5 ft damages you, use your Reaction to make one melee attack against it." },
      {
        level: 14,
        name: "Intimidating Presence",
        description: "Bonus Action: creatures of your choice in a 30-ft Emanation make a Wisdom save (DC 8 + Str mod + PB) or are Frightened for 1 minute (save at end of each turn). Once per Long Rest, or restore it by spending a Rage use.",
      },
    ],
  },
  {
    id: "wild-heart",
    classId: "barbarian",
    name: "Path of the Wild Heart",
    description: "Walk in community with the animal world.",
    features: [
      { level: 3, name: "Animal Speaker", description: "Cast Beast Sense and Speak with Animals, only as Rituals. Wisdom is your spellcasting ability for them." },
      {
        level: 3,
        name: "Rage of the Wilds",
        description: "Each time you rage, choose: Bear (Resistance to every damage type except Force, Necrotic, Psychic and Radiant), Eagle (Disengage and Dash as part of the Bonus Action, and as a Bonus Action while raging) or Wolf (allies have Advantage on attacks against enemies within 5 ft of you).",
      },
      { level: 6, name: "Aspect of the Wilds", description: "Choose Owl (Darkvision 60 ft or +60 ft), Panther (Climb Speed) or Salmon (Swim Speed); change it on a Long Rest." },
      { level: 10, name: "Nature Speaker", description: "Cast Commune with Nature, only as a Ritual. Wisdom is your spellcasting ability for it." },
      {
        level: 14,
        name: "Power of the Wilds",
        description: "Each time you rage, choose: Falcon (Fly Speed while unarmored), Lion (enemies within 5 ft have Disadvantage attacking anyone but you or another such Barbarian) or Ram (knock a Large or smaller creature Prone when you hit it with a melee attack).",
      },
    ],
  },
  {
    id: "world-tree",
    classId: "barbarian",
    name: "Path of the World Tree",
    description: "Trace the roots and branches of the multiverse.",
    features: [
      {
        level: 3,
        name: "Vitality of the Tree",
        description: "When you rage, gain Temporary HP equal to your Barbarian level. At the start of each of your turns while raging, give another creature within 10 ft Temporary HP: d6s equal to your Rage Damage bonus (they vanish when the Rage ends).",
      },
      {
        level: 6,
        name: "Branches of the Tree",
        description: "Reaction when a creature you can see starts its turn within 30 ft while you rage: it makes a Strength save (DC 8 + Str mod + PB) or is teleported next to you, and you can reduce its Speed to 0 until the end of the turn.",
      },
      { level: 10, name: "Battering Roots", description: "On your turn, +10 ft reach with Heavy or Versatile Melee weapons; on a hit you can also use the Push or Topple mastery property alongside another." },
      { level: 14, name: "Travel Along the Tree", description: "When you rage and as a Bonus Action while raging, teleport up to 60 ft. Once per Rage, make it 150 ft and bring up to six willing creatures within 10 ft." },
    ],
  },
  {
    id: "zealot",
    classId: "barbarian",
    name: "Path of the Zealot",
    description: "Rage in ecstatic union with a god.",
    features: [
      { level: 3, name: "Divine Fury", description: "While raging, the first creature you hit on each of your turns takes extra 1d6 + half your Barbarian level damage, Necrotic or Radiant (your choice)." },
      { level: 3, name: "Warrior of the Gods", description: "A pool of d12s (4; 5 at level 6, 6 at 12, 7 at 17). As a Bonus Action, spend and roll dice to regain that many HP. The pool refills on a Long Rest." },
      { level: 6, name: "Fanatical Focus", description: "Once per active Rage, reroll a failed saving throw with a bonus equal to your Rage Damage, and use the new roll." },
      {
        level: 10,
        name: "Zealous Presence",
        description: "Bonus Action: up to ten other creatures within 60 ft gain Advantage on attack rolls and saves until the start of your next turn. Once per Long Rest, or restore it by spending a Rage use.",
      },
      {
        level: 14,
        name: "Rage of the Gods",
        description: "When you rage, become a divine warrior for 1 minute (or until 0 HP), once per Long Rest: Fly Speed and hover; Resistance to Necrotic, Psychic and Radiant; and as a Reaction, spend a Rage use to set a creature within 30 ft that would drop to 0 HP to HP equal to your Barbarian level instead.",
      },
    ],
  },
];
