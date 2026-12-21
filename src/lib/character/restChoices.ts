// Choices that can change after a rest, per each class's text in the 2024 Player's Handbook:
// - Weapon Mastery: Barbarians and Fighters change one weapon after a Long Rest; Paladins, Rangers and
//   Rogues can change all of them.
// - Class choices marked `restChange` (Aspect of the Wilds, a Circle of the Land's land): any pick; with
//   `restChangeOne` (a Druid's Wild Shape forms), one pick per rest.
// - Wizard Spell Mastery (level 18): replace one of the two spells with another of the same level from
//   the spellbook after a Long Rest.
// - High Elf: replace Prestidigitation (or the cantrip that replaced it) with another Wizard cantrip
//   after a Long Rest.
// Pure functions, shared by the sheet and the server action.

import { CLASS_CHOICES, ENERGY_TYPES, getClass, getFeat, getSpell, spellsFor, type ClassChoice, type Spell, type Weapon } from "../rules";
import { classViews, featKey, restFeatChoices, spellMasteryOf, subclassOf, type EffectiveInput } from "./advancement";
import { currentPicks, featMasteryOptions, optionsFor } from "./levelUp";
import { HIGH_ELF_SWAP, speciesSpells, weaponMasteryOptions } from "./rules";

export type RestKind = "long" | "short";

/** Changes asked for after a rest: a whole new Weapon Mastery list, new picks by choice id, and the rest. */
export interface RestChange {
  weaponMasteries?: string[];
  picks?: Record<string, string[]>;
  /** Wizard Spell Mastery: the level 1 and level 2 spell. */
  spellMastery?: string[];
  /** High Elf: the cantrip in place of Prestidigitation. */
  speciesCantrip?: string;
}

const MASTERY_ONE = new Set(["barbarian", "fighter"]);

/**
 * How many Weapon Mastery weapons can change after a Long Rest: one, all, or none (no Weapon Mastery).
 * With several classes that have it, the most generous rule applies.
 */
export function masteryRule(classIds: string | string[]): "one" | "any" | null {
  const ids = [classIds].flat().filter((id) => getClass(id)?.weaponMastery);
  if (!ids.length) return null;
  return ids.every((id) => MASTERY_ONE.has(id)) ? "one" : "any";
}

export interface RestOptions {
  masteries: { rule: "one" | "any"; options: Weapon[] } | null;
  /** Class choices that can change, with the class level their options depend on. */
  choices: ClassChoice[];
  /** Options for each choice, by choice id. */
  choiceOptions: Record<string, { id: string; name: string }[]>;
  /** Spell Mastery spells that can be swapped in, by spell level (1 and 2). */
  spellMastery: Record<1 | 2, Spell[]> | null;
  /** High Elf: the Wizard cantrips that can replace Prestidigitation. */
  speciesCantrip: Spell[] | null;
}

const NOTHING: RestOptions = { masteries: null, choices: [], choiceOptions: {}, spellMastery: null, speciesCantrip: null };

/** What can change right now, given the rest that just finished (nothing when not resting). */
export function restOptions(input: EffectiveInput, rest: RestKind | undefined, done: string[] = [], level?: number): RestOptions {
  if (!rest) return NOTHING;
  const views = classViews(input);
  const single = views.length === 1;
  const classLevel = (lvl: number) => (single && level ? level : lvl);
  const rule = rest === "long" ? masteryRule(views.map((v) => v.view.classId)) : null;
  const choices: ClassChoice[] = [];
  const choiceOptions: RestOptions["choiceOptions"] = {};
  for (const { view, level: lvl } of views) {
    const sub = subclassOf(view);
    for (const c of CLASS_CHOICES[view.classId] ?? []) {
      if (!c.restChange || (c.restChange !== "shortOrLongRest" && rest !== "long") || (c.subclass && c.subclass !== sub) || !currentPicks(view, c).length) continue;
      if (c.restChangeOne && done.includes(choiceKey(c.id))) continue;
      choices.push(c);
      choiceOptions[c.id] = optionsFor(c, classLevel(lvl), [], view.classId, undefined, sub);
    }
  }

  // Feats: Weapon Master's weapon and Boon of Energy Resistance's damage types change after a Long Rest.
  if (rest === "long") {
    for (const { featId } of restFeatChoices(input)) {
      const def: ClassChoice = { id: featKey(featId), label: getFeat(featId)?.name ?? featId, kind: "option", gains: {}, restChange: "longRest" };
      choices.push(def);
      choiceOptions[def.id] = featId === "weapon-master" ? featMasteryOptions(input).map((w) => ({ id: w.id, name: `${w.name} (${w.mastery})` })) : ENERGY_TYPES.map((t) => ({ id: t, name: t }));
    }
  }

  const wizard = views.find((v) => v.view.classId === "wizard");
  const masteryNow = wizard && classLevel(wizard.level) >= 18 ? spellMasteryOf(wizard.view) : [];
  const book = (wizard?.view.spells?.spellbook ?? []).flatMap((id) => getSpell(id) ?? []).filter((s) => s.castingTime === "Action");
  const spellMastery = rest === "long" && masteryNow.length === 2 && !done.includes("spellMastery") ? { 1: book.filter((s) => s.level === 1), 2: book.filter((s) => s.level === 2) } : null;

  const known = new Set(speciesSpells(input)?.spells.map((g) => g.id) ?? []);
  const speciesCantrip = rest === "long" && HIGH_ELF_SWAP(input) && !done.includes("speciesCantrip") ? spellsFor("Wizard", 0).filter((s) => !known.has(s.id) || s.id === currentSpeciesCantrip(input)) : null;

  return {
    masteries: rule && !(rule === "one" && done.includes("weaponMasteries")) ? { rule, options: weaponMasteryOptions(input) } : null,
    choices,
    choiceOptions,
    spellMastery,
    speciesCantrip,
  };
}

/** The High Elf's current cantrip (Prestidigitation unless replaced). */
export const currentSpeciesCantrip = (input: EffectiveInput) => input.advanced?.speciesCantrip ?? "prestidigitation";

/** Check a rest change. Returns an error message, or null when it follows the rules. */
export function checkRestChange(input: EffectiveInput, level: number, rest: RestKind | undefined, done: string[], change: RestChange): string | null {
  if (!rest) return "Choices like these change only right after a rest.";
  const opts = restOptions(input, rest, done, level);

  if (change.weaponMasteries) {
    const ids = classViews(input).map((v) => v.view.classId);
    if (!opts.masteries) return masteryRule(ids) === "one" && done.includes("weaponMasteries") ? "You already changed a weapon after this rest." : "Weapon Mastery changes only after a Long Rest.";
    const now = input.weaponMasteries ?? [];
    const next = change.weaponMasteries;
    const allowed = new Set(opts.masteries.options.map((w) => w.id));
    if (next.length !== now.length || new Set(next).size !== next.length) return `Keep ${now.length} different weapons.`;
    if (next.some((id) => !allowed.has(id))) return "Weapon Mastery needs weapons your class can use it with.";
    if (opts.masteries.rule === "one" && next.filter((id) => !now.includes(id)).length > 1) return "You can change only one weapon after a Long Rest.";
  }

  for (const [id, next] of Object.entries(change.picks ?? {})) {
    const def = opts.choices.find((c) => c.id === id);
    if (!def) return "That choice can't change after this rest.";
    const view = classViews(input).find((v) => (CLASS_CHOICES[v.view.classId] ?? []).includes(def))?.view ?? input;
    const now = currentPicks(view, def);
    if (next.length !== now.length) return `${def.label}: keep ${now.length} pick${now.length > 1 ? "s" : ""}.`;
    const valid = new Set(opts.choiceOptions[id]?.map((o) => o.id));
    if (next.some((x) => !valid.has(x)) || (new Set(next).size !== next.length && !def.options?.some((o) => o.repeatable))) return `${def.label}: choose from the options you qualify for.`;
    if (def.restChangeOne && next.filter((x, i) => x !== now[i]).length > 1) return `${def.label}: replace only one after a Long Rest.`;
  }

  if (change.spellMastery) {
    if (!opts.spellMastery) return done.includes("spellMastery") ? "You already changed a Spell Mastery spell after this rest." : "Spell Mastery changes only after a Long Rest, from Wizard level 18.";
    const wizard = classViews(input).find((v) => v.view.classId === "wizard")!.view;
    const now = spellMasteryOf(wizard);
    const [l1, l2] = change.spellMastery;
    if (change.spellMastery.length !== 2 || !opts.spellMastery[1].some((s) => s.id === l1) || !opts.spellMastery[2].some((s) => s.id === l2)) {
      return "Spell Mastery: a level 1 and a level 2 spell from your spellbook with a casting time of an action.";
    }
    if (change.spellMastery.filter((id, i) => id !== now[i]).length > 1) return "Replace only one Spell Mastery spell after a Long Rest.";
  }

  if (change.speciesCantrip !== undefined) {
    if (!opts.speciesCantrip) return done.includes("speciesCantrip") ? "You already replaced that cantrip after this rest." : "Only a High Elf replaces this cantrip, after a Long Rest.";
    if (!opts.speciesCantrip.some((s) => s.id === change.speciesCantrip)) return "Choose a Wizard cantrip you don't already know.";
  }
  return null;
}

/** Keys to remember as done after this change (rules that allow a single change per rest). */
export function doneKeys(input: EffectiveInput, change: RestChange): string[] {
  const ids = classViews(input).map((v) => v.view.classId);
  return [
    ...(change.weaponMasteries && masteryRule(ids) === "one" ? ["weaponMasteries"] : []),
    ...(change.spellMastery ? ["spellMastery"] : []),
    ...(change.speciesCantrip ? ["speciesCantrip"] : []),
    ...Object.keys(change.picks ?? {}).filter((id) => ids.some((c) => CLASS_CHOICES[c]?.some((d) => d.id === id && d.restChangeOne))).map(choiceKey),
  ];
}

/** The done key for a choice that changes once per rest. */
export const choiceKey = (id: string) => `choice:${id}`;
