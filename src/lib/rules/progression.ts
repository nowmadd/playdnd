import type { ClassDef } from "./types";

// Class progression from level 1 to 20, from the SRD 5.2 class tables (CC-BY-4.0).
// Used by future leveling features; level 1 values must agree with classes.ts.
// This work includes material from the System Reference Document 5.2 ("SRD 5.2") by Wizards of the Coast LLC,
// available at https://www.dndbeyond.com/srd, licensed under CC-BY-4.0.

/** A list of 20 values, one per class level (index 0 = level 1). */
type ByLevel<T> = readonly T[];

/** Expand a compact "value from level" map into 20 values, e.g. { 1: 2, 3: 3 } → [2, 2, 3, ...]. */
function steps<T>(changes: Record<number, T>): ByLevel<T> {
  const out: T[] = [];
  let cur = changes[1];
  for (let lvl = 1; lvl <= 20; lvl++) {
    if (lvl in changes) cur = changes[lvl];
    out.push(cur);
  }
  return out;
}

/** Spell slots per spell level (index 0 = level 1 slots) for Bards, Clerics, Druids, Sorcerers and Wizards. */
export const FULL_CASTER_SLOTS: ByLevel<readonly number[]> = [
  [2],
  [3],
  [4, 2],
  [4, 3],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

/** Spell slots for Paladins and Rangers (they have slots from level 1 in the 2024 rules). */
export const HALF_CASTER_SLOTS: ByLevel<readonly number[]> = [
  [2],
  [2],
  [3],
  [3],
  [4, 2],
  [4, 2],
  [4, 3],
  [4, 3],
  [4, 3, 2],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2],
];

/** Warlock Pact Magic: number of slots and their level. All slots are the same level and return on a Short Rest. */
export const PACT_MAGIC: ByLevel<{ slots: number; slotLevel: number }> = [
  { slots: 1, slotLevel: 1 },
  { slots: 2, slotLevel: 1 },
  { slots: 2, slotLevel: 2 },
  { slots: 2, slotLevel: 2 },
  { slots: 2, slotLevel: 3 },
  { slots: 2, slotLevel: 3 },
  { slots: 2, slotLevel: 4 },
  { slots: 2, slotLevel: 4 },
  { slots: 2, slotLevel: 5 },
  { slots: 2, slotLevel: 5 },
  { slots: 3, slotLevel: 5 },
  { slots: 3, slotLevel: 5 },
  { slots: 3, slotLevel: 5 },
  { slots: 3, slotLevel: 5 },
  { slots: 3, slotLevel: 5 },
  { slots: 3, slotLevel: 5 },
  { slots: 4, slotLevel: 5 },
  { slots: 4, slotLevel: 5 },
  { slots: 4, slotLevel: 5 },
  { slots: 4, slotLevel: 5 },
];

export type CasterType = "full" | "half" | "pact" | "none";

export interface ClassProgression {
  caster: CasterType;
  /** Class features gained at each level ("Subclass feature" = a feature from the chosen subclass). */
  features: ByLevel<string[]>;
  /** The level the subclass is chosen (3 for every class in the 2024 rules). */
  subclassLevel: number;
  cantrips?: ByLevel<number>;
  preparedSpells?: ByLevel<number>;
  /** Extra class-specific columns, e.g. Rages, Sneak Attack, Sorcery Points. */
  columns: Record<string, ByLevel<number | string>>;
}

/** Ability Score Improvement levels (Fighters and Rogues get extra ones). */
export const ASI_LEVELS = [4, 8, 12, 16];
const ASI = "Ability Score Improvement";
const SUB = "Subclass feature";
const BOON = "Epic Boon";

/** Build the 20-level feature list from "level: features" pairs. */
function feats(map: Record<number, string>): ByLevel<string[]> {
  return Array.from({ length: 20 }, (_, i) => (map[i + 1] ? map[i + 1].split(", ") : []));
}

const FULL_CANTRIPS_3 = steps({ 1: 3, 4: 4, 10: 5 }); // Cleric, Wizard
const FULL_CANTRIPS_2 = steps({ 1: 2, 4: 3, 10: 4 }); // Bard, Druid
const FULL_PREPARED = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22];
const HALF_PREPARED = [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15];

export const PROGRESSION: Record<string, ClassProgression> = {
  barbarian: {
    caster: "none",
    subclassLevel: 3,
    features: feats({
      1: "Rage, Unarmored Defense, Weapon Mastery",
      2: "Danger Sense, Reckless Attack",
      3: "Barbarian Subclass, Primal Knowledge",
      4: ASI,
      5: "Extra Attack, Fast Movement",
      6: SUB,
      7: "Feral Instinct, Instinctive Pounce",
      8: ASI,
      9: "Brutal Strike",
      10: SUB,
      11: "Relentless Rage",
      12: ASI,
      13: "Improved Brutal Strike",
      14: SUB,
      15: "Persistent Rage",
      16: ASI,
      17: "Improved Brutal Strike",
      18: "Indomitable Might",
      19: BOON,
      20: "Primal Champion",
    }),
    columns: {
      Rages: steps({ 1: 2, 3: 3, 6: 4, 12: 5, 17: 6 }),
      "Rage Damage": steps({ 1: "+2", 9: "+3", 16: "+4" }),
      "Weapon Mastery": steps({ 1: 2, 4: 3, 10: 4 }),
    },
  },
  bard: {
    caster: "full",
    subclassLevel: 3,
    features: feats({
      1: "Bardic Inspiration, Spellcasting",
      2: "Expertise, Jack of All Trades",
      3: "Bard Subclass",
      4: ASI,
      5: "Font of Inspiration",
      6: SUB,
      7: "Countercharm",
      8: ASI,
      9: "Expertise",
      10: "Magical Secrets",
      12: ASI,
      14: SUB,
      16: ASI,
      18: "Superior Inspiration",
      19: BOON,
      20: "Words of Creation",
    }),
    cantrips: FULL_CANTRIPS_2,
    preparedSpells: FULL_PREPARED,
    columns: { "Bardic Die": steps({ 1: "d6", 5: "d8", 10: "d10", 15: "d12" }) },
  },
  cleric: {
    caster: "full",
    subclassLevel: 3,
    features: feats({
      1: "Spellcasting, Divine Order",
      2: "Channel Divinity",
      3: "Cleric Subclass",
      4: ASI,
      5: "Sear Undead",
      6: SUB,
      7: "Blessed Strikes",
      8: ASI,
      10: "Divine Intervention",
      12: ASI,
      14: "Improved Blessed Strikes",
      16: ASI,
      17: SUB,
      19: BOON,
      20: "Greater Divine Intervention",
    }),
    cantrips: FULL_CANTRIPS_3,
    preparedSpells: FULL_PREPARED,
    columns: { "Channel Divinity": steps({ 1: 0, 2: 2, 6: 3, 18: 4 }) },
  },
  druid: {
    caster: "full",
    subclassLevel: 3,
    features: feats({
      1: "Spellcasting, Druidic, Primal Order",
      2: "Wild Shape, Wild Companion",
      3: "Druid Subclass",
      4: ASI,
      5: "Wild Resurgence",
      6: SUB,
      7: "Elemental Fury",
      8: ASI,
      10: SUB,
      12: ASI,
      14: SUB,
      15: "Improved Elemental Fury",
      16: ASI,
      18: "Beast Spells",
      19: BOON,
      20: "Archdruid",
    }),
    cantrips: FULL_CANTRIPS_2,
    preparedSpells: FULL_PREPARED,
    columns: { "Wild Shape": steps({ 1: 0, 2: 2, 6: 3, 17: 4 }) },
  },
  fighter: {
    caster: "none",
    subclassLevel: 3,
    features: feats({
      1: "Fighting Style, Second Wind, Weapon Mastery",
      2: "Action Surge (one use), Tactical Mind",
      3: "Fighter Subclass",
      4: ASI,
      5: "Extra Attack, Tactical Shift",
      6: ASI,
      7: SUB,
      8: ASI,
      9: "Indomitable (one use), Tactical Master",
      10: SUB,
      11: "Two Extra Attacks",
      12: ASI,
      13: "Indomitable (two uses), Studied Attacks",
      14: ASI,
      15: SUB,
      16: ASI,
      17: "Action Surge (two uses), Indomitable (three uses)",
      18: SUB,
      19: BOON,
      20: "Three Extra Attacks",
    }),
    columns: {
      "Second Wind": steps({ 1: 2, 4: 3, 10: 4 }),
      "Weapon Mastery": steps({ 1: 3, 4: 4, 10: 5, 16: 6 }),
    },
  },
  monk: {
    caster: "none",
    subclassLevel: 3,
    features: feats({
      1: "Martial Arts, Unarmored Defense",
      2: "Monk's Focus, Unarmored Movement, Uncanny Metabolism",
      3: "Deflect Attacks, Monk Subclass",
      4: "Ability Score Improvement, Slow Fall",
      5: "Extra Attack, Stunning Strike",
      6: "Empowered Strikes, Subclass feature",
      7: "Evasion",
      8: ASI,
      9: "Acrobatic Movement",
      10: "Heightened Focus, Self-Restoration",
      11: SUB,
      12: ASI,
      13: "Deflect Energy",
      14: "Disciplined Survivor",
      15: "Perfect Focus",
      16: ASI,
      17: SUB,
      18: "Superior Defense",
      19: BOON,
      20: "Body and Mind",
    }),
    columns: {
      "Martial Arts": steps({ 1: "1d6", 5: "1d8", 11: "1d10", 17: "1d12" }),
      "Focus Points": Array.from({ length: 20 }, (_, i) => (i === 0 ? 0 : i + 1)),
      "Unarmored Movement": steps({ 1: 0, 2: 10, 6: 15, 10: 20, 14: 25, 18: 30 }),
    },
  },
  paladin: {
    caster: "half",
    subclassLevel: 3,
    features: feats({
      1: "Lay On Hands, Spellcasting, Weapon Mastery",
      2: "Fighting Style, Paladin's Smite",
      3: "Channel Divinity, Paladin Subclass",
      4: ASI,
      5: "Extra Attack, Faithful Steed",
      6: "Aura of Protection",
      7: SUB,
      8: ASI,
      9: "Abjure Foes",
      10: "Aura of Courage",
      11: "Radiant Strikes",
      12: ASI,
      14: "Restoring Touch",
      15: SUB,
      16: ASI,
      18: "Aura Expansion",
      19: BOON,
      20: SUB,
    }),
    preparedSpells: HALF_PREPARED,
    columns: { "Channel Divinity": steps({ 1: 0, 3: 2, 11: 3 }), "Lay On Hands pool": Array.from({ length: 20 }, (_, i) => 5 * (i + 1)) },
  },
  ranger: {
    caster: "half",
    subclassLevel: 3,
    features: feats({
      1: "Spellcasting, Favored Enemy, Weapon Mastery",
      2: "Deft Explorer, Fighting Style",
      3: "Ranger Subclass",
      4: ASI,
      5: "Extra Attack",
      6: "Roving",
      7: SUB,
      8: ASI,
      9: "Expertise",
      10: "Tireless",
      11: SUB,
      12: ASI,
      13: "Relentless Hunter",
      14: "Nature's Veil",
      15: SUB,
      16: ASI,
      17: "Precise Hunter",
      18: "Feral Senses",
      19: BOON,
      20: "Foe Slayer",
    }),
    preparedSpells: HALF_PREPARED,
    columns: { "Favored Enemy": steps({ 1: 2, 5: 3, 9: 4, 13: 5, 17: 6 }) },
  },
  rogue: {
    caster: "none",
    subclassLevel: 3,
    features: feats({
      1: "Expertise, Sneak Attack, Thieves' Cant, Weapon Mastery",
      2: "Cunning Action",
      3: "Rogue Subclass, Steady Aim",
      4: ASI,
      5: "Cunning Strike, Uncanny Dodge",
      6: "Expertise",
      7: "Evasion, Reliable Talent",
      8: ASI,
      9: SUB,
      10: ASI,
      11: "Improved Cunning Strike",
      12: ASI,
      13: SUB,
      14: "Devious Strikes",
      15: "Slippery Mind",
      16: ASI,
      17: SUB,
      18: "Elusive",
      19: BOON,
      20: "Stroke of Luck",
    }),
    columns: { "Sneak Attack": Array.from({ length: 20 }, (_, i) => `${Math.ceil((i + 1) / 2)}d6`) },
  },
  sorcerer: {
    caster: "full",
    subclassLevel: 3,
    features: feats({
      1: "Spellcasting, Innate Sorcery",
      2: "Font of Magic, Metamagic",
      3: "Sorcerer Subclass",
      4: ASI,
      5: "Sorcerous Restoration",
      6: SUB,
      7: "Sorcery Incarnate",
      8: ASI,
      10: "Metamagic",
      12: ASI,
      14: SUB,
      16: ASI,
      17: "Metamagic",
      18: SUB,
      19: BOON,
      20: "Arcane Apotheosis",
    }),
    cantrips: steps({ 1: 4, 4: 5, 10: 6 }),
    preparedSpells: [2, 4, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22],
    columns: { "Sorcery Points": Array.from({ length: 20 }, (_, i) => (i === 0 ? 0 : i + 1)) },
  },
  warlock: {
    caster: "pact",
    subclassLevel: 3,
    features: feats({
      1: "Eldritch Invocations, Pact Magic",
      2: "Magical Cunning",
      3: "Warlock Subclass",
      4: ASI,
      6: SUB,
      8: ASI,
      9: "Contact Patron",
      10: SUB,
      11: "Mystic Arcanum (level 6 spell)",
      12: ASI,
      13: "Mystic Arcanum (level 7 spell)",
      14: SUB,
      15: "Mystic Arcanum (level 8 spell)",
      16: ASI,
      17: "Mystic Arcanum (level 9 spell)",
      19: BOON,
      20: "Eldritch Master",
    }),
    cantrips: steps({ 1: 2, 4: 3, 10: 4 }),
    preparedSpells: [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15],
    columns: { "Eldritch Invocations": steps({ 1: 1, 2: 3, 5: 5, 7: 6, 9: 7, 12: 8, 15: 9, 18: 10 }) },
  },
  wizard: {
    caster: "full",
    subclassLevel: 3,
    features: feats({
      1: "Spellcasting, Ritual Adept, Arcane Recovery",
      2: "Scholar",
      3: "Wizard Subclass",
      4: ASI,
      5: "Memorize Spell",
      6: SUB,
      8: ASI,
      10: SUB,
      12: ASI,
      14: SUB,
      16: ASI,
      18: "Spell Mastery",
      19: BOON,
      20: "Signature Spells",
    }),
    cantrips: FULL_CANTRIPS_3,
    preparedSpells: [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25],
    columns: {},
  },
};

/** Spell slots for a single-class character: [{ level, count, pact? }]. */
export function spellSlotsAt(classId: string, level: number): { level: number; count: number; pact?: boolean }[] {
  if (SUBCLASS_CASTING[classId]) return THIRD_CASTER_SLOTS[Math.min(20, Math.max(1, level)) - 1].map((count, l) => ({ level: l + 1, count }));
  const prog = PROGRESSION[classId];
  if (!prog || prog.caster === "none") return [];
  const i = Math.min(20, Math.max(1, level)) - 1;
  if (prog.caster === "pact") return [{ level: PACT_MAGIC[i].slotLevel, count: PACT_MAGIC[i].slots, pact: true }];
  const table = prog.caster === "full" ? FULL_CASTER_SLOTS : HALF_CASTER_SLOTS;
  return table[i].map((count, l) => ({ level: l + 1, count }));
}

/** Spell slots per spell level for Eldritch Knights and Arcane Tricksters (2024 Player's Handbook tables). */
const THIRD_CASTER_SLOTS: ByLevel<readonly number[]> = [
  [], [], [2], [3], [3], [3], [4, 2], [4, 2], [4, 2], [4, 3],
  [4, 3], [4, 3], [4, 3, 2], [4, 3, 2], [4, 3, 2], [4, 3, 3], [4, 3, 3], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 1],
];

/** A subclass that casts spells (Eldritch Knight, Arcane Trickster), keyed "class:subclass". */
export interface SubclassCasting {
  casting: NonNullable<ClassDef["spellcasting"]>;
  /** Cantrips known per class level. */
  cantrips: ByLevel<number>;
  preparedSpells: ByLevel<number>;
}

const THIRD_PREPARED = [0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13];

export const SUBCLASS_CASTING: Record<string, SubclassCasting> = {
  "fighter:eldritch-knight": {
    casting: { ability: "int", list: "Wizard", cantrips: 2, prepared: 3 },
    cantrips: steps({ 1: 0, 3: 2, 10: 3 }),
    preparedSpells: THIRD_PREPARED,
  },
  // Mage Hand is the subclass's free cantrip (Subclass.freeCantrip), on top of these.
  "rogue:arcane-trickster": {
    casting: { ability: "int", list: "Wizard", cantrips: 2, prepared: 3 },
    cantrips: steps({ 1: 0, 3: 2, 10: 3 }),
    preparedSpells: THIRD_PREPARED,
  },
};

/**
 * Multiclass spell slots (2024 rules): add all Bard, Cleric, Druid, Sorcerer and Wizard levels,
 * half of Paladin and Ranger levels (rounded up) and a third of Eldritch Knight or Arcane Trickster
 * levels (rounded down), then read the full-caster table at that level. Keys are casting keys.
 * Warlock Pact Magic slots are kept separate.
 */
export function multiclassCasterLevel(levels: Record<string, number>): number {
  let total = 0;
  for (const [id, lvl] of Object.entries(levels)) {
    // Eldritch Knight and Arcane Trickster (keyed "class:subclass"): a third of the class's levels, rounded down.
    if (SUBCLASS_CASTING[id]) total += Math.floor(lvl / 3);
    const caster = PROGRESSION[id]?.caster;
    if (caster === "full") total += lvl;
    else if (caster === "half") total += Math.ceil(lvl / 2);
  }
  return total;
}

/** XP needed to reach each level (index 0 = level 1). */
export const XP_FOR_LEVEL = [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000];

export function levelForXp(xp: number): number {
  let level = 1;
  for (let i = 0; i < XP_FOR_LEVEL.length; i++) if (xp >= XP_FOR_LEVEL[i]) level = i + 1;
  return level;
}

/**
 * What a class gives when it's taken as a second (or later) class, from each class's "As a Multiclass
 * Character" list: its Hit Point Die and level 1 features, plus only these traits. Saving throw
 * proficiencies never come from a later class.
 */
export const MULTICLASS_TRAITS: Record<string, { armor: string[]; weapons: string[]; skill?: "any" | "class"; tools?: string[]; instrument?: boolean }> = {
  barbarian: { armor: ["Shields"], weapons: ["Martial"] },
  bard: { armor: ["Light"], weapons: [], skill: "any", instrument: true },
  cleric: { armor: ["Light", "Medium", "Shields"], weapons: [] },
  druid: { armor: ["Light", "Shields"], weapons: [] },
  fighter: { armor: ["Light", "Medium", "Shields"], weapons: ["Martial"] },
  monk: { armor: [], weapons: [] },
  paladin: { armor: ["Light", "Medium", "Shields"], weapons: ["Martial"] },
  ranger: { armor: ["Light", "Medium", "Shields"], weapons: ["Martial"], skill: "class" },
  rogue: { armor: ["Light"], weapons: [], skill: "class", tools: ["Thieves' Tools"] },
  sorcerer: { armor: [], weapons: [] },
  warlock: { armor: ["Light"], weapons: [] },
  wizard: { armor: [], weapons: [] },
};

/** Multiclass spell slots: the full-caster table read at the combined caster level. */
export function multiclassSlots(casterLevel: number): { level: number; count: number }[] {
  if (casterLevel < 1) return [];
  return FULL_CASTER_SLOTS[Math.min(20, casterLevel) - 1].map((count, l) => ({ level: l + 1, count }));
}

/**
 * Primary abilities, which multiclassing needs at 13 or higher (in both the old and the new class).
 * "all" means every listed ability is needed; "any" means one of them is enough (Fighter: Str or Dex).
 */
export const PRIMARY_ABILITIES: Record<string, { abilities: ("str" | "dex" | "con" | "int" | "wis" | "cha")[]; need: "all" | "any" }> = {
  barbarian: { abilities: ["str"], need: "all" },
  bard: { abilities: ["cha"], need: "all" },
  cleric: { abilities: ["wis"], need: "all" },
  druid: { abilities: ["wis"], need: "all" },
  fighter: { abilities: ["str", "dex"], need: "any" },
  monk: { abilities: ["dex", "wis"], need: "all" },
  paladin: { abilities: ["str", "cha"], need: "all" },
  ranger: { abilities: ["dex", "wis"], need: "all" },
  rogue: { abilities: ["dex"], need: "all" },
  sorcerer: { abilities: ["cha"], need: "all" },
  warlock: { abilities: ["cha"], need: "all" },
  wizard: { abilities: ["int"], need: "all" },
};
