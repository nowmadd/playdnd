import type { Species } from "./types";

// The nine species in SRD 5.2, with their level 1 traits summarized.
// Traits that unlock at higher levels are noted in their descriptions.

export const SPECIES: Species[] = [
  {
    id: "dragonborn",
    name: "Dragonborn",
    sizes: ["Medium"],
    speed: 30,
    darkvision: 60,
    traits: [
      {
        name: "Breath Weapon",
        description:
          "When you take the Attack action, you can replace one attack with a 15-foot cone or 30-foot line of breath. Each creature in it makes a Dexterity save (DC 8 + Con modifier + Proficiency Bonus), taking 1d10 damage of your ancestry's type on a failure, or half on a success. Damage rises to 2d10 at level 5, 3d10 at 11 and 4d10 at 17. Uses: Proficiency Bonus per Long Rest.",
      },
      { name: "Damage Resistance", description: "You have Resistance to your ancestry's damage type." },
      { name: "Darkvision", description: "You can see in dim light within 60 feet as if it were bright light." },
      {
        name: "Draconic Flight (level 5)",
        description: "As a Bonus Action, you sprout spectral wings for 10 minutes and gain a Fly Speed equal to your Speed. Once per Long Rest.",
      },
    ],
    option: {
      label: "Draconic Ancestry",
      choices: [
        { id: "black", name: "Black", description: "Acid damage" },
        { id: "blue", name: "Blue", description: "Lightning damage" },
        { id: "brass", name: "Brass", description: "Fire damage" },
        { id: "bronze", name: "Bronze", description: "Lightning damage" },
        { id: "copper", name: "Copper", description: "Acid damage" },
        { id: "gold", name: "Gold", description: "Fire damage" },
        { id: "green", name: "Green", description: "Poison damage" },
        { id: "red", name: "Red", description: "Fire damage" },
        { id: "silver", name: "Silver", description: "Cold damage" },
        { id: "white", name: "White", description: "Cold damage" },
      ],
    },
  },
  {
    id: "dwarf",
    name: "Dwarf",
    sizes: ["Medium"],
    speed: 30,
    darkvision: 120,
    hpPerLevel: 1,
    traits: [
      { name: "Darkvision", description: "You can see in dim light within 120 feet as if it were bright light." },
      {
        name: "Dwarven Resilience",
        description: "You have Resistance to Poison damage and Advantage on saves to avoid or end the Poisoned condition.",
      },
      { name: "Dwarven Toughness", description: "Your Hit Point maximum increases by 1, and by 1 again whenever you gain a level." },
      {
        name: "Stonecunning",
        description:
          "As a Bonus Action, gain Tremorsense with a range of 60 feet for 10 minutes while on or touching stone. Uses: Proficiency Bonus per Long Rest.",
      },
    ],
  },
  {
    id: "elf",
    name: "Elf",
    sizes: ["Medium"],
    speed: 30,
    darkvision: 60,
    skillChoiceFrom: ["insight", "perception", "survival"],
    traits: [
      { name: "Darkvision", description: "You can see in dim light within 60 feet as if it were bright light." },
      { name: "Fey Ancestry", description: "You have Advantage on saves to avoid or end the Charmed condition." },
      { name: "Keen Senses", description: "You have proficiency in Insight, Perception or Survival (your choice)." },
      { name: "Trance", description: "You don't need to sleep, and a Long Rest takes you 4 hours of meditation." },
    ],
    option: {
      label: "Elven Lineage",
      choices: [
        {
          id: "drow",
          name: "Drow",
          darkvision: 120,
          description: "Darkvision 120 ft. Dancing Lights cantrip; Faerie Fire at level 3; Darkness at level 5.",
        },
        {
          id: "high-elf",
          name: "High Elf",
          description: "Prestidigitation cantrip (swap for another Wizard cantrip on a Long Rest); Detect Magic at level 3; Misty Step at level 5.",
        },
        {
          id: "wood-elf",
          name: "Wood Elf",
          speed: 35,
          description: "Speed 35 ft. Druidcraft cantrip; Longstrider at level 3; Pass without Trace at level 5.",
        },
      ],
    },
  },
  {
    id: "gnome",
    name: "Gnome",
    sizes: ["Small"],
    speed: 30,
    darkvision: 60,
    traits: [
      { name: "Darkvision", description: "You can see in dim light within 60 feet as if it were bright light." },
      { name: "Gnomish Cunning", description: "You have Advantage on Intelligence, Wisdom and Charisma saving throws." },
    ],
    option: {
      label: "Gnomish Lineage",
      choices: [
        {
          id: "forest-gnome",
          name: "Forest Gnome",
          description: "Minor Illusion cantrip. You always have Speak with Animals prepared and can cast it without a slot Proficiency Bonus times per Long Rest.",
        },
        {
          id: "rock-gnome",
          name: "Rock Gnome",
          description: "Mending and Prestidigitation cantrips. You can spend 10 minutes casting Prestidigitation to build a Tiny clockwork device.",
        },
      ],
    },
  },
  {
    id: "goliath",
    name: "Goliath",
    sizes: ["Medium"],
    speed: 35,
    darkvision: 0,
    traits: [
      {
        name: "Large Form (level 5)",
        description: "As a Bonus Action, become Large for 10 minutes, gaining Advantage on Strength checks and +10 ft. Speed. Once per Long Rest.",
      },
      {
        name: "Powerful Build",
        description: "You have Advantage on checks to end the Grappled condition, and count as one size larger for carrying capacity.",
      },
    ],
    option: {
      label: "Giant Ancestry",
      choices: [
        { id: "cloud", name: "Cloud's Jaunt", description: "Bonus Action: teleport up to 30 feet to a space you can see." },
        { id: "fire", name: "Fire's Burn", description: "When you hit with an attack, deal an extra 1d10 Fire damage." },
        { id: "frost", name: "Frost's Chill", description: "When you hit with an attack, deal an extra 1d6 Cold damage and reduce the target's Speed by 10 feet." },
        { id: "hill", name: "Hill's Tumble", description: "When you hit a Large or smaller creature, you can give it the Prone condition." },
        { id: "stone", name: "Stone's Endurance", description: "Reaction when you take damage: roll 1d12 + Con modifier and reduce the damage by that total." },
        { id: "storm", name: "Storm's Thunder", description: "Reaction when damaged by a creature within 60 feet: deal 1d8 Thunder damage to it." },
      ],
    },
  },
  {
    id: "halfling",
    name: "Halfling",
    sizes: ["Small"],
    speed: 30,
    darkvision: 0,
    traits: [
      { name: "Brave", description: "You have Advantage on saves to avoid or end the Frightened condition." },
      { name: "Halfling Nimbleness", description: "You can move through the space of any creature that is a size larger than you." },
      { name: "Luck", description: "When you roll a 1 on a d20 Test, you can reroll the die and must use the new roll." },
      { name: "Naturally Stealthy", description: "You can take the Hide action even when only obscured by a creature at least one size larger than you." },
    ],
  },
  {
    id: "human",
    name: "Human",
    sizes: ["Medium", "Small"],
    speed: 30,
    darkvision: 0,
    bonusSkillChoices: 1,
    bonusOriginFeat: true,
    traits: [
      { name: "Resourceful", description: "You gain Heroic Inspiration whenever you finish a Long Rest." },
      { name: "Skillful", description: "You gain proficiency in one skill of your choice." },
      { name: "Versatile", description: "You gain an Origin feat of your choice." },
    ],
  },
  {
    id: "orc",
    name: "Orc",
    sizes: ["Medium"],
    speed: 30,
    darkvision: 120,
    traits: [
      {
        name: "Adrenaline Rush",
        description:
          "You can take the Dash action as a Bonus Action. When you do, gain Temporary Hit Points equal to your Proficiency Bonus. Uses: Proficiency Bonus per Short or Long Rest.",
      },
      { name: "Darkvision", description: "You can see in dim light within 120 feet as if it were bright light." },
      {
        name: "Relentless Endurance",
        description: "When you drop to 0 Hit Points but aren't killed outright, you can drop to 1 Hit Point instead. Once per Long Rest.",
      },
    ],
  },
  {
    id: "tiefling",
    name: "Tiefling",
    sizes: ["Medium", "Small"],
    speed: 30,
    darkvision: 60,
    traits: [
      { name: "Darkvision", description: "You can see in dim light within 60 feet as if it were bright light." },
      { name: "Otherworldly Presence", description: "You know the Thaumaturgy cantrip." },
    ],
    option: {
      label: "Fiendish Legacy",
      choices: [
        {
          id: "abyssal",
          name: "Abyssal",
          description: "Resistance to Poison damage. Poison Spray cantrip; Ray of Sickness at level 3; Hold Person at level 5.",
        },
        {
          id: "chthonic",
          name: "Chthonic",
          description: "Resistance to Necrotic damage. Chill Touch cantrip; False Life at level 3; Ray of Enfeeblement at level 5.",
        },
        {
          id: "infernal",
          name: "Infernal",
          description: "Resistance to Fire damage. Fire Bolt cantrip; Hellish Rebuke at level 3; Darkness at level 5.",
        },
      ],
    },
  },
];
