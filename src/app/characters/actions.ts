"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { redirect } from "next/navigation";
import { characterInputSchema, portraitSchema } from "@/lib/character/schema";
import { emptyPlay, playStateSchema, type PlayState } from "@/lib/character/play";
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
  getPlayState,
  savePlayAt,
  updatePortrait,
  updatePreparedSpells,
  updateRestChoices,
  fillChoicePicks,
  copySpells,
  clearBuild,
  modifyPlay,
} from "@/lib/characters";
import type { Character } from "@/lib/character/schema";
import { getCurrentUser } from "@/lib/session";
import { randomInt } from "node:crypto";
import { bagOf } from "@/lib/character/inventory";
import { rollExtraMoney, startSchema, startXp, type BuildGoal } from "@/lib/character/startLevel";
import { addEvent, getCampaign, setMemberCharacter } from "@/lib/campaigns";
import { limitsOf, spotForCharacter } from "@/lib/vtt/turnGuard";
import { checkPlayChange, markSlotSpell } from "@/lib/vtt/turnRules";

export type SaveResult = { ok: false; errors: string[] };

/**
 * Validate on the server (never trust the browser), then create the character,
 * or update it when `id` is given. Redirects to the sheet on success.
 */
export async function saveCharacter(raw: unknown, id?: string, rawStart?: unknown): Promise<SaveResult> {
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
    // A new character can start above level 1 (it gains each level in turn), and be made for a campaign.
    const start = rawStart === undefined ? undefined : startSchema.safeParse(rawStart);
    if (start && !start.success) return { ok: false, errors: ["Pick a starting level from 1 to 20."] };
    let goal: BuildGoal | undefined;
    let campaignId: string | undefined;
    if (start?.data) {
      let { level, extraGold } = start.data;
      if (start.data.campaignId) {
        // The campaign's starting level wins; only a player at that table can bring a character to it.
        const campaign = await getCampaign(user.id, start.data.campaignId);
        if (!campaign || campaign.dm.userId === user.id) return { ok: false, errors: ["You're not a player in that campaign."] };
        campaignId = campaign.id;
        level = campaign.startLevel;
        extraGold = campaign.extraGold;
      }
      if (level > 1) goal = { targetLevel: level, ...(campaignId ? { campaignId } : {}), ...(extraGold ? { extraGold: true } : {}) };
    }
    id = await insertCharacter(user.id, parsed.data, goal);
    if (campaignId) await setMemberCharacter(user.id, campaignId, id);
    revalidatePath("/characters");
    if (goal) redirect(`/characters/${id}/level-up`);
    if (campaignId) redirect(`/campaigns/${campaignId}`);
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

export type SavePlayResult =
  | { ok: true; rev: number }
  | { ok: false; error: string; conflict?: { play: PlayState; rev: number }; blocked?: { play: PlayState; rev: number } };

/**
 * Save HP, conditions and spent resources from the sheet. Only the owner can change them.
 * `baseRev` is the revision the sheet's state started from: if the state changed since (the DM's
 * table applied damage), nothing is saved and the newer state comes back so the sheet can redo its change.
 */
export async function savePlay(id: string, raw: unknown, baseRev?: number): Promise<SavePlayResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const parsed = playStateSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "That change isn't valid." };
  const base = typeof baseRev === "number" && Number.isInteger(baseRev) && baseRev >= 0 ? baseRev : undefined;
  // Check the change against the sheet's limits and, in a fight, the turn rules.
  const character = await getCharacter(user.id, String(id));
  if (!character) return { ok: false, error: "This character no longer exists." };
  const saved: PlayState = { ...emptyPlay(), ...character.play };
  let next = parsed.data;
  if (base === undefined || base === (character.playRev ?? 0)) {
    const spot = await spotForCharacter(character.id);
    const problem = checkPlayChange(saved, next, limitsOf(character, next), spot);
    if (problem) return { ok: false, error: problem, blocked: { play: saved, rev: character.playRev ?? 0 } };
    next = markSlotSpell(saved, next, spot);
  }
  const rev = await savePlayAt(user.id, String(id), next, base);
  if (rev !== null) return { ok: true, rev };
  const now = await getPlayState(user.id, String(id));
  if (!now) return { ok: false, error: "This character no longer exists." };
  return { ok: false, error: "Your character changed elsewhere.", conflict: { play: { ...emptyPlay(), ...now.play }, rev: now.rev } };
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

/** Gain a level: every choice is checked against the class's rules before it's saved. `next` says where to go after. */
export async function levelUp(id: string, raw: unknown): Promise<{ ok: boolean; errors?: string[]; next?: string; note?: string }> {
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
  const goal = character.build;
  if (goal && level + 1 < goal.targetLevel) return { ok: true, next: `/characters/${id}/level-up` };
  if (goal) return { ok: true, ...(await finishBuild(user, character, goal)) };
  return { ok: true };
}

/** The starting level is reached: the least XP for it, the extra money if the table gives it, then on to the campaign. */
async function finishBuild(user: { id: string; name: string }, character: Character, goal: BuildGoal): Promise<{ next: string; note?: string }> {
  const { id } = character;
  const userId = user.id;
  const extra = goal.extraGold ? rollExtraMoney(goal.targetLevel, () => randomInt(1, 11)) : 0;
  await modifyPlay(userId, id, (p, c) => {
    const play: PlayState = { ...emptyPlay(), ...p };
    const gold = extra ? { gold: bagOf(effective(c), play).gold + extra } : {};
    return { ...play, xp: Math.max(play.xp ?? 0, startXp(goal.targetLevel)), ...gold };
  });
  await clearBuild(userId, id);
  revalidatePath(`/characters/${id}`);
  const note = `Level ${goal.targetLevel} reached, with ${startXp(goal.targetLevel).toLocaleString("en-US")} XP${extra ? ` and ${extra.toLocaleString("en-US")} GP extra starting money` : ""}.`;
  if (goal.campaignId) await addEvent(goal.campaignId, { userId, name: user.name, kind: "system", text: `${character.name} joins at level ${goal.targetLevel}.${extra ? ` Extra starting money: ${extra.toLocaleString("en-US")} GP.` : ""}` });
  return { next: goal.campaignId ? `/campaigns/${goal.campaignId}` : `/characters/${id}`, note };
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
