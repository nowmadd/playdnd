// Rogue levels 2–20 and subclasses, from the 2024 Player's Handbook (the user's copy), in our own words.
// Numbers per level (Sneak Attack) live in progression.ts; Arcane Trickster casting in progression.ts
// (SUBCLASS_CASTING). Soulknife Energy Dice use the same table as the Psi Warrior's (psiDice).

import type { ClassChoice, LevelFeature, Subclass } from "../classFeatures";

export const ROGUE_FEATURES: LevelFeature[] = [
  { level: 2, name: "Cunning Action", description: "On your turn, take the Dash, Disengage or Hide action as a Bonus Action." },
  { level: 3, name: "Rogue Subclass", description: "You choose an archetype: Arcane Trickster, Assassin, Soulknife or Thief, and gain each of its features at your Rogue level or lower." },
  { level: 3, name: "Steady Aim", description: "Bonus Action, if you haven't moved this turn: Advantage on your next attack roll this turn, and your Speed is 0 until the end of the turn." },
  { level: 4, name: "Ability Score Improvement", description: "You gain the Ability Score Improvement feat or another feat you qualify for. Again at levels 8, 10, 12 and 16." },
  {
    level: 5,
    name: "Cunning Strike",
    description:
      "When you deal Sneak Attack damage, give up Sneak Attack dice for an effect (save DC 8 + Dex modifier + Proficiency Bonus). Poison (1d6, needs a Poisoner's Kit): Con save or Poisoned for 1 minute, repeating the save each turn. Trip (1d6): a Large or smaller target makes a Dex save or falls Prone. Withdraw (1d6): move half your Speed without provoking Opportunity Attacks.",
  },
  { level: 5, name: "Uncanny Dodge", description: "Reaction when an attacker you can see hits you: halve the attack's damage." },
  { level: 6, name: "Expertise", description: "Expertise in two more of your skill proficiencies." },
  { level: 7, name: "Evasion", description: "On a Dexterity save for half damage, take none on a success and half on a failure (not while Incapacitated)." },
  { level: 7, name: "Reliable Talent", description: "On an ability check using a skill or tool proficiency, treat a d20 roll of 9 or lower as a 10." },
  { level: 11, name: "Improved Cunning Strike", description: "You can use two Cunning Strike effects on one Sneak Attack, paying for each." },
  {
    level: 14,
    name: "Devious Strikes",
    description: "New Cunning Strike effects. Daze (2d6): Con save or the target can only move, act or take a Bonus Action on its next turn. Knock Out (6d6): Con save or Unconscious for 1 minute or until damaged, repeating the save each turn. Obscure (3d6): Dex save or Blinded until the end of its next turn.",
  },
  { level: 15, name: "Slippery Mind", description: "You gain proficiency in Wisdom and Charisma saving throws." },
  { level: 18, name: "Elusive", description: "No attack roll has Advantage against you unless you're Incapacitated." },
  { level: 19, name: "Epic Boon", description: "You gain an Epic Boon feat or another feat you qualify for. Boon of the Night Spirit is recommended." },
  { level: 20, name: "Stroke of Luck", description: "Turn a failed D20 Test into a 20, once per Short or Long Rest." },
];

export const ROGUE_CHOICES: ClassChoice[] = [{ id: "rogue-expertise", label: "Expertise", kind: "expertise", gains: { 6: 2 }, note: "Expertise in two skills you're proficient in." }];

export const ROGUE_SUBCLASSES: Subclass[] = [
  {
    id: "arcane-trickster",
    classId: "rogue",
    name: "Arcane Trickster",
    description: "Enhance stealth and agility with arcane spells: pickpockets, burglars and pranksters.",
    freeCantrip: { level: 3, spell: "mage-hand", list: "Wizard" },
    features: [
      {
        level: 3,
        name: "Spellcasting",
        description:
          "You cast Wizard spells with Intelligence. You know Mage Hand plus two Wizard cantrips (one more at level 10), and can swap one (not Mage Hand) when you gain a Rogue level. Prepared spells and slots follow the Arcane Trickster table (3 spells at level 3, up to level 4 spells at 19); replace one prepared spell when you gain a Rogue level.",
      },
      { level: 3, name: "Mage Hand Legerdemain", description: "Cast Mage Hand as a Bonus Action and make the hand Invisible; control it as a Bonus Action and make Sleight of Hand checks through it." },
      { level: 9, name: "Magical Ambush", description: "While you're Invisible, a creature has Disadvantage on saves against a spell you cast on it that turn." },
      { level: 13, name: "Versatile Trickster", description: "When you Trip a creature with Cunning Strike, you can also Trip another creature within 5 ft of your Mage Hand." },
      {
        level: 17,
        name: "Spell Thief",
        description: "Reaction right after a creature casts a spell on you: it makes an Intelligence save against your spell save DC. On a failure, the spell doesn't affect you and, if it's level 1+ and one you can cast, you have it prepared for 8 hours and the caster can't use it. Once per Long Rest.",
      },
    ],
  },
  {
    id: "assassin",
    classId: "rogue",
    name: "Assassin",
    description: "Practice the grim art of death with stealth, poison and disguise.",
    grants: [{ level: 3, tools: ["Disguise Kit", "Poisoner's Kit"] }],
    features: [
      { level: 3, name: "Assassinate", description: "Advantage on Initiative rolls. In the first round of combat, Advantage on attacks against creatures that haven't acted, and a Sneak Attack hit deals extra damage equal to your Rogue level." },
      { level: 3, name: "Assassin's Tools", description: "You gain a Disguise Kit and a Poisoner's Kit, and proficiency with them." },
      { level: 9, name: "Infiltration Expertise", description: "Mimic a person's speech or handwriting after an hour of study. Steady Aim no longer reduces your Speed to 0." },
      { level: 13, name: "Envenom Weapons", description: "Your Cunning Strike Poison also deals 2d6 Poison damage on a failed save, ignoring Resistance." },
      { level: 17, name: "Death Strike", description: "A Sneak Attack hit in the first round of combat: the target makes a Con save (DC 8 + Dex modifier + Proficiency Bonus) or takes double damage." },
    ],
  },
  {
    id: "soulknife",
    classId: "rogue",
    name: "Soulknife",
    description: "Strike with the mind, cutting through physical and psychic barriers with psionic blades.",
    features: [
      {
        level: 3,
        name: "Psionic Power",
        description:
          "Psionic Energy Dice: 4d6 at level 3, 6d8 at 5, 8d8 at 9, 8d10 at 11, 10d10 at 13, 12d12 at 17; regain one on a Short Rest, all on a Long Rest. Psi-Bolstered Knack: add a die to a failed proficient check (spent only if it then succeeds). Psychic Whispers: Magic action, telepathy with up to your Proficiency Bonus in creatures for a die's roll in hours; the first use after a Long Rest is free.",
      },
      {
        level: 3,
        name: "Psychic Blades",
        description: "When you attack, manifest a psychic blade: Simple Melee, 1d6 Psychic + the attack's ability modifier, Finesse, Thrown (60/120 ft), Vex mastery. After attacking with one, attack with a second as a Bonus Action (1d4).",
      },
      { level: 9, name: "Soul Blades", description: "Homing Strikes: add a die to a missed Psychic Blade attack (spent if it then hits). Psychic Teleportation: Bonus Action, spend a die and teleport 10 × its roll in feet." },
      { level: 13, name: "Psychic Veil", description: "Magic action: Invisible for 1 hour, ending when you deal damage or force a save. Once per Long Rest, or spend a die." },
      { level: 17, name: "Rend Mind", description: "When your Psychic Blades deal Sneak Attack damage, the target makes a Wisdom save (DC 8 + Dex modifier + Proficiency Bonus) or is Stunned for 1 minute, repeating the save each turn. Once per Long Rest, or spend three dice." },
    ],
  },
  {
    id: "thief",
    classId: "rogue",
    name: "Thief",
    description: "Burglar, treasure hunter and explorer: the classic adventurer.",
    features: [
      { level: 3, name: "Fast Hands", description: "As a Bonus Action: a Sleight of Hand check (pick a lock, disarm a trap or pick a pocket), the Utilize action, or the Magic action to use a magic item." },
      { level: 3, name: "Second-Story Work", description: "A Climb Speed equal to your Speed, and you can use Dexterity instead of Strength for jump distance." },
      { level: 9, name: "Supreme Sneak", description: "New Cunning Strike option, Stealth Attack (1d6): if you're Invisible from the Hide action, this attack doesn't end it if you finish the turn behind Three-Quarters or Total Cover." },
      { level: 13, name: "Use Magic Device", description: "Attune to up to four magic items. Using a charged property, on a d6 roll of 6 no charges are spent. Use any Spell Scroll with Intelligence; higher than level 1 needs an Arcana check (DC 10 + spell level)." },
      { level: 17, name: "Thief's Reflexes", description: "In the first round of combat, take two turns: one at your Initiative and one at your Initiative minus 10." },
    ],
  },
];
