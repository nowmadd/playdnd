// Creatures a character brings along or becomes: a Druid's Wild Shape forms, a familiar (Find Familiar,
// Pact of the Chain, a Druid's Wild Companion) and a Beast Master's Primal Companion.
// Forms and familiars use SRD 5.2 stat blocks (rules/creatures.ts, CC-BY-4.0); rules per the 2024
// Player's Handbook (the user's copy), in our own words. Pure functions, shared by the sheet and the server.

import { CLASS_CHOICES, CREATURES, getCreature, type ClassChoice, type ChoiceOption, type Creature } from "../rules";
import { classViews, subclassOf, type EffectiveInput } from "./advancement";
import { currentPicks, optionLevel, optionsFor } from "./levelUp";
import type { Ability } from "../rules/types";

const mod = (score: number) => Math.floor((score - 10) / 2);

/** Picks a class choice should have by this class level (with a subclass's extra ones). */
export function picksDue(def: ClassChoice, level: number, subclassId: string | undefined): number {
  let n = 0;
  for (const [l, g] of Object.entries(def.gains)) if (Number(l) <= level) n += g;
  for (const [l, g] of Object.entries((subclassId && def.gainsBySubclass?.[subclassId]) || {})) if (Number(l) <= level) n += g;
  return n;
}

export interface OwedChoice {
  def: ClassChoice;
  view: EffectiveInput;
  level: number;
  subclass: string | undefined;
  have: string[];
  owed: number;
  options: ChoiceOption[];
}

/**
 * Option choices with fewer picks than the class level allows: the choice was added after the levels were
 * gained (a Druid's Wild Shape forms on an older character). They can be filled in at any time.
 * Choices that continue a level 1 pick or need another pick first are left to the level-up page.
 */
export function owedChoices(input: EffectiveInput, level?: number): OwedChoice[] {
  const views = classViews(input);
  const out: OwedChoice[] = [];
  for (const { view, level: lvl } of views) {
    const classLevel = views.length === 1 && level ? level : lvl;
    const sub = subclassOf(view);
    for (const def of CLASS_CHOICES[view.classId] ?? []) {
      if (def.kind !== "option" || def.start || def.requires || (def.subclass && def.subclass !== sub)) continue;
      const have = currentPicks(view, def);
      const owed = picksDue(def, classLevel, sub) - have.length;
      if (owed > 0) out.push({ def, view, level: classLevel, subclass: sub, have, owed, options: optionsFor(def, classLevel, have, view.classId, undefined, sub) });
    }
  }
  return out;
}

/** Check filling in owed picks: the current picks stay, and each new one must be allowed. */
export function checkFill(input: EffectiveInput, level: number, choiceId: string, next: string[]): string | null {
  const owed = owedChoices(input, level).find((o) => o.def.id === choiceId);
  if (!owed) return "Nothing to choose there.";
  const { def, have } = owed;
  if (next.length > have.length + owed.owed || next.length <= have.length) return `${def.label}: choose up to ${owed.owed} more.`;
  if (have.some((id, i) => next[i] !== id)) return `${def.label}: keep the picks you already have.`;
  let held = [...have];
  for (const id of next.slice(have.length)) {
    if (!optionsFor(def, owed.level, held, owed.view.classId, undefined, owed.subclass).some((o) => o.id === id)) return `${def.label}: choose from the options you qualify for.`;
    held = [...held, id];
  }
  return null;
}

// --- Wild Shape ---------------------------------------------------------------------------------

export interface WildShapeInfo {
  druidLevel: number;
  moon: boolean;
  forms: Creature[];
  /** Temporary HP on taking a form: the Druid level (Circle of the Moon: three times it). */
  tempHp: number;
  /** Circle of the Moon: AC 13 + Wis modifier when that beats the form's. */
  moonAc: number | null;
  maxCr: string;
  fly: boolean;
  hours: number;
  /** Level 6 Moon: add the Wis modifier to Constitution saves. */
  moonConSave: boolean;
}

const crLabel = (cr: number) => (cr === 0.125 ? "1/8" : cr === 0.25 ? "1/4" : cr === 0.5 ? "1/2" : String(cr));

export function wildShapeInfo(input: EffectiveInput, wisMod: number, level?: number): WildShapeInfo | null {
  const views = classViews(input);
  const druid = views.find((v) => v.view.classId === "druid");
  if (!druid) return null;
  const druidLevel = views.length === 1 && level ? level : druid.level;
  if (druidLevel < 2) return null;
  const def = CLASS_CHOICES.druid?.find((c) => c.id === "wild-shape-forms");
  const moon = subclassOf(druid.view) === "moon" && druidLevel >= 3;
  const maxCr = moon ? Math.max(Math.floor(druidLevel / 3), druidLevel >= 8 ? 1 : druidLevel >= 4 ? 0.5 : 0.25) : druidLevel >= 8 ? 1 : druidLevel >= 4 ? 0.5 : 0.25;
  return {
    druidLevel,
    moon,
    forms: def ? currentPicks(druid.view, def).flatMap((id) => getCreature(id) ?? []) : [],
    tempHp: (moon ? 3 : 1) * druidLevel,
    moonAc: moon ? 13 + wisMod : null,
    maxCr: crLabel(maxCr),
    fly: druidLevel >= 8,
    hours: Math.floor(druidLevel / 2),
    moonConSave: moon && druidLevel >= 6,
  };
}

/** Is a form still allowed at this level (a form picked earlier always is; this guards the picker). */
export const formAllowed = (option: ChoiceOption, level: number, subclassId?: string) => optionLevel(option, subclassId) <= level;

/**
 * A Wild Shape form with the druid's own Int, Wis and Cha, and AC 13 + Wis for the Circle of the Moon
 * when higher. Skill and save bonuses: the higher of the druid's and the form's (shown as a note).
 */
export function shapedCreature(form: Creature, scores: Record<Ability, number>, moonAc: number | null): Creature {
  return {
    ...form,
    ac: moonAc && moonAc > form.ac ? moonAc : form.ac,
    scores: { ...form.scores, int: scores.int, wis: scores.wis, cha: scores.cha },
  };
}

// --- Familiars ----------------------------------------------------------------------------------

/** Find Familiar: the listed forms or any other CR 0 Beast (Octopus isn't in the SRD). */
export const FAMILIAR_FORMS: Creature[] = CREATURES.filter((c) => c.type.startsWith("Beast") && c.cr === 0);
/** Pact of the Chain adds these (Slaad Tadpole isn't in the SRD). */
export const CHAIN_FORMS: Creature[] = ["imp", "pseudodragon", "quasit", "skeleton", "sphinx-of-wonder", "sprite", "venomous-snake"].flatMap((id) => getCreature(id) ?? []);
export const FAMILIAR_TYPES = ["Celestial", "Fey", "Fiend"] as const;

export interface FamiliarInfo {
  forms: Creature[];
  /** Where the familiar comes from, for the note on the sheet. */
  sources: string[];
  chain: boolean;
  /** Druid Wild Companion only: always Fey, gone at the next Long Rest. */
  druidOnly: boolean;
}

/** Can this character call a familiar, and in which forms? */
export function familiarInfo(input: EffectiveInput, level?: number): FamiliarInfo | null {
  const views = classViews(input);
  const spellIds = new Set<string>();
  for (const { view } of views) {
    for (const id of [...(view.spells?.prepared ?? []), ...(view.spells?.spellbook ?? [])]) spellIds.add(id);
  }
  for (const id of input.tomeSpells?.rituals ?? []) spellIds.add(id);
  for (const list of Object.values(input.magicInitiate ?? {})) if (list?.spell) spellIds.add(list.spell);
  const warlock = views.find((v) => v.view.classId === "warlock");
  const chain = !!warlock && (CLASS_CHOICES.warlock ?? []).some((c) => currentPicks(warlock.view, c).includes("pact-of-the-chain"));
  const druid = views.find((v) => v.view.classId === "druid");
  const druidLevel = druid ? (views.length === 1 && level ? level : druid.level) : 0;
  const sources = [
    ...(spellIds.has("find-familiar") ? ["Find Familiar"] : []),
    ...(chain ? ["Pact of the Chain"] : []),
    ...(druidLevel >= 2 ? ["Wild Companion"] : []),
  ];
  if (!sources.length) return null;
  return { forms: [...FAMILIAR_FORMS, ...(chain ? CHAIN_FORMS : [])], sources, chain, druidOnly: sources.length === 1 && druidLevel >= 2 };
}

// --- Primal Companion (Beast Master) ------------------------------------------------------------

export type PrimalKind = "land" | "sea" | "sky";

/**
 * A Beast Master's Primal Companion, built from the Ranger's level and numbers: AC 13 + Wis, HP 5 + 5 ×
 * Ranger level (Sky: 4 + 4 ×), attacks with the spell attack modifier, Proficiency Bonus shared.
 */
export function primalCompanion(kind: PrimalKind, rangerLevel: number, wisMod: number, pb: number, spellAttack: number, saveDc: number): Creature {
  const sky = kind === "sky";
  const sign = (n: number) => (n >= 0 ? `+ ${n}` : `- ${-n}`);
  const base: Record<Ability, number> = sky ? { str: 6, dex: 16, con: 13, int: 8, wis: 14, cha: 11 } : { str: 14, dex: 14, con: 15, int: 8, wis: 14, cha: 11 };
  const perHp = sky ? 4 : 5;
  const die = sky ? 6 : 8;
  const bond = { name: "Primal Bond", text: `Add your Proficiency Bonus (+${pb}) to any ability check or saving throw the beast makes.` };
  const strike = {
    land: { name: "Beast's Strike", text: `Melee Attack Roll: +${spellAttack}, reach 5 ft. Hit: 1d8 ${sign(2 + wisMod)} Bludgeoning, Piercing or Slashing damage (your choice when you summon it). If it moved at least 20 ft straight toward the target right before the hit, the target takes an extra 1d6 of the same type and, if Large or smaller, has the Prone condition.` },
    sea: { name: "Beast's Strike", text: `Melee Attack Roll: +${spellAttack}, reach 5 ft. Hit: 1d6 ${sign(2 + wisMod)} Bludgeoning or Piercing damage (your choice when you summon it), and the target has the Grappled condition (escape DC ${saveDc}).` },
    sky: { name: "Beast's Strike", text: `Melee Attack Roll: +${spellAttack}, reach 5 ft. Hit: 1d4 ${sign(3 + wisMod)} Slashing damage.` },
  }[kind];
  const traits = [
    ...(kind === "sea" ? [{ name: "Amphibious", text: "The beast can breathe air and water." }] : []),
    ...(sky ? [{ name: "Flyby", text: "The beast doesn't provoke Opportunity Attacks when it flies out of an enemy's reach." }] : []),
    bond,
  ];
  const later = [
    ...(rangerLevel >= 7 ? [{ name: "Exceptional Training", text: "When you command it with a Bonus Action, it can also take the Dash, Disengage, Dodge or Help action as a Bonus Action. Its hits can deal Force damage instead of their normal type." }] : []),
    ...(rangerLevel >= 11 ? [{ name: "Bestial Fury", text: "When you command it to take the Beast's Strike, it makes the attack twice. The first time each turn it hits the target of your Hunter's Mark, that target takes the spell's extra damage." }] : []),
    ...(rangerLevel >= 15 ? [{ name: "Share Spells", text: "A spell you cast that targets yourself can also affect the beast if it's within 30 ft of you." }] : []),
  ];
  return {
    id: `primal-${kind}`,
    name: kind === "land" ? "Beast of the Land" : kind === "sea" ? "Beast of the Sea" : "Beast of the Sky",
    size: sky ? "Small" : "Medium",
    type: "Beast",
    ac: 13 + wisMod,
    hp: perHp + perHp * rangerLevel,
    hpDice: `${rangerLevel}d${die}`,
    speed: kind === "land" ? "40 ft., Climb 40 ft." : kind === "sea" ? "5 ft., Swim 60 ft." : "10 ft., Fly 60 ft.",
    initiative: mod(base.dex),
    scores: base,
    senses: `Darkvision ${kind === "sea" ? 90 : 60} ft.; Passive Perception ${10 + mod(base.wis) + pb}`,
    languages: "Understands the languages you know",
    cr: 0,
    crLabel: "—",
    traits: [...traits, ...later],
    actions: [strike],
  };
}
