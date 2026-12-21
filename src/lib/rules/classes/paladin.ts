// Paladin levels 2–20 and subclasses, from the 2024 Player's Handbook (the user's copy), in our own words.
// Numbers per level (Channel Divinity, Lay On Hands pool, prepared spells) live in progression.ts.

import type { AlwaysPreparedGroup, ClassChoice, LevelFeature, Subclass } from "../classFeatures";
import { FIGHTING_STYLES } from "../classOptions";

export const PALADIN_FEATURES: LevelFeature[] = [
  { level: 2, name: "Fighting Style", description: "You gain a Fighting Style feat, or instead choose Blessed Warrior: two Cleric cantrips that count as Paladin spells (Charisma). Whenever you gain a Paladin level, you can replace one of those cantrips with another Cleric cantrip." },
  { level: 2, name: "Paladin's Smite", description: "Divine Smite is always prepared, and you can cast it once without a spell slot per Long Rest." },
  { level: 3, name: "Channel Divinity", description: "Two uses (three from level 11); regain one on a Short Rest, all on a Long Rest. Divine Sense: Bonus Action, for 10 minutes you know where Celestials, Fiends and Undead within 60 ft are, and sense consecrated or desecrated places and objects. Saves use your spell save DC." },
  { level: 3, name: "Paladin Subclass", description: "You swear an oath: Devotion, Glory, the Ancients or Vengeance, and gain each of its features at your Paladin level or lower." },
  { level: 4, name: "Ability Score Improvement", description: "You gain the Ability Score Improvement feat or another feat you qualify for. Again at levels 8, 12 and 16." },
  { level: 5, name: "Extra Attack", description: "You attack twice, instead of once, whenever you take the Attack action on your turn." },
  { level: 5, name: "Faithful Steed", description: "Find Steed is always prepared, and you can cast it once without a spell slot per Long Rest." },
  { level: 6, name: "Aura of Protection", description: "A 10-ft Emanation (inactive while you're Incapacitated): you and allies in it add your Charisma modifier (minimum +1) to saving throws. A creature benefits from only one such aura at a time." },
  { level: 9, name: "Abjure Foes", description: "Magic action, one Channel Divinity use: up to your Charisma modifier (minimum one) creatures within 60 ft make a Wisdom save or are Frightened for 1 minute or until damaged; while Frightened they can only move, act or take a Bonus Action on a turn." },
  { level: 10, name: "Aura of Courage", description: "You and allies in your Aura of Protection have Immunity to the Frightened condition." },
  { level: 11, name: "Radiant Strikes", description: "When you hit with a Melee weapon or an Unarmed Strike, the target takes an extra 1d8 Radiant damage." },
  { level: 14, name: "Restoring Touch", description: "Lay On Hands can also remove Blinded, Charmed, Deafened, Frightened, Paralyzed or Stunned, for 5 points from the pool each (those points don't heal)." },
  { level: 18, name: "Aura Expansion", description: "Your Aura of Protection becomes a 30-ft Emanation." },
  { level: 19, name: "Epic Boon", description: "You gain an Epic Boon feat or another feat you qualify for. Boon of Truesight is recommended." },
];

export const PALADIN_CHOICES: ClassChoice[] = [
  {
    id: "paladin-fighting-style",
    label: "Fighting Style",
    kind: "option",
    fightingStyle: true,
    gains: { 2: 1 },
    options: [
      ...FIGHTING_STYLES,
      { id: "blessed-warrior", name: "Blessed Warrior", description: "Instead of a Fighting Style feat: learn two Cleric cantrips that count as Paladin spells for you (Charisma)." },
    ],
    note: "A Fighting Style feat, or Blessed Warrior.",
  },
  {
    id: "blessed-warrior",
    label: "Blessed Warrior cantrips",
    kind: "spell",
    requires: { choice: "paladin-fighting-style", option: "blessed-warrior" },
    gains: { 2: 2 },
    replaceOnLevelUp: true,
    spellPick: { lists: ["Cleric"], levels: [0] },
    note: "Two Cleric cantrips; Charisma is your spellcasting ability for them. Guidance and Sacred Flame are recommended.",
  },
];

/** Divine Smite from level 2 (Paladin's Smite), Find Steed from 5 (Faithful Steed). */
export const PALADIN_ALWAYS_PREPARED: AlwaysPreparedGroup[] = [
  { level: 2, spells: ["divine-smite"] },
  { level: 5, spells: ["find-steed"] },
];

/** Oath spells at Paladin levels 3, 5, 9, 13 and 17. */
const oath = (...tiers: string[][]): AlwaysPreparedGroup[] => [3, 5, 9, 13, 17].map((level, i) => ({ level, spells: tiers[i] }));

export const PALADIN_SUBCLASSES: Subclass[] = [
  {
    id: "devotion",
    classId: "paladin",
    name: "Oath of Devotion",
    description: "Uphold the ideals of justice and order: the knight in shining armor.",
    alwaysPrepared: oath(
      ["protection-from-evil-and-good", "shield-of-faith"],
      ["aid", "zone-of-truth"],
      ["beacon-of-hope", "dispel-magic"],
      ["freedom-of-movement", "guardian-of-faith"],
      ["commune", "flame-strike"],
    ),
    features: [
      { level: 3, name: "Oath of Devotion Spells", description: "Protection from Evil and Good and Shield of Faith at 3; Aid and Zone of Truth at 5; Beacon of Hope and Dispel Magic at 9; Freedom of Movement and Guardian of Faith at 13; Commune and Flame Strike at 17. Always prepared." },
      { level: 3, name: "Sacred Weapon", description: "When you take the Attack action, spend a Channel Divinity use: for 10 minutes a Melee weapon you hold adds your Charisma modifier (minimum +1) to attack rolls, can deal Radiant damage, and sheds Bright Light 20 ft." },
      { level: 7, name: "Aura of Devotion", description: "You and allies in your Aura of Protection have Immunity to the Charmed condition." },
      { level: 15, name: "Smite of Protection", description: "Whenever you cast Divine Smite, you and allies in your aura have Half Cover until the start of your next turn." },
      { level: 20, name: "Holy Nimbus", description: "Bonus Action, 10 minutes: Advantage on saves forced by Fiends or Undead; enemies starting their turn in your aura take Radiant damage equal to your Charisma modifier + Proficiency Bonus; the aura is sunlight. Once per Long Rest, or spend a level 5 slot." },
    ],
  },
  {
    id: "glory",
    classId: "paladin",
    name: "Oath of Glory",
    description: "Strive for the heights of heroism, and push your companions to be ready when destiny calls.",
    alwaysPrepared: oath(
      ["guiding-bolt", "heroism"],
      ["enhance-ability", "magic-weapon"],
      ["haste", "protection-from-energy"],
      ["compulsion", "freedom-of-movement"],
      ["legend-lore", "yolandes-regal-presence"],
    ),
    features: [
      { level: 3, name: "Inspiring Smite", description: "Right after you cast Divine Smite, spend a Channel Divinity use to share 2d8 + your Paladin level Temporary HP among creatures you choose within 30 ft (you included)." },
      { level: 3, name: "Oath of Glory Spells", description: "Guiding Bolt and Heroism at 3; Enhance Ability and Magic Weapon at 5; Haste and Protection from Energy at 9; Compulsion and Freedom of Movement at 13; Legend Lore and Yolande's Regal Presence at 17. Always prepared." },
      { level: 3, name: "Peerless Athlete", description: "Bonus Action, one Channel Divinity use: for 1 hour, Advantage on Strength (Athletics) and Dexterity (Acrobatics) checks, and your Long and High Jumps go 10 ft farther." },
      { level: 7, name: "Aura of Alacrity", description: "Your Speed increases by 10 ft. An ally who enters or starts its turn in your Aura of Protection gains 10 ft of Speed until the end of its next turn." },
      { level: 15, name: "Glorious Defense", description: "Reaction when you or a creature within 10 ft is hit: add your Charisma modifier (minimum +1) to its AC against that attack; if it then misses, make one weapon attack against the attacker. Uses equal to your Charisma modifier (minimum one) per Long Rest." },
      { level: 20, name: "Living Legend", description: "Bonus Action, 10 minutes: Advantage on Charisma checks, reroll a failed save as a Reaction, and once per turn turn a missed weapon attack into a hit. Once per Long Rest, or spend a level 5 slot." },
    ],
  },
  {
    id: "ancients",
    classId: "paladin",
    name: "Oath of the Ancients",
    description: "Preserve life and light in the world, cherishing what is beautiful and growing.",
    alwaysPrepared: oath(
      ["ensnaring-strike", "speak-with-animals"],
      ["misty-step", "moonbeam"],
      ["plant-growth", "protection-from-energy"],
      ["ice-storm", "stoneskin"],
      ["commune-with-nature", "tree-stride"],
    ),
    features: [
      { level: 3, name: "Nature's Wrath", description: "Magic action, one Channel Divinity use: creatures you choose within 15 ft make a Strength save or are Restrained for 1 minute (repeating the save each turn)." },
      { level: 3, name: "Oath of the Ancients Spells", description: "Ensnaring Strike and Speak with Animals at 3; Misty Step and Moonbeam at 5; Plant Growth and Protection from Energy at 9; Ice Storm and Stoneskin at 13; Commune with Nature and Tree Stride at 17. Always prepared." },
      { level: 7, name: "Aura of Warding", description: "You and allies in your Aura of Protection have Resistance to Necrotic, Psychic and Radiant damage." },
      { level: 15, name: "Undying Sentinel", description: "When reduced to 0 HP and not killed outright, drop to 1 HP and regain three times your Paladin level in HP, once per Long Rest. You also stop aging and can't be aged magically." },
      { level: 20, name: "Elder Champion", description: "Bonus Action, 1 minute: enemies in your aura have Disadvantage on saves against your spells and Channel Divinity; regain 10 HP at the start of each turn; cast action spells as a Bonus Action. Once per Long Rest, or spend a level 5 slot." },
    ],
  },
  {
    id: "vengeance",
    classId: "paladin",
    name: "Oath of Vengeance",
    description: "Punish those who commit grievous evil, at any cost.",
    alwaysPrepared: oath(
      ["bane", "hunters-mark"],
      ["hold-person", "misty-step"],
      ["haste", "protection-from-energy"],
      ["banishment", "dimension-door"],
      ["hold-monster", "scrying"],
    ),
    features: [
      { level: 3, name: "Oath of Vengeance Spells", description: "Bane and Hunter's Mark at 3; Hold Person and Misty Step at 5; Haste and Protection from Energy at 9; Banishment and Dimension Door at 13; Hold Monster and Scrying at 17. Always prepared." },
      { level: 3, name: "Vow of Enmity", description: "When you take the Attack action, spend a Channel Divinity use: Advantage on attack rolls against a creature within 30 ft for 1 minute. If it drops to 0 HP, move the vow to another creature within 30 ft." },
      { level: 7, name: "Relentless Avenger", description: "When you hit with an Opportunity Attack, reduce the target's Speed to 0 this turn and move half your Speed without provoking, as part of the same Reaction." },
      { level: 15, name: "Soul of Vengeance", description: "Right after the target of your Vow of Enmity makes an attack roll, use your Reaction to make a melee attack against it." },
      { level: 20, name: "Avenging Angel", description: "Bonus Action, 10 minutes: Fly Speed 60 ft (hover); enemies starting their turn in your aura make a Wisdom save or are Frightened for 1 minute, and attacks against them have Advantage. Once per Long Rest, or spend a level 5 slot." },
    ],
  },
];
