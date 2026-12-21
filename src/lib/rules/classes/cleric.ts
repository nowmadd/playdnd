// Cleric levels 2–20 and subclasses, from the 2024 Player's Handbook (the user's copy), in our own words.
// Numbers per level (Channel Divinity, cantrips, prepared spells) live in progression.ts.

import type { ClassChoice, LevelFeature, Subclass } from "../classFeatures";

export const CLERIC_FEATURES: LevelFeature[] = [
  {
    level: 2,
    name: "Channel Divinity",
    description:
      "Two uses (more at levels 6 and 18); regain one on a Short Rest and all on a Long Rest. Divine Spark: Magic action, a creature within 30 ft regains 1d8 + Wis HP, or makes a Con save against 1d8 + Wis Necrotic or Radiant (half on a success); more d8s at levels 7, 13 and 18. Turn Undead: Magic action, Undead of your choice within 30 ft make a Wis save or are Frightened and Incapacitated for 1 minute, fleeing you, until they take damage.",
  },
  { level: 3, name: "Cleric Subclass", description: "You choose a domain: Life, Light, Trickery or War, and gain each of its features at your Cleric level or lower." },
  { level: 4, name: "Ability Score Improvement", description: "You gain the Ability Score Improvement feat or another feat you qualify for. Again at levels 8, 12 and 16." },
  { level: 5, name: "Sear Undead", description: "When you use Turn Undead, roll a number of d8s equal to your Wis modifier (min 1). Each Undead that fails the save takes that much Radiant damage, without ending the turn effect." },
  {
    level: 7,
    name: "Blessed Strikes",
    description: "Choose Divine Strike (once per turn, a weapon hit deals an extra 1d8 Necrotic or Radiant) or Potent Spellcasting (add your Wis modifier to Cleric cantrip damage).",
  },
  {
    level: 10,
    name: "Divine Intervention",
    description: "Magic action: cast any Cleric spell of level 5 or lower that doesn't take a Reaction, without a slot or Material components. Once per Long Rest.",
  },
  {
    level: 14,
    name: "Improved Blessed Strikes",
    description: "Divine Strike deals 2d8. Potent Spellcasting: when your Cleric cantrip damages a creature, you or a creature within 60 ft gains Temporary HP equal to twice your Wis modifier.",
  },
  { level: 19, name: "Epic Boon", description: "You gain an Epic Boon feat or another feat you qualify for. Boon of Fate is recommended." },
  { level: 20, name: "Greater Divine Intervention", description: "Divine Intervention can cast Wish. If it does, you can't use Divine Intervention again until you finish 2d4 Long Rests." },
];

export const CLERIC_CHOICES: ClassChoice[] = [
  {
    id: "blessed-strikes",
    label: "Blessed Strikes",
    kind: "option",
    gains: { 7: 1 },
    options: [
      { id: "divine-strike", name: "Divine Strike", description: "Once on each of your turns, a weapon hit deals an extra 1d8 Necrotic or Radiant damage (2d8 from level 14)." },
      { id: "potent-spellcasting", name: "Potent Spellcasting", description: "Add your Wisdom modifier to the damage of your Cleric cantrips. From level 14, damaging a creature with one grants Temporary HP." },
    ],
  },
];

/** Domain spells: always prepared from Cleric levels 3, 5, 7 and 9. */
const domain = (l3: string[], l5: string[], l7: string[], l9: string[]) => [
  { level: 3, spells: l3 },
  { level: 5, spells: l5 },
  { level: 7, spells: l7 },
  { level: 9, spells: l9 },
];
const domainSpellsFeature = (name: string): LevelFeature => ({
  level: 3,
  name: `${name} Domain Spells`,
  description: `You always have your ${name} Domain spells prepared from the Cleric levels shown (3, 5, 7 and 9). They don't count against your prepared spells.`,
});

export const CLERIC_SUBCLASSES: Subclass[] = [
  {
    id: "life",
    classId: "cleric",
    name: "Life Domain",
    description: "Soothe the hurts of the world with the positive energy that sustains all life.",
    alwaysPrepared: domain(["aid", "bless", "cure-wounds", "lesser-restoration"], ["mass-healing-word", "revivify"], ["aura-of-life", "death-ward"], ["greater-restoration", "mass-cure-wounds"]),
    features: [
      { level: 3, name: "Disciple of Life", description: "When a spell you cast with a slot restores HP to a creature, it regains an extra 2 + the slot's level that turn." },
      domainSpellsFeature("Life"),
      {
        level: 3,
        name: "Preserve Life",
        description: "Magic action, one Channel Divinity use: restore HP equal to five times your Cleric level, divided among Bloodied creatures within 30 ft (you included), up to half each one's HP maximum.",
      },
      { level: 6, name: "Blessed Healer", description: "Right after you cast a spell with a slot that heals other creatures, you regain 2 + the slot's level HP." },
      { level: 17, name: "Supreme Healing", description: "When you'd roll dice to restore HP with a spell or Channel Divinity, use the highest number on each die instead." },
    ],
  },
  {
    id: "light",
    classId: "cleric",
    name: "Light Domain",
    description: "Bring light to banish darkness: blazing fire and revelation.",
    alwaysPrepared: domain(["burning-hands", "faerie-fire", "scorching-ray", "see-invisibility"], ["daylight", "fireball"], ["arcane-eye", "wall-of-fire"], ["flame-strike", "scrying"]),
    features: [
      domainSpellsFeature("Light"),
      {
        level: 3,
        name: "Radiance of the Dawn",
        description: "Magic action, one Channel Divinity use: dispel magical Darkness in a 30-ft Emanation; creatures of your choice there make a Con save, taking 2d10 + your Cleric level Radiant damage (half on a success).",
      },
      { level: 3, name: "Warding Flare", description: "Reaction: impose Disadvantage on an attack roll by a creature you can see within 30 ft. Uses equal to your Wis modifier (min 1) per Long Rest." },
      { level: 6, name: "Improved Warding Flare", description: "Warding Flare recharges on a Short or Long Rest, and the attack's target gains 2d6 + your Wis modifier Temporary HP." },
      {
        level: 17,
        name: "Corona of Light",
        description: "Magic action: shed sunlight (60 ft Bright, 30 ft more Dim) for 1 minute. Enemies in the Bright Light have Disadvantage on saves against Radiance of the Dawn and Fire or Radiant spells. Uses equal to your Wis modifier (min 1) per Long Rest.",
      },
    ],
  },
  {
    id: "trickery",
    classId: "cleric",
    name: "Trickery Domain",
    description: "Make mischief and challenge authority with deception, illusion and stealth.",
    alwaysPrepared: domain(["charm-person", "disguise-self", "invisibility", "pass-without-trace"], ["hypnotic-pattern", "nondetection"], ["confusion", "dimension-door"], ["dominate-person", "modify-memory"]),
    features: [
      { level: 3, name: "Blessing of the Trickster", description: "Magic action: you or a willing creature within 30 ft has Advantage on Dex (Stealth) checks until you finish a Long Rest or use this again." },
      {
        level: 3,
        name: "Invoke Duplicity",
        description:
          "Bonus Action, one Channel Divinity use: an intangible illusion of you appears within 30 ft for 1 minute. You can cast spells as if from its space, have Advantage on attacks against a creature within 5 ft of both of you, and move it 30 ft as a Bonus Action (within 120 ft).",
      },
      domainSpellsFeature("Trickery"),
      { level: 6, name: "Trickster's Transposition", description: "When you take the Bonus Action to create or move your illusion, you can teleport, swapping places with it." },
      {
        level: 17,
        name: "Improved Duplicity",
        description: "You and your allies have Advantage on attacks against creatures within 5 ft of the illusion. When the illusion ends, you or a creature within 5 ft of it regains HP equal to your Cleric level.",
      },
    ],
  },
  {
    id: "war",
    classId: "cleric",
    name: "War Domain",
    description: "Inspire valor and smite foes, excelling in battle.",
    alwaysPrepared: domain(["guiding-bolt", "magic-weapon", "shield-of-faith", "spiritual-weapon"], ["crusaders-mantle", "spirit-guardians"], ["fire-shield", "freedom-of-movement"], ["hold-monster", "steel-wind-strike"]),
    features: [
      { level: 3, name: "Guided Strike", description: "When you or a creature within 30 ft misses with an attack roll, spend a Channel Divinity use to give it +10 (a Reaction if it's someone else's roll)." },
      domainSpellsFeature("War"),
      { level: 3, name: "War Priest", description: "Bonus Action: one weapon attack or Unarmed Strike. Uses equal to your Wis modifier (min 1) per Short or Long Rest." },
      {
        level: 6,
        name: "War God's Blessing",
        description: "Spend a Channel Divinity use to cast Shield of Faith or Spiritual Weapon without a slot. It needs no Concentration and lasts 1 minute (ending early if you cast it again, are Incapacitated or die).",
      },
      { level: 17, name: "Avatar of Battle", description: "Resistance to Bludgeoning, Piercing and Slashing damage." },
    ],
  },
];
