"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { redirect } from "next/navigation";
import { characterInputSchema, portraitSchema } from "@/lib/character/schema";
import { playStateSchema } from "@/lib/character/play";
import { classViews, effectiveInput, levelOf, levelUpSchema, type EffectiveInput } from "@/lib/character/advancement";
import { checkLevelUp, withDefaults } from "@/lib/character/levelUp";
import { checkCantripSwap, checkPreparedChange } from "@/lib/character/prepare";
import { checkRestChange, doneKeys } from "@/lib/character/restChoices";
import { startingInventory, validateCharacter } from "@/lib/character/rules";
import { backupNeeded, checkCopy, copyCost } from "@/lib/character/spellbook";
import { checkFill, owedChoices } from "@/lib/character/companions";
import {
  getCharacter,
  insertCharacter,
  popLevel,
  pushLevel,
  removeCharacter,
  updateCharacter,
  updateCurrentCantrips,
  updatePlay,
  updatePortrait,
  updatePreparedSpells,
  updateRestChoices,
  fillChoicePicks,
  copySpells,
} from "@/lib/characters";
import type { Character } from "@/lib/character/schema";
import { getCurrentUser } from "@/lib/session";

export type SaveResult = { ok: false; errors: string[] };

/**
 * Validate on the server (never trust the browser), then create the character,
 * or update it when `id` is given. Redirects to the sheet on success.
 */
export async function saveCharacter(raw: unknown, id?: string): Promise<SaveResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, errors: ["Please sign in to save your character."] };

  const parsed = characterInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: parsed.error.issues.map((i) => i.message) };

  const ruleErrors = validateCharacter(parsed.data);
  if (ruleErrors.length) return { ok: false, errors: ruleErrors.map((e) => e.message) };

  if (id) {
    const existing = await getCharacter(user.id, String(id));
    if (!existing) return { ok: false, errors: ["This character no longer exists."] };
    const leveled = (existing.advancement?.length ?? 0) > 0;
    // Later levels were built on this class; changing it would make them meaningless.
    if (leveled && existing.classId !== parsed.data.classId) return { ok: false, errors: ["A character who has gained levels can't change class."] };
    if (!(await updateCharacter(user.id, String(id), parsed.data, !leveled))) {
      return { ok: false, errors: ["This character no longer exists."] };
    }
  } else {
    id = await insertCharacter(user.id, parsed.data);
  }
  revalidatePath("/characters");
  revalidatePath(`/characters/${id}`);
  redirect(`/characters/${id}`);
}

export async function deleteCharacter(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/characters");
  const id = String(formData.get("id") ?? "");
  await removeCharacter(user.id, id);
  revalidatePath("/characters");
  redirect("/characters");
}

/** Save HP, conditions and spent resources from the sheet. Only the owner can change them. */
export async function savePlay(id: string, raw: unknown): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const parsed = playStateSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "That change isn't valid." };
  if (!(await updatePlay(user.id, String(id), parsed.data))) return { ok: false, error: "This character no longer exists." };
  return { ok: true };
}

/**
 * Change the prepared-spell list after a Long Rest (or a new level), following the class's rules:
 * how many spells can be replaced, from which list, and only while that chance is open.
 */
export async function changePreparedSpells(id: string, raw: unknown, classId?: string): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const parsed = z.array(z.string().max(80)).max(30).safeParse(raw);
  if (!parsed.success) return { ok: false, error: "That list of spells isn't valid." };
  const character = await getCharacter(user.id, String(id));
  if (!character) return { ok: false, error: "This character no longer exists." };
  const view = viewOf(character, classId);
  if (!view) return { ok: false, error: "This character doesn't have that class." };
  const play = character.play;
  const reason = play?.prepareDone?.includes(view.input.classId) ? undefined : play?.prepare;
  const error = checkPreparedChange(view.input, view.level, parsed.data, reason);
  if (error) return { ok: false, error };
  if (!(await updatePreparedSpells(user.id, String(id), parsed.data, view.input.classId, character.classId, classViews(effective(character)).length === 1))) return { ok: false, error: "The chance to change spells has passed." };
  revalidatePath(`/characters/${id}`);
  return { ok: true };
}

/** The character with its level-ups and play-time spell changes folded in. */
const effective = (c: Character) => effectiveInput(c, c.advancement, c.current);

/** The character seen through one of its classes (the level 1 class by default), with that class's level. */
function viewOf(c: Character, classId?: string): { input: EffectiveInput; level: number } | null {
  const eff = effective(c);
  const views = classViews(eff);
  if (views.length === 1 && (!classId || classId === c.classId)) return { input: eff, level: levelOf(c.advancement) };
  const found = views.find((v) => v.view.classId === (classId ?? c.classId));
  return found ? { input: found.view, level: found.level } : null;
}

/** Wizard: replace one cantrip after a Long Rest. */
export async function swapCantrip(id: string, raw: unknown, classId?: string): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const parsed = z.array(z.string().max(80)).max(10).safeParse(raw);
  if (!parsed.success) return { ok: false, error: "That list of cantrips isn't valid." };
  const character = await getCharacter(user.id, String(id));
  if (!character) return { ok: false, error: "This character no longer exists." };
  const view = viewOf(character, classId);
  if (!view) return { ok: false, error: "This character doesn't have that class." };
  const error = checkCantripSwap(view.input, parsed.data, character.play?.prepare);
  if (error) return { ok: false, error };
  if (!(await updateCurrentCantrips(user.id, String(id), parsed.data, view.input.classId, character.classId))) return { ok: false, error: "The chance to swap a cantrip has passed." };
  revalidatePath(`/characters/${id}`);
  return { ok: true };
}

const restChangeSchema = z.object({
  weaponMasteries: z.array(z.string().max(40)).max(8).optional(),
  picks: z.record(z.string().regex(/^[a-z0-9-]{1,40}$/), z.array(z.string().max(60)).max(10)).optional(),
  spellMastery: z.array(z.string().max(80)).length(2).optional(),
  speciesCantrip: z.string().max(80).optional(),
});

/** Change Weapon Mastery or a class choice right after a rest, as the class allows. */
export async function changeRestChoices(id: string, raw: unknown): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const parsed = restChangeSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "That change isn't valid." };
  const character = await getCharacter(user.id, String(id));
  if (!character) return { ok: false, error: "This character no longer exists." };
  const eff = effective(character);
  const play = character.play;
  const error = checkRestChange(eff, levelOf(character.advancement), play?.rest, play?.restChanged ?? [], parsed.data);
  if (error) return { ok: false, error };
  if (!(await updateRestChoices(user.id, String(id), parsed.data, doneKeys(eff, parsed.data)))) return { ok: false, error: "The chance to change that after your rest has passed." };
  revalidatePath(`/characters/${id}`);
  return { ok: true };
}

/** Fill in class-choice picks a character is owed (a Druid's Wild Shape forms on an older character). */
export async function fillOwedPicks(id: string, choiceId: string, raw: unknown): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const parsed = z.array(z.string().max(60)).max(10).safeParse(raw);
  if (!parsed.success || !/^[a-z0-9-]{1,40}$/.test(choiceId)) return { ok: false, error: "That choice isn't valid." };
  const character = await getCharacter(user.id, String(id));
  if (!character) return { ok: false, error: "This character no longer exists." };
  const eff = effective(character);
  const level = levelOf(character.advancement);
  const error = checkFill(eff, level, choiceId, parsed.data);
  if (error) return { ok: false, error };
  const before = character.current?.picks?.[choiceId];
  const owed = owedChoices(eff, level).find((o) => o.def.id === choiceId)!;
  if (!(await fillChoicePicks(user.id, String(id), choiceId, parsed.data, !!before, owed.have))) return { ok: false, error: "That changed meanwhile. Reload the page." };
  revalidatePath(`/characters/${id}`);
  return { ok: true };
}

/** Gain a level: every choice is checked against the class's rules before it's saved. */
export async function levelUp(id: string, raw: unknown): Promise<{ ok: boolean; errors?: string[] }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, errors: ["Please sign in again."] };
  const parsed = levelUpSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: parsed.error.issues.map((i) => i.message) };
  const character = await getCharacter(user.id, String(id));
  if (!character) return { ok: false, errors: ["This character no longer exists."] };
  const level = levelOf(character.advancement);
  if (level !== character.level) return { ok: false, errors: ["This character's level is out of step; reload the page."] };
  const eff = effective(character);
  const choice = withDefaults(eff, parsed.data);
  const errors = checkLevelUp(eff, choice);
  if (errors.length) return { ok: false, errors };
  if (!(await pushLevel(user.id, String(id), level, choice, character.classId, character.current))) return { ok: false, errors: ["The level was already added. Reload the page."] };
  revalidatePath("/characters");
  revalidatePath(`/characters/${id}`);
  return { ok: true };
}

/** Undo the last level gained (a mistake, or the table decided against it). */
export async function undoLevel(id: string): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const character = await getCharacter(user.id, String(id));
  if (!character) return { ok: false, error: "This character no longer exists." };
  if (!(await popLevel(user.id, String(id), levelOf(character.advancement)))) return { ok: false, error: "There's no level to undo." };
  revalidatePath("/characters");
  revalidatePath(`/characters/${id}`);
  return { ok: true };
}

/** Coins on hand: what the play state says, or what's left of the starting gold. */
const coinsOf = (c: Character) => c.play?.gold ?? startingInventory(c).gp;

/** Wizard: copy a found spell into the spellbook (2 hours and 50 GP per spell level). */
export async function copySpellToBook(id: string, spellId: unknown): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const parsed = z.string().max(80).safeParse(spellId);
  if (!parsed.success) return { ok: false, error: "That spell isn't valid." };
  const character = await getCharacter(user.id, String(id));
  if (!character) return { ok: false, error: "This character no longer exists." };
  const gold = coinsOf(character);
  const error = checkCopy(effective(character), levelOf(character.advancement), parsed.data, gold);
  if (error) return { ok: false, error };
  if (!(await copySpells(user.id, String(id), "spellbook", [parsed.data], gold, character.play?.gold !== undefined, copyCost([parsed.data]).gp))) {
    return { ok: false, error: "Your coins changed meanwhile. Reload and try again." };
  }
  revalidatePath(`/characters/${id}`);
  return { ok: true };
}

/** Wizard: copy every spellbook spell the backup book lacks (1 hour and 10 GP per spell level). */
export async function copyBackupBook(id: string): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const character = await getCharacter(user.id, String(id));
  if (!character) return { ok: false, error: "This character no longer exists." };
  const need = backupNeeded(effective(character), levelOf(character.advancement));
  const gold = coinsOf(character);
  if (!need.ids.length) return { ok: false, error: "Your backup book already has every spell." };
  if (gold < need.gp) return { ok: false, error: `The backup copy costs ${need.gp} GP; you have ${gold} GP.` };
  if (!(await copySpells(user.id, String(id), "backupBook", need.ids, gold, character.play?.gold !== undefined, need.gp))) {
    return { ok: false, error: "Your coins changed meanwhile. Reload and try again." };
  }
  revalidatePath(`/characters/${id}`);
  return { ok: true };
}

/** Set (a resized image as a data URL) or remove (null) a character's portrait. */
export async function savePortrait(id: string, raw: unknown): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  let portrait: string | null = null;
  if (raw !== null) {
    const parsed = portraitSchema.safeParse(raw);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "That image can't be used." };
    portrait = parsed.data;
  }
  if (!(await updatePortrait(user.id, String(id), portrait))) return { ok: false, error: "This character no longer exists." };
  revalidatePath("/characters");
  return { ok: true };
}
