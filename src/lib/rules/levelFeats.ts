// General and Epic Boon feats (2024 rules). Wording is our own summary of each feat's mechanics.
// Origin feats live in backgrounds.ts; they have no prerequisite, so they can be taken at these levels too.

import type { Ability, Feat, Skill, SpellSchool } from "./types";
import { FIGHTING_STYLES } from "./classOptions";

export interface FeatPrerequisite {
  level: number;
  /** At least one of these scores must be 13+ (Grappler: Strength or Dexterity). */
  anyScore13?: Ability[];
  /** Needs the Spellcasting or Pact Magic feature. */
  spellcasting?: boolean;
  /** Needs the Fighting Style feature. */
  fightingStyle?: boolean;
  /** Needs this armor training already (Heavy Armor Master: Heavy). */
  armor?: "Light" | "Medium" | "Heavy" | "Shields";
}

/** Choices a feat asks for besides its Ability Score Increase. */
export interface FeatPickSpec {
  /** One skill from the list: proficiency, or Expertise if you already have proficiency (Keen Mind, Observant). */
  skillOrExpertise?: Skill[];
  /** One new skill proficiency and Expertise in one skill you're proficient in (Skill Expert). */
  skillAndExpertise?: boolean;
  /** Expertise in one skill you're proficient in (Boon of Skill). */
  expertise?: boolean;
  /** Damage types to choose (Elemental Adept, Boon of Energy Resistance). */
  damageTypes?: { count: number; from: string[] };
  /** Spells to choose: `count` "pb" means as many as your Proficiency Bonus (Ritual Caster). */
  spells?: { count: number | "pb"; level: number; schools?: SpellSchool[]; ritual?: boolean };
  /** One kind of weapon whose mastery property you can use (Weapon Master). */
  weaponMastery?: boolean;
}

export interface LevelFeat extends Feat {
  prerequisite: FeatPrerequisite;
  /** Ability Score Increase the feat gives: which scores, how many points to spread, and the cap. */
  asi?: { abilities: Ability[] | "any"; points: number; max: number; split?: boolean };
  picks?: FeatPickSpec;
}

const ANY = "any" as const;
const MENTAL: Ability[] = ["int", "wis", "cha"];
const PHYSICAL: Ability[] = ["str", "dex"];

export const ELEMENTS = ["Acid", "Cold", "Fire", "Lightning", "Thunder"];
export const ENERGY_TYPES = ["Acid", "Cold", "Fire", "Lightning", "Necrotic", "Poison", "Psychic", "Radiant", "Thunder"];

/** A General feat: level 4+, +1 to one of `abilities` (max 20). */
const general = (id: string, name: string, abilities: Ability[] | "any", description: string, extra: Partial<LevelFeat> = {}): LevelFeat => ({
  id,
  name,
  category: "general",
  asi: { abilities, points: 1, max: 20 },
  description,
  ...extra,
  prerequisite: { ...extra.prerequisite, level: 4 },
});

const needs = (prerequisite: Omit<FeatPrerequisite, "level">) => ({ prerequisite: { level: 4, ...prerequisite } });

export const GENERAL_FEATS: LevelFeat[] = [
  {
    id: "ability-score-improvement",
    name: "Ability Score Improvement",
    category: "general",
    repeatable: true,
    prerequisite: { level: 4 },
    asi: { abilities: ANY, points: 2, max: 20, split: true },
    description: "Increase one ability score by 2, or two ability scores by 1. This feat can't increase a score above 20. Repeatable.",
  },
  general("actor", "Actor", ["cha"], "+1 Charisma. While disguised as someone else, Advantage on Deception and Performance checks to pass as them. You can mimic a voice or sounds you've heard for at least 1 minute; a listener sees through it with a Wisdom (Insight) check against DC 8 + Charisma modifier + Proficiency Bonus.", needs({ anyScore13: ["cha"] })),
  general("athlete", "Athlete", PHYSICAL, "+1 Strength or Dexterity. You gain a Climb Speed equal to your Speed. Standing up from Prone costs only 5 feet of movement. A running Long or High Jump needs only 5 feet of movement first.", needs({ anyScore13: PHYSICAL })),
  general("charger", "Charger", PHYSICAL, "+1 Strength or Dexterity. When you Dash, your Speed rises by 10 feet for that action. Once per turn, after moving at least 10 feet in a straight line toward a target, a melee hit as part of the Attack action deals an extra 1d8 damage or pushes the target up to 10 feet (it can be at most one size larger than you).", needs({ anyScore13: PHYSICAL })),
  general("chef", "Chef", ["con", "wis"], "+1 Constitution or Wisdom. Proficiency with Cook's Utensils. During a Short Rest you can cook for up to 4 + your Proficiency Bonus creatures: each one who spends Hit Dice regains an extra 1d8 HP. With 1 hour of work (or at the end of a Long Rest) you make treats equal to your Proficiency Bonus that keep for 8 hours; eating one is a Bonus Action and gives Temporary HP equal to your Proficiency Bonus."),
  general("crossbow-expert", "Crossbow Expert", ["dex"], "+1 Dexterity. You ignore the Loading property of the Hand, Light and Heavy Crossbow, and can load one without a free hand. Being within 5 feet of an enemy doesn't give you Disadvantage with crossbows. When you make the extra attack of the Light property with a Light crossbow, you add your ability modifier to its damage.", needs({ anyScore13: ["dex"] })),
  general("crusher", "Crusher", ["str", "con"], "+1 Strength or Constitution. Once per turn when you hit with Bludgeoning damage, you can move the target 5 feet to an unoccupied space (at most one size larger than you). When you score a Critical Hit with Bludgeoning damage, attacks against that creature have Advantage until the start of your next turn."),
  general("defensive-duelist", "Defensive Duelist", ["dex"], "+1 Dexterity. While holding a Finesse weapon, when a melee attack hits you, you can take a Reaction to add your Proficiency Bonus to your AC against melee attacks until the start of your next turn, which can turn that hit into a miss.", needs({ anyScore13: ["dex"] })),
  general("dual-wielder", "Dual Wielder", PHYSICAL, "+1 Strength or Dexterity. After you attack with a Light weapon as part of the Attack action, you can make one Bonus Action attack with a different Melee weapon that doesn't have the Two-Handed property (no ability modifier to its damage unless it's negative). You can draw or stow two weapons where you could draw or stow one.", needs({ anyScore13: PHYSICAL })),
  general("durable", "Durable", ["con"], "+1 Constitution. Advantage on Death Saving Throws. As a Bonus Action, spend one Hit Point Die, roll it and regain that many Hit Points."),
  general("elemental-adept", "Elemental Adept", MENTAL, "+1 Intelligence, Wisdom or Charisma. Choose Acid, Cold, Fire, Lightning or Thunder. Your spells ignore Resistance to that damage type, and when you roll damage of that type for a spell, treat any 1 on a die as a 2. Repeatable, with a different damage type each time.", {
    repeatable: true,
    ...needs({ spellcasting: true }),
    picks: { damageTypes: { count: 1, from: ELEMENTS } },
  }),
  general("fey-touched", "Fey-Touched", MENTAL, "+1 Intelligence, Wisdom or Charisma. You always have Misty Step and one level 1 Divination or Enchantment spell of your choice prepared. You can cast each once per Long Rest without a spell slot, and with any spell slots you have. The ability this feat increased is your spellcasting ability for them.", {
    picks: { spells: { count: 1, level: 1, schools: ["Divination", "Enchantment"] } },
  }),
  general("grappler", "Grappler", PHYSICAL, "+1 Strength or Dexterity. Punch and Grab: when you hit with an Unarmed Strike as part of the Attack action, you can use both the Damage and the Grapple option, once per turn. Advantage on attack rolls against a creature you're grappling. Moving a creature you grapple that's your size or smaller costs no extra movement.", needs({ anyScore13: PHYSICAL })),
  general("great-weapon-master", "Great Weapon Master", ["str"], "+1 Strength. When you hit with a Heavy weapon as part of the Attack action on your turn, add your Proficiency Bonus to the damage. Hew: right after you score a Critical Hit with a Melee weapon or drop a creature to 0 HP with one, you can make one attack with that weapon as a Bonus Action.", needs({ anyScore13: ["str"] })),
  general("heavily-armored", "Heavily Armored", ["con", "str"], "+1 Constitution or Strength. You gain training with Heavy armor.", needs({ armor: "Medium" })),
  general("heavy-armor-master", "Heavy Armor Master", ["con", "str"], "+1 Constitution or Strength. While you wear Heavy armor, Bludgeoning, Piercing and Slashing damage you take from an attack is reduced by your Proficiency Bonus.", needs({ armor: "Heavy" })),
  general("inspiring-leader", "Inspiring Leader", ["wis", "cha"], "+1 Wisdom or Charisma. When you finish a Short or Long Rest, up to six creatures you can see within 30 feet (you can be one of them) gain Temporary HP equal to your character level + the modifier of the score this feat increased.", needs({ anyScore13: ["wis", "cha"] })),
  general("keen-mind", "Keen Mind", ["int"], "+1 Intelligence. Choose Arcana, History, Investigation, Nature or Religion: you gain proficiency in it, or Expertise if you already have proficiency. You can take the Study action as a Bonus Action.", {
    ...needs({ anyScore13: ["int"] }),
    picks: { skillOrExpertise: ["arcana", "history", "investigation", "nature", "religion"] },
  }),
  general("lightly-armored", "Lightly Armored", PHYSICAL, "+1 Strength or Dexterity. You gain training with Light armor and Shields."),
  general("mage-slayer", "Mage Slayer", PHYSICAL, "+1 Strength or Dexterity. When you damage a creature that is concentrating, it has Disadvantage on the save to keep Concentration. Guarded Mind: when you fail an Intelligence, Wisdom or Charisma save, you can succeed instead, once per Short or Long Rest."),
  general("martial-weapon-training", "Martial Weapon Training", PHYSICAL, "+1 Strength or Dexterity. You gain proficiency with Martial weapons."),
  general("medium-armor-master", "Medium Armor Master", PHYSICAL, "+1 Strength or Dexterity. While you wear Medium armor, you can add up to 3 (instead of 2) to your AC from Dexterity if your Dexterity is 16 or higher.", needs({ armor: "Medium" })),
  general("moderately-armored", "Moderately Armored", PHYSICAL, "+1 Strength or Dexterity. You gain training with Medium armor.", needs({ armor: "Light" })),
  general("mounted-combatant", "Mounted Combatant", ["str", "dex", "wis"], "+1 Strength, Dexterity or Wisdom. While mounted, Advantage on attacks against an unmounted creature within 5 feet of your mount that is at least one size smaller than the mount. When your mount makes a Dexterity save for half damage, it takes none on a success and half on a failure. While mounted, you can make an attack that hits your mount hit you instead."),
  general("observant", "Observant", ["int", "wis"], "+1 Intelligence or Wisdom. Choose Insight, Investigation or Perception: you gain proficiency in it, or Expertise if you already have proficiency. You can take the Search action as a Bonus Action.", {
    ...needs({ anyScore13: ["int", "wis"] }),
    picks: { skillOrExpertise: ["insight", "investigation", "perception"] },
  }),
  general("piercer", "Piercer", PHYSICAL, "+1 Strength or Dexterity. Once per turn when you hit with Piercing damage, you can reroll one of the damage dice and use the new roll. When you score a Critical Hit with Piercing damage, roll one more damage die."),
  general("poisoner", "Poisoner", ["dex", "int"], "+1 Dexterity or Intelligence. Your Poison damage ignores Resistance. Proficiency with the Poisoner's Kit. With 1 hour of work and 50 GP of materials you make poison doses equal to your Proficiency Bonus. As a Bonus Action you coat a weapon or ammunition; it lasts 1 minute or until it hits. A creature hit makes a Constitution save (DC 8 + the modifier of the score this feat increased + Proficiency Bonus) or takes 2d8 Poison damage and is Poisoned until the end of your next turn."),
  general("polearm-master", "Polearm Master", ["dex", "str"], "+1 Dexterity or Strength. With a Quarterstaff, a Spear, or a weapon that is Heavy and has Reach: after you take the Attack action with it, a Bonus Action attack with the other end deals 1d4 Bludgeoning damage. When a creature enters your reach, you can take a Reaction to make one melee attack against it with that weapon.", needs({ anyScore13: ["str", "dex"] })),
  general("resilient", "Resilient", ANY, "+1 to an ability score in which you lack saving throw proficiency, and you gain proficiency in saving throws with it."),
  general("ritual-caster", "Ritual Caster", MENTAL, "+1 Intelligence, Wisdom or Charisma. You always have level 1 spells with the Ritual tag prepared, as many as your Proficiency Bonus, and you choose one more whenever your Proficiency Bonus rises. The ability this feat increased is your spellcasting ability for them. Quick Ritual: once per Long Rest, cast one of your prepared Ritual spells with its normal casting time without a spell slot.", {
    ...needs({ anyScore13: MENTAL }),
    picks: { spells: { count: "pb", level: 1, ritual: true } },
  }),
  general("sentinel", "Sentinel", PHYSICAL, "+1 Strength or Dexterity. You can make an Opportunity Attack when a creature within 5 feet takes the Disengage action, or hits a target other than you. When you hit with an Opportunity Attack, the creature's Speed becomes 0 for the rest of the turn.", needs({ anyScore13: PHYSICAL })),
  general("shadow-touched", "Shadow-Touched", MENTAL, "+1 Intelligence, Wisdom or Charisma. You always have Invisibility and one level 1 Illusion or Necromancy spell of your choice prepared. You can cast each once per Long Rest without a spell slot, and with any spell slots you have. The ability this feat increased is your spellcasting ability for them.", {
    picks: { spells: { count: 1, level: 1, schools: ["Illusion", "Necromancy"] } },
  }),
  general("sharpshooter", "Sharpshooter", ["dex"], "+1 Dexterity. Your Ranged weapon attacks ignore Half Cover and Three-Quarters Cover. Being within 5 feet of an enemy doesn't give you Disadvantage with Ranged weapons, and neither does attacking at long range.", needs({ anyScore13: ["dex"] })),
  general("shield-master", "Shield Master", ["str"], "+1 Strength. Shield Bash: when you hit a creature within 5 feet with a melee attack as part of the Attack action, you can strike with your Shield: it makes a Strength save (DC 8 + Strength modifier + Proficiency Bonus) or is pushed 5 feet or knocked Prone (your choice), once per turn. Interpose Shield: when an effect lets you make a Dexterity save for half damage, you can take a Reaction to take no damage on a success.", needs({ armor: "Shields" })),
  general("skill-expert", "Skill Expert", ANY, "+1 to any ability score. You gain proficiency in one skill, and Expertise in one skill you're proficient in.", { picks: { skillAndExpertise: true } }),
  general("skulker", "Skulker", ["dex"], "+1 Dexterity. Blindsight 10 feet. Advantage on Dexterity (Stealth) checks when you Hide during combat. Missing with an attack while hidden doesn't reveal you.", needs({ anyScore13: ["dex"] })),
  general("slasher", "Slasher", PHYSICAL, "+1 Strength or Dexterity. Once per turn when you hit with Slashing damage, the target's Speed drops by 10 feet until the start of your next turn. When you score a Critical Hit with Slashing damage, the target has Disadvantage on attack rolls until the start of your next turn."),
  general("speedy", "Speedy", ["dex", "con"], "+1 Dexterity or Constitution. Your Speed rises by 10 feet. When you Dash this turn, Difficult Terrain doesn't cost you extra movement. Opportunity Attacks against you have Disadvantage.", needs({ anyScore13: ["dex", "con"] })),
  general("spell-sniper", "Spell Sniper", MENTAL, "+1 Intelligence, Wisdom or Charisma. Your spell attacks ignore Half Cover and Three-Quarters Cover, and being within 5 feet of an enemy doesn't give them Disadvantage. A spell with an attack roll and a range of at least 10 feet gets 60 feet more range.", needs({ spellcasting: true })),
  general("telekinetic", "Telekinetic", MENTAL, "+1 Intelligence, Wisdom or Charisma. You know Mage Hand; you can cast it without Verbal or Somatic components, make the hand Invisible, and its range is 30 feet longer. As a Bonus Action you can shove a creature you can see within 30 feet: it makes a Strength save (DC 8 + the modifier of the score this feat increased + Proficiency Bonus) or is moved 5 feet toward or away from you."),
  general("telepathic", "Telepathic", MENTAL, "+1 Intelligence, Wisdom or Charisma. You can speak telepathically to a creature you can see within 60 feet, in a language you know. You always have Detect Thoughts prepared and can cast it once per Long Rest without a spell slot or components, and with any spell slots you have. The ability this feat increased is your spellcasting ability for it."),
  general("war-caster", "War Caster", MENTAL, "+1 Intelligence, Wisdom or Charisma. Advantage on Constitution saves to maintain Concentration. Reactive Spell: when a creature provokes an Opportunity Attack from you, you can cast a spell with a casting time of an action at it instead (the spell targets only that creature). You can perform Somatic components with weapons or a Shield in your hands.", needs({ spellcasting: true })),
  general("weapon-master", "Weapon Master", PHYSICAL, "+1 Strength or Dexterity. You can use the mastery property of one kind of Simple or Martial weapon you're proficient with. You can change the kind of weapon when you finish a Long Rest.", { picks: { weaponMastery: true } }),
];

/** Every Fighting Style is also a feat (category "fightingStyle"), for characters with the Fighting Style feature. */
export const FIGHTING_STYLE_FEATS: LevelFeat[] = FIGHTING_STYLES.map((f) => ({
  id: f.id,
  name: f.name,
  category: "fightingStyle",
  prerequisite: { level: 1, fightingStyle: true },
  description: f.description,
}));

const boon = (id: string, name: string, description: string, extra: Partial<LevelFeat> = {}): LevelFeat => ({
  id,
  name,
  category: "epicBoon",
  prerequisite: { level: 19 },
  asi: { abilities: ANY, points: 1, max: 30 },
  description,
  ...extra,
});

export const EPIC_BOONS: LevelFeat[] = [
  boon("boon-of-combat-prowess", "Boon of Combat Prowess", "+1 to one score (max 30). Peerless Aim: when you miss with an attack roll, you can hit instead; once per turn (until the start of your next turn)."),
  boon("boon-of-dimensional-travel", "Boon of Dimensional Travel", "+1 to one score (max 30). Blink Steps: right after you take the Attack or Magic action, you can teleport up to 30 ft to an unoccupied space you can see."),
  boon(
    "boon-of-energy-resistance",
    "Boon of Energy Resistance",
    "+1 to one score (max 30). Resistance to two of Acid, Cold, Fire, Lightning, Necrotic, Poison, Psychic, Radiant and Thunder; you can change them when you finish a Long Rest. Energy Redirection: when you take damage of one of those types, you can take a Reaction to make a creature you can see within 60 feet make a Dexterity save (DC 8 + Constitution modifier + Proficiency Bonus) or take 2d12 + your Constitution modifier damage of that type.",
    { picks: { damageTypes: { count: 2, from: ENERGY_TYPES } } },
  ),
  boon("boon-of-fate", "Boon of Fate", "+1 to one score (max 30). Improve Fate: when you or a creature within 60 ft succeeds on or fails a D20 Test, roll 2d4 and apply it as a bonus or penalty. Once until you roll Initiative or finish a Short or Long Rest."),
  boon("boon-of-fortitude", "Boon of Fortitude", "+1 to one score (max 30). Your Hit Point maximum rises by 40. Whenever you regain Hit Points, you can regain extra equal to your Constitution modifier, once per turn."),
  boon(
    "boon-of-irresistible-offense",
    "Boon of Irresistible Offense",
    "+1 Strength or Dexterity (max 30). Your Bludgeoning, Piercing and Slashing damage ignores Resistance. On a 20 on an attack roll, deal extra damage equal to the score this feat increased.",
    { asi: { abilities: ["str", "dex"], points: 1, max: 30 } },
  ),
  boon("boon-of-recovery", "Boon of Recovery", "+1 to one score (max 30). Last Stand: when you would drop to 0 Hit Points, you can drop to 1 instead and regain HP equal to half your Hit Point maximum, once per Long Rest. Recover Vitality: you have ten d10s; as a Bonus Action, spend any number of them, roll them and regain that many Hit Points. You regain all the dice after a Long Rest."),
  boon("boon-of-skill", "Boon of Skill", "+1 to one score (max 30). You gain proficiency in every skill, and Expertise in one skill of your choice.", { picks: { expertise: true } }),
  boon("boon-of-speed", "Boon of Speed", "+1 to one score (max 30). Your Speed rises by 30 feet. Escape Artist: as a Bonus Action you can take the Disengage action, which also ends the Grappled condition on you."),
  boon(
    "boon-of-spell-recall",
    "Boon of Spell Recall",
    "+1 Intelligence, Wisdom or Charisma (max 30). Free Casting: when you cast a spell with a level 1–4 slot, roll 1d4; if it equals the slot's level, the slot isn't expended.",
    { asi: { abilities: MENTAL, points: 1, max: 30 }, prerequisite: { level: 19, spellcasting: true } },
  ),
  boon("boon-of-the-night-spirit", "Boon of the Night Spirit", "+1 to one score (max 30). In Dim Light or Darkness: become Invisible as a Bonus Action (ends after you take an action, Bonus Action or Reaction), and have Resistance to all damage except Psychic and Radiant."),
  boon("boon-of-truesight", "Boon of Truesight", "+1 to one score (max 30). You have Truesight with a range of 60 ft."),
];

export const LEVEL_FEATS: LevelFeat[] = [...GENERAL_FEATS, ...FIGHTING_STYLE_FEATS, ...EPIC_BOONS];
