// Ranger levels 2–20 and subclasses, from the 2024 Player's Handbook (the user's copy), in our own words.
// Numbers per level (Favored Enemy, prepared spells) live in progression.ts.

import type { AlwaysPreparedGroup, ClassChoice, LevelFeature, Subclass } from "../classFeatures";
import { RARE_LANGUAGES, STANDARD_LANGUAGES } from "../abilities";
import { FIGHTING_STYLES } from "../classOptions";

export const RANGER_FEATURES: LevelFeature[] = [
  { level: 2, name: "Deft Explorer", description: "Expertise in one of your skill proficiencies, and two languages of your choice." },
  { level: 2, name: "Fighting Style", description: "You gain a Fighting Style feat, or instead choose Druidic Warrior: two Druid cantrips that count as Ranger spells (Wisdom). Whenever you gain a Ranger level, you can replace one of those cantrips with another Druid cantrip." },
  { level: 3, name: "Ranger Subclass", description: "You choose a path: Beast Master, Fey Wanderer, Gloom Stalker or Hunter, and gain each of its features at your Ranger level or lower." },
  { level: 4, name: "Ability Score Improvement", description: "You gain the Ability Score Improvement feat or another feat you qualify for. Again at levels 8, 12 and 16." },
  { level: 5, name: "Extra Attack", description: "You attack twice, instead of once, whenever you take the Attack action on your turn." },
  { level: 6, name: "Roving", description: "Your Speed increases by 10 ft while you aren't wearing Heavy armor, and you have a Climb Speed and a Swim Speed equal to your Speed." },
  { level: 9, name: "Expertise", description: "Expertise in two more of your skill proficiencies." },
  { level: 10, name: "Tireless", description: "Magic action: gain 1d8 + your Wisdom modifier (minimum 1) Temporary HP, a number of times equal to your Wisdom modifier (minimum once) per Long Rest. Each Short Rest reduces your Exhaustion level by 1." },
  { level: 13, name: "Relentless Hunter", description: "Taking damage can't break your Concentration on Hunter's Mark." },
  { level: 14, name: "Nature's Veil", description: "Bonus Action: you're Invisible until the end of your next turn. Uses equal to your Wisdom modifier (minimum once) per Long Rest." },
  { level: 17, name: "Precise Hunter", description: "You have Advantage on attack rolls against the creature marked by your Hunter's Mark." },
  { level: 18, name: "Feral Senses", description: "You have Blindsight with a range of 30 ft." },
  { level: 19, name: "Epic Boon", description: "You gain an Epic Boon feat or another feat you qualify for. Boon of Dimensional Travel is recommended." },
  { level: 20, name: "Foe Slayer", description: "The damage die of your Hunter's Mark becomes a d10." },
];

export const PRIMAL_COMPANIONS = [
  { id: "land", name: "Beast of the Land", description: "Medium; Speed 40 ft, Climb 40 ft. Strike: 1d8 + 2 + Wis Bludgeoning, Piercing or Slashing; after a 20-ft straight move, +1d6 and Prone (Large or smaller)." },
  { id: "sea", name: "Beast of the Sea", description: "Medium; Speed 5 ft, Swim 60 ft; breathes air and water. Strike: 1d6 + 2 + Wis Bludgeoning or Piercing, and the target is Grappled (escape DC = your spell save DC)." },
  { id: "sky", name: "Beast of the Sky", description: "Small; Speed 10 ft, Fly 60 ft; Flyby. Strike: 1d4 + 3 + Wis Slashing." },
] as const;

export const FEYWILD_GIFTS = [
  { id: "butterflies", name: "Illusory butterflies", description: "Illusory butterflies flutter around you while you rest." },
  { id: "flowers", name: "Blooming hair", description: "Flowers bloom from your hair each dawn." },
  { id: "scent", name: "Comforting scent", description: "You faintly smell of a comforting herb or spice, like cinnamon or lavender." },
  { id: "shadow", name: "Dancing shadow", description: "Your shadow dances while no one looks straight at it." },
  { id: "horns", name: "Horns or antlers", description: "Horns or antlers sprout from your head." },
  { id: "colors", name: "Shifting colors", description: "Your skin and hair change color each dawn." },
];

export const RANGER_CHOICES: ClassChoice[] = [
  { id: "deft-explorer-expertise", label: "Expertise", kind: "expertise", gains: { 2: 1, 9: 2 }, note: "Expertise in skills you're proficient in." },
  { id: "deft-explorer-languages", label: "Deft Explorer: languages", kind: "language", gains: { 2: 2 }, languages: [...STANDARD_LANGUAGES, ...RARE_LANGUAGES], note: "Two languages you don't know yet." },
  {
    id: "ranger-fighting-style",
    label: "Fighting Style",
    kind: "option",
    fightingStyle: true,
    gains: { 2: 1 },
    options: [
      ...FIGHTING_STYLES,
      { id: "druidic-warrior", name: "Druidic Warrior", description: "Instead of a Fighting Style feat: learn two Druid cantrips that count as Ranger spells for you (Wisdom)." },
    ],
    note: "A Fighting Style feat, or Druidic Warrior.",
  },
  {
    id: "druidic-warrior",
    label: "Druidic Warrior cantrips",
    kind: "spell",
    requires: { choice: "ranger-fighting-style", option: "druidic-warrior" },
    gains: { 2: 2 },
    replaceOnLevelUp: true,
    spellPick: { lists: ["Druid"], levels: [0] },
    note: "Two Druid cantrips; Wisdom is your spellcasting ability for them. Guidance and Starry Wisp are recommended.",
  },
  {
    id: "primal-companion",
    label: "Primal Companion",
    kind: "option",
    subclass: "beast-master",
    gains: { 3: 1 },
    restChange: "longRest",
    options: [...PRIMAL_COMPANIONS],
    note: "Your beast's stat block. After a Long Rest you can summon a different one.",
  },
  { id: "otherworldly-glamour", label: "Otherworldly Glamour: skill", kind: "skill", subclass: "fey-wanderer", gains: { 3: 1 }, skills: ["deception", "performance", "persuasion"] },
  { id: "feywild-gift", label: "Feywild Gift", kind: "option", subclass: "fey-wanderer", gains: { 3: 1 }, options: FEYWILD_GIFTS, note: "A harmless fey blessing." },
  {
    id: "hunters-prey",
    label: "Hunter's Prey",
    kind: "option",
    subclass: "hunter",
    gains: { 3: 1 },
    restChange: "shortOrLongRest",
    options: [
      { id: "colossus-slayer", name: "Colossus Slayer", description: "Once per turn, a weapon hit deals an extra 1d8 to a creature missing any of its Hit Points." },
      { id: "horde-breaker", name: "Horde Breaker", description: "Once per turn, attack a different creature within 5 ft of your target with the same weapon." },
    ],
    note: "After a Short or Long Rest you can switch to the other option.",
  },
  {
    id: "defensive-tactics",
    label: "Defensive Tactics",
    kind: "option",
    subclass: "hunter",
    gains: { 7: 1 },
    restChange: "shortOrLongRest",
    options: [
      { id: "escape-the-horde", name: "Escape the Horde", description: "Opportunity Attacks against you have Disadvantage." },
      { id: "multiattack-defense", name: "Multiattack Defense", description: "A creature that hits you has Disadvantage on its other attack rolls against you this turn." },
    ],
    note: "After a Short or Long Rest you can switch to the other option.",
  },
];

/** Subclass spells at Ranger levels 3, 5, 9, 13 and 17. */
const pathSpells = (...spells: string[]): AlwaysPreparedGroup[] => [3, 5, 9, 13, 17].map((level, i) => ({ level, spells: [spells[i]] }));

export const RANGER_SUBCLASSES: Subclass[] = [
  {
    id: "beast-master",
    classId: "ranger",
    name: "Beast Master",
    description: "Bond with a primal beast, drawing on primal magic and a deep connection to nature.",
    features: [
      {
        level: 3,
        name: "Primal Companion",
        description:
          "You summon a primal beast of the Land, Sea or Sky (AC 13 + your Wis modifier; HP 5 + 5 × your Ranger level, or 4 + 4 × for the Sky; its attack uses your spell attack modifier). It acts on your turn and takes the Dodge action unless you use a Bonus Action to command it, or give up one of your attacks for its Beast's Strike. If it died within the last hour, a Magic action and a spell slot revive it. After a Long Rest you can summon a different one.",
      },
      { level: 7, name: "Exceptional Training", description: "When you command your beast with a Bonus Action, it can also Dash, Disengage, Dodge or Help with its Bonus Action. Its hits can deal Force damage." },
      { level: 11, name: "Bestial Fury", description: "Your beast can use Beast's Strike twice when commanded, and the first time each turn it hits your Hunter's Mark target, it deals that spell's extra damage as Force." },
      { level: 15, name: "Share Spells", description: "A spell you cast targeting yourself can also affect your beast within 30 ft." },
    ],
  },
  {
    id: "fey-wanderer",
    classId: "ranger",
    name: "Fey Wanderer",
    description: "Wield fey mirth and fury, transformed by an archfey's boon or a place in the Feywild.",
    alwaysPrepared: pathSpells("charm-person", "misty-step", "summon-fey", "dimension-door", "mislead"),
    features: [
      { level: 3, name: "Dreadful Strikes", description: "Once per turn per target, a weapon hit deals an extra 1d4 Psychic damage (1d6 from level 11)." },
      { level: 3, name: "Fey Wanderer Spells", description: "Charm Person at 3, Misty Step at 5, Summon Fey at 9, Dimension Door at 13 and Mislead at 17, always prepared. You also gain a Feywild Gift." },
      { level: 3, name: "Otherworldly Glamour", description: "Add your Wisdom modifier (minimum +1) to Charisma checks, and gain proficiency in Deception, Performance or Persuasion." },
      { level: 7, name: "Beguiling Twist", description: "Advantage on saves to avoid or end Charmed or Frightened. When you or a creature within 120 ft succeeds on such a save, use your Reaction: another creature within 120 ft makes a Wisdom save or is Charmed or Frightened for 1 minute." },
      { level: 11, name: "Fey Reinforcements", description: "Summon Fey needs no Material component, can drop Concentration (lasting 1 minute instead), and once per Long Rest needs no slot." },
      { level: 15, name: "Misty Wanderer", description: "Cast Misty Step without a slot a number of times equal to your Wisdom modifier (minimum once) per Long Rest, and bring one willing creature within 5 ft along." },
    ],
  },
  {
    id: "gloom-stalker",
    classId: "ranger",
    name: "Gloom Stalker",
    description: "Draw on shadow magic from the Shadowfell to fight enemies that lurk in darkness.",
    alwaysPrepared: pathSpells("disguise-self", "rope-trick", "fear", "greater-invisibility", "seeming"),
    features: [
      {
        level: 3,
        name: "Dread Ambusher",
        description:
          "Ambusher's Leap: +10 ft Speed on your first turn of each combat. Dreadful Strike: once per turn, a weapon hit deals an extra 2d6 Psychic, a number of times equal to your Wisdom modifier (minimum once) per Long Rest. Add your Wisdom modifier to Initiative rolls.",
      },
      { level: 3, name: "Gloom Stalker Spells", description: "Disguise Self at 3, Rope Trick at 5, Fear at 9, Greater Invisibility at 13 and Seeming at 17, always prepared." },
      { level: 3, name: "Umbral Sight", description: "Darkvision 60 ft (or +60 ft if you have it). While entirely in Darkness, you're Invisible to creatures relying on Darkvision to see you." },
      { level: 7, name: "Iron Mind", description: "Proficiency in Wisdom saving throws (or Intelligence or Charisma if you already have it)." },
      { level: 11, name: "Stalker's Flurry", description: "Dreadful Strike deals 2d8, and can add Sudden Strike (another attack against a creature within 5 ft of the target) or Mass Fear (the target and creatures within 10 ft make a Wisdom save or are Frightened until your next turn)." },
      { level: 15, name: "Shadowy Dodge", description: "Reaction when attacked: impose Disadvantage, then teleport up to 30 ft whether it hits or misses." },
    ],
  },
  {
    id: "hunter",
    classId: "ranger",
    name: "Hunter",
    description: "Stalk prey in the wilds and elsewhere, protecting nature and people from destruction.",
    features: [
      { level: 3, name: "Hunter's Lore", description: "While a creature is marked by your Hunter's Mark, you know its Immunities, Resistances and Vulnerabilities." },
      { level: 3, name: "Hunter's Prey", description: "Colossus Slayer (once per turn, +1d8 to a creature missing HP) or Horde Breaker (once per turn, an extra attack against a creature within 5 ft of the target). Switch after a Short or Long Rest." },
      { level: 7, name: "Defensive Tactics", description: "Escape the Horde (Opportunity Attacks against you have Disadvantage) or Multiattack Defense (a creature that hits you has Disadvantage on its other attacks against you this turn). Switch after a Short or Long Rest." },
      { level: 11, name: "Superior Hunter's Prey", description: "Once per turn when you damage your Hunter's Mark target, deal the spell's extra damage to another creature within 30 ft of it." },
      { level: 15, name: "Superior Hunter's Defense", description: "Reaction when you take damage: Resistance to that damage and that type until the end of the turn." },
    ],
  },
];
