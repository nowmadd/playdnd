import {
  ABILITIES,
  CLASS_CHOICES,
  CLASS_CHOICE_INFO,
  RARE_LANGUAGES,
  TOOLS,
  TOOLS_BY_KIND,
  TOOL_KIND_NAMES,
  WEAPONS,
  isProficientWith,
  type Weapon,
  getSpell,
  type MagicInitiateList,
  type SpellListName,
  EXTRA_LANGUAGE_COUNT,
  SKILLS,
  SKILL_INFO,
  STANDARD_LANGUAGES,
  getBackground,
  getClass,
  getFeat,
  getSpecies,
  CLASS_EQUIPMENT,
  CANTRIP_ATTACKS,
  cantripDiceCount,
  spellSlotsAt,
  BACKGROUND_GOLD,
  CRAFTER_DISCOUNT,
  getArmor,
  getWeapon,
  getGear,
  parseItem,
  type Armor,
  type ParsedItem,
  type Ability,
  type AbilityScores,
  type Skill,
  type LevelFeat,
  MULTICLASS_TRAITS,
  multiclassCasterLevel,
  multiclassSlots,
  getSubclass,
} from "../rules";
import type { CharacterInput } from "./schema";
import {
  allLevelsOf,
  applyFeatScores,
  classViews,
  hpFromLevels,
  lessonPicks,
  levelFeats,
  levelMagicInitiate,
  picksOf,
  primaryClass,
  signatureSpellsOf,
  spellMasteryOf,
  subclassOf,
  type EffectiveInput,
} from "./advancement";
import { classEffects, classScoreBonus, type ClassEffects } from "./classEffects";
import { FEAT_TOOLS, featEffects } from "./featEffects";
import { gearOf, left, magicActive, unitWeight, type Item } from "./items";
import { alwaysPrepared, castingFor, castingKey } from "./prepare";
import { abilityModifier, isValidManual, isValidPointBuy, isValidRolled, isValidStandardArray } from "./scores";

export const MAX_SCORE = 20;
export const STEPS = ["class", "background", "species", "abilities", "skills", "spells", "equipment", "details"] as const;
export type Step = (typeof STEPS)[number];

export interface RuleError {
  step: Step;
  message: string;
}

/** Base scores plus the background's +2/+1 or +1/+1/+1 bonus. */
export function finalScores(input: Pick<CharacterInput, "baseScores" | "backgroundBonus" | "backgroundId">): AbilityScores {
  const scores = { ...input.baseScores };
  const bg = getBackground(input.backgroundId);
  if (!bg) return scores;
  const bonus = input.backgroundBonus;
  if (bonus.mode === "1-1-1") {
    for (const a of bg.abilities) scores[a] += 1;
  } else {
    scores[bonus.plus2] += 2;
    scores[bonus.plus1] += 1;
  }
  return scores;
}

/** Skills granted automatically (not chosen): currently just the background's. */
export function grantedSkills(backgroundId: string): Skill[] {
  return getBackground(backgroundId)?.skills ?? [];
}

/** Every skill the character is proficient in. */
export function proficientSkills(input: CharacterInput): Set<Skill> {
  // Boon of Skill: proficiency in every skill.
  if (levelFeats(input as EffectiveInput).some((f) => f.pick.id === "boon-of-skill")) return new Set(SKILLS);
  return new Set([
    ...grantedSkills(input.backgroundId),
    ...input.classSkills,
    ...input.speciesSkills,
    ...input.featSkills,
  ]);
}

/** All feats the character has: background, Human Versatile, then those taken at later levels. */
export function featIds(input: Pick<EffectiveInput, "backgroundId" | "bonusFeat" | "advanced" | "classChoices">): string[] {
  const ids: string[] = [];
  const bg = getBackground(input.backgroundId);
  if (bg) ids.push(bg.originFeat);
  if (input.bonusFeat) ids.push(input.bonusFeat);
  for (const f of levelFeats(input)) ids.push(f.pick.id);
  // Lessons of the First Ones (a Warlock Invocation) gives an Origin feat.
  for (const f of lessonPicks(input)) ids.push(f.id);
  return ids;
}

/**
 * Fighting Styles the character has: the level 1 pick (or what replaced it), styles from class choices
 * (a Champion's Additional Fighting Style, a Paladin's or Ranger's), and Fighting Style feats.
 */
export function fightingStyles(input: EffectiveInput): Set<string> {
  const out = new Set<string>();
  const defs = classIdsOf(input).flatMap((id) => CLASS_CHOICES[id] ?? []).filter((c) => c.fightingStyle);
  for (const def of defs) for (const id of picksOf(input, def.id, def.start ? [input.classChoices?.[def.start]].filter((x): x is string => !!x) : [])) out.add(id);
  if (!defs.some((d) => d.start === "fightingStyle") && input.classChoices?.fightingStyle) out.add(input.classChoices.fightingStyle);
  for (const f of levelFeats(input)) if ((getFeat(f.pick.id) as LevelFeat | undefined)?.category === "fightingStyle") out.add(f.pick.id);
  return out;
}

/** Every class the character has, the level 1 class first. */
export const classIdsOf = (input: Pick<EffectiveInput, "classId" | "advanced">): string[] =>
  [...new Set([primaryClass(input), input.classId, ...allLevelsOf(input).map((l) => l.classId)])];

/** Feats taken when leveling up. */
const levelFeatIds = (input: Pick<EffectiveInput, "advanced">) => levelFeats(input).map((f) => f.pick.id);

/** Skills the Skilled feat grants: 3 per copy of the feat. */
export function featSkillCount(input: Pick<CharacterInput, "backgroundId" | "bonusFeat" | "classChoices">): number {
  return featIds(input).filter((id) => id === "skilled").length * 3;
}

export interface ToolSlot {
  key: string;
  label: string;
  count: number;
  options: string[];
}

/** Every tool choice the character must make: background, class and feats. */
export function toolSlots(input: Pick<CharacterInput, "classId" | "backgroundId" | "bonusFeat" | "classChoices">): ToolSlot[] {
  const slots: ToolSlot[] = [];
  const bg = getBackground(input.backgroundId);
  if (bg?.toolChoice) {
    slots.push({ key: "background", label: `${bg.name}: one ${TOOL_KIND_NAMES[bg.toolChoice]}`, count: 1, options: TOOLS_BY_KIND[bg.toolChoice] });
  }
  const cls = getClass(input.classId);
  if (cls?.toolChoice) {
    const { count, kinds } = cls.toolChoice;
    const names = kinds.map((k) => TOOL_KIND_NAMES[k]).join(" or ");
    slots.push({ key: "class", label: `${cls.name}: ${count} ${names}${count > 1 ? "s" : ""}`, count, options: kinds.flatMap((k) => TOOLS_BY_KIND[k]) });
  }
  for (const id of new Set(featIds(input))) {
    const feat = getFeat(id);
    if (feat?.toolChoice) {
      slots.push({ key: `feat:${id}`, label: `${feat.name}: ${feat.toolChoice.count} ${TOOL_KIND_NAMES[feat.toolChoice.kind]}s`, count: feat.toolChoice.count, options: feat.toolChoice.from ?? TOOLS_BY_KIND[feat.toolChoice.kind] });
    }
  }
  return slots;
}

/** Weapons the class can pick for Weapon Mastery (ones it's proficient with; Barbarians: melee only). */
export function weaponMasteryOptions(input: Pick<EffectiveInput, "classId" | "classChoices" | "advanced">): Weapon[] {
  const ids = classIdsOf(input);
  const masters = ids.flatMap((id) => getClass(id)?.weaponMastery ?? []);
  if (!masters.length) return [];
  const profs = [...(getClass(primaryClass(input))?.weapons ?? []), ...ids.slice(1).flatMap((id) => MULTICLASS_TRAITS[id]?.weapons ?? [])];
  if (input.classChoices?.divineOrder === "protector" || input.classChoices?.primalOrder === "warden") profs.push("Martial");
  const meleeOnly = masters.every((m) => m.meleeOnly);
  return WEAPONS.filter((w) => isProficientWith(profs, w) && (!meleeOnly || w.kind === "Melee"));
}

/** Languages chosen besides Common: 2, plus the Rogue's extra one. */
export function languageCount(input: Pick<CharacterInput, "classId">): number {
  return EXTRA_LANGUAGE_COUNT + (getClass(input.classId)?.bonusLanguages ?? 0);
}

/** Cantrips a class knows at level 1, including the extra one from Thaumaturge or Magician. */
export function cantripCount(input: Pick<CharacterInput, "classId" | "classChoices">): number {
  const cls = getClass(input.classId);
  if (!cls?.spellcasting) return 0;
  const extra = input.classChoices?.divineOrder === "thaumaturge" || input.classChoices?.primalOrder === "magician" ? 1 : 0;
  return cls.spellcasting.cantrips + extra;
}

export type MagicInitiateSource = { key: string; list: MagicInitiateList; label: string };

/** Each Magic Initiate feat the character has, with the spell list it uses. */
export function magicInitiateSources(input: Pick<EffectiveInput, "backgroundId" | "bonusFeat" | "bonusFeatList" | "advanced" | "classChoices">): MagicInitiateSource[] {
  const out: MagicInitiateSource[] = [];
  const bg = getBackground(input.backgroundId);
  if (bg?.originFeat === "magic-initiate" && bg.magicInitiateList) {
    out.push({ key: "background", list: bg.magicInitiateList, label: `${bg.name} background` });
  }
  if (input.bonusFeat === "magic-initiate" && input.bonusFeatList) {
    out.push({ key: "bonus", list: input.bonusFeatList, label: "Versatile" });
  }
  out.push(...levelMagicInitiate(input));
  return out;
}

/** Check that `ids` are `count` different spells of `level` from `list`. */
function checkSpellPicks(ids: string[], count: number, list: SpellListName, level: number, what: string): string | null {
  if (ids.length !== count) return `Choose ${count} ${what}.`;
  if (new Set(ids).size !== ids.length) return `Each of your ${what} must be different.`;
  if (ids.some((id) => { const sp = getSpell(id); return !sp || sp.level !== level || !sp.classes.includes(list); })) {
    return `Some of your ${what} aren't on the ${list} list.`;
  }
  return null;
}

/** Check a character against the 2024 creation rules. Returns an empty list when valid. */
export function validateCharacter(input: CharacterInput): RuleError[] {
  const errors: RuleError[] = [];
  const err = (step: Step, message: string) => errors.push({ step, message });

  // Class
  const cls = getClass(input.classId);
  if (!cls) {
    err("class", "Choose a class.");
  } else {
    const { count, from } = cls.skillChoices;
    if (input.classSkills.length !== count) err("skills", `Choose ${count} class skills.`);
    if (from !== "any" && input.classSkills.some((s) => !from.includes(s))) {
      err("skills", `A chosen skill is not on the ${cls.name} skill list.`);
    }
    for (const kind of cls.level1Choices ?? []) {
      const info = CLASS_CHOICE_INFO[kind];
      if (!info.options.some((o) => o.id === input.classChoices?.[kind])) err("class", `Choose a ${info.label}.`);
    }
    const masteries = input.weaponMasteries ?? [];
    if (cls.weaponMastery) {
      const allowed = new Set(weaponMasteryOptions(input).map((w) => w.id));
      if (masteries.length !== cls.weaponMastery.count) err("class", `Choose ${cls.weaponMastery.count} weapons for Weapon Mastery.`);
      else if (new Set(masteries).size !== masteries.length || masteries.some((id) => !allowed.has(id))) {
        err("class", "Weapon Mastery must be different weapons you're proficient with.");
      }
    } else if (masteries.length) {
      err("class", `${cls.name}s don't have Weapon Mastery at level 1.`);
    }
  }

  // Background
  const bg = getBackground(input.backgroundId);
  if (!bg) {
    err("background", "Choose a background.");
  } else {
    const b = input.backgroundBonus;
    if (b.mode === "2-1") {
      if (b.plus2 === b.plus1) err("background", "The +2 and +1 must go to different abilities.");
      if (!bg.abilities.includes(b.plus2) || !bg.abilities.includes(b.plus1)) {
        err("background", `${bg.name} can only raise ${bg.abilities.map((a) => a.toUpperCase()).join(", ")}.`);
      }
    }
  }

  // Species
  const sp = getSpecies(input.speciesId);
  if (!sp) {
    err("species", "Choose a species.");
  } else {
    if (sp.option && !sp.option.choices.some((c) => c.id === input.speciesOption)) {
      err("species", `Choose a ${sp.option.label}.`);
    }
    if (!sp.sizes.includes(input.size)) err("species", `${sp.name} can't be ${input.size}.`);
    if (sp.spellAbilityChoice && !input.speciesSpellAbility) {
      err("species", `Choose the spellcasting ability for your ${sp.option?.label ?? sp.name} spells.`);
    }
    const expected = (sp.skillChoiceFrom ? 1 : 0) + (sp.bonusSkillChoices ?? 0);
    if (input.speciesSkills.length !== expected) {
      err("skills", expected ? `Choose ${expected} skill${expected > 1 ? "s" : ""} from your species.` : "This species grants no skill choice.");
    }
    if (sp.skillChoiceFrom && !sp.bonusSkillChoices && input.speciesSkills.some((s) => !sp.skillChoiceFrom!.includes(s))) {
      err("skills", "Keen Senses must be Insight, Perception or Survival.");
    }
    if (sp.bonusOriginFeat) {
      const feat = getFeat(input.bonusFeat ?? "");
      if (!feat) err("species", "Choose an Origin feat (Versatile).");
      else if (bg && feat.id === bg.originFeat && !feat.repeatable) {
        err("species", `You already have ${feat.name} from your background.`);
      }
    } else if (input.bonusFeat) {
      err("species", "Only Humans gain a bonus Origin feat.");
    }
    if (input.bonusFeat === "magic-initiate") {
      if (!input.bonusFeatList) err("species", "Choose a spell list for Magic Initiate.");
      else if (bg?.magicInitiateList === input.bonusFeatList) {
        err("species", `Your background already gives Magic Initiate (${bg.magicInitiateList}). Pick a different spell list.`);
      }
    }
  }

  // Skilled: each pick is a skill or a tool.
  const skilledCount = featSkillCount(input);
  const featTools = input.featTools ?? [];
  if (input.featSkills.length + featTools.length !== skilledCount) {
    err("skills", skilledCount ? `Choose ${skilledCount} skills or tools for the Skilled feat.` : "Feat skills only come from the Skilled feat.");
  }
  if (featTools.some((t) => !TOOLS.includes(t)) || new Set(featTools).size !== featTools.length) {
    err("skills", "Skilled tool picks must be different tools.");
  }

  // Tool choices from background, class and feats.
  for (const slot of toolSlots(input)) {
    const picked = input.toolChoices?.[slot.key] ?? [];
    if (picked.length !== slot.count || new Set(picked).size !== picked.length || picked.some((t) => !slot.options.includes(t))) {
      err("skills", `Choose ${slot.label}.`);
    }
  }

  // Skills must not overlap: you can't pick a proficiency you already have.
  const all = [...grantedSkills(input.backgroundId), ...input.classSkills, ...input.speciesSkills, ...input.featSkills];
  if (new Set(all).size !== all.length) err("skills", "Each skill can only be chosen once. Pick a different skill for any duplicates.");
  if (all.some((s) => !(SKILLS as readonly string[]).includes(s))) err("skills", "Unknown skill.");

  const expertise = input.expertise ?? [];
  const expertiseCount = cls?.expertise ?? 0;
  if (expertise.length !== expertiseCount) {
    err("skills", expertiseCount ? `Choose ${expertiseCount} skills for Expertise.` : "Only Rogues gain Expertise at level 1.");
  }
  if (new Set(expertise).size !== expertise.length || expertise.some((s) => !all.includes(s))) {
    err("skills", "Expertise must go to different skills you're proficient in.");
  }

  // Spells
  const casting = cls?.spellcasting;
  const picks = input.spells ?? { cantrips: [], prepared: [] };
  if (casting) {
    const e1 = checkSpellPicks(picks.cantrips, cantripCount(input), casting.list, 0, "cantrips");
    if (e1) err("spells", e1);
    if (casting.spellbook) {
      const book = picks.spellbook ?? [];
      const e2 = checkSpellPicks(book, casting.spellbook, casting.list, 1, "spellbook spells");
      if (e2) err("spells", e2);
      if (picks.prepared.length !== casting.prepared) err("spells", `Prepare ${casting.prepared} spells from your spellbook.`);
      else if (picks.prepared.some((id) => !book.includes(id)) || new Set(picks.prepared).size !== picks.prepared.length) {
        err("spells", "Prepared spells must be different spells from your spellbook.");
      }
    } else {
      const e2 = checkSpellPicks(picks.prepared, casting.prepared, casting.list, 1, "level 1 spells");
      if (e2) err("spells", e2);
    }
  } else if (picks.cantrips.length || picks.prepared.length) {
    err("spells", "This class doesn't cast spells at level 1.");
  }
  for (const src of magicInitiateSources(input)) {
    const pick = input.magicInitiate?.[src.key] ?? { cantrips: [] };
    const e1 = checkSpellPicks(pick.cantrips, 2, src.list, 0, `Magic Initiate (${src.list}) cantrips`);
    if (e1) err("spells", e1);
    const e2 = checkSpellPicks(pick.spell ? [pick.spell] : [], 1, src.list, 1, `Magic Initiate (${src.list}) level 1 spell`);
    if (e2) err("spells", e2.replace("Choose 1", "Choose a").replace("spells.", "spell."));
    if (!pick.ability) err("spells", `Choose the spellcasting ability for Magic Initiate (${src.list}).`);
  }
  if (input.classChoices?.invocation === "pact-of-the-tome") {
    const tome = input.tomeSpells ?? { cantrips: [], rituals: [] };
    if (tome.cantrips.length !== 3 || new Set(tome.cantrips).size !== 3 || tome.cantrips.some((id) => getSpell(id)?.level !== 0)) {
      err("spells", "Choose 3 different cantrips for your Book of Shadows.");
    }
    if (tome.rituals.length !== 2 || new Set(tome.rituals).size !== 2 || tome.rituals.some((id) => { const sp = getSpell(id); return sp?.level !== 1 || !sp.ritual; })) {
      err("spells", "Choose 2 different level 1 Ritual spells for your Book of Shadows.");
    }
  }

  // Ability scores
  const validMethod =
    input.scoreMethod === "standard" ? isValidStandardArray(input.baseScores)
    : input.scoreMethod === "pointBuy" ? isValidPointBuy(input.baseScores)
    : input.scoreMethod === "manual" ? isValidManual(input.baseScores)
    : isValidRolled(input.baseScores);
  if (!validMethod) {
    const msg = {
      standard: "Assign each Standard Array value (15, 14, 13, 12, 10, 8) exactly once.",
      pointBuy: "Point buy scores must be 8–15 and cost at most 27 points.",
      roll: "Rolled scores must be between 3 and 18.",
      manual: "Enter every score as a whole number from 1 to 20.",
    }[input.scoreMethod];
    err("abilities", msg);
  }
  if (bg) {
    const final = finalScores(input);
    if (ABILITIES.some((a) => final[a] > MAX_SCORE)) err("abilities", `No score can go above ${MAX_SCORE}.`);
  }

  // Details
  if (!input.name.trim()) err("details", "Give your character a name.");
  const kits = CLASS_EQUIPMENT[input.classId];
  if (!input.equipment) err("equipment", "Choose your starting equipment.");
  else if (kits && !kits[input.equipment.classKit]) err("equipment", "Choose one of your class's equipment options.");
  if (input.equipment) {
    for (const p of input.equipment.purchases ?? []) {
      if (p.id && !getGear(p.id)) err("equipment", `Unknown item: ${p.name}.`);
    }
    if (goldSpent(input) > startingGold(input) + 1e-9) err("equipment", "You can't spend more gold than you have.");
  }

  const langCount = languageCount(input);
  const standard = STANDARD_LANGUAGES as readonly string[];
  const rare = RARE_LANGUAGES as readonly string[];
  if (input.languages.length !== langCount) err("details", `Choose ${langCount} languages besides Common.`);
  if (new Set(input.languages).size !== input.languages.length) err("details", "Choose different languages.");
  if (input.languages.some((l) => !standard.includes(l) && !rare.includes(l))) err("details", "Unknown language.");
  // Only a Rogue's extra language (from Thieves' Cant) may be a rare one.
  if (input.languages.filter((l) => rare.includes(l)).length > (cls?.bonusLanguages ?? 0)) {
    err("details", cls?.bonusLanguages ? "Only one of your languages can be a rare language." : "Choose from the standard languages.");
  }

  return errors;
}

export interface DerivedStats {
  /** Character level. */
  level: number;
  /** Each class with its level, the level 1 class first. */
  classes: { classId: string; name: string; level: number; subclass?: string }[];
  /** Climb, Swim and Fly speeds from features. */
  movement: string[];
  /** Advantage on Initiative from a feature (Feral Instinct…), before conditions. */
  initiativeAdvantage: boolean;
  /** Attacks per Attack action (Extra Attack). */
  attacksPerAction: number;
  scores: AbilityScores;
  modifiers: AbilityScores;
  proficiencyBonus: number;
  maxHp: number;
  armorClass: number;
  armorClassNote: string;
  /** What each number is made of (the tooltips on the sheet). */
  breakdown: Breakdown;
  /** Warnings and reminders about worn armor (training, Stealth, Strength, Mage Armor). */
  armorNotes: string[];
  /** Disadvantage from worn armor: on every Strength and Dexterity D20 Test (and no spellcasting) without training, or on Stealth. */
  armorPenalty: { untrained: boolean; stealth: boolean };
  attacks: Attack[];
  /** Damage resistances, Advantage on saves and similar protections from species, feats and invocations. */
  defenses: string[];
  /** Darkvision, Blindsight and other senses. */
  senses: string[];
  /** Starting equipment from the class and background options. */
  inventory: string[];
  gold: number;
  /** Weight carried and the limits; only with the inventory during play. */
  load?: Load;
  /** Half the Proficiency Bonus on checks without proficiency (Jack of All Trades). */
  halfProficiency: boolean;
  initiative: number;
  speed: number;
  darkvision: number;
  savingThrows: Record<Ability, { mod: number; proficient: boolean }>;
  skills: Record<Skill, { mod: number; proficient: boolean; expertise: boolean }>;
  passivePerception: number;
  armorTraining: string[];
  weaponProficiencies: string[];
  tools: string[];
  /** All languages, Common and class languages included. */
  languages: string[];
  /** Spell DC and attack for spells cast with a chosen ability (species, Magic Initiate). */
  otherCasting: { label: string; ability: Ability; saveDc: number; attack: number }[];
  /** Spells class features let you cast (Animal Speaker, Telekinetic Master), shown with the other spells. */
  featureSpells: { title: string; spells: string[]; note: string }[];
  /** The first spellcasting class's DC and attack (see `spellcasting` for every class). */
  spell?: { ability: Ability; saveDc: number; attack: number };
  /** Each spellcasting class: its ability, spell save DC and spell attack. */
  spellcasting: { classId: string; name: string; ability: Ability; saveDc: number; attack: number }[];
  /** Hit Point Dice pools by die size ("Hit Dice", or "Hit Dice (d8)" when there are several sizes). */
  hitDice: { name: string; die: number; count: number }[];
  /** Spell slots by spell level ("Pact" marks a Warlock's Pact Magic slots, which return on a Short Rest). */
  spellSlots: { level: number; count: number; pact?: boolean }[];
  /** Hit Dice, limited-use features and pools, with how they recharge. */
  resources: Resource[];
  /** Extra effects of finishing a rest: Exhaustion lost on a Short Rest, Temporary HP after any rest. */
  rest: { exhaustion: number; tempHp: number };
  feats: string[];
  /** Halfling Luck: a 1 on the d20 of a D20 Test is rerolled. */
  rerollOnes: boolean;
  /** Damage from attacks reduced before Resistance (Heavy Armor Master in Heavy armor). */
  damageReduction?: { amount: number; types: string[]; source: string };
}

export interface Resource {
  name: string;
  value: string;
  source: string;
  recharge?: string;
  /** How many uses (or points, for a pool) can be tracked; absent for things that aren't spent. */
  uses?: number;
  /** When all uses come back. */
  reset?: "short" | "long";
  /** Uses regained on a Short Rest when the full reset is on a Long Rest (Rage, Second Wind). */
  shortRegain?: number;
  /** A pool of points spent a few at a time (Lay On Hands), not single uses. */
  pool?: boolean;
  /**
   * Uses another resource (`target`, or this one) gets back when you roll Initiative: up to `upTo` left
   * ("all": every use). `optional`: the player chooses, and it spends a use of this resource (Persistent
   * Rage); `unless`: not when that optional one was used; `heal`: Hit Points it restores too.
   */
  onInitiative?: { target: string; upTo: number | "all"; optional?: boolean; unless?: string; heal?: { dice: string; bonus: number } };
  /** Used when you drop to 0 HP: go to 1 HP instead, and regain half the HP maximum too (Last Stand). */
  atZeroHp?: { halfMax?: boolean };
}

type Tracking = Pick<Resource, "uses" | "reset" | "shortRegain" | "pool" | "onInitiative" | "atZeroHp">;

const LONG = "Long Rest";
const SHORT = "Short or Long Rest";

/** Hit Point Dice by die size: one pool per size (a Fighter/Paladin shares d10s; a Cleric/Paladin has d8s and d10s). */
export function hitDicePools(classes: ClassAt[]): { name: string; die: number; count: number; sources: string[] }[] {
  const byDie = new Map<number, { count: number; sources: string[] }>();
  for (const { view, level } of classes) {
    const cls = getClass(view.classId);
    if (!cls) continue;
    const pool = byDie.get(cls.hitDie) ?? { count: 0, sources: [] };
    pool.count += level;
    pool.sources.push(cls.name);
    byDie.set(cls.hitDie, pool);
  }
  const several = byDie.size > 1;
  return [...byDie].sort((a, b) => b[0] - a[0]).map(([die, p]) => ({ name: several ? `Hit Dice (d${die})` : "Hit Dice", die, count: p.count, sources: p.sources }));
}

/** Resources from classes (Hit Dice, Wizard features), species and feats. Other class features: classEffects. */
function resourcesFor(input: EffectiveInput, modifiers: AbilityScores, pb: number, classes: ClassAt[], feats: string[]): Resource[] {
  const sp = getSpecies(input.speciesId);
  const list: Resource[] = [];
  for (const pool of hitDicePools(classes)) {
    list.push({ name: pool.name, value: `${pool.count}d${pool.die}`, source: pool.sources.join(", "), recharge: "Spend on a Short Rest to heal; all back on a Long Rest", uses: pool.count, reset: "long" });
  }
  const add = (source: string, name: string, value: string, recharge?: string, track?: Tracking) =>
    list.push({ name, value, source, recharge, ...track });
  const long = (uses: number): Tracking => ({ uses, reset: "long" });

  for (const { view, level } of classes) wizardResources(view, modifiers, level, pb, add);
  const level = classes.reduce((n, c) => n + c.level, 0);

  switch (sp?.id) {
    case "aasimar":
      add("Aasimar", "Healing Hands", `heal ${pb}d4`, LONG, long(1));
      if (level >= 3) {
        add("Aasimar", "Celestial Revelation", `Bonus Action, 1 minute: once per turn +${pb} damage to one target (Radiant, or Necrotic with the Shroud). Heavenly Wings: Fly Speed equal to your Speed. Inner Radiance: light 10 ft, ${pb} Radiant to each creature within 10 ft at the end of your turns. Necrotic Shroud: non-allies within 10 ft make a DC ${8 + modifiers.cha + pb} Charisma save or are Frightened until the end of your next turn`, LONG, long(1));
      }
      break;
    case "dragonborn": {
      const dice = level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1;
      add("Dragonborn", "Breath Weapon", `${pb} uses, ${dice}d10, DC ${8 + modifiers.con + pb} (Dex), 15 ft Cone or 30 ft Line; replaces one attack of the Attack action`, LONG, long(pb));
      if (level >= 5) add("Dragonborn", "Draconic Flight", "Bonus Action: Fly Speed equal to your Speed for 10 minutes", LONG, long(1));
      break;
    }
    case "dwarf":
      add("Dwarf", "Stonecunning (Tremorsense 60 ft)", `${pb} uses`, LONG, long(pb));
      break;
    case "goliath": {
      const option = sp.option?.choices.find((c) => c.id === input.speciesOption);
      add("Goliath", option?.name ?? "Giant Ancestry", `${pb} uses`, LONG, long(pb));
      if (level >= 5) add("Goliath", "Large Form", "Bonus Action: Large for 10 minutes, Advantage on Strength checks, Speed +10 ft", LONG, long(1));
      break;
    }
    case "human":
      add("Human", "Heroic Inspiration (Resourceful)", "gain it", LONG);
      break;
    case "orc":
      add("Orc", "Adrenaline Rush", `${pb} uses, ${pb} Temporary HP`, SHORT, { uses: pb, reset: "short" });
      add("Orc", "Relentless Endurance", "drop to 1 HP instead of 0, once", LONG, { ...long(1), atZeroHp: {} });
      break;
  }

  if (feats.includes("boon-of-fate")) add("Boon of Fate", "Improve Fate", "±2d4 to a D20 Test within 60 ft", "Initiative, Short or Long Rest", { uses: 1, reset: "short", onInitiative: { target: "Improve Fate", upTo: 1 } });
  if (feats.includes("lucky")) add("Lucky", "Luck Points", `${pb}: Advantage on a D20 Test, or Disadvantage on an attack against you`, LONG, long(pb));
  const styles = fightingStyles(input);
  if (styles.has("interception")) add("Interception", "Interception", `Reaction when a creature within 5 ft is hit: reduce the damage by 1d10 + ${pb} (needs a Shield or weapon)`);
  if (styles.has("protection")) add("Protection", "Protection", "Reaction when a creature within 5 ft is attacked by someone else: Disadvantage on that attack and others against it until your next turn (needs a Shield)");
  if (feats.includes("alert")) add("Alert", "Initiative Swap", "right after rolling Initiative, swap with a willing ally (neither of you Incapacitated)");
  if (feats.includes("healer")) {
    add("Healer", "Battle Medic", `Utilize action and one Healer's Kit use: a creature within 5 ft spends a Hit Point Die and regains the roll + ${pb}`);
    add("Healer", "Healing Rerolls", "reroll any 1 on dice that restore HP from a spell or this feat");
  }
  if (feats.includes("musician")) add("Musician", "Encouraging Song", `Heroic Inspiration to ${pb} allies`, "when you finish a Short or Long Rest");
  return list;
}

type AddResource = (source: string, name: string, value: string, recharge?: string, track?: Tracking) => void;

/** Wizard features that are tracked (Arcane Recovery, Spell Mastery, subclass features), at the Wizard level. */
function wizardResources(input: EffectiveInput, modifiers: AbilityScores, level: number, pb: number, add: AddResource) {
  if (input.classId !== "wizard") return;
  const long = (uses: number): Tracking => ({ uses, reset: "long" });
  add("Wizard", "Arcane Recovery", `after a Short Rest, recover slots totaling level ${Math.ceil(level / 2)} (none of level 6+)`, LONG, long(1));
  add("Wizard", "Ritual Adept", "cast any Ritual spell in your spellbook as a Ritual, prepared or not (you read from the book)");
  if (level >= 5) add("Wizard", "Memorize Spell", "after a Short Rest, swap one prepared spell for another from your spellbook");
  if (level >= 18) {
    const mastery = spellMasteryOf(input).map((id) => getSpell(id)?.name).filter(Boolean).join(" and ");
    if (mastery) add("Wizard", "Spell Mastery", `${mastery} at lowest level, no slot, at will`);
  }
  if (level >= 20) {
    for (const id of signatureSpellsOf(input)) {
      const name = getSpell(id)?.name;
      if (name) add("Signature Spells", `${name} (Signature Spell)`, "cast at level 3 without a slot", SHORT, { uses: 1, reset: "short" });
    }
  }
  switch (level >= 3 ? subclassOf(input) : undefined) {
    case "abjurer": {
      const ward = 2 * level + modifiers.int;
      add("Abjurer", "Arcane Ward", `${ward} HP ward, made when you cast an Abjuration spell with a slot; +2 HP per slot level`, `${LONG} (create once)`, { uses: ward, reset: "long", pool: true });
      if (level >= 6) add("Abjurer", "Projected Ward", "Reaction when a creature within 30 ft takes damage: your Arcane Ward absorbs it");
      if (level >= 10) add("Abjurer", "Spell Breaker", `Dispel Magic as a Bonus Action, adding +${pb} to its check; Counterspell and Dispel Magic keep the slot if they fail to stop a spell`);
      break;
    }
    case "diviner":
      add("Diviner", "Portent", `${level >= 14 ? 3 : 2} d20s rolled after a Long Rest; replace a D20 Test you can see, once per turn`, LONG);
      if (level >= 6) add("Diviner", "Expert Divination", "after a Divination spell with a level 2+ slot, regain one spent slot of a lower level (5 at most)");
      if (level >= 10) add("Diviner", "The Third Eye", "Darkvision 120 ft, read any language, or See Invisibility without a slot", SHORT, { uses: 1, reset: "short" });
      break;
    case "evoker":
      if (level >= 6) add("Evoker", "Sculpt Spells", "your Evocation spells: 1 + the spell's level creatures succeed on the save and take no damage instead of half");
      if (level >= 14) add("Evoker", "Overchannel", "free use; after that 2d12 Necrotic per slot level (+1d12 each time)", LONG, long(1));
      break;
    case "illusionist":
      add("Illusionist", "Improved Illusions", "Illusion spells need no Verbal components and gain 60 ft of range (if 10+ ft); Minor Illusion as a Bonus Action, with both a sound and an image");
      if (level >= 6) {
        add("Illusionist", "Phantasmal Summon Beast", "Illusion version without a slot, half HP", LONG, long(1));
        add("Illusionist", "Phantasmal Summon Fey", "Illusion version without a slot, half HP", LONG, long(1));
      }
      if (level >= 10) add("Illusionist", "Illusory Self", "Reaction: an attack that hit you misses; or restore by expending a level 2+ slot", SHORT, { uses: 1, reset: "short" });
      if (level >= 14) add("Illusionist", "Illusory Reality", "Bonus Action while an Illusion spell cast with a slot lasts: make one object in it real for 1 minute");
      break;
  }
}

/** One thing that goes into a number on the sheet ("Dexterity" +3). A number's parts add up to it. */
export interface Part {
  label: string;
  value: number;
}

/** What each number on the sheet is made of, recorded while it's worked out. */
export interface Breakdown {
  armorClass: Part[];
  initiative: Part[];
  speed: Part[];
  maxHp: Part[];
  savingThrows: Record<Ability, Part[]>;
  skills: Record<Skill, Part[]>;
}

export const sumParts = (parts: Part[]) => parts.reduce((n, p) => n + p.value, 0);

/** Keep the base part (first) even at 0; drop other parts that add nothing. */
const partsOf = (base: Part, ...rest: (Part | false | undefined)[]): Part[] => [base, ...rest.filter((p): p is Part => !!p && p.value !== 0)];

export interface Attack {
  name: string;
  kind: "weapon" | "unarmed" | "cantrip" | "item";
  /** "5 ft", "Reach 10 ft", "80/320 ft", "5 ft or thrown 20/60 ft", or a spell's range. */
  range?: string;
  /** Where a cantrip comes from and the ability it uses ("Wizard · Intelligence"). */
  source?: string;
  /** Attack bonus; absent for spells that use a saving throw instead. */
  attack?: number;
  /** For save-based spells: the save the target makes and its DC. */
  save?: { ability: Ability; dc: number };
  /** What the attack bonus (or save DC) is made of. */
  hitParts?: Part[];
  /** What's added to the damage dice. */
  damageParts?: Part[];
  /** e.g. "1d8+3 Slashing" */
  damage: string;
  properties: string[];
  mastery?: string;
  notes: string[];
  /** What it uses up: ammunition to shoot, or the flask itself to throw. */
  supply?: { id: string; name: string; left: number };
}

/** Gold from the chosen class and background options, before any purchases. */
export function startingGold(input: CharacterInput): number {
  const eq = input.equipment;
  if (!eq) return 0;
  const kit = CLASS_EQUIPMENT[input.classId]?.[eq.classKit];
  const bg = getBackground(input.backgroundId);
  return (kit?.gp ?? 0) + (eq.background === "items" ? (bg?.equipment.gp ?? 0) : BACKGROUND_GOLD);
}

/** The price actually paid for a purchase: the catalog price, minus the Crafter discount on nonmagical items. */
export function purchasePrice(input: CharacterInput, p: { id?: string; cost: number; quantity: number }): number {
  const gear = getGear(p.id);
  const listed = gear?.cost ?? p.cost;
  const discount = !gear?.magic && featIds(input).includes("crafter") ? 1 - CRAFTER_DISCOUNT : 1;
  return Math.round(listed * discount * p.quantity * 100) / 100;
}

export function goldSpent(input: CharacterInput): number {
  return Math.round((input.equipment?.purchases ?? []).reduce((sum, p) => sum + purchasePrice(input, p), 0) * 100) / 100;
}

/** Items and gold left from the chosen class and background options, after purchases. */
export function startingInventory(input: CharacterInput): { items: ParsedItem[]; gp: number } {
  const eq = input.equipment;
  if (!eq) return { items: [], gp: 0 };
  const kit = CLASS_EQUIPMENT[input.classId]?.[eq.classKit];
  const bg = getBackground(input.backgroundId);
  const bgItems = eq.background === "items" ? (bg?.equipment.items ?? []) : [];
  // Ammunition is bought in bundles and counted in pieces ("20 Arrows").
  const bought = (eq.purchases ?? []).map((p) => {
    const n = p.quantity * (getGear(p.id)?.bundle ?? 1);
    return n > 1 ? `${n} ${p.name}` : p.name;
  });
  return {
    items: [...(kit?.items ?? []), ...bgItems, ...bought].map(parseItem),
    gp: Math.round((startingGold(input) - goldSpent(input)) * 100) / 100,
  };
}

/** Ability scores changed during play (see the play state's `scores`). */
export interface ScoreAdjust {
  change?: Partial<Record<Ability, number>>;
  set?: Partial<Record<Ability, number>>;
}

/** What the character has on hand: the inventory during play and the coins. */
export interface Carried {
  items: Item[];
  gold: number;
}

/** Inventory items the way attacks and AC read them: stored things don't count, and armor only while worn. */
const asParsed = (items: Item[]): ParsedItem[] =>
  items
    .filter((i) => !i.stored)
    .map((i) => {
      const gear = gearOf(i);
      const magic = magicActive(i);
      return {
        text: i.name,
        name: i.name,
        id: i.id,
        quantity: i.qty,
        left: left(i),
        weapon: getWeapon(gear?.weapon ?? ""),
        armor: i.equipped ? getArmor(i.id ?? "") : undefined,
        bonus: magic ? i.bonus : undefined,
        ac: magic && i.equipped ? i.ac : undefined,
        saves: magic && i.equipped ? i.saves : undefined,
      };
    });

/** Weight carried and the limits: Strength × 15 lb (× 30 for a Goliath, who counts as Large); twice that to drag, lift or push. */
export interface Load {
  weight: number;
  capacity: number;
  /** The most you can drag, lift or push. */
  drag: number;
}

function loadOf(input: EffectiveInput, strength: number, carried: Carried): Load {
  const gp = Math.floor(carried.gold);
  const cp = Math.round((carried.gold - gp) * 100);
  const coins = gp + Math.floor(cp / 10) + (cp % 10);
  const pounds = carried.items.filter((i) => !i.stored).reduce((n, i) => n + unitWeight(i) * left(i), 0) + coins / 50;
  const capacity = strength * (input.speciesId === "goliath" ? 30 : 15);
  return { weight: Math.round(pounds * 10) / 10, capacity, drag: capacity * 2 };
}

type Unarmored = NonNullable<ClassEffects["unarmoredDefense"]>;

/** A class's own Unarmored Defense (Barbarian: Dex + Con, Shield allowed; Monk: Dex + Wis, no Shield). */
const classUnarmored = (classId: string): Unarmored[] => {
  const cls = getClass(classId);
  return cls?.unarmoredDefense ? [{ abilities: cls.unarmoredDefense, noShield: classId === "monk", source: "Unarmored Defense" }] : [];
};

const trainedWith = (training: string[], a: Armor) => training.includes(a.category === "Shield" ? "Shields" : a.category);
const hasProp = (w: Weapon, prop: string) => w.properties.some((p) => p.startsWith(prop));
const fmtBonus = (n: number) => (n === 0 ? "" : n > 0 ? `+${n}` : `${n}`);
const dieSides = (die: string) => Number(/^1d(\d+)$/.exec(die)?.[1] ?? 0);

function computeArmorClass(
  input: EffectiveInput,
  items: ParsedItem[],
  modifiers: AbilityScores,
  training: string[],
  unarmored: Unarmored[] = [],
  featureSpells: string[] = [],
): { armorClass: number; parts: Part[]; note: string; notes: string[]; speedPenalty: number; heavy: boolean; armored: boolean; untrained: boolean; stealth: boolean } {
  const styles = fightingStyles(input);
  const parts: Part[] = [];
  const notes: string[] = [];
  const worn = items.map((i) => i.armor).filter((a): a is Armor => !!a && a.category !== "Shield");
  const shieldItem = items.find((i) => i.armor?.category === "Shield");
  const shield = !!shieldItem;

  // Medium Armor Master: up to +3 from Dexterity in Medium armor, with Dexterity 16 or higher.
  const mediumCap = featIds(input).includes("medium-armor-master") && modifiers.dex >= 3 ? 3 : 2;
  const armorValue = (a: Armor) =>
    a.category === "Light" ? a.ac + modifiers.dex : a.category === "Medium" ? a.ac + Math.min(mediumCap, modifiers.dex) : a.ac;
  // If a kit somehow had several suits, assume the best one is worn.
  // Wear the best armor you're trained with; untrained armor only if it's all you have.
  const body = worn.sort((a, b) => Number(trainedWith(training, b)) - Number(trainedWith(training, a)) || armorValue(b) - armorValue(a))[0];

  let armorClass: number;
  let note: string;
  let speedPenalty = 0;
  if (body) {
    armorClass = armorValue(body);
    const dexPart = body.category === "Light" ? " + Dex" : body.category === "Medium" ? ` + Dex (max ${mediumCap})` : "";
    note = `${body.name} (${body.ac}${dexPart})`;
    parts.push({ label: body.name, value: body.ac });
    if (armorClass !== body.ac) parts.push({ label: body.category === "Medium" ? `Dexterity (max +${mediumCap} in Medium armor${mediumCap === 3 ? ", Medium Armor Master" : ""})` : "Dexterity", value: armorClass - body.ac });
    const suit = items.find((i) => i.armor === body);
    if (suit?.bonus) {
      armorClass += suit.bonus;
      parts.push({ label: `Magic (${suit.name})`, value: suit.bonus });
      note += ` +${suit.bonus}`;
    }
    if (styles.has("defense")) {
      armorClass += 1;
      parts.push({ label: "Defense Fighting Style", value: 1 });
      note += ", Defense +1";
    }
    if (!trainedWith(training, body)) notes.push(`Not trained with ${body.category} armor: Disadvantage on every D20 Test involving Strength or Dexterity, and you can't cast spells.`);
    if (body.stealthDisadvantage) notes.push(`${body.name} gives Disadvantage on Dexterity (Stealth) checks.`);
    if (body.strength && finalScores(input).str < body.strength) {
      speedPenalty = 10;
      notes.push(`${body.name} needs Strength ${body.strength}: your Speed is reduced by 10 ft.`);
    }
  } else if (unarmored.some((u) => !(shield && u.noShield))) {
    // Several ways to work out AC (Unarmored Defense, Dazzling Footwork…): only one applies, so the best.
    const value = (u: Unarmored) => 10 + u.abilities.reduce((sum, a) => sum + modifiers[a], 0);
    const best = unarmored.filter((u) => !(shield && u.noShield)).sort((a, b) => value(b) - value(a))[0];
    armorClass = value(best);
    parts.push({ label: `Base (${best.source})`, value: 10 }, ...best.abilities.map((a) => ({ label: ABILITY_LABEL[a], value: modifiers[a] })));
    note = `${best.source} (10 + ${best.abilities.map((a) => a[0].toUpperCase() + a.slice(1)).join(" + ")})`;
  } else {
    armorClass = 10 + modifiers.dex;
    note = "Unarmored (10 + Dex)";
    parts.push({ label: "Base (no armor)", value: 10 }, { label: "Dexterity", value: modifiers.dex });
  }
  if (shield) {
    // A Shield only adds AC if you have training with it.
    if (training.includes("Shields")) {
      armorClass += 2;
      note += ", Shield +2";
      parts.push({ label: "Shield", value: 2 });
      if (shieldItem.bonus) {
        armorClass += shieldItem.bonus;
        parts.push({ label: `Magic (${shieldItem.name})`, value: shieldItem.bonus });
      }
    } else notes.push("Not trained with Shields: the Shield gives no AC bonus.");
  }
  const wornMagic = items.filter((i) => i.ac);
  const extra = wornMagic.reduce((n, i) => n + i.ac!, 0);
  for (const i of wornMagic) parts.push({ label: i.name ?? i.text, value: i.ac! });
  if (extra) note += `, magic +${extra}`;
  armorClass += extra;
  const spellIds = [
    ...(input.spells?.prepared ?? []),
    ...(input.spells?.spellbook ?? []),
    ...Object.values(input.advanced?.spellsByClass ?? {}).flatMap((sp) => [...sp.prepared, ...(sp.spellbook ?? [])]),
    input.magicInitiate?.background?.spell,
    input.magicInitiate?.bonus?.spell,
    ...featureSpells,
  ];
  const shieldBonus = shield && training.includes("Shields") ? 2 + (shieldItem.bonus ?? 0) : 0;
  if (!body && spellIds.includes("mage-armor")) notes.push(`Mage Armor: AC ${13 + modifiers.dex + shieldBonus + extra} while it lasts (13 + Dex${shieldBonus ? `, Shield +${shieldBonus}` : ""}${extra ? `, magic +${extra}` : ""}).`);
  return { armorClass, parts, note, notes, speedPenalty, heavy: body?.category === "Heavy", armored: !!body || shield, untrained: !!body && !trainedWith(training, body), stealth: !!body?.stealthDisadvantage };
}

/**
 * Every cantrip the character knows, with the ability it's cast with. Class cantrips include those from
 * class choices and the subclass (Blessed Warrior, Magical Discoveries, Psionic Spells). Book of Shadows
 * cantrips "function as Warlock spells", so Warlock features apply to them.
 */
export function knownCantrips(input: EffectiveInput, level = 1): { id: string; ability?: Ability; source: string; classId?: string }[] {
  const out: { id: string; ability?: Ability; source: string; classId?: string }[] = [];
  for (const { view, level: classLevel } of classesAt(input, level)) {
    const cls = getClass(view.classId);
    const casting = castingFor(castingKey(view));
    if (!cls || !casting) continue;
    const always = alwaysPrepared(view, classLevel).filter((id) => getSpell(id)?.level === 0);
    for (const id of [...(view.spells?.cantrips ?? []), ...always]) out.push({ id, ability: casting.ability, source: cls.name, classId: cls.id });
  }
  for (const id of input.tomeSpells?.cantrips ?? []) out.push({ id, ability: "cha", source: "Book of Shadows", classId: "warlock" });
  for (const src of magicInitiateSources(input)) {
    const pick = input.magicInitiate?.[src.key];
    for (const id of pick?.cantrips ?? []) out.push({ id, ability: pick?.ability, source: `Magic Initiate (${src.list})` });
  }
  const sp = getSpecies(input.speciesId);
  const fromSpecies = speciesSpells(input);
  const speciesAbility: Ability | undefined = sp?.id === "aasimar" ? "cha" : input.speciesSpellAbility;
  for (const g of fromSpecies?.spells ?? []) if (getSpell(g.id)?.level === 0) out.push({ id: g.id, ability: speciesAbility, source: fromSpecies!.label });
  return out;
}

function cantripAttacks(input: EffectiveInput, modifiers: AbilityScores, pb: number, level: number, fxByClass: Record<string, ClassEffects> = {}): Attack[] {
  const seen = new Set<string>();
  const out: Attack[] = [];
  for (const { id, ability, source, classId } of knownCantrips(input, level)) {
    const info = CANTRIP_ATTACKS[id];
    const spell = getSpell(id);
    if (!info || !spell || !ability || seen.has(id)) continue;
    seen.add(id);
    const dice = info.dice.replace(/^1d/, `${cantripDiceCount(level)}d`);
    const isSave = typeof info.hit === "object";
    const notes = info.note ? [info.note] : [];
    // Class features: a modifier added to class cantrips (Potent Spellcasting, Empowered Evocation), and notes.
    const cfx = classId ? fxByClass[classId] : undefined;
    const fromClass = !!cfx;
    let empowered = 0;
    const damageParts: Part[] = [];
    const bonuses = Object.entries(fxByClass).flatMap(([cid, f]) => f.cantripBonus.filter((b) => cid === classId || b.anySource));
    for (const b of bonuses) {
      if ((b.school && spell.school !== b.school) || (b.spell && b.spell !== id)) continue;
      if (b.damageType && info.type !== b.damageType) {
        // A cantrip whose type you choose (Sorcerous Burst) gets the bonus only with the right type.
        if (info.type.includes(b.damageType)) notes.push(`${b.label}: ${fmtBonus(modifiers[b.ability]) || "+0"} if you choose ${b.damageType} damage`);
        continue;
      }
      empowered += modifiers[b.ability];
      damageParts.push({ label: b.label, value: modifiers[b.ability] });
      notes.push(`Includes ${b.label} (${fmtBonus(modifiers[b.ability]) || "+0"})`);
    }
    if (fromClass) notes.push(...(cfx?.cantripNotes ?? []), ...(cfx?.cantripNotesBySpell[id] ?? []));
    notes.push(...Object.values(fxByClass).flatMap((f) => f.anyCantripNotes));
    out.push({
      name: spell.name,
      kind: "cantrip",
      range: spell.range,
      source: `${source} · ${ABILITY_LABEL[ability]}`,
      ...(typeof info.hit === "object"
        ? { save: { ability: info.hit.save, dc: 8 + pb + modifiers[ability] } }
        : { attack: pb + modifiers[ability] }),
      hitParts: castingParts(ability, modifiers, pb, isSave),
      damageParts,
      damage: `${id === "eldritch-blast" ? "1d10" : dice}${empowered ? (empowered > 0 ? `+${empowered}` : `${empowered}`) : ""} ${info.type}`,
      properties: [isSave ? "Save" : info.hit === "melee" ? "Melee spell attack" : "Ranged spell attack"],
      notes,
    });
  }
  return out;
}

/** What a spell attack bonus (or, with `dc`, a spell save DC) is made of. */
export const castingParts = (ability: Ability, modifiers: AbilityScores, pb: number, dc = false): Part[] => [
  ...(dc ? [{ label: "Base", value: 8 }] : []),
  { label: ABILITY_LABEL[ability], value: modifiers[ability] },
  { label: "Proficiency Bonus", value: pb },
];

const ABILITY_LABEL: Record<Ability, string> = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };

/** Resistances and save Advantages from species, legacy and feats (class features add theirs in classEffects). */
function computeDefenses(input: EffectiveInput, classes: ClassAt[]): string[] {
  const sp = getSpecies(input.speciesId);
  const option = sp?.option?.choices.find((c) => c.id === input.speciesOption);
  const out: string[] = [];
  switch (sp?.id) {
    case "aasimar":
      out.push("Resistance: Necrotic, Radiant");
      break;
    case "dragonborn":
      if (option) out.push(`Resistance: ${option.description.replace(" damage", "")}`);
      break;
    case "dwarf":
      out.push("Resistance: Poison", "Advantage on saves to avoid or end Poisoned");
      break;
    case "elf":
      out.push("Advantage on saves to avoid or end Charmed", "Magic can't put you to sleep");
      break;
    case "gnome":
      out.push("Advantage on Intelligence, Wisdom and Charisma saves");
      break;
    case "goliath":
      out.push("Advantage on saves to end Grappled");
      break;
    case "halfling":
      out.push("Advantage on saves to avoid or end Frightened");
      break;
    case "tiefling": {
      const type = { abyssal: "Poison", chthonic: "Necrotic", infernal: "Fire" }[input.speciesOption ?? ""];
      if (type) out.push(`Resistance: ${type}`);
      break;
    }
  }
  if (classes.some((c) => c.view.classId === "barbarian")) out.push("While raging: Resistance to Bludgeoning, Piercing and Slashing; Advantage on Strength checks and saves");
  if (classes.some((c) => c.level >= 14 && c.view.classId === "wizard" && subclassOf(c.view) === "abjurer")) out.push("Spell Resistance: Advantage on saves against spells; Resistance to spell damage");
  if (levelFeatIds(input).includes("boon-of-the-night-spirit")) out.push("In Dim Light or Darkness: Resistance to all damage except Psychic and Radiant");
  if (levelFeatIds(input).includes("boon-of-irresistible-offense")) out.push("Your Bludgeoning, Piercing and Slashing damage ignores Resistance");
  return out;
}

function computeAttacks(
  input: EffectiveInput,
  items: ParsedItem[],
  scores: AbilityScores,
  modifiers: AbilityScores,
  pb: number,
  weaponProficiencies: string[],
  feats: string[],
  level: number,
  classFx?: ClassEffects,
  fxByClass: Record<string, ClassEffects> = {},
): Attack[] {
  const classUnarmed = classFx?.unarmed;
  const styles = fightingStyles(input);
  const monk = classIdsOf(input).includes("monk");
  const masteries = new Set([...(input.weaponMasteries ?? []), ...(input.featMasteries ?? [])]);
  const better = Math.max(modifiers.str, modifiers.dex);
  // Crossbow Expert: no Loading, and the Light extra attack adds the modifier, with crossbows.
  const crossbowExpert = (w: Weapon) => feats.includes("crossbow-expert") && /Crossbow/.test(w.name);
  const attacks: Attack[] = [];
  const seen = new Set<string>();

  const shield = items.some((i) => i.armor?.category === "Shield");
  const lightWeapons = items.filter((i) => i.weapon && hasProp(i.weapon, "Light")).reduce((n, i) => n + i.quantity, 0);

  for (const item of items) {
    const { weapon: w, bonus: magic = 0 } = item;
    if (!w) continue;
    // Named or magic weapons get their own row; plain ones of a kind share one.
    const name = item.id === undefined ? w.name : (item.name ?? w.name);
    if (seen.has(name)) continue;
    seen.add(name);
    const ranged = w.kind === "Ranged";
    const monkWeapon = monk && w.kind === "Melee" && (w.category === "Simple" || hasProp(w, "Light"));
    // Finesse (and Monk weapons) use the better of Str and Dex; ranged weapons use Dex; others use Str.
    const own = hasProp(w, "Finesse") || monkWeapon ? better : ranged ? modifiers.dex : modifiers.str;
    // Pact of the Blade: Charisma when it's better (the weapon is assumed to be the bonded one).
    const pact = !!classFx?.pactWeapon && w.kind === "Melee";
    const usesCha = pact && modifiers.cha > own;
    const mod = usesCha ? modifiers.cha : own;
    const usesDex = hasProp(w, "Finesse") || monkWeapon ? modifiers.dex > modifiers.str : ranged;
    const abilityPart: Part = { label: usesCha ? "Charisma (pact weapon)" : usesDex ? "Dexterity" : "Strength", value: mod };
    const damageParts: Part[] = [abilityPart];
    const proficient = pact || isProficientWith(weaponProficiencies, w);
    const notes: string[] = [];
    if (!proficient) notes.push("Not proficient: no Proficiency Bonus to the attack.");

    const [baseDie, ...type] = w.damage.split(" ");
    let die = baseDie;
    const martialDie = classUnarmed?.die ?? "1d6";
    if (monkWeapon && dieSides(die) > 0 && dieSides(die) < dieSides(martialDie)) {
      die = martialDie;
      notes.push("Martial Arts die.");
    }
    // A fixed damage amount (the Blowgun's 1) doesn't get the ability modifier.
    const fixed = !/d\d/.test(baseDie);
    if (fixed) damageParts.length = 0;
    let bonus = fixed ? 0 : mod;
    if (magic) {
      bonus += magic;
      damageParts.push({ label: "Magic weapon", value: magic });
    }
    if (hasProp(w, "Heavy") && scores[ranged ? "dex" : "str"] < 13) notes.push(`Disadvantage: a Heavy ${w.kind} weapon needs ${ranged ? "Dexterity" : "Strength"} 13.`);
    if (hasProp(w, "Two-Handed") && shield) notes.push("Needs two hands: take off the Shield first (a Utilize action).");
    if (crossbowExpert(w)) notes.push("Crossbow Expert: ignore Loading, load without a free hand, and no Disadvantage within 5 ft of an enemy.");
    else if (hasProp(w, "Loading") && (classFx?.attacksPerAction ?? 1) > 1) notes.push("Loading: only one shot per action, Bonus Action or Reaction.");
    if (styles.has("dueling") && !ranged && !hasProp(w, "Two-Handed")) {
      bonus += 2;
      damageParts.push({ label: "Dueling Fighting Style", value: 2 });
      notes.push("Includes Dueling +2 (one hand, no other weapon).");
    }
    const versatile = w.properties.find((p) => p.startsWith("Versatile"));
    if (versatile) notes.push(`Two hands${shield ? " (without the Shield)" : ""}: ${/\((.+)\)/.exec(versatile)?.[1]}${fmtBonus(mod + magic)}.`);
    if (styles.has("great-weapon-fighting") && !ranged && (hasProp(w, "Two-Handed") || versatile)) notes.push("Great Weapon Fighting: treat 1s and 2s on damage dice as 3s when used two-handed.");
    if (styles.has("thrown-weapon-fighting") && hasProp(w, "Thrown")) notes.push("+2 damage when thrown (Thrown Weapon Fighting).");
    if (styles.has("two-weapon-fighting") && hasProp(w, "Light")) notes.push("Two-Weapon Fighting: add your modifier to the extra attack's damage.");
    if (hasProp(w, "Light") && lightWeapons > 1) {
      const second = styles.has("two-weapon-fighting") || crossbowExpert(w) ? mod : Math.min(0, mod);
      notes.push(`Light: after attacking with another Light weapon, one extra attack with this as a Bonus Action${masteries.has(w.id) && w.mastery === "Nick" ? " (or in the same Attack action, with Nick)" : ""}, for ${die}${fmtBonus(second + magic)}.`);
    }
    const ammo = w.ammo ? items.filter((i) => i.id === w.ammo) : [];
    const ammoLeft = ammo.reduce((n, i) => n + (i.left ?? i.quantity), 0);
    // Only the live inventory has catalog ids, so only then is ammunition counted.
    const supply = w.ammo && item.id !== undefined ? { id: w.ammo, name: getGear(w.ammo)!.name, left: ammoLeft } : undefined;
    if (supply && !supply.left) notes.push(`No ${supply.name} left: you can't shoot.`);
    for (const n of classFx?.attackNotes ?? []) {
      if (n.unarmedOnly || (n.melee && ranged) || (n.ranged && !ranged) || (n.strength && (usesDex || usesCha))) continue;
      // "heavy-reach" in `weapons` stands for any weapon that is Heavy and has Reach (Polearm Master).
      const listed = (ids: string[]) => ids.includes(w.id) || (ids.includes("heavy-reach") && hasProp(w, "Heavy") && hasProp(w, "Reach"));
      if ((n.damageType && !type.includes(n.damageType)) || (n.property && !hasProp(w, n.property)) || (n.weapons && !listed(n.weapons))) continue;
      notes.push(n.text);
    }

    const rangeProp = /\((\d+\/\d+)\)/.exec(w.properties.find((p) => p.startsWith("Ammunition") || p.startsWith("Thrown")) ?? "")?.[1];
    const reach = hasProp(w, "Reach") ? "Reach 10 ft" : "5 ft";
    attacks.push({
      name,
      kind: "weapon",
      range: ranged ? `${rangeProp ?? "?"} ft` : rangeProp ? `${reach} or thrown ${rangeProp} ft` : reach,
      attack: mod + (proficient ? pb : 0) + (styles.has("archery") && ranged ? 2 : 0) + magic,
      hitParts: partsOf(abilityPart, proficient && { label: "Proficiency Bonus", value: pb }, styles.has("archery") && ranged && { label: "Archery Fighting Style", value: 2 }, { label: "Magic weapon", value: magic }),
      ...(supply ? { supply } : {}),
      damageParts,
      damage: `${die}${fmtBonus(bonus)} ${type.join(" ")}`,
      properties: w.properties,
      mastery: masteries.has(w.id) ? w.mastery : undefined,
      notes,
    });
  }

  // Unarmed Strike: everyone is proficient. Damage depends on Monk, Tavern Brawler and Unarmed Fighting.
  const unarmed: Attack = { name: "Unarmed Strike", kind: "unarmed", range: "5 ft", attack: modifiers.str + pb, damage: `${Math.max(0, 1 + modifiers.str)} Bludgeoning`, properties: [], notes: [] };
  if (classUnarmed) {
    const m = Math.max(modifiers.str, modifiers[classUnarmed.ability]);
    unarmed.attack = m + pb;
    unarmed.damage = `${classUnarmed.die}${fmtBonus(m)} Bludgeoning`;
    unarmed.notes.push(classUnarmed.note);
  } else if (monk) {
    unarmed.attack = better + pb;
    unarmed.damage = `1d6${fmtBonus(better)} Bludgeoning`;
    unarmed.notes.push("Martial Arts: can use Dexterity; one Unarmed Strike as a Bonus Action.");
  } else if (styles.has("unarmed-fighting")) {
    unarmed.damage = `1d6${fmtBonus(modifiers.str)} Bludgeoning`;
    unarmed.notes.push(`Unarmed Fighting: 1d8${fmtBonus(modifiers.str)} when holding no weapons or Shield.`);
  } else if (feats.includes("tavern-brawler")) {
    unarmed.damage = `1d4${fmtBonus(modifiers.str)} Bludgeoning`;
  }
  // The Grapple and Shove options: the target's save DC uses Strength (Monks can use Dexterity).
  unarmed.notes.push(`Grapple or Shove instead: Strength or Dexterity save DC ${8 + (monk ? better : modifiers.str) + pb}.`);
  unarmed.notes.push(...(classFx?.attackNotes ?? []).filter((n) => n.unarmed || n.unarmedOnly).map((n) => n.text));
  if (feats.includes("tavern-brawler")) unarmed.notes.push("Tavern Brawler: reroll 1s on damage; once per turn, push the target 5 ft on a hit.");
  const strikeMod = unarmed.attack! - pb;
  const strikeAbility = strikeMod === modifiers.str ? "Strength" : classUnarmed ? ABILITY_LABEL[classUnarmed.ability] : "Dexterity";
  unarmed.hitParts = [{ label: strikeAbility, value: strikeMod }, { label: "Proficiency Bonus", value: pb }];
  unarmed.damageParts = [...(/^\d+ /.test(unarmed.damage) ? [{ label: "Base", value: 1 }] : []), { label: strikeAbility, value: strikeMod }];
  attacks.push(unarmed);
  attacks.push(...(classFx?.extraAttacks ?? []));
  attacks.push(...itemAttacks(items, modifiers, pb, weaponProficiencies));
  const improviser = feats.includes("tavern-brawler");
  attacks.push({
    name: "Improvised Weapon",
    kind: "item",
    range: "5 ft or thrown 20/60 ft",
    attack: modifiers.str + (improviser ? pb : 0),
    hitParts: partsOf({ label: "Strength", value: modifiers.str }, improviser && { label: "Proficiency Bonus (Tavern Brawler)", value: pb }),
    damageParts: [{ label: "Strength", value: modifiers.str }],
    damage: `1d4${fmtBonus(modifiers.str)} Bludgeoning`,
    properties: [],
    notes: ["Any object at hand, or a Ranged weapon used in melee. The DM picks a fitting damage type, and may let an object that resembles a weapon count as that weapon."],
  });

  for (const a of attacks) if (a.kind === "weapon") a.notes.push(...(classFx?.weaponNotes ?? []));
  attacks.push(...cantripAttacks(input, modifiers, pb, level, fxByClass));

  if (feats.includes("savage-attacker")) {
    for (const a of attacks) if (a.kind === "weapon") a.notes.push("Savage Attacker: once per turn, roll weapon damage twice and use either roll.");
  }
  return attacks;
}

/** Armor you're not trained with: Disadvantage on Strength and Dexterity attacks, and no spells. */
const withArmorPenalty = (attacks: Attack[], untrained: boolean): Attack[] =>
  !untrained
    ? attacks
    : attacks.map((a) => {
        if (a.kind === "cantrip") return { ...a, notes: ["You can't cast spells in armor you're not trained with.", ...a.notes] };
        const usesBody = a.attack !== undefined && ["Strength", "Dexterity"].includes(a.hitParts?.[0]?.label ?? "");
        return usesBody ? { ...a, notes: ["Disadvantage: you're not trained with your armor.", ...a.notes] } : a;
      });

/** Things thrown in place of an attack (save DC 8 + Dex + PB), and the Torch as a weapon. */
const THROWN: Record<string, { damage: string; range: string; note: string; flat?: number; kept?: boolean }> = {
  acid: { damage: "2d6 Acid", range: "20 ft", note: "A creature or object." },
  "alchemists-fire": { damage: "1d4 Fire", range: "20 ft", note: "And it starts burning: 1d4 Fire at the start of each of its turns until put out." },
  "holy-water": { damage: "2d8 Radiant", range: "20 ft", note: "Only harms a Fiend or an Undead." },
  oil: { damage: "5 Fire", flat: 5, range: "20 ft", note: "Covered in oil for 1 minute: the 5 damage is extra, when it takes Fire damage." },
  net: { damage: "Restrained", kept: true, range: "15 ft", note: "Restrained until it escapes (an action, DC 10 Strength (Athletics)). Huge or larger creatures succeed." },
};

function itemAttacks(items: ParsedItem[], modifiers: AbilityScores, pb: number, weaponProficiencies: string[]): Attack[] {
  const out: Attack[] = [];
  const seen = new Set<string>();
  for (const { id, name, quantity } of items) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const t = THROWN[id];
    if (t) {
      out.push({
        name: name ?? id,
        kind: "item",
        range: t.range,
        save: { ability: "dex", dc: 8 + modifiers.dex + pb },
        hitParts: [{ label: "Base", value: 8 }, { label: "Dexterity", value: modifiers.dex }, { label: "Proficiency Bonus", value: pb }],
        damage: t.damage,
        properties: [],
        notes: [`Replaces one attack of the Attack action. ${t.note}`],
        ...(t.flat ? { damageParts: [{ label: "Oil", value: t.flat }] } : {}),
        // A Net can be picked up again; the flasks are used up.
        ...(t.kept ? {} : { supply: { id, name: name ?? id, left: quantity } }),
      });
    } else if (id === "torch") {
      const proficient = weaponProficiencies.includes("Simple");
      out.push({
        name: "Torch",
        kind: "item",
        range: "5 ft",
        attack: modifiers.str + (proficient ? pb : 0),
        hitParts: partsOf({ label: "Strength", value: modifiers.str }, proficient && { label: "Proficiency Bonus", value: pb }),
        damage: "1 Fire",
        damageParts: [{ label: "Torch", value: 1 }],
        properties: [],
        notes: ["A Simple Melee weapon."],
      });
    }
  }
  return out;
}

export function proficiencyBonusFor(level: number): number {
  return 2 + Math.floor((level - 1) / 4);
}

/** One of the character's classes: the build seen through it, and its class level. */
export type ClassAt = { view: EffectiveInput; level: number };

/** The character's classes at character level `level` (a single class just uses `level`). */
export function classesAt(input: EffectiveInput, level: number): ClassAt[] {
  const views = classViews(input);
  return views.length === 1 ? [{ view: views[0].view, level }] : views;
}

/** Every class's features together. Extra Attack doesn't stack, so the most attacks wins. */
function mergeEffects(list: { fx: ClassEffects; level: number }[]): ClassEffects & { hpBonus: number } {
  const all = list.map((x) => x.fx);
  const first = all[0];
  const flat = <K extends keyof ClassEffects>(k: K) => all.flatMap((f) => f[k] as unknown[]) as ClassEffects[K];
  const unarmed = all.map((f) => f.unarmed).filter((u) => !!u).sort((a, b) => dieSides(b!.die) - dieSides(a!.die))[0];
  // Two classes can have a feature of the same name (Channel Divinity): track them apart.
  const resources = flat("resources");
  const named = new Map<string, number>();
  for (const r of resources) named.set(r.name, (named.get(r.name) ?? 0) + 1);
  return {
    ...first,
    resources: resources.map((r) => ((named.get(r.name) ?? 0) > 1 ? { ...r, name: `${r.name} (${r.source})` } : r)),
    defenses: flat("defenses"),
    senses: flat("senses"),
    movement: flat("movement"),
    darkvisionOrPlus: Math.max(0, ...all.map((f) => f.darkvisionOrPlus)),
    initiativeAdvantage: all.some((f) => f.initiativeAdvantage),
    initiativeBonus: all.reduce((n, f) => n + f.initiativeBonus, 0),
    checkBonus: flat("checkBonus"),
    attacksPerAction: Math.max(1, ...all.map((f) => f.attacksPerAction)),
    armorTraining: flat("armorTraining"),
    weaponProficiencies: flat("weaponProficiencies"),
    halfProficiency: all.some((f) => f.halfProficiency),
    saveProficiencies: flat("saveProficiencies"),
    saveBonus: all.reduce((n, f) => n + f.saveBonus, 0),
    hpPerLevel: 0,
    // Per-level HP (Draconic Resilience) counts that class's levels only.
    hpBonus: list.reduce((n, x) => n + x.fx.hpPerLevel * x.level, 0),
    unarmed,
    cantripBonus: flat("cantripBonus"),
    cantripNotes: flat("cantripNotes"),
    anyCantripNotes: flat("anyCantripNotes"),
    cantripNotesBySpell: Object.assign({}, ...all.map((f) => f.cantripNotesBySpell)),
    weaponNotes: flat("weaponNotes"),
    attackNotes: flat("attackNotes"),
    pactWeapon: all.some((f) => f.pactWeapon),
    rest: { exhaustion: Math.max(0, ...all.map((f) => f.rest.exhaustion)), tempHp: Math.max(0, ...all.map((f) => f.rest.tempHp)) },
    extraAttacks: flat("extraAttacks"),
    spellGroups: flat("spellGroups"),
  };
}

/** Spell slots: one class uses its own table; two or more Spellcasting classes use the Multiclass Spellcaster table. Pact Magic stays apart. */
export function slotsFor(classes: ClassAt[]): DerivedStats["spellSlots"] {
  const casters = classes.map((c) => ({ ...c, key: castingKey(c.view) })).filter((c) => castingFor(c.key));
  const pact = casters.filter((c) => getClass(c.view.classId)?.id === "warlock");
  const regular = casters.filter((c) => c.view.classId !== "warlock");
  const pactSlots = pact.flatMap((c) => spellSlotsAt(c.key, c.level));
  if (regular.length <= 1) return [...regular.flatMap((c) => spellSlotsAt(c.key, c.level)), ...pactSlots];
  const casterLevel = multiclassCasterLevel(Object.fromEntries(regular.map((c) => [c.key, c.level])));
  return [...multiclassSlots(casterLevel), ...pactSlots];
}

/**
 * Compute everything shown on the character sheet. `level` is the character level. Assumes the input is
 * valid. `carried` is the inventory during play; without it the starting equipment is used, with the best
 * armor worn and no weight counted.
 */
export function deriveStats(input: EffectiveInput, level = 1, carried?: Carried, adjust?: ScoreAdjust): DerivedStats {
  const classes = classesAt(input, level);
  const cls = getClass(primaryClass(input));
  const sp = getSpecies(input.speciesId);
  const option = sp?.option?.choices.find((c) => c.id === input.speciesOption);

  const scores = applyFeatScores(finalScores(input), input, (id) => (getFeat(id) as LevelFeat | undefined)?.asi?.max ?? MAX_SCORE);
  for (const c of classes) {
    const capstone = classScoreBonus(c.view, c.level);
    if (capstone) for (const a of capstone.abilities) scores[a] = Math.max(scores[a], Math.min(capstone.max, scores[a] + capstone.amount));
  }
  // Effects during play: a score set to a value (only if higher, as magic items say), then drains or boosts.
  // Worn magic items that set a score (Amulet of Health) count like a set score.
  const itemSets = (carried?.items ?? []).filter((i) => i.setScore && i.equipped && !i.stored && magicActive(i));
  for (const a of ABILITIES) {
    const set = Math.max(adjust?.set?.[a] ?? 0, ...itemSets.filter((i) => i.setScore!.ability === a).map((i) => i.setScore!.value)) || undefined;
    if (set !== undefined && set > scores[a]) scores[a] = set;
    scores[a] = Math.max(0, Math.min(30, scores[a] + (adjust?.change?.[a] ?? 0)));
  }
  const modifiers = Object.fromEntries(ABILITIES.map((a) => [a, abilityModifier(scores[a])])) as AbilityScores;
  const pb = proficiencyBonusFor(level);

  // Level 1 HP is the first class's full Hit Die; each later level adds its class's roll or fixed value.
  const feats = featIds(input);
  const fxList = classes.map((c) => ({ fx: classEffects(c.view, { level: c.level, modifiers, pb }), level: c.level, classId: c.view.classId }));
  const fxByClass = Object.fromEntries(fxList.map((x) => [x.classId, x.fx]));
  // General feats and Epic Boons work like one more set of features.
  const ffx = featEffects(input, { level, modifiers, pb, feats, scores });
  const allFx = [...fxList, { fx: ffx as ClassEffects, level, classId: "feats" }];
  const cfx = mergeEffects(allFx);
  const tough = feats.includes("tough") ? 2 * level : 0;
  const hitDieOf = (id: string) => getClass(id)?.hitDie ?? 8;
  const maxHp = Math.max(1, hpFromLevels(hitDieOf, input, level, modifiers.con, sp?.hpPerLevel ?? 0)) + tough + cfx.hpBonus + ffx.hpBonus;

  const extraHp = [
    { label: `${sp?.name ?? "Species"} toughness`, value: (sp?.hpPerLevel ?? 0) * level },
    { label: "Tough feat", value: tough },
    { label: "Draconic Resilience", value: cfx.hpBonus },
    { label: "Boon of Fortitude", value: ffx.hpBonus },
  ];
  const firstDie = hitDieOf(primaryClass(input));
  const hpParts = partsOf(
    { label: `Level 1 (full d${firstDie})`, value: firstDie },
    // Whatever the later levels rolled (or their fixed value).
    { label: level > 2 ? `Levels 2–${level} (rolled or fixed)` : "Level 2 (rolled or fixed)", value: maxHp - firstDie - modifiers.con * level - sumParts(extraHp) },
    { label: `Constitution × ${level} level${level > 1 ? "s" : ""}`, value: modifiers.con * level },
    ...extraHp,
  );

  const initiativeParts = partsOf(
    { label: "Dexterity", value: modifiers.dex },
    feats.includes("alert") && { label: "Alert feat (Proficiency Bonus)", value: pb },
    { label: "Dread Ambusher (Wisdom)", value: cfx.initiativeBonus },
  );
  const initiative = modifiers.dex + (feats.includes("alert") ? pb : 0) + cfx.initiativeBonus;

  // Saving throw proficiencies come only from the first class.
  const saveProfs = new Set<Ability>([...(cls?.savingThrows ?? []), ...cfx.saveProficiencies]);
  // Iron Mind (Gloom Stalker 7): with Wisdom saves already, Intelligence or Charisma instead (the better one).
  if (cls?.savingThrows.includes("wis") && fxByClass.ranger?.saveProficiencies.includes("wis")) {
    const other = (["int", "cha"] as const).filter((x) => !saveProfs.has(x)).sort((x, y) => modifiers[y] - modifiers[x])[0];
    if (other) saveProfs.add(other);
  }
  const start = startingInventory(input);
  const items = carried ? asParsed(carried.items) : start.items;
  const saveItems = items.filter((i) => i.saves);
  const saveMagic = saveItems.reduce((n, i) => n + i.saves!, 0);
  const saveParts = {} as Record<Ability, Part[]>;
  const savingThrows = Object.fromEntries(
    ABILITIES.map((a) => {
      const proficient = saveProfs.has(a);
      saveParts[a] = partsOf({ label: ABILITY_LABEL[a], value: modifiers[a] }, proficient && { label: "Proficiency Bonus", value: pb }, { label: "Aura of Protection (Charisma)", value: cfx.saveBonus }, ...saveItems.map((i) => ({ label: i.name ?? i.text, value: i.saves! })));
      return [a, { mod: modifiers[a] + (proficient ? pb : 0) + cfx.saveBonus + saveMagic, proficient }];
    }),
  ) as DerivedStats["savingThrows"];

  // Thaumaturge (Cleric) and Magician (Druid) add Wisdom (minimum +1) to some Intelligence skills.
  const choices = input.classChoices ?? {};
  const wisBonus = Math.max(1, modifiers.wis);
  const orderBonus: Partial<Record<Skill, number>> = {
    ...(choices.divineOrder === "thaumaturge" ? { arcana: wisBonus, religion: wisBonus } : {}),
    ...(choices.primalOrder === "magician" ? { arcana: wisBonus, nature: wisBonus } : {}),
  };

  const profSkills = proficientSkills(input);
  const expertise = new Set(input.expertise ?? []);
  const skillParts = {} as Record<Skill, Part[]>;
  const skills = Object.fromEntries(
    SKILLS.map((s) => {
      const proficient = profSkills.has(s);
      const exp = proficient && expertise.has(s);
      const jack = !proficient && cfx.halfProficiency ? Math.floor(pb / 2) : 0;
      const check = cfx.checkBonus.filter((b) => b.ability === SKILL_INFO[s].ability).reduce((n, b) => n + b.value, 0);
      const mod = modifiers[SKILL_INFO[s].ability] + (proficient ? pb : 0) + (exp ? pb : 0) + jack + (orderBonus[s] ?? 0) + check;
      const ability = SKILL_INFO[s].ability;
      skillParts[s] = partsOf(
        { label: ABILITY_LABEL[ability], value: modifiers[ability] },
        proficient && { label: "Proficiency Bonus", value: pb },
        exp && { label: "Expertise (Proficiency Bonus again)", value: pb },
        { label: "Jack of All Trades (half Proficiency Bonus)", value: jack },
        { label: choices.divineOrder === "thaumaturge" ? "Thaumaturge (Wisdom)" : "Magician (Wisdom)", value: orderBonus[s] ?? 0 },
        ...cfx.checkBonus.filter((b) => b.ability === ability).map((b) => ({ label: b.label, value: b.value })),
      );
      return [s, { mod, proficient, expertise: exp }];
    }),
  ) as DerivedStats["skills"];

  // Later classes give only their multiclass training (see MULTICLASS_TRAITS).
  const later = classes.slice(1).map((c) => MULTICLASS_TRAITS[c.view.classId]);
  const armorTraining = [...(cls?.armor ?? []), ...later.flatMap((t) => t?.armor ?? []), ...cfx.armorTraining];
  const weaponProficiencies = [...(cls?.weapons ?? []), ...later.flatMap((t) => t?.weapons ?? []), ...cfx.weaponProficiencies];
  if (choices.divineOrder === "protector") {
    armorTraining.push("Heavy");
    weaponProficiencies.push("Martial");
  }
  if (choices.primalOrder === "warden") {
    armorTraining.push("Medium");
    weaponProficiencies.push("Martial");
  }

  const unarmored = [...classes.flatMap((c) => classUnarmored(c.view.classId)), ...fxList.flatMap((x) => (x.fx.unarmoredDefense ? [x.fx.unarmoredDefense] : []))];
  const ac = computeArmorClass(input, items, modifiers, armorTraining, unarmored, cfx.spellGroups.flatMap((g) => g.spells));
  const weaponProfs = [...new Set(weaponProficiencies)];

  const spellcasting = classes.flatMap((c) => {
    const casting = castingFor(castingKey(c.view));
    const name = getClass(c.view.classId)?.name ?? c.view.classId;
    return casting ? [{ classId: c.view.classId, name, ability: casting.ability, saveDc: 8 + pb + modifiers[casting.ability], attack: pb + modifiers[casting.ability] }] : [];
  });
  const spell = spellcasting[0] && { ability: spellcasting[0].ability, saveDc: spellcasting[0].saveDc, attack: spellcasting[0].attack };

  const baseDarkvision = option?.darkvision ?? sp?.darkvision ?? 0;
  const darkvision = cfx.darkvisionOrPlus ? (baseDarkvision > 0 ? baseDarkvision + cfx.darkvisionOrPlus : cfx.darkvisionOrPlus) : baseDarkvision;
  // Each speed feature checks its own condition (Fast Movement: no Heavy armor; Unarmored Movement: no armor or Shield).
  const speedBonuses = allFx.map(({ fx, classId }) => ({
    label: fx.speedLabel ?? SPEED_FEATURE[classId] ?? "Class feature",
    value: (fx.speedCondition === "noHeavyArmor" && ac.heavy) || (fx.speedCondition === "unarmored" && ac.armored) ? 0 : fx.speedBonus,
  }));
  const speedParts = partsOf(
    { label: option?.speed ? option.name : (sp?.name ?? "Base"), value: option?.speed ?? sp?.speed ?? 30 },
    { label: "Armor too heavy for your Strength", value: -ac.speedPenalty },
    ...speedBonuses,
  );
  const load = carried && loadOf(input, scores.str, carried);
  if (load && load.weight > load.capacity) speedParts.push({ label: `Carrying more than ${load.capacity} lb (Speed 5 ft at most)`, value: Math.min(0, 5 - sumParts(speedParts)) });

  return {
    level,
    classes: classes.map((c) => ({ classId: c.view.classId, name: getClass(c.view.classId)?.name ?? c.view.classId, level: c.level, subclass: getSubclass(subclassOf(c.view))?.name })),
    scores,
    modifiers,
    proficiencyBonus: pb,
    maxHp,
    armorClass: ac.armorClass,
    armorClassNote: ac.note,
    armorNotes: ac.notes,
    armorPenalty: { untrained: ac.untrained, stealth: ac.stealth },
    attacks: withArmorPenalty(computeAttacks(input, items, scores, modifiers, pb, weaponProfs, feats, level, cfx, fxByClass), ac.untrained),
    defenses: [...computeDefenses(input, classes), ...cfx.defenses],
    senses: [
      ...new Set([
        ...(darkvision > 0 ? [`Darkvision ${darkvision} ft`] : []),
        ...cfx.senses,
        ...(fightingStyles(input).has("blind-fighting") ? ["Blindsight 10 ft"] : []),
        ...(feats.includes("boon-of-truesight") ? ["Truesight 60 ft"] : []),
      ]),
    ],
    inventory: items.map((i) => i.text),
    gold: carried?.gold ?? start.gp,
    ...(load ? { load } : {}),
    halfProficiency: cfx.halfProficiency,
    initiative,
    speed: sumParts(speedParts),
    breakdown: { armorClass: ac.parts, initiative: initiativeParts, speed: speedParts, maxHp: hpParts, savingThrows: saveParts, skills: skillParts },
    darkvision,
    movement: cfx.movement,
    initiativeAdvantage: cfx.initiativeAdvantage,
    attacksPerAction: cfx.attacksPerAction,
    savingThrows,
    skills,
    passivePerception: 10 + skills.perception.mod,
    armorTraining: sortArmor(armorTraining),
    tools: allTools(input),
    languages: knownLanguages(input),
    otherCasting: [
      ...otherCasting(input, modifiers, pb),
      ...cfx.spellGroups.map((g) => ({ label: g.title, ability: g.ability, saveDc: 8 + pb + modifiers[g.ability], attack: pb + modifiers[g.ability] })),
    ],
    featureSpells: cfx.spellGroups.map(({ title, spells, note }) => ({ title, spells, note })),
    weaponProficiencies: weaponProfs,
    spell,
    spellcasting,
    spellSlots: slotsFor(classes),
    hitDice: hitDicePools(classes).map(({ name, die, count }) => ({ name, die, count })),
    resources: [...resourcesFor(input, modifiers, pb, classes, feats), ...cfx.resources],
    rest: cfx.rest,
    feats,
    rerollOnes: input.speciesId === "halfling",
    ...(feats.includes("heavy-armor-master") && ac.heavy ? { damageReduction: { amount: pb, types: ["Bludgeoning", "Piercing", "Slashing"], source: "Heavy Armor Master" } } : {}),
  };
}

/** The class feature that raises Speed. */
const SPEED_FEATURE: Record<string, string> = { barbarian: "Fast Movement", monk: "Unarmored Movement", paladin: "Aura of Alacrity", ranger: "Roving" };

const ARMOR_ORDER = ["Light", "Medium", "Heavy", "Shields"];
function sortArmor(list: string[]): string[] {
  return [...new Set(list)].sort((a, b) => ARMOR_ORDER.indexOf(a) - ARMOR_ORDER.indexOf(b));
}

/** Every language known: Common, the class's (Druidic, Thieves' Cant), creation picks and level-up picks (Deft Explorer). */
export function knownLanguages(input: EffectiveInput): string[] {
  const ids = classIdsOf(input);
  const picked = ids.flatMap((id) => CLASS_CHOICES[id] ?? []).filter((c) => c.kind === "language").flatMap((c) => picksOf(input, c.id));
  return [...new Set(["Common", ...ids.flatMap((id) => getClass(id)?.languages ?? []), ...input.languages, ...picked])];
}

export function allTools(input: EffectiveInput): string[] {
  const [first, ...later] = classIdsOf(input);
  const cls = getClass(first);
  const bg = getBackground(input.backgroundId);
  const fixed = [...(cls?.tools ?? []), ...later.flatMap((id) => MULTICLASS_TRAITS[id]?.tools ?? []), ...(bg && !bg.toolChoice ? [bg.tool] : [])];
  const chosen = Object.values(input.toolChoices ?? {}).flat();
  const featTools = featIds(input).flatMap((id) => (FEAT_TOOLS[id] ? [FEAT_TOOLS[id]] : []));
  return [...new Set([...fixed, ...chosen, ...(input.featTools ?? []), ...featTools])];
}

/** High Elf: after a Long Rest, Prestidigitation can be replaced with another Wizard cantrip. */
export const HIGH_ELF_SWAP = (input: Pick<CharacterInput, "speciesId" | "speciesOption">) => input.speciesId === "elf" && input.speciesOption === "high-elf";

export interface GrantedSpell {
  id: string;
  /** Character level the spell becomes available. */
  fromLevel: number;
  note?: string;
}

/** Cantrips and spells from the species and its lineage or legacy, with the level each unlocks. */
export function speciesSpells(input: Pick<EffectiveInput, "speciesId" | "speciesOption" | "advanced">): { label: string; spells: GrantedSpell[] } | undefined {
  const sp = getSpecies(input.speciesId);
  if (!sp) return undefined;
  const option = sp.option?.choices.find((c) => c.id === input.speciesOption);
  const sources = [sp.spells, option?.spells].filter((x) => !!x);
  if (!sources.length) return undefined;
  const spells: GrantedSpell[] = [];
  const swapped = HIGH_ELF_SWAP(input) ? input.advanced?.speciesCantrip : undefined;
  for (const src of sources) {
    for (const id of src.cantrips) spells.push(id === "prestidigitation" && swapped ? { id: swapped, fromLevel: 1, note: "in place of Prestidigitation" } : { id, fromLevel: 1 });
    if (src.level1) spells.push({ id: src.level1, fromLevel: 1, note: "always prepared; free casts equal to Proficiency Bonus per Long Rest" });
    if (src.level3) spells.push({ id: src.level3, fromLevel: 3, note: "once per Long Rest without a slot" });
    if (src.level5) spells.push({ id: src.level5, fromLevel: 5, note: "once per Long Rest without a slot" });
  }
  return { label: option ? `${sp.name} (${option.name})` : sp.name, spells };
}

function otherCasting(input: CharacterInput, modifiers: AbilityScores, pb: number): DerivedStats["otherCasting"] {
  const out: DerivedStats["otherCasting"] = [];
  const add = (label: string, ability: Ability | undefined) => {
    if (ability) out.push({ label, ability, saveDc: 8 + pb + modifiers[ability], attack: pb + modifiers[ability] });
  };
  const sp = getSpecies(input.speciesId);
  if (sp?.spellAbilityChoice) add(`${sp.option?.label ?? sp.name} spells`, input.speciesSpellAbility);
  if (sp?.id === "aasimar") add("Light Bearer", "cha");
  for (const src of magicInitiateSources(input)) add(`Magic Initiate (${src.list})`, input.magicInitiate?.[src.key]?.ability);
  return out;
}
