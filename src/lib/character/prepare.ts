// Changing prepared spells, per SRD 5.2 "Spells" (Preparing Spells, Always-Prepared Spells) and each
// class's Spellcasting feature ("Changing Your Prepared Spells"), CC-BY-4.0.
// Full wording: docs/srd/07-spells.md and docs/srd/03-classes.md. Wizard cantrip swaps and Memorize
// Spell follow the 2024 Player's Handbook.

import {
  CLASS_ALWAYS_PREPARED,
  CLASS_CHOICES,
  CLASS_SPELL_LISTS,
  PROGRESSION,
  SUBCLASS_CASTING,
  getClass,
  getSpell,
  getSubclass,
  spellSlotsAt,
  spellsFor,
  type ClassDef,
  type Spell,
  type SpellListName,
} from "../rules";
import { picksOf, signatureSpellsOf, spellMasteryOf, subclassOf, type EffectiveInput } from "./advancement";

/** Why spells may change right now: a Long Rest, a new level, or a Short Rest (Wizard Memorize Spell). */
export type PrepareReason = "longRest" | "levelUp" | "shortRest";

export interface PrepareRule {
  /** When the list can change. */
  when: "longRest" | "levelUp";
  /** How many spells can be replaced each time. */
  swaps: "any" | "one";
  /** Wizards prepare from their spellbook; everyone else from their class's spell list. */
  from: "list" | "spellbook";
  /** Replace one cantrip after a Long Rest (Wizard). */
  cantripSwap?: boolean;
  /** Replace one cantrip when gaining a level (Cleric and others, per their Spellcasting text). */
  levelUpCantripSwap?: boolean;
  /** From this level, replace one prepared spell after a Short Rest (Wizard Memorize Spell, level 5). */
  shortRestSwapLevel?: number;
}

/** The Spell Preparation by Class table. */
export const PREPARE_RULES: Record<string, PrepareRule> = {
  bard: { when: "levelUp", swaps: "one", from: "list", levelUpCantripSwap: true },
  cleric: { when: "longRest", swaps: "any", from: "list", levelUpCantripSwap: true },
  druid: { when: "longRest", swaps: "any", from: "list", levelUpCantripSwap: true },
  paladin: { when: "longRest", swaps: "one", from: "list" },
  ranger: { when: "longRest", swaps: "one", from: "list" },
  sorcerer: { when: "levelUp", swaps: "one", from: "list", levelUpCantripSwap: true },
  warlock: { when: "levelUp", swaps: "one", from: "list", levelUpCantripSwap: true },
  wizard: { when: "longRest", swaps: "any", from: "spellbook", cantripSwap: true, shortRestSwapLevel: 5 },
  // Subclass spellcasting (2024 Player's Handbook): one spell and one cantrip when gaining a level.
  "fighter:eldritch-knight": { when: "levelUp", swaps: "one", from: "list", levelUpCantripSwap: true },
  "rogue:arcane-trickster": { when: "levelUp", swaps: "one", from: "list", levelUpCantripSwap: true },
};

/**
 * Which spellcasting a character uses: its class's, or a casting subclass's ("fighter:eldritch-knight")
 * once that subclass is chosen. Every table below (prepared spells, slots, rules) is keyed by it.
 */
export function castingKey(input: Pick<EffectiveInput, "classId" | "advanced">, subclassId: string | undefined = subclassOf(input)): string {
  const key = `${input.classId}:${subclassId}`;
  return subclassId && SUBCLASS_CASTING[key] ? key : input.classId;
}

/** The spellcasting feature for a casting key (see castingKey). */
export function castingFor(key: string): ClassDef["spellcasting"] {
  return SUBCLASS_CASTING[key]?.casting ?? getClass(key)?.spellcasting;
}

/** Cantrips known at a level for a casting key. */
export function cantripsKnown(key: string, level: number): number {
  const i = Math.min(20, Math.max(1, level)) - 1;
  return SUBCLASS_CASTING[key]?.cantrips[i] ?? PROGRESSION[key]?.cantrips?.[i] ?? 0;
}

export const prepareRule = (key: string): PrepareRule | undefined => PREPARE_RULES[key];

/** How many level 1+ spells the casting key prepares at this level (the Prepared Spells column). */
export function preparedCount(key: string, level: number): number {
  const i = Math.min(20, Math.max(1, level)) - 1;
  const fromTable = SUBCLASS_CASTING[key]?.preparedSpells[i] ?? PROGRESSION[key]?.preparedSpells?.[i];
  return fromTable ?? castingFor(key)?.prepared ?? 0;
}

/** The highest spell level the character has slots for (prepared spells can't go above it). */
export function maxPreparedLevel(classId: string, level: number): number {
  return Math.max(0, ...spellSlotsAt(classId, level).filter((s) => s.count > 0).map((s) => s.level));
}

/** The spell lists the class prepares from at this level: its own, plus Magical Secrets (Bard 10+). */
export function classSpellLists(classId: string, level: number): SpellListName[] {
  const own = castingFor(classId)?.list;
  if (!own) return [];
  const extra = (CLASS_SPELL_LISTS[classId] ?? []).filter((g) => g.level <= level).flatMap((g) => g.lists);
  return [...new Set([own, ...extra])];
}

/** Spells of `minLevel`–`maxLevel` on any of the class's lists at this level, each once. */
export function classSpellPool(classId: string, level: number, maxLevel: number, minLevel = 1): Spell[] {
  const lists = classSpellLists(classId, level);
  const seen = new Map<string, Spell>();
  for (let l = minLevel; l <= maxLevel; l++) for (const list of lists) for (const s of spellsFor(list, l)) seen.set(s.id, s);
  return [...seen.values()];
}

/** Is this spell on one of the class's lists at this level? */
export const onClassLists = (classId: string, level: number, spell: Spell | undefined) =>
  !!spell && classSpellLists(classId, level).some((l) => spell.classes.includes(l));

/** Spells picked through "spell" choices (Magical Discoveries, Mystic Arcanum): always prepared. */
export function pickedSpells(input: EffectiveInput): string[] {
  return (CLASS_CHOICES[input.classId] ?? []).filter((c) => c.kind === "spell").flatMap((c) => picksOf(input, c.id));
}

/**
 * Spells always prepared that don't count against the list: the class's (Hunter's Mark, Words of
 * Creation), the subclass's at this level (Spell Breaker, Phantasmal Creatures), spells picked through
 * class choices, Spell Mastery and Signature Spells. Cantrips from choices are included.
 */
export function alwaysPrepared(input: EffectiveInput, level: number): string[] {
  const casting = castingFor(castingKey(input));
  const sub = getSubclass(subclassOf(input));
  return [
    ...(casting?.alwaysPrepared ?? []),
    ...(CLASS_ALWAYS_PREPARED[input.classId] ?? []).filter((g) => g.level <= level).flatMap((g) => g.spells),
    ...pickedSpells(input),
    ...[...(sub?.alwaysPrepared ?? []), ...(sub?.choiceSpells?.spells[picksOf(input, sub.choiceSpells.choice)[0]] ?? [])].filter((g) => g.level <= level).flatMap((g) => g.spells),
    ...(level >= 18 ? spellMasteryOf(input) : []),
    ...(level >= 20 ? signatureSpellsOf(input) : []),
  ];
}

/** The spells that can go on the prepared list: always-prepared spells don't count, so they're left out. */
export function prepareOptions(input: EffectiveInput, level: number): Spell[] {
  const key = castingKey(input);
  const casting = castingFor(key);
  const rule = prepareRule(key);
  if (!casting || !rule) return [];
  const max = maxPreparedLevel(key, level);
  const always = new Set(alwaysPrepared(input, level));
  const pool =
    rule.from === "spellbook"
      ? (input.spells?.spellbook ?? []).flatMap((id) => getSpell(id) ?? [])
      : classSpellPool(key, level, max);
  return pool.filter((s) => s.level >= 1 && s.level <= max && !always.has(s.id)).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
}

/** Spells on `next` that weren't on `current`. */
export const newlyPrepared = (current: string[], next: string[]) => next.filter((id) => !current.includes(id));

/** What a class may do with its prepared list for a given reason, or why it can't. */
export function prepareAllowance(input: EffectiveInput, level: number, reason: PrepareReason | undefined): { swaps: "any" | "one" } | { error: string } {
  const rule = prepareRule(castingKey(input));
  const cls = getClass(input.classId);
  if (!rule || !cls || !castingFor(castingKey(input))) return { error: "This character doesn't prepare spells." };
  if (!reason) return { error: "You can change your prepared spells only right after a rest or when you gain a level." };
  if (reason === "shortRest") {
    return rule.shortRestSwapLevel && level >= rule.shortRestSwapLevel ? { swaps: "one" } : { error: `A ${cls.name} can't change prepared spells after a Short Rest.` };
  }
  if (rule.when !== reason) {
    return { error: `A ${cls.name} changes prepared spells only ${rule.when === "levelUp" ? "when gaining a level" : "after a Long Rest"}.` };
  }
  return { swaps: rule.swaps };
}

/**
 * Check a new prepared list. `reason` is why the list may change now; the class decides whether that's
 * allowed and how many spells can be replaced. Returns an error message, or null when it follows the rules.
 */
export function checkPreparedChange(input: EffectiveInput, level: number, next: string[], reason: PrepareReason | undefined): string | null {
  const allowance = prepareAllowance(input, level, reason);
  if ("error" in allowance) return allowance.error;
  const key = castingKey(input);
  const rule = prepareRule(key)!;

  const count = preparedCount(key, level);
  if (next.length !== count) return `Prepare exactly ${count} spells.`;
  if (new Set(next).size !== next.length) return "Each prepared spell must be different.";
  const allowed = new Set(prepareOptions(input, level).map((s) => s.id));
  if (next.some((id) => !allowed.has(id))) {
    return rule.from === "spellbook" ? "Prepared spells must come from your spellbook." : `Some of those spells aren't ${classSpellLists(key, level).join("/")} spells you have slots for.`;
  }
  const current = input.spells?.prepared ?? [];
  if (allowance.swaps === "one" && newlyPrepared(current, next).length > 1) return `You can replace only one prepared spell right now.`;
  return null;
}

/** Wizard: after a Long Rest, replace one class cantrip with another cantrip from the class list. */
export function checkCantripSwap(input: EffectiveInput, next: string[], reason: PrepareReason | undefined): string | null {
  const rule = prepareRule(castingKey(input));
  const casting = castingFor(castingKey(input));
  if (!rule?.cantripSwap || !casting) return "This class can't swap cantrips after a rest.";
  if (reason !== "longRest") return "You can swap a cantrip only right after a Long Rest.";
  const current = input.spells?.cantrips ?? [];
  if (next.length !== current.length || new Set(next).size !== next.length) return "Keep the same number of different cantrips.";
  if (next.some((id) => { const sp = getSpell(id); return sp?.level !== 0 || !sp.classes.includes(casting.list); })) return `Cantrips must come from the ${casting.list} list.`;
  if (newlyPrepared(current, next).length > 1) return "You can replace only one cantrip.";
  return null;
}
