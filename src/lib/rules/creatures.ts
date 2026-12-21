// Stat blocks for Wild Shape forms, familiars and other animal companions: every Beast in SRD 5.2
// "Animals" and "Monsters", plus the Imp, Pseudodragon, Quasit, Skeleton, Sphinx of Wonder and Sprite (Pact of the Chain).
// From the System Reference Document 5.2 by Wizards of the Coast LLC, CC-BY-4.0 (see SRD_ATTRIBUTION).
// Generated from docs/srd/11-monsters.md; edit with care.

import type { Ability } from "./types";

export interface CreatureEntry {
  name: string;
  text: string;
}

export interface Creature {
  id: string;
  name: string;
  size: string;
  type: string;
  ac: number;
  hp: number;
  hpDice: string;
  speed: string;
  initiative: number;
  scores: Record<Ability, number>;
  /** Saving throws that differ from the ability modifier. */
  saves?: Partial<Record<Ability, number>>;
  skills?: string;
  resistances?: string;
  immunities?: string;
  senses: string;
  languages: string;
  /** Challenge Rating as a number (1/4 is 0.25). */
  cr: number;
  crLabel: string;
  traits?: CreatureEntry[];
  actions?: CreatureEntry[];
  bonusActions?: CreatureEntry[];
  reactions?: CreatureEntry[];
}

export const CREATURES: Creature[] = [
  {
    "id": "imp",
    "name": "Imp",
    "size": "Tiny",
    "type": "Fiend (Devil)",
    "ac": 13,
    "hp": 21,
    "hpDice": "6d4 + 6",
    "speed": "20 ft., Fly 40 ft.",
    "initiative": 3,
    "scores": {
      "str": 6,
      "dex": 17,
      "con": 13,
      "int": 11,
      "wis": 12,
      "cha": 14
    },
    "skills": "Deception +4, Insight +3, Stealth +5",
    "resistances": "Cold",
    "immunities": "Fire, Poison; Poisoned",
    "senses": "Darkvision 120 ft. (unimpeded by magical Darkness); Passive Perception 11",
    "languages": "Common, Infernal",
    "cr": 1,
    "crLabel": "1",
    "traits": [
      {
        "name": "Magic Resistance",
        "text": "The imp has Advantage on saving throws against spells and other magical effects."
      }
    ],
    "actions": [
      {
        "name": "Sting",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 6 (1d6 + 3) Piercing damage plus 7 (2d6) Poison damage."
      },
      {
        "name": "Invisibility",
        "text": "The imp casts Invisibility on itself, requiring no spell components and using Charisma as the spellcasting ability."
      },
      {
        "name": "Shape-Shift",
        "text": "The imp shape-shifts to resemble a rat (Speed 20 ft.), a raven (20 ft., Fly 60 ft.), or a spider (20 ft., Climb 20 ft.), or it returns to its true form. Its game statistics are the same in each form, except for its Speed. Any equipment it is wearing or carrying isn’t transformed."
      }
    ]
  },
  {
    "id": "pseudodragon",
    "name": "Pseudodragon",
    "size": "Tiny",
    "type": "Dragon",
    "ac": 14,
    "hp": 10,
    "hpDice": "3d4 + 3",
    "speed": "15 ft., Fly 60 ft.",
    "initiative": 2,
    "scores": {
      "str": 6,
      "dex": 15,
      "con": 13,
      "int": 10,
      "wis": 12,
      "cha": 10
    },
    "skills": "Perception +5, Stealth +4",
    "senses": "Blindsight 10 ft., Darkvision 60 ft.; Passive Perception 15",
    "languages": "Understands Common and Draconic but can’t speak",
    "cr": 0.25,
    "crLabel": "1/4",
    "traits": [
      {
        "name": "Magic Resistance",
        "text": "The pseudodragon has Advantage on saving throws against spells and other magical effects."
      }
    ],
    "actions": [
      {
        "name": "Multiattack",
        "text": "The pseudodragon makes two Bite attacks."
      },
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 4 (1d4 + 2) Piercing damage."
      },
      {
        "name": "Sting",
        "text": "Constitution Saving Throw: DC 12, one creature the pseudodragon can see within 5 feet. Failure: 5 (2d4) Poison damage, and the target has the Poisoned condition for 1 hour. Failure by 5 or More: While Poisoned, the target also has the Unconscious condition, which ends early if the target takes damage or a creature within 5 feet of it takes an action to wake it."
      }
    ]
  },
  {
    "id": "quasit",
    "name": "Quasit",
    "size": "Tiny",
    "type": "Fiend (Demon)",
    "ac": 13,
    "hp": 25,
    "hpDice": "10d4",
    "speed": "40 ft.",
    "initiative": 3,
    "scores": {
      "str": 5,
      "dex": 17,
      "con": 10,
      "int": 7,
      "wis": 10,
      "cha": 10
    },
    "skills": "Stealth +5",
    "resistances": "Cold, Fire, Lightning",
    "immunities": "Poison; Poisoned",
    "senses": "Darkvision 120 ft.; Passive Perception 10",
    "languages": "Abyssal, Common",
    "cr": 1,
    "crLabel": "1",
    "traits": [
      {
        "name": "Magic Resistance",
        "text": "The quasit has Advantage on saving throws against spells and other magical effects."
      }
    ],
    "actions": [
      {
        "name": "Rend",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 5 (1d4 + 3) Slashing damage, and the target has the Poisoned condition until the start of the quasit’s next turn."
      },
      {
        "name": "Invisibility",
        "text": "The quasit casts Invisibility on itself, requiring no spell components and using Charisma as the spellcasting ability. Scare (1/Day). Wisdom Saving Throw: DC 10, one creature within 20 feet. Failure: The target has the Frightened condition. At the end of each of its turns, the target repeats the save, ending the effect on itself on a success. After 1 minute, it succeeds automatically."
      },
      {
        "name": "Shape-Shift",
        "text": "The quasit shape-shifts to resemble a bat (Speed 10 ft., Fly 40 ft.), a centipede (40 ft., Climb 40 ft.), or a toad (40 ft., Swim 40 ft.), or it returns to its true form. Its game statistics are the same in each form, except for its Speed. Any equipment it is wearing or carrying isn’t transformed."
      }
    ]
  },
  {
    "id": "skeleton",
    "name": "Skeleton",
    "size": "Medium",
    "type": "Undead",
    "ac": 14,
    "hp": 13,
    "hpDice": "2d8 + 4",
    "speed": "30 ft.",
    "initiative": 3,
    "scores": {
      "str": 10,
      "dex": 16,
      "con": 15,
      "int": 6,
      "wis": 8,
      "cha": 5
    },
    "immunities": "Poison; Exhaustion, Poisoned",
    "senses": "Darkvision 60 ft.; Passive Perception 9",
    "languages": "Understands Common plus one other language but can’t speak",
    "cr": 0.25,
    "crLabel": "1/4",
    "actions": [
      {
        "name": "Shortsword",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 6 (1d6 + 3) Piercing damage."
      },
      {
        "name": "Shortbow",
        "text": "Ranged Attack Roll: +5, range 80/320 ft. Hit: 6 (1d6 + 3) Piercing damage."
      }
    ]
  },
  {
    "id": "sphinx-of-wonder",
    "name": "Sphinx of Wonder",
    "size": "Tiny",
    "type": "Celestial",
    "ac": 13,
    "hp": 24,
    "hpDice": "7d4 + 7",
    "speed": "20 ft., Fly 40 ft.",
    "initiative": 3,
    "scores": {
      "str": 6,
      "dex": 17,
      "con": 13,
      "int": 15,
      "wis": 12,
      "cha": 11
    },
    "skills": "Arcana +4, Religion +4, Stealth +5",
    "resistances": "Necrotic, Psychic, Radiant",
    "senses": "Darkvision 60 ft.; Passive Perception 11",
    "languages": "Celestial, Common",
    "cr": 1,
    "crLabel": "1",
    "traits": [
      {
        "name": "Magic Resistance",
        "text": "The sphinx has Advantage on saving throws against spells and other magical effects."
      }
    ],
    "actions": [
      {
        "name": "Rend",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 5 (1d4 + 3) Slashing damage plus 7 (2d6) Radiant damage."
      }
    ],
    "reactions": [
      {
        "name": "Burst of Ingenuity (2/Day)",
        "text": "Trigger: The sphinx or another creature within 30 feet makes an ability check or a saving throw. Response: The sphinx adds 2 to the roll."
      }
    ]
  },
  {
    "id": "sprite",
    "name": "Sprite",
    "size": "Tiny",
    "type": "Fey",
    "ac": 15,
    "hp": 10,
    "hpDice": "4d4",
    "speed": "10 ft., Fly 40 ft.",
    "initiative": 4,
    "scores": {
      "str": 3,
      "dex": 18,
      "con": 10,
      "int": 14,
      "wis": 13,
      "cha": 11
    },
    "skills": "Perception +3, Stealth +8",
    "senses": "Passive Perception 13",
    "languages": "Common, Elvish, Sylvan",
    "cr": 0.25,
    "crLabel": "1/4",
    "actions": [
      {
        "name": "Needle Sword",
        "text": "Melee Attack Roll: +6, reach 5 ft. Hit: 6 (1d4 + 4) Piercing damage."
      },
      {
        "name": "Enchanting Bow",
        "text": "Ranged Attack Roll: +6, range 40/160 ft. Hit: 1 Piercing damage, and the target has the Charmed condition until the start of the sprite’s next turn."
      },
      {
        "name": "Heart Sight",
        "text": "Charisma Saving Throw: DC 10, one creature within 5 feet the sprite can see (Celestials, Fiends, and Undead automatically fail the save). Failure: The sprite knows the target’s emotions and alignment."
      },
      {
        "name": "Invisibility",
        "text": "The sprite casts Invisibility on itself, requiring no spell components and using Charisma as the spellcasting ability."
      }
    ]
  },
  {
    "id": "allosaurus",
    "name": "Allosaurus",
    "size": "Large",
    "type": "Beast (Dinosaur)",
    "ac": 13,
    "hp": 51,
    "hpDice": "6d10 + 18",
    "speed": "60 ft.",
    "initiative": 1,
    "scores": {
      "str": 19,
      "dex": 13,
      "con": 17,
      "int": 2,
      "wis": 12,
      "cha": 5
    },
    "skills": "Perception +5",
    "senses": "Passive Perception 15",
    "languages": "None",
    "cr": 2,
    "crLabel": "2",
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +6, reach 5 ft. Hit: 15 (2d10 + 4) Piercing damage."
      },
      {
        "name": "Claws",
        "text": "Melee Attack Roll: +6, reach 5 ft. Hit: 8 (1d8 + 4) Slashing damage. If the target is a Large or smaller creature and the allosaurus moved 30+ feet straight toward it immediately before the hit, the target has the Prone condition, and the allosaurus can make one Bite attack against it."
      }
    ]
  },
  {
    "id": "ankylosaurus",
    "name": "Ankylosaurus",
    "size": "Huge",
    "type": "Beast (Dinosaur)",
    "ac": 15,
    "hp": 68,
    "hpDice": "8d12 + 16",
    "speed": "30 ft.",
    "initiative": 0,
    "scores": {
      "str": 19,
      "dex": 11,
      "con": 15,
      "int": 2,
      "wis": 12,
      "cha": 5
    },
    "saves": {
      "str": 6
    },
    "senses": "Passive Perception 11",
    "languages": "None",
    "cr": 3,
    "crLabel": "3",
    "actions": [
      {
        "name": "Multiattack",
        "text": "The ankylosaurus makes two Tail attacks."
      },
      {
        "name": "Tail",
        "text": "Melee Attack Roll: +6, reach 10 ft. Hit: 9 (1d10 + 4) Bludgeoning damage. If the target is a Huge or smaller creature, it has the Prone condition."
      }
    ]
  },
  {
    "id": "ape",
    "name": "Ape",
    "size": "Medium",
    "type": "Beast",
    "ac": 12,
    "hp": 19,
    "hpDice": "3d8 + 6",
    "speed": "30 ft., Climb 30 ft.",
    "initiative": 2,
    "scores": {
      "str": 16,
      "dex": 14,
      "con": 14,
      "int": 6,
      "wis": 12,
      "cha": 7
    },
    "skills": "Athletics +5, Perception +3",
    "senses": "Passive Perception 13",
    "languages": "None",
    "cr": 0.5,
    "crLabel": "1/2",
    "actions": [
      {
        "name": "Multiattack",
        "text": "The ape makes two Fist attacks."
      },
      {
        "name": "Fist",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 5 (1d4 + 3) Bludgeoning damage. Rock (Recharge 6). Ranged Attack Roll: +5, range 25/50 ft. Hit: 10 (2d6 + 3) Bludgeoning damage."
      }
    ]
  },
  {
    "id": "archelon",
    "name": "Archelon",
    "size": "Huge",
    "type": "Beast (Dinosaur)",
    "ac": 17,
    "hp": 90,
    "hpDice": "12d12 + 12",
    "speed": "20 ft., Swim 80 ft.",
    "initiative": 3,
    "scores": {
      "str": 18,
      "dex": 16,
      "con": 13,
      "int": 4,
      "wis": 14,
      "cha": 6
    },
    "skills": "Stealth +5",
    "senses": "Passive Perception 12",
    "languages": "None",
    "cr": 4,
    "crLabel": "4",
    "traits": [
      {
        "name": "Amphibious",
        "text": "The archelon can breathe air and water."
      }
    ],
    "actions": [
      {
        "name": "Multiattack",
        "text": "The archelon makes two Bite attacks."
      },
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +6, reach 5 ft. Hit: 14 (3d6 + 4) Piercing damage."
      }
    ]
  },
  {
    "id": "baboon",
    "name": "Baboon",
    "size": "Small",
    "type": "Beast",
    "ac": 12,
    "hp": 3,
    "hpDice": "1d6",
    "speed": "30 ft., Climb 30 ft.",
    "initiative": 2,
    "scores": {
      "str": 8,
      "dex": 14,
      "con": 11,
      "int": 4,
      "wis": 12,
      "cha": 6
    },
    "senses": "Passive Perception 11",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "traits": [
      {
        "name": "Pack Tactics",
        "text": "The baboon has Advantage on an attack roll against a creature if at least one of the baboon’s allies is within 5 feet of the creature and the ally doesn’t have the Incapacitated condition."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +1, reach 5 ft. Hit: 1 (1d4 − 1) Piercing damage."
      }
    ]
  },
  {
    "id": "badger",
    "name": "Badger",
    "size": "Tiny",
    "type": "Beast",
    "ac": 11,
    "hp": 5,
    "hpDice": "1d4 + 3",
    "speed": "20 ft., Burrow 5 ft.",
    "initiative": 0,
    "scores": {
      "str": 10,
      "dex": 11,
      "con": 16,
      "int": 2,
      "wis": 12,
      "cha": 5
    },
    "skills": "Perception +3",
    "resistances": "Poison",
    "senses": "Darkvision 30 ft.; Passive Perception 13",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +2, reach 5 ft. Hit: 1 Piercing damage."
      }
    ]
  },
  {
    "id": "bat",
    "name": "Bat",
    "size": "Tiny",
    "type": "Beast",
    "ac": 12,
    "hp": 1,
    "hpDice": "1d4 - 1",
    "speed": "5 ft., Fly 30 ft.",
    "initiative": 2,
    "scores": {
      "str": 2,
      "dex": 15,
      "con": 8,
      "int": 2,
      "wis": 12,
      "cha": 4
    },
    "senses": "Blindsight 60 ft.; Passive Perception 11",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 1 Piercing damage."
      }
    ]
  },
  {
    "id": "black-bear",
    "name": "Black Bear",
    "size": "Medium",
    "type": "Beast",
    "ac": 11,
    "hp": 19,
    "hpDice": "3d8 + 6",
    "speed": "30 ft., Climb 30 ft., Swim 30 ft.",
    "initiative": 1,
    "scores": {
      "str": 15,
      "dex": 12,
      "con": 14,
      "int": 2,
      "wis": 12,
      "cha": 7
    },
    "skills": "Perception +5",
    "senses": "Darkvision 60 ft.; Passive Perception 15",
    "languages": "None",
    "cr": 0.5,
    "crLabel": "1/2",
    "actions": [
      {
        "name": "Multiattack",
        "text": "The bear makes two Rend attacks."
      },
      {
        "name": "Rend",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 5 (1d6 + 2) Slashing damage."
      }
    ]
  },
  {
    "id": "blood-hawk",
    "name": "Blood Hawk",
    "size": "Small",
    "type": "Beast",
    "ac": 12,
    "hp": 7,
    "hpDice": "2d6",
    "speed": "10 ft., Fly 60 ft.",
    "initiative": 2,
    "scores": {
      "str": 6,
      "dex": 14,
      "con": 10,
      "int": 3,
      "wis": 14,
      "cha": 5
    },
    "skills": "Perception +6",
    "senses": "Passive Perception 16",
    "languages": "None",
    "cr": 0.125,
    "crLabel": "1/8",
    "traits": [
      {
        "name": "Pack Tactics",
        "text": "The hawk has Advantage on an attack roll against a creature if at least one of the hawk’s allies is within 5 feet of the creature and the ally doesn’t have the Incapacitated condition."
      }
    ],
    "actions": [
      {
        "name": "Beak",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 4 (1d4 + 2) Piercing damage, or 6 (1d8 + 2) Piercing damage if the target is Bloodied."
      }
    ]
  },
  {
    "id": "boar",
    "name": "Boar",
    "size": "Medium",
    "type": "Beast",
    "ac": 11,
    "hp": 13,
    "hpDice": "2d8 + 4",
    "speed": "40 ft.",
    "initiative": 0,
    "scores": {
      "str": 13,
      "dex": 11,
      "con": 14,
      "int": 2,
      "wis": 9,
      "cha": 5
    },
    "senses": "Passive Perception 9",
    "languages": "None",
    "cr": 0.25,
    "crLabel": "1/4",
    "traits": [
      {
        "name": "Bloodied Fury",
        "text": "While Bloodied, the boar has Advantage on attack rolls."
      }
    ],
    "actions": [
      {
        "name": "Gore",
        "text": "Melee Attack Roll: +3, reach 5 ft. Hit: 4 (1d6 + 1) Piercing damage. If the target is a Medium or smaller creature and the boar moved 20+ feet straight toward it immediately before the hit, the target takes an extra 3 (1d6) Piercing damage and has the Prone condition."
      }
    ]
  },
  {
    "id": "brown-bear",
    "name": "Brown Bear",
    "size": "Large",
    "type": "Beast",
    "ac": 11,
    "hp": 22,
    "hpDice": "3d10 + 6",
    "speed": "40 ft., Climb 30 ft.",
    "initiative": 1,
    "scores": {
      "str": 17,
      "dex": 12,
      "con": 15,
      "int": 2,
      "wis": 13,
      "cha": 7
    },
    "skills": "Perception +3",
    "senses": "Darkvision 60 ft.; Passive Perception 13",
    "languages": "None",
    "cr": 1,
    "crLabel": "1",
    "actions": [
      {
        "name": "Multiattack",
        "text": "The bear makes one Bite attack and one Claw attack."
      },
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 7 (1d8 + 3) Piercing damage."
      },
      {
        "name": "Claw",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 5 (1d4 + 3) Slashing damage. If the target is a Large or smaller creature, it has the Prone condition."
      }
    ]
  },
  {
    "id": "camel",
    "name": "Camel",
    "size": "Large",
    "type": "Beast",
    "ac": 10,
    "hp": 17,
    "hpDice": "2d10 + 6",
    "speed": "50 ft.",
    "initiative": -1,
    "scores": {
      "str": 15,
      "dex": 8,
      "con": 17,
      "int": 2,
      "wis": 11,
      "cha": 5
    },
    "saves": {
      "con": 5
    },
    "senses": "Darkvision 60 ft.; Passive Perception 10",
    "languages": "None",
    "cr": 0.125,
    "crLabel": "1/8",
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 4 (1d4 + 2) Bludgeoning damage."
      }
    ]
  },
  {
    "id": "cat",
    "name": "Cat",
    "size": "Tiny",
    "type": "Beast",
    "ac": 12,
    "hp": 2,
    "hpDice": "1d4",
    "speed": "40 ft., Climb 40 ft.",
    "initiative": 2,
    "scores": {
      "str": 3,
      "dex": 15,
      "con": 10,
      "int": 3,
      "wis": 12,
      "cha": 7
    },
    "saves": {
      "dex": 4
    },
    "skills": "Perception +3, Stealth +4",
    "senses": "Darkvision 60 ft.; Passive Perception 13",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "traits": [
      {
        "name": "Jumper",
        "text": "The cat’s jump distance is determined using its Dexterity rather than its Strength."
      }
    ],
    "actions": [
      {
        "name": "Scratch",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 1 Slashing damage."
      }
    ]
  },
  {
    "id": "constrictor-snake",
    "name": "Constrictor Snake",
    "size": "Large",
    "type": "Beast",
    "ac": 13,
    "hp": 13,
    "hpDice": "2d10 + 2",
    "speed": "30 ft., Swim 30 ft.",
    "initiative": 2,
    "scores": {
      "str": 15,
      "dex": 14,
      "con": 12,
      "int": 1,
      "wis": 10,
      "cha": 3
    },
    "skills": "Perception +2, Stealth +4",
    "senses": "Blindsight 10 ft.; Passive Perception 12",
    "languages": "None",
    "cr": 0.25,
    "crLabel": "1/4",
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 6 (1d8 + 2) Piercing damage."
      },
      {
        "name": "Constrict",
        "text": "Strength Saving Throw: DC 12, one Medium or smaller creature the snake can see within 5 feet. Failure: 7 (3d4) Bludgeoning damage, and the target has the Grappled condition (escape DC 12)."
      }
    ]
  },
  {
    "id": "crab",
    "name": "Crab",
    "size": "Tiny",
    "type": "Beast",
    "ac": 11,
    "hp": 3,
    "hpDice": "1d4 + 1",
    "speed": "20 ft., Swim 20 ft.",
    "initiative": 0,
    "scores": {
      "str": 6,
      "dex": 11,
      "con": 12,
      "int": 1,
      "wis": 8,
      "cha": 2
    },
    "skills": "Stealth +2",
    "senses": "Blindsight 30 ft.; Passive Perception 9",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "traits": [
      {
        "name": "Amphibious",
        "text": "The crab can breathe air and water."
      }
    ],
    "actions": [
      {
        "name": "Claw",
        "text": "Melee Attack Roll: +2, reach 5 ft. Hit: 1 Bludgeoning damage."
      }
    ]
  },
  {
    "id": "crocodile",
    "name": "Crocodile",
    "size": "Large",
    "type": "Beast",
    "ac": 12,
    "hp": 13,
    "hpDice": "2d10 + 2",
    "speed": "20 ft., Swim 30 ft.",
    "initiative": 0,
    "scores": {
      "str": 15,
      "dex": 10,
      "con": 13,
      "int": 2,
      "wis": 10,
      "cha": 5
    },
    "saves": {
      "con": 3
    },
    "skills": "Stealth +2",
    "senses": "Passive Perception 10",
    "languages": "None",
    "cr": 0.5,
    "crLabel": "1/2",
    "traits": [
      {
        "name": "Hold Breath",
        "text": "The crocodile can hold its breath for 1 hour."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 6 (1d8 + 2) Piercing damage. If the target is a Medium or smaller creature, it has the Grappled condition (escape DC 12). While Grappled, the target has the Restrained condition."
      }
    ]
  },
  {
    "id": "deer",
    "name": "Deer",
    "size": "Medium",
    "type": "Beast",
    "ac": 13,
    "hp": 4,
    "hpDice": "1d8",
    "speed": "50 ft.",
    "initiative": 3,
    "scores": {
      "str": 11,
      "dex": 16,
      "con": 11,
      "int": 2,
      "wis": 14,
      "cha": 5
    },
    "skills": "Perception +4",
    "senses": "Darkvision 60 ft.; Passive Perception 14",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "traits": [
      {
        "name": "Agile",
        "text": "The deer doesn’t provoke an Opportunity Attack when it moves out of an enemy’s reach."
      }
    ],
    "actions": [
      {
        "name": "Ram",
        "text": "Melee Attack Roll: +2, reach 5 ft. Hit: 2 (1d4) Bludgeoning damage."
      }
    ]
  },
  {
    "id": "dire-wolf",
    "name": "Dire Wolf",
    "size": "Large",
    "type": "Beast",
    "ac": 14,
    "hp": 22,
    "hpDice": "3d10 + 6",
    "speed": "50 ft.",
    "initiative": 2,
    "scores": {
      "str": 17,
      "dex": 15,
      "con": 15,
      "int": 3,
      "wis": 12,
      "cha": 7
    },
    "skills": "Perception +5, Stealth +4",
    "senses": "Darkvision 60 ft.; Passive Perception 15",
    "languages": "None",
    "cr": 1,
    "crLabel": "1",
    "traits": [
      {
        "name": "Pack Tactics",
        "text": "The wolf has Advantage on an attack roll against a creature if at least one of the wolf’s allies is within 5 feet of the creature and the ally doesn’t have the Incapacitated condition."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 8 (1d10 + 3) Piercing damage. If the target is a Large or smaller creature, it has the Prone condition."
      }
    ]
  },
  {
    "id": "draft-horse",
    "name": "Draft Horse",
    "size": "Large",
    "type": "Beast",
    "ac": 10,
    "hp": 15,
    "hpDice": "2d10 + 4",
    "speed": "40 ft.",
    "initiative": 0,
    "scores": {
      "str": 18,
      "dex": 10,
      "con": 15,
      "int": 2,
      "wis": 11,
      "cha": 7
    },
    "senses": "Passive Perception 10",
    "languages": "None",
    "cr": 0.25,
    "crLabel": "1/4",
    "actions": [
      {
        "name": "Hooves",
        "text": "Melee Attack Roll: +6, reach 5 ft. Hit: 6 (1d4 + 4) Bludgeoning damage."
      }
    ]
  },
  {
    "id": "eagle",
    "name": "Eagle",
    "size": "Small",
    "type": "Beast",
    "ac": 12,
    "hp": 4,
    "hpDice": "1d6 + 1",
    "speed": "10 ft., Fly 60 ft.",
    "initiative": 2,
    "scores": {
      "str": 6,
      "dex": 15,
      "con": 12,
      "int": 2,
      "wis": 14,
      "cha": 7
    },
    "skills": "Perception +6",
    "senses": "Passive Perception 16",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "actions": [
      {
        "name": "Talons",
        "text": "Melee Attack Roll: +4, reach 5 feet. Hit: 4 (1d4 + 2) Slashing damage."
      }
    ]
  },
  {
    "id": "elephant",
    "name": "Elephant",
    "size": "Huge",
    "type": "Beast",
    "ac": 12,
    "hp": 76,
    "hpDice": "8d12 + 24",
    "speed": "40 ft.",
    "initiative": -1,
    "scores": {
      "str": 22,
      "dex": 9,
      "con": 17,
      "int": 3,
      "wis": 11,
      "cha": 6
    },
    "senses": "Passive Perception 10",
    "languages": "None",
    "cr": 4,
    "crLabel": "4",
    "actions": [
      {
        "name": "Multiattack",
        "text": "The elephant makes two Gore attacks."
      },
      {
        "name": "Gore",
        "text": "Melee Attack Roll: +8, reach 5 ft. Hit: 15 (2d8 + 6) Piercing damage. If the target is a Huge or smaller creature and the elephant moved 20+ feet straight toward it immediately before the hit, the target has the Prone condition."
      }
    ],
    "bonusActions": [
      {
        "name": "Trample",
        "text": "Dexterity Saving Throw: DC 16, one creature within 5 feet that has the Prone condition. Failure: 17 (2d10 + 6) Bludgeoning damage. Success: Half damage."
      }
    ]
  },
  {
    "id": "elk",
    "name": "Elk",
    "size": "Large",
    "type": "Beast",
    "ac": 10,
    "hp": 11,
    "hpDice": "2d10",
    "speed": "50 ft.",
    "initiative": 0,
    "scores": {
      "str": 16,
      "dex": 10,
      "con": 11,
      "int": 2,
      "wis": 10,
      "cha": 6
    },
    "skills": "Perception +2",
    "senses": "Darkvision 60 ft.; Passive Perception 12",
    "languages": "None",
    "cr": 0.25,
    "crLabel": "1/4",
    "actions": [
      {
        "name": "Ram",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 6 (1d6 + 3) Bludgeoning damage. If the target is a Large or smaller creature and the elk moved 20+ feet straight toward it immediately before the hit, the target takes an extra 3 (1d6) Bludgeoning damage and has the Prone condition."
      }
    ]
  },
  {
    "id": "frog",
    "name": "Frog",
    "size": "Tiny",
    "type": "Beast",
    "ac": 11,
    "hp": 1,
    "hpDice": "1d4 - 1",
    "speed": "20 ft., Swim 20 ft.",
    "initiative": 1,
    "scores": {
      "str": 1,
      "dex": 13,
      "con": 8,
      "int": 1,
      "wis": 8,
      "cha": 3
    },
    "skills": "Perception +1, Stealth +3",
    "senses": "Darkvision 30 ft.; Passive Perception 11",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "traits": [
      {
        "name": "Amphibious",
        "text": "The frog can breathe air and water."
      },
      {
        "name": "Standing Leap",
        "text": "The frog’s Long Jump is up to 10 feet and its High Jump is up to 5 feet with or without a running start."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +3, reach 5 ft. Hit: 1 Piercing damage."
      }
    ]
  },
  {
    "id": "giant-ape",
    "name": "Giant Ape",
    "size": "Huge",
    "type": "Beast",
    "ac": 12,
    "hp": 168,
    "hpDice": "16d12 + 64",
    "speed": "40 ft., Climb 40 ft.",
    "initiative": 5,
    "scores": {
      "str": 23,
      "dex": 14,
      "con": 18,
      "int": 5,
      "wis": 12,
      "cha": 7
    },
    "skills": "Athletics +9, Perception +4, Survival +4",
    "senses": "Passive Perception 14",
    "languages": "None",
    "cr": 7,
    "crLabel": "7",
    "actions": [
      {
        "name": "Multiattack",
        "text": "The ape makes two Fist attacks."
      },
      {
        "name": "Fist",
        "text": "Melee Attack Roll: +9, reach 10 ft. Hit: 22 (3d10 + 6) Bludgeoning damage. Boulder Toss (Recharge 6). The ape hurls a boulder at a point it can see within 90 feet. Dexterity Saving Throw: DC 17, each creature in a 5-foot-radius Sphere centered on that point. Failure: 24 (7d6) Bludgeoning damage. If the target is a Large or smaller creature, it has the Prone condition. Success: Half damage only."
      }
    ],
    "bonusActions": [
      {
        "name": "Leap",
        "text": "The ape jumps up to 30 feet by spending 10 feet of movement."
      }
    ]
  },
  {
    "id": "giant-badger",
    "name": "Giant Badger",
    "size": "Medium",
    "type": "Beast",
    "ac": 13,
    "hp": 15,
    "hpDice": "2d8 + 6",
    "speed": "30 ft., Burrow 10 ft.",
    "initiative": 0,
    "scores": {
      "str": 13,
      "dex": 10,
      "con": 17,
      "int": 2,
      "wis": 12,
      "cha": 5
    },
    "skills": "Perception +3",
    "resistances": "Poison",
    "senses": "Darkvision 60 ft.; Passive Perception 13",
    "languages": "None",
    "cr": 0.25,
    "crLabel": "1/4",
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +3, reach 5 ft. Hit: 6 (2d4 + 1) Piercing damage."
      }
    ]
  },
  {
    "id": "giant-bat",
    "name": "Giant Bat",
    "size": "Large",
    "type": "Beast",
    "ac": 13,
    "hp": 22,
    "hpDice": "4d10",
    "speed": "10 ft., Fly 60 ft.",
    "initiative": 3,
    "scores": {
      "str": 15,
      "dex": 16,
      "con": 11,
      "int": 2,
      "wis": 12,
      "cha": 6
    },
    "senses": "Blindsight 120 ft.; Passive Perception 11",
    "languages": "None",
    "cr": 0.25,
    "crLabel": "1/4",
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 6 (1d6 + 3) Piercing damage."
      }
    ]
  },
  {
    "id": "giant-boar",
    "name": "Giant Boar",
    "size": "Large",
    "type": "Beast",
    "ac": 13,
    "hp": 42,
    "hpDice": "5d10 + 15",
    "speed": "40 ft.",
    "initiative": 0,
    "scores": {
      "str": 17,
      "dex": 10,
      "con": 16,
      "int": 2,
      "wis": 7,
      "cha": 5
    },
    "saves": {
      "str": 5
    },
    "senses": "Passive Perception 8",
    "languages": "None",
    "cr": 2,
    "crLabel": "2",
    "traits": [
      {
        "name": "Bloodied Fury",
        "text": "The boar has Advantage on melee attack rolls while it is Bloodied."
      }
    ],
    "actions": [
      {
        "name": "Gore",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 10 (2d6 + 3) Piercing damage. If the target is a Large or smaller creature and the boar moved 20+ feet straight toward it immediately before the hit, the target takes an extra 7 (2d6) Piercing damage and has the Prone condition."
      }
    ]
  },
  {
    "id": "giant-centipede",
    "name": "Giant Centipede",
    "size": "Small",
    "type": "Beast",
    "ac": 14,
    "hp": 9,
    "hpDice": "2d6 + 2",
    "speed": "30 ft., Climb 30 ft.",
    "initiative": 2,
    "scores": {
      "str": 5,
      "dex": 14,
      "con": 12,
      "int": 1,
      "wis": 7,
      "cha": 3
    },
    "senses": "Blindsight 30 ft.; Passive Perception 8",
    "languages": "None",
    "cr": 0.25,
    "crLabel": "1/4",
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 4 (1d4 + 2) Piercing damage, and the target has the Poisoned condition until the start of the centipede’s next turn."
      }
    ]
  },
  {
    "id": "giant-constrictor-snake",
    "name": "Giant Constrictor Snake",
    "size": "Huge",
    "type": "Beast",
    "ac": 12,
    "hp": 60,
    "hpDice": "8d12 + 8",
    "speed": "30 ft., Swim 30 ft.",
    "initiative": 2,
    "scores": {
      "str": 19,
      "dex": 14,
      "con": 12,
      "int": 1,
      "wis": 10,
      "cha": 3
    },
    "skills": "Perception +2",
    "senses": "Blindsight 10 ft.; Passive Perception 12",
    "languages": "None",
    "cr": 2,
    "crLabel": "2",
    "actions": [
      {
        "name": "Multiattack",
        "text": "The snake makes one Bite attack and uses Constrict."
      },
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +6, reach 10 ft. Hit: 11 (2d6 + 4) Piercing damage."
      },
      {
        "name": "Constrict",
        "text": "Strength Saving Throw: DC 14, one Large or smaller creature the snake can see within 10 feet. Failure: 13 (2d8 + 4) Bludgeoning damage, and the target has the Grappled condition (escape DC 14)."
      }
    ]
  },
  {
    "id": "giant-crab",
    "name": "Giant Crab",
    "size": "Medium",
    "type": "Beast",
    "ac": 15,
    "hp": 13,
    "hpDice": "3d8",
    "speed": "30 ft., Swim 30 ft.",
    "initiative": 1,
    "scores": {
      "str": 13,
      "dex": 13,
      "con": 11,
      "int": 1,
      "wis": 9,
      "cha": 3
    },
    "skills": "Stealth +3",
    "senses": "Blindsight 30 ft.; Passive Perception 9",
    "languages": "None",
    "cr": 0.125,
    "crLabel": "1/8",
    "traits": [
      {
        "name": "Amphibious",
        "text": "The crab can breathe air and water."
      }
    ],
    "actions": [
      {
        "name": "Claw",
        "text": "Melee Attack Roll: +3, reach 5 ft. Hit: 4 (1d6 + 1) Bludgeoning damage. If the target is a Medium or smaller creature, it has the Grappled condition (escape DC 11) from one of two claws."
      }
    ]
  },
  {
    "id": "giant-crocodile",
    "name": "Giant Crocodile",
    "size": "Huge",
    "type": "Beast",
    "ac": 14,
    "hp": 85,
    "hpDice": "9d12 + 27",
    "speed": "30 ft., Swim 50 ft.",
    "initiative": -1,
    "scores": {
      "str": 21,
      "dex": 9,
      "con": 17,
      "int": 2,
      "wis": 10,
      "cha": 7
    },
    "skills": "Stealth +5",
    "senses": "Passive Perception 10",
    "languages": "None",
    "cr": 5,
    "crLabel": "5",
    "traits": [
      {
        "name": "Hold Breath",
        "text": "The crocodile can hold its breath for 1 hour."
      }
    ],
    "actions": [
      {
        "name": "Multiattack",
        "text": "The crocodile makes one Bite attack and one Tail attack."
      },
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +8, reach 5 ft. Hit: 21 (3d10 + 5) Piercing damage. If the target is a Large or smaller creature, it has the Grappled condition (escape DC 15). While Grappled, the target has the Restrained condition and can’t be targeted by the crocodile’s Tail."
      },
      {
        "name": "Tail",
        "text": "Melee Attack Roll: +8, reach 10 ft. Hit: 18 (3d8 + 5) Bludgeoning damage. If the target is a Large or smaller creature, it has the Prone condition."
      }
    ]
  },
  {
    "id": "giant-fire-beetle",
    "name": "Giant Fire Beetle",
    "size": "Small",
    "type": "Beast",
    "ac": 13,
    "hp": 4,
    "hpDice": "1d6 + 1",
    "speed": "30 ft., Climb 30 ft.",
    "initiative": 0,
    "scores": {
      "str": 8,
      "dex": 10,
      "con": 12,
      "int": 1,
      "wis": 7,
      "cha": 3
    },
    "resistances": "Fire",
    "senses": "Blindsight 30 ft.; Passive Perception 8",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "traits": [
      {
        "name": "Illumination",
        "text": "The beetle sheds Bright Light in a 10-foot radius and Dim Light for an additional 10 feet."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +1, reach 5 ft. Hit: 1 Fire damage."
      }
    ]
  },
  {
    "id": "giant-frog",
    "name": "Giant Frog",
    "size": "Medium",
    "type": "Beast",
    "ac": 11,
    "hp": 18,
    "hpDice": "4d8",
    "speed": "30 ft., Swim 30 ft.",
    "initiative": 1,
    "scores": {
      "str": 12,
      "dex": 13,
      "con": 11,
      "int": 2,
      "wis": 10,
      "cha": 3
    },
    "skills": "Perception +2, Stealth +4",
    "senses": "Darkvision 30 ft.; Passive Perception 12",
    "languages": "None",
    "cr": 0.25,
    "crLabel": "1/4",
    "traits": [
      {
        "name": "Amphibious",
        "text": "The frog can breathe air and water."
      },
      {
        "name": "Standing Leap",
        "text": "The frog’s Long Jump is up to 20 feet and its High Jump is up to 10 feet with or without a running start."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +3, reach 5 ft. Hit: 5 (1d6 + 2) Piercing damage. If the target is a Medium or smaller creature, it has the Grappled condition (escape DC 11)."
      },
      {
        "name": "Swallow",
        "text": "The frog swallows a Small or smaller target it is grappling. While swallowed, the target isn’t Grappled but has the Blinded and Restrained conditions, and it has Total Cover against attacks and other effects outside the frog. While swallowing the target, the frog can’t use Bite, and if the frog dies, the swallowed target is no longer Restrained and can escape from the corpse using 5 feet of movement, exiting with the Prone condition. At the end of the frog’s next turn, the swallowed target takes 5 (2d4) Acid damage. If that damage doesn’t kill it, the frog disgorges it, causing it to exit Prone."
      }
    ]
  },
  {
    "id": "giant-goat",
    "name": "Giant Goat",
    "size": "Large",
    "type": "Beast",
    "ac": 11,
    "hp": 19,
    "hpDice": "3d10 + 3",
    "speed": "40 ft., Climb 30 ft.",
    "initiative": 1,
    "scores": {
      "str": 17,
      "dex": 13,
      "con": 12,
      "int": 3,
      "wis": 12,
      "cha": 6
    },
    "saves": {
      "str": 5
    },
    "skills": "Perception +3",
    "senses": "Darkvision 60 ft.; Passive Perception 13",
    "languages": "None",
    "cr": 0.5,
    "crLabel": "1/2",
    "actions": [
      {
        "name": "Ram",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 6 (1d6 + 3) Bludgeoning damage. If the target is a Large or smaller creature and the goat moved 20+ feet straight toward it immediately before the hit, the target takes an extra 5 (2d4) Bludgeoning damage and has the Prone condition."
      }
    ]
  },
  {
    "id": "giant-hyena",
    "name": "Giant Hyena",
    "size": "Large",
    "type": "Beast",
    "ac": 12,
    "hp": 45,
    "hpDice": "6d10 + 12",
    "speed": "50 ft.",
    "initiative": 2,
    "scores": {
      "str": 16,
      "dex": 14,
      "con": 14,
      "int": 2,
      "wis": 12,
      "cha": 7
    },
    "skills": "Perception +3",
    "senses": "Darkvision 60 ft.; Passive Perception 13",
    "languages": "None",
    "cr": 1,
    "crLabel": "1",
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 10 (2d6 + 3) Piercing damage."
      }
    ]
  },
  {
    "id": "giant-lizard",
    "name": "Giant Lizard",
    "size": "Large",
    "type": "Beast",
    "ac": 12,
    "hp": 19,
    "hpDice": "3d10 + 3",
    "speed": "40 ft., Climb 40 ft.",
    "initiative": 1,
    "scores": {
      "str": 15,
      "dex": 12,
      "con": 13,
      "int": 2,
      "wis": 10,
      "cha": 5
    },
    "saves": {
      "dex": 3
    },
    "senses": "Darkvision 60 ft.; Passive Perception 10",
    "languages": "None",
    "cr": 0.25,
    "crLabel": "1/4",
    "traits": [
      {
        "name": "Spider Climb",
        "text": "The lizard can climb difficult surfaces, including along ceilings, without needing to make an ability check."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 6 (1d8 + 2) Piercing damage."
      }
    ]
  },
  {
    "id": "giant-octopus",
    "name": "Giant Octopus",
    "size": "Large",
    "type": "Beast",
    "ac": 11,
    "hp": 45,
    "hpDice": "7d10 + 7",
    "speed": "10 ft., Swim 60 ft.",
    "initiative": 1,
    "scores": {
      "str": 17,
      "dex": 13,
      "con": 13,
      "int": 5,
      "wis": 10,
      "cha": 4
    },
    "skills": "Perception +4, Stealth +5",
    "senses": "Darkvision 60 ft.; Passive Perception 14",
    "languages": "None",
    "cr": 1,
    "crLabel": "1",
    "traits": [
      {
        "name": "Water Breathing",
        "text": "The octopus can breathe only underwater. It can hold its breath for 1 hour outside water."
      }
    ],
    "actions": [
      {
        "name": "Tentacles",
        "text": "Melee Attack Roll: +5, reach 10 ft. Hit: 10 (2d6 + 3) Bludgeoning damage. If the target is a Medium or smaller creature, it has the Grappled condition (escape DC 13) from all eight tentacles. While Grappled, the target has the Restrained condition."
      }
    ]
  },
  {
    "id": "giant-rat",
    "name": "Giant Rat",
    "size": "Small",
    "type": "Beast",
    "ac": 13,
    "hp": 7,
    "hpDice": "2d6",
    "speed": "30 ft., Climb 30 ft.",
    "initiative": 3,
    "scores": {
      "str": 7,
      "dex": 16,
      "con": 11,
      "int": 2,
      "wis": 10,
      "cha": 4
    },
    "saves": {
      "dex": 5
    },
    "skills": "Perception +2",
    "senses": "Darkvision 60 ft.; Passive Perception 12",
    "languages": "None",
    "cr": 0.125,
    "crLabel": "1/8",
    "traits": [
      {
        "name": "Pack Tactics",
        "text": "The rat has Advantage on an attack roll against a creature if at least one of the rat’s allies is within 5 feet of the creature and the ally doesn’t have the Incapacitated condition."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +5, reach 5 feet. Hit: 5 (1d4 + 3) Piercing damage."
      }
    ]
  },
  {
    "id": "giant-scorpion",
    "name": "Giant Scorpion",
    "size": "Large",
    "type": "Beast",
    "ac": 15,
    "hp": 52,
    "hpDice": "7d10 + 14",
    "speed": "40 ft.",
    "initiative": 1,
    "scores": {
      "str": 16,
      "dex": 13,
      "con": 15,
      "int": 1,
      "wis": 9,
      "cha": 3
    },
    "senses": "Blindsight 60 ft.; Passive Perception 9",
    "languages": "None",
    "cr": 3,
    "crLabel": "3",
    "actions": [
      {
        "name": "Multiattack",
        "text": "The scorpion makes two Claw attacks and one Sting attack."
      },
      {
        "name": "Claw",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 6 (1d6 + 3) Bludgeoning damage. If the target is a Large or smaller creature, it has the Grappled condition (escape DC 13) from one of two claws."
      },
      {
        "name": "Sting",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 7 (1d8 + 3) Piercing damage plus 11 (2d10) Poison damage."
      }
    ]
  },
  {
    "id": "giant-seahorse",
    "name": "Giant Seahorse",
    "size": "Large",
    "type": "Beast",
    "ac": 14,
    "hp": 16,
    "hpDice": "3d10",
    "speed": "5 ft., Swim 40 ft.",
    "initiative": 1,
    "scores": {
      "str": 15,
      "dex": 12,
      "con": 11,
      "int": 2,
      "wis": 12,
      "cha": 5
    },
    "senses": "Passive Perception 11",
    "languages": "None",
    "cr": 0.5,
    "crLabel": "1/2",
    "traits": [
      {
        "name": "Water Breathing",
        "text": "The seahorse can breathe only underwater."
      }
    ],
    "actions": [
      {
        "name": "Ram",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 9 (2d6 + 2) Bludgeoning damage, or 11 (2d8 + 2) Bludgeoning damage if the seahorse moved 20+ feet straight toward the target immediately before the hit."
      }
    ],
    "bonusActions": [
      {
        "name": "Bubble Dash",
        "text": "While underwater, the seahorse moves up to half its Swim Speed without provoking Opportunity Attacks."
      }
    ]
  },
  {
    "id": "giant-shark",
    "name": "Giant Shark",
    "size": "Huge",
    "type": "Beast",
    "ac": 13,
    "hp": 92,
    "hpDice": "8d12 + 40",
    "speed": "5 ft., Swim 60 ft.",
    "initiative": 3,
    "scores": {
      "str": 23,
      "dex": 11,
      "con": 21,
      "int": 1,
      "wis": 10,
      "cha": 5
    },
    "skills": "Perception +3",
    "senses": "Blindsight 60 ft.; Passive Perception 13",
    "languages": "None",
    "cr": 5,
    "crLabel": "5",
    "traits": [
      {
        "name": "Water Breathing",
        "text": "The shark can breathe only underwater."
      }
    ],
    "actions": [
      {
        "name": "Multiattack",
        "text": "The shark makes two Bite attacks."
      },
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +9 (with Advantage if the target doesn’t have all its Hit Points), reach 5 ft. Hit: 22 (3d10 + 6) Piercing damage."
      }
    ]
  },
  {
    "id": "giant-spider",
    "name": "Giant Spider",
    "size": "Large",
    "type": "Beast",
    "ac": 14,
    "hp": 26,
    "hpDice": "4d10 + 4",
    "speed": "30 ft., Climb 30 ft.",
    "initiative": 3,
    "scores": {
      "str": 14,
      "dex": 16,
      "con": 12,
      "int": 2,
      "wis": 11,
      "cha": 4
    },
    "skills": "Perception +4, Stealth +7",
    "senses": "Darkvision 60 ft.; Passive Perception 14",
    "languages": "None",
    "cr": 1,
    "crLabel": "1",
    "traits": [
      {
        "name": "Spider Climb",
        "text": "The spider can climb difficult surfaces, including along ceilings, without needing to make an ability check."
      },
      {
        "name": "Web Walker",
        "text": "The spider ignores movement restrictions caused by webs, and it knows the location of any other creature in contact with the same web."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 7 (1d8 + 3) Piercing damage plus 7 (2d6) Poison damage. Web (Recharge 5–6). Dexterity Saving Throw: DC 13, one creature the spider can see within 60 feet. Failure: The target has the Restrained condition until the web is destroyed (AC 10; HP 5; Vulnerability to Fire damage; Immunity to Poison and Psychic damage)."
      }
    ]
  },
  {
    "id": "giant-toad",
    "name": "Giant Toad",
    "size": "Large",
    "type": "Beast",
    "ac": 11,
    "hp": 39,
    "hpDice": "6d10 + 6",
    "speed": "30 ft., Swim 30 ft.",
    "initiative": 1,
    "scores": {
      "str": 15,
      "dex": 13,
      "con": 13,
      "int": 2,
      "wis": 10,
      "cha": 3
    },
    "senses": "Darkvision 60 ft.; Passive Perception 10",
    "languages": "None",
    "cr": 1,
    "crLabel": "1",
    "traits": [
      {
        "name": "Amphibious",
        "text": "The toad can breathe air and water."
      },
      {
        "name": "Standing Leap",
        "text": "The toad’s Long Jump is up to 20 feet and its High Jump is up to 10 feet with or without a running start."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 5 (1d6 + 2) Piercing damage plus 5 (2d4) Poison damage. If the target is a Medium or smaller creature, it has the Grappled condition (escape DC 12)."
      },
      {
        "name": "Swallow",
        "text": "The toad swallows a Medium or smaller target it is grappling. While swallowed, the target isn’t Grappled but has the Blinded and Restrained conditions, and it has Total Cover against attacks and other effects outside the toad. In addition, the target takes 10 (3d6) Acid damage at the end of each of the toad’s turns. The toad can have only one target swallowed at a time, and it can’t use Bite while it has a swallowed target. If the toad dies, a swallowed creature is no longer Restrained and can escape from the corpse using 5 feet of movement, exiting with the Prone condition."
      }
    ]
  },
  {
    "id": "giant-venomous-snake",
    "name": "Giant Venomous Snake",
    "size": "Medium",
    "type": "Beast",
    "ac": 14,
    "hp": 11,
    "hpDice": "2d8 + 2",
    "speed": "40 ft., Swim 40 ft.",
    "initiative": 4,
    "scores": {
      "str": 10,
      "dex": 18,
      "con": 13,
      "int": 2,
      "wis": 10,
      "cha": 3
    },
    "skills": "Perception +2",
    "senses": "Blindsight 10 ft.; Passive Perception 12",
    "languages": "None",
    "cr": 0.25,
    "crLabel": "1/4",
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +6, reach 10 ft. Hit: 6 (1d4 + 4) Piercing damage plus 4 (1d8) Poison damage."
      }
    ]
  },
  {
    "id": "giant-wasp",
    "name": "Giant Wasp",
    "size": "Medium",
    "type": "Beast",
    "ac": 13,
    "hp": 22,
    "hpDice": "5d8",
    "speed": "10 ft., Fly 50 ft.",
    "initiative": 2,
    "scores": {
      "str": 10,
      "dex": 14,
      "con": 10,
      "int": 1,
      "wis": 10,
      "cha": 3
    },
    "senses": "Passive Perception 10",
    "languages": "None",
    "cr": 0.5,
    "crLabel": "1/2",
    "traits": [
      {
        "name": "Flyby",
        "text": "The wasp doesn’t provoke an Opportunity Attack when it flies out of an enemy’s reach."
      }
    ],
    "actions": [
      {
        "name": "Sting",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 5 (1d6 + 2) Piercing damage plus 5 (2d4) Poison damage."
      }
    ]
  },
  {
    "id": "giant-weasel",
    "name": "Giant Weasel",
    "size": "Medium",
    "type": "Beast",
    "ac": 13,
    "hp": 9,
    "hpDice": "2d8",
    "speed": "40 ft., Climb 30 ft.",
    "initiative": 3,
    "scores": {
      "str": 11,
      "dex": 17,
      "con": 10,
      "int": 4,
      "wis": 12,
      "cha": 5
    },
    "skills": "Acrobatics +5, Perception +3, Stealth +5",
    "senses": "Darkvision 60 ft.; Passive Perception 13",
    "languages": "None",
    "cr": 0.125,
    "crLabel": "1/8",
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 5 (1d4 + 3) Piercing damage."
      }
    ]
  },
  {
    "id": "giant-wolf-spider",
    "name": "Giant Wolf Spider",
    "size": "Medium",
    "type": "Beast",
    "ac": 13,
    "hp": 11,
    "hpDice": "2d8 + 2",
    "speed": "40 ft., Climb 40 ft.",
    "initiative": 3,
    "scores": {
      "str": 12,
      "dex": 16,
      "con": 13,
      "int": 3,
      "wis": 12,
      "cha": 4
    },
    "skills": "Perception +3, Stealth +7",
    "senses": "Blindsight 10 ft., Darkvision 60 ft.; Passive Perception 13",
    "languages": "None",
    "cr": 0.25,
    "crLabel": "1/4",
    "traits": [
      {
        "name": "Spider Climb",
        "text": "The spider can climb difficult surfaces, including along ceilings, without needing to make an ability check."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 5 (1d4 + 3) Piercing damage plus 5 (2d4) Poison damage."
      }
    ]
  },
  {
    "id": "goat",
    "name": "Goat",
    "size": "Medium",
    "type": "Beast",
    "ac": 10,
    "hp": 4,
    "hpDice": "1d8",
    "speed": "40 ft., Climb 30 ft.",
    "initiative": 0,
    "scores": {
      "str": 11,
      "dex": 10,
      "con": 11,
      "int": 2,
      "wis": 10,
      "cha": 5
    },
    "saves": {
      "str": 2
    },
    "skills": "Perception +2",
    "senses": "Darkvision 60 ft.; Passive Perception 12",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "actions": [
      {
        "name": "Ram",
        "text": "Melee Attack Roll: +2, reach 5 ft. Hit: 1 Bludgeoning damage, or 2 (1d4) Bludgeoning damage if the goat moved 20+ feet straight toward the target immediately before the hit."
      }
    ]
  },
  {
    "id": "hawk",
    "name": "Hawk",
    "size": "Tiny",
    "type": "Beast",
    "ac": 13,
    "hp": 1,
    "hpDice": "1d4 - 1",
    "speed": "10 ft., Fly 60 ft.",
    "initiative": 3,
    "scores": {
      "str": 5,
      "dex": 16,
      "con": 8,
      "int": 2,
      "wis": 14,
      "cha": 6
    },
    "skills": "Perception +6",
    "senses": "Passive Perception 16",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "actions": [
      {
        "name": "Talons",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 1 Slashing damage."
      }
    ]
  },
  {
    "id": "hippopotamus",
    "name": "Hippopotamus",
    "size": "Large",
    "type": "Beast",
    "ac": 14,
    "hp": 82,
    "hpDice": "11d10 + 22",
    "speed": "30 ft., Swim 30 ft.",
    "initiative": -2,
    "scores": {
      "str": 21,
      "dex": 7,
      "con": 15,
      "int": 2,
      "wis": 12,
      "cha": 4
    },
    "saves": {
      "str": 7
    },
    "skills": "Perception +3",
    "senses": "Passive Perception 13",
    "languages": "None",
    "cr": 4,
    "crLabel": "4",
    "traits": [
      {
        "name": "Hold Breath",
        "text": "The hippopotamus can hold its breath for 10 minutes."
      }
    ],
    "actions": [
      {
        "name": "Multiattack",
        "text": "The hippopotamus makes two Bite attacks."
      },
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +7, reach 5 ft. Hit: 16 (2d10 + 5) Piercing damage."
      }
    ]
  },
  {
    "id": "hunter-shark",
    "name": "Hunter Shark",
    "size": "Large",
    "type": "Beast",
    "ac": 12,
    "hp": 45,
    "hpDice": "6d10 + 12",
    "speed": "5 ft., Swim 40 ft.",
    "initiative": 2,
    "scores": {
      "str": 18,
      "dex": 14,
      "con": 15,
      "int": 1,
      "wis": 10,
      "cha": 4
    },
    "skills": "Perception +2",
    "senses": "Blindsight 60 ft.; Passive Perception 12",
    "languages": "None",
    "cr": 2,
    "crLabel": "2",
    "traits": [
      {
        "name": "Water Breathing",
        "text": "The shark can breathe only underwater."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +6 (with Advantage if the target doesn’t have all its Hit Points), reach 5 ft. Hit: 14 (3d6 + 4) Piercing damage."
      }
    ]
  },
  {
    "id": "hyena",
    "name": "Hyena",
    "size": "Medium",
    "type": "Beast",
    "ac": 11,
    "hp": 5,
    "hpDice": "1d8 + 1",
    "speed": "50 ft.",
    "initiative": 1,
    "scores": {
      "str": 11,
      "dex": 13,
      "con": 12,
      "int": 2,
      "wis": 12,
      "cha": 5
    },
    "skills": "Perception +3",
    "senses": "Darkvision 60 ft.; Passive Perception 13",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "traits": [
      {
        "name": "Pack Tactics",
        "text": "The hyena has Advantage on an attack roll against a creature if at least one of the hyena’s allies is within 5 feet of the creature and the ally doesn’t have the Incapacitated condition."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +2, reach 5 ft. Hit: 3 (1d6) Piercing damage."
      }
    ]
  },
  {
    "id": "jackal",
    "name": "Jackal",
    "size": "Small",
    "type": "Beast",
    "ac": 12,
    "hp": 3,
    "hpDice": "1d6",
    "speed": "40 ft.",
    "initiative": 2,
    "scores": {
      "str": 8,
      "dex": 15,
      "con": 11,
      "int": 3,
      "wis": 12,
      "cha": 6
    },
    "skills": "Perception +5, Stealth +4",
    "senses": "Darkvision 90 ft.; Passive Perception 15",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +1, reach 5 ft. Hit: 1 (1d4 – 1) Piercing damage."
      }
    ]
  },
  {
    "id": "killer-whale",
    "name": "Killer Whale",
    "size": "Huge",
    "type": "Beast",
    "ac": 12,
    "hp": 90,
    "hpDice": "12d12 + 12",
    "speed": "5 ft., Swim 60 ft.",
    "initiative": 2,
    "scores": {
      "str": 19,
      "dex": 14,
      "con": 13,
      "int": 3,
      "wis": 12,
      "cha": 7
    },
    "skills": "Perception +3, Stealth +4",
    "senses": "Blindsight 120 ft.; Passive Perception 13",
    "languages": "None",
    "cr": 3,
    "crLabel": "3",
    "traits": [
      {
        "name": "Hold Breath",
        "text": "The whale can hold its breath for 30 minutes."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +6, reach 5 ft. Hit: 21 (5d6 + 4) Piercing damage."
      }
    ]
  },
  {
    "id": "lion",
    "name": "Lion",
    "size": "Large",
    "type": "Beast",
    "ac": 12,
    "hp": 22,
    "hpDice": "4d10",
    "speed": "50 ft.",
    "initiative": 2,
    "scores": {
      "str": 17,
      "dex": 15,
      "con": 11,
      "int": 3,
      "wis": 12,
      "cha": 8
    },
    "skills": "Perception +3, Stealth +4",
    "senses": "Darkvision 60 ft.; Passive Perception 13",
    "languages": "None",
    "cr": 1,
    "crLabel": "1",
    "traits": [
      {
        "name": "Pack Tactics",
        "text": "The lion has Advantage on an attack roll against a creature if at least one of the lion’s allies is within 5 feet of the creature and the ally doesn’t have the Incapacitated condition."
      },
      {
        "name": "Running Leap",
        "text": "With a 10-foot running start, the lion can Long Jump up to 25 feet."
      }
    ],
    "actions": [
      {
        "name": "Multiattack",
        "text": "The lion makes two Rend attacks. It can replace one attack with a use of Roar."
      },
      {
        "name": "Rend",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 7 (1d8 + 3) Slashing damage."
      },
      {
        "name": "Roar",
        "text": "Wisdom Saving Throw: DC 11, one creature within 15 feet. Failure: The target has the Frightened condition until the start of the lion’s next turn."
      }
    ]
  },
  {
    "id": "lizard",
    "name": "Lizard",
    "size": "Tiny",
    "type": "Beast",
    "ac": 10,
    "hp": 2,
    "hpDice": "1d4",
    "speed": "20 ft., Climb 20 ft.",
    "initiative": 0,
    "scores": {
      "str": 2,
      "dex": 11,
      "con": 10,
      "int": 1,
      "wis": 8,
      "cha": 3
    },
    "senses": "Darkvision 30 ft.; Passive Perception 9",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "traits": [
      {
        "name": "Spider Climb",
        "text": "The lizard can climb difficult surfaces, including along ceilings, without needing to make an ability check."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +2, reach 5 ft. Hit: 1 Piercing damage."
      }
    ]
  },
  {
    "id": "mammoth",
    "name": "Mammoth",
    "size": "Huge",
    "type": "Beast",
    "ac": 13,
    "hp": 126,
    "hpDice": "11d12 + 55",
    "speed": "50 ft.",
    "initiative": 2,
    "scores": {
      "str": 24,
      "dex": 9,
      "con": 21,
      "int": 3,
      "wis": 11,
      "cha": 6
    },
    "saves": {
      "str": 10,
      "con": 8
    },
    "senses": "Passive Perception 10",
    "languages": "None",
    "cr": 6,
    "crLabel": "6",
    "actions": [
      {
        "name": "Multiattack",
        "text": "The mammoth makes two Gore attacks."
      },
      {
        "name": "Gore",
        "text": "Melee Attack Roll: +10, reach 10 ft. Hit: 18 (2d10 + 7) Piercing damage. If the target is a Huge or smaller creature and the mammoth moved 20+ feet straight toward it immediately before the hit, the target has the Prone condition."
      }
    ],
    "bonusActions": [
      {
        "name": "Trample",
        "text": "Dexterity Saving Throw: DC 18, one creature within 5 feet that has the Prone condition. Failure: 29 (4d10 + 7) Bludgeoning damage. Success: Half damage."
      }
    ]
  },
  {
    "id": "mastiff",
    "name": "Mastiff",
    "size": "Medium",
    "type": "Beast",
    "ac": 12,
    "hp": 5,
    "hpDice": "1d8 + 1",
    "speed": "40 ft.",
    "initiative": 2,
    "scores": {
      "str": 13,
      "dex": 14,
      "con": 12,
      "int": 3,
      "wis": 12,
      "cha": 7
    },
    "saves": {
      "wis": 3
    },
    "skills": "Perception +5",
    "senses": "Darkvision 60 ft.; Passive Perception 15",
    "languages": "None",
    "cr": 0.125,
    "crLabel": "1/8",
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +3, reach 5 ft. Hit: 4 (1d6 + 1) Piercing damage. If the target is a Medium or smaller creature, it has the Prone condition."
      }
    ]
  },
  {
    "id": "mule",
    "name": "Mule",
    "size": "Medium",
    "type": "Beast",
    "ac": 10,
    "hp": 11,
    "hpDice": "2d8 + 2",
    "speed": "40 ft.",
    "initiative": 0,
    "scores": {
      "str": 14,
      "dex": 10,
      "con": 13,
      "int": 2,
      "wis": 10,
      "cha": 5
    },
    "saves": {
      "str": 4
    },
    "senses": "Passive Perception 10",
    "languages": "None",
    "cr": 0.125,
    "crLabel": "1/8",
    "traits": [
      {
        "name": "Beast of Burden",
        "text": "The mule counts as one size larger for the purpose of determining its carrying capacity."
      }
    ],
    "actions": [
      {
        "name": "Hooves",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 4 (1d4 + 2) Bludgeoning damage."
      }
    ]
  },
  {
    "id": "owl",
    "name": "Owl",
    "size": "Tiny",
    "type": "Beast",
    "ac": 11,
    "hp": 1,
    "hpDice": "1d4 - 1",
    "speed": "5 ft., Fly 60 ft.",
    "initiative": 1,
    "scores": {
      "str": 3,
      "dex": 13,
      "con": 8,
      "int": 2,
      "wis": 12,
      "cha": 7
    },
    "skills": "Perception +5, Stealth +5",
    "senses": "Darkvision 120 ft.; Passive Perception 15",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "traits": [
      {
        "name": "Flyby",
        "text": "The owl doesn’t provoke an Opportunity Attack when it flies out of an enemy’s reach."
      }
    ],
    "actions": [
      {
        "name": "Talons",
        "text": "Melee Attack Roll: +3, reach 5 ft. Hit: 1 Slashing damage."
      }
    ]
  },
  {
    "id": "panther",
    "name": "Panther",
    "size": "Medium",
    "type": "Beast",
    "ac": 13,
    "hp": 13,
    "hpDice": "3d8",
    "speed": "50 ft., Climb 40 ft.",
    "initiative": 3,
    "scores": {
      "str": 14,
      "dex": 16,
      "con": 10,
      "int": 3,
      "wis": 14,
      "cha": 7
    },
    "skills": "Perception +4, Stealth +7",
    "senses": "Darkvision 60 ft.; Passive Perception 14",
    "languages": "None",
    "cr": 0.25,
    "crLabel": "1/4",
    "actions": [
      {
        "name": "Rend",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 6 (1d6 + 3) Slashing damage."
      }
    ],
    "bonusActions": [
      {
        "name": "Nimble Escape",
        "text": "The panther takes the Disengage or Hide action."
      }
    ]
  },
  {
    "id": "piranha",
    "name": "Piranha",
    "size": "Tiny",
    "type": "Beast",
    "ac": 13,
    "hp": 1,
    "hpDice": "1d4 - 1",
    "speed": "5 ft., Swim 40 ft.",
    "initiative": 3,
    "scores": {
      "str": 2,
      "dex": 16,
      "con": 9,
      "int": 1,
      "wis": 7,
      "cha": 2
    },
    "senses": "Darkvision 60 ft.; Passive Perception 8",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "traits": [
      {
        "name": "Water Breathing",
        "text": "The piranha can breathe only underwater."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +5 (with Advantage if the target doesn’t have all its Hit Points), reach 5 ft. Hit: 1 Piercing damage."
      }
    ]
  },
  {
    "id": "plesiosaurus",
    "name": "Plesiosaurus",
    "size": "Large",
    "type": "Beast (Dinosaur)",
    "ac": 13,
    "hp": 68,
    "hpDice": "8d10 + 24",
    "speed": "20 ft., Swim 40 ft.",
    "initiative": 2,
    "scores": {
      "str": 18,
      "dex": 15,
      "con": 16,
      "int": 2,
      "wis": 12,
      "cha": 5
    },
    "skills": "Perception +3, Stealth +4",
    "senses": "Passive Perception 13",
    "languages": "None",
    "cr": 2,
    "crLabel": "2",
    "traits": [
      {
        "name": "Hold Breath",
        "text": "The plesiosaurus can hold its breath for 1 hour."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +6, reach 10 ft. Hit: 11 (2d6 + 4) Piercing damage."
      }
    ]
  },
  {
    "id": "polar-bear",
    "name": "Polar Bear",
    "size": "Large",
    "type": "Beast",
    "ac": 12,
    "hp": 42,
    "hpDice": "5d10 + 15",
    "speed": "40 ft., Swim 40 ft.",
    "initiative": 2,
    "scores": {
      "str": 20,
      "dex": 14,
      "con": 16,
      "int": 2,
      "wis": 13,
      "cha": 7
    },
    "skills": "Perception +5, Stealth +4",
    "resistances": "Cold",
    "senses": "Darkvision 60 ft.; Passive Perception 15",
    "languages": "None",
    "cr": 2,
    "crLabel": "2",
    "actions": [
      {
        "name": "Multiattack",
        "text": "The bear makes two Rend attacks."
      },
      {
        "name": "Rend",
        "text": "Melee Attack Roll: +7, reach 5 ft. Hit: 9 (1d8 + 5) Slashing damage."
      }
    ]
  },
  {
    "id": "pony",
    "name": "Pony",
    "size": "Medium",
    "type": "Beast",
    "ac": 10,
    "hp": 11,
    "hpDice": "2d8 + 2",
    "speed": "40 ft.",
    "initiative": 0,
    "scores": {
      "str": 15,
      "dex": 10,
      "con": 13,
      "int": 2,
      "wis": 11,
      "cha": 7
    },
    "saves": {
      "str": 4
    },
    "senses": "Passive Perception 10",
    "languages": "None",
    "cr": 0.125,
    "crLabel": "1/8",
    "actions": [
      {
        "name": "Hooves",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 4 (1d4 + 2) Bludgeoning damage."
      }
    ]
  },
  {
    "id": "pteranodon",
    "name": "Pteranodon",
    "size": "Medium",
    "type": "Beast (Dinosaur)",
    "ac": 13,
    "hp": 13,
    "hpDice": "3d8",
    "speed": "10 ft., Fly 60 ft.",
    "initiative": 2,
    "scores": {
      "str": 12,
      "dex": 15,
      "con": 10,
      "int": 2,
      "wis": 9,
      "cha": 5
    },
    "skills": "Perception +1",
    "senses": "Passive Perception 11",
    "languages": "None",
    "cr": 0.25,
    "crLabel": "1/4",
    "traits": [
      {
        "name": "Flyby",
        "text": "The pteranodon doesn’t provoke an Opportunity Attack when it flies out of an enemy’s reach."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 6 (1d8 + 2) Piercing damage."
      }
    ]
  },
  {
    "id": "rat",
    "name": "Rat",
    "size": "Tiny",
    "type": "Beast",
    "ac": 10,
    "hp": 1,
    "hpDice": "1d4 - 1",
    "speed": "20 ft., Climb 20 ft.",
    "initiative": 0,
    "scores": {
      "str": 2,
      "dex": 11,
      "con": 9,
      "int": 2,
      "wis": 10,
      "cha": 4
    },
    "skills": "Perception +2",
    "senses": "Darkvision 30 ft.; Passive Perception 12",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "traits": [
      {
        "name": "Agile",
        "text": "The rat doesn’t provoke an Opportunity Attack when it moves out of an enemy’s reach."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +2, reach 5 ft. Hit: 1 Piercing damage."
      }
    ]
  },
  {
    "id": "raven",
    "name": "Raven",
    "size": "Tiny",
    "type": "Beast",
    "ac": 12,
    "hp": 2,
    "hpDice": "1d4",
    "speed": "10 ft., Fly 50 ft.",
    "initiative": 2,
    "scores": {
      "str": 2,
      "dex": 14,
      "con": 10,
      "int": 5,
      "wis": 13,
      "cha": 6
    },
    "skills": "Perception +3",
    "senses": "Passive Perception 13",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "traits": [
      {
        "name": "Mimicry",
        "text": "The raven can mimic simple sounds it has heard, such as a whisper or chitter. A hearer can discern the sounds are imitations with a successful DC 10 Wisdom (Insight) check."
      }
    ],
    "actions": [
      {
        "name": "Beak",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 1 Piercing damage."
      }
    ]
  },
  {
    "id": "reef-shark",
    "name": "Reef Shark",
    "size": "Medium",
    "type": "Beast",
    "ac": 12,
    "hp": 22,
    "hpDice": "4d8 + 4",
    "speed": "5 ft., Swim 30 ft.",
    "initiative": 2,
    "scores": {
      "str": 14,
      "dex": 15,
      "con": 13,
      "int": 1,
      "wis": 10,
      "cha": 4
    },
    "skills": "Perception +2",
    "senses": "Blindsight 30 ft.; Passive Perception 12",
    "languages": "None",
    "cr": 0.5,
    "crLabel": "1/2",
    "traits": [
      {
        "name": "Pack Tactics",
        "text": "The shark has Advantage on an attack roll against a creature if at least one of the shark’s allies is within 5 feet of the creature and the ally doesn’t have the Incapacitated condition."
      },
      {
        "name": "Water Breathing",
        "text": "The shark can breathe only underwater."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 7 (2d4 + 2) Piercing damage."
      }
    ]
  },
  {
    "id": "rhinoceros",
    "name": "Rhinoceros",
    "size": "Large",
    "type": "Beast",
    "ac": 13,
    "hp": 45,
    "hpDice": "6d10 + 12",
    "speed": "40 ft.",
    "initiative": -1,
    "scores": {
      "str": 21,
      "dex": 8,
      "con": 15,
      "int": 2,
      "wis": 12,
      "cha": 6
    },
    "senses": "Passive Perception 11",
    "languages": "None",
    "cr": 2,
    "crLabel": "2",
    "actions": [
      {
        "name": "Gore",
        "text": "Melee Attack Roll: +7, reach 5 ft. Hit: 14 (2d8 + 5) Piercing damage. If target is a Large or smaller creature and the rhinoceros moved 20+ feet straight toward it immediately before the hit, the target takes an extra 9 (2d8) Piercing damage and has the Prone condition."
      }
    ]
  },
  {
    "id": "riding-horse",
    "name": "Riding Horse",
    "size": "Large",
    "type": "Beast",
    "ac": 11,
    "hp": 13,
    "hpDice": "2d10 + 2",
    "speed": "60 ft.",
    "initiative": 1,
    "scores": {
      "str": 16,
      "dex": 13,
      "con": 12,
      "int": 2,
      "wis": 11,
      "cha": 7
    },
    "senses": "Passive Perception 10",
    "languages": "None",
    "cr": 0.25,
    "crLabel": "1/4",
    "actions": [
      {
        "name": "Hooves",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 7 (1d8 + 3) Bludgeoning damage."
      }
    ]
  },
  {
    "id": "saber-toothed-tiger",
    "name": "Saber-Toothed Tiger",
    "size": "Large",
    "type": "Beast",
    "ac": 13,
    "hp": 52,
    "hpDice": "7d10 + 14",
    "speed": "40 ft.",
    "initiative": 3,
    "scores": {
      "str": 18,
      "dex": 17,
      "con": 15,
      "int": 3,
      "wis": 12,
      "cha": 8
    },
    "saves": {
      "str": 6,
      "dex": 5
    },
    "skills": "Perception +5, Stealth +7",
    "senses": "Darkvision 60 ft.; Passive Perception 15",
    "languages": "None",
    "cr": 2,
    "crLabel": "2",
    "traits": [
      {
        "name": "Running Leap",
        "text": "With a 10-foot running start, the tiger can Long Jump up to 25 feet."
      }
    ],
    "actions": [
      {
        "name": "Multiattack",
        "text": "The tiger makes two Rend attacks."
      },
      {
        "name": "Rend",
        "text": "Melee Attack Roll: +6, reach 5 ft. Hit: 11 (2d6 + 4) Slashing damage."
      }
    ],
    "bonusActions": [
      {
        "name": "Nimble Escape",
        "text": "The tiger takes the Disengage or Hide action."
      }
    ]
  },
  {
    "id": "scorpion",
    "name": "Scorpion",
    "size": "Tiny",
    "type": "Beast",
    "ac": 11,
    "hp": 1,
    "hpDice": "1d4 - 1",
    "speed": "10 ft.",
    "initiative": 0,
    "scores": {
      "str": 2,
      "dex": 11,
      "con": 8,
      "int": 1,
      "wis": 8,
      "cha": 2
    },
    "senses": "Blindsight 10 ft.; Passive Perception 9",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "actions": [
      {
        "name": "Sting",
        "text": "Melee Attack Roll: +2, reach 5 ft. Hit: 1 Piercing damage plus 3 (1d6) Poison damage."
      }
    ]
  },
  {
    "id": "seahorse",
    "name": "Seahorse",
    "size": "Tiny",
    "type": "Beast",
    "ac": 12,
    "hp": 1,
    "hpDice": "1d4 - 1",
    "speed": "5 ft., Swim 20 ft.",
    "initiative": 1,
    "scores": {
      "str": 1,
      "dex": 12,
      "con": 8,
      "int": 1,
      "wis": 10,
      "cha": 2
    },
    "skills": "Perception +2, Stealth +5",
    "senses": "Passive Perception 12",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "traits": [
      {
        "name": "Water Breathing",
        "text": "The seahorse can breathe only underwater."
      }
    ],
    "actions": [
      {
        "name": "Bubble Dash",
        "text": "While underwater, the seahorse moves up to its Swim Speed without provoking Opportunity Attacks."
      }
    ]
  },
  {
    "id": "spider",
    "name": "Spider",
    "size": "Tiny",
    "type": "Beast",
    "ac": 12,
    "hp": 1,
    "hpDice": "1d4 - 1",
    "speed": "20 ft., Climb 20 ft.",
    "initiative": 2,
    "scores": {
      "str": 2,
      "dex": 14,
      "con": 8,
      "int": 1,
      "wis": 10,
      "cha": 2
    },
    "skills": "Stealth +4",
    "resistances": "Bludgeoning, Piercing, Slashing",
    "immunities": "Charmed, Frightened, Grappled, Paralyzed, Petrified, Prone, Restrained, Stunned",
    "senses": "Darkvision 30 ft.; Passive Perception 10",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "traits": [
      {
        "name": "Spider Climb",
        "text": "The spider can climb difficult surfaces, including along ceilings, without needing to make an ability check."
      },
      {
        "name": "Web Walker",
        "text": "The spider ignores movement restrictions caused by webs, and the spider knows the location of any other creature in contact with the same web."
      },
      {
        "name": "Swarm",
        "text": "The swarm can occupy another creature’s space and vice versa, and the swarm can move through any opening large enough for a Tiny bat. The swarm can’t regain Hit Points or gain Temporary Hit Points."
      },
      {
        "name": "Spider Climb",
        "text": "If the swarm has a Climb Speed, the swarm can climb difficult surfaces, including along ceilings, without needing to make an ability check."
      },
      {
        "name": "Swarm",
        "text": "The swarm can occupy another creature’s space and vice versa, and the swarm can move through any opening large enough for a Tiny insect. The swarm can’t regain Hit Points or gain Temporary Hit Points."
      },
      {
        "name": "Swarm",
        "text": "The swarm can occupy another creature’s space and vice versa, and the swarm can move through any opening large enough for a Tiny piranha. The swarm can’t regain Hit Points or gain Temporary Hit Points."
      },
      {
        "name": "Water Breathing",
        "text": "The swarm can breathe only underwater."
      },
      {
        "name": "Swarm",
        "text": "The swarm can occupy another creature’s space and vice versa, and the swarm can move through any opening large enough for a Tiny rat. The swarm can’t regain Hit Points or gain Temporary Hit Points."
      },
      {
        "name": "Swarm",
        "text": "The swarm can occupy another creature’s space and vice versa, and the swarm can move through any opening large enough for a Tiny raven. The swarm can’t regain Hit Points or gain Temporary Hit Points."
      },
      {
        "name": "Swarm",
        "text": "The swarm can occupy another creature’s space and vice versa, and the swarm can move through any opening large enough for a Tiny snake. The swarm can’t regain Hit Points or gain Temporary Hit Points."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 1 Piercing damage plus 2 (1d4) Poison damage. Swarm of Bats Large Swarm of Tiny Beasts, Unaligned AC 12 HP 11 (2d10) Speed 5 ft., Fly 30 ft. Initiative +2 (12) Str 5 −3 −3 Dex 15 +2 +2 Con 10 +0 +0 Int 2 −4 −4 Wis 12 +1 +1 Cha 4 −3 −3 Resistances Bludgeoning, Piercing, Slashing Immunities Charmed, Frightened, Grappled, Paralyzed, Petrified, Prone, Restrained, Stunned Senses Blindsight 60 ft.; Passive Perception 11 Languages None CR 1/4 (XP 50; PB +2)"
      },
      {
        "name": "Bites",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 5 (2d4) Piercing damage, or 2 (1d4) Piercing damage if the swarm is Bloodied. Swarm of Insects Medium Swarm of Tiny Beasts, Unaligned AC 11 Initiative +1 (11) HP 19 (3d8 + 6) Speed 20 ft., Climb or Fly 20 ft. (GM’s choice) Str 3 −4 −4 Dex 13 +1 +1 Con 14 +2 +2 Int 1 −5 −5 Wis 7 −2 −2 Cha 1 −5 −5 Resistances Bludgeoning, Piercing, Slashing Immunities Charmed, Frightened, Grappled, Paralyzed, Petrified, Prone, Restrained, Stunned Senses Blindsight 30 ft.; Passive Perception 8 Languages None CR 1/2 (XP 100; PB +2)"
      },
      {
        "name": "Bites",
        "text": "Melee Attack Roll: +3, reach 5 ft. Hit: 6 (2d4 + 1) Poison damage, or 3 (1d4 + 1) Poison damage if the swarm is Bloodied. Swarm of Piranhas Medium Swarm of Tiny Beasts, Unaligned AC 13 HP 28 (8d8 − 8) Speed 5 ft., Swim 40 ft. Initiative +3 (13) Str 13 +1 +1 Dex 16 +3 +3 Con 9 Int 1 −5 −5 Wis 7 −2 −2 Cha 2 −1 −1 −4 −4 Resistances Bludgeoning, Piercing, Slashing Immunities Charmed, Frightened, Grappled, Paralyzed, Petrified, Prone, Restrained, Stunned Senses Darkvision 60 ft.; Passive Perception 8 Languages None CR 1 (XP 200; PB +2)"
      },
      {
        "name": "Bites",
        "text": "Melee Attack Roll: +5 (with Advantage if the target doesn’t have all its Hit Points), reach 5 ft. Hit: 8 (2d4 + 3) Piercing damage, or 5 (1d4 + 3) Piercing damage if the swarm is Bloodied. Swarm of Rats Medium Swarm of Tiny Beasts, Unaligned AC 10 Initiative +0 (10) HP 14 (4d8 − 4) Speed 30 ft., Climb 30 ft. Str 9 −1 −1 Dex 11 +0 +2 Con 9 Int 2 −4 −4 Wis 10 +0 +0 Cha 3 −1 −1 −4 −4 Resistances Bludgeoning, Piercing, Slashing Immunities Charmed, Frightened, Grappled, Paralyzed, Petrified, Prone, Restrained, Stunned Senses Darkvision 30 ft.; Passive Perception 10 Languages None CR 1/4 (XP 50; PB +2)"
      },
      {
        "name": "Bites",
        "text": "Melee Attack Roll: +2, reach 5 ft. Hit: 5 (2d4) Piercing damage, or 2 (1d4) Piercing damage if the swarm is Bloodied. Swarm of Ravens Medium Swarm of Tiny Beasts, Unaligned AC 12 HP 11 (2d8 + 2) Speed 10 ft., Fly 50 ft. Initiative +2 (12) Str 6 −2 −2 Dex 14 +2 +2 Con 12 +1 +1 Int 5 −3 −3 Wis 12 +1 +1 Cha 6 −2 −2 Skills Perception +5 Resistances Bludgeoning, Piercing, Slashing Immunities Charmed, Frightened, Grappled, Paralyzed, Petrified, Prone, Restrained, Stunned Senses Passive Perception 15 Languages None CR 1/4 (XP 50; PB +2)"
      },
      {
        "name": "Beaks",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 5 (1d6 + 2) Piercing damage, or 2 (1d4) Piercing damage if the swarm is Bloodied. Cacophony (Recharge 6). Wisdom Saving Throw: DC 10, one creature in the swarm’s space. Failure: The target has the Deafened condition until the start of the swarm’s next turn. While Deafened, the target also has Disadvantage on ability checks and attack rolls. Swarm of Venomous Snakes Medium Swarm of Tiny Beasts, Unaligned AC 14 Initiative +4 (14) HP 36 (8d8) Speed 30 ft., Swim 30 ft. Str 8 −1 −1 Dex 18 +4 +4 Con 11 +0 +0 Int 1 −5 −5 Wis 10 +0 +0 Cha 3 −4 −4 Resistances Bludgeoning, Piercing, Slashing Immunities Charmed, Frightened, Grappled, Paralyzed, Petrified, Prone, Restrained, Stunned Senses Blindsight 10 ft.; Passive Perception 10 Languages None CR 2 (XP 450; PB +2)"
      },
      {
        "name": "Bites",
        "text": "Melee Attack Roll: +6, reach 5 ft. Hit: 8 (1d8 + 4) Piercing damage—or 6 (1d4 + 4) Piercing damage if the swarm is Bloodied—plus 10 (3d6) Poison damage."
      }
    ]
  },
  {
    "id": "tiger",
    "name": "Tiger",
    "size": "Large",
    "type": "Beast",
    "ac": 13,
    "hp": 30,
    "hpDice": "4d10 + 8",
    "speed": "40 ft.",
    "initiative": 3,
    "scores": {
      "str": 17,
      "dex": 16,
      "con": 14,
      "int": 3,
      "wis": 12,
      "cha": 8
    },
    "skills": "Perception +3, Stealth +7",
    "senses": "Darkvision 60 ft.; Passive Perception 13",
    "languages": "None",
    "cr": 1,
    "crLabel": "1",
    "actions": [
      {
        "name": "Rend",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 10 (2d6 + 3) Slashing damage. If the target is a Large or smaller creature, it has the Prone condition."
      }
    ],
    "bonusActions": [
      {
        "name": "Nimble Escape",
        "text": "The tiger takes the Disengage or Hide action."
      }
    ]
  },
  {
    "id": "triceratops",
    "name": "Triceratops",
    "size": "Huge",
    "type": "Beast (Dinosaur)",
    "ac": 14,
    "hp": 114,
    "hpDice": "12d12 + 36",
    "speed": "50 ft.",
    "initiative": -1,
    "scores": {
      "str": 22,
      "dex": 9,
      "con": 17,
      "int": 2,
      "wis": 11,
      "cha": 5
    },
    "senses": "Passive Perception 10",
    "languages": "None",
    "cr": 5,
    "crLabel": "5",
    "actions": [
      {
        "name": "Multiattack",
        "text": "The triceratops makes two Gore attacks."
      },
      {
        "name": "Gore",
        "text": "Melee Attack Roll: +9, reach 5 ft. Hit: 19 (2d12 + 6) Piercing damage. If the target is Huge or smaller and the triceratops moved 20+ feet straight toward it immediately before the hit, the target takes an extra 9 (2d8) Piercing damage and has the Prone condition."
      }
    ]
  },
  {
    "id": "tyrannosaurus-rex",
    "name": "Tyrannosaurus Rex",
    "size": "Huge",
    "type": "Beast (Dinosaur)",
    "ac": 13,
    "hp": 136,
    "hpDice": "13d12 + 52",
    "speed": "50 ft.",
    "initiative": 3,
    "scores": {
      "str": 25,
      "dex": 10,
      "con": 19,
      "int": 2,
      "wis": 12,
      "cha": 9
    },
    "saves": {
      "str": 10,
      "wis": 4
    },
    "skills": "Perception +4",
    "senses": "Passive Perception 14",
    "languages": "None",
    "cr": 8,
    "crLabel": "8",
    "actions": [
      {
        "name": "Multiattack",
        "text": "The tyrannosaurus makes one Bite attack and one Tail attack."
      },
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +10, reach 10 ft. Hit: 33 (4d12 + 7) Piercing damage. If the target is a Large or smaller creature, it has the Grappled condition (escape DC 17). While Grappled, the target has the Restrained condition and can’t be targeted by the tyrannosaurus’s Tail."
      },
      {
        "name": "Tail",
        "text": "Melee Attack Roll: +10, reach 15 ft. Hit: 25 (4d8 + 7) Bludgeoning damage. If the target is a Huge or smaller creature, it has the Prone condition."
      }
    ]
  },
  {
    "id": "venomous-snake",
    "name": "Venomous Snake",
    "size": "Tiny",
    "type": "Beast",
    "ac": 12,
    "hp": 5,
    "hpDice": "2d4",
    "speed": "30 ft., Swim 30 ft.",
    "initiative": 2,
    "scores": {
      "str": 2,
      "dex": 15,
      "con": 11,
      "int": 1,
      "wis": 10,
      "cha": 3
    },
    "senses": "Blindsight 10 ft.; Passive Perception 10",
    "languages": "None",
    "cr": 0.125,
    "crLabel": "1/8",
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 4 (1d4 + 2) Piercing damage plus 3 (1d6) Poison damage."
      }
    ]
  },
  {
    "id": "vulture",
    "name": "Vulture",
    "size": "Medium",
    "type": "Beast",
    "ac": 10,
    "hp": 5,
    "hpDice": "1d8 + 1",
    "speed": "10 ft., Fly 50 ft.",
    "initiative": 0,
    "scores": {
      "str": 7,
      "dex": 10,
      "con": 13,
      "int": 2,
      "wis": 12,
      "cha": 4
    },
    "skills": "Perception +3",
    "senses": "Passive Perception 13",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "traits": [
      {
        "name": "Pack Tactics",
        "text": "The vulture has Advantage on an attack roll against a creature if at least one of the vulture’s allies is within 5 feet of the creature and the ally doesn’t have the Incapacitated condition."
      }
    ],
    "actions": [
      {
        "name": "Beak",
        "text": "Melee Attack Roll: +2, reach 5 ft. Hit: 2 (1d4) Piercing damage."
      }
    ]
  },
  {
    "id": "warhorse",
    "name": "Warhorse",
    "size": "Large",
    "type": "Beast",
    "ac": 11,
    "hp": 19,
    "hpDice": "3d10 + 3",
    "speed": "60 ft.",
    "initiative": 1,
    "scores": {
      "str": 18,
      "dex": 12,
      "con": 13,
      "int": 2,
      "wis": 12,
      "cha": 7
    },
    "saves": {
      "wis": 3
    },
    "senses": "Passive Perception 11",
    "languages": "None",
    "cr": 0.5,
    "crLabel": "1/2",
    "actions": [
      {
        "name": "Hooves",
        "text": "Melee Attack Roll: +6, reach 5 ft. Hit: 9 (2d4 + 4) Bludgeoning damage. If the target is a Large or smaller creature and the horse moved 20+ feet straight toward it immediately before the hit, the target takes an extra 5 (2d4) Bludgeoning damage and has the Prone condition."
      }
    ]
  },
  {
    "id": "weasel",
    "name": "Weasel",
    "size": "Tiny",
    "type": "Beast",
    "ac": 13,
    "hp": 1,
    "hpDice": "1d4 - 1",
    "speed": "30 ft., Climb 30 ft.",
    "initiative": 3,
    "scores": {
      "str": 3,
      "dex": 16,
      "con": 8,
      "int": 2,
      "wis": 12,
      "cha": 3
    },
    "skills": "Acrobatics +5, Perception +3, Stealth +5",
    "senses": "Darkvision 60 ft.; Passive Perception 13",
    "languages": "None",
    "cr": 0,
    "crLabel": "0",
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +5, reach 5 ft. Hit: 1 Piercing damage."
      }
    ]
  },
  {
    "id": "wolf",
    "name": "Wolf",
    "size": "Medium",
    "type": "Beast",
    "ac": 12,
    "hp": 11,
    "hpDice": "2d8 + 2",
    "speed": "40 ft.",
    "initiative": 2,
    "scores": {
      "str": 14,
      "dex": 15,
      "con": 12,
      "int": 3,
      "wis": 12,
      "cha": 6
    },
    "skills": "Perception +5, Stealth +4",
    "senses": "Darkvision 60 ft.; Passive Perception 15",
    "languages": "None",
    "cr": 0.25,
    "crLabel": "1/4",
    "traits": [
      {
        "name": "Pack Tactics",
        "text": "The wolf has Advantage on attack rolls against a creature if at least one of the wolf’s allies is within 5 feet of the creature and the ally doesn’t have the Incapacitated condition."
      }
    ],
    "actions": [
      {
        "name": "Bite",
        "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 5 (1d6 + 2) Piercing damage. If the target is a Medium or smaller creature, it has the Prone condition."
      }
    ]
  }
];

export const getCreature = (id: string | undefined) => CREATURES.find((c) => c.id === id);
