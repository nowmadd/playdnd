// Fighter levels 2–20 and subclasses, from the 2024 Player's Handbook (the user's copy), in our own words.
// Numbers per level (Second Wind, Weapon Mastery) live in progression.ts; Eldritch Knight casting in
// progression.ts (SUBCLASS_CASTING).

import type { ClassChoice, LevelFeature, Subclass } from "../classFeatures";
import { ARTISAN_TOOLS } from "../abilities";
import { FIGHTING_STYLES } from "../classOptions";

export const FIGHTER_FEATURES: LevelFeature[] = [
  { level: 2, name: "Action Surge", description: "On your turn, take one extra action (not the Magic action). Once per Short or Long Rest; twice per rest from level 17, but only once on a turn." },
  { level: 2, name: "Tactical Mind", description: "When you fail an ability check, spend a Second Wind use to roll 1d10 and add it. If the check still fails, the use isn't spent." },
  { level: 3, name: "Fighter Subclass", description: "You choose an archetype: Battle Master, Champion, Eldritch Knight or Psi Warrior, and gain each of its features at your Fighter level or lower." },
  { level: 4, name: "Ability Score Improvement", description: "You gain the Ability Score Improvement feat or another feat you qualify for. Again at levels 6, 8, 12, 14 and 16." },
  { level: 5, name: "Extra Attack", description: "You attack twice, instead of once, whenever you take the Attack action on your turn." },
  { level: 5, name: "Tactical Shift", description: "When you use Second Wind as a Bonus Action, you can move up to half your Speed without provoking Opportunity Attacks." },
  { level: 9, name: "Indomitable", description: "When you fail a saving throw, reroll it with a bonus equal to your Fighter level and use the new roll. Once per Long Rest; twice from level 13, three times from level 17." },
  { level: 9, name: "Tactical Master", description: "When you attack with a weapon whose mastery property you can use, you can swap that property for Push, Sap or Slow for that attack." },
  { level: 11, name: "Two Extra Attacks", description: "You attack three times whenever you take the Attack action on your turn." },
  { level: 13, name: "Studied Attacks", description: "When you miss a creature with an attack roll, you have Advantage on your next attack roll against it before the end of your next turn." },
  { level: 19, name: "Epic Boon", description: "You gain an Epic Boon feat or another feat you qualify for. Boon of Combat Prowess is recommended." },
  { level: 20, name: "Three Extra Attacks", description: "You attack four times whenever you take the Attack action on your turn." },
];

export const MANEUVERS = [
  { id: "ambush", name: "Ambush", description: "Add a Superiority Die to a Stealth check or Initiative roll (not while Incapacitated)." },
  { id: "bait-and-switch", name: "Bait and Switch", description: "Swap places with a willing creature within 5 ft (5 ft of movement, no Opportunity Attacks); you or it adds the die to AC until your next turn." },
  { id: "commanders-strike", name: "Commander's Strike", description: "Replace one of your attacks: a willing ally uses its Reaction to attack, adding the die to the damage." },
  { id: "commanding-presence", name: "Commanding Presence", description: "Add the die to a Charisma (Intimidation, Performance or Persuasion) check." },
  { id: "disarming-attack", name: "Disarming Attack", description: "On a hit, add the die to damage; the target makes a Strength save or drops an object you choose." },
  { id: "distracting-strike", name: "Distracting Strike", description: "On a hit, add the die to damage; the next attack against the target by someone else has Advantage." },
  { id: "evasive-footwork", name: "Evasive Footwork", description: "Bonus Action: Disengage and add the die to your AC until your next turn." },
  { id: "feinting-attack", name: "Feinting Attack", description: "Bonus Action: Advantage on your next attack this turn against a creature within 5 ft; add the die to its damage on a hit." },
  { id: "goading-attack", name: "Goading Attack", description: "On a hit, add the die to damage; the target makes a Wisdom save or has Disadvantage attacking anyone but you." },
  { id: "lunging-attack", name: "Lunging Attack", description: "Bonus Action: Dash; after moving 5+ ft straight at a target, add the die to a melee hit's damage." },
  { id: "maneuvering-attack", name: "Maneuvering Attack", description: "On a hit, add the die to damage; an ally can use its Reaction to move half its Speed without provoking from the target." },
  { id: "menacing-attack", name: "Menacing Attack", description: "On a hit, add the die to damage; the target makes a Wisdom save or is Frightened until the end of your next turn." },
  { id: "parry", name: "Parry", description: "Reaction when a melee attack damages you: reduce the damage by the die + your Str or Dex modifier." },
  { id: "precision-attack", name: "Precision Attack", description: "When you miss with an attack roll, add the die to it." },
  { id: "pushing-attack", name: "Pushing Attack", description: "On a weapon or Unarmed hit, add the die to damage; a Large or smaller target makes a Strength save or is pushed 15 ft." },
  { id: "rally", name: "Rally", description: "Bonus Action: an ally within 30 ft gains Temporary HP equal to the die + half your Fighter level." },
  { id: "riposte", name: "Riposte", description: "Reaction when a creature misses you with a melee attack: make a melee attack against it, adding the die to damage." },
  { id: "sweeping-attack", name: "Sweeping Attack", description: "On a melee hit, another creature within 5 ft of the target and your reach takes the die in damage if your roll would hit it." },
  { id: "tactical-assessment", name: "Tactical Assessment", description: "Add the die to a History, Investigation or Insight check." },
  { id: "trip-attack", name: "Trip Attack", description: "On a weapon or Unarmed hit, add the die to damage; a Large or smaller target makes a Strength save or falls Prone." },
];

const FIGHTER_SKILLS = ["acrobatics", "animalHandling", "athletics", "history", "insight", "intimidation", "persuasion", "perception", "survival"] as const;

export const FIGHTER_CHOICES: ClassChoice[] = [
  {
    id: "fighting-style",
    label: "Fighting Style",
    kind: "option",
    fightingStyle: true,
    start: "fightingStyle",
    gains: {},
    gainsBySubclass: { champion: { 7: 1 } },
    replaceOnLevelUp: true,
    options: FIGHTING_STYLES,
    note: "A Fighting Style feat. Whenever you gain a Fighter level, you can replace one with another.",
  },
  { id: "fighter-mastery", label: "Weapon Mastery", kind: "weaponMastery", gains: { 4: 1, 10: 1, 16: 1 }, note: "One more weapon kind whose mastery property you can use." },
  {
    id: "maneuvers",
    label: "Maneuvers",
    kind: "option",
    subclass: "battle-master",
    gains: { 3: 3, 7: 2, 10: 2, 15: 2 },
    replaceOnLevelUp: true,
    replaceWhenGaining: true,
    options: MANEUVERS,
    note: "Each time you learn maneuvers, you can also replace one you know.",
  },
  { id: "student-of-war-skill", label: "Student of War: skill", kind: "skill", subclass: "battle-master", gains: { 3: 1 }, skills: [...FIGHTER_SKILLS] },
  { id: "student-of-war-tool", label: "Student of War: Artisan's Tools", kind: "tool", subclass: "battle-master", gains: { 3: 1 }, tools: ARTISAN_TOOLS },
];

/** Psi Warrior Energy Dice: count and size by Fighter level. */
export function psiDice(level: number): { count: number; die: string } {
  if (level >= 17) return { count: 12, die: "d12" };
  if (level >= 13) return { count: 10, die: "d10" };
  if (level >= 11) return { count: 8, die: "d10" };
  if (level >= 9) return { count: 8, die: "d8" };
  if (level >= 5) return { count: 6, die: "d8" };
  return { count: 4, die: "d6" };
}

export const FIGHTER_SUBCLASSES: Subclass[] = [
  {
    id: "battle-master",
    classId: "fighter",
    name: "Battle Master",
    description: "Master sophisticated battle maneuvers handed down through generations.",
    features: [
      {
        level: 3,
        name: "Combat Superiority",
        description:
          "Learn three maneuvers (two more at levels 7, 10 and 15; each time you can also replace one). You have four Superiority Dice (d8s; five at level 7, six at 15), regained on a Short or Long Rest. One maneuver per attack. Save DC: 8 + your Str or Dex modifier + Proficiency Bonus.",
      },
      { level: 3, name: "Student of War", description: "Proficiency with one Artisan's Tools and one skill from the Fighter list." },
      { level: 7, name: "Know Your Enemy", description: "Bonus Action: learn a creature's Immunities, Resistances and Vulnerabilities within 30 ft. Once per Long Rest, or restore it with a Superiority Die." },
      { level: 10, name: "Improved Combat Superiority", description: "Your Superiority Dice become d10s." },
      { level: 15, name: "Relentless", description: "Once per turn, when you use a maneuver, you can roll 1d8 instead of spending a Superiority Die." },
      { level: 18, name: "Ultimate Combat Superiority", description: "Your Superiority Dice become d12s." },
    ],
  },
  {
    id: "champion",
    classId: "fighter",
    name: "Champion",
    description: "Pursue physical excellence in combat, relentless in the pursuit of victory.",
    features: [
      { level: 3, name: "Improved Critical", description: "Your weapon attacks and Unarmed Strikes score a Critical Hit on a 19 or 20." },
      { level: 3, name: "Remarkable Athlete", description: "Advantage on Initiative rolls and Strength (Athletics) checks. Right after you score a Critical Hit, you can move half your Speed without provoking Opportunity Attacks." },
      { level: 7, name: "Additional Fighting Style", description: "You gain another Fighting Style feat." },
      { level: 10, name: "Heroic Warrior", description: "In combat, you can give yourself Heroic Inspiration whenever you start your turn without it." },
      { level: 15, name: "Superior Critical", description: "Your weapon attacks and Unarmed Strikes score a Critical Hit on an 18–20." },
      {
        level: 18,
        name: "Survivor",
        description: "Defy Death: Advantage on Death Saving Throws, and an 18–20 counts as a 20. Heroic Rally: at the start of your turn, if you're Bloodied with at least 1 HP, regain 5 + your Con modifier HP.",
      },
    ],
  },
  {
    id: "eldritch-knight",
    classId: "fighter",
    name: "Eldritch Knight",
    description: "Support your combat skills with arcane magic: protective spells and explosive power.",
    features: [
      {
        level: 3,
        name: "Spellcasting",
        description:
          "You cast Wizard spells with Intelligence. Two cantrips (three at level 10); swap one when you gain a Fighter level. Prepared spells and slots follow the Eldritch Knight table (3 spells at level 3, up to level 4 spells at 19). When you gain a Fighter level, you can replace one prepared spell.",
      },
      {
        level: 3,
        name: "War Bond",
        description: "A 1-hour ritual (can be during a Short Rest) bonds you to a weapon: you can't be disarmed of it unless Incapacitated, and you can summon it to your hand as a Bonus Action. Up to two bonded weapons.",
      },
      { level: 7, name: "War Magic", description: "When you take the Attack action, you can replace one attack with casting a Wizard cantrip that takes an action." },
      { level: 10, name: "Eldritch Strike", description: "A creature you hit with a weapon has Disadvantage on its next save against your spell before the end of your next turn." },
      { level: 15, name: "Arcane Charge", description: "When you use Action Surge, you can teleport up to 30 ft, before or after the extra action." },
      { level: 18, name: "Improved War Magic", description: "When you take the Attack action, you can replace two attacks with casting a level 1 or 2 Wizard spell that takes an action." },
    ],
  },
  {
    id: "psi-warrior",
    classId: "fighter",
    name: "Psi Warrior",
    description: "Augment physical might with psionic power: force-infused strikes, telekinesis and barriers.",
    features: [
      {
        level: 3,
        name: "Psionic Power",
        description:
          "Psionic Energy Dice: 4d6 at level 3, 6d8 at 5, 8d8 at 9, 8d10 at 11, 10d10 at 13, 12d12 at 17; regain one on a Short Rest, all on a Long Rest. Protective Field: Reaction, reduce damage to you or a creature within 30 ft by a die + Int (min 1). Psionic Strike: once per turn after a weapon hit within 30 ft, spend a die for die + Int Force damage. Telekinetic Movement: Magic action, move a loose Large-or-smaller object or willing creature 30 ft; once per Short or Long Rest, or spend a die.",
      },
      {
        level: 7,
        name: "Telekinetic Adept",
        description: "Psi-Powered Leap: Bonus Action, Fly Speed equal to twice your Speed this turn; once per Short or Long Rest, or spend a die. Telekinetic Thrust: a Psionic Strike target makes a Strength save or falls Prone or is moved 10 ft.",
      },
      { level: 10, name: "Guarded Mind", description: "Resistance to Psychic damage. Starting your turn Charmed or Frightened, spend a die to end those effects on you." },
      { level: 15, name: "Bulwark of Force", description: "Bonus Action: up to your Int modifier (min 1) creatures within 30 ft, you included, have Half Cover for 1 minute. Once per Long Rest, or spend a die." },
      {
        level: 18,
        name: "Telekinetic Master",
        description: "Telekinesis is always prepared; cast it without a slot or components using Intelligence, once per Long Rest (or spend a die). While you concentrate on it, make one weapon attack as a Bonus Action each turn.",
      },
    ],
  },
];
