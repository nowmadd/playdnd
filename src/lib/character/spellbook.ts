// Wizard "Expanding and Replacing a Spellbook" (2024 Player's Handbook, Wizard): a Wizard spell found
// during play (a Spell Scroll, another wizard's book) can be copied into the spellbook if it's of a level
// the Wizard can prepare: 2 hours and 50 GP per spell level. Copying the book's spells into a backup book
// takes 1 hour and 10 GP per spell level. Coins and XP are tracked in the play state.

import { getSpell, spellsFor, XP_FOR_LEVEL, type Spell } from "../rules";
import { classViews, type EffectiveInput } from "./advancement";
import { castingKey, maxPreparedLevel } from "./prepare";

export const COPY_COST = { gp: 50, hours: 2 };
export const BACKUP_COST = { gp: 10, hours: 1 };

/** The Wizard class of a character, with its Wizard level (null without one). */
export function wizardOf(input: EffectiveInput, level: number): { view: EffectiveInput; level: number } | null {
  const views = classViews(input);
  const w = views.find((v) => v.view.classId === "wizard");
  if (!w) return null;
  return { view: w.view, level: views.length === 1 ? level : w.level };
}

/** Wizard spells that could be copied into the spellbook now: of a level the Wizard can prepare, not in the book yet. */
export function copyOptions(input: EffectiveInput, level: number): Spell[] {
  const w = wizardOf(input, level);
  if (!w) return [];
  const max = maxPreparedLevel(castingKey(w.view), w.level);
  const book = new Set(w.view.spells?.spellbook ?? []);
  return Array.from({ length: max }, (_, i) => spellsFor("Wizard", i + 1)).flat().filter((s) => !book.has(s.id));
}

/** Time and cost to copy a spell (or several) at the given rate. */
export const copyCost = (ids: string[], rate = COPY_COST) => {
  const levels = ids.reduce((n, id) => n + (getSpell(id)?.level ?? 0), 0);
  return { gp: levels * rate.gp, hours: levels * rate.hours };
};

/** Check copying a found spell into the spellbook with the coins on hand. */
export function checkCopy(input: EffectiveInput, level: number, spellId: string, gold: number): string | null {
  if (!wizardOf(input, level)) return "Only a Wizard keeps a spellbook.";
  const spell = getSpell(spellId);
  if (!spell || !copyOptions(input, level).some((s) => s.id === spellId)) return "Copy a Wizard spell of a level you can prepare that isn't in your book yet.";
  const { gp } = copyCost([spellId]);
  if (gold < gp) return `Copying ${spell.name} costs ${gp} GP; you have ${gold} GP.`;
  return null;
}

/** Spells in the spellbook that the backup book doesn't have yet, and what copying them costs. */
export function backupNeeded(input: EffectiveInput, level: number): { ids: string[]; gp: number; hours: number } {
  const w = wizardOf(input, level);
  const have = new Set(input.advanced?.backupBook ?? []);
  const ids = (w?.view.spells?.spellbook ?? []).filter((id) => !have.has(id));
  return { ids, ...copyCost(ids, BACKUP_COST) };
}

/** XP progress: what's needed for the next character level, and whether the character has it. */
export function xpProgress(xp: number, level: number): { next?: number; ready: boolean } {
  if (level >= 20) return { ready: false };
  const next = XP_FOR_LEVEL[level];
  return { next, ready: xp >= next };
}
