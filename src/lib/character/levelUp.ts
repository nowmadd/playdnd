// Gaining a level: what the new level gives and asks for, and the checks run before it's saved.
// Rules: SRD 5.2 "Character Creation" (Level Advancement), "Classes" and "Feats" (CC-BY-4.0), and the
// 2024 Player's Handbook for subclasses. Multiclassing: a level can go to any class (SRD 5.2 "Multiclassing");
// class rules read the build through that class (see classView in advancement.ts).

import {
  CLASS_CHOICES,
  CLASS_FEATURES,
  ELEMENTS,
  SKILLS,
  SKILL_INFO,
  WEAPONS,
  type Weapon,
  getWeapon,
  type ChoiceOption,
  type ClassChoice,
  FEATS,
  LEVEL_FEATS,
  MAGIC_INITIATE_LISTS,
  PROGRESSION,
  TOOLS,
  canLevelUp,
  getClass,
  getFeat,
  getSpell,
  getSubclass,
  spellsFor,
  subclassesFor,
  CLASS_CHOICE_INFO,
  LESSON_FEATS_WITH_PICKS,
  MULTICLASS_TRAITS,
  PRIMARY_ABILITIES,
  TOOLS_BY_KIND,
  type Ability,
  type AbilityScores,
  type ClassChoiceKind,
  type Feat,
  type LevelFeat,
  type LevelFeature,
  type Skill,
} from "../rules";
import {
  allLevelsOf,
  applyFeatScores,
  characterLevel,
  classLevels,
  classView,
  featKey,
  fixedHp,
  levelFeats,
  restFeatChoices,
  picksOf,
  ritualCasterSpells,
  primaryClass,
  subclassOf,
  type EffectiveInput,
  type LevelFeatPick,
  type LevelUp,
  type NewClassPicks,
} from "./advancement";
import { cantripsKnown, castingFor, castingKey, classSpellLists, maxPreparedLevel, onClassLists, prepareRule, preparedCount } from "./prepare";
import { MAX_SCORE, allTools, classIdsOf, deriveStats, featIds, fightingStyles, finalScores, knownLanguages, magicInitiateSources, proficiencyBonusFor, proficientSkills, weaponMasteryOptions } from "./rules";

/**
 * The class's cantrips after this level's new ones and swap (Agonizing Blast needs one it applies to),
 * with the subclass's always-prepared ones (Celestial: Sacred Flame) and the Book of Shadows, whose
 * cantrips count as Warlock spells.
 */
export function cantripsNow(input: EffectiveInput, choice: Pick<LevelUp, "cantrips" | "swaps" | "picks">, level: number, subclassId?: string): string[] {
  const [from, to] = choice.swaps?.cantrip ?? [];
  const own = [...(input.spells?.cantrips ?? []), ...(choice.cantrips ?? [])];
  const always = (getSubclass(subclassId)?.alwaysPrepared ?? []).filter((g) => g.level <= level).flatMap((g) => g.spells);
  return [
    ...(from && to ? [...own.filter((id) => id !== from), to] : own),
    ...always.filter((id) => getSpell(id)?.level === 0),
    ...(input.tomeSpells?.cantrips ?? []),
    ...(choice.picks?.["tome-cantrips"] ?? []),
  ];
}

/** Picks another held pick needs (Pact of the Blade under Thirsting Blade): they can't be swapped out. */
export const neededPicks = (def: ClassChoice, have: string[]) => new Set(have.flatMap((id) => def.options?.find((o) => o.id === id)?.requires ?? []));

/** A choice's picks before this level and with this level's picks added (see heldPicks). */
export type Held = (choiceId: string) => { before: string[]; now: string[] };

/**
 * The class's choices due at a level. `held` gives other choices' picks, for choices that need a pick first
 * (Blessed Warrior cantrips need Blessed Warrior); without it those are left out. A choice with `onRequire`
 * is due the level its requirement is first met (the Book of Shadows when Pact of the Tome is taken).
 */
export function choicesAt(classId: string, level: number, subclassId: string | undefined, held?: Held): { def: ClassChoice; count: number }[] {
  return (CLASS_CHOICES[classId] ?? [])
    .filter((c) => !c.subclass || c.subclass === subclassId)
    .map((def) => {
      if (!def.requires) return { def, count: gainsAt(def, level, subclassId) };
      const h = held?.(def.requires.choice);
      if (!h?.now.includes(def.requires.option)) return { def, count: 0 };
      const fresh = !h.before.includes(def.requires.option);
      return { def, count: gainsAt(def, level, subclassId) + (fresh ? def.onRequire ?? 0 : 0) };
    })
    .filter((d) => d.count > 0);
}

/** New picks a choice gives at a level, including a subclass's extra ones. */
const gainsAt = (def: ClassChoice, level: number, subclassId: string | undefined) =>
  (def.gains[level] ?? 0) + (subclassId ? def.gainsBySubclass?.[subclassId]?.[level] ?? 0 : 0);

/** A choice's picks from earlier levels (with its level 1 start) and with the ones made this level, for choicesAt. */
export const heldPicks =
  (input: EffectiveInput, picks: Record<string, string[]> = {}): Held =>
  (id) => {
    const def = CLASS_CHOICES[input.classId]?.find((c) => c.id === id);
    const before = def ? currentPicks(input, def) : picksOf(input, id);
    return { before, now: [...before, ...(picks[id] ?? [])] };
  };

/** Picks the character has now for a choice, including the level 1 pick it continues. */
export function currentPicks(input: EffectiveInput, def: ClassChoice): string[] {
  // A feat's choice that changes after a Long Rest (see restFeatChoices).
  if (def.id.startsWith("feat-")) return restFeatChoices(input).find((f) => featKey(f.featId) === def.id)?.picks ?? [];
  // The Book of Shadows is already folded into tomeSpells (level 1 picks, level-up picks or a rest's).
  if (def.tome) return input.tomeSpells?.[def.tome] ?? [];
  const start = def.start ? [input.classChoices?.[def.start]].filter((x): x is string => !!x) : [];
  if (def.kind === "weaponMastery") return input.weaponMasteries ?? [];
  if (def.kind === "skill") return [...proficientSkills(input)];
  if (def.kind === "expertise") return input.expertise ?? [];
  return picksOf(input, def.id, start);
}

/** Choices whose earlier picks can be swapped when gaining `level` (Invocations, Metamagic, maneuvers…). */
export function replaceableChoices(input: EffectiveInput, subclassId: string | undefined, level: number): ClassChoice[] {
  return (CLASS_CHOICES[input.classId] ?? []).filter(
    (c) => c.replaceOnLevelUp && (!c.subclass || c.subclass === subclassId) && (!c.replaceWhenGaining || gainsAt(c, level, subclassId) > 0) && currentPicks(input, c).length > 0,
  );
}

/**
 * Options for an "option" or "spell" choice that the character can pick at `level`, given what it already
 * has. Spell choices need the class to know which spell levels it has slots for.
 */
export function optionsFor(def: ClassChoice, level: number, have: string[], classId = "", cantrips?: string[], subclassId?: string): ChoiceOption[] {
  if (def.kind === "spell") return spellOptions(def, level, classId).filter((o) => !have.includes(o.id));
  return (def.options ?? []).filter(
    (o) => optionLevel(o, subclassId) <= level && (!o.requires || have.includes(o.requires)) && (o.repeatable || !have.includes(o.id)) && (!o.needsCantrip || !cantrips || cantrips.includes(o.needsCantrip)),
  );
}

/** The class level an option needs (lower for some subclasses). */
export const optionLevel = (o: ChoiceOption, subclassId?: string) => Math.min(o.minLevel ?? 1, (subclassId && o.minLevelBySubclass?.[subclassId]) || Infinity);

/** Every spell a "spell" choice allows at this level, as options. */
function spellOptions(def: ClassChoice, level: number, classId: string): ChoiceOption[] {
  const pick = def.spellPick;
  if (!pick) return [];
  const max = maxPreparedLevel(classId, level);
  const levels = pick.levels ?? [...(pick.cantrips ? [0] : []), ...Array.from({ length: max }, (_, i) => i + 1)];
  const seen = new Map<string, ChoiceOption>();
  for (const l of levels) {
    for (const list of pick.lists) {
      for (const s of spellsFor(list, l)) {
        if (pick.ritual && !s.ritual) continue;
        const lists = pick.lists.filter((x) => s.classes.includes(x)).join("/");
        seen.set(s.id, { id: s.id, name: s.name, description: `${s.level ? `Level ${s.level}` : "Cantrip"} ${s.school} · ${lists}` });
      }
    }
  }
  return [...seen.values()];
}

export interface LevelUpPlan {
  /** The class level after this level. */
  level: number;
  /** The character level after this level. */
  characterLevel: number;
  classId: string;
  /** The first level in this class (multiclassing): see `firstLevel`. */
  newClass: boolean;
  /** Whose spellcasting applies at the new level: the class, or a casting subclass (see castingKey). */
  castingKey: string;
  hitDie: number;
  fixedHp: number;
  /** Class features gained at this level (subclass features come from `subclassFeatures`). */
  features: LevelFeature[];
  /** New class cantrips to learn. */
  cantrips: number;
  /** Spells to add to a Wizard's spellbook. */
  spellbook: number;
  /** Spells to add to the prepared list (the Prepared Spells number went up). */
  prepared: number;
  /** Highest spell level this class can prepare at the new level (worked out for the class alone). */
  maxSpellLevel: number;
  /** A new level of spell slots opens at this level. */
  newSlotLevel: boolean;
  /** Choose the subclass now. */
  subclass: boolean;
  /** Replace one prepared spell when gaining a level (Bard, Sorcerer, Warlock). */
  spellSwap: boolean;
  /** Replace one cantrip when gaining a level (Cleric, and others per their class text). */
  cantripSwap: boolean;
  /** "asi": Ability Score Improvement or another feat; "boon": Epic Boon or another feat. */
  feat: "asi" | "boon" | null;
  spellMastery: boolean;
  signatureSpells: boolean;
  /** Ritual Caster: the Proficiency Bonus rises at this level, so one more Ritual spell. */
  ritualSpell: boolean;
  /** A new class's level 1 picks (multiclassing). */
  firstLevel?: FirstLevelPicks;
}

/** What taking a first level in a new class asks for (its "As a Multiclass Character" traits and level 1 features). */
export interface FirstLevelPicks {
  /** One skill: any (Bard) or from the class list (Ranger, Rogue). */
  skill: Skill[] | null;
  /** One Musical Instrument (Bard). */
  instrument: boolean;
  /** Rogue Expertise. */
  expertise: number;
  weaponMastery: { count: number; meleeOnly?: boolean } | null;
  /** Fighting Style, Divine Order, Primal Order or Eldritch Invocation. */
  level1Choices: ClassChoiceKind[];
  /** Rogue Thieves' Cant: one more language. */
  languages: number;
}

/** Levels the character has in a class (0 when it doesn't have it). */
export function classLevelOf(input: EffectiveInput, classId: string): number {
  return classLevels({ classId: primaryClass(input) }, allLevelsOf(input)).find((c) => c.classId === classId)?.level ?? 0;
}

/** Cantrips a class knows at its level 1 (Thaumaturge and Magician add one). */
const firstCantrips = (key: string, picks?: NewClassPicks) =>
  cantripsKnown(key, 1) + (picks?.classChoices?.divineOrder === "thaumaturge" || picks?.classChoices?.primalOrder === "magician" ? 1 : 0);

/**
 * What gaining the next level gives and asks for, in `classId` (the level 1 class by default; another
 * class is multiclassing). `newSubclass` is the subclass being chosen at this level, if any: a casting
 * subclass (Eldritch Knight) starts casting the moment it's chosen. `newClass` holds a new class's
 * level 1 picks, which can change how many cantrips it learns.
 */
export function levelUpPlan(input: EffectiveInput, newSubclass?: string, classId: string = primaryClass(input), newClass?: NewClassPicks): LevelUpPlan | null {
  const cls = getClass(classId);
  const prog = PROGRESSION[classId];
  const view = classView(input, classId);
  const has = classLevelOf(input, classId);
  const level = has + 1;
  const charLevel = characterLevel(input) + 1;
  if (!cls || !prog || charLevel > 20 || level > 20 || !canLevelUp(classId)) return null;
  const isNew = has === 0;
  const choosing = level === prog.subclassLevel;
  const key = castingKey(view, choosing ? newSubclass : subclassOf(view));
  const casting = castingFor(key);
  const features: LevelFeature[] = isNew ? cls.features.map((f) => ({ level: 1, ...f })) : (CLASS_FEATURES[classId] ?? []).filter((f) => f.level === level);
  const names = prog.features[level - 1] ?? [];
  const max = casting ? maxPreparedLevel(key, level) : 0;
  const traits = MULTICLASS_TRAITS[classId];
  const skillList = cls.skillChoices.from === "any" ? [...SKILLS] : cls.skillChoices.from;
  return {
    level,
    characterLevel: charLevel,
    classId,
    newClass: isNew,
    castingKey: key,
    hitDie: cls.hitDie,
    fixedHp: fixedHp(cls.hitDie),
    features,
    cantrips: !casting ? 0 : isNew ? firstCantrips(key, newClass) : Math.max(0, cantripsKnown(key, level) - cantripsKnown(key, level - 1)),
    spellbook: casting?.spellbook ? (isNew ? casting.spellbook : 2) : 0,
    prepared: casting ? Math.max(0, preparedCount(key, level) - (view.spells?.prepared.length ?? 0)) : 0,
    maxSpellLevel: max,
    newSlotLevel: !!casting && max > maxPreparedLevel(key, level - 1),
    subclass: choosing,
    spellSwap: !isNew && prepareRule(key)?.when === "levelUp" && (view.spells?.prepared.length ?? 0) > 0,
    cantripSwap: !isNew && !!prepareRule(key)?.levelUpCantripSwap && (view.spells?.cantrips.length ?? 0) > 0,
    feat: names.includes("Epic Boon") ? "boon" : names.includes("Ability Score Improvement") ? "asi" : null,
    spellMastery: classId === "wizard" && level === 18,
    signatureSpells: classId === "wizard" && level === 20,
    ritualSpell: featIds(input).includes("ritual-caster") && proficiencyBonusFor(charLevel) > proficiencyBonusFor(charLevel - 1),
    ...(isNew
      ? {
          firstLevel: {
            skill: traits?.skill === "any" ? [...SKILLS] : traits?.skill === "class" ? skillList : null,
            instrument: !!traits?.instrument,
            expertise: cls.expertise ?? 0,
            weaponMastery: cls.weaponMastery ?? null,
            level1Choices: cls.level1Choices ?? [],
            languages: cls.bonusLanguages ?? 0,
          },
        }
      : {}),
  };
}

/**
 * Classes the character could take its next level in: its own classes, and new ones whose primary
 * ability (and that of every class it has) is 13 or more. `reason` says why a class is closed.
 */
/**
 * Multiclassing switch: off for now (the user's call), so only the classes a character already has can
 * gain levels. The rules stay built and tested; turn it on here (tests switch it on with setMulticlass).
 */
let multiclassOn = false;
export const multiclassEnabled = () => multiclassOn;
export const setMulticlass = (on: boolean) => {
  multiclassOn = on;
};

export function classOptions(input: EffectiveInput): { classId: string; name: string; level: number; open: boolean; reason?: string }[] {
  const scores = currentScores(input);
  const mine = classIdsOf(input);
  const meets = (id: string) => {
    const p = PRIMARY_ABILITIES[id];
    if (!p) return true;
    return p.need === "all" ? p.abilities.every((a) => scores[a] >= 13) : p.abilities.some((a) => scores[a] >= 13);
  };
  const need = (id: string) => {
    const p = PRIMARY_ABILITIES[id];
    return p ? p.abilities.map((a) => a.toUpperCase()).join(p.need === "all" ? " and " : " or ") + " 13" : "";
  };
  const short = mine.filter((id) => !meets(id));
  return Object.keys(PROGRESSION).flatMap((id) => {
    const cls = getClass(id);
    if (!cls) return [];
    const level = classLevelOf(input, id);
    if (level > 0) return [{ classId: id, name: cls.name, level, open: level < 20 }];
    if (!multiclassOn) return [{ classId: id, name: cls.name, level: 0, open: false, reason: "Multiclassing is turned off" }];
    const reason = !meets(id) ? `Needs ${need(id)}` : short.length ? `Your ${short.map((x) => getClass(x)?.name).join(" and ")} needs ${short.map(need).join(", ")}` : undefined;
    return [{ classId: id, name: cls.name, level: 0, open: !reason, reason }];
  });
}

/** Subclass features gained at `level` (all of them up to `level` when `upTo`). */
export function subclassFeatures(subclassId: string | undefined, level: number, upTo = false): LevelFeature[] {
  return (getSubclass(subclassId)?.features ?? []).filter((f) => (upTo ? f.level <= level : f.level === level));
}

/** Savant spells the subclass gives at this level: how many, of what school and up to what level. */
export function savantPicks(subclassId: string | undefined, plan: LevelUpPlan): { count: number; school: string; maxLevel: number } | null {
  const sub = getSubclass(subclassId);
  if (!sub?.savantSchool) return null;
  const prog = PROGRESSION[plan.classId];
  if (plan.level === prog?.subclassLevel) return { count: 2, school: sub.savantSchool, maxLevel: Math.min(2, plan.maxSpellLevel) };
  if (plan.level > (prog?.subclassLevel ?? 99) && plan.newSlotLevel) return { count: 1, school: sub.savantSchool, maxLevel: plan.maxSpellLevel };
  return null;
}

/** The subclass's free cantrip at this level, and whether the player must pick a different one (already known). */
export function bonusCantripFor(input: EffectiveInput, subclassId: string | undefined, level: number): { spell: string; known: boolean } | null {
  const free = getSubclass(subclassId)?.freeCantrip;
  if (!free || free.level !== level) return null;
  return { spell: free.spell, known: (input.spells?.cantrips ?? []).includes(free.spell) };
}

/** Ability scores right now, after earlier feats. */
export function currentScores(input: EffectiveInput): AbilityScores {
  return applyFeatScores(finalScores(input), input, featCap);
}

const featCap = (id: string) => (getFeat(id) as LevelFeat | undefined)?.asi?.max ?? MAX_SCORE;

/** Feats the character can take at this level. Origin feats have no prerequisite, so they're always open. */
export function featOptions(input: EffectiveInput, plan: LevelUpPlan): (Feat | LevelFeat)[] {
  const owned = new Set(featIds(input));
  const scores = currentScores(input);
  const hasCasting = !!castingFor(castingKey(input));
  // The Fighting Style feature: a level 1 style, or a class choice that gives one (even if it picked an alternative).
  const styles = fightingStyles(input);
  const hasStyleFeature = !!input.classChoices?.fightingStyle || (CLASS_CHOICES[input.classId] ?? []).some((c) => c.fightingStyle && currentPicks(input, c).length > 0);
  const training = deriveStats(input, plan.characterLevel - 1).armorTraining;
  const qualifies = (f: Feat | LevelFeat) => {
    if (owned.has(f.id) && !f.repeatable) return false;
    if (!("prerequisite" in f)) return true;
    const p = f.prerequisite;
    if (plan.level < p.level) return false;
    if (p.anyScore13 && !p.anyScore13.some((a) => scores[a] >= 13)) return false;
    if (p.spellcasting && !hasCasting) return false;
    if (p.fightingStyle && !hasStyleFeature) return false;
    if (p.armor && !training.includes(p.armor)) return false;
    if (f.category === "fightingStyle" && styles.has(f.id)) return false;
    // Elemental Adept repeats only while a damage type is left.
    if (f.id === "elemental-adept" && takenTypes(input, "elemental-adept").length >= ELEMENTS.length) return false;
    return true;
  };
  return [...LEVEL_FEATS, ...FEATS].filter(qualifies);
}

/** Magic Initiate lists the character hasn't used yet (the feat repeats with a different list). */
export function unusedMagicInitiateLists(input: EffectiveInput): string[] {
  const used = new Set<string>(magicInitiateSources(input).map((s) => s.list));
  return MAGIC_INITIATE_LISTS.filter((l) => !used.has(l));
}

const spellsOk = (ids: string[], test: (id: string) => boolean) => ids.every(test) && new Set(ids).size === ids.length;

/**
 * Check one level's choices against the rules. `input` is the character as it is now (level-ups folded in).
 * Returns a list of problems; empty when the level can be taken.
 */
export function checkLevelUp(character: EffectiveInput, choice: LevelUp): string[] {
  const plan = levelUpPlan(character, choice.subclass, choice.classId, choice.newClass);
  if (!plan) return [getClass(choice.classId) ? "This character can't gain a level in that class." : "Choose a class."];
  const errors: string[] = [];
  // Everything below reads the character through the class gaining the level.
  const input = classView(character, choice.classId);
  const cls = getClass(input.classId)!;
  if (plan.newClass) {
    const open = classOptions(character).find((o) => o.classId === choice.classId);
    if (!open?.open) errors.push(`You can't take a level in ${cls.name} yet${open?.reason ? `: ${open.reason}` : ""}.`);
    errors.push(...checkNewClass(input, plan, choice.newClass ?? {}));
  } else if (choice.newClass) errors.push("Level 1 picks are only for a class you don't have yet.");
  const casting = castingFor(plan.castingKey);
  const list = casting?.list;
  const book = new Set(input.spells?.spellbook ?? []);
  const known = new Set(input.spells?.cantrips ?? []);
  const prepared = new Set(input.spells?.prepared ?? []);

  if (choice.hpRoll !== undefined && (choice.hpRoll < 1 || choice.hpRoll > plan.hitDie)) errors.push(`The Hit Point Die roll must be 1–${plan.hitDie}.`);

  // Cantrips
  const cantrips = choice.cantrips ?? [];
  if (cantrips.length !== plan.cantrips) errors.push(plan.cantrips ? `Learn ${plan.cantrips} new cantrip${plan.cantrips > 1 ? "s" : ""}.` : "No new cantrips at this level.");
  else if (!spellsOk(cantrips, (id) => { const s = getSpell(id); return !!s && s.level === 0 && !!list && s.classes.includes(list) && !known.has(id); })) {
    errors.push(`New cantrips must be different ${list} cantrips you don't know yet.`);
  }

  // Spellbook
  const newBook = choice.spellbook ?? [];
  if (newBook.length !== plan.spellbook) errors.push(plan.spellbook ? `Add ${plan.spellbook} spells to your spellbook.` : "This class doesn't keep a spellbook.");
  else if (!spellsOk(newBook, (id) => { const s = getSpell(id); return !!s && s.level >= 1 && s.level <= plan.maxSpellLevel && !!list && s.classes.includes(list) && !book.has(id); })) {
    errors.push(`Spellbook spells must be different ${list} spells of level ${plan.maxSpellLevel} or lower that aren't in your book.`);
  }

  // Subclass
  const subclassId = plan.subclass ? choice.subclass : subclassOf(input);
  if (plan.subclass && !subclassesFor(input.classId).some((s) => s.id === choice.subclass)) errors.push(`Choose a ${cls.name} subclass.`);
  if (!plan.subclass && choice.subclass) errors.push("The subclass is chosen at another level.");

  // Savant spells
  const savant = savantPicks(subclassId, plan);
  const free = choice.freeSpells ?? [];
  const bookAfter = new Set([...book, ...newBook]);
  if ((savant?.count ?? 0) !== free.length) errors.push(savant ? `Add ${savant.count} free ${savant.school} spell${savant.count > 1 ? "s" : ""} to your spellbook.` : "No free spells at this level.");
  else if (savant && !spellsOk(free, (id) => { const s = getSpell(id); return !!s && s.school === savant.school && s.level >= 1 && s.level <= savant.maxLevel && !!list && s.classes.includes(list) && !bookAfter.has(id); })) {
    errors.push(`Free spells must be different ${list} ${savant.school} spells of level ${savant.maxLevel} or lower, not already in your book.`);
  }

  // Free cantrip (Illusionist: Minor Illusion, or another Wizard cantrip if already known)
  const bonus = bonusCantripFor(input, subclassId, plan.level);
  if (!bonus && choice.bonusCantrip) errors.push("No free cantrip at this level.");
  if (bonus) {
    const pick = choice.bonusCantrip;
    const knownAfter = new Set([...known, ...cantrips]);
    if (!bonus.known && !knownAfter.has(bonus.spell) && pick !== bonus.spell) errors.push(`You learn ${getSpell(bonus.spell)?.name} for free.`);
    else if ((bonus.known || knownAfter.has(bonus.spell)) && (!pick || pick === bonus.spell || knownAfter.has(pick) || getSpell(pick)?.level !== 0 || !getSpell(pick)?.classes.includes(list!))) {
      errors.push(`You already know ${getSpell(bonus.spell)?.name}: choose a different ${list} cantrip.`);
    }
  }

  // Prepared spells (Wizards prepare from the spellbook, now including this level's additions)
  const newPrepared = choice.prepared ?? [];
  const fromBook = casting?.spellbook;
  const bookFinal = new Set([...bookAfter, ...free]);
  if (newPrepared.length !== plan.prepared) errors.push(plan.prepared ? `Prepare ${plan.prepared} more spell${plan.prepared > 1 ? "s" : ""}.` : "Your prepared list doesn't grow at this level.");
  else if (!spellsOk(newPrepared, (id) => { const s = getSpell(id); return !!s && s.level >= 1 && s.level <= plan.maxSpellLevel && !prepared.has(id) && (fromBook ? bookFinal.has(id) : onClassLists(plan.castingKey, plan.level, s)); })) {
    errors.push(fromBook ? "New prepared spells must be different spells from your spellbook that aren't prepared yet." : `New prepared spells must be different ${classSpellLists(plan.castingKey, plan.level).join("/")} spells you have slots for.`);
  }

  if (choice.expertise?.length) errors.push("Expertise is picked through the class's choices.");
  errors.push(...checkChoices(input, plan, choice, subclassId));
  errors.push(...checkSwaps(input, plan, choice, subclassId));
  errors.push(...checkLessons(input, choice));

  // Feat
  if (plan.feat) errors.push(...checkFeat(input, plan, choice));
  else if (choice.feat) errors.push("No feat at this level.");
  errors.push(...checkRitualSpell(input, plan, choice));

  // Spell Mastery (18) and Signature Spells (20)
  const mastery = choice.spellMastery ?? [];
  if (plan.spellMastery) {
    const [l1, l2] = mastery.map((id) => getSpell(id));
    if (mastery.length !== 2 || l1?.level !== 1 || l2?.level !== 2 || ![l1, l2].every((s) => s && s.castingTime === "Action" && bookFinal.has(s.id))) {
      errors.push("Spell Mastery: choose a level 1 and a level 2 spell from your spellbook with a casting time of an action.");
    }
  } else if (mastery.length) errors.push("Spell Mastery comes at level 18.");
  const signature = choice.signatureSpells ?? [];
  if (plan.signatureSpells) {
    if (signature.length !== 2 || !spellsOk(signature, (id) => getSpell(id)?.level === 3 && bookFinal.has(id))) errors.push("Signature Spells: choose two different level 3 spells from your spellbook.");
  } else if (signature.length) errors.push("Signature Spells come at level 20.");

  return errors;
}

/** The class's level choices (skills, Expertise, weapon masteries, options) for this level. */
function checkChoices(input: EffectiveInput, plan: LevelUpPlan, choice: LevelUp, subclassId: string | undefined): string[] {
  const errors: string[] = [];
  const picks = choice.picks ?? {};
  const due = choicesAt(input.classId, plan.level, subclassId, heldPicks(input, picks));
  for (const key of Object.keys(picks)) if (!due.some((d) => d.def.id === key) && picks[key].length) errors.push("That choice isn't part of this level.");
  // Skills picked this level count as proficient for Expertise picked this level.
  const prof = proficientSkills(input);
  for (const { def } of due) if (def.kind === "skill") for (const s of picks[def.id] ?? []) prof.add(s as Skill);
  const expertNow = new Set<string>(input.expertise ?? []);

  for (const { def, count } of due) {
    const got = picks[def.id] ?? [];
    if (got.length !== count) {
      errors.push(`${def.label}: choose ${count}.`);
      continue;
    }
    if (new Set(got).size !== got.length && def.kind !== "option") {
      errors.push(`${def.label}: each pick must be different.`);
      continue;
    }
    const allowedSkill = (s: string) => !def.skills || def.skills.includes(s as Skill);
    switch (def.kind) {
      case "skill":
        if (got.some((s) => !(SKILLS as readonly string[]).includes(s) || !allowedSkill(s) || proficientSkills(input).has(s as Skill))) errors.push(`${def.label}: choose skills from the list you aren't proficient in yet.`);
        break;
      case "expertise":
        if (got.some((s) => !allowedSkill(s) || !prof.has(s as Skill) || expertNow.has(s))) errors.push(`${def.label}: choose skills you're proficient in that don't have Expertise yet.`);
        got.forEach((s) => expertNow.add(s));
        break;
      case "tool": {
        const have = new Set(allTools(input));
        if (got.some((t) => !(def.tools ?? []).includes(t) || have.has(t))) errors.push(`${def.label}: choose tools from the list you aren't proficient with yet.`);
        break;
      }
      case "language": {
        const known = new Set(knownLanguages(input));
        if (got.some((l) => !(def.languages ?? []).includes(l) || known.has(l))) errors.push(`${def.label}: choose languages you don't know yet.`);
        break;
      }
      case "weaponMastery": {
        const have = new Set(input.weaponMasteries ?? []);
        if (got.some((id) => { const w = getWeapon(id); return !w || have.has(id) || (def.meleeOnly && w.kind !== "Melee"); })) {
          errors.push(`${def.label}: choose ${def.meleeOnly ? "Melee " : ""}weapon kinds you don't already have mastery with.`);
        }
        break;
      }
      case "option":
      case "spell": {
        let have = currentPicks(input, def);
        for (const id of got) {
          if (!optionsFor(def, plan.level, have, input.classId, cantripsNow(input, choice, plan.level, subclassId), subclassId).some((o) => o.id === id) || lessonBlocked(input, id)) {
            errors.push(`${def.label}: "${def.options?.find((o) => o.id === id)?.name ?? id}" isn't available (level, prerequisite, or already chosen).`);
            break;
          }
          have = [...have, id];
        }
        break;
      }
    }
  }
  return errors;
}

/** Swaps allowed when gaining a level: one Invocation/Metamagic/…, one prepared spell, one cantrip. */
function checkSwaps(input: EffectiveInput, plan: LevelUpPlan, choice: LevelUp, subclassId: string | undefined): string[] {
  const errors: string[] = [];
  const list = castingFor(plan.castingKey)?.list;
  for (const [key, [from, to]] of Object.entries(choice.swaps ?? {})) {
    if (key === "spell") {
      const prepared = input.spells?.prepared ?? [];
      const s = getSpell(to);
      if (!plan.spellSwap) errors.push("This class can't replace a prepared spell when gaining a level.");
      else if (!prepared.includes(from) || prepared.includes(to) || (choice.prepared ?? []).includes(to) || !s || s.level < 1 || s.level > plan.maxSpellLevel || !onClassLists(plan.castingKey, plan.level, s)) {
        errors.push(`Replace one prepared spell with another ${classSpellLists(plan.castingKey, plan.level).join("/")} spell you have slots for.`);
      }
    } else if (key === "cantrip") {
      const known = input.spells?.cantrips ?? [];
      const s = getSpell(to);
      if (!plan.cantripSwap) errors.push("This class can't replace a cantrip when gaining a level.");
      else if (from === getSubclass(subclassId)?.freeCantrip?.spell) errors.push(`${getSpell(from)?.name ?? from} can't be replaced.`);
      else if (!known.includes(from) || known.includes(to) || (choice.cantrips ?? []).includes(to) || s?.level !== 0 || !list || !s.classes.includes(list)) {
        errors.push(`Replace one cantrip with another ${list} cantrip you don't know.`);
      }
    } else {
      const def = replaceableChoices(input, subclassId, plan.level).find((c) => c.id === key);
      const have = def ? currentPicks(input, def) : [];
      const without = have.filter((x, i) => i !== have.indexOf(from));
      if (!def || !have.includes(from) || !optionsFor(def, plan.level, without, input.classId, cantripsNow(input, choice, plan.level, subclassId), subclassId).some((o) => o.id === to) || to === from || lessonBlocked(input, to)) {
        const label = def?.label ?? CLASS_CHOICES[input.classId]?.find((c) => c.id === key)?.label ?? "That choice";
        errors.push(`${label}: replace one pick with another you qualify for${def ? "" : " (not at this level)"}.`);
      } else {
        // "You can't replace an invocation in this way if it's a prerequisite for another invocation that you have."
        const final = [...without, to, ...(choice.picks?.[key] ?? [])];
        if (neededPicks(def, final).has(from) && !final.includes(from)) errors.push(`${def.label}: ${def.options?.find((o) => o.id === from)?.name ?? from} can't be replaced while another pick needs it.`);
      }
    }
  }
  return errors;
}

function checkFeat(input: EffectiveInput, plan: LevelUpPlan, choice: LevelUp): string[] {
  const pick = choice.feat;
  if (!pick) return [plan.feat === "boon" ? "Choose an Epic Boon or another feat." : "Choose Ability Score Improvement or another feat."];
  const feat = featOptions(input, plan).find((f) => f.id === pick.id);
  if (!feat) return ["You don't qualify for that feat (or already have it)."];
  const errors: string[] = [];
  const scores = currentScores(input);

  // Ability Score Increase
  const asi = "asi" in feat ? feat.asi : undefined;
  const given = Object.entries(pick.asi ?? {}) as [Ability, number][];
  if (asi) {
    const total = given.reduce((n, [, v]) => n + v, 0);
    const okAbilities = given.every(([a]) => asi.abilities === "any" || asi.abilities.includes(a));
    const shape = asi.split ? given.length === 1 ? given[0][1] === 2 : given.length === 2 && given.every(([, v]) => v === 1) : given.length === 1;
    if (total !== asi.points || !okAbilities || !shape) {
      errors.push(asi.split ? "Increase one score by 2, or two scores by 1." : `Increase ${asi.abilities === "any" ? "one score" : asi.abilities.map((a) => a.toUpperCase()).join(" or ")} by ${asi.points}.`);
    } else if (given.some(([a, v]) => scores[a] + v > asi.max)) errors.push(`That would raise a score above ${asi.max}.`);
    else if (feat.id === "resilient" && given.some(([a]) => deriveStats(input, plan.characterLevel - 1).savingThrows[a].proficient)) errors.push("Resilient: choose an ability you don't have saving throw proficiency in.");
  } else if (given.length) errors.push(`${feat.name} doesn't increase ability scores.`);

  errors.push(...checkFeatPicks(input, feat, pick));
  errors.push(...checkGeneralPicks(input, plan, feat, pick));
  return errors;
}

/** Damage types already taken with a feat (Elemental Adept repeats with a new type). */
const takenTypes = (input: EffectiveInput, featId: string) => levelFeats(input).filter((f) => f.pick.id === featId).flatMap((f) => f.pick.damageTypes ?? []);

/** The choices General feats and Epic Boons ask for (see FeatPickSpec). */
function checkGeneralPicks(input: EffectiveInput, plan: LevelUpPlan, feat: Feat | LevelFeat, pick: LevelFeatPick): string[] {
  const spec = ("picks" in feat && feat.picks) || {};
  const errors: string[] = [];
  const prof = proficientSkills(input);
  const expert = new Set(input.expertise ?? []);
  const skills = pick.skills ?? [];
  const expertise = pick.expertise ?? [];

  if (spec.skillOrExpertise) {
    const chosen = [...skills, ...expertise];
    const one = chosen[0];
    if (chosen.length !== 1 || !spec.skillOrExpertise.includes(one)) errors.push(`${feat.name}: choose one of ${spec.skillOrExpertise.map((s) => SKILL_INFO[s].name).join(", ")}.`);
    else if (skills.length && prof.has(one)) errors.push(`${feat.name}: you're already proficient in ${SKILL_INFO[one].name}, so take Expertise in it.`);
    else if (expertise.length && (!prof.has(one) || expert.has(one))) errors.push(`${feat.name}: Expertise needs a skill you're proficient in without Expertise.`);
  } else if (spec.skillAndExpertise) {
    const [s] = skills;
    const [e] = expertise;
    if (skills.length !== 1 || prof.has(s)) errors.push(`${feat.name}: choose one skill you aren't proficient in.`);
    if (expertise.length !== 1 || !(prof.has(e) || e === s) || expert.has(e)) errors.push(`${feat.name}: choose Expertise in one skill you're proficient in.`);
  } else if (spec.expertise) {
    if (expertise.length !== 1 || expert.has(expertise[0])) errors.push(`${feat.name}: choose Expertise in one skill.`);
    if (skills.length) errors.push(`${feat.name} gives every skill already.`);
  } else {
    if (expertise.length) errors.push(`${feat.name} doesn't give Expertise.`);
  }

  const types = pick.damageTypes ?? [];
  if (spec.damageTypes) {
    const { count, from } = spec.damageTypes;
    const taken = feat.id === "elemental-adept" ? takenTypes(input, feat.id) : [];
    if (types.length !== count || new Set(types).size !== count || types.some((t) => !from.includes(t) || taken.includes(t))) errors.push(`${feat.name}: choose ${count === 1 ? "a damage type" : `${count} different damage types`} from ${from.join(", ")}${taken.length ? ` (not ${taken.join(", ")})` : ""}.`);
  } else if (types.length) errors.push(`${feat.name} doesn't ask for damage types.`);

  const spells = pick.spells ?? [];
  if (spec.spells) {
    const { level, schools, ritual } = spec.spells;
    const count = spec.spells.count === "pb" ? proficiencyBonusFor(plan.characterLevel) : spec.spells.count;
    const ok = (id: string) => {
      const s = getSpell(id);
      return !!s && s.level === level && (!schools || schools.includes(s.school)) && (!ritual || !!s.ritual);
    };
    if (spells.length !== count || !spellsOk(spells, ok)) {
      errors.push(`${feat.name}: choose ${count} different level ${level} ${schools ? `${schools.join(" or ")} ` : ""}${ritual ? "Ritual " : ""}spell${count > 1 ? "s" : ""}.`);
    }
  } else if (spells.length) errors.push(`${feat.name} doesn't give spells to choose.`);

  if (spec.weaponMastery) {
    const options = featMasteryOptions(input);
    if (!pick.weapon || !options.some((w) => w.id === pick.weapon)) errors.push(`${feat.name}: choose a kind of Simple or Martial weapon you're proficient with.`);
  } else if (pick.weapon) errors.push(`${feat.name} doesn't ask for a weapon.`);
  return errors;
}

/** Weapon Master: Simple or Martial weapons the character is proficient with. */
export function featMasteryOptions(input: EffectiveInput): Weapon[] {
  const profs = deriveStats(input, characterLevel(input)).weaponProficiencies;
  return WEAPONS.filter((w) => profs.includes(w.category) || profs.includes(w.name));
}

/** Ritual Caster's extra spell when the Proficiency Bonus rises: a level 1 Ritual spell not chosen yet. */
export function checkRitualSpell(input: EffectiveInput, plan: LevelUpPlan, choice: LevelUp): string[] {
  if (!plan.ritualSpell) return choice.ritualSpell ? ["Ritual Caster gains a spell only when your Proficiency Bonus rises."] : [];
  const s = getSpell(choice.ritualSpell ?? "");
  if (!s || s.level !== 1 || !s.ritual || ritualCasterSpells(input).includes(s.id)) return ["Ritual Caster: choose one more level 1 Ritual spell."];
  return [];
}

/**
 * The picks an Origin feat needs, whether taken as a feat or through Lessons of the First Ones:
 * Skilled (3 skills or tools), Crafter (3 Artisan's Tools), Musician (3 Musical Instruments) and Magic
 * Initiate (a new spell list, 2 cantrips, a level 1 spell, the casting ability).
 */
export function checkFeatPicks(input: EffectiveInput, feat: Feat | LevelFeat, pick: LevelFeatPick): string[] {
  const errors: string[] = [];
  const skills = pick.skills ?? [];
  const tools = pick.tools ?? [];
  const have = new Set(allTools(input));
  if (feat.id === "skilled") {
    const prof = proficientSkills(input);
    if (skills.length + tools.length !== 3 || new Set(skills).size !== skills.length || new Set(tools).size !== tools.length) errors.push("Skilled: choose three different skills or tools.");
    else if (skills.some((s) => prof.has(s)) || tools.some((t) => !TOOLS.includes(t) || have.has(t))) errors.push("Skilled: choose skills and tools you aren't proficient with yet.");
  } else if ("toolChoice" in feat && feat.toolChoice) {
    const { count, kind } = feat.toolChoice;
    const options = feat.toolChoice.from ?? TOOLS_BY_KIND[kind];
    if (skills.length) errors.push(`${feat.name} doesn't give skills.`);
    if (tools.length !== count || new Set(tools).size !== count || tools.some((t) => !options.includes(t) || have.has(t))) errors.push(`${feat.name}: choose ${count} different ${kind === "artisan" ? "Artisan's Tools" : "Musical Instruments"} you aren't proficient with yet.`);
  } else if (tools.length || (skills.length && !("picks" in feat && (feat.picks?.skillOrExpertise || feat.picks?.skillAndExpertise)))) errors.push(`${feat.name} doesn't give skills or tools.`);

  // Magic Initiate: a list not used before, 2 cantrips and a level 1 spell from it
  const mi = pick.magicInitiate;
  if (feat.id === "magic-initiate") {
    if (!mi) errors.push("Magic Initiate: choose a spell list, two cantrips and a level 1 spell.");
    else {
      if (!unusedMagicInitiateLists(input).includes(mi.list)) errors.push("Magic Initiate repeats only with a different spell list.");
      if (mi.cantrips.length !== 2 || !spellsOk(mi.cantrips, (id) => getSpell(id)?.level === 0 && !!getSpell(id)?.classes.includes(mi.list))) errors.push(`Magic Initiate: choose two different ${mi.list} cantrips.`);
      if (!mi.spell || getSpell(mi.spell)?.level !== 1 || !getSpell(mi.spell)?.classes.includes(mi.list)) errors.push(`Magic Initiate: choose a level 1 ${mi.list} spell.`);
    }
  } else if (mi) errors.push(`${feat.name} doesn't give spells.`);
  return errors;
}

/** Lessons of the First Ones for a feat the character already has (and can't take twice). */
export function lessonBlocked(input: EffectiveInput, optionId: string): boolean {
  if (!optionId.startsWith("lessons:")) return false;
  const featId = optionId.slice("lessons:".length);
  return !getFeat(featId)?.repeatable && featIds(input).includes(featId);
}

/** Lessons feats gained at this level (picked or swapped in) that need their own picks. */
export function lessonsDue(choice: Pick<LevelUp, "picks" | "swaps">): string[] {
  const ids = [...(choice.picks?.invocations ?? []), ...(choice.swaps?.invocations?.[1] ? [choice.swaps.invocations[1]] : [])];
  return ids.filter((id) => id.startsWith("lessons:")).map((id) => id.slice("lessons:".length)).filter((id) => LESSON_FEATS_WITH_PICKS.includes(id));
}

function checkLessons(input: EffectiveInput, choice: LevelUp): string[] {
  const due = lessonsDue(choice);
  const given = choice.lessons ?? [];
  const errors: string[] = [];
  if (given.some((d) => !due.includes(d.id))) errors.push("Lessons of the First Ones: picks given for a feat you aren't taking.");
  for (const id of due) {
    const feat = getFeat(id)!;
    const detail = given.find((d) => d.id === id);
    if (!detail) errors.push(`Lessons of the First Ones (${feat.name}): make its picks.`);
    else errors.push(...checkFeatPicks(input, feat, detail).map((e) => `Lessons of the First Ones: ${e}`));
  }
  return errors;
}

/** A new class's level 1 picks (multiclassing): its multiclass traits and level 1 features. */
function checkNewClass(input: EffectiveInput, plan: LevelUpPlan, picks: NewClassPicks): string[] {
  const fl = plan.firstLevel!;
  const cls = getClass(plan.classId)!;
  const errors: string[] = [];
  const prof = proficientSkills(input);

  const skills = picks.skills ?? [];
  if (fl.skill) {
    if (skills.length !== 1 || !fl.skill.includes(skills[0]) || prof.has(skills[0])) errors.push(`${cls.name}: choose one skill${fl.skill.length < SKILLS.length ? ` from the ${cls.name} list` : ""} you aren't proficient in.`);
  } else if (skills.length) errors.push(`A new ${cls.name} level gives no skill.`);

  const tools = picks.tools ?? [];
  if (fl.instrument) {
    if (tools.length !== 1 || !TOOLS_BY_KIND.instrument.includes(tools[0]) || allTools(input).includes(tools[0])) errors.push(`${cls.name}: choose one Musical Instrument you aren't proficient with.`);
  } else if (tools.length) errors.push(`A new ${cls.name} level gives no tool choice.`);

  const expertise = picks.expertise ?? [];
  const profAfter = new Set([...prof, ...skills]);
  if (expertise.length !== fl.expertise || new Set(expertise).size !== expertise.length || expertise.some((s) => !profAfter.has(s) || (input.expertise ?? []).includes(s))) {
    if (fl.expertise || expertise.length) errors.push(fl.expertise ? `Expertise: choose ${fl.expertise} skills you're proficient in that don't have Expertise.` : `A new ${cls.name} level gives no Expertise.`);
  }

  const masteries = picks.weaponMasteries ?? [];
  if (fl.weaponMastery) {
    const allowed = new Set(newClassMasteryOptions(input, plan.classId).map((w) => w.id));
    if (masteries.length !== fl.weaponMastery.count || new Set(masteries).size !== masteries.length || masteries.some((id) => !allowed.has(id))) {
      errors.push(`Weapon Mastery: choose ${fl.weaponMastery.count} kinds of weapons you're proficient with that you don't have mastery with yet${fl.weaponMastery.meleeOnly ? " (Melee only)" : ""}.`);
    }
  } else if (masteries.length) errors.push(`A new ${cls.name} level gives no Weapon Mastery.`);

  const styles = fightingStyles(input);
  for (const kind of fl.level1Choices) {
    const info = CLASS_CHOICE_INFO[kind];
    const id = picks.classChoices?.[kind];
    if (!info.options.some((o) => o.id === id)) errors.push(`Choose a ${info.label}.`);
    else if (kind === "fightingStyle" && styles.has(id!)) errors.push("You already have that Fighting Style.");
  }
  for (const kind of Object.keys(picks.classChoices ?? {}) as ClassChoiceKind[]) {
    if (picks.classChoices?.[kind] && !fl.level1Choices.includes(kind)) errors.push(`${cls.name} has no ${CLASS_CHOICE_INFO[kind].label} at level 1.`);
  }

  const languages = picks.languages ?? [];
  const known = new Set(knownLanguages(input));
  if (languages.length !== fl.languages || languages.some((l) => known.has(l))) {
    errors.push(fl.languages ? `Choose ${fl.languages} language you don't know yet.` : `A new ${cls.name} level gives no language.`);
  }

  const tome = picks.tomeSpells;
  if (picks.classChoices?.invocation === "pact-of-the-tome") {
    if (!tome || tome.cantrips.length !== 3 || new Set(tome.cantrips).size !== 3 || tome.cantrips.some((id) => getSpell(id)?.level !== 0)) errors.push("Choose 3 different cantrips for your Book of Shadows.");
    if (!tome || tome.rituals.length !== 2 || new Set(tome.rituals).size !== 2 || tome.rituals.some((id) => { const sp = getSpell(id); return sp?.level !== 1 || !sp.ritual; })) errors.push("Choose 2 different level 1 Ritual spells for your Book of Shadows.");
  } else if (tome) errors.push("The Book of Shadows comes with Pact of the Tome.");
  return errors;
}

/** Weapons a new class's Weapon Mastery can pick: ones the character is proficient with once it has the class. */
export function newClassMasteryOptions(input: EffectiveInput, classId: string) {
  const have = new Set(input.weaponMasteries ?? []);
  const withClass = { ...input, advanced: { ...input.advanced, levels: [], all: [...allLevelsOf(input), { classId }] } } as EffectiveInput;
  const meleeOnly = getClass(classId)?.weaponMastery?.meleeOnly;
  return weaponMasteryOptions(withClass).filter((w) => !have.has(w.id) && (!meleeOnly || w.kind === "Melee"));
}

/** Fill in what a level-up entry needs that has an obvious answer (the free cantrip when it isn't known yet). */
export function withDefaults(character: EffectiveInput, choice: LevelUp): LevelUp {
  const plan = levelUpPlan(character, choice.subclass, choice.classId, choice.newClass);
  if (!plan) return choice;
  const input = classView(character, choice.classId);
  const subclassId = plan.subclass ? choice.subclass : subclassOf(input);
  const bonus = bonusCantripFor(input, subclassId, plan.level);
  if (bonus && !bonus.known && !(choice.cantrips ?? []).includes(bonus.spell)) return { ...choice, bonusCantrip: bonus.spell };
  return choice;
}
