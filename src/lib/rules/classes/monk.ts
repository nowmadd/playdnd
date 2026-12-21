// Monk levels 2–20 and subclasses, from the 2024 Player's Handbook (the user's copy), in our own words.
// Numbers per level (Martial Arts die, Focus Points, Unarmored Movement) live in progression.ts.

import type { LevelFeature, Subclass } from "../classFeatures";

export const MONK_FEATURES: LevelFeature[] = [
  {
    level: 2,
    name: "Monk's Focus",
    description:
      "Focus Points equal to your Monk level (from 2), regained on a Short or Long Rest; save DC 8 + Wis + Proficiency Bonus. Flurry of Blows: 1 point, two Unarmed Strikes as a Bonus Action. Patient Defense: Disengage as a Bonus Action, or 1 point for Disengage and Dodge. Step of the Wind: Dash as a Bonus Action, or 1 point for Disengage and Dash with double jump distance.",
  },
  { level: 2, name: "Unarmored Movement", description: "+10 ft Speed without armor or a Shield; +15 ft at level 6, +20 at 10, +25 at 14, +30 at 18." },
  { level: 2, name: "Uncanny Metabolism", description: "When you roll Initiative, regain all Focus Points and heal your Martial Arts die + Monk level HP. Once per Long Rest." },
  {
    level: 3,
    name: "Deflect Attacks",
    description:
      "Reaction when an attack hits you with Bludgeoning, Piercing or Slashing damage: reduce it by 1d10 + Dex + Monk level. If it drops to 0, spend 1 Focus Point to redirect: a creature within 5 ft (melee) or 60 ft (ranged) makes a Dex save or takes two Martial Arts dice + Dex of that type.",
  },
  { level: 3, name: "Monk Subclass", description: "You choose a tradition: Warrior of Mercy, Shadow, the Elements or the Open Hand, and gain each of its features at your Monk level or lower." },
  { level: 4, name: "Ability Score Improvement", description: "You gain the Ability Score Improvement feat or another feat you qualify for. Again at levels 8, 12 and 16." },
  { level: 4, name: "Slow Fall", description: "Reaction when you fall: reduce the falling damage by five times your Monk level." },
  { level: 5, name: "Extra Attack", description: "You attack twice, instead of once, whenever you take the Attack action on your turn." },
  {
    level: 5,
    name: "Stunning Strike",
    description: "Once per turn, after hitting with a Monk weapon or Unarmed Strike, spend 1 Focus Point: the target makes a Con save or is Stunned until the start of your next turn. On a success its Speed is halved and the next attack against it has Advantage.",
  },
  { level: 6, name: "Empowered Strikes", description: "Your Unarmed Strikes can deal Force damage instead of their normal type." },
  { level: 7, name: "Evasion", description: "When a Dexterity save would halve damage, you take none on a success and half on a failure (not while Incapacitated)." },
  { level: 9, name: "Acrobatic Movement", description: "Without armor or a Shield, you can move along vertical surfaces and across liquids on your turn without falling." },
  {
    level: 10,
    name: "Heightened Focus",
    description: "Flurry of Blows makes three Unarmed Strikes. Patient Defense with a Focus Point also gives two Martial Arts dice of Temporary HP. Step of the Wind with a Focus Point can carry a willing Large-or-smaller creature within 5 ft along.",
  },
  { level: 10, name: "Self-Restoration", description: "At the end of each turn, end Charmed, Frightened or Poisoned on yourself. Going without food and drink doesn't give you Exhaustion." },
  { level: 13, name: "Deflect Energy", description: "Deflect Attacks works against attacks of any damage type." },
  { level: 14, name: "Disciplined Survivor", description: "Proficiency in all saving throws. When you fail a save, spend 1 Focus Point to reroll it (you must use the new roll)." },
  { level: 15, name: "Perfect Focus", description: "When you roll Initiative and don't use Uncanny Metabolism, regain Focus Points until you have 4 if you have 3 or fewer." },
  { level: 18, name: "Superior Defense", description: "At the start of your turn, spend 3 Focus Points: Resistance to all damage except Force for 1 minute (until Incapacitated)." },
  { level: 19, name: "Epic Boon", description: "You gain an Epic Boon feat or another feat you qualify for. Boon of Irresistible Offense is recommended." },
  { level: 20, name: "Body and Mind", description: "Your Dexterity and Wisdom scores increase by 4, to a maximum of 25." },
];

export const MONK_SUBCLASSES: Subclass[] = [
  {
    id: "mercy",
    classId: "monk",
    name: "Warrior of Mercy",
    description: "Manipulate forces of life and death: wandering physicians and swift ends for enemies.",
    grants: [{ level: 3, skills: ["insight", "medicine"], tools: ["Herbalism Kit"] }],
    features: [
      { level: 3, name: "Hand of Harm", description: "Once per turn, when an Unarmed Strike deals damage, spend 1 Focus Point for an extra Martial Arts die + Wis Necrotic damage." },
      { level: 3, name: "Hand of Healing", description: "Magic action, 1 Focus Point: touch a creature to restore a Martial Arts die + Wis HP. You can replace one Flurry of Blows strike with it, free." },
      { level: 3, name: "Implements of Mercy", description: "Proficiency in Insight and Medicine and with the Herbalism Kit." },
      { level: 6, name: "Physician's Touch", description: "Hand of Harm can also Poison the target until the end of your next turn. Hand of Healing can also end Blinded, Deafened, Paralyzed, Poisoned or Stunned." },
      {
        level: 11,
        name: "Flurry of Healing and Harm",
        description: "With Flurry of Blows, replace each strike with a free Hand of Healing, or use Hand of Harm on a strike without spending a Focus Point (still once per turn). Uses equal to your Wis modifier (min 1) per Long Rest.",
      },
      {
        level: 17,
        name: "Hand of Ultimate Mercy",
        description: "Magic action, 5 Focus Points: touch a creature that died in the last 24 hours; it returns to life with 4d10 + Wis HP, free of Blinded, Deafened, Paralyzed, Poisoned and Stunned. Once per Long Rest.",
      },
    ],
  },
  {
    id: "shadow",
    classId: "monk",
    name: "Warrior of Shadow",
    description: "Harness the Shadowfell for stealth and subterfuge.",
    features: [
      {
        level: 3,
        name: "Shadow Arts",
        description: "Spend 1 Focus Point to cast Darkness without components; you see through it and can move it 60 ft at the start of each turn. Darkvision 60 ft (or +60 ft). You know Minor Illusion (Wisdom).",
      },
      { level: 6, name: "Shadow Step", description: "Within Dim Light or Darkness, Bonus Action: teleport up to 60 ft to another such space, with Advantage on your next melee attack this turn." },
      { level: 11, name: "Improved Shadow Step", description: "Spend 1 Focus Point to Shadow Step without the light limits, and make an Unarmed Strike right after teleporting." },
      {
        level: 17,
        name: "Cloak of Shadows",
        description: "Magic action in Dim Light or Darkness, 3 Focus Points: for 1 minute you're Invisible, can move through creatures as Difficult Terrain, and use Flurry of Blows for free. Ends if you end your turn in Bright Light.",
      },
    ],
  },
  {
    id: "elements",
    classId: "monk",
    name: "Warrior of the Elements",
    description: "Wield strikes and bursts of elemental power.",
    features: [
      {
        level: 3,
        name: "Elemental Attunement",
        description: "At the start of your turn, spend 1 Focus Point for 10 minutes of elemental energy: +10 ft reach on Unarmed Strikes, which can deal Acid, Cold, Fire, Lightning or Thunder and push or pull the target 10 ft (Strength save).",
      },
      { level: 3, name: "Manipulate Elements", description: "You know Elementalism (Wisdom)." },
      { level: 6, name: "Elemental Burst", description: "Magic action, 2 Focus Points: a 20-ft-radius Sphere within 120 ft; Dex save or three Martial Arts dice of Acid, Cold, Fire, Lightning or Thunder (half on a success)." },
      { level: 11, name: "Stride of the Elements", description: "While attuned, you have a Fly Speed and a Swim Speed equal to your Speed." },
      {
        level: 17,
        name: "Elemental Epitome",
        description: "While attuned: Resistance to Acid, Cold, Fire, Lightning or Thunder (change each turn); Step of the Wind adds 20 ft Speed and deals a Martial Arts die to creatures you pass within 5 ft (once per turn each); once per turn, an Unarmed Strike deals an extra Martial Arts die.",
      },
    ],
  },
  {
    id: "open-hand",
    classId: "monk",
    name: "Warrior of the Open Hand",
    description: "Master unarmed combat: push, trip and heal through your own energy.",
    features: [
      { level: 3, name: "Open Hand Technique", description: "When a Flurry of Blows attack hits: Addle (no Opportunity Attacks until its next turn), Push (Strength save or 15 ft away) or Topple (Dex save or Prone)." },
      { level: 6, name: "Wholeness of Body", description: "Bonus Action: regain a Martial Arts die + Wis HP (min 1). Uses equal to your Wis modifier (min 1) per Long Rest." },
      { level: 11, name: "Fleet Step", description: "When you take a Bonus Action other than Step of the Wind, you can use Step of the Wind right after it." },
      {
        level: 17,
        name: "Quivering Palm",
        description: "On an Unarmed Strike hit, spend 4 Focus Points to start vibrations lasting days equal to your Monk level. End them with an action (or by giving up an attack): Con save, 10d12 Force (half on a success). One creature at a time.",
      },
    ],
  },
];
