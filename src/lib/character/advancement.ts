// What a character chose each time it gained a level, and how that folds into the build.
// Rules: SRD 5.2 "Character Creation" (Level Advancement, Multiclassing), "Classes" and "Feats", CC-BY-4.0.
// Checking a new level's choices lives in levelUp.ts; this file has no dependency on the rules engine.
//
// Multiclassing: every level records its class. The build folded here is seen through one class at a time
// (a "class view", see classView): `advanced.levels` holds only that class's levels, `spells` its spells,
// and `classId` the class, so class rules (features, spellcasting, level choices) read it like a
// single-class character. What belongs to the whole character (feats, skills, Hit Points, picks) reads
// every level through `advanced.all`. effectiveInput returns the view of the class taken at level 1.

import { z } from "zod";
import { CLASS_CHOICES, LESSON_FEATS_WITH_PICKS, getSubclass, type ClassChoice } from "../rules/classFeatures";
import { ABILITIES, SKILLS, type Ability, type AbilityScores } from "../rules/types";
import type { CharacterInput, MagicInitiatePick } from "./schema";

const ability = z.enum(ABILITIES);
const skill = z.enum(SKILLS);
const spellId = z.string().max(80);

export const levelFeatSchema = z.object({
  id: z.string().max(60),
  /** Ability Score Increase from the feat: points per ability. */
  asi: z.partialRecord(ability, z.number().int().min(1).max(2)).optional(),
  /** Skilled: 3 skills or tools. */
  skills: z.array(skill).max(3).optional(),
  /** Skilled, Crafter (3 Artisan's Tools) and Musician (3 Musical Instruments). */
  tools: z.array(z.string().max(60)).max(3).optional(),
  /** Magic Initiate: a spell list, 2 cantrips, 1 level 1 spell, and the casting ability. */
  magicInitiate: z
    .object({
      list: z.enum(["Cleric", "Druid", "Wizard"]),
      cantrips: z.array(spellId).max(2),
      spell: spellId.optional(),
      ability: z.enum(["int", "wis", "cha"]),
    })
    .optional(),
  /** Keen Mind, Observant, Skill Expert, Boon of Skill: Expertise in a skill already proficient. */
  expertise: z.array(skill).max(1).optional(),
  /** Elemental Adept (1) and Boon of Energy Resistance (2): damage types. */
  damageTypes: z.array(z.string().max(20)).max(2).optional(),
  /** Fey-Touched, Shadow-Touched (1 spell) and Ritual Caster (Proficiency Bonus spells). */
  spells: z.array(spellId).max(6).optional(),
  /** Weapon Master: the kind of weapon whose mastery property you can use. */
  weapon: z.string().max(40).optional(),
});

/** A first level in a new class (multiclassing): the picks its level 1 asks for. */
export const newClassSchema = z.object({
  /** Fighting Style, Divine Order, Primal Order or the first Eldritch Invocation. */
  classChoices: z
    .object({
      fightingStyle: z.string().max(40).optional(),
      divineOrder: z.string().max(40).optional(),
      primalOrder: z.string().max(40).optional(),
      invocation: z.string().max(60).optional(),
    })
    .optional(),
  /** Bard: one skill of your choice; Ranger and Rogue: one from their skill list. */
  skills: z.array(skill).max(1).optional(),
  /** Bard: one Musical Instrument. (Rogue's Thieves' Tools are given.) */
  tools: z.array(z.string().max(60)).max(1).optional(),
  /** Rogue Expertise at level 1. */
  expertise: z.array(skill).max(2).optional(),
  weaponMasteries: z.array(z.string().max(40)).max(3).optional(),
  /** Rogue Thieves' Cant: one more language. */
  languages: z.array(z.string().max(40)).max(1).optional(),
  /** Warlock with Pact of the Tome at level 1. */
  tomeSpells: z.object({ cantrips: z.array(spellId).max(3), rituals: z.array(spellId).max(2) }).optional(),
});
export type NewClassPicks = z.infer<typeof newClassSchema>;

/** The choices for one gained level (the first entry is level 2). */
export const levelUpSchema = z.object({
  classId: z.string().max(40),
  /** Hit Point Die roll; absent means the fixed value (half the die + 1). */
  hpRoll: z.number().int().min(1).max(12).optional(),
  /** New cantrips (a new class's level 1 cantrips: up to 4). */
  cantrips: z.array(spellId).max(4).optional(),
  /** Wizard: two spells written into the spellbook each level (six for a first Wizard level). */
  spellbook: z.array(spellId).max(6).optional(),
  /** Spells added to the prepared list because the Prepared Spells number went up. */
  prepared: z.array(spellId).max(6).optional(),
  subclass: z.string().max(40).optional(),
  /** A cantrip a subclass gives for free, not counted against cantrips known (Illusionist: Minor Illusion). */
  bonusCantrip: spellId.optional(),
  /** Spells a subclass adds to the spellbook for free (Abjuration/Divination/Evocation/Illusion Savant). */
  freeSpells: z.array(spellId).max(2).optional(),
  /** Expertise from a class feature (kept for older saves; new levels use `picks`). */
  expertise: z.array(skill).max(2).optional(),
  /** Picks for the class's level choices (see CLASS_CHOICES), keyed by choice id. */
  picks: z.record(z.string().max(40), z.array(z.string().max(60)).max(6)).optional(),
  /**
   * One-for-one replacements allowed when gaining a level, keyed by what's replaced: a choice id
   * (an Invocation, Metamagic…), "cantrip", or "spell" (a prepared spell). Value: [old, new].
   */
  swaps: z.record(z.string().max(40), z.tuple([z.string().max(80), z.string().max(80)])).optional(),
  feat: levelFeatSchema.optional(),
  /** Lessons of the First Ones taken (or swapped in) at this level: the picks its Origin feat needs. */
  lessons: z.array(levelFeatSchema).max(3).optional(),
  /** Wizard Spell Mastery: a level 1 and a level 2 spell. */
  spellMastery: z.array(spellId).max(2).optional(),
  /** Wizard Signature Spells: two level 3 spells. */
  signatureSpells: z.array(spellId).max(2).optional(),
  /** Multiclassing: this is the first level in `classId`. */
  newClass: newClassSchema.optional(),
  /** Ritual Caster: one more Ritual spell when the Proficiency Bonus rises. */
  ritualSpell: spellId.optional(),
});

export type LevelUp = z.infer<typeof levelUpSchema>;
export type LevelFeatPick = z.infer<typeof levelFeatSchema>;
export const advancementSchema = z.array(levelUpSchema).max(19);

type Spells = NonNullable<CharacterInput["spells"]>;

/**
 * A build with its level-ups folded in, seen through one class (see the top of this file).
 * `levels`: this class's levels, in order (index 0 is class level 2). `all`: every level (index 0 is
 * character level 2). `picks`: class-choice picks changed during play (after a rest), which win.
 */
export type EffectiveInput = CharacterInput & {
  advanced?: {
    levels: LevelUp[];
    all?: LevelUp[];
    picks?: Record<string, string[]>;
    /** Each class's spells (cantrips, prepared, spellbook), by class id. */
    spellsByClass?: Record<string, Spells>;
    /** The class taken at level 1. */
    primary?: string;
    /** Wizard Spell Mastery as changed after a Long Rest. */
    spellMastery?: string[];
    /** High Elf: the cantrip chosen in place of Prestidigitation after a Long Rest. */
    speciesCantrip?: string;
    /** Spells in a backup spellbook (Wizard). */
    backupBook?: string[];
  };
  /** Weapon Master: weapons whose mastery the feat gives (apart from class Weapon Mastery). */
  featMasteries?: string[];
};

/** Anything carrying level-up choices (an EffectiveInput, or just its `advanced` part). */
type Advanced = Pick<EffectiveInput, "advanced">;

/** Character level from the levels gained. */
export const levelOf = (advancement: LevelUp[] = []) => 1 + advancement.length;

/** The level (2–20) at which entry `i` was taken (of `all`, or of a class's own levels). */
export const levelAt = (i: number) => i + 2;

/**
 * Lists changed during play (prepared spells after a rest, a cantrip swapped, weapon masteries or a
 * class choice changed after a Long Rest). They replace the built lists.
 */
export interface CurrentSpells {
  prepared?: string[];
  cantrips?: string[];
  weaponMasteries?: string[];
  /** Class-choice picks by choice id (Aspect of the Wilds, a Circle of the Land's land). */
  picks?: Record<string, string[]>;
  /** Prepared spells and cantrips of classes other than the first one (multiclassing), by class id. */
  classes?: Record<string, { prepared?: string[]; cantrips?: string[] }>;
  /** Wizard Spell Mastery after a Long Rest swap. */
  spellMastery?: string[];
  /** High Elf cantrip after a Long Rest swap. */
  speciesCantrip?: string;
  /** Wizard spells copied into the spellbook during play (found on scrolls or in other books). */
  spellbook?: string[];
  /** Spells copied into a backup spellbook. */
  backupBook?: string[];
}

/** Every class the character has, with its level, the level 1 class first. */
export function classLevels(input: Pick<CharacterInput, "classId">, advancement: LevelUp[] = []): { classId: string; level: number }[] {
  const out = new Map<string, number>([[input.classId, 1]]);
  for (const l of advancement) out.set(l.classId, (out.get(l.classId) ?? 0) + 1);
  return [...out].map(([classId, level]) => ({ classId, level }));
}

/** The entry where a class other than the first was taken (its level 1 picks), if any. */
export const newClassEntry = (all: LevelUp[], classId: string) => all.find((l) => l.classId === classId);

/** A class's own levels after its first: index 0 is class level 2. */
function ownLevels(all: LevelUp[], classId: string, primary: string): LevelUp[] {
  const mine = all.filter((l) => l.classId === classId);
  return classId === primary ? mine : mine.slice(1);
}

/**
 * Fold level-up choices into the build: more cantrips, a bigger spellbook, Expertise, feat skills and
 * Magic Initiate picks. `current` holds lists changed during play, which win over the built ones.
 */
export function effectiveInput(input: CharacterInput, advancement: LevelUp[] = [], current: CurrentSpells = {}): EffectiveInput {
  if (!advancement.length && !Object.keys(current).length) return input;
  const primary = input.classId;
  const all = <K extends keyof LevelUp>(key: K) => advancement.flatMap((l) => [l[key] ?? []].flat() as string[]);
  const pickState = { advanced: { levels: advancement, all: advancement, ...(current.picks ? { picks: current.picks } : {}) } };
  const classIds = [...new Set([primary, ...advancement.map((l) => l.classId)])];
  const firsts = classIds.flatMap((id) => (id === primary ? [] : [newClassEntry(advancement, id)?.newClass ?? {}]));

  // Level 1 choices of every class (each class has its own kind, so they don't collide).
  const classChoices = Object.assign({}, input.classChoices, ...firsts.map((n) => n.classChoices ?? {}));
  const byKind = (kind: ClassChoice["kind"]) =>
    classIds.flatMap((id) => (CLASS_CHOICES[id] ?? []).filter((c) => c.kind === kind).flatMap((c) => picksOf(pickState, c.id)));
  const feats = advancement.map((l) => l.feat).filter((f): f is LevelFeatPick => !!f);
  const lessons = lessonPicks({ ...pickState, classChoices });
  // Fixed proficiencies from each subclass, up to that class's level.
  const grants = classIds.flatMap((id) => {
    const levels = advancement.filter((l) => l.classId === id);
    const classLevel = levels.length + (id === primary ? 1 : 0);
    return (getSubclass(levels.find((l) => l.subclass)?.subclass)?.grants ?? []).filter((g) => g.level <= classLevel);
  });
  const grantSkills = grants.flatMap((g) => g.skills ?? []);
  const grantTools = grants.flatMap((g) => g.tools ?? []);

  // Book of Shadows: Pact of the Tome's level 1 picks (first Warlock level), then level-up or rest picks.
  const tomeStart = input.tomeSpells ?? firsts.find((n) => n.tomeSpells)?.tomeSpells;
  const tomeOf = (part: "cantrips" | "rituals") => {
    const def = classIds.flatMap((id) => CLASS_CHOICES[id] ?? []).find((c) => c.tome === part);
    return def ? picksOf(pickState, def.id, tomeStart?.[part] ?? []) : tomeStart?.[part] ?? [];
  };
  const tome = { cantrips: tomeOf("cantrips"), rituals: tomeOf("rituals") };

  const magicInitiate: Record<string, MagicInitiatePick> = { ...input.magicInitiate };
  advancement.forEach((l, i) => {
    const mi = l.feat?.magicInitiate;
    if (mi) magicInitiate[`level${levelAt(i)}`] = { cantrips: mi.cantrips, spell: mi.spell, ability: mi.ability };
  });
  const lessonMi = lessons.find((f) => f.magicInitiate)?.magicInitiate;
  if (lessonMi) magicInitiate.lessons = { cantrips: lessonMi.cantrips, spell: lessonMi.spell, ability: lessonMi.ability };

  // Spells by class: the level 1 picks (creation, or the level the class was taken), then its own levels.
  const spellsByClass: Record<string, Spells> = {};
  for (const id of classIds) {
    const first = id === primary ? undefined : newClassEntry(advancement, id);
    const start: Spells = id === primary ? input.spells ?? { cantrips: [], prepared: [] } : { cantrips: first?.cantrips ?? [], prepared: first?.prepared ?? [], ...(first?.spellbook ? { spellbook: first.spellbook } : {}) };
    const levels = ownLevels(advancement, id, primary);
    const now = id === primary ? current : current.classes?.[id] ?? {};
    const book = [...(start.spellbook ?? []), ...levels.flatMap((l) => [...(l.spellbook ?? []), ...(l.freeSpells ?? [])]), ...(id === "wizard" ? current.spellbook ?? [] : [])];
    spellsByClass[id] = {
      cantrips: now.cantrips ?? foldList(start.cantrips, levels, "cantrip", (l) => [...(l.cantrips ?? []), ...(l.bonusCantrip ? [l.bonusCantrip] : [])]),
      prepared: now.prepared ?? foldList(start.prepared, levels, "spell", (l) => l.prepared ?? []),
      ...(book.length || start.spellbook ? { spellbook: [...new Set(book)] } : {}),
    };
  }

  const featTools = [...feats.flatMap((f) => f.tools ?? []), ...lessons.flatMap((f) => f.tools ?? [])];
  const newClassTools = firsts.flatMap((n) => n.tools ?? []);
  const eff: EffectiveInput = {
    ...input,
    classChoices,
    spells: spellsByClass[primary],
    expertise: [...(input.expertise ?? []), ...firsts.flatMap((n) => n.expertise ?? []), ...all("expertise"), ...byKind("expertise"), ...feats.flatMap((f) => f.expertise ?? [])] as CharacterInput["expertise"],
    classSkills: [...new Set([...input.classSkills, ...firsts.flatMap((n) => n.skills ?? []), ...byKind("skill"), ...grantSkills])] as CharacterInput["classSkills"],
    weaponMasteries: current.weaponMasteries ?? [...(input.weaponMasteries ?? []), ...firsts.flatMap((n) => n.weaponMasteries ?? []), ...byKind("weaponMastery")],
    featSkills: [...input.featSkills, ...feats.flatMap((f) => f.skills ?? []), ...lessons.flatMap((f) => f.skills ?? [])],
    featTools: [...(input.featTools ?? []), ...featTools],
    toolChoices: {
      ...input.toolChoices,
      ...(byKind("tool").length ? { levelUp: byKind("tool") } : {}),
      ...(grantTools.length ? { subclass: grantTools } : {}),
      ...(newClassTools.length ? { multiclass: newClassTools } : {}),
    },
    languages: [...input.languages, ...firsts.flatMap((n) => n.languages ?? [])],
    magicInitiate,
    ...(feats.some((f) => f.id === "weapon-master") ? { featMasteries: featChoice(pickState, "weapon-master", feats.find((f) => f.id === "weapon-master")?.weapon ? [feats.find((f) => f.id === "weapon-master")!.weapon!] : []) } : {}),
    ...(tome.cantrips.length || tome.rituals.length ? { tomeSpells: tome } : {}),
    advanced: {
      levels: ownLevels(advancement, primary, primary),
      all: advancement,
      primary,
      spellsByClass,
      ...(current.picks ? { picks: current.picks } : {}),
      ...(current.spellMastery ? { spellMastery: current.spellMastery } : {}),
      ...(current.speciesCantrip ? { speciesCantrip: current.speciesCantrip } : {}),
      ...(current.backupBook ? { backupBook: current.backupBook } : {}),
    },
  };
  return eff;
}

/** The class taken at level 1. */
export const primaryClass = (input: Pick<EffectiveInput, "classId" | "advanced">) => input.advanced?.primary ?? input.classId;

/** The build seen through one of its classes (see the top of this file). */
export function classView(input: EffectiveInput, classId: string): EffectiveInput {
  if (classId === input.classId) return input;
  const all = allLevelsOf(input);
  const primary = primaryClass(input);
  return {
    ...input,
    classId,
    spells: input.advanced?.spellsByClass?.[classId] ?? { cantrips: [], prepared: [] },
    advanced: { ...input.advanced, levels: ownLevels(all, classId, primary), all, primary },
  };
}

/** Every class of the character, as class views with their class levels (the level 1 class first). */
export function classViews(input: EffectiveInput): { view: EffectiveInput; level: number }[] {
  return classLevels({ classId: primaryClass(input) }, allLevelsOf(input)).map(({ classId, level }) => ({ view: classView(input, classId), level }));
}

/** This class's levels (in a class view); index 0 is class level 2. */
export const levelsOf = (input: Advanced) => input.advanced?.levels ?? [];

/** Every level gained, whatever its class; index 0 is character level 2. */
export const allLevelsOf = (input: Advanced) => input.advanced?.all ?? input.advanced?.levels ?? [];

/** Character level: every class's levels together. */
export const characterLevel = (input: Advanced) => levelOf(allLevelsOf(input));

/** A list built level by level: each level first applies its swap (old → new), then adds its new entries. */
function foldList(start: string[], levels: LevelUp[], swapKey: string, added: (l: LevelUp) => string[]): string[] {
  let list = [...start];
  for (const l of levels) {
    const swap = l.swaps?.[swapKey];
    if (swap) list = list.map((id) => (id === swap[0] ? swap[1] : id));
    list.push(...added(l));
  }
  return list;
}

/**
 * Current picks for a class choice: added level by level, with any level-up swaps applied.
 * `start` holds picks made at level 1 (a Warlock's first Invocation, a Fighting Style).
 * Choice ids belong to one class, so every level is read.
 */
export function picksOf(input: Advanced, choiceId: string, start: string[] = []): string[] {
  return input.advanced?.picks?.[choiceId] ?? foldList(start, allLevelsOf(input), choiceId, (l) => l.picks?.[choiceId] ?? []);
}

/**
 * Apply one level's spell swaps and additions to play-time lists (used when saving a new level).
 * `primary` is the class taken at level 1; another class's spells live under `classes`.
 */
export function advanceCurrent(current: CurrentSpells | undefined, l: LevelUp, primary: string): CurrentSpells | undefined {
  if (!current) return current;
  const masteryChoices = (CLASS_CHOICES[l.classId] ?? []).filter((c) => c.kind === "weaponMastery").map((c) => c.id);
  const picks = current.picks && Object.fromEntries(Object.entries(current.picks).map(([id, list]) => [id, foldList(list, [l], id, (x) => x.picks?.[id] ?? [])]));
  const fold = (lists: { prepared?: string[]; cantrips?: string[] }) => ({
    ...(lists.prepared ? { prepared: foldList(lists.prepared, [l], "spell", (x) => x.prepared ?? []) } : {}),
    ...(lists.cantrips ? { cantrips: foldList(lists.cantrips, [l], "cantrip", (x) => [...(x.cantrips ?? []), ...(x.bonusCantrip ? [x.bonusCantrip] : [])]) } : {}),
  });
  const mine = l.classId === primary;
  // A new class has no play-time lists yet; its picks come from the level itself.
  const other = !mine && !l.newClass && current.classes?.[l.classId] ? { [l.classId]: fold(current.classes[l.classId]) } : {};
  const newMasteries = [...(l.newClass?.weaponMasteries ?? []), ...masteryChoices.flatMap((id) => l.picks?.[id] ?? [])];
  return {
    ...current,
    ...(mine ? fold(current) : {}),
    ...(current.classes ? { classes: { ...current.classes, ...other } } : {}),
    ...(current.weaponMasteries ? { weaponMasteries: [...current.weaponMasteries, ...newMasteries] } : {}),
    ...(picks ? { picks } : {}),
  };
}

/**
 * A feat choice that can change after a Long Rest (Weapon Master's weapon, Boon of Energy Resistance's
 * types): the level-up pick, or what replaced it (kept with the class picks, under "feat-<id>").
 */
export const featChoice = (input: Advanced, featId: string, start: string[]) => input.advanced?.picks?.[featKey(featId)] ?? start;
export const featKey = (featId: string) => `feat-${featId}`;

/** Feat choices that can change after a Long Rest, with the level-up pick they start from. */
export function restFeatChoices(input: Advanced): { featId: string; picks: string[] }[] {
  const out: { featId: string; picks: string[] }[] = [];
  const master = featPick(input, "weapon-master");
  if (master?.weapon) out.push({ featId: "weapon-master", picks: featChoice(input, "weapon-master", [master.weapon]) });
  const energy = featPick(input, "boon-of-energy-resistance");
  if (energy?.damageTypes?.length) out.push({ featId: "boon-of-energy-resistance", picks: featChoice(input, "boon-of-energy-resistance", energy.damageTypes) });
  return out;
}

/** The pick made for a feat taken at a later level (the latest, for a repeatable feat). */
export const featPick = (input: Advanced, featId: string): LevelFeatPick | undefined => levelFeats(input).filter((f) => f.pick.id === featId).at(-1)?.pick;

/** Ritual Caster's spells: those picked with the feat, then one each time the Proficiency Bonus rose. */
export function ritualCasterSpells(input: Advanced): string[] {
  const at = allLevelsOf(input).findIndex((l) => l.feat?.id === "ritual-caster");
  if (at < 0) return [];
  return [...(allLevelsOf(input)[at].feat?.spells ?? []), ...allLevelsOf(input).slice(at + 1).flatMap((l) => (l.ritualSpell ? [l.ritualSpell] : []))];
}

/** Feats taken at later levels, with the character level each was taken at. */
export function levelFeats(input: Advanced): { level: number; pick: LevelFeatPick }[] {
  return allLevelsOf(input).flatMap((l, i) => (l.feat ? [{ level: levelAt(i), pick: l.feat }] : []));
}

/**
 * Lessons of the First Ones: the Origin feats the Warlock's Invocations give, each with the picks it
 * needs (the latest made for that feat).
 */
export function lessonPicks(input: Advanced & Pick<CharacterInput, "classChoices">): LevelFeatPick[] {
  const start = input.classChoices?.invocation ? [input.classChoices.invocation] : [];
  const ids = picksOf(input, "invocations", start).filter((id) => id.startsWith("lessons:")).map((id) => id.slice("lessons:".length));
  const details = new Map<string, LevelFeatPick>();
  for (const l of allLevelsOf(input)) for (const d of l.lessons ?? []) details.set(d.id, d);
  return ids.map((id) => (LESSON_FEATS_WITH_PICKS.includes(id) ? details.get(id) ?? { id } : { id }));
}

/** Magic Initiate taken at later levels (as a feat, or through Lessons of the First Ones), keyed like `input.magicInitiate`. */
export function levelMagicInitiate(input: Advanced & Pick<CharacterInput, "classChoices">): { key: string; list: "Cleric" | "Druid" | "Wizard"; label: string }[] {
  const feats = levelFeats(input).flatMap(({ level, pick }) => (pick.magicInitiate ? [{ key: `level${level}`, list: pick.magicInitiate.list, label: `Level ${level} feat` }] : []));
  const lesson = lessonPicks(input).find((f) => f.magicInitiate)?.magicInitiate;
  return lesson ? [...feats, { key: "lessons", list: lesson.list, label: "Lessons of the First Ones" }] : feats;
}

/** The subclass of the class being viewed. */
export const subclassOf = (input: Advanced) => levelsOf(input).find((l) => l.subclass)?.subclass;
/** Spell Mastery spells: the level 18 picks, or what replaced them after a Long Rest. */
export const spellMasteryOf = (input: Advanced) => input.advanced?.spellMastery ?? levelsOf(input).find((l) => l.spellMastery)?.spellMastery ?? [];
export const signatureSpellsOf = (input: Advanced) => levelsOf(input).find((l) => l.signatureSpells)?.signatureSpells ?? [];

/** Score caps: 20 from general feats, 30 from Epic Boons. Increases apply in the order they were taken. */
export function applyFeatScores(scores: AbilityScores, input: Advanced, caps: (featId: string) => number): AbilityScores {
  const out = { ...scores };
  for (const { pick } of levelFeats(input)) {
    for (const [a, n] of Object.entries(pick.asi ?? {}) as [Ability, number][]) out[a] = Math.min(caps(pick.id), out[a] + n);
  }
  return out;
}

/** The Fixed Hit Points by Class value: half the Hit Die + 1. */
export const fixedHp = (hitDie: number) => hitDie / 2 + 1;

/**
 * HP maximum from levels: the level 1 class's full Hit Die, then each level's roll (or the fixed value of
 * that level's class) plus the Constitution modifier, minimum 1 per level. `extraPerLevel` is Dwarven
 * Toughness and the like. `hitDieOf` gives a class's Hit Die.
 */
export function hpFromLevels(hitDieOf: (classId: string) => number, input: Advanced & Pick<CharacterInput, "classId">, level: number, conMod: number, extraPerLevel: number): number {
  const levels = allLevelsOf(input);
  let total = Math.max(1, hitDieOf(primaryClass(input)) + conMod) + extraPerLevel;
  for (let lvl = 2; lvl <= level; lvl++) {
    const l = levels[lvl - 2];
    const die = hitDieOf(l?.classId ?? primaryClass(input));
    total += Math.max(1, (l?.hpRoll ?? fixedHp(die)) + conMod) + extraPerLevel;
  }
  return total;
}
