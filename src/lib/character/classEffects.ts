// What a class's features (and its subclass's) do to the sheet at a given level: tracked uses,
// defenses, senses, speed, Initiative, attacks per Attack action and score increases.
// Feature text lives in src/lib/rules/classes/*; numbers per level in progression.ts.

import { PROGRESSION, getSpell, type Ability, type AbilityScores, type SpellSchool } from "../rules";
import { LAND_RESISTANCE, type Land } from "../rules/classes/druid";
import { MANEUVERS, psiDice } from "../rules/classes/fighter";
import { METAMAGIC } from "../rules/classes/sorcerer";
import { INVOCATION_SPELLS, WARLOCK_INVOCATIONS } from "../rules/classes/warlock";
import { picksOf, subclassOf, type EffectiveInput } from "./advancement";
import type { Attack, Resource } from "./rules";

export interface ClassEffects {
  resources: Resource[];
  /** Resistances, save Advantages and similar, as lines for the Defenses list. */
  defenses: string[];
  senses: string[];
  /** Other movement: Climb, Swim, Fly speeds. */
  movement: string[];
  /** Added to Speed, unless the condition fails: no Heavy armor (Fast Movement), or no armor or Shield (Unarmored Movement). */
  speedBonus: number;
  /** What the Speed tooltip calls the bonus (default: the class feature's name). */
  speedLabel?: string;
  speedCondition?: "noHeavyArmor" | "unarmored";
  /** Darkvision: 60 ft, or +60 ft if the character already has it (Owl). */
  darkvisionOrPlus: number;
  initiativeAdvantage: boolean;
  /** Added to Initiative rolls (Dread Ambusher). */
  initiativeBonus: number;
  /** Added to every check with an ability, and so to its skills (Otherworldly Glamour: Wisdom on Charisma checks). */
  checkBonus: { ability: Ability; value: number; label: string }[];
  /** Attacks per Attack action (Extra Attack). */
  attacksPerAction: number;
  /** Extra armor training and weapon proficiencies (College of Valor: Medium, Shields, Martial). */
  armorTraining: string[];
  weaponProficiencies: string[];
  /** Base AC without armor, when the class itself has no Unarmored Defense (College of Dance). */
  unarmoredDefense?: { abilities: Ability[]; noShield: boolean; source: string };
  /** Half Proficiency Bonus on skill checks without proficiency (Jack of All Trades). */
  halfProficiency: boolean;
  /** Extra saving throw proficiencies (Disciplined Survivor, Slippery Mind). */
  saveProficiencies: Ability[];
  /** Added to every saving throw (Aura of Protection). */
  saveBonus: number;
  /** Extra max HP per level (Draconic Resilience). */
  hpPerLevel: number;
  /** Unarmed Strike: a damage die and the ability it can use (Martial Arts, Dazzling Footwork). */
  unarmed?: { die: string; ability: Ability; note: string };
  /** A modifier added to the damage of this class's cantrips (Potent Spellcasting, Empowered Evocation). */
  /** `anySource`: also on cantrips from elsewhere (Elemental Affinity works on any spell you cast). */
  cantripBonus: { ability: Ability; label: string; school?: SpellSchool; damageType?: string; spell?: string; anySource?: boolean }[];
  /** Notes on this class's damaging cantrips (Potent Cantrip). */
  cantripNotes: string[];
  /** Notes on every damaging cantrip, wherever it comes from (Potent Cantrip). */
  anyCantripNotes: string[];
  /** Notes on one cantrip, by spell id (Eldritch Spear, Repelling Blast). */
  cantripNotesBySpell: Record<string, string[]>;
  /** Notes on every weapon attack (Divine Strike). */
  weaponNotes: string[];
  /**
   * Notes on some weapon attacks: only Melee (or only Ranged) weapons, only attacks using Strength, only
   * a damage type, a weapon property or some weapons; `unarmed`: Unarmed Strikes too; `unarmedOnly`: only them.
   */
  attackNotes: { text: string; melee?: boolean; ranged?: boolean; strength?: boolean; unarmed?: boolean; unarmedOnly?: boolean; damageType?: string; property?: string; weapons?: string[] }[];
  /** Pact of the Blade: Melee weapons count as the pact weapon (proficient, Charisma when it's better). */
  pactWeapon: boolean;
  /** What finishing a rest does: Exhaustion levels lost on a Short Rest (Tireless), Temporary HP after any rest (Celestial Resilience). */
  rest: { exhaustion: number; tempHp: number };
  /** Attacks a feature gives (Psychic Blades). */
  extraAttacks: Attack[];
  /** Spells a feature lets you cast outside class spellcasting (Animal Speaker rituals, Telekinetic Master). */
  spellGroups: { title: string; ability: Ability; spells: string[]; note: string }[];
}

export interface EffectContext {
  level: number;
  modifiers: AbilityScores;
  pb: number;
}

/** A class column value at a level (Rages, Martial Arts, Sorcery Points…). */
export function column<T = number | string>(classId: string, name: string, level: number): T | undefined {
  return PROGRESSION[classId]?.columns[name]?.[Math.min(20, Math.max(1, level)) - 1] as T | undefined;
}

const LONG = "Long Rest";
const SHORT = "Short or Long Rest";
const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

/** Score increases from class capstones (Barbarian Primal Champion, Monk Body and Mind). */
export function classScoreBonus(input: Pick<EffectiveInput, "classId">, level: number): { abilities: Ability[]; amount: number; max: number } | null {
  if (input.classId === "barbarian" && level >= 20) return { abilities: ["str", "con"], amount: 4, max: 25 };
  if (input.classId === "monk" && level >= 20) return { abilities: ["dex", "wis"], amount: 4, max: 25 };
  return null;
}

/** Effects that do nothing yet (each feature adds its own). */
export function emptyEffects(): ClassEffects {
  return {
    resources: [],
    defenses: [],
    senses: [],
    movement: [],
    speedBonus: 0,
    darkvisionOrPlus: 0,
    initiativeAdvantage: false,
    initiativeBonus: 0,
    checkBonus: [],
    attacksPerAction: 1,
    armorTraining: [],
    weaponProficiencies: [],
    halfProficiency: false,
    saveProficiencies: [],
    saveBonus: 0,
    hpPerLevel: 0,
    cantripBonus: [],
    cantripNotes: [],
    anyCantripNotes: [],
    cantripNotesBySpell: {},
    weaponNotes: [],
    attackNotes: [],
    pactWeapon: false,
    rest: { exhaustion: 0, tempHp: 0 },
    extraAttacks: [],
    spellGroups: [],
  };
}

export function classEffects(input: EffectiveInput, ctx: EffectContext): ClassEffects {
  const fx = emptyEffects();
  const { level, modifiers, pb } = ctx;
  const sub = subclassOf(input);
  const add = (source: string, name: string, value: string, recharge?: string, track?: Partial<Resource>) =>
    fx.resources.push({ name, value, source, recharge, ...track });

  switch (input.classId) {
    case "bard": {
      const die = column<string>("bard", "Bardic Die", level) ?? "d6";
      const uses = Math.max(1, modifiers.cha);
      add("Bard", "Bardic Inspiration", `${uses} uses, ${die}`, level >= 5 ? `${SHORT}; or spend a spell slot for one use` : LONG, { uses, reset: level >= 5 ? "short" : "long" });
      if (level >= 2) fx.halfProficiency = true;
      if (level >= 7) add("Bard", "Countercharm", "Reaction: reroll a failed save against Charmed or Frightened (you or within 30 ft), with Advantage");
      if (level >= 18) add("Bard", "Superior Inspiration", "when you roll Initiative, regain Bardic Inspiration up to 2 uses", undefined, { onInitiative: { target: "Bardic Inspiration", upTo: 2 } });
      if (level >= 20) add("Bard", "Words of Creation", "Power Word Heal and Power Word Kill can target a second creature within 10 ft of the first");
      const dc = 8 + pb + modifiers.cha;
      switch (level >= 3 ? sub : undefined) {
        case "dance":
          fx.unarmoredDefense = { abilities: ["dex", "cha"], noShield: true, source: "Dazzling Footwork" };
          fx.unarmed = { die: `1${die}`, ability: "dex", note: "Dazzling Footwork (no armor or Shield): Dexterity, Bardic Inspiration die damage (not spent); spending Bardic Inspiration as part of an action lets you make an Unarmed Strike with it." };
          if (level >= 6) {
            add("Dance", "Inspiring Movement", "Reaction + Bardic Inspiration: move half your Speed when an enemy ends its turn next to you; an ally can too");
            add("Dance", "Tandem Footwork", `on Initiative, spend Bardic Inspiration: you and allies within 30 ft add 1${die} to Initiative`);
          }
          if (level >= 14) fx.defenses.push("Leading Evasion: no damage on a successful Dex save for half, half on a failure; share with creatures within 5 ft");
          break;
        case "glamour":
          add("Glamour", "Beguiling Magic", `after an Enchantment or Illusion spell with a slot: Wisdom save DC ${dc} or Charmed/Frightened`, `${LONG}, or spend Bardic Inspiration`, { uses: 1, reset: "long" });
          add("Glamour", "Mantle of Inspiration", `Bonus Action + Bardic Inspiration: up to ${uses} creatures gain 2×${die} Temporary HP and can move`);
          if (level >= 6) add("Glamour", "Mantle of Majesty", "Command as a Bonus Action each turn for 1 minute, no slot", `${LONG}, or a level 3+ slot`, { uses: 1, reset: "long" });
          if (level >= 14) add("Glamour", "Unbreakable Majesty", `1 minute: the first hit on you each turn misses unless the attacker passes a Charisma save DC ${dc}`, SHORT, { uses: 1, reset: "short" });
          break;
        case "lore":
          add("Lore", "Cutting Words", `Reaction + Bardic Inspiration: subtract 1${die} from a damage roll, or a successful check or attack, within 60 ft`);
          if (level >= 14) add("Lore", "Peerless Skill", `add 1${die} to a failed check or attack; the use is kept if it still fails`);
          break;
        case "valor":
          fx.armorTraining.push("Medium", "Shields");
          fx.weaponProficiencies.push("Martial");
          add("Valor", "Combat Inspiration", `your Bardic Inspiration die can add ${die} to AC against one attack, or to a hit's damage`);
          if (level >= 6) {
            fx.attacksPerAction = 2;
            add("Valor", "Extra Attack", "one of the two attacks can be a cantrip with a casting time of an action");
          }
          if (level >= 14) add("Valor", "Battle Magic", "after casting an action spell, one weapon attack as a Bonus Action");
          break;
      }
      break;
    }
    case "cleric": {
      const wis = Math.max(1, modifiers.wis);
      const dc = 8 + pb + modifiers.wis;
      if (level >= 2) {
        const uses = column<number>("cleric", "Channel Divinity", level) ?? 2;
        const spark = level >= 18 ? 4 : level >= 13 ? 3 : level >= 7 ? 2 : 1;
        add("Cleric", "Channel Divinity", `${uses} uses: Divine Spark (${spark}d8${fmt(modifiers.wis)} healing, or Con save DC ${dc} for Necrotic/Radiant), Turn Undead (Wis save DC ${dc})`, `${LONG}; regain 1 on a Short Rest`, { uses, reset: "long", shortRegain: 1 });
      }
      if (level >= 5) add("Cleric", "Sear Undead", `Turn Undead deals ${wis}d8 Radiant to each Undead that fails`);
      const strikes = picksOf(input, "blessed-strikes")[0];
      if (strikes === "divine-strike") fx.weaponNotes.push(`Divine Strike: once per turn, +${level >= 14 ? "2d8" : "1d8"} Necrotic or Radiant on a hit`);
      if (strikes === "potent-spellcasting") {
        fx.cantripBonus.push({ ability: "wis", label: "Potent Spellcasting" });
        if (level >= 14) fx.cantripNotes.push(`Improved Potent Spellcasting: on damage, you or a creature within 60 ft gains ${2 * modifiers.wis} Temporary HP`);
      }
      if (level >= 10) {
        add("Cleric", "Divine Intervention", level >= 20 ? "cast a Cleric spell of level 5 or lower without a slot, or Wish (then 2d4 Long Rests)" : "cast a Cleric spell of level 5 or lower without a slot or Material components", LONG, { uses: 1, reset: "long" });
      }
      switch (level >= 3 ? sub : undefined) {
        case "life":
          add("Life", "Disciple of Life", "healing spells with a slot restore an extra 2 + slot level HP");
          add("Life", "Preserve Life", `Channel Divinity: ${5 * level} HP shared among Bloodied creatures within 30 ft (up to half their max)`);
          if (level >= 6) add("Life", "Blessed Healer", "when your slot spell heals others, you regain 2 + slot level HP");
          if (level >= 17) add("Life", "Supreme Healing", "healing dice from spells and Channel Divinity use their maximum");
          break;
        case "light":
          add("Light", "Radiance of the Dawn", `Channel Divinity: 2d10+${level} Radiant, Con save DC ${dc} for half, 30 ft; dispels magical Darkness`);
          add("Light", "Warding Flare", `Reaction: Disadvantage on an attack within 30 ft${level >= 6 ? `; target gains 2d6${fmt(modifiers.wis)} Temporary HP` : ""}`, level >= 6 ? SHORT : LONG, { uses: wis, reset: level >= 6 ? "short" : "long" });
          if (level >= 17) add("Light", "Corona of Light", "1 minute of sunlight; enemies in it have Disadvantage on saves against your Fire and Radiant", LONG, { uses: wis, reset: "long" });
          break;
        case "trickery":
          add("Trickery", "Blessing of the Trickster", "Advantage on Stealth for you or a willing creature until your next Long Rest");
          add("Trickery", "Invoke Duplicity", `Channel Divinity: an illusion of you for 1 minute${level >= 6 ? "; swap places with it when you create or move it" : ""}${level >= 17 ? `; allies have Advantage next to it, and it heals ${level} HP when it ends` : ""}`);
          break;
        case "war":
          add("War", "Guided Strike", "Channel Divinity: +10 to a missed attack roll (yours, or a Reaction for someone within 30 ft)");
          add("War", "War Priest", "Bonus Action: one weapon attack or Unarmed Strike", SHORT, { uses: wis, reset: "short" });
          if (level >= 6) add("War", "War God's Blessing", "Channel Divinity: Shield of Faith or Spiritual Weapon without a slot or Concentration");
          if (level >= 17) fx.defenses.push("Avatar of Battle: Resistance to Bludgeoning, Piercing and Slashing damage");
          break;
      }
      break;
    }
    case "druid": {
      const wis = Math.max(1, modifiers.wis);
      const dc = 8 + pb + modifiers.wis;
      if (level >= 2) {
        const uses = column<number>("druid", "Wild Shape", level) ?? 2;
        const moon = sub === "moon" && level >= 3;
        const forms = level >= 8 ? 8 : level >= 4 ? 6 : 4;
        const cr = moon ? String(Math.floor(level / 3)) : level >= 8 ? "1" : level >= 4 ? "1/2" : "1/4";
        const extras = moon ? `, AC 13${fmt(modifiers.wis)} if higher, ${3 * level} Temporary HP` : `, ${level} Temporary HP`;
        add("Druid", "Wild Shape", `${uses} uses; ${forms} known forms, max CR ${cr}${level >= 8 ? ", Fly allowed" : ", no Fly"}${extras}; lasts ${Math.floor(level / 2)} h`, `${LONG}; regain 1 on a Short Rest`, { uses, reset: "long", shortRegain: 1 });
        add("Druid", "Wild Companion", "Find Familiar (Fey) for a spell slot or a Wild Shape use");
      }
      if (level >= 5) add("Druid", "Wild Resurgence", "spend a Wild Shape use for a level 1 spell slot (or a slot to regain Wild Shape when out, once per turn)", LONG, { uses: 1, reset: "long" });
      const fury = picksOf(input, "elemental-fury")[0];
      if (fury === "primal-strike") fx.weaponNotes.push(`Primal Strike: once per turn, +${level >= 15 ? "2d8" : "1d8"} Cold, Fire, Lightning or Thunder on a hit (Beast forms too)`);
      if (fury === "potent-spellcasting") {
        fx.cantripBonus.push({ ability: "wis", label: "Potent Spellcasting" });
        if (level >= 15) fx.cantripNotes.push("Improved Elemental Fury: +300 ft range if the range is 10 ft or more");
      }
      if (level >= 18) add("Druid", "Beast Spells", "cast spells in Wild Shape (not with costly or consumed Material components)");
      if (level >= 20) {
        add("Druid", "Evergreen Wild Shape", "regain a Wild Shape use when you roll Initiative with none left", undefined, { onInitiative: { target: "Wild Shape", upTo: 1 } });
        add("Druid", "Nature Magician", "turn Wild Shape uses into one spell slot (2 levels per use)", LONG, { uses: 1, reset: "long" });
      }
      switch (level >= 3 ? sub : undefined) {
        case "land": {
          const dice = level >= 14 ? 4 : level >= 10 ? 3 : 2;
          add("Land", "Land's Aid", `Wild Shape use: ${dice}d6 Necrotic (Con save DC ${dc}, half) in a 10-ft Sphere, and one creature heals ${dice}d6`);
          if (level >= 6) {
            add("Land", "Natural Recovery (spell)", "cast a level 1+ circle spell without a slot", LONG, { uses: 1, reset: "long" });
            add("Land", "Natural Recovery (slots)", `after a Short Rest, recover slots totaling level ${Math.ceil(level / 2)} (none of level 6+)`, LONG, { uses: 1, reset: "long" });
          }
          const land = picksOf(input, "land-type")[0] as Land | undefined;
          if (level >= 10) {
            fx.defenses.push("Nature's Ward: Immunity to the Poisoned condition");
            if (land) fx.defenses.push(`Nature's Ward: Resistance to ${LAND_RESISTANCE[land]} damage (${land} land)`);
          }
          if (level >= 14) add("Land", "Nature's Sanctuary", `Wild Shape use: a 15-ft Cube of spectral trees for 1 minute; Half Cover${land ? ` and ${LAND_RESISTANCE[land]} Resistance` : ""} for you and allies in it`);
          break;
        }
        case "moon":
          add("Moon", "Circle Forms", `Wild Shape: max CR ${Math.floor(level / 3)}, AC 13${fmt(modifiers.wis)} if higher, ${3 * level} Temporary HP; cast circle spells in Wild Shape`);
          if (level >= 6) add("Moon", "Improved Circle Forms", `in Wild Shape, attacks can deal Radiant and you add ${fmt(modifiers.wis)} to Con saves`);
          if (level >= 10) add("Moon", "Moonlight Step", `Bonus Action: teleport 30 ft, Advantage on your next attack this turn${level >= 14 ? "; bring a willing creature within 10 ft" : ""}`, `${LONG}; or a level 2+ slot per use`, { uses: wis, reset: "long" });
          if (level >= 14) add("Moon", "Lunar Form", "once per turn, a Wild Shape attack deals an extra 2d10 Radiant");
          break;
        case "sea":
          add("Sea", "Wrath of the Sea", `Wild Shape use: ${level >= 6 ? 10 : 5}-ft Emanation for 10 minutes; Bonus Action: ${wis}d6 Cold (Con save DC ${dc}) and push 15 ft${level >= 14 ? "; can surround a willing creature within 60 ft" : ""}`);
          if (level >= 6) fx.movement.push("Swim Speed equal to your Speed (Aquatic Affinity)");
          if (level >= 10) {
            fx.movement.push("Fly Speed equal to your Speed while Wrath of the Sea is active (Stormborn)");
            fx.defenses.push("Stormborn: Resistance to Cold, Lightning and Thunder while Wrath of the Sea is active");
          }
          break;
        case "stars": {
          const d = level >= 10 ? "2d8" : "1d8";
          add("Stars", "Star Map", "Guiding Bolt without a slot", LONG, { uses: wis, reset: "long" });
          add("Stars", "Starry Form", `Wild Shape use, 10 minutes. Archer: Bonus Action ranged spell attack, ${d}${fmt(modifiers.wis)} Radiant. Chalice: slot healing also heals ${d}${fmt(modifiers.wis)}. Dragon: treat 9 or lower as 10 on Int/Wis checks and Concentration${level >= 10 ? ", Fly 20 ft (hover)" : ""}`);
          if (level >= 6) add("Stars", "Cosmic Omen", "Reaction: add (Weal, even) or subtract (Woe, odd) 1d6 to a D20 Test within 30 ft; roll after a Long Rest", LONG, { uses: wis, reset: "long" });
          if (level >= 10) fx.movement.push("Fly Speed 20 ft (hover) in Starry Form with the Dragon constellation (Twinkling Constellations)");
          if (level >= 14) fx.defenses.push("Full of Stars: Resistance to Bludgeoning, Piercing and Slashing while in Starry Form");
          break;
        }
      }
      break;
    }
    case "fighter": {
      const wind = column<number>("fighter", "Second Wind", level) ?? 2;
      add("Fighter", "Second Wind", `${wind} uses, Bonus Action: heal 1d10+${level}${level >= 2 ? "; or add 1d10 to a failed check (Tactical Mind)" : ""}${level >= 5 ? "; move half Speed (Tactical Shift)" : ""}`, `${LONG}; regain 1 on a Short Rest`, { uses: wind, reset: "long", shortRegain: 1 });
      if (level >= 2) add("Fighter", "Action Surge", "one extra action on your turn (not Magic)", SHORT, { uses: level >= 17 ? 2 : 1, reset: "short" });
      if (level >= 5) fx.attacksPerAction = level >= 20 ? 4 : level >= 11 ? 3 : 2;
      if (level >= 9) {
        const uses = level >= 17 ? 3 : level >= 13 ? 2 : 1;
        add("Fighter", "Indomitable", `reroll a failed save with +${level}`, LONG, { uses, reset: "long" });
        fx.weaponNotes.push("Tactical Master: with a mastery weapon, you can use Push, Sap or Slow instead");
      }
      if (level >= 13) fx.weaponNotes.push("Studied Attacks: after a miss, Advantage on your next attack against that creature");
      const best = Math.max(modifiers.str, modifiers.dex);
      switch (level >= 3 ? sub : undefined) {
        case "battle-master": {
          const dice = level >= 15 ? 6 : level >= 7 ? 5 : 4;
          const die = level >= 18 ? "d12" : level >= 10 ? "d10" : "d8";
          const known = picksOf(input, "maneuvers").map((id) => MANEUVERS.find((m) => m.id === id)?.name ?? id);
          add("Battle Master", "Superiority Dice", `${dice}${die}; maneuver save DC ${8 + best + pb}${known.length ? `. Maneuvers: ${known.join(", ")}` : ""}${level >= 15 ? ". Relentless: once per turn, roll 1d8 instead of spending a die" : ""}`, SHORT, { uses: dice, reset: "short" });
          if (level >= 7) add("Battle Master", "Know Your Enemy", "learn a creature's Immunities, Resistances and Vulnerabilities", `${LONG}, or spend a Superiority Die`, { uses: 1, reset: "long" });
          break;
        }
        case "champion": {
          fx.attackNotes.push({ text: `Critical Hit on ${level >= 15 ? "18–20" : "19–20"}`, unarmed: true });
          fx.initiativeAdvantage = true;
          fx.defenses.push("Remarkable Athlete: Advantage on Strength (Athletics) checks; after a Critical Hit, move half your Speed without provoking");
          if (level >= 10) add("Champion", "Heroic Warrior", "in combat, gain Heroic Inspiration when you start your turn without it");
          if (level >= 18) fx.defenses.push(`Survivor: Advantage on Death Saving Throws (18–20 counts as 20); while Bloodied, regain ${5 + modifiers.con} HP at the start of your turn`);
          break;
        }
        case "eldritch-knight":
          add("Eldritch Knight", "War Bond", "up to two bonded weapons: can't be disarmed; summon one as a Bonus Action");
          if (level >= 7) add("Eldritch Knight", "War Magic", `replace ${level >= 18 ? "two attacks with a level 1–2 Wizard spell, or one attack with a cantrip" : "one attack with a Wizard cantrip"} (action casting time)`);
          if (level >= 10) fx.weaponNotes.push("Eldritch Strike: on a hit, Disadvantage on its next save against your spell");
          if (level >= 15) add("Eldritch Knight", "Arcane Charge", "teleport 30 ft when you use Action Surge");
          break;
        case "psi-warrior": {
          const { count, die } = psiDice(level);
          const int = Math.max(1, modifiers.int);
          add("Psi Warrior", "Psionic Energy Dice", `${count}${die}. Protective Field: Reaction, reduce damage by ${die}${fmt(modifiers.int)} (min 1). Psionic Strike: ${die}${fmt(modifiers.int)} Force once per turn${level >= 7 ? `, Strength save DC ${8 + modifiers.int + pb} or Prone / moved 10 ft` : ""}`, `${LONG}; regain 1 on a Short Rest`, { uses: count, reset: "long", shortRegain: 1 });
          add("Psi Warrior", "Telekinetic Movement", "move a loose object or willing creature 30 ft", `${SHORT}, or spend a die`, { uses: 1, reset: "short" });
          if (level >= 7) add("Psi Warrior", "Psi-Powered Leap", "Fly Speed of twice your Speed this turn", `${SHORT}, or spend a die`, { uses: 1, reset: "short" });
          if (level >= 10) fx.defenses.push("Guarded Mind: Resistance to Psychic damage; spend a die to end Charmed or Frightened at the start of your turn");
          if (level >= 15) add("Psi Warrior", "Bulwark of Force", `Half Cover for up to ${int} creatures within 30 ft for 1 minute`, `${LONG}, or spend a die`, { uses: 1, reset: "long" });
          if (level >= 18) {
            add("Psi Warrior", "Telekinetic Master", "Telekinesis without a slot (Intelligence); a weapon attack as a Bonus Action while concentrating", `${LONG}, or spend a die`, { uses: 1, reset: "long" });
            fx.spellGroups.push({ title: "Telekinetic Master", ability: "int", spells: ["telekinesis"], note: "always prepared; once per Long Rest without a slot or components" });
          }
          break;
        }
      }
      break;
    }
    case "monk": {
      const die = column<string>("monk", "Martial Arts", level) ?? "1d6";
      const dc = 8 + pb + modifiers.wis;
      const wis = Math.max(1, modifiers.wis);
      fx.unarmed = {
        die,
        ability: "dex",
        note: `Martial Arts (no armor or Shield): Dexterity, ${die}; one Unarmed Strike as a Bonus Action${level >= 6 ? "; can deal Force damage (Empowered Strikes)" : ""}`,
      };
      if (level >= 2) {
        const points = column<number>("monk", "Focus Points", level) ?? level;
        add("Monk", "Focus Points", `${points} points, save DC ${dc}. Flurry of Blows (${level >= 10 ? 3 : 2} strikes), Patient Defense${level >= 10 ? ` (+2×${die} Temporary HP)` : ""}, Step of the Wind${level >= 10 ? " (bring a willing creature along)" : ""}`, SHORT, { uses: points, reset: "short", pool: true });
        add("Monk", "Uncanny Metabolism", `on Initiative: regain all Focus Points and heal ${die}+${level}`, LONG, { uses: 1, reset: "long", onInitiative: { target: "Focus Points", upTo: "all", optional: true, heal: { dice: die, bonus: level } } });
        fx.speedBonus += column<number>("monk", "Unarmored Movement", level) ?? 10;
        fx.speedCondition = "unarmored";
      }
      if (level >= 3) add("Monk", "Deflect Attacks", `Reaction: reduce ${level >= 13 ? "any" : "Bludgeoning, Piercing or Slashing"} attack damage by 1d10${fmt(modifiers.dex + level)}; at 0, 1 point to redirect 2×${die}${fmt(modifiers.dex)} (Dex save DC ${dc})`);
      if (level >= 4) add("Monk", "Slow Fall", `Reaction: reduce falling damage by ${5 * level}`);
      if (level >= 5) {
        fx.attacksPerAction = 2;
        add("Monk", "Stunning Strike", `1 Focus Point after a hit: once per turn, Con save DC ${dc} or Stunned until your next turn; on a success, half Speed and the next attack against it has Advantage`);
      }
      if (level >= 7) fx.defenses.push("Evasion: no damage on a successful Dex save for half, half on a failure");
      if (level >= 9) fx.movement.push("Acrobatic Movement: run up walls and across liquids on your turn (no armor or Shield)");
      if (level >= 10) fx.defenses.push("Self-Restoration: end Charmed, Frightened or Poisoned on yourself at the end of each turn; no Exhaustion from hunger or thirst");
      if (level >= 14) {
        fx.saveProficiencies.push("str", "dex", "con", "int", "wis", "cha");
        fx.defenses.push("Disciplined Survivor: spend 1 Focus Point to reroll a failed save");
      }
      if (level >= 15) add("Monk", "Perfect Focus", "on Initiative without Uncanny Metabolism, regain Focus Points up to 4", undefined, { onInitiative: { target: "Focus Points", upTo: 4, unless: "Uncanny Metabolism" } });
      if (level >= 18) add("Monk", "Superior Defense", "3 Focus Points: Resistance to all damage but Force for 1 minute");
      switch (level >= 3 ? sub : undefined) {
        case "mercy":
          add("Mercy", "Hand of Harm", `1 Focus Point, once per turn: +${die}${fmt(modifiers.wis)} Necrotic on an Unarmed Strike${level >= 6 ? "; can Poison" : ""}`);
          add("Mercy", "Hand of Healing", `Magic action, 1 Focus Point: heal ${die}${fmt(modifiers.wis)}${level >= 6 ? "; can end Blinded, Deafened, Paralyzed, Poisoned or Stunned" : ""}; free in place of a Flurry strike`);
          if (level >= 11) add("Mercy", "Flurry of Healing and Harm", "every Flurry strike can be a free Hand of Healing, or a free Hand of Harm", LONG, { uses: wis, reset: "long" });
          if (level >= 17) add("Mercy", "Hand of Ultimate Mercy", `5 Focus Points: revive a creature dead under 24 hours with 4d10${fmt(modifiers.wis)} HP`, LONG, { uses: 1, reset: "long" });
          break;
        case "shadow":
          fx.darkvisionOrPlus = 60;
          fx.spellGroups.push({ title: "Shadow Arts", ability: "wis", spells: ["minor-illusion", "darkness"], note: "Minor Illusion known; Darkness for 1 Focus Point, no components, you see through it" });
          if (level >= 6) add("Shadow", "Shadow Step", `Bonus Action: teleport 60 ft between Dim Light or Darkness, Advantage on your next melee attack${level >= 11 ? "; 1 Focus Point to ignore the light and make an Unarmed Strike" : ""}`);
          if (level >= 17) add("Shadow", "Cloak of Shadows", "3 Focus Points in Dim Light or Darkness: Invisible for 1 minute, pass through creatures, free Flurry of Blows");
          break;
        case "elements":
          fx.spellGroups.push({ title: "Manipulate Elements", ability: "wis", spells: ["elementalism"], note: "known cantrip" });
          add("Elements", "Elemental Attunement", `1 Focus Point, 10 minutes: Unarmed reach +10 ft, Acid/Cold/Fire/Lightning/Thunder damage, Strength save DC ${dc} or moved 10 ft${level >= 11 ? "; Fly and Swim Speed equal to your Speed" : ""}${level >= 17 ? `; Resistance to one element, +${die} once per turn` : ""}`);
          if (level >= 6) add("Elements", "Elemental Burst", `2 Focus Points: 20-ft Sphere within 120 ft, 3×${die} damage, Dex save DC ${dc} for half`);
          if (level >= 11) fx.movement.push("Fly and Swim Speed equal to your Speed while Elemental Attunement is active");
          break;
        case "open-hand":
          add("Open Hand", "Open Hand Technique", `Flurry of Blows hits: Addle, Push (Strength save DC ${dc}, 15 ft) or Topple (Dex save DC ${dc}, Prone)`);
          if (level >= 6) add("Open Hand", "Wholeness of Body", `Bonus Action: heal ${die}${fmt(modifiers.wis)} (min 1)`, LONG, { uses: wis, reset: "long" });
          if (level >= 11) add("Open Hand", "Fleet Step", "use Step of the Wind right after another Bonus Action");
          if (level >= 17) add("Open Hand", "Quivering Palm", `4 Focus Points on a hit; later end it: Con save DC ${dc} or 10d12 Force (half on a success)`);
          break;
      }
      break;
    }
    case "paladin": {
      const cha = Math.max(1, modifiers.cha);
      const dc = 8 + pb + modifiers.cha;
      const aura = level >= 18 ? 30 : 10;
      add("Paladin", "Lay On Hands", `${5 * level} HP pool; Bonus Action touch to heal, or 5 points to end Poisoned${level >= 14 ? "; 5 points each to end Blinded, Charmed, Deafened, Frightened, Paralyzed or Stunned" : ""}`, LONG, { uses: 5 * level, reset: "long", pool: true });
      if (level >= 2) add("Paladin", "Paladin's Smite", "cast Divine Smite without a spell slot", LONG, { uses: 1, reset: "long" });
      if (level >= 3) {
        const uses = column<number>("paladin", "Channel Divinity", level) ?? 2;
        const options = ["Divine Sense", ...(level >= 9 ? [`Abjure Foes (Wis save DC ${dc}, up to ${cha} creatures)`] : [])];
        const oathOption: Record<string, string> = {
          devotion: `Sacred Weapon (+${cha} to hit, Radiant, 10 min)`,
          glory: `Inspiring Smite (2d8+${level} Temporary HP), Peerless Athlete`,
          ancients: `Nature's Wrath (Str save DC ${dc} or Restrained)`,
          vengeance: "Vow of Enmity (Advantage on attacks, 1 min)",
        };
        if (sub && oathOption[sub]) options.push(oathOption[sub]);
        add("Paladin", "Channel Divinity", `${uses} uses: ${options.join(", ")}`, `${LONG}; regain 1 on a Short Rest`, { uses, reset: "long", shortRegain: 1 });
      }
      if (level >= 5) {
        fx.attacksPerAction = 2;
        add("Paladin", "Faithful Steed", "cast Find Steed without a spell slot", LONG, { uses: 1, reset: "long" });
      }
      if (level >= 6) {
        fx.saveBonus += cha;
        add("Paladin", "Aura of Protection", `${aura}-ft Emanation: you and allies add ${fmt(cha)} to saving throws${level >= 10 ? "; Immunity to Frightened (Aura of Courage)" : ""}`);
      }
      if (level >= 10) fx.defenses.push("Aura of Courage: Immunity to the Frightened condition");
      if (level >= 11) fx.attackNotes.push({ text: "Radiant Strikes: +1d8 Radiant on a hit", melee: true, unarmed: true });
      const blessed = picksOf(input, "blessed-warrior");
      if (blessed.length) fx.cantripNotes.push("Blessed Warrior: your Cleric cantrips count as Paladin spells (Charisma)");
      switch (level >= 3 ? sub : undefined) {
        case "devotion":
          if (level >= 7) fx.defenses.push(`Aura of Devotion: Immunity to the Charmed condition (you and allies within ${aura} ft)`);
          if (level >= 15) add("Devotion", "Smite of Protection", "when you cast Divine Smite, you and allies in your aura have Half Cover until your next turn");
          if (level >= 20) add("Devotion", "Holy Nimbus", `10 minutes: Advantage on saves forced by Fiends or Undead; enemies starting in your aura take ${modifiers.cha + pb} Radiant; sunlight`, `${LONG}, or a level 5 slot`, { uses: 1, reset: "long" });
          break;
        case "glory":
          if (level >= 7) {
            fx.speedBonus += 10;
            add("Glory", "Aura of Alacrity", "allies entering or starting their turn in your aura gain 10 ft of Speed until the end of their next turn");
          }
          if (level >= 15) add("Glory", "Glorious Defense", `Reaction: +${cha} AC against a hit on you or a creature within 10 ft; on a miss, one weapon attack against the attacker`, LONG, { uses: cha, reset: "long" });
          if (level >= 20) add("Glory", "Living Legend", "10 minutes: Advantage on Charisma checks, reroll a failed save (Reaction), turn one missed weapon attack per turn into a hit", `${LONG}, or a level 5 slot`, { uses: 1, reset: "long" });
          break;
        case "ancients":
          if (level >= 7) fx.defenses.push(`Aura of Warding: Resistance to Necrotic, Psychic and Radiant damage (you and allies within ${aura} ft)`);
          if (level >= 15) add("Ancients", "Undying Sentinel", `at 0 HP (not killed outright): drop to 1 HP and regain ${3 * level} HP; you don't age`, LONG, { uses: 1, reset: "long" });
          if (level >= 20) add("Ancients", "Elder Champion", "1 minute: enemies in your aura have Disadvantage on saves against your spells and Channel Divinity; regain 10 HP each turn; action spells as a Bonus Action", `${LONG}, or a level 5 slot`, { uses: 1, reset: "long" });
          break;
        case "vengeance":
          if (level >= 7) add("Vengeance", "Relentless Avenger", "on an Opportunity Attack hit: target's Speed becomes 0 and you move half your Speed without provoking");
          if (level >= 15) add("Vengeance", "Soul of Vengeance", "Reaction: melee attack against your Vow of Enmity target right after it attacks");
          if (level >= 20) {
            add("Vengeance", "Avenging Angel", `10 minutes: Fly Speed 60 ft (hover); enemies starting in your aura make a Wisdom save DC ${dc} or are Frightened, and attacks against them have Advantage`, `${LONG}, or a level 5 slot`, { uses: 1, reset: "long" });
          }
          break;
      }
      break;
    }
    case "ranger": {
      const wis = Math.max(1, modifiers.wis);
      const dc = 8 + pb + modifiers.wis;
      const markDie = level >= 20 ? "d10" : "d6";
      const free = column<number>("ranger", "Favored Enemy", level) ?? 2;
      add("Ranger", "Favored Enemy", `Hunter's Mark (1${markDie}) without a spell slot${level >= 13 ? "; damage can't break its Concentration" : ""}${level >= 17 ? "; Advantage on attacks against the marked creature" : ""}`, LONG, { uses: free, reset: "long" });
      if (level >= 5) fx.attacksPerAction = 2;
      if (level >= 6) {
        fx.speedBonus += 10;
        fx.speedCondition = "noHeavyArmor";
        fx.movement.push("Climb and Swim Speed equal to your Speed (Roving)");
      }
      if (level >= 10) fx.rest.exhaustion = 1;
      if (level >= 10) add("Ranger", "Tireless", `Magic action: 1d8${fmt(modifiers.wis)} Temporary HP (min 1); each Short Rest reduces Exhaustion by 1`, LONG, { uses: wis, reset: "long" });
      if (level >= 14) add("Ranger", "Nature's Veil", "Bonus Action: Invisible until the end of your next turn", LONG, { uses: wis, reset: "long" });
      if (level >= 18) fx.senses.push("Blindsight 30 ft");
      if (picksOf(input, "druidic-warrior").length) fx.cantripNotes.push("Druidic Warrior: your Druid cantrips count as Ranger spells (Wisdom)");
      switch (level >= 3 ? sub : undefined) {
        case "beast-master": {
          const kind = picksOf(input, "primal-companion")[0] ?? "land";
          const hp = kind === "sky" ? 4 + 4 * level : 5 + 5 * level;
          const strike = { land: `1d8${fmt(2 + modifiers.wis)} Bludgeoning/Piercing/Slashing; after a 20-ft charge +1d6 and Prone`, sea: `1d6${fmt(2 + modifiers.wis)} Bludgeoning/Piercing, Grappled (escape DC ${dc})`, sky: `1d4${fmt(3 + modifiers.wis)} Slashing` }[kind] ?? "";
          const move = { land: "Speed 40 ft, Climb 40 ft", sea: "Speed 5 ft, Swim 60 ft", sky: "Speed 10 ft, Fly 60 ft" }[kind] ?? "";
          const name = { land: "Beast of the Land", sea: "Beast of the Sea", sky: "Beast of the Sky" }[kind] ?? "Primal Companion";
          add("Beast Master", name, `AC ${13 + modifiers.wis}, ${hp} HP (${level}d${kind === "sky" ? 6 : 8} Hit Dice), ${move}. Beast's Strike ${fmt(pb + modifiers.wis)} to hit${level >= 11 ? " (twice when commanded)" : ""}: ${strike}${level >= 7 ? "; can deal Force damage" : ""}${level >= 11 ? `; +1${markDie} Force against your Hunter's Mark target once per turn` : ""}. Adds ${fmt(pb)} to its checks and saves`);
          if (level >= 7) add("Beast Master", "Exceptional Training", "when you command your beast, it can Dash, Disengage, Dodge or Help as a Bonus Action");
          if (level >= 15) add("Beast Master", "Share Spells", "a spell targeting you can also affect your beast within 30 ft");
          break;
        }
        case "fey-wanderer":
          fx.weaponNotes.push(`Dreadful Strikes: +${level >= 11 ? "1d6" : "1d4"} Psychic, once per turn per target`);
          fx.checkBonus.push({ ability: "cha", value: wis, label: "Otherworldly Glamour" });
          add("Fey Wanderer", "Otherworldly Glamour", `add ${fmt(wis)} to Charisma checks (included in Charisma skills)`);
          if (level >= 7) {
            fx.defenses.push("Beguiling Twist: Advantage on saves to avoid or end Charmed or Frightened");
            add("Fey Wanderer", "Beguiling Twist", `Reaction when a save against Charmed or Frightened succeeds within 120 ft: another creature makes a Wisdom save DC ${dc} or is Charmed or Frightened for 1 minute`);
          }
          if (level >= 11) add("Fey Wanderer", "Fey Reinforcements", "Summon Fey without a slot (no Material component; can skip Concentration for a 1-minute duration)", LONG, { uses: 1, reset: "long" });
          if (level >= 15) add("Fey Wanderer", "Misty Wanderer", "Misty Step without a slot, bringing one willing creature within 5 ft", LONG, { uses: wis, reset: "long" });
          break;
        case "gloom-stalker":
          fx.initiativeBonus += modifiers.wis;
          fx.darkvisionOrPlus = 60;
          add("Gloom Stalker", "Dreadful Strike", `once per turn on a weapon hit: +${level >= 11 ? "2d8" : "2d6"} Psychic${level >= 11 ? `; plus Sudden Strike (another attack within 5 ft) or Mass Fear (Wisdom save DC ${dc}, 10 ft)` : ""}`, LONG, { uses: wis, reset: "long" });
          add("Gloom Stalker", "Ambusher's Leap", "+10 ft Speed on your first turn of each combat");
          fx.defenses.push("Umbral Sight: Invisible to creatures relying on Darkvision while you're entirely in Darkness");
          if (level >= 7) fx.saveProficiencies.push("wis");
          if (level >= 15) add("Gloom Stalker", "Shadowy Dodge", "Reaction when attacked: Disadvantage on the roll, then teleport 30 ft");
          break;
        case "hunter": {
          add("Hunter", "Hunter's Lore", "know your Hunter's Mark target's Immunities, Resistances and Vulnerabilities");
          const prey = picksOf(input, "hunters-prey")[0];
          if (prey === "colossus-slayer") fx.weaponNotes.push("Colossus Slayer: once per turn, +1d8 against a creature missing any HP");
          if (prey === "horde-breaker") fx.weaponNotes.push("Horde Breaker: once per turn, another attack against a different creature within 5 ft of the target");
          const tactic = picksOf(input, "defensive-tactics")[0];
          if (tactic === "escape-the-horde") fx.defenses.push("Escape the Horde: Opportunity Attacks against you have Disadvantage");
          if (tactic === "multiattack-defense") fx.defenses.push("Multiattack Defense: a creature that hits you has Disadvantage on its other attacks against you this turn");
          if (level >= 11) add("Hunter", "Superior Hunter's Prey", `once per turn, deal Hunter's Mark's 1${markDie} to another creature within 30 ft of the target`);
          if (level >= 15) add("Hunter", "Superior Hunter's Defense", "Reaction when damaged: Resistance to that damage type until the end of the turn");
          break;
        }
      }
      break;
    }
    case "rogue": {
      const dex = modifiers.dex;
      const dc = 8 + pb + dex;
      const dice = column<string>("rogue", "Sneak Attack", level) ?? "1d6";
      add("Rogue", "Sneak Attack", `${dice}, once per turn with a Finesse or Ranged weapon (Advantage, or an ally next to the target)${level >= 3 && sub === "assassin" ? `; +${level} in the first round (Assassinate)` : ""}`);
      if (level >= 2) add("Rogue", "Cunning Action", "Bonus Action: Dash, Disengage or Hide");
      if (level >= 3) add("Rogue", "Steady Aim", `Bonus Action if you haven't moved: Advantage on your next attack${level >= 9 && sub === "assassin" ? "" : "; Speed 0 this turn"}`);
      if (level >= 5) {
        const options = ["Poison 1d6 (Con save; needs a Poisoner's Kit)", "Trip 1d6 (Dex save, Prone)", "Withdraw 1d6 (move half Speed)"];
        if (level >= 9 && sub === "thief") options.push("Stealth Attack 1d6 (stay hidden behind cover)");
        if (level >= 14) options.push("Daze 2d6 (Con save)", "Obscure 3d6 (Dex save, Blinded)", "Knock Out 6d6 (Con save, Unconscious)");
        add("Rogue", "Cunning Strike", `give up Sneak Attack dice for ${level >= 11 ? "up to two effects" : "an effect"}, save DC ${dc}: ${options.join("; ")}`);
        add("Rogue", "Uncanny Dodge", "Reaction: halve the damage of an attack that hits you");
      }
      if (level >= 7) {
        fx.defenses.push("Evasion: no damage on a successful Dex save for half, half on a failure");
        add("Rogue", "Reliable Talent", "a d20 of 9 or lower counts as 10 on checks with your skill or tool proficiencies");
      }
      if (level >= 15) fx.saveProficiencies.push("wis", "cha");
      if (level >= 18) fx.defenses.push("Elusive: no attack roll has Advantage against you unless you're Incapacitated");
      if (level >= 20) add("Rogue", "Stroke of Luck", "turn a failed D20 Test into a 20", SHORT, { uses: 1, reset: "short" });
      switch (level >= 3 ? sub : undefined) {
        case "arcane-trickster":
          add("Arcane Trickster", "Mage Hand Legerdemain", "Mage Hand as a Bonus Action, Invisible; Sleight of Hand through it");
          if (level >= 9) add("Arcane Trickster", "Magical Ambush", "while Invisible, targets have Disadvantage on saves against your spell that turn");
          if (level >= 13) add("Arcane Trickster", "Versatile Trickster", "Cunning Strike Trip can also hit a creature within 5 ft of your Mage Hand");
          if (level >= 17) add("Arcane Trickster", "Spell Thief", `Reaction: Int save DC ${8 + pb + modifiers.int} or negate and steal a spell for 8 hours`, LONG, { uses: 1, reset: "long" });
          break;
        case "assassin":
          fx.initiativeAdvantage = true;
          if (level >= 9) add("Assassin", "Infiltration Expertise", "mimic speech or handwriting after an hour of study");
          if (level >= 13) fx.weaponNotes.push("Envenom Weapons: Cunning Strike Poison also deals 2d6 Poison (ignores Resistance)");
          if (level >= 17) fx.weaponNotes.push(`Death Strike: first-round Sneak Attack hit, Con save DC ${dc} or double damage`);
          break;
        case "soulknife": {
          const { count, die } = psiDice(level);
          add("Soulknife", "Psionic Energy Dice", `${count}${die}: Psi-Bolstered Knack (add to a failed proficient check)${level >= 9 ? ", Homing Strikes, Psychic Teleportation" : ""}`, `${LONG}; regain 1 on a Short Rest`, { uses: count, reset: "long", shortRegain: 1 });
          add("Soulknife", "Psychic Whispers", `telepathy with up to ${pb} creatures for a die's roll in hours`, `first use free per ${LONG}, then spend a die`, { uses: 1, reset: "long" });
          const m = Math.max(modifiers.str, dex);
          const blade = (name: string, d: string): Attack => ({ name, kind: "weapon", range: "5 ft or thrown 60/120 ft", attack: m + pb, hitParts: [{ label: m === dex ? "Dexterity" : "Strength", value: m }, { label: "Proficiency Bonus", value: pb }], damageParts: [{ label: m === dex ? "Dexterity" : "Strength", value: m }], damage: `${d}${fmt(m)} Psychic`, properties: ["Finesse", "Thrown"], mastery: "Vex", notes: [] });
          fx.extraAttacks.push(blade("Psychic Blade", "1d6"), { ...blade("Psychic Blade (Bonus Action)", "1d4"), notes: ["After attacking with a Psychic Blade, with your other hand free."] });
          if (level >= 13) add("Soulknife", "Psychic Veil", "Invisible for 1 hour (ends when you deal damage or force a save)", `${LONG}, or spend a die`, { uses: 1, reset: "long" });
          if (level >= 17) add("Soulknife", "Rend Mind", `Psychic Blade Sneak Attack: Wis save DC ${dc} or Stunned for 1 minute`, `${LONG}, or spend three dice`, { uses: 1, reset: "long" });
          break;
        }
        case "thief":
          fx.movement.push("Climb Speed equal to your Speed (Second-Story Work)");
          add("Thief", "Fast Hands", "Bonus Action: Sleight of Hand, Utilize, or use a magic item");
          if (level >= 13) add("Thief", "Use Magic Device", "attune to 4 items; a 6 on a d6 saves charges; use any Spell Scroll with Intelligence");
          if (level >= 17) add("Thief", "Thief's Reflexes", "two turns in the first round (second at Initiative − 10)");
          break;
      }
      break;
    }
    case "sorcerer": {
      const cha = Math.max(1, modifiers.cha);
      const dc = 8 + pb + modifiers.cha;
      add("Sorcerer", "Innate Sorcery", `Bonus Action, 1 minute: spell save DC ${dc + 1} and Advantage on Sorcerer spell attacks${level >= 7 ? "; two Metamagic options per spell" : ""}${level >= 20 ? "; one Metamagic option per turn costs no points" : ""}`, level >= 7 ? `${LONG}, or spend 2 Sorcery Points` : LONG, { uses: 2, reset: "long" });
      if (level >= 2) {
        const points = column<number>("sorcerer", "Sorcery Points", level) ?? level;
        const slots = [[1, 2, 2], [2, 3, 3], [3, 5, 5], [4, 6, 7], [5, 7, 9]].filter(([, , min]) => level >= min).map(([l, cost]) => `level ${l} for ${cost}`);
        const known = picksOf(input, "metamagic").map((id) => METAMAGIC.find((m) => m.id === id)?.name ?? id);
        add("Sorcerer", "Sorcery Points", `${points} points. Slot → points equal to its level; Bonus Action: points → slot (${slots.join(", ")})${known.length ? `. Metamagic: ${known.join(", ")}` : ""}`, LONG, { uses: points, reset: "long", pool: true });
      }
      if (level >= 5) add("Sorcerer", "Sorcerous Restoration", `after a Short Rest, regain up to ${Math.floor(level / 2)} Sorcery Points`, LONG, { uses: 1, reset: "long" });
      switch (level >= 3 ? sub : undefined) {
        case "aberrant":
          add("Aberrant", "Telepathic Speech", `Bonus Action: telepathy with a creature within 30 ft, up to ${cha} mile${cha > 1 ? "s" : ""}, for ${level} minutes`);
          if (level >= 6) {
            add("Aberrant", "Psionic Sorcery", "cast a level 1+ Psionic spell with Sorcery Points equal to its level, without Verbal, Somatic or non-costly Material components");
            fx.defenses.push("Psychic Defenses: Resistance to Psychic damage; Advantage on saves to avoid or end Charmed or Frightened");
          }
          if (level >= 14) add("Aberrant", "Revelation in Flesh", "Bonus Action, 1 Sorcery Point per benefit, 10 minutes: Swim Speed ×2 and water breathing; Fly Speed (hover); see Invisible within 60 ft; squeeze through 1-inch gaps");
          if (level >= 18) add("Aberrant", "Warping Implosion", `teleport 120 ft; Strength save DC ${dc} within 30 ft or 3d10 Force and pulled`, `${LONG}, or spend 5 Sorcery Points`, { uses: 1, reset: "long" });
          break;
        case "clockwork":
          add("Clockwork", "Restore Balance", "Reaction: a d20 within 60 ft is rolled without Advantage or Disadvantage", LONG, { uses: cha, reset: "long" });
          if (level >= 6) add("Clockwork", "Bastion of Law", "Magic action, 1–5 Sorcery Points: a ward of that many d8s that reduce damage (you or a creature within 30 ft)");
          if (level >= 14) add("Clockwork", "Trance of Order", "1 minute: attacks against you can't have Advantage; your d20 rolls of 9 or lower count as 10", `${LONG}, or spend 5 Sorcery Points`, { uses: 1, reset: "long" });
          if (level >= 18) add("Clockwork", "Clockwork Cavalcade", "30-ft Cube: heal 100 HP total, repair objects, end spells of level 6 or lower", `${LONG}, or spend 7 Sorcery Points`, { uses: 1, reset: "long" });
          break;
        case "draconic": {
          fx.hpPerLevel += 1;
          fx.unarmoredDefense = { abilities: ["dex", "cha"], noShield: false, source: "Draconic Resilience" };
          const element = picksOf(input, "elemental-affinity")[0];
          if (level >= 6 && element) {
            fx.defenses.push(`Elemental Affinity: Resistance to ${element} damage`);
            fx.cantripBonus.push({ ability: "cha", label: "Elemental Affinity", damageType: element, anySource: true });
            add("Draconic", "Elemental Affinity", `add ${fmt(modifiers.cha)} to one damage roll of a spell dealing ${element} damage`);
          }
          if (level >= 14) add("Draconic", "Dragon Wings", "Bonus Action: Fly Speed 60 ft for 1 hour", `${LONG}, or spend 3 Sorcery Points`, { uses: 1, reset: "long" });
          if (level >= 18) add("Draconic", "Dragon Companion", "Summon Dragon without a slot (no Material component; can skip Concentration for a 1-minute duration)", LONG, { uses: 1, reset: "long" });
          break;
        }
        case "wild-magic":
          add("Wild Magic", "Wild Magic Surge", "once per turn after a Sorcerer spell with a slot, roll a d20: on a 20, roll on the Wild Magic Surge table" + (level >= 14 ? " (roll twice, use either)" : ""));
          add("Wild Magic", "Tides of Chaos", "Advantage on one D20 Test", "casting a Sorcerer spell with a slot (forces a surge roll), or a Long Rest", { uses: 1, reset: "long" });
          if (level >= 6) add("Wild Magic", "Bend Luck", "Reaction + 1 Sorcery Point: add or subtract 1d4 from another creature's d20");
          if (level >= 18) add("Wild Magic", "Tamed Surge", "choose a surge effect instead of rolling", LONG, { uses: 1, reset: "long" });
          break;
      }
      break;
    }
    case "warlock": {
      const cha = Math.max(1, modifiers.cha);
      const dc = 8 + pb + modifiers.cha;
      const invocations = picksOf(input, "invocations", [input.classChoices?.invocation].filter((x): x is string => !!x));
      const has = (id: string) => invocations.includes(id);
      const note = (spell: string, text: string) => (fx.cantripNotesBySpell[spell] ??= []).push(text);
      for (const id of invocations) {
        const [kind, spell] = id.split(":");
        if (kind === "agonizing-blast") fx.cantripBonus.push({ ability: "cha", label: "Agonizing Blast", spell });
        if (kind === "eldritch-spear") note(spell, `Eldritch Spear: range +${30 * level} ft`);
        if (kind === "repelling-blast") note(spell, "Repelling Blast: push a Large or smaller target 10 ft on a hit");
        const cast = INVOCATION_SPELLS[id];
        if (cast) fx.spellGroups.push({ title: WARLOCK_INVOCATIONS.find((o) => o.id === id)?.name ?? id, ability: "cha", spells: [cast.spell], note: cast.note });
      }
      if (has("devils-sight")) fx.senses.push("Devil's Sight 120 ft (sees through magical Darkness)");
      if (has("witch-sight")) fx.senses.push("Truesight 30 ft");
      if (has("eldritch-mind")) fx.defenses.push("Eldritch Mind: Advantage on Constitution saves to maintain Concentration");
      if (has("gift-of-the-depths")) {
        fx.movement.push("Swim Speed equal to your Speed; breathe underwater (Gift of the Depths)");
        add("Invocation", "Gift of the Depths", "Water Breathing without a spell slot", LONG, { uses: 1, reset: "long" });
      }
      if (has("gaze-of-two-minds")) add("Invocation", "Gaze of Two Minds", "Bonus Action: perceive through a willing creature's senses; cast from its space within 60 ft");
      if (has("pact-of-the-blade")) {
        fx.pactWeapon = true;
        const pact = (text: string) => fx.attackNotes.push({ text, melee: true });
        pact(`As your pact weapon (one at a time): proficient, Charisma (${fmt(modifiers.cha)}) for attack and damage if you like, and it can deal Necrotic, Psychic or Radiant damage`);
        if (has("thirsting-blade")) pact(`${has("devouring-blade") ? "Devouring Blade: attack three times" : "Thirsting Blade: attack twice"} with your pact weapon when you take the Attack action`);
        if (has("eldritch-smite")) pact("Eldritch Smite: once per turn with your pact weapon, spend a Pact Magic slot for +1d8 Force (+1d8 per slot level) and Prone (Huge or smaller)");
        if (has("lifedrinker")) pact("Lifedrinker: once per turn with your pact weapon, +1d6 Necrotic/Psychic/Radiant; spend a Hit Die to heal");
      }
      if (has("pact-of-the-chain")) add("Invocation", "Pact of the Chain", `give up one attack to let your familiar attack with its Reaction${has("investment-of-the-chain-master") ? `; familiar: 40-ft Fly or Swim, attacks on your Bonus Action, Necrotic or Radiant damage, save DC ${dc}, Resistance via your Reaction` : ""}`);
      if (has("gift-of-the-protectors")) add("Invocation", "Gift of the Protectors", `up to ${cha} named creatures: the first to drop to 0 HP goes to 1 HP instead`, LONG, { uses: 1, reset: "long" });
      if (level >= 2) add("Warlock", "Magical Cunning", level >= 20 ? "1-minute rite: regain all Pact Magic slots" : "1-minute rite: regain up to half your Pact Magic slots (round up)", LONG, { uses: 1, reset: "long" });
      if (level >= 9) add("Warlock", "Contact Patron", "Contact Other Plane without a slot, automatically passing its save", LONG, { uses: 1, reset: "long" });
      for (const l of [6, 7, 8, 9]) {
        const id = picksOf(input, `arcanum-${l}`)[0];
        if (id) add("Mystic Arcanum", `${getSpell(id)?.name ?? id} (Mystic Arcanum)`, `cast at level ${l} without a spell slot`, LONG, { uses: 1, reset: "long" });
      }
      switch (level >= 3 ? sub : undefined) {
        case "archfey": {
          const steps = ["Refreshing Step (1d10 Temporary HP)", `Taunting Step (Wis save DC ${dc})`, ...(level >= 6 ? ["Disappearing Step (Invisible)", `Dreadful Step (Wis save DC ${dc} or 2d10 Psychic)`] : [])];
          add("Archfey", "Steps of the Fey", `Misty Step without a slot${level >= 6 ? ", also as a Reaction when damaged" : ""}; add ${steps.join(", ")}`, LONG, { uses: cha, reset: "long" });
          if (level >= 10) {
            fx.defenses.push("Beguiling Defenses: Immunity to the Charmed condition");
            add("Archfey", "Beguiling Defenses", `Reaction when hit: halve the damage; Wis save DC ${dc} or the attacker takes that much Psychic`, `${LONG}, or a Pact Magic slot`, { uses: 1, reset: "long" });
          }
          if (level >= 14) add("Archfey", "Bewitching Magic", "after an Enchantment or Illusion spell with a slot, cast Misty Step free as part of the action");
          break;
        }
        case "celestial":
          add("Celestial", "Healing Light", `${1 + level}d6 pool; Bonus Action: heal a creature within 60 ft, up to ${cha} dice at once`, LONG, { uses: 1 + level, reset: "long", pool: true });
          if (level >= 6) {
            fx.defenses.push("Radiant Soul: Resistance to Radiant damage");
            fx.cantripBonus.push({ ability: "cha", label: "Radiant Soul", damageType: "Radiant", anySource: true }, { ability: "cha", label: "Radiant Soul", damageType: "Fire", anySource: true });
            add("Celestial", "Radiant Soul", `once per turn, add ${fmt(modifiers.cha)} to one target's Radiant or Fire spell damage`);
          }
          if (level >= 10) fx.rest.tempHp = Math.max(0, level + modifiers.cha);
          if (level >= 10) add("Celestial", "Celestial Resilience", `after Magical Cunning or a rest: ${level + modifiers.cha} Temporary HP for you, ${Math.floor(level / 2) + modifiers.cha} for up to five others`);
          if (level >= 14) add("Celestial", "Searing Vengeance", `before a Death Saving Throw (you or an ally within 60 ft): regain half max HP; 2d8${fmt(modifiers.cha)} Radiant and Blinded around it`, LONG, { uses: 1, reset: "long" });
          break;
        case "fiend": {
          add("Fiend", "Dark One's Blessing", `${Math.max(1, modifiers.cha + level)} Temporary HP when you (or someone within 10 ft) drop an enemy to 0 HP`);
          if (level >= 6) add("Fiend", "Dark One's Own Luck", "add 1d10 to an ability check or save after seeing the roll", LONG, { uses: cha, reset: "long" });
          const resist = picksOf(input, "fiendish-resilience")[0];
          if (level >= 10 && resist) fx.defenses.push(`Fiendish Resilience: Resistance to ${resist} damage`);
          if (level >= 14) add("Fiend", "Hurl Through Hell", `on a hit: Cha save DC ${dc} or 8d10 Psychic and Incapacitated until your next turn`, `${LONG}, or a Pact Magic slot`, { uses: 1, reset: "long" });
          break;
        }
        case "great-old-one":
          add("Great Old One", "Awakened Mind", `Bonus Action: telepathy with a creature within 30 ft, up to ${cha} mile${cha > 1 ? "s" : ""}, for ${level} minutes`);
          add("Great Old One", "Psychic Spells", "your damaging Warlock spells can deal Psychic; Enchantment and Illusion Warlock spells need no Verbal or Somatic components");
          if (level >= 6) add("Great Old One", "Clairvoyant Combatant", `with Awakened Mind: Wis save DC ${dc} or it has Disadvantage against you and you Advantage against it`, `${SHORT}, or a Pact Magic slot`, { uses: 1, reset: "short" });
          if (level >= 10) {
            add("Great Old One", "Eldritch Hex", "Hex's target also has Disadvantage on saves with the chosen ability");
            fx.defenses.push("Thought Shield: thoughts can't be read; Resistance to Psychic damage, and whoever deals it to you takes the same");
          }
          if (level >= 14) add("Great Old One", "Create Thrall", `Summon Aberration without Concentration (1 minute), with ${level + modifiers.cha} Temporary HP; adds Hex damage`);
          break;
      }
      break;
    }
    case "wizard":
      if (sub === "evoker" && level >= 3) fx.anyCantripNotes.push("Potent Cantrip: half damage on a miss or a successful save");
      if (sub === "evoker" && level >= 10) fx.cantripBonus.push({ ability: "int", label: "Empowered Evocation", school: "Evocation" });
      break;
    case "barbarian": {
      const rages = column<number>("barbarian", "Rages", level) ?? 2;
      const damage = column<string>("barbarian", "Rage Damage", level) ?? "+2";
      const bonus = Number(damage.replace("+", ""));
      add("Barbarian", "Rage", `${rages} uses, ${damage} damage`, `${LONG}; regain 1 on a Short Rest`, { uses: rages, reset: "long", shortRegain: 1 });
      fx.attackNotes.push({ text: `While raging: ${damage} damage`, strength: true, unarmed: true });
      if (level >= 2) {
        fx.defenses.push("Danger Sense: Advantage on Dexterity saves unless Incapacitated");
        add("Barbarian", "Reckless Attack", "on your first attack roll of a turn: Advantage on Strength attacks until your next turn, but attacks against you have Advantage too");
      }
      if (level >= 3) add("Barbarian", "Primal Knowledge", `while raging, make Acrobatics, Intimidation, Perception, Stealth or Survival checks with Strength (${fmt(modifiers.str)})`);
      if (level >= 5) {
        fx.attacksPerAction = 2;
        fx.speedBonus += 10;
        fx.speedCondition = "noHeavyArmor";
      }
      if (level >= 7) {
        fx.initiativeAdvantage = true;
        add("Barbarian", "Instinctive Pounce", "when you enter your Rage, move up to half your Speed as part of the Bonus Action");
      }
      if (level >= 9) add("Barbarian", "Brutal Strike", `when you give up Reckless Attack's Advantage on a Strength attack: +${level >= 17 ? "2d10" : "1d10"} damage and ${level >= 17 ? "two effects" : "one effect"}: Forceful Blow (push 15 ft, follow at half Speed), Hamstring Blow (Speed −15 ft)${level >= 13 ? ", Staggering Blow (Disadvantage on its next save, no Opportunity Attacks), Sundering Blow (+5 to the next attack by someone else)" : ""}`);
      if (level >= 11) add("Barbarian", "Relentless Rage", `at 0 HP while raging: DC 10 Con save (+5 per use) to go to ${2 * level} HP`, "DC resets on a Short or Long Rest");
      if (level >= 15) add("Barbarian", "Persistent Rage", "regain all Rage uses when you roll Initiative; your Rage lasts 10 minutes without extending it", LONG, { uses: 1, reset: "long", onInitiative: { target: "Rage", upTo: "all", optional: true } });
      if (level >= 18) fx.defenses.push("Indomitable Might: use your Strength score if a Strength check or save totals less");
      const dc = 8 + modifiers.str + pb;
      switch (level >= 3 ? sub : undefined) {
        case "berserker":
          add("Berserker", "Frenzy", `+${bonus}d6 damage to the first target you hit with Reckless Attack while raging`);
          if (level >= 6) fx.defenses.push("Mindless Rage: Immunity to Charmed and Frightened while raging");
          if (level >= 10) add("Berserker", "Retaliation", "Reaction when a creature within 5 ft damages you: one melee attack against it");
          if (level >= 14) add("Berserker", "Intimidating Presence", `Wisdom save DC ${dc} or Frightened, 30 ft`, `${LONG}, or spend a Rage use`, { uses: 1, reset: "long" });
          break;
        case "wild-heart": {
          fx.spellGroups.push({ title: "Animal Speaker", ability: "wis", spells: ["beast-sense", "speak-with-animals"], note: "only as a Ritual" });
          if (level >= 10) fx.spellGroups.push({ title: "Nature Speaker", ability: "wis", spells: ["commune-with-nature"], note: "only as a Ritual" });
          add("Wild Heart", "Rage of the Wilds", "choose each time you rage. Bear: Resistance to all damage but Force, Necrotic, Psychic and Radiant. Eagle: Dash and Disengage with the Bonus Action. Wolf: allies have Advantage against enemies within 5 ft of you");
          if (level >= 14) add("Wild Heart", "Power of the Wilds", "choose each time you rage. Falcon: Fly Speed equal to your Speed without armor. Lion: enemies within 5 ft have Disadvantage against anyone but you. Ram: a melee hit knocks a Large or smaller creature Prone");
          const aspect = picksOf(input, "aspect-of-the-wilds")[0];
          if (aspect === "owl") fx.darkvisionOrPlus = 60;
          if (aspect === "panther") fx.movement.push("Climb Speed equal to your Speed (Panther)");
          if (aspect === "salmon") fx.movement.push("Swim Speed equal to your Speed (Salmon)");
          break;
        }
        case "world-tree":
          add("World Tree", "Vitality of the Tree", `${level} Temporary HP when you rage; give an ally ${bonus}d6 Temporary HP each turn`);
          if (level >= 6) add("World Tree", "Branches of the Tree", `Strength save DC ${dc} or pulled next to you (Reaction), and you can make its Speed 0 this turn`);
          if (level >= 10) add("World Tree", "Battering Roots", "on your turn, +10 ft reach with Heavy or Versatile Melee weapons, and a hit can also use Push or Topple");
          if (level >= 14) add("World Tree", "Travel Along the Tree", "when you rage and as a Bonus Action while raging: teleport 60 ft; once per Rage, 150 ft with up to six willing creatures within 10 ft");
          break;
        case "zealot": {
          add("Zealot", "Divine Fury", `+1d6+${Math.floor(level / 2)} Necrotic or Radiant to the first creature you hit each turn while raging`);
          const dice = level >= 17 ? 7 : level >= 12 ? 6 : level >= 6 ? 5 : 4;
          add("Zealot", "Warrior of the Gods", `${dice}d12 pool to heal yourself (Bonus Action)`, LONG, { uses: dice, reset: "long", pool: true });
          if (level >= 6) add("Zealot", "Fanatical Focus", `once per Rage: reroll a failed save with ${damage}`);
          if (level >= 10) add("Zealot", "Zealous Presence", "Advantage on attacks and saves for up to 10 allies", `${LONG}, or spend a Rage use`, { uses: 1, reset: "long" });
          if (level >= 14) add("Zealot", "Rage of the Gods", `when you rage, for 1 minute: Fly Speed equal to your Speed (hover); Resistance to Necrotic, Psychic and Radiant; Reaction and a Rage use: a creature within 30 ft that would drop to 0 HP has ${level} HP instead`, LONG, { uses: 1, reset: "long" });
          break;
        }
      }
      break;
    }
  }
  return fx;
}

